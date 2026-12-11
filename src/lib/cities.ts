export const cities = {
  delhi: { name: "Delhi NCR", landmark: "India Gate", accents: "#b56d43" },
  mumbai: { name: "Mumbai", landmark: "Gateway of India", accents: "#337b84" },
  pune: { name: "Pune", landmark: "Shaniwar Wada", accents: "#a85b45" },
  kolkata: { name: "Kolkata", landmark: "Victoria Memorial", accents: "#4b8193" },
  bhubaneswar: { name: "Bhubaneswar", landmark: "Lingaraj Temple", accents: "#a46941" },
  chennai: { name: "Chennai", landmark: "Chennai Central", accents: "#a05243" },
  bengaluru: { name: "Bengaluru", landmark: "Vidhana Soudha", accents: "#80649e" },
  patna: { name: "Patna", landmark: "Golghar", accents: "#966546" },
  gaya: { name: "Gaya", landmark: "Mahabodhi Temple", accents: "#756648" },
  indore: { name: "Indore", landmark: "Rajwada", accents: "#9b5949" },
  howrah: { name: "Howrah", landmark: "Howrah Junction", accents: "#4b8193" },
  secunderabad: { name: "Secunderabad", landmark: "Secunderabad Junction", accents: "#947140" },
  hyderabad: { name: "Hyderabad", landmark: "Charminar", accents: "#ba7929" },
} as const;

export type CityId = keyof typeof cities;
export type PreviewCity = Exclude<CityId, "delhi">;
export const regionalMapModes = {
  mumbai: "optional",
  pune: "optional",
  kolkata: "tiled",
  bhubaneswar: "tiled",
  chennai: "tiled",
  bengaluru: "tiled",
  patna: "on-demand",
  gaya: "on-demand",
  indore: "on-demand",
  howrah: "on-demand",
  secunderabad: "on-demand",
} as const satisfies Partial<Record<PreviewCity, "optional" | "on-demand" | "tiled">>;
export type RegionalCity = keyof typeof regionalMapModes;

export function isRegionalCity(city: CityId): city is RegionalCity {
  return Object.hasOwn(regionalMapModes, city);
}

export type DownloadMode = "automatic" | "manual";
export type DetailState = "idle" | "loading" | "ready" | "error";

export function isPickerOnlyCity(city: unknown): city is "howrah" | "secunderabad" {
  return city === "howrah" || city === "secunderabad";
}

export function cityFromUrl() {
  const picked = history.state?.pickedCity;
  if (!new URLSearchParams(location.search).has("city") && isPickerOnlyCity(picked)) return picked;
  const city = new URLSearchParams(location.search).get("city") ?? "delhi";
  return !isPickerOnlyCity(city) && Object.hasOwn(cities, city) ? city as CityId : "delhi";
}

export const cityTitle = (city: CityId) => cities[city].name + " in Miniature";
export const cityIcon = (city: CityId) => "/cities/icons/" + city + ".svg";
export const cityPackPath = (city: PreviewCity, pack: "starter" | "detail") =>
  "/cities/" + city + "/" + (pack === "starter" ? "starter-v2.json" : "detail-v1.json");
