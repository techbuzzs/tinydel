import entries from "./regional.json";
import { cities, type CityId } from "../../src/lib/cities";

export const regionalGames = Object.entries(entries).flatMap(([id, clues], index, all) => {
  const city = cities[id as CityId].name;
  const nearby = all[(index + 1) % all.length][1];
  const distant = all[(index + 5) % all.length][1];
  const rounds = [0, 2, 4];
  return [
    {
      id: "trail-" + id, title: city + " clue trail", city,
      deck: rounds.map(i => [
        clues[i + 1], clues[i], ...rounds.filter(j => j !== i).map(j => clues[j]), clues[i] + " · " + city,
      ]),
    },
    {
      id: "route-" + id, title: city + " route finder", city,
      deck: [2, 0, 4].map((i, stop) => [
        "Stop " + (stop + 1) + " · " + ["Pick the rail stop", "Pick the first sight", "Pick the final sight"][stop] + " in " + city,
        clues[i], nearby[i], distant[i], clues[i] + " · " + city,
      ]),
    },
  ];
});
