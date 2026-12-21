import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// The same slats, drawers, panels and hinges occur throughout each assembly.
// Keep an untouched local template, since the caller edits both UVs and vertices.
export function boxFactory() {
  const templates = new Map<string, T.BufferGeometry>();
  // Assembly is synchronous. Release source arrays before the next stage.
  queueMicrotask(() => templates.clear());
  return (size: [number, number, number], radius: number, segments = 1) => {
    const id = size.join(",") + ":" + radius + ":" + segments;
    let shape = templates.get(id);
    if (!shape) {
      shape = radius
        ? new RoundedBoxGeometry(...size, segments, radius)
        : new T.BoxGeometry(...size).toNonIndexed();
      templates.set(id, shape);
    }
    return new T.BufferGeometry().copy(shape);
  };
}

// These are temporary, unrendered vertices about to be merged. Apply the
// offset while assigning colour. Translation leaves normals unchanged.
export function placePart(
  g: T.BufferGeometry,
  point: [number, number, number],
  color: number,
) {
  const p = g.getAttribute("position").array;
  const rgb = new Float32Array(p.length),
    c = new T.Color(color);
  for (let i = 0; i < p.length; i += 3) {
    p[i] += point[0];
    p[i + 1] += point[1];
    p[i + 2] += point[2];
    c.toArray(rgb, i);
  }
  g.setAttribute("color", new T.BufferAttribute(rgb, 3));
}
