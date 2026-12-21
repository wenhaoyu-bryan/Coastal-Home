import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Geometry is local to the hinge, including the latch and the glass insert.
export function entryDoor() {
  const hinge = new T.Group();
  hinge.position.set(-0.443, 0, -0.026);
  const cream = new T.MeshStandardMaterial({ color: 0xffeed2 }),
    oak = new T.MeshStandardMaterial({ color: 0xe6c598 }),
    chestnut = new T.MeshStandardMaterial({ color: 0xc49966 }),
    sage = new T.MeshStandardMaterial({ color: 0x628d80 }),
    rubber = new T.MeshStandardMaterial({ color: 0x293632 }),
    brass = new T.MeshStandardMaterial({
      color: 0xe6b36a,
      metalness: 0.35,
      roughness: 0.25,
    });
  const glass = new T.MeshPhongMaterial({
    color: 0x83b3c1,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const box = (
    material: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.008,
  ) => {
    const m = new T.Mesh(new RoundedBoxGeometry(w, h, d, 1, r), material);
    m.position.set(x, y, z);
    m.receiveShadow = m.castShadow = material !== glass;
    hinge.add(m);
    return m;
  };
  for (const [x, y, w, h] of [
    [0.442, 1.06, 0.878, 0.96],
    [0.442, 2.38, 0.878, 0.21],
    [0.079, 1.907, 0.15, 0.74],
    [0.807, 1.907, 0.15, 0.74],
  ]) {
    box(cream, x, y, 0, w, h, 0.085);
    box(oak, x, y, 0.052, w, h, 0.031);
  }
  box(sage, 0.442, 1, -0.045, 0.877, 0.83, 0.023);
  box(glass, 0.442, 1.91, 0.005, 0.59, 0.74, 0.011);
  for (const x of [0.143, 0.74])
    box(rubber, x, 1.91, 0.013, 0.047, 0.788, 0.14, 0.016);
  for (const y of [1.539, 2.28])
    box(rubber, 0.442, y, 0.014, 0.592, 0.049, 0.14, 0.017);
  for (const x of [0.12, 0.764])
    box(chestnut, x, 1.91, 0.074, 0.027, 0.819, 0.047);
  for (const y of [1.51, 2.312])
    box(chestnut, 0.442, y, 0.074, 0.657, 0.028, 0.043);
  for (let i = 0; i < 6; i++)
    box(
      i % 2 ? chestnut : oak,
      0.15 + i * 0.117,
      1.01,
      0.074,
      0.116,
      0.646,
      0.019,
    );
  box(oak, 0.443, 0.95, 0.117, 0.74, 0.265, 0.11, 0.03);
  box(chestnut, 0.443, 1.079, 0.127, 0.71, 0.022, 0.116);
  for (const y of [0.66, 2.41])
    box(brass, 0.032, y, 0.064, 0.065, 0.101, 0.047);
  const latch = new T.Group();
  latch.position.set(0.738, 1.412, 0);
  hinge.add(latch);
  for (const sign of [-1, 1]) {
    box(rubber, 0.738, 1.405, 0.079 * sign, 0.084, 0.15, 0.043, 0.024);
    const lever = box(
      brass,
      0.66,
      1.412,
      sign * 0.137,
      0.22,
      0.036,
      0.048,
      0.017,
    );
    box(brass, 0.738, 1.412, 0.104 * sign, 0.047, 0.047, 0.064);
    latch.attach(lever);
  }
  return { hinge, latch };
}
