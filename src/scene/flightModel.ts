import { MathUtils, Vector3 } from "three";
import { project } from "../data/city";
export type FlightPhase =
  "approach" | "landing" | "taxi" | "takeoff" | "climb" | "cruise";
export type Runway = {
  id: string;
  airport?: string;
  start: [number, number];
  end: [number, number];
  width: number;
  elevation: number;
  thresholds?: Record<
    string,
    { point: [number, number]; heading: number; elevation: number }
  >;
};
export type FlightSample = {
  lon: number;
  lat: number;
  altitude: number;
  speed: number;
  heading: number;
  observedAt: number;
  onGround?: boolean;
};
export type FlightPose = {
  phase: FlightPhase;
  runway?: string;
  position: Vector3;
  yaw: number;
  pitch: number;
  aligned: boolean;
};

/** Classifies telemetry in metres MSL; only plausible final/ground samples receive bounded runway correction. */
export function flightPose(
  sample: FlightSample,
  previous: FlightSample | undefined,
  runways: Runway[],
): FlightPose {
  const [x, z] = project(sample.lon, sample.lat);
  const radians = (sample.heading * Math.PI) / 180;
  const forward = new Vector3(Math.sin(radians), 0, -Math.cos(radians));
  const dt = previous
    ? Math.max(0.1, (sample.observedAt - previous.observedAt) / 1000)
    : 1;
  const vertical = previous
    ? MathUtils.clamp((sample.altitude - previous.altitude) / dt, -30, 30)
    : 0;
  const candidates = runways
    .flatMap((runway) =>
      [false, true].map((reverse) => {
        const names = runway.id.split("/");
        const name = names[reverse ? 1 : 0] ?? runway.id;
        const threshold = runway.thresholds?.[name];
        const from = threshold?.point ?? (reverse ? runway.end : runway.start);
        const to = reverse ? runway.start : runway.end;
        const [ax, az] = project(...from),
          [bx, bz] = project(...to);
        const bearing = threshold
          ? (threshold.heading * Math.PI) / 180
          : undefined;
        const direction =
          bearing === undefined
            ? new Vector3(bx - ax, 0, bz - az).normalize()
            : new Vector3(Math.sin(bearing), 0, -Math.cos(bearing));
        const offset = new Vector3(x - ax, 0, z - az),
          along = offset.dot(direction);
        const cross = offset
          .clone()
          .addScaledVector(direction, -along)
          .length();
        const alignment = forward.dot(direction);
        return {
          runway,
          name,
          elevation: threshold?.elevation ?? runway.elevation,
          direction,
          along,
          cross,
          alignment,
          start: new Vector3(ax, 0, az),
          length: Math.hypot(bx - ax, bz - az),
        };
      }),
    )
    .filter(
      (c) =>
        c.alignment > 0.94 && c.along > -15000 && c.along < c.length + 5000,
    )
    .sort(
      (a, b) =>
        a.cross +
        (1 - a.alignment) * 1000 -
        (b.cross + (1 - b.alignment) * 1000),
    );
  const match = candidates[0];
  const ground = match?.elevation ?? 237;
  const altitude = sample.onGround ? 0 : Math.max(0, sample.altitude - ground);
  let phase: FlightPhase = "cruise";
  if (altitude < 12 && sample.speed < 35) phase = "taxi";
  else if (
    match &&
    match.cross < 180 &&
    altitude < 35 &&
    vertical <= 1 &&
    sample.speed < 100
  )
    phase = "landing";
  else if (altitude < 180 && sample.speed > 35 && vertical > 1)
    phase = "takeoff";
  else if (vertical > 1.5) phase = "climb";
  else if (
    match &&
    match.cross < 500 &&
    match.along < 500 &&
    altitude < 1000 &&
    vertical <= 1
  )
    phase = "approach";
  const position = new Vector3(x, Math.max(7, altitude), z);
  let yaw = -radians,
    pitch = Math.atan2(vertical, Math.max(20, sample.speed));
  const isFinal = phase === "approach" || phase === "landing";
  const onStrip =
    match &&
    match.along >= 0 &&
    match.along <= match.length &&
    match.cross < match.runway.width;
  const glide = match
    ? Math.max(0, -match.along) * Math.tan((3 * Math.PI) / 180) + 15
    : 0;
  const plausibleFinal =
    match &&
    isFinal &&
    match.along < 1000 &&
    match.cross < 120 &&
    Math.abs(altitude - glide) < 150;
  const aligned =
    !!match && (!!plausibleFinal || (!!onStrip && phase !== "cruise"));
  if (aligned && match) {
    const projected = match.start
      .clone()
      .addScaledVector(match.direction, match.along);
    position.x = MathUtils.lerp(x, projected.x, 0.65);
    position.z = MathUtils.lerp(z, projected.z, 0.65);
    yaw = Math.atan2(-match.direction.x, -match.direction.z);
    if (plausibleFinal && match.along < 0) {
      position.y = MathUtils.lerp(position.y, glide, 0.25);
      pitch = (-3 * Math.PI) / 180;
    }
  }
  return {
    phase,
    runway: aligned ? match.name : undefined,
    position,
    yaw,
    pitch: MathUtils.clamp(pitch, -0.15, 0.25),
    aligned,
  };
}
