import { asset } from "../site";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

type Point = [number, number, number];

// These small, locally packed models retain the artist's scale and pivots.
// Keep the fabric cases under the interactive bed for ray picking.
export function furnish(van: T.Group, invalidate: () => void) {
  const loader = new GLTFLoader();

  // Local contact under the foot of each pot stays put even in diffuse light.
  const disc = new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
  const tones = new Float32Array(disc.attributes.position.count * 4);
  for (let i = 0; i < tones.length; i += 4)
    tones.set([0.04, 0.02, 0.01, i === 0 ? 0.47 : 0], i);
  disc.setAttribute("color", new T.BufferAttribute(tones, 4));
  const shade = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    vertexColors: true,
  });
  function contact(at: Point, rx: number, rz: number) {
    const mesh = new T.Mesh(disc, shade);
    mesh.position.set(...at);
    mesh.scale.set(rx, 1, rz);
    van.add(mesh);
  }
  async function load(name: string, place: (model: T.Group) => void) {
    try {
      const { scene } = await loader.loadAsync(asset(`models/${name}.glb`));
      scene.traverse((node) => {
        if (node instanceof T.Mesh) {
          node.castShadow = node.receiveShadow = true;
          if (node.material.map) node.material.map.anisotropy = 4;
        }
      });
      place(scene);
      invalidate();
      return true;
    } catch (error) {
      console.warn(`Could not load cabin decoration ${name}`, error);
      return false;
    }
  }
  function shelf(
    name: string,
    at: Point,
    scale: number,
    yaw: number,
    shadow = 0,
  ) {
    return load(name, (model) => {
      model.position.set(...at);
      model.rotation.y = yaw;
      model.scale.setScalar(scale);
      van.add(model);
      if (shadow) contact([at[0], at[1] + 0.002, at[2]], shadow, shadow);
    });
  }
  // Keep a single set of mounts, pick targets and contact shadows. The small
  // mesh is sampled from the two CC0 originals, with no texture decoding.
  const plant = new T.Group();
  plant.position.set(-0.613, 2.104, 0.239);
  plant.scale.setScalar(0.285);
  plant.rotation.y = 2.43;
  van.add(plant);
  contact([-0.613, 2.106, 0.239], 0.094, 0.094);
  const cases: { group: T.Group; shape: string; color: number }[] = [];
  function caseAt(
    parent: T.Object3D,
    shape: string,
    color: number,
    at: Point,
    scale: Point,
    tilt: number,
    yaw: number,
  ) {
    const group = new T.Group();
    group.position.set(...at);
    group.scale.set(...scale);
    group.rotation.set(tilt, yaw, 0, "YXZ");
    parent.add(group);
    cases.push({ group, shape, color });
  }
  const bed = van.getObjectByName("bed") ?? van;
  contact([-4.523, 1.079, 0.445], 0.263, 0.194);
  contact([-4.041, 1.079, 0.442], 0.255, 0.183);
  contact([-0.971, 1.091, 0.444], 0.135, 0.218);
  caseAt(
    bed,
    "straight",
    0xf9f4e9,
    [-4.529, 1.075, 0.423],
    [1.07, 0.837, 0.722],
    -0.31,
    0.035,
  );
  caseAt(
    bed,
    "soft",
    0xfcf7ee,
    [-4.038, 1.066, 0.512],
    [0.995, 0.824, 0.706],
    -0.172,
    -0.35,
  );
  caseAt(
    bed,
    "straight",
    0x93a096,
    [-4.264, 1.103, 0.629],
    [0.879, 0.68, 0.587],
    -0.248,
    0.117,
  );
  caseAt(
    van,
    "straight",
    0xe4dac3,
    [-0.97, 1.081, 0.437],
    [0.821, 0.877, 0.635],
    -0.246,
    -1.459,
  );

  // Swap within one JS task so there is no empty frame. Shared geometries
  // are retired only once, after all four pillow instances are replaced.
  function replace(
    group: T.Group,
    next: T.Object3D,
    retired: Set<T.BufferGeometry | T.Material>,
  ) {
    group.traverse((mesh) => {
      if (mesh instanceof T.Mesh) {
        retired.add(mesh.geometry);
        retired.add(mesh.material);
      }
    });
    group.clear();
    group.add(next);
  }
  function mountPlant(model: T.Object3D) {
    const retired = new Set<T.BufferGeometry | T.Material>();
    replace(plant, model, retired);
    for (const asset of retired) asset.dispose();
  }
  function mountPillows(model: T.Group) {
    const retired = new Set<T.BufferGeometry | T.Material>();
    for (const { group, shape, color } of cases) {
      const pillow = (
        model.getObjectByName(shape) as T.Mesh<
          T.BufferGeometry,
          T.MeshStandardMaterial
        >
      ).clone();
      pillow.material = pillow.material.clone();
      pillow.material.color.setHex(color);
      replace(group, pillow, retired);
    }
    for (const asset of retired) asset.dispose();
  }
  let upgraded = false;
  function upgrade() {
    if (upgraded) return;
    upgraded = true;
    void load("arrowhead", mountPlant);
    void load("pillows", mountPillows);
  }
  const ready = load("desktop", (preview) => {
    if (upgraded) return;
    mountPlant(preview.getObjectByName("arrowhead")!);
    mountPillows(preview);
  }).then((loaded) => {
    if (!loaded) upgrade();
  });

  let revealed = false;
  return {
    ready,
    upgrade,
    reveal() {
      if (revealed) return;
      revealed = true;
      upgrade();
      void shelf("aralia", [0.525, 1.806, 1.998], 0.264, -1.92, 0.084);
      void shelf("haworthia", [-3.804, 1.737, 2.024], 0.9, -0.45, 0.098);
      void shelf("stoneware", [0.287, 1.806, 2.031], 0.498, 0.03, 0.071);
      void shelf("wildflowers", [0.287, 1.943, 2.031], 0.62, -0.36);
    },
  };
}
