export const flightRefreshMs = 60_000;
export const freshFlightMs = 60_000;
export const retainedFlightMs = 120_000;

export type FlightReport = {
  id: string;
  callsign: string;
  lon: number;
  lat: number;
  altitude: number;
  speed: number;
  heading: number;
  observedAt: number;
  source: string;
  onGround?: boolean;
};

export type FlightFeed = {
  aircraft: FlightReport[];
  source: string;
  flightProvider?: string;
  refreshAt?: number;
};

export function predictedFlightDistance(report: FlightReport, now: number) {
  const age = Math.max(0, (now - report.observedAt) / 1000);
  const ground = report.onGround || report.altitude < 100;
  const fullSpeedUntil = ground ? 5 : 45;
  const slowDownFor = ground ? 7 : 20;
  const slowing = Math.min(Math.max(age - fullSpeedUntil, 0), slowDownFor);
  const duration = Math.min(age, fullSpeedUntil) + slowing * (1 - slowing / (2 * slowDownFor));
  return Math.max(0, Math.min(report.speed, ground ? 20 : 280)) * duration;
}
