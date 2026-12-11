import * as T from "three";
import { regionalPoint, regionalScenes, type RegionalCity } from "../lib/regionalScene";

const stone = 0xb9845b;
const cream = 0xe4d9bb;
const red = 0x9d5644;
const steel = 0x647d84;
const warmMuseum = 0x9e6a54;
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
  function makeBridge() {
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
  }
  if (city === "howrah" || city === "secunderabad") {
    part(landmark, city === "howrah" ? red : cream, [142, 19, 42], [0, 10, 0]);
    part(landmark, roof, [151, 4, 47], [0, 21, 0]);
    for (const x of [-47, 0, 47]) part(landmark, cream, [17, 26, 15], [x, 14, 21]);
    if (city === "howrah") {
      makeBridge();
    } else {
      part(secondary, stone, [12, 4, 12], [0, 2, 0]);
      part(secondary, cream, [7, 23, 7], [0, 15, 0]);
      part(secondary, red, [9, 8, 9], [0, 29, 0]);
      part(secondary, cream, [5, 5, 1], [0, 29, 4.5]);
      part(secondary, roof, [10, 7, 10], [0, 36, 0], tower);
    }
    return group;
  }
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
    makeBridge();
  } else if (city === "chennai") {
    part(landmark, red, [144, 20, 51], [0, 11, 0]);
    part(landmark, cream, [150, 3, 54], [0, 23, 0]);
    part(landmark, red, [19, 36, 20], [0, 20, 24]);
    part(landmark, roof, [17, 15, 17], [0, 43, 24], tower);
    part(landmark, cream, [9, 9, 2], [0, 30, 35]);
    for (const x of [-61, -43, -25, 25, 43, 61]) part(landmark, cream, [4, 15, 3], [x, 11, 27]);
    part(secondary, stone, [82, 5, 72], [0, 2, 0]);
    part(secondary, cream, [30, 13, 31], [0, 9, -14]);
    for (let tier = 0; tier < 8; tier++) {
      const width = 28 - 2.7 * tier;
      part(secondary, tier % 2 === 0 ? red : stone, [width, 4, width * 0.66], [0, 5 + tier * 4, 23]);
    }
    for (const x of [-52, 52]) part(museum, cream, [7, 9, 108], [x, 4, 0]);
    for (const z of [-52, 52]) part(museum, cream, [108, 9, 7], [0, 4, z]);
    part(museum, cream, [58, 12, 24], [0, 7, -22]);
    part(museum, steel, [2, 30, 2], [0, 15, 47]);
    part(station, red, [14, 44, 14], [0, 23, 0], tower);
    for (const y of [15, 28, 40]) part(station, cream, [16 - y / 6, 4, 16 - y / 6], [0, y, 0], tower);
    part(station, steel, [8, 6, 8], [0, 46, 0], dome);
  } else if (city === "bengaluru") {
    part(landmark, stone, [168, 8, 78], [0, 4, 0]);
    part(landmark, cream, [141, 22, 57], [0, 16, 0]);
    part(landmark, cream, [43, 35, 38], [0, 23, 13]);
    part(landmark, cream, [29, 25, 29], [0, 41, 13], dome);
    for (const x of [-56, 56]) {
      part(landmark, cream, [22, 29, 24], [x, 20, 18]);
      part(landmark, cream, [20, 17, 20], [x, 34, 18], dome);
    }
    for (const x of [-15, -8, 8, 15]) part(landmark, stone, [3, 22, 3], [x, 19, 34]);
    part(secondary, 0x82976f, [130, 3, 104], [0, 1, 0]);
    part(secondary, red, [62, 16, 34], [0, 10, -12]);
    part(secondary, cream, [66, 5, 37], [0, 20, -12]);
    for (const x of [-22, -11, 0, 11, 22]) part(secondary, cream, [3, 13, 4], [x, 9, 7]);
    part(museum, 0x83976d, [105, 3, 106], [0, 1, 0]);
    part(museum, 0x8faeb0, [58, 10, 26], [0, 8, 0]);
    part(museum, 0x8faeb0, [24, 15, 54], [0, 10, 0]);
    for (const z of [-12, 12]) for (const x of [-26, -13, 0, 13, 26]) {
      part(museum, steel, [2, 13, 2], [x, 9, z]);
    }
    part(station, cream, [174, 18, 54], [0, 11, 0]);
    part(station, steel, [178, 5, 57], [0, 22, 0]);
    part(station, steel, [65, 12, 17], [0, 18, 28]);
  } else if (city === "patna") {
    part(landmark, stone, [59, 5, 59], [0, 2, 0], tower);
    part(landmark, cream, [38, 45, 38], [0, 4, 0], dome);
    for (let step = 0; step < 13; step++) {
      const angle = step * 0.27;
      const stair = part(landmark, stone, [8, 2.5, 4], [19 * Math.cos(angle), 5 + step * 1.5, 19 * Math.sin(angle)]);
      stair.rotation.y = -angle;
    }
    part(secondary, warmMuseum, [130, 18, 63], [0, 10, 0]);
    part(secondary, steel, [70, 9, 40], [28, 23, -9]);
    for (const x of [-47, -23, 1, 27, 51]) part(secondary, cream, [5, 14, 4], [x, 9, 32]);
    part(museum, 0x92a07f, [138, 2, 96], [0, 1, 0], dome);
    part(museum, cream, [16, 4, 17], [0, 3, 0]);
    part(museum, stone, [4, 11, 4], [0, 9, 0], tower);
  } else if (city === "gaya") {
    part(landmark, stone, [43, 10, 43], [0, 5, 0]);
    const spire = new T.ConeGeometry(0.62, 1, 4);
    spire.rotateY(Math.PI / 4);
    part(landmark, stone, [30, 48, 30], [0, 34, 0], spire);
    for (const x of [-16, 16]) for (const z of [-16, 16]) {
      part(landmark, stone, [8, 19, 8], [x, 18, z], spire);
    }
    for (let tier = 0; tier < 5; tier++) {
      const edge = 22 - tier * 3;
      part(secondary, 0x888578, [edge, 6, edge], [0, 6 + tier * 5, 0]);
    }
    part(secondary, red, [4, 9, 4], [0, 31, 0], tower);
    part(museum, stone, [50, 3, 31], [0, 2, 0]);
    part(museum, 0x799b98, [38, 1, 22], [0, 4, 0]);
  } else if (city === "indore") {
    part(landmark, warmMuseum, [78, 32, 34], [0, 17, 0]);
    part(landmark, cream, [29, 42, 23], [0, 22, 20]);
    for (const x of [-32, 32]) part(landmark, red, [15, 47, 17], [x, 24, 10]);
    for (let floor = 0; floor < 5; floor++) {
      part(landmark, red, [81, 1.5, 38], [0, 8 + 5.5 * floor, 0]);
    }
    part(landmark, steel, [12, 15, 4], [0, 8, 32]);
    part(secondary, cream, [109, 17, 48], [0, 10, 0]);
    part(secondary, roof, [113, 4, 52], [0, 21, 0]);
    for (const x of [-36, -18, 0, 18, 36]) part(secondary, stone, [4, 18, 4], [x, 10, 25]);
    part(museum, stone, [130, 7, 107], [0, 4, 0], dome);
    part(museum, 0x8fa275, [103, 2, 81], [0, 9, 0], dome);
    part(museum, cream, [16, 1, 3], [0, 10, 0]);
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

  if (city === "kolkata" || city === "bhubaneswar") {
    part(museum, cream, [124, 19, 66], [0, 10, 0]);
    part(museum, roof, [131, 4, 71], [0, 21, 0]);
    for (let x = -49; x <= 49; x += 14) part(museum, cream, [4, 15, 4], [x, 9, 38]);
    part(station, city === "kolkata" ? red : cream, [172, 18, 54], [0, 10, 0]);
    part(station, roof, [178, 4, 57], [0, 21, 0]);
    part(station, cream, [20, 29, 18], [0, 17, 26]);
    for (const x of [-55, 55]) part(station, cream, [17, 22, 17], [x, 13, 25]);
  }
  if (city === "patna" || city === "gaya" || city === "indore") {
    part(station, cream, [117, 16, 35], [0, 9, 0]);
    part(station, roof, [124, 4, 39], [0, 19, 0]);
    part(station, city === "gaya" ? red : stone, [29, 25, 26], [0, 14, 11]);
  }
  part(airport, steel, [212, 19, 65], [0, 12, 0]);
  part(airport, cream, [228, 6, 77], [0, 24, 1]);
  for (let x = -86; x <= 86; x += 22) part(airport, cream, [4, 15, 3], [x, 8, 36]);
  return group;
}
