import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { batchRigid, add, bar, box, paint, seed, V, ink } from "./parts";
import { ARC, CORNER, R, RIM } from "./physics";

function courtBase(size: number) {
  return paint(size, size, (c) => {
    c.save();
    c.scale(size / 2048, size / 2048);
    c.translate(1024, 320);
    c.scale(100, 100);
    const line = "#fff3d8";
    c.fillStyle = "#536666";
    c.fillRect(-11, -4, 22, 22);
    c.fillStyle = "#547f7e";
    c.fillRect(-7.5, -1.575, 15, 14);
    c.lineWidth = 0.055;
    c.strokeStyle = line;
    const cut = Math.sqrt(ARC * ARC - CORNER * CORNER),
      theta = Math.asin(cut / ARC);
    c.beginPath();
    c.moveTo(CORNER, -1.575);
    c.lineTo(CORNER, cut);
    c.arc(0, 0, ARC, theta, Math.PI - theta);
    c.lineTo(-CORNER, -1.575);
    c.closePath();
    c.fillStyle = "#be8667";
    c.fill();
    c.stroke();
    const key = 4.225;
    c.fillStyle = "#2e5a63";
    c.fillRect(-2.45, -1.575, 4.9, key + 1.575);
    c.strokeRect(-2.45, -1.575, 4.9, key + 1.575);
    const arc = (y: number, r: number, from: number, to: number) => {
      c.beginPath();
      c.arc(0, y, r, from, to);
      c.stroke();
    };
    arc(key, 1.8, 0, Math.PI);
    c.setLineDash([0.3, 0.32]);
    arc(key, 1.8, Math.PI, 2 * Math.PI);
    c.setLineDash([]);
    arc(0, 1.275, 0, Math.PI);
    arc(12.425, 1.8, Math.PI, 2 * Math.PI);
    c.fillStyle = line;
    for (const x of [-1, 1]) {
      c.fillRect(x * 1.275 - 0.0275, -0.375, 0.055, 0.375);
      for (const y of [0.18, 1.02, 1.42, 2.24, 3.08])
        c.fillRect(2.45 * x, y, x * 0.16, 0.05);
      c.fillRect(x * 7.5, 6.7, x * -0.8, 0.05);
    }
    c.font = "bold .57px Helvetica Neue, Arial";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.save();
    c.translate(0, -2.27);
    c.scale(0.94, 1);
    c.fillText("S E A S I D E", 0, 0);
    c.restore();
    c.strokeRect(-7.5, -1.575, 15, 14);
    c.restore();
  });
}

// Yield between strips of asphalt grain to keep the walk responsive.
function* courtDetail() {
  const map = courtBase(2048);
  const c = (map.image as HTMLCanvasElement).getContext("2d")!;
  const rnd = seed(795);
  for (let i = 0; i < 13500; i++) {
    c.fillStyle = rnd() > 0.5 ? "#271d1816" : "#fff4e919";
    c.fillRect(rnd() * 2048, rnd() * 2048, 1 + rnd() * 4, 1 + rnd() * 1.7);
    if ((i + 1) % 900 === 0) yield;
  }
  // One canvas readback, then blend 32 rows at a time on the CPU.
  const data = c.getImageData(0, 0, 2048, 2048);
  yield;
  for (let row = 0; row < 2048; row += 32) {
    const end = (row + 32) * 2048 * 4;
    for (let i = row * 2048 * 4; i < end; i += 4) {
      const shade = (rnd() - 0.5) * 30;
      for (let j = 0; j < 3; j++) data.data[i + j] += shade;
    }
    yield;
  }
  c.putImageData(data, 0, 0);
  return map;
}

const detail = courtDetail();
let paintMap: T.CanvasTexture | undefined;
function paintCourt(budget: number) {
  if (paintMap) return paintMap;
  const end = performance.now() + budget;
  do {
    const next = detail.next();
    if (next.done) return (paintMap = next.value);
  } while (performance.now() < end);
}

function basket(parent: T.Object3D) {
  const scene = new T.Group();
  parent.add(scene);
  const steel = ink(0x213745),
    pad = ink(0x116065),
    ivory = ink(0xfff7de),
    orange = ink(0xf04410);
  const glass = new T.MeshStandardMaterial({
    color: 0xd5f4eb,
    roughness: 0.18,
    transparent: true,
    opacity: 0.23,
    side: T.DoubleSide,
    depthWrite: false,
  });
  box(scene, steel, 0, 1.42, -2.38, 0.21, 2.84, 0.23);
  box(scene, pad, 0, 0.93, -2.38, 0.38, 1.86, 0.43);
  for (let i = 0; i < 3; i++)
    box(scene, ivory, 0, 1.35 - i * 0.09, -2.162, 0.39, 0.03, 0.01);
  for (const side of [-1, 1]) {
    bar(scene, steel, V(0, 2.58, -2.38), V(0.36 * side, 3.03, -0.43), 0.055);
    bar(scene, steel, V(0, 2.16, -2.38), V(0.38 * side, 3.03, -0.43), 0.05);
  }
  box(scene, glass, 0, 3.475, -0.405, 1.8, 1.05, 0.026).castShadow = false;
  for (const y of [2.95, 4])
    box(scene, steel, 0, y, -0.405, 1.85, 0.052, 0.087);
  for (const side of [-1, 1]) {
    box(scene, steel, side * 0.9, 3.475, -0.405, 0.05, 1.05, 0.086);
    box(scene, ivory, side * 0.294, 3.275, -0.382, 0.037, 0.45, 0.013);
  }
  for (const y of [3.05, 3.5])
    box(scene, ivory, 0, y, -0.382, 0.624, 0.037, 0.015);
  box(scene, orange, 0, 3.04, -0.31, 0.132, 0.065, 0.168);
  const ring = add(
    scene,
    new T.TorusGeometry(R, 0.016, 12, 64),
    orange,
    0,
    RIM,
    0,
  );
  ring.rotation.x = Math.PI / 2;
  batchRigid(scene);
  const net = new T.Group();
  scene.add(net);
  net.position.y = RIM;
  const strings: number[] = [];
  function knot(i: number, j: number) {
    const a = ((i + (j % 2) * 0.5) * Math.PI) / 6,
      r = 0.224 - 0.09 * Math.min(j / 4, 1);
    return [Math.cos(a) * r, -j * 0.062, Math.sin(a) * r];
  }
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 12; i++) {
      for (const k of [i, i + (j % 2 ? 1 : -1)])
        strings.push(...knot(i, j), ...knot(k, j + 1));
    }
  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute(strings, 3));
  net.add(
    new T.LineSegments(geom, new T.LineBasicMaterial({ color: 0xfff7de })),
  );
  return net;
}

function coast(scene: T.Object3D) {
  const metal = ink(0x364444);
  const fence = paint(128, 128, (c) => {
    c.strokeStyle = "#364754d0";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(128, 128);
    c.moveTo(128, 0);
    c.lineTo(0, 128);
    c.stroke();
  });
  fence.wrapS = fence.wrapT = T.RepeatWrapping;
  fence.repeat.set(113, 10);
  const wire = new T.MeshBasicMaterial({
    map: fence,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const pile = new T.Group();
  for (const [x, z, yaw, length] of [
    [0, -3.1, 0, 17.72],
    [-8.86, 1.18, Math.PI / 2, 8.56],
    [-8.86, 11.74, Math.PI / 2, 3.36],
    [8.86, 5.16, -Math.PI / 2, 16.52],
  ]) {
    const group = new T.Group();
    pile.add(group);
    group.position.set(x, 0, z);
    group.rotation.y = yaw;
    const low = x === 0 ? 1.22 : 1.5;
    const mesh = add(
      scene,
      new T.PlaneGeometry(length, low),
      wire,
      x,
      low / 2,
      z,
      false,
    );
    mesh.rotation.y = yaw;
    const uv = mesh.geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (uv.getX(i) * length) / 17.7, (uv.getY(i) * low) / 1.5);
    const count = Math.ceil(length / 2.25);
    for (let i = 0; i <= count; i++) {
      const u = length * (i / count - 0.5);
      bar(group, metal, V(u, 0), V(u, low + 0.04), 0.029);
    }
    for (const y of [0.06, low]) box(group, metal, 0, y, 0, length, 0.04, 0.04);
  }

  const lights = new T.MeshBasicMaterial({ color: 0xfff2d2 });
  for (const side of [-1, 1]) {
    for (const z of [-2, 12]) {
      if (side < 0 && z < 0) continue; // Leave the view from the van open.
      const x = side * 8.4;
      bar(pile, metal, V(x, 0, z), V(x, 6.45, z), 0.082);
      const fixture = new T.Group();
      fixture.position.set(x, 6.53, z);
      fixture.rotation.y = -side * 1.02;
      fixture.rotation.x = 0.48;
      box(fixture, metal, 0, 0, 0, 1.8, 0.66, 0.12);
      for (let i = -2; i < 3; i++)
        for (const y of [-0.15, 0.15])
          box(fixture, lights, i * 0.341, y, 0.095, 0.26, 0.206, 0.09);
      pile.add(fixture);
    }
    const slat = ink(0xa56138);
    for (const z of [2, 11.7]) {
      const x = side * 9.45;
      for (const d of [-0.13, 0, 0.13])
        box(pile, slat, x + d, 0.51, z, 0.116, 0.068, 2.6);
      for (const y of [0.76, 0.91])
        box(pile, slat, x + side * 0.23, y, z, 0.052, 0.124, 2.6);
      for (const dz of [-1, 1]) {
        box(pile, metal, x + side * 0.23, 0.5, z + dz, 0.06, 1.028, 0.06);
        box(pile, metal, x, 0.25, z + dz, 0.3, 0.5, 0.06);
      }
    }
  }
  // Batch static landscaping by material, so that individual benches
  // and the floodlights don't cost a separate draw call on every frame.
  pile.updateMatrixWorld(true);
  const buckets = new Map<T.Material, T.BufferGeometry[]>();
  pile.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    const geo = obj.geometry.index
      ? obj.geometry.toNonIndexed()
      : obj.geometry.clone();
    geo.deleteAttribute("uv");
    geo.applyMatrix4(obj.matrixWorld);
    if (!buckets.has(obj.material)) buckets.set(obj.material, []);
    buckets.get(obj.material)!.push(geo);
  });
  buckets.forEach((geos, mat) => {
    add(scene, mergeGeometries(geos), mat);
  });
}

function buildCourt(scene: T.Object3D, map: T.CanvasTexture) {
  const surface = new T.PlaneGeometry(18.28, 16.96);
  const uv = surface.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(
      i,
      0.5 + ((uv.getX(i) - 0.5) * 18.28) / 20.48,
      1 - ((1 - uv.getY(i)) * 16.96) / 20.48,
    );
  }
  const material = new T.MeshStandardMaterial({ map, roughness: 0.88 });
  const floor = add(scene, surface, material, 0, 0, 5.28, false);
  floor.rotation.x = -Math.PI / 2;
  const base = box(scene, ink(0x988d78), 0, -0.255, 5.28, 18.28, 0.5, 16.96);
  base.castShadow = false;
  coast(scene);
  return { material, net: basket(scene) };
}

// The floor occupies only a sliver of the door window inside the camper.
// Start the high-resolution texture on the way out, between animation frames.
export function courtSurface(scene: T.Object3D) {
  const { material } = buildCourt(scene, courtBase(512));
  let started = false;
  return (invalidate: () => void) => {
    if (started) return;
    started = true;
    function nextBatch() {
      const map = paintCourt(2);
      if (!map) {
        window.setTimeout(nextBatch, 0);
        return;
      }
      material.map?.dispose();
      material.map = map;
      invalidate();
    }
    window.setTimeout(nextBatch, 0);
  };
}
