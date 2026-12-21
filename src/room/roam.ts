import { court, gateX, gateZ, atCourt } from "./sideline";
import { reduced } from "../site";
import { height } from "./surf";
import { MathUtils as M } from "three";

const { clamp, lerp, smoothstep } = M;
const PI = Math.PI;
const shortest = (from: number, to: number) =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
type Pose = {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  eyes: number;
  detail: number;
};
const pose = (
  x: number,
  z: number,
  yaw: number,
  pitch: number,
  eyes = 1.535,
  detail = 0,
): Pose => ({ x, z, yaw, pitch, eyes, detail });
const table = () => pose(-2.255, 1.981, -0.167, -0.273, 1.355);
const breakfast = () => pose(-1.697, 1.37, -0.315, -0.597, 1.344, 1);
const insideDoor = () => pose(0, 1.33, 0, -0.24);
const mat = () => pose(0, -1.69, PI, -0.05);
const horizon = () =>
  pose(0.47, -5.38, innerWidth / innerHeight < 0.93 ? -1.045 : -0.708, -0.059);
const access = () => pose(gateX - 0.94, gateZ, -1.04, -0.008);
const sideline = () => pose(court.x - 7.25, gateZ, -0.739, 0.047);
const edge = () => pose(0.14, -13.6, 0, -0.085);
const aisle = () => pose(-0.93, 1.566, -1.19, -0.18);
const gallery = () => pose(-1.94, 1.355, PI, -0.132, 1.265);
const berth = () => pose(-2.72, 1.682, 1.245, -0.438, 1.39);
const cab = () => pose(0.24, 1.049, -1.715, -0.337, 1.613);
const seat = () => pose(1.218, 1.677, -1.454, -0.402, 1.298);
export type Stop =
  | "table"
  | "breakfast"
  | "door"
  | "shore"
  | "van"
  | "outside"
  | "back"
  | "bed"
  | "cockpit"
  | "gallery"
  | "seat"
  | "look"
  | "court"
  | "sea"
  | "kitchen";
type Leg = { from: Pose; to: Pose; span: number; u: number };
export function navigation() {
  const p = table(),
    keys = new Set<string>();
  const route: Leg[] = [];
  let open = false,
    door = 0,
    turn = p.yaw,
    pitch = p.pitch,
    velX = 0,
    velZ = 0;
  let stride = 0,
    bob = 0,
    targetEye = p.eyes,
    stickX = 0,
    stickY = 0;
  let destination: Stop | "" = "table";
  function stop() {
    route.length = 0;
    keys.clear();
    velX = velZ = stickX = stickY = 0;
    turn = p.yaw;
    pitch = p.pitch;
    targetEye = p.eyes;
    destination = "";
  }
  function line(to: Pose, span?: number) {
    const from = { ...(route.at(-1)?.to ?? p) };
    to.yaw = shortest(from.yaw, to.yaw);
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const seconds =
      span ??
      Math.max(
        length / (Math.min(from.z, to.z) < -2 ? 3.05 : 1.67),
        Math.abs(to.yaw - from.yaw) / 2.46,
        0.55,
      );
    if (
      length < 0.015 &&
      Math.abs(to.yaw - from.yaw) < 0.024 &&
      Math.abs(to.pitch - from.pitch) < 0.024 &&
      Math.abs(to.eyes - from.eyes) < 0.015 &&
      Math.abs(to.detail - from.detail) < 0.001
    )
      return;
    if (reduced.matches) {
      Object.assign(p, to);
      turn = p.yaw;
      pitch = p.pitch;
      targetEye = p.eyes;
    } else route.push({ from, to, u: 0, span: seconds });
  }
  function fromCourt() {
    // Lead the camera away from the court, past the fence.
    const yaw = 1.4;
    Object.assign(p, pose(gateX, gateZ, yaw, -0.04));
    stop();
    bob = 0;
    line(
      {
        ...p,
        x: gateX - 1.72 * Math.sin(yaw),
        z: gateZ - 1.72 * Math.cos(yaw),
      },
      0.95,
    );
  }
  const atThreshold = () => p.z > -1.18 && p.z < 0.43;
  const byDoor = () => p.z > 0 && Math.abs(p.x) < 0.53;
  const outside = () => p.z < -0.064;
  const facingVan = () => Math.cos(p.yaw - Math.atan2(p.x, p.z)) > 0.22;
  function toggle() {
    if (
      (atThreshold() || route.some((leg) => leg.from.z * leg.to.z < 0)) &&
      open
    )
      return;
    open = !open;
    if (reduced.matches) door = open ? 1 : 0;
  }
  function visit(place: Stop) {
    stop();
    destination = place;
    if (place === "look" || place === "sea") {
      const yaw = place === "look" ? Math.atan2(p.x + 0.94, p.z) : 0;
      line({ ...p, yaw, pitch: place === "look" ? -0.015 : -0.087 }, 1.28);
      return;
    }
    if (place === "court") {
      if (!outside()) {
        if (!byDoor() || Math.abs(p.x) > 0.24) toDoor();
        if (!open) toggle();
        line(pose(0.17, -2.44, -0.59, -0.065), 1.95);
      } else if (p.z > -1.44) line(pose(0.15, -2.14, -0.64, -0.06));
      if (p.x < gateX - 0.5) line(access());
      line(sideline());
      return;
    }
    if (p.x > gateX - 0.5 && outside()) line({ ...access(), yaw: 1.54 });
    const toSand = place === "shore" || place === "outside" || place === "van";
    if (outside() && !toSand) {
      if (!open) toggle();
      if (Math.abs(p.x) > 0.37 || p.z < -2) line(mat());
      line(pose(0, 1.322, PI, -0.09), 1.75);
      if (place === "back") line(pose(-0.1, 1.365, 1.532, -0.23), 0.85);
    }
    if (place === "back") return;
    if (toSand) {
      if (!outside()) {
        if ((!byDoor() || Math.abs(p.x) > 0.24) && !atThreshold()) toDoor();
        if (!open) toggle();
        line(horizon(), 3.58);
      }
      if (place === "shore") line(edge());
      if (place === "van") line(mat());
      return;
    }
    function toDoor() {
      if (p.x < -1.35 && p.z > 1.4) line(aisle(), 0.935);
      if (p.x > 0.81) {
        line(pose(1.254, 1.087, -0.48, -0.25), 0.69);
        line(pose(0.47, 1.165, 1.095, -0.22), 0.81);
      }
      line(insideDoor(), 0.91);
    }
    if (place === "door") {
      toDoor();
      return;
    }
    // Stay on the clear side of the dinette and wheel arches.
    if (!outside() && p.x > 0.81 && place !== "seat") {
      line(pose(1.259, 1.076, -1.76, -0.28, 1.54), 0.61);
      line(cab(), 0.74);
    }
    if (!outside() && p.z < 1.255 && p.x > -0.49)
      line(pose(0, 1.344, 1.06, -0.16), 0.83);
    if (place === "cockpit" || place === "seat" || place === "kitchen") {
      if (p.x < -1.25) line(aisle(), 0.88);
      if (place === "kitchen")
        line(pose(0.054, 0.573, -2.95, -0.393, 1.314), 1.26);
      else {
        line(cab(), 1.04);
        if (place === "seat") {
          line(pose(1.254, 1.09, -1.98, -0.31, 1.56), 0.75);
          line(seat(), 0.78);
        }
      }
    } else {
      if (p.x > -0.54 || outside()) line(pose(-0.85, 1.524, 1.23, -0.15), 0.86);
      if (place === "gallery") line(gallery());
      if (place === "bed") line(berth());
      if (place === "table") line(table());
      if (place === "breakfast") line(breakfast(), 0.86);
    }
  }
  function walkable(x: number, z: number) {
    if (Math.abs(x) > 8.85 || z < -14) return false;
    if (z < -1.09) {
      // Keep clear of the two benches outside the mesh fence.
      if (
        x > gateX - 1.12 &&
        x < gateX + 0.05 &&
        Math.abs(z - court.z - 2) < 1.54
      )
        return false;
      if (x > gateX - 0.18 && (z < gateZ - 2.1 || z > gateZ + 1.73))
        return false;
      return x < court.x - 5.25;
    }
    if (Math.abs(x) < 0.283 && door > 0.91 && z <= 0.48) return true;
    if (z < 0.315) return false;
    if (x < -3.378 || x > 0.866) return false;
    if (x < -0.48 && z < 1.34) return false;
    if (x < -0.88) return z < 1.992;
    if (x < 0.72) return z < 1.576;
    return z < 1.956;
  }
  function move(dx: number, dz: number) {
    if (p.x > 0.866 && !outside()) {
      if (dx < 0 || Math.abs(dz) > 0.001) {
        p.z = lerp(p.z, 1.105, 0.21);
        if (p.z < 1.246) p.x = Math.max(0.81, p.x - Math.hypot(dx, dz));
      }
      return;
    }
    if (walkable(p.x + dx, p.z)) p.x += dx;
    else if (dx > 0 && p.x <= -0.88 && p.x > -0.98 && p.z > 1.57)
      p.z = Math.max(1.57, p.z - dx);
    if (walkable(p.x, p.z + dz)) p.z += dz;
  }
  function gotoFloor(x: number, z: number) {
    stop();
    if (outside()) {
      if (z > -1.08 && Math.abs(x) < 0.7) {
        visit("back");
        return;
      }
      if (x > gateX - 0.2 && z > gateZ - 2.2) {
        visit("court");
        return;
      }
      if (atCourt(p.x, p.z)) line({ ...access(), yaw: 1.54 });
      line({ ...p, x: clamp(x, -8.8, gateX - 1.25), z: clamp(z, -14, -1.18) });
    } else if (z < 0.2 && Math.abs(x) < 0.53) {
      if (open) visit("outside");
      else visit("door");
    } else if (walkable(x, z)) {
      if (p.x < -0.7 && z < 1.4) line(insideDoor());
      else if (p.z < 1.34 && x < -0.7) line(pose(0, 1.47, 1.21, -0.24));
      line({ ...p, x, z, eyes: 1.53, detail: 0 });
    }
  }
  function look(dx: number, dy: number) {
    if (route.length) stop();
    destination = "";
    turn += dx;
    pitch = clamp(pitch + dy, -1.26, 0.86);
    if (reduced.matches) {
      p.yaw = turn;
      p.pitch = pitch;
    }
  }
  const held = (code: string) => Number(keys.has(code));
  function step(dt: number) {
    const x = p.x,
      z = p.z;
    door = clamp(door + ((open ? 1 : -1) * dt) / 1.04, 0, 1);
    const leg = route[0];
    if (leg) {
      const cross = leg.from.z * leg.to.z < 0;
      if (!cross || door > 0.82) {
        leg.u = Math.min(1, leg.u + dt / leg.span);
        const u = leg.u * leg.u * (3 - 2 * leg.u);
        for (const k of ["x", "z", "yaw", "pitch", "eyes", "detail"] as const)
          p[k] = lerp(leg.from[k], leg.to[k], u);
        turn = p.yaw;
        pitch = p.pitch;
        targetEye = p.eyes;
        if (leg.u >= 1) route.shift();
      }
    } else {
      const damp = reduced.matches ? 1 : 1 - Math.exp(-dt * 21);
      turn += dt * 1.67 * (held("ArrowLeft") - held("ArrowRight"));
      p.yaw = lerp(p.yaw, turn, damp);
      p.pitch = lerp(p.pitch, pitch, damp);
      const forward =
        held("KeyW") +
        held("ArrowUp") -
        held("KeyS") -
        held("ArrowDown") +
        stickY;
      const side = held("KeyD") - held("KeyA") + stickX;
      if (forward || side) {
        p.detail = reduced.matches ? 0 : Math.max(0, p.detail - dt * 3);
        targetEye = 1.54;
        destination = "";
      }
      const speed =
        lerp(1.28, 3.15, smoothstep(-p.z, 1, 4)) /
        Math.max(1, Math.hypot(forward, side));
      const c = Math.cos(p.yaw),
        s = Math.sin(p.yaw);
      velX = lerp(velX, speed * (side * c - forward * s), damp);
      velZ = lerp(velZ, speed * (-forward * c - side * s), damp);
      move(velX * dt, velZ * dt);
      p.eyes = lerp(p.eyes, targetEye, 1 - Math.exp(-dt * 5));
      // Guide a free walk through the gate to the sideline.
      // Trigger once on entry so closing the study keeps the visitor here.
      if (!atCourt(x, z) && atCourt(p.x, p.z)) visit("court");
    }
    const pace = Math.hypot(p.x - x, p.z - z);
    stride += pace;
    bob = lerp(
      bob,
      Math.min(1, pace / (dt * 1.62 + 0.001)),
      1 - Math.exp(-dt * 9),
    );
    const ground =
      lerp(height(p.z), court.y, smoothstep(p.x, gateX - 0.72, gateX - 0.1)) +
      0.2 * smoothstep(p.z, -0.81, -0.385) +
      0.193 * smoothstep(p.z, -0.492, -0.125) +
      0.197 * smoothstep(p.z, -0.253, 0.196);
    return (
      ground +
      p.eyes +
      (reduced.matches ? 0 : Math.sin(stride * 9.6) * bob * 0.009)
    );
  }
  return {
    p,
    keys,
    visit,
    step,
    fromCourt,
    gotoFloor,
    look,
    stop,
    toggle,
    byDoor,
    outside,
    facingVan,
    atThreshold,
    stick(x: number, y: number) {
      if (route.length && (x || y)) stop();
      stickX = x;
      stickY = y;
    },
    get moving() {
      return !!(
        route.length ||
        keys.size ||
        stickX ||
        stickY ||
        door !== Number(open) ||
        Math.abs(p.pitch - pitch) + Math.abs(p.yaw - turn) > 0.00015 ||
        Math.abs(velX) + Math.abs(velZ) > 0.0002 ||
        Math.abs(targetEye - p.eyes) > 0.0001 ||
        (!reduced.matches && bob > 0.001)
      );
    },
    get busy() {
      return route.length > 0;
    },
    get dest() {
      return destination;
    },
    get door() {
      return door;
    },
    get open() {
      return open;
    },
  };
}
