// Metres and seconds. The origin is the ground directly below the basket.
// A 45 cm hoop must admit the whole ball before the crossing counts.
import { Vector3 } from "three";
export const RIM = 3.05,
  R = 0.226,
  BALL = 0.119,
  ARC = 6.75,
  CORNER = 6.6;
export const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
export const sweet = 0.56,
  maxHold = 0.76;
export function releaseWindow(distance: number, moving = false) {
  return (0.086 - 0.034 * clamp((distance - 3) / 6)) * (moving ? 0.78 : 1);
}
export function inWindow(press: number, half: number, target = sweet) {
  return Math.abs(press - target) <= half + 1e-9;
}
const g = 9.81;
export function release(
  origin: Vector3,
  press: number,
  dunk: boolean,
  half = releaseWindow(Math.hypot(origin.x, origin.z)),
  target = sweet,
  variation = Math.random(),
) {
  const position = origin.clone(),
    velocity = new Vector3();
  const d = Math.hypot(origin.x, origin.z);
  // A green release goes to the centre. Just outside green, vary the
  // launch depth, never the score. Bigger errors also widen the aim.
  const delta = clamp(press, 0, maxHold) - target;
  const error =
    dunk || inWindow(press, half, target) ? 0 : (Math.abs(delta) - half) / half;
  const offset =
    Math.sign(delta) *
    Math.min(
      0.32 + 0.021 * d,
      (0.023 + error * (delta < 0 ? 0.11 : 0.205)) * (0.43 + 1.14 * variation),
    );
  const miss = error ? offset : 0;
  const t = dunk ? 0.105 : Math.max(0.84, 0.61 + d * 0.086);
  velocity.set(-origin.x, 0, -origin.z);
  if (d > 0.01) {
    velocity.multiplyScalar((1 + miss / d) / t);
    const side =
      Math.min(
        1.1,
        error * (0.065 + 0.205 * Math.abs(variation - 0.5) * 2) +
          0.105 * error ** 2,
      ) * (variation < 0.5 ? -1 : 1);
    velocity.x += (side * origin.z) / (t * d);
    velocity.z -= (side * origin.x) / (t * d);
  }
  velocity.y = (RIM - origin.y) / t + g * t * 0.5;
  return {
    position,
    velocity,
    time: 0,
    made: false,
    rim: false,
    board: false,
    bounces: 0,
    netImpact: 0,
    boardImpact: 0,
    rimImpact: 0,
    floorImpact: 0,
    lastRim: -1,
  };
}
export type Shot = ReturnType<typeof release>;

// In court coordinates, the pad sits outside the baseline at z = −2.38.
// Treat its foot as continuous to the fence: the slit behind it is narrower
// than the player's body and must never become an unreachable resting place.
function courtEdges(p: Vector3, v: Vector3) {
  if (p.z < -2 && Math.abs(p.x) < 0.36) {
    const padded = p.y < 1.86 + BALL;
    const front = -2.38 + (padded ? 0.215 : 0.115);
    const half = p.z < -2.38 ? 0.23 : padded ? 0.19 : 0.105;
    const x = p.x - clamp(p.x, -half, half);
    const z = Math.max(0, p.z - front);
    const d = Math.hypot(x, z);
    if (d < BALL) {
      // The normal rotates around the padded corners. If a falling ball
      // crosses from steel to the wider pad, resolve the shallowest axis.
      const side = half - Math.abs(p.x) < front - p.z;
      const nx = d ? x / d : side ? Math.sign(p.x) || 1 : 0;
      const nz = d ? z / d : side ? 0 : 1;
      p.x = (!d && side ? nx * half : clamp(p.x, -half, half)) + BALL * nx;
      p.z = (d || side ? Math.min(front, p.z) : front) + BALL * nz;
      const impact = Math.min(0, nx * v.x + nz * v.z);
      v.x -= 1.36 * impact * nx;
      v.z -= 1.36 * impact * nz;
    }
  }
  // The chain-link fences absorb most of the normal velocity. The halfway
  // line and the beach entrance are open: brake on the apron instead.
  const edge = 8.86 - BALL,
    back = -3.1 + BALL;
  const gate = p.z > 5.46 && p.z < 10.06;
  if (p.z < back) {
    p.z = back;
    if (v.z < 0) v.z *= -0.37;
  }
  if (Math.abs(p.x) > edge) {
    p.x = Math.sign(p.x) * edge;
    if (v.x * p.x > 0) v.x *= gate && p.x < 0 ? 0 : -0.37;
  }
  if (gate && p.x < -7.5 && v.x < 0)
    v.x = Math.max(v.x, -Math.sqrt(18 * (p.x + edge)));
  if (p.z > 12.425) {
    p.z = Math.min(p.z, 13.3);
    v.z = Math.min(v.z, Math.sqrt(18 * (13.3 - p.z)));
  }
}

// The glass, outer trim, bracket and iron in park.ts. Use one envelope
// for the board so the ball glides over the target lines and padded edges.
const front = -0.3615,
  back = -0.4485,
  boardHalf = 0.925,
  bottom = 2.924,
  top = 4.026,
  iron = BALL + 0.016;

// A sphere against a box, including edge, underside and rear strikes.
// Substeps are at most 1/240 s, so a live shot first touches an outer face.
function boxContact(
  shot: Shot,
  half: number,
  low: number,
  high: number,
  rear: number,
  face: number,
) {
  const { position: p, velocity: v } = shot;
  const dx = p.x - clamp(p.x, -half, half),
    dy = p.y - clamp(p.y, low, high),
    dz = p.z - clamp(p.z, rear, face);
  const square = dx * dx + dy * dy + dz * dz;
  if (square >= BALL * BALL) return;
  const d = Math.sqrt(square);
  const nx = d ? dx / d : 0,
    ny = d ? dy / d : 0,
    nz = d ? dz / d : p.z >= (rear + face) / 2 ? 1 : -1;
  p.x += nx * (BALL - d);
  p.y += ny * (BALL - d);
  p.z = d ? p.z + nz * (BALL - d) : nz > 0 ? face + BALL : rear - BALL;
  const impact = -(nx * v.x + ny * v.y + nz * v.z);
  if (impact <= 0) return;
  // Preserve the calibrated bank losses on the front, rotating the
  // normal response around the frame for off-axis strikes.
  v.x = (v.x + impact * nx) * 0.86 + 0.72 * impact * nx;
  v.y = (v.y + impact * ny) * 0.91 + 0.72 * impact * ny;
  v.z = (v.z + impact * nz) * 0.86 + 0.72 * impact * nz;
  if (impact > 0.1) shot.boardImpact = Math.max(shot.boardImpact, impact);
  shot.board = true;
}

function basketContact(shot: Shot) {
  const { position: p, velocity: v } = shot;
  if (
    p.y < bottom - BALL ||
    p.y > top + BALL ||
    p.z > R + iron ||
    p.z < back - BALL ||
    Math.abs(p.x) > boardHalf + BALL
  )
    return;
  if (p.z < front + BALL) boxContact(shot, boardHalf, bottom, top, back, front);
  if (p.z < -0.226 + BALL && Math.abs(p.x) < 0.066 + BALL)
    boxContact(shot, 0.066, 3.0075, 3.0725, -0.394, -0.226);
  const radial = Math.hypot(p.x, p.z),
    dy = p.y - RIM;
  const dist = Math.hypot(radial - R, dy);
  if (dist >= iron) return;
  const scale = dist ? (1 - R / radial) / dist : 0;
  const nx = p.x * scale,
    nz = p.z * scale,
    ny = dist ? dy / dist : 1;
  p.x += nx * (iron - dist);
  p.z += nz * (iron - dist);
  p.y += ny * (iron - dist);
  const impact = -(v.x * nx + v.z * nz + v.y * ny);
  if (impact > 0) {
    if (shot.time - shot.lastRim > 0.065 && impact > 0.33) {
      shot.rimImpact = impact;
      shot.lastRim = shot.time;
    }
    v.x += nx * 1.68 * impact;
    v.y += ny * 1.68 * impact;
    v.z += nz * 1.68 * impact;
    v.multiplyScalar(0.94);
    shot.rim = true;
  }
  // The back iron can squeeze the ball against the board. Keep the
  // correction on the glass, sliding along its least-displacement axis.
  if (p.z < front + BALL) {
    boxContact(shot, boardHalf, bottom, top, back, front);
    const edge = R + Math.sqrt(Math.max(0, iron ** 2 - (p.y - RIM) ** 2));
    const x = Math.sqrt(Math.max(0, edge ** 2 - p.z ** 2));
    const y = Math.sqrt(
      Math.max(0, iron ** 2 - (Math.hypot(p.x, p.z) - R) ** 2),
    );
    if (x <= Math.abs(p.x) || y <= Math.abs(p.y - RIM)) return;
    if (x - Math.abs(p.x) < y - Math.abs(p.y - RIM))
      p.x = Math.sign(p.x || 1) * x;
    else p.y = RIM + Math.sign(p.y - RIM || 1) * y;
  }
}

export function step(s: Shot, dt: number) {
  const { position: p, velocity: v } = s;
  const h = p.y;
  s.time += dt;
  if (s.bounces && p.y === BALL && v.y === 0) {
    // Static contact has no more vertical impulses. Integrate rolling
    // resistance to a finite stop, including the last fractional step.
    const speed = Math.hypot(v.x, v.z);
    if (!speed) return;
    const travel = Math.min(dt, speed / 0.82);
    const fraction = Math.max(0, 1 - (0.82 * dt) / speed);
    p.addScaledVector(v, 0.5 * (1 + fraction) * travel);
    v.multiplyScalar(fraction);
    courtEdges(p, v);
    return;
  }
  p.addScaledVector(v, dt);
  p.y -= 0.5 * g * dt * dt;
  v.y -= dt * g;
  if (s.bounces) {
    const drag = Math.exp(-0.19 * dt);
    v.x *= drag;
    v.z *= drag;
  }
  if (s.bounces || (p.y < 2.7 && v.y < 0)) courtEdges(p, v);
  // A bouncing ball can still strike the frame from behind or below.
  basketContact(s);
  if (
    !s.bounces &&
    !s.made &&
    h > RIM &&
    p.y <= RIM &&
    Math.hypot(p.x, p.z) < R - iron &&
    v.y < 0
  ) {
    s.made = true;
    // The net takes out most of the horizontal velocity.
    v.x = v.x * 0.24 - p.x;
    v.z = v.z * 0.24 - p.z;
    v.y *= 0.67;
  }
  // Nylon starts to load below the ring. Only the first downward
  // crossing counts, never a later hop off the floor.
  if (s.made && !s.bounces && h > RIM - 0.09 && p.y <= RIM - 0.09)
    s.netImpact = -v.y;
  if (p.y < BALL && v.y < 0) {
    // Recover the actual impact speed, excluding the tiny portion of
    // this step below the floor. Small hops lose energy faster than the
    // first rebound and settle into rolling without repeated tapping.
    const speed = Math.sqrt(Math.max(0, v.y * v.y - 2 * g * (BALL - p.y)));
    if (speed > 0.54) s.floorImpact = Math.max(s.floorImpact, speed);
    p.y = BALL;
    v.y = speed < 0.68 ? 0 : speed * Math.min(0.68, 0.47 + speed * 0.038);
    const grip = 1 - Math.min(0.26, 0.047 * speed);
    v.x *= grip;
    v.z *= grip;
    s.bounces++;
  }
}
