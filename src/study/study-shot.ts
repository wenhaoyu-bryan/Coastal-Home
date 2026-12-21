import * as T from "three";
import { BALL, release, step, sweet } from "../room/court/physics";

// Precompute the flight for scrubbing in either direction. Coordinates
// are local to the existing basket in the park.
function shotPath() {
  const shot = release(
    new T.Vector3(-4.7, 2.43, 5.2),
    sweet,
    false,
    undefined,
    sweet,
    0.5,
  );
  const samples = [shot.position.clone()];
  let net = 0,
    floor = 0;
  while (shot.time < 3) {
    step(shot, 1 / 240);
    samples.push(shot.position.clone());
    if (shot.made && !net) net = shot.time;
    if (shot.bounces && !floor) floor = shot.time;
    if (floor && shot.velocity.y <= 0) break;
  }
  const end = samples.length - 1;
  // Keep the tube parameter in seconds, including through net and floor
  // contacts. The default arc-length parameter would run ahead of the ball.
  class Flight extends T.Curve<T.Vector3> {
    constructor() {
      super();
    }
    getPoint(t: number, out = new T.Vector3()) {
      const n = t * end,
        i = Math.min(Math.floor(n), end - 1);
      return out.lerpVectors(samples[i], samples[i + 1], n - i);
    }
    getPointAt(t: number, out?: T.Vector3) {
      return this.getPoint(t, out);
    }
  }
  return { path: new Flight(), duration: shot.time, end, net, floor };
}

export function studyShot(park: T.Group, prop?: T.Object3D) {
  const group = new T.Group();
  group.visible = false;
  park.add(group);
  const { path, duration, end, net, floor } = shotPath();
  // Borrow only the texture. The room's probe shader belongs indoors.
  const leather = (prop ?? park.parent?.getObjectByName("ball"))?.children[0];
  const map = leather instanceof T.Mesh ? leather.material.map : null;
  const ball = new T.Mesh(
    new T.SphereGeometry(BALL, 36, 24),
    new T.MeshStandardMaterial({
      map,
      color: map ? 0xffffff : 0xe65d16,
      emissive: 0x5b1b04,
      roughness: 0.65,
    }),
  );
  const spin = new T.Vector3(5.2, 0, 4.7).normalize();
  group.add(ball);

  // Ink behind warm ivory keeps the readout legible against both the sky
  // and the court. The small dots are separated by 50 ms, not equal metres.
  const ink = new T.MeshBasicMaterial({
    color: 0x0d2f36,
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
  });
  const ivory = new T.MeshBasicMaterial({
    color: 0xffedc1,
    transparent: true,
    depthWrite: false,
  });
  ivory.color.multiplyScalar(1.65);
  const ticks = Math.floor(end / 12);
  const mark = new T.Matrix4();
  function trace(material: T.MeshBasicMaterial, radius: number) {
    const line = new T.Mesh(
      new T.TubeGeometry(path, end, radius, 6, false),
      material,
    );
    const dots = new T.InstancedMesh(
      new T.SphereGeometry(radius + 0.016, 10, 7),
      material,
      ticks,
    );
    // Store future samples in reverse order and reveal a prefix on scrub.
    for (let i = 0; i < ticks; i++) {
      mark.makeTranslation(path.getPoint((12 * (ticks - i)) / end));
      dots.setMatrixAt(i, mark);
    }
    dots.computeBoundingSphere();
    line.renderOrder = dots.renderOrder = material === ink ? 1 : 2;
    group.add(line, dots);
    return (n: number) => {
      line.geometry.setDrawRange(0, Math.floor(n) * 6 * 6);
      dots.count = ticks - Math.floor(n / 12);
    };
  }
  const outline = trace(ink, 0.024),
    stroke = trace(ivory, 0.011);
  const reticle = new T.Mesh(new T.RingGeometry(0.169, 0.184, 64), ivory);
  reticle.renderOrder = 3;
  group.add(reticle);
  const impact = new T.Mesh(new T.RingGeometry(0.15, 0.172, 48), ivory);
  impact.position.copy(path.getPoint(floor / duration));
  impact.position.y = 0.006;
  impact.rotation.x = -Math.PI / 2;
  group.add(impact);

  const target = new T.Vector3(),
    eye = new T.Vector3();
  function frame(camera: T.PerspectiveCamera, progress: number) {
    group.visible = true;
    const t = T.MathUtils.clamp(progress, 0, 1),
      time = t * duration;
    path.getPoint(t, ball.position);
    ball.quaternion.setFromAxisAngle(
      spin,
      11 * time - 6 * Math.max(0, time - net) - 8 * Math.max(0, time - floor),
    );
    outline(t * end);
    stroke(t * end);
    impact.visible = time >= floor;
    impact.scale.setScalar(
      1 + 1.5 * T.MathUtils.smoothstep(time - floor, 0, 0.32),
    );
    // Track slightly down towards the first bounce; fit the entire arc
    // horizontally in portrait and vertically on wide desktop displays.
    const u = T.MathUtils.smoothstep(t, 0.25, 0.92);
    target
      .set(-2.23 + u * 0.19, 2.76 - u * 0.41, 2.43 - u * 0.2)
      .add(park.position);
    eye.set(5.85 + u * 0.9, 0.96 + u * 0.65, 7.5 - u * 0.86);
    const halfHeight = Math.max(5.05 / camera.aspect, 2.53 + u * 0.38);
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(halfHeight / eye.length()));
    camera.position.addVectors(target, eye);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    reticle.position.copy(ball.position);
    reticle.quaternion.copy(camera.quaternion);
  }
  function dispose() {
    group.removeFromParent();
    for (const child of group.children) {
      if (child instanceof T.InstancedMesh) child.dispose();
      if (child instanceof T.Mesh) child.geometry.dispose();
    }
    ball.material.dispose();
    ink.dispose();
    ivory.dispose();
  }
  return { group, duration, frame, dispose };
}
