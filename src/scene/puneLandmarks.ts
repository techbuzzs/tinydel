import * as T from "three";
import { regionalPoint, regionalScenes } from "../lib/regionalScene";

export function makePuneLandmarks() {
  const group = new T.Group();
  const stone = 0xb59a78, basalt = 0x766d5d, cream = 0xdfc49a, red = 0x975345, green = 0x647e54;
  const geometry = new T.BoxGeometry();
  const turret = new T.CylinderGeometry(0.5, 0.53, 1, 10);
  const roof = new T.ConeGeometry(0.71, 1, 4);
  roof.rotateY(Math.PI / 4);
  const dome = new T.SphereGeometry(0.5, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
  const materials = new Map<number, T.MeshLambertMaterial>();
  function model(name: string, heading = 0) {
    const [, lon, lat] = regionalScenes.pune.landmarks.find((landmark) => landmark[0] === name)!;
    const [x, z] = regionalPoint("pune", lon, lat);
    const landmark = new T.Group();
    landmark.position.set(x, 1, z);
    landmark.rotation.y = heading;
    group.add(landmark);
    return landmark;
  }
  function part(parent: T.Group, color: number, size: [number, number, number], at: [number, number, number], meshGeometry: T.BufferGeometry = geometry) {
    let material = materials.get(color);
    if (!material) { material = new T.MeshLambertMaterial({ color }); materials.set(color, material); }
    const piece = new T.Mesh(meshGeometry, material);
    piece.scale.set(...size);
    piece.position.set(...at);
    parent.add(piece);
  }

  const fort = model("Shaniwar Wada", -0.14);
  part(fort, green, [152, 2, 175], [0, 1, 0]);
  for (const x of [-76, 76]) {
    part(fort, basalt, [9, 16, 175], [x, 8, 0]);
    for (const z of [-86, 0, 86]) part(fort, stone, [24, 20, 24], [x, 10.5, z], turret);
  }
  part(fort, basalt, [153, 15, 9], [0, 7.5, -86]);
  for (const x of [-49, 49]) part(fort, basalt, [54, 16, 10], [x, 8, 86]);
  for (const x of [-14, 14]) part(fort, stone, [11, 24, 15], [x, 12, 85]);
  part(fort, cream, [38, 8, 18], [0, 24, 85]);
  part(fort, red, [48, 11, 24], [0, 32, 85], roof);
  for (const x of [-40, 0, 40]) part(fort, stone, [20, 3, 35], [x, 3, -28]);

  const palace = model("Aga Khan Palace", 0.44);
  part(palace, green, [194, 3, 120], [0, 1.5, 4]);
  part(palace, cream, [130, 24, 52], [0, 13, 0]);
  part(palace, red, [136, 6, 57], [0, 28, 0], roof);
  for (let x = -59; x <= 60; x += 11) {
    part(palace, stone, [3, 16, 3], [x, 11, 31], turret);
    part(palace, cream, [10, 4, 10], [x, 20, 28]);
  }
  for (const x of [-61, 61]) {
    part(palace, cream, [17, 37, 17], [x, 19, -17], turret);
    part(palace, red, [21, 21, 21], [x, 37.5, -17], dome);
  }

  const garden = model("Saras Baug");
  part(garden, green, [140, 2, 120], [0, 1, 0]);
  part(garden, 0x79a4a3, [91, 1, 70], [0, 2, 0]);
  part(garden, cream, [27, 8, 30], [0, 6, 0]);
  part(garden, red, [29, 10, 33], [0, 14, 0], roof);
  part(garden, stone, [9, 20, 9], [0, 14, -4], turret);
  part(garden, red, [10, 11, 10], [0, 26, -4], dome);

  const station = model("Pune Junction", -0.57);
  part(station, basalt, [174, 4, 62], [0, 2, 0]);
  part(station, cream, [165, 17, 46], [0, 11, 0]);
  part(station, red, [170, 5, 51], [0, 22, 0], roof);
  part(station, stone, [27, 30, 28], [0, 17, 16]);
  part(station, red, [31, 6, 32], [0, 34, 16], roof);
  for (const z of [-42, -58, -74]) part(station, 0x676d68, [193, 2, 8], [0, 4, z]);

  const terminal = model("Pune Airport", -0.27);
  part(terminal, basalt, [235, 4, 106], [0, 2, 0]);
  part(terminal, 0xd3d7cc, [195, 20, 59], [0, 16, 1]);
  part(terminal, 0x74979b, [206, 17, 2], [0, 15, 30]);
  for (let x = -85; x <= 85; x += 17) part(terminal, 0xe2dfcb, [7, 5, 71], [x, 30, 0]);
  return group;
}
