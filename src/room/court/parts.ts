import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Only call on rigid groups. The head, footwear and basket have dozens of
// independently coloured details, but move as a unit in both render passes.
export function batchRigid(group: T.Group) {
  const bins = new Map<
    string,
    T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[]
  >();
  for (const part of group.children) {
    if (
      !(part instanceof T.Mesh) ||
      !(part.material instanceof T.MeshStandardMaterial)
    )
      continue;
    const mat = part.material;
    if (
      mat.map ||
      mat.transparent ||
      mat.vertexColors ||
      !part.castShadow ||
      !part.geometry.index
    )
      continue;
    const key = [
      mat.roughness,
      mat.metalness,
      mat.emissive.getHex(),
      mat.side,
    ].join("/");
    const bucket = bins.get(key) ?? [];
    bucket.push(part);
    bins.set(key, bucket);
  }
  for (const parts of bins.values()) {
    if (parts.length < 2) continue;
    const pieces = parts.map((part) => {
      part.updateMatrix();
      const geometry = part.geometry.clone().applyMatrix4(part.matrix);
      geometry.deleteAttribute("uv");
      const n = geometry.attributes.position.count;
      const rgb = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) part.material.color.toArray(rgb, i * 3);
      geometry.setAttribute("color", new T.BufferAttribute(rgb, 3));
      return geometry;
    });
    const merged = mergeGeometries(pieces);
    if (!merged) continue;
    const material = parts[0].material.clone();
    material.color.setScalar(1);
    material.vertexColors = true;
    group.remove(...parts);
    add(group, merged, material);
  }
}
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const ink = (color: T.ColorRepresentation) =>
  new T.MeshStandardMaterial({ color, roughness: 0.8 });
const unitBox = new T.BoxGeometry(),
  rod = new T.CylinderGeometry(1, 1, 1, 12);
const up = V(0, 1, 0);
export function add(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  material: T.Material,
  x = 0,
  y = 0,
  z = 0,
  casting = true,
) {
  const m = new T.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = casting;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
export function box(
  parent: T.Object3D,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const m = add(parent, unitBox, mat, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
export function align(o: T.Object3D, a: T.Vector3, b: T.Vector3, r: number) {
  const d = b.clone().sub(a);
  o.position.copy(a).lerp(b, 0.5);
  o.scale.set(r, d.length(), r);
  o.quaternion.setFromUnitVectors(up, d.normalize());
  return o;
}
export function bar(
  parent: T.Object3D,
  mat: T.Material,
  a: T.Vector3,
  b: T.Vector3,
  r: number,
) {
  return align(add(parent, rod, mat), a, b, r);
}
export function paint(
  w: number,
  h: number,
  f: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  f(canvas.getContext("2d")!);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export const seed = (i: number) => () =>
  (i = (Math.imul(i, 1664525) + 1013904223) >>> 0) / 4294967296;
