import { project } from "./city";

export type GazetteerPlace = {
  id: string;
  name: string;
  kind: string;
  lon: number;
  lat: number;
  search: string;
};
type GazetteerData = {
  source: string;
  cellMetres: number;
  places: GazetteerPlace[];
  cells: Record<string, number[]>;
};

export function searchKey(text: string) {
  return text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/(?<=\p{Script=Latin})\p{Mark}+/gu, "")
    .replace(/[^\p{Letter}\p{Mark}\p{Number}]+/gu, " ")
    .trim();
}

export class Gazetteer {
  data: GazetteerData | undefined;
  private words = new Map<string, number[]>();

  async load(signal: AbortSignal) {
    const response = await fetch("/data/ncr-places.json", { signal });
    if (!response.ok) return;
    this.data = (await response.json()) as GazetteerData;
    this.data.places.forEach((place, index) => {
      const tokens = new Set(
        searchKey(`${place.name} ${place.search}`).split(" "),
      );
      for (const word of tokens) {
        const results = this.words.get(word) ?? [];
        results.push(index);
        this.words.set(word, results);
      }
    });
  }

  search(query: string, limit = 12) {
    const match = searchKey(query);
    if (!match || !this.data) return [];
    const candidates = match
      .split(" ")
      .map((token) => {
        const index = new Set<number>();
        for (const [word, places] of this.words)
          if (word.startsWith(token))
            for (const place of places) index.add(place);
        return index;
      })
      .sort((a, b) => a.size - b.size);
    return [...candidates[0]]
      .filter((index) => candidates.every((set) => set.has(index)))
      .map((index) => this.data!.places[index])
      .sort(
        (a, b) =>
          Number(searchKey(b.name) === match) -
            Number(searchKey(a.name) === match) ||
          Number(searchKey(b.name).startsWith(match)) -
            Number(searchKey(a.name).startsWith(match)) ||
          a.name.length - b.name.length,
      )
      .slice(0, limit);
  }

  nearby(x: number, z: number, radius: number) {
    if (!this.data) return [];
    const results: { place: GazetteerPlace; distance: number }[] = [];
    const { cellMetres, cells, places } = this.data;
    for (
      let col = Math.floor((x - radius) / cellMetres);
      col <= Math.floor((x + radius) / cellMetres);
      col++
    ) {
      for (
        let row = Math.floor((z - radius) / cellMetres);
        row <= Math.floor((z + radius) / cellMetres);
        row++
      ) {
        for (const index of cells[`${col},${row}`] ?? []) {
          const place = places[index];
          const [px, pz] = project(place.lon, place.lat);
          const distance = Math.hypot(px - x, pz - z);
          if (distance <= radius) results.push({ place, distance });
        }
      }
    }
    return results.sort((a, b) => a.distance - b.distance);
  }
}
