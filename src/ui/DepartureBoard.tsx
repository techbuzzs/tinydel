import { useLocale } from "../lib/locale";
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
  const { t } = useLocale();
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
    <section className="departure-board" aria-label={t("Next departures")}>
      <h4>
        {t("Next departures")} <small>IST</small>
      </h4>
      {!stations.length && <p>{t("No mapped stops or stations in this radius.")}</p>}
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
              {t(station.name)} <small>{t(modeLabels[station.mode])}</small>
            </h5>
            {station.mode === "rail" && station.code && <p>{t("Station {code}", { code: station.code })}</p>}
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
                        <strong>{row.destination ? t("{line} to {destination}", { line: t(row.line), destination: t(row.destination) }) : t(row.line)}</strong>
                        {trainUrl && (
                          <><br /><a href={trainUrl} target="_blank" rel="noreferrer">{t(mapped ? "Train {number} route on eRail" : "Train {number} on eRail", { number: row.trainNumber ?? "" })}</a></>
                        )}
                      </span>
                      <span>
                        {row.headway && row.until ? (
                          t("Every {minutes} min, {start}–{end}", { minutes: Math.round(row.headway / 60), start: format(row.at), end: format(row.until) })
                        ) : (
                          <time dateTime={new Date(row.at).toISOString()}>
                            {format(row.at)}
                          </time>
                        )}
                        {" · "}
                        <span className="departure-status" title={row.source}>
                          {t(row.status)}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p>
                {t(city.timetables.status(station) === "loading"
                  ? "Loading timetable…"
                  : city.timetables.status(station) === "unavailable"
                    ? "Timetable unavailable. Try again when online."
                    : "No upcoming departures available.")}
              </p>
            )}
          </section>
        );
      })}
    </section>
  );
}
