import * as T from "three";
import { regionalPoint, regionalScenes, type RegionalCity } from "../lib/regionalScene";

const stone = 0xb9845b;
const cream = 0xe4d9bb;
const red = 0x9d5644;
const steel = 0x647d84;
const roof = 0x8e9e91;

export function makeExpansionLandmarks(city: Exclude<RegionalCity, "mumbai" | "pune">) {
  const group = new T.Group();
  const box = new T.BoxGeometry();
  const tower = new T.CylinderGeometry(0.32, 0.64, 1, 8);
  const dome = new T.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const materials = new Map<number, T.MeshLambertMaterial>();
  const places = regionalScenes[city].landmarks.map(([, lon, lat]) => {
    const model = new T.Group();
    const [x, z] = regionalPoint(city, lon, lat);
    model.position.set(x, 2, z);
    group.add(model);
    return model;
  });
  function part(parent: T.Group, color: number, size: [number, number, number], at: [number, number, number], geometry: T.BufferGeometry = box) {
    let material = materials.get(color);
    if (!material) {
      material = new T.MeshLambertMaterial({ color });
      materials.set(color, material);
    }
    const piece = new T.Mesh(geometry, material);
    piece.scale.set(...size);
    piece.position.set(...at);
    parent.add(piece);
    return piece;
  }

  const [landmark, secondary, museum, station, airport] = places;
  if (city === "kolkata") {
    part(landmark, cream, [120, 8, 88], [0, 4, 0]);
    part(landmark, cream, [101, 20, 66], [0, 15, 0]);
    part(landmark, cream, [34, 16, 34], [0, 30, 0], tower);
    part(landmark, cream, [38, 33, 38], [0, 36, 0], dome);
    part(landmark, steel, [3, 8, 3], [0, 55, 0]);
    for (const x of [-42, 42]) for (const z of [-24, 24]) {
      part(landmark, cream, [14, 11, 14], [x, 29, z]);
      part(landmark, cream, [17, 13, 17], [x, 35, z], dome);
    }
    secondary.rotation.y = -0.36;
    part(secondary, steel, [670, 6, 29], [0, 18, 0]);
    for (const z of [-16, 16]) {
      for (const x of [-230, 230]) part(secondary, steel, [12, 82, 12], [x, 45, z]);
      for (let i = -6; i <= 6; i++) {
        const rise = 14 + Math.abs(i) * 7;
        part(secondary, steel, [39, 4, 4], [i * 38, 20 + rise, z]);
        part(secondary, steel, [3, rise, 3], [i * 38, 20 + rise / 2, z]);
      }
    }
  } else {
    for (const [temple, scale] of [[landmark, 1], [secondary, 0.49]] as const) {
      temple.scale.setScalar(scale);
      part(temple, stone, [66, 5, 46], [0, 2.5, 0]);
      part(temple, stone, [30, 18, 30], [-12, 12, 0]);
      part(temple, stone, [25, 42, 25], [-12, 29, 0], tower);
      part(temple, cream, [12, 6, 12], [-12, 52, 0], tower);
      for (let tier = 0; tier < 5; tier++) {
        part(temple, stone, [31 - tier * 4, 4, 31 - tier * 4], [17, 7 + tier * 4, 0]);
      }
      for (const z of [-16, 16]) part(temple, stone, [2, 17, 2], [29, 8, z]);
      part(temple, stone, [3, 3, 36], [29, 17, 0]);
    }
  }

  part(museum, cream, [124, 19, 66], [0, 10, 0]);
  part(museum, roof, [131, 4, 71], [0, 21, 0]);
  for (let x = -49; x <= 49; x += 14) part(museum, cream, [4, 15, 4], [x, 9, 38]);
  part(station, city === "kolkata" ? red : cream, [172, 18, 54], [0, 10, 0]);
  part(station, roof, [178, 4, 57], [0, 21, 0]);
  part(station, cream, [20, 29, 18], [0, 17, 26]);
  for (const x of [-55, 55]) part(station, cream, [17, 22, 17], [x, 13, 25]);
  part(airport, steel, [212, 19, 65], [0, 12, 0]);
  part(airport, cream, [228, 6, 77], [0, 24, 1]);
  for (let x = -86; x <= 86; x += 22) part(airport, cream, [4, 15, 3], [x, 8, 36]);
  return group;
}
