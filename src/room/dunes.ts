import { asset } from "../site";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { height } from "./surf";

type Kind = "island" | "rock" | "granite" | "scrub";
type Site = { matrix: T.Matrix4; tint: T.Color };
type Plots = Record<Kind, Map<string, Site[]>>;

export function dunes(scene: T.Scene, rand: () => number) {
  // park() reparents the shore immediately, before the GLBs finish loading.
  const garden = new T.Group();
  garden.name = "dunes";
  scene.add(garden);
  const sites: Plots = {
    island: new Map(),
    scrub: new Map(),
    rock: new Map(),
    granite: new Map(),
  };
  const pose = new T.Object3D();
  const cleared = (x: number, z: number) =>
    x > 3.6 && x < 24.6 && z > -15.5 && z < 6.8;
  function place(
    kind: Kind,
    x: number,
    z: number,
    scale: number,
    depth: number,
    yaw = rand() * Math.PI * 2,
  ) {
    if (cleared(x, z)) return;
    pose.position.set(x, height(z) - depth, z);
    pose.rotation.set(0, yaw, 0);
    pose.scale.set(
      scale * (0.84 + 0.28 * rand()),
      scale,
      scale * (0.83 + 0.27 * rand()),
    );
    pose.updateMatrix();
    // A single row of trees spans 50 m. Its bounding sphere used to
    // contain both cameras, so even looking out to sea drew every leaf.
    // Split along the ridge and each flank once. Three can then cull
    // whole sections independently for the view and the sun shadow map.
    const section =
      z > 5
        ? "ridge" + Math.floor(x / 12)
        : (x < 0 ? "west" : "east") + Math.floor(z / 14);
    const plots = sites[kind];
    let plot = plots.get(section);
    if (!plot) {
      plot = [];
      plots.set(section, plot);
    }
    plot.push({
      matrix: pose.matrix.clone(),
      tint: new T.Color().setScalar(0.72 + 0.35 * rand()),
    });
  }
  place("island", -10.6, -3.9, 1.84, 0.13, 1.78);
  place("island", 25.7, -2.74, 1.75, 0.15, 1.07);
  for (let j = 0; j < 13; j++)
    place(
      "island",
      -25 + 4.28 * j,
      8.2 + rand() * 7,
      (3.8 + rand() * 4.3) / 3.4,
      0.14,
    );
  function boulder(x: number, z: number, size: number) {
    if (rand() < 0.69)
      place("rock", x, z, size * 3.6, size * (0.16 + 0.18 * rand()));
    else place("granite", x, z, size * 5.6, size * (0.23 + 0.16 * rand()));
  }
  for (let i = 0; i < 43; i++)
    boulder(-11 - rand() * 8, -15 + 24 * rand(), 0.26 + 1.67 * rand());
  for (let i = 0; i < 34; i++)
    boulder(rand() * 31 - 14, 7.9 + rand() * 4, 0.29 + rand() * 1.15);
  for (let i = 0; i < 103; i++) {
    const z = -40 + rand() * 27;
    boulder(
      (i % 2 ? 1 : -1) * (18 + rand() * 7 - (z + 16) * 0.38),
      z,
      0.48 + rand() * 1.55,
    );
  }
  for (let i = 0; i < 37; i++) {
    const x = i % 2 ? -9 - rand() * 5 : rand() * 28 - 15;
    const z = i % 2 ? -10 + 14 * rand() : 5 + 4 * rand();
    place("scrub", x, z, 1 + rand() * 1.9, 0.04);
  }
  // Generate sites in the same random sequence as the rest of the shore.
  // Opening the window starts the downloads without reshuffling the scenery.
  let revealed = false;
  return () => {
    if (revealed) return;
    revealed = true;
    populate(garden, sites);
  };
}

function populate(garden: T.Group, sites: Plots) {
  const loader = new GLTFLoader();
  for (const key of Object.keys(sites) as Kind[]) {
    loader.load(
      asset(`models/${key}.glb`),
      ({ scene: model }) => {
        model.updateMatrixWorld(true);
        model.traverse((part) => {
          if (!(part instanceof T.Mesh)) return;
          if (part.material.map) part.material.map.anisotropy = 4;
          const matrix = new T.Matrix4();
          for (const plot of sites[key].values()) {
            const batch = new T.InstancedMesh(
              part.geometry,
              part.material,
              plot.length,
            );
            plot.forEach(({ matrix: placement, tint }, i) => {
              batch.setMatrixAt(
                i,
                matrix.multiplyMatrices(placement, part.matrixWorld),
              );
              batch.setColorAt(i, tint);
            });
            batch.castShadow = batch.receiveShadow = true;
            garden.add(batch);
          }
        });
        window.dispatchEvent(new Event("coastmaterial"));
      },
      undefined,
      () => console.warn(`Could not load shore asset ${key}`),
    );
  }
}
