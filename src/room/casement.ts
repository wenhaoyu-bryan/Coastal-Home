import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Outward-opening window. Distances in metres relative to the hinge pin.
// The aperture remains a ray target after the moving glass swings overhead.
export function awningWindow(van: T.Group) {
  const frame = new T.Group(),
    sash = new T.Group();
  frame.position.set(-2, 2.352, -0.027);
  frame.add(sash);
  van.add(frame);
  const dark = new T.MeshStandardMaterial({
    color: 0x302d27,
    metalness: 0.26,
    roughness: 0.39,
  });
  const alloy = new T.MeshStandardMaterial({
    color: 0xb2afa5,
    metalness: 0.73,
    roughness: 0.29,
  });
  const brass = new T.MeshStandardMaterial({
    color: 0xb38a52,
    metalness: 0.68,
    roughness: 0.32,
  });
  const seal = new T.MeshStandardMaterial({ color: 0x191d1b, roughness: 0.78 });
  const box = (
    g: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.003,
  ) => {
    const piece = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), m);
    piece.position.set(x, y, z);
    piece.castShadow = piece.receiveShadow = true;
    g.add(piece);
    return piece;
  };
  const glass = new T.Mesh(
    new T.PlaneGeometry(2.25, 0.819),
    new T.MeshPhongMaterial({
      color: 0xbedce2,
      opacity: 0.075,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      shininess: 108,
      specular: 0xfff5da,
    }),
  );
  glass.position.y = -0.422;
  glass.renderOrder = 6;
  sash.add(glass);
  for (const y of [-0.01, -0.835]) {
    box(sash, dark, 0, y, 0, 2.259, 0.031, 0.033, 0.006);
    box(sash, alloy, 0, y, 0.017, 2.237, 0.006, 0.004);
    box(
      sash,
      seal,
      0,
      y < -0.4 ? y + 0.019 : y - 0.019,
      0.002,
      2.22,
      0.008,
      0.019,
    );
  }
  const stays: { stay: T.Group; piston: T.Mesh }[] = [];
  for (const sign of [-1, 1]) {
    box(sash, dark, sign * 1.12, -0.422, 0, 0.027, 0.85, 0.032, 0.006);
    box(frame, alloy, sign * 0.7, 0, 0, 0.195, 0.023, 0.051);
    const strut = new T.Group();
    strut.position.set(sign * 1.079, -0.65, 0.053);
    frame.add(strut);
    box(frame, dark, sign * 1.099, -0.65, 0.05, 0.077, 0.041, 0.04, 0.007);
    box(sash, dark, sign * 1.092, -0.206, 0.019, 0.073, 0.036, 0.047, 0.005);
    // The inner shaft slides inside the stationary sleeve.
    const sleeve = new T.Mesh(
      new T.CylinderGeometry(0.011, 0.011, 0.352, 14),
      dark,
    );
    sleeve.position.y = 0.176;
    const piston = new T.Mesh(
      new T.CylinderGeometry(0.006, 0.006, 1, 14),
      alloy,
    );
    const collar = new T.Mesh(
      new T.CylinderGeometry(0.013, 0.013, 0.023, 14),
      brass,
    );
    collar.position.y = 0.34;
    strut.add(piston, sleeve, collar);
    stays.push({ stay: strut, piston });
  }
  const catchArm = new T.Group();
  catchArm.position.set(-0.535, -0.829, 0.025);
  sash.add(catchArm);
  box(sash, brass, -0.535, -0.827, 0.02, 0.074, 0.039, 0.034, 0.006);
  box(catchArm, dark, 0, 0.009, 0.025, 0.024, 0.031, 0.066, 0.006);
  box(catchArm, dark, 0.058, 0.016, 0.06, 0.132, 0.022, 0.026, 0.009);
  box(catchArm, brass, 0.11, 0.016, 0.06, 0.007, 0.023, 0.027, 0.003);

  const up = new T.Vector3(0, 1, 0),
    d = new T.Vector3();
  let last = -1;
  function setOpening(fraction: number) {
    if (fraction === last) return false;
    last = fraction;
    catchArm.rotation.z = T.MathUtils.smoothstep(fraction, 0, 0.21) * 1.43;
    const angle = 1.457 * T.MathUtils.smoothstep(fraction, 0.12, 1);
    sash.rotation.x = angle;
    for (const { stay, piston } of stays) {
      d.set(0, -0.206, 0.028).applyAxisAngle(xAxis, angle);
      d.y -= stay.position.y;
      d.z -= stay.position.z;
      piston.scale.y = d.length();
      piston.position.y = piston.scale.y * 0.5;
      stay.quaternion.setFromUnitVectors(up, d.normalize());
    }
    return true;
  }
  const xAxis = new T.Vector3(1, 0, 0);
  return { frame, setOpening };
}
