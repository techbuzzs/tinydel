import { useEffect, useState } from "react";
import { flightRefreshMs, freshFlightMs, retainedFlightMs, type FlightFeed } from "../lib/flightReports";

const empty: FlightFeed = { aircraft: [], source: "awaiting" };

export function useFlightFeed(city: "delhi" | "mumbai" | "pune", active: boolean) {
  const [feed, setFeed] = useState(empty);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!active) return;
    let timer: number | undefined;
    let controller: AbortController | undefined;
    let disposed = false;
    let refreshAt = 0;
    const endpoint = new URL("/api/flights", city === "delhi" && import.meta.env.VITE_TELEMETRY_URL
      ? import.meta.env.VITE_TELEMETRY_URL : location.origin);
    endpoint.searchParams.set("city", city);

    function schedule() {
      window.clearTimeout(timer);
      if (disposed || document.hidden) return;
      timer = window.setTimeout(poll, Math.max(0, refreshAt - Date.now()));
    }

    async function poll() {
      if (disposed || document.hidden || controller) return;
      const request = new AbortController();
      controller = request;
      try {
        const response = await fetch(endpoint, { cache: "no-store",
          signal: AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]) });
        if (!response.ok) throw new Error("Flight feed unavailable");
        const snapshot: FlightFeed = await response.json();
        if (request.signal.aborted || disposed) return;
        const received = Date.now();
        refreshAt = Number.isFinite(snapshot.refreshAt)
          ? received + Math.min(flightRefreshMs + 300, Math.max(1_500, snapshot.refreshAt! - received + 300))
          : received + flightRefreshMs;
        setFeed(snapshot);
        setNow(received);
      } catch {
        if (!request.signal.aborted && !disposed) {
          refreshAt = Date.now() + 15_000;
          setFeed((previous) => ({ ...previous, source: "unavailable" }));
        }
      } finally {
        if (controller === request) {
          controller = undefined;
          schedule();
        }
      }
    }

    function visibility() {
      if (document.hidden) {
        window.clearTimeout(timer);
        controller?.abort();
      } else {
        setNow(Date.now());
        schedule();
      }
    }

    const clock = window.setInterval(() => { if (!document.hidden) setNow(Date.now()); }, 1000);
    document.addEventListener("visibilitychange", visibility);
    visibility();
    return () => {
      disposed = true;
      controller?.abort();
      window.clearTimeout(timer);
      window.clearInterval(clock);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [city, active]);

  return {
    feed,
    now,
    fresh: feed.aircraft.filter((plane) => now - plane.observedAt < freshFlightMs),
    visible: feed.aircraft.filter((plane) => now - plane.observedAt < retainedFlightMs),
  };
}
