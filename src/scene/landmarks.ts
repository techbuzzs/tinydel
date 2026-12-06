import * as T from "three";
import { places, project } from "../data/city";

export function landmarks() {
  const root = new T.Group();
  for (const place of places) {
    const group = new T.Group();
    const [x, z] = project(place.lon, place.lat);
    group.position.set(x, 0, z);
    group.userData = { place };
    const material = new T.MeshStandardMaterial({
      color: place.kind === "fort" ? "#ae5945" : "#e9dac1",
      roughness: 0.85,
    });
    const add = (
      geometry: T.BufferGeometry,
      px: number,
      y: number,
      pz: number,
      mat = material,
    ) => {
      const m = new T.Mesh(geometry, mat);
      m.position.set(px, y, pz);
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData = { place };
      group.add(m);
      return m;
    };
    add(
      new T.CylinderGeometry(180, 190, 8, 48),
      0,
      4,
      0,
      new T.MeshStandardMaterial({ color: "#abbc90" }),
    );
    if (place.kind === "gate") {
      add(new T.BoxGeometry(45, 100, 45), -55, 50, 0);
      add(new T.BoxGeometry(45, 100, 45), 55, 50, 0);
      add(new T.BoxGeometry(155, 45, 55), 0, 110, 0);
    } else if (place.kind === "minar") {
      for (let i = 0; i < 5; i++)
        add(
          new T.CylinderGeometry(22 - i * 3, 28 - i * 3, 45, 20),
          0,
          22 + i * 45,
          0,
        );
    } else if (place.kind === "lotus") {
      for (let i = 0; i < 9; i++) {
        const a = (i * Math.PI * 2) / 9;
        const m = add(
          new T.SphereGeometry(1, 12, 8),
          Math.cos(a) * 65,
          50,
          Math.sin(a) * 65,
        );
        m.scale.set(28, 75, 48);
        m.rotation.set(Math.cos(a) * 0.5, -a, Math.sin(a) * 0.5);
      }
    } else if (place.kind === "circle") {
      for (let i = 0; i < 40; i++) {
        const a = (i * Math.PI) / 20;
        const m = add(
          new T.BoxGeometry(25, 40, 45),
          Math.cos(a) * 160,
          20,
          Math.sin(a) * 160,
        );
        m.rotation.y = -a;
      }
    } else if (place.kind === "fort") {
      for (const zz of [-100, 100])
        add(new T.BoxGeometry(310, 55, 20), 0, 27, zz);
      for (const xx of [-145, 145]) {
        add(new T.BoxGeometry(20, 55, 200), xx, 27, 0);
        for (const zz of [-100, 100])
          add(new T.CylinderGeometry(23, 25, 80, 8), xx, 40, zz);
      }
    } else if (place.kind === "airport") {
      // Mapped runways, aprons and terminals are rendered by the airport and tile layers.
    } else if (place.kind === "bridge") {
      add(new T.BoxGeometry(650, 20, 45), 0, 35, 0);
      const mast = add(new T.BoxGeometry(25, 210, 25), 40, 125, 0);
      mast.rotation.z = -0.3;
      for (let i = -3; i <= 3; i++) {
        const geometry = new T.BufferGeometry().setFromPoints([
          new T.Vector3(100, 220, 0),
          new T.Vector3(i * 95, 45, 0),
        ]);
        group.add(
          new T.Line(geometry, new T.LineBasicMaterial({ color: "#eee9d8" })),
        );
      }
    } else if (place.kind === "temple") {
      add(new T.BoxGeometry(200, 50, 140), 0, 25, 0);
      for (let i = -1; i <= 1; i++)
        add(new T.ConeGeometry(35, 100, 12), i * 60, 90, 0);
    } else {
      for (let i = 0; i < 5; i++)
        add(
          new T.BoxGeometry(60, 100 + i * 35, 65),
          (i % 3) * 85 - 85,
          (100 + i * 35) / 2,
          Math.floor(i / 3) * 100 - 50,
        );
    }
    root.add(group);
  }
  return root;
}
