import * as T from "three";
import { regionalScenes, regionalPoint } from "../lib/regionalScene";

export function makeMumbaiLandmarks() {
  const landmarks = new T.Group();
  const materials = new Map<number, T.MeshLambertMaterial>();
  const material = (colour: number) => {
    if (!materials.has(colour)) materials.set(colour, new T.MeshLambertMaterial({ color: colour }));
    return materials.get(colour)!;
  };
  const boxGeometry = new T.BoxGeometry();
  const column = new T.CylinderGeometry(0.48, 0.5, 1, 8);
  const dome = new T.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const stone = 0xdcb486, sandstone = 0xc29369, roof = 0xa05746, shadow = 0x465558;
  function piece(parent: T.Group, geometry: T.BufferGeometry, colour: number,
    size: [number, number, number], point: [number, number, number]) {
    const mesh = new T.Mesh(geometry, material(colour));
    mesh.scale.set(...size);
    mesh.position.set(...point);
    parent.add(mesh);
    return mesh;
  }
  function landmark(name: string, angle = 0) {
    const [, lon, lat] = regionalScenes.mumbai.landmarks.find((item) => item[0] === name)!;
    const [x, z] = regionalPoint("mumbai", lon, lat);
    const model = new T.Group();
    model.position.set(x, 1, z);
    model.rotation.y = angle;
    landmarks.add(model);
    return model;
  }
  const gate = landmark("Gateway of India", -0.3);
  piece(gate, boxGeometry, sandstone, [114, 5, 83], [0, 2.5, 0]);
  for (const side of [-1, 1]) {
    piece(gate, boxGeometry, stone, [28, 50, 32], [side * 30, 29, 0]);
    for (const z of [-15, 15]) {
      piece(gate, column, stone, [11, 64, 11], [side * 43, 36, z]);
      piece(gate, dome, sandstone, [13, 15, 13], [side * 43, 68, z]);
    }
  }
  const arch = new T.Mesh(new T.TorusGeometry(20, 5.3, 5, 22, Math.PI), material(stone));
  arch.position.set(0, 36, 10);
  gate.add(arch);
  piece(gate, boxGeometry, stone, [64, 12, 31], [0, 55, 0]);
  piece(gate, boxGeometry, sandstone, [75, 7, 38], [0, 64, 0]);

  const taj = landmark("Taj Mahal Palace", -0.24);
  piece(taj, boxGeometry, stone, [194, 43, 68], [0, 23, 0]);
  piece(taj, boxGeometry, roof, [192, 7, 66], [0, 48, 0]);
  piece(taj, column, stone, [35, 63, 35], [0, 33, 31]);
  piece(taj, dome, roof, [38, 48, 38], [0, 65, 31]);
  piece(taj, column, sandstone, [3, 16, 3], [0, 92, 31]);
  for (const x of [-76, 76]) {
    piece(taj, column, stone, [17, 54, 17], [x, 28, 33]);
    piece(taj, dome, roof, [20, 22, 20], [x, 55, 33]);
  }
  for (const y of [13, 27, 39]) for (let x = -87; x <= 87; x += 13)
    piece(taj, boxGeometry, shadow, [5, 8, 1.2], [x, y, 34.4]);

  const csmt = landmark("CSMT", Math.PI * 0.43);
  piece(csmt, boxGeometry, sandstone, [235, 6, 112], [0, 3, 0]);
  for (const side of [-1, 1]) {
    piece(csmt, boxGeometry, stone, [97, 48, 80], [side * 68, 28, 0]);
    piece(csmt, boxGeometry, shadow, [89, 10, 70], [side * 67, 54, 0]);
    piece(csmt, column, sandstone, [15, 61, 15], [side * 113, 33, 40]);
    piece(csmt, dome, shadow, [16, 22, 16], [side * 113, 63, 40]);
  }
  piece(csmt, column, stone, [50, 78, 50], [0, 41, 23]);
  piece(csmt, dome, shadow, [48, 56, 48], [0, 80, 23]);
  piece(csmt, column, sandstone, [3.5, 15, 3.5], [0, 110, 23]);
  for (const y of [18, 36]) for (let x = -99; x < 100; x += 15)
    piece(csmt, boxGeometry, shadow, [5, 12, 2], [x, y, 40]);

  const bridge = landmark("Bandra–Worli Sea Link", 0.09);
  const cableGeometry = new T.BufferGeometry();
  const cables: number[] = [];
  piece(bridge, boxGeometry, 0x6d7770, [35, 13, 2380], [0, 21, 0]);
  for (const z of [-770, -390, 0, 410, 790]) {
    for (const side of [-1, 1]) piece(bridge, boxGeometry, 0xe3dbbe, [7, z === 0 ? 126 : 25, 11], [side * 17, z === 0 ? 63 : 12, z]);
  }
  for (const x of [-17, 17]) for (let z = -315; z <= 315; z += 45)
    cables.push(x, 119, 0, x, 28, z);
  cableGeometry.setAttribute("position", new T.Float32BufferAttribute(cables, 3));
  bridge.add(new T.LineSegments(cableGeometry, new T.LineBasicMaterial({ color: 0xf5e8c9 })));

  const terminal = landmark("Mumbai Airport", -0.4);
  piece(terminal, boxGeometry, 0x7e9a97, [460, 9, 190], [0, 5, 0]);
  piece(terminal, boxGeometry, 0xe4e1cc, [260, 22, 109], [0, 25, 6]);
  for (const x of [-173, 173]) {
    piece(terminal, boxGeometry, 0xe4e1cc, [115, 21, 53], [x, 20, -18]);
    for (const z of [-73, 51]) piece(terminal, boxGeometry, 0xc5ceb9, [15, 12, 121], [x, 10, z]);
  }
  return landmarks;
}
