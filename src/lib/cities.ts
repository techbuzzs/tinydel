export const cities = {
  delhi: { name: "Delhi NCR", landmark: "India Gate", accents: "#b56d43" },
  mumbai: { name: "Mumbai", landmark: "Gateway of India", accents: "#337b84" },
  pune: { name: "Pune", landmark: "Shaniwar Wada", accents: "#a85b45" },
  kolkata: { name: "Kolkata", landmark: "Victoria Memorial", accents: "#4b8193" },
  bhubaneswar: { name: "Bhubaneswar", landmark: "Lingaraj Temple", accents: "#a46941" },
  chennai: { name: "Chennai", landmark: "Chennai Central", accents: "#a05243" },
  bengaluru: { name: "Bengaluru", landmark: "Vidhana Soudha", accents: "#80649e" },
  hyderabad: { name: "Hyderabad", landmark: "Charminar", accents: "#ba7929" },
} as const;

export type CityId = keyof typeof cities;
export type PreviewCity = Exclude<CityId, "delhi">;
export type DownloadMode = "automatic" | "manual";
export type DetailState = "idle" | "loading" | "ready" | "error";

export function cityFromUrl() {
  const city = new URLSearchParams(location.search).get("city") ?? "delhi";
  return Object.hasOwn(cities, city) ? city as CityId : "delhi";
}

export const cityTitle = (city: CityId) => cities[city].name + " in Miniature";
export const cityIcon = (city: CityId) => "/cities/icons/" + city + ".svg";
export const cityPackPath = (city: PreviewCity, pack: "starter" | "detail") =>
  "/cities/" + city + "/" + pack + "-v1.json";
