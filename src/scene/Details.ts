import * as T from "three";
import { project } from "../data/city";
export class Details {
  root = new T.Group();
  moving: {
    mesh: T.Object3D;
    origin: T.Vector3;
    kind: string;
    phase: number;
  }[] = [];
  windows: T.InstancedMesh;
  nightLights = new T.Group();
  constructor() {
    const matrix = new T.Object3D();
    const trees = new T.InstancedMesh(
      new T.ConeGeometry(12, 40, 6),
      new T.MeshStandardMaterial({ color: "#5d8965" }),
      600,
    );
    let seed = 4044;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const [cx, cz] = project(77.2295, 28.6129);
    for (let i = 0; i < 600; i++) {
      matrix.position.set(
        cx + (random() - 0.5) * 2600,
        17,
        cz + (random() - 0.5) * 1700,
      );
      matrix.updateMatrix();
      trees.setMatrixAt(i, matrix.matrix);
    }
    trees.castShadow = true;
    this.root.add(trees);
    this.windows = new T.InstancedMesh(
      new T.PlaneGeometry(5, 5),
      new T.MeshBasicMaterial({ color: "#ffcc7a", side: T.DoubleSide }),
      400,
    );
    const [tx, tz] = project(77.0887, 28.495);
    for (let i = 0; i < 400; i++) {
      matrix.position.set(
        tx + (i % 20) * 8 - 80,
        20 + Math.floor(i / 20) * 8,
        tz - 83,
      );
      matrix.rotation.set(0, 0, 0);
      matrix.updateMatrix();
      this.windows.setMatrixAt(i, matrix.matrix);
    }
    this.nightLights.add(this.windows);
    for (let i = 0; i < 14; i++) this.addMoving("kite", 77.241, 28.6562, i);
    for (let i = 0; i < 5; i++) this.addMoving("boat", 77.259, 28.65, i);
    for (let i = 0; i < 5; i++) this.addMoving("flypast", 77.2295, 28.6129, i);
    this.root.add(this.nightLights);
  }
  addMoving(kind: string, lon: number, lat: number, index: number) {
    const [x, z] = project(lon, lat);
    const geometry =
      kind === "kite"
        ? new T.OctahedronGeometry(9)
        : new T.BoxGeometry(
            kind === "boat" ? 12 : 35,
            4,
            kind === "boat" ? 35 : 10,
          );
    const mesh = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({
        color:
          kind === "kite"
            ? ["#e88953", "#eec752", "#697eba"][index % 3]
            : kind === "boat"
              ? "#856046"
              : "#deded0",
      }),
    );
    const origin = new T.Vector3(
      x + (index - 2) * 65,
      kind === "kite" ? 100 + index * 7 : kind === "boat" ? 5 : 280,
      z + Math.abs(index - 2) * 55,
    );
    mesh.position.copy(origin);
    mesh.userData.entity = {
      name:
        kind === "kite"
          ? "Old Delhi kites"
          : kind === "boat"
            ? "Yamuna boats"
            : "Republic Day flypast",
      detail: "Illustrative Easter egg · animated miniature",
    };
    this.root.add(mesh);
    this.moving.push({ mesh, origin, kind, phase: index });
  }
  update(now: number, night: boolean, visible: boolean) {
    this.root.visible = visible;
    this.nightLights.visible = night;
    for (const item of this.moving) {
      const t = now / 1000 + item.phase;
      item.mesh.position.copy(item.origin);
      if (item.kind === "kite") {
        item.mesh.position.y += Math.sin(t) * 12;
        item.mesh.rotation.y = t * 0.4;
      } else if (item.kind === "boat") {
        item.mesh.position.z += Math.sin(t * 0.03) * 400;
      } else item.mesh.position.z += ((now / 25) % 4000) - 2000;
    }
  }
}
