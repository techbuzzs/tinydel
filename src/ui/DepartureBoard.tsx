import { useEffect, useState } from "react";
import { modeLabels, type Station } from "../data/timetables";
import type { CityEngine } from "../scene/CityEngine";
import { TransportLinks } from "./TransportDetails";
import { erailRouteUrl, erailTrainUrl } from "../lib/railLinks";

const clock = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const date = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
});

export function DepartureBoard({
  city,
  stations,
}: {
  city: CityEngine;
  stations: Station[];
}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const loading = stations.filter(
      (station) => city.timetables.status(station) === "loading",
    );
    if (!loading.length) return;
    let current = true;
    void Promise.all(
      loading.map((station) => city.timetables.loadDepartures(station)),
    ).then(() => {
      if (current) setNow(Date.now());
    });
    return () => {
      current = false;
    };
  }, [city, stations]);
  return (
    <section className="departure-board" aria-label="Next departures">
      <h4>
        Next departures <small>IST</small>
      </h4>
      {!stations.length && <p>No mapped stops or stations in this radius.</p>}
      {stations.map((station) => {
        const rows = city.timetables.departures(
          station,
          now,
          now - city.entities.railReceivedAt < 120000
            ? city.entities.railServices
            : [],
          city.entities.departureUpdates,
          () => {
            const services = city.entities.transit.departures(station, now);
            if (services.length || !station.code || station.mode !== "rail")
              return services;
            const offsets: Record<string, number> = {
              NDLS: 0,
              DLI: 12,
              NZM: 24,
              ANVT: 36,
            };
            const minutes = offsets[station.code];
            if (minutes === undefined) return [];
            const offset = minutes * 60000;
            return [
              {
                id: station.id,
                at: Math.ceil((now - offset) / 3600000) * 3600000 + offset,
                line: "Demo rail service",
                source: "TinyDel demo timetable",
                status: "Simulated",
              },
            ];
          },
        );
        const coverage = rows.find((row) => row.note);
        return (
          <section key={station.id} className="departure-stop">
            <h5>
              {station.name} <small>{modeLabels[station.mode]}</small>
            </h5>
            {station.mode === "rail" && station.code && <p>Station {station.code}</p>}
            {(station.mode === "rail" || station.mode === "bus") && <TransportLinks mode={station.mode} />}
            {coverage?.note && (
              <p>
                {coverage.note}
                {coverage.sourceUrl && (
                  <>
                    {" "}
                    · <a href={coverage.sourceUrl}>{coverage.source}</a>
                  </>
                )}
              </p>
            )}
            {rows.length ? (
              <ul>
                {rows.map((row) => {
                  const mapped = row.status === "Simulated";
                  const trainUrl = station.mode === "rail"
                    ? (mapped ? erailRouteUrl(row.trainNumber) : erailTrainUrl(row.trainNumber))
                    : undefined;
                  const format = (time: number) =>
                    `${date.format(time) === date.format(now) ? "" : date.format(time) + " "}${clock.format(time)}`;
                  return (
                    <li key={row.id}>
                      <span>
                        <strong>{row.line}</strong>
                        {row.destination && <> to {row.destination}</>}
                        {trainUrl && (
                          <><br /><a href={trainUrl} target="_blank" rel="noreferrer">Train {row.trainNumber}{mapped ? " route" : ""} on eRail</a></>
                        )}
                      </span>
                      <span>
                        {row.headway && row.until ? (
                          `Every ${Math.round(row.headway / 60)} min, ${format(row.at)}–${format(row.until)}`
                        ) : (
                          <time dateTime={new Date(row.at).toISOString()}>
                            {format(row.at)}
                          </time>
                        )}
                        {" · "}
                        <span className="departure-status" title={row.source}>
                          {row.status}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p>
                {city.timetables.status(station) === "loading"
                  ? "Loading timetable…"
                  : city.timetables.status(station) === "unavailable"
                    ? "Timetable unavailable. Try again when online."
                    : "No upcoming departures available."}
              </p>
            )}
          </section>
        );
      })}
    </section>
  );
}
