const chennaiTimetable = "https://chennaimetrorail.org/wp-content/uploads/2026/11/First-and-last-train-timings_terminal_w.e.f.-24.11.2026.pdf";

type Terminal = {
  name: string;
  regular: [first: string, last: string];
  holidays?: [first: string, last: string];
};

// Scheduled terminal endpoints from CMRL's effective 24 November 2026 notice.
export const chennaiTerminalSchedules: Partial<Record<number, { source: string; terminals: Terminal[] }>> = {
  8037595: { source: chennaiTimetable, terminals: [
    { name: "Wimco Nagar Depot", regular: ["04:56", "23:00"], holidays: ["05:03", "23:00"] },
    { name: "Airport", regular: ["04:51", "23:00"], holidays: ["05:02", "23:00"] },
  ] },
  8037605: { source: chennaiTimetable, terminals: [
    { name: "Chennai Central", regular: ["05:02", "23:00"], holidays: ["04:51", "23:17"] },
    { name: "St. Thomas Mount", regular: ["05:01", "23:00"], holidays: ["04:51", "23:07"] },
  ] },
  12940680: { source: chennaiTimetable, terminals: [
    { name: "Poonamallee Bypass", regular: ["07:00", "21:00"] },
    { name: "Vadapalani", regular: ["07:00", "21:00"] },
  ] },
  18214853: { source: chennaiTimetable, terminals: [
    { name: "Chennai Central", regular: ["04:55", "23:17"], holidays: ["05:01", "23:07"] },
    { name: "Airport", regular: ["05:02", "23:08"], holidays: ["04:55", "23:08"] },
  ] },
};
