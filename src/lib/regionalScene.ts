export type RegionalCity = "mumbai" | "pune" | "kolkata" | "bhubaneswar" | "chennai" | "bengaluru";
export type RegionalLayer = "city" | "metro" | "rail" | "bus" | "tram" | "airport" | "flights";
export type RegionalView = { x: number; y: number; zoom: number };
export type RegionalRoute = {
  id: number;
  name: string;
  mode: "metro" | "rail" | "bus" | "tram";
  colour: string;
  level: "surface" | "elevated" | "underground";
  sections: number[][];
  underground?: number[][];
  stops: [name: string, x: number, z: number][];
};
export type RegionalScenePack = { version: 1; routes: RegionalRoute[]; layers: Record<string, number[][]>; buildings?: number[][] };

type RegionalSceneConfig = {
  centre: [number, number];
  airport: [number, number];
  airportName: string;
  flightFeed?: "mumbai" | "pune";
  explorePlaces?: boolean;
  detailOnDemand?: boolean;
  schedules?: Partial<Record<RegionalRoute["mode"], { url: string; label: string }>>;
  landmarks: [string, number, number][];
};

export const regionalScenes: Record<RegionalCity, RegionalSceneConfig> = {
  mumbai: {
    flightFeed: "mumbai",
    centre: [72.837, 18.953], airport: [72.8656, 19.0896], airportName: "Mumbai Airport",
    landmarks: [["Gateway of India", 72.83465, 18.92198], ["CSMT", 72.8355, 18.9398],
      ["Marine Drive", 72.823, 18.944], ["Taj Mahal Palace", 72.83316, 18.92177],
      ["Bandra–Worli Sea Link", 72.81525, 19.0229], ["Mumbai Airport", 72.8656, 19.0896]],
  },
  pune: {
    flightFeed: "pune", explorePlaces: true,
    centre: [73.855, 18.523], airport: [73.9197, 18.5821], airportName: "Pune Airport",
    landmarks: [["Shaniwar Wada", 73.8553, 18.5194], ["Saras Baug", 73.8514, 18.5018],
      ["Aga Khan Palace", 73.9015, 18.5523], ["Pune Junction", 73.8740, 18.5286],
      ["Pune Airport", 73.9197, 18.5821]],
  },
  kolkata: {
    explorePlaces: true, detailOnDemand: true, centre: [88.351, 22.557], airport: [88.4467, 22.6505],
    airportName: "Kolkata Airport",
    landmarks: [["Victoria Memorial", 88.3426, 22.5449], ["Howrah Bridge", 88.3476, 22.5851],
      ["Indian Museum", 88.3511, 22.5581], ["Howrah Junction", 88.3427, 22.5839], ["Kolkata Airport", 88.4467, 22.6505]],
    schedules: {
      metro: { url: "https://mtp.indianrailways.gov.in/offerings/schemes-and-services/view/113", label: "Metro Railway Kolkata published timetables" },
      rail: { url: "https://enquiry.indianrail.gov.in/mntes/", label: "Indian Railways schedules" },
    },
  },
  bhubaneswar: {
    explorePlaces: true, detailOnDemand: true, centre: [85.836, 20.277], airport: [85.8175, 20.2532],
    airportName: "Biju Patnaik International Airport",
    landmarks: [["Lingaraj Temple", 85.8334, 20.2382], ["Mukteshwar Temple", 85.8403, 20.2426],
      ["Odisha State Museum", 85.8407, 20.2563], ["Bhubaneswar Railway Station", 85.8439, 20.2661],
      ["Biju Patnaik International Airport", 85.8175, 20.2532]],
    schedules: {
      bus: { url: "https://linktr.ee/crut_bbsr", label: "CRUT’s published Ama Bus timetables" },
      rail: { url: "https://enquiry.indianrail.gov.in/mntes/", label: "Indian Railways schedules" },
    },
  },
  chennai: {
    explorePlaces: true, detailOnDemand: true, centre: [80.256, 13.065], airport: [80.1735, 12.9849],
    airportName: "Chennai International Airport",
    landmarks: [["Chennai Central", 80.2757, 13.0825], ["Kapaleeshwarar Temple", 80.2697, 13.0337],
      ["Fort St George", 80.2878, 13.0802], ["Marina Lighthouse", 80.2792, 13.0393],
      ["Chennai International Airport", 80.1735, 12.9849]],
    schedules: {
      metro: { url: "https://chennaimetrorail.org/time-table/", label: "Chennai Metro Rail published timetables" },
      rail: { url: "https://sr.indianrailways.gov.in/offerings/schemes-and-services/preview/757", label: "Southern Railway suburban timetables" },
    },
  },
  bengaluru: {
    explorePlaces: true, detailOnDemand: true, centre: [77.597, 12.980], airport: [77.7064, 13.1987],
    airportName: "Kempegowda International Airport",
    landmarks: [["Vidhana Soudha", 77.5912, 12.9795], ["Cubbon Park", 77.5929, 12.9763],
      ["Lalbagh", 77.5848, 12.9507], ["KSR Bengaluru", 77.5699, 12.9783],
      ["Kempegowda International Airport", 77.7064, 13.1987]],
    schedules: {
      metro: { url: "https://english.bmrc.co.in/metro-timings/", label: "BMRCL published timetables" },
      rail: { url: "https://enquiry.indianrail.gov.in/mntes/", label: "Indian Railways schedules" },
    },
  },
};

export function isRegionalCity(city: string): city is RegionalCity {
  return Object.hasOwn(regionalScenes, city);
}

export function regionalPoint(city: RegionalCity, lon: number, lat: number): [number, number] {
  const [originLon, originLat] = regionalScenes[city].centre;
  return [(lon - originLon) * 111320 * Math.cos(originLat * Math.PI / 180), (originLat - lat) * 111320];
}

export async function readRegionalScene(city: RegionalCity, signal: AbortSignal) {
  const path = `/cities/${city}/scene-v1.json`;
  const cache = await globalThis.caches?.open(`${city}-scene-data-v1`).catch(() => undefined);
  const cached = await cache?.match(path, { ignoreVary: true }).catch(() => undefined);
  const response = cached ?? await fetch(path, { signal });
  if (!response.ok) throw new Error("City scene unavailable");
  const copy = cache && !cached ? response.clone() : undefined;
  const pack: RegionalScenePack = await response.json();
  if (pack?.version !== 1 || !Array.isArray(pack.routes) || !pack.routes.length || !pack.layers?.road?.length) {
    throw new Error("Invalid city scene");
  }
  const saved = copy && cache ? await cache.put(path, copy).then(() => true, () => false) : Boolean(cached);
  return { pack, saved };
}
