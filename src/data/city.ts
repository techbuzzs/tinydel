export type Place = {
  name: string;
  lon: number;
  lat: number;
  kind: string;
  fact: string;
};
export const places: Place[] = [
  {
    name: "India Gate",
    lon: 77.2295,
    lat: 28.6129,
    kind: "gate",
    fact: "The ceremonial heart of Kartavya Path. Look for the miniature flypast.",
  },
  {
    name: "Connaught Place",
    lon: 77.2167,
    lat: 28.6315,
    kind: "circle",
    fact: "Radial streets surround the colonnades and Central Park.",
  },
  {
    name: "Red Fort",
    lon: 77.241,
    lat: 28.6562,
    kind: "fort",
    fact: "The red sandstone walls overlook the old city. Kites rise above the rooftops.",
  },
  {
    name: "IGI Airport",
    lon: 77.1,
    lat: 28.5562,
    kind: "airport",
    fact: "VIDP. Aircraft may be live observations or explicitly labelled demonstrations.",
  },
  {
    name: "Cyber Hub",
    lon: 77.0887,
    lat: 28.495,
    kind: "towers",
    fact: "A cluster of offices and public spaces in Gurugram.",
  },
  {
    name: "Noida Sector 18",
    lon: 77.3255,
    lat: 28.5708,
    kind: "towers",
    fact: "A commercial district on the Blue Line.",
  },
  {
    name: "Qutub Minar",
    lon: 77.1855,
    lat: 28.5244,
    kind: "minar",
    fact: "A tapered sandstone minaret in the Mehrauli archaeological complex.",
  },
  {
    name: "Lotus Temple",
    lon: 77.2588,
    lat: 28.5535,
    kind: "lotus",
    fact: "Petal-like shells surround the Bahá’í House of Worship.",
  },
  {
    name: "Akshardham",
    lon: 77.2773,
    lat: 28.6127,
    kind: "temple",
    fact: "A temple complex east of the Yamuna.",
  },
  {
    name: "Signature Bridge",
    lon: 77.226,
    lat: 28.704,
    kind: "bridge",
    fact: "An asymmetric cable-stayed bridge crosses the Yamuna.",
  },
];
export const project = (lon: number, lat: number): [number, number] => [
  (lon - 77.21) * 97800,
  (28.63 - lat) * 111320,
];
export const unproject = (x: number, z: number): [number, number] => [
  77.21 + x / 97800,
  28.63 - z / 111320,
];
