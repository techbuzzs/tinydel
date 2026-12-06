"""Bake authorized India-time GTFS Schedule ZIPs into an offline departures index."""
import argparse
import csv
import hashlib
import io
import json
import zipfile
from collections import defaultdict
from datetime import date
from pathlib import Path

MODES = {"bus", "metro", "rrts", "rail"}
OUTPUT = Path(__file__).resolve().parents[1] / "public/data/timetables.json"


def seconds(value):
    hour, minute, second = map(int, value.split(":"))
    if not (0 <= hour < 72 and 0 <= minute < 60 and 0 <= second < 60):
        raise ValueError(f"Invalid GTFS time {value}")
    return hour * 3600 + minute * 60 + second


def service_date(value):
    return date.fromisoformat(f"{value[:4]}-{value[4:6]}-{value[6:]}").isoformat()


def load_feed(mode, path):
    with zipfile.ZipFile(path) as archive:
        files = {name.rsplit("/", 1)[-1]: name for name in archive.namelist() if not name.endswith("/")}

        def rows(table):
            if table in files:
                with archive.open(files[table]) as file:
                    yield from csv.DictReader(io.TextIOWrapper(file, encoding="utf-8-sig"))

        agencies = list(rows("agency.txt"))
        if not agencies or any(row["agency_timezone"] not in ("Asia/Kolkata", "Asia/Calcutta") for row in agencies):
            raise ValueError("Feeds must declare Asia/Kolkata (or Asia/Calcutta)")
        names = [row["agency_name"] for row in agencies]
        routes = {row["route_id"]: row.get("route_short_name") or row.get("route_long_name") or row["route_id"] for row in rows("routes.txt")}
        trips = {}
        train_numbers = {}
        for row in rows("trips.txt"):
            trip_id = row["trip_id"]
            trips[trip_id] = (routes[row["route_id"]], row["service_id"], row.get("trip_headsign", ""))
            if mode == "rail":
                number = (row.get("trip_short_name") or "").strip()
                if len(number) == 5 and number.isascii() and number.isdigit() and number != "00000":
                    train_numbers[trip_id] = number
        calendars = {}
        weekdays = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
        for row in rows("calendar.txt"):
            calendars[row["service_id"]] = {"start": service_date(row["start_date"]), "end": service_date(row["end_date"]),
                                             "days": sum((row[weekday] == "1") << i for i, weekday in enumerate(weekdays)), "exceptions": {}}
        for row in rows("calendar_dates.txt"):
            calendars.setdefault(row["service_id"], {"days": 0, "exceptions": {}})["exceptions"][service_date(row["date"])] = row["exception_type"] == "1"
        if not calendars or not trips:
            raise ValueError("Feed must have trips and service calendars")

        frequencies = defaultdict(list)
        for row in rows("frequencies.txt"):
            start, end, interval = seconds(row["start_time"]), seconds(row["end_time"]), int(row["headway_secs"])
            if start >= end or interval < 1:
                raise ValueError("Invalid frequency interval")
            frequencies[row["trip_id"]].append([start, end, interval, row.get("exact_times") == "1"])

        stops = {}
        for row in rows("stops.txt"):
            if not row.get("stop_lon") or not row.get("stop_lat"):
                continue
            lon, lat = float(row["stop_lon"]), float(row["stop_lat"])
            if 76.84 <= lon <= 77.45 and 28.40 <= lat <= 28.88:
                stops[row["stop_id"]] = {"name": row["stop_name"], "lon": lon, "lat": lat,
                                        "code": row.get("stop_code", ""), "times": []}
        starts = {}
        departures = []
        last_sequences = {}
        for row in rows("stop_times.txt"):
            trip = row["trip_id"]
            sequence = int(row["stop_sequence"])
            last_sequences[trip] = max(sequence, last_sequences.get(trip, -1))
            if not row.get("departure_time"):
                continue
            departure = seconds(row["departure_time"])
            if trip in frequencies and sequence < starts.get(trip, (float("inf"), 0))[0]:
                starts[trip] = sequence, departure
            if row["stop_id"] in stops and row.get("pickup_type") in (None, "", "0"):
                departures.append((row["stop_id"], trip, sequence, departure))
        active_trips = {}
        for stop_id, trip, sequence, departure in departures:
            if sequence == last_sequences[trip]:
                continue
            service = trips[trip][1]
            if service not in calendars:
                raise ValueError(f"Trip {trip} has no service calendar")
            headways = frequencies.get(trip)
            stops[stop_id]["times"].append([trip, departure - starts[trip][1] if headways else departure])
            if trip in train_numbers:
                active_trips[trip] = [*trips[trip], headways, train_numbers[trip]]
            else:
                active_trips[trip] = [*trips[trip], *([headways] if headways else [])]
        stops = {key: stop for key, stop in stops.items() if stop["times"]}
        if not stops:
            raise ValueError("No boarding departures found in the TinyDel area")
        return {"mode": mode, "source": " / ".join(names), "stops": stops, "services": calendars, "trips": active_trips}


def write_shards(feed, directory, size):
    # Nearby platforms tend to load together in station search and on the radar.
    directory.mkdir(parents=True, exist_ok=True)
    stops = sorted(feed["stops"].items(), key=lambda row: (int(row[1]["lat"] * 100), int(row[1]["lon"] * 100), row[1]["name"], row[0]))
    for start in range(0, len(stops), size):
        batch = {}
        trip_ids = set()
        for stop_id, stop in stops[start:start + size]:
            batch[stop_id] = stop.pop("times")
            trip_ids.update(trip_id for trip_id, _ in batch[stop_id])
        fragment = {"times": batch, "trips": {trip_id: feed["trips"][trip_id] for trip_id in sorted(trip_ids)}}
        content = json.dumps(fragment, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        name = f'{feed["mode"]}-{hashlib.sha256(content).hexdigest()[:20]}.json'
        temporary = directory / (name + ".tmp")
        temporary.write_bytes(content)
        temporary.replace(directory / name)
        for stop_id in batch:
            feed["stops"][stop_id]["shard"] = name
    feed["trips"] = {}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--feed", action="append", required=True, metavar="MODE=ZIP", help="bus, metro, rrts or rail; pass all feeds for each bake")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--shard-size", type=int, default=0, metavar="STOPS", help="Split large feeds into adjacent-station files under schedule/")
    args = parser.parse_args()
    feeds = []
    for entry in args.feed:
        mode, path = entry.split("=", 1)
        if mode not in MODES or any(feed["mode"] == mode for feed in feeds):
            parser.error(f"Unknown or duplicate feed mode {mode}")
        feeds.append(load_feed(mode, Path(path)))
    if args.shard_size < 0:
        parser.error("--shard-size cannot be negative")
    if args.shard_size:
        for feed in feeds:
            write_shards(feed, args.output.parent / "schedule", args.shard_size)
    temporary = args.output.with_suffix(".tmp")
    temporary.write_text(json.dumps({"version": 1, "feeds": feeds}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    temporary.replace(args.output)
    print(", ".join(f"{feed['mode']}: {len(feed['stops'])} stops" for feed in feeds))


if __name__ == "__main__":
    main()
