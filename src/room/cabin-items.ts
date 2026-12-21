import * as T from "three";
import { ballGrain, walnutGrain, seeded, type Grain } from "./grain";
import { takeGrain } from "./cabin-preload";
import { photoTexture } from "./finishes";
import { coffee, meal } from "./breakfast";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type P = [number, number, number];
const pi = Math.PI,
  tau = pi * 2,
  up = new T.Vector3(0, 1, 0);
const brass = 0xe8b55d,
  nickel = 0xded7c7,
  black = 0x1a1a22,
  cream = 0xfff3db;
const origin: P = [0, 0, 0];

// Each object has its own transform and pickable surfaces, batched by finish.
export class ObjectKit {
  readonly group = new T.Group();
  private readonly bins = new Map<T.Material, T.BufferGeometry[]>();
  constructor(
    readonly base: T.Material,
    readonly metal: T.Material,
  ) {}
  put(source: T.BufferGeometry, col: number, p: P = origin, mat = this.base) {
    const g = source.index ? source.toNonIndexed() : source;
    if (g !== source) source.dispose();
    g.translate(...p);
    const count = g.getAttribute("position").count;
    const colors = new Float32Array(3 * count),
      color = new T.Color(col);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    if (!this.bins.has(mat)) this.bins.set(mat, []);
    this.bins.get(mat)!.push(g);
  }
  box(col: number, p: P, size: P, r = 0, mat = this.base, yaw = 0) {
    this.put(
      (r
        ? new RoundedBoxGeometry(...size, 1, r)
        : new T.BoxGeometry(...size)
      ).rotateY(yaw),
      col,
      p,
      mat,
    );
  }
  rod(
    col: number,
    from: P,
    to: P,
    r: number,
    mat = this.metal,
    n = 10,
    endRadius = r,
  ) {
    const a = new T.Vector3(...from),
      b = new T.Vector3(...to);
    const rot = new T.Quaternion().setFromUnitVectors(
      up,
      b.clone().sub(a).normalize(),
    );
    this.put(
      new T.CylinderGeometry(endRadius, r, a.distanceTo(b), n).applyQuaternion(
        rot,
      ),
      col,
      a.lerp(b, 0.5).toArray(),
      mat,
    );
  }
  disk(col: number, p: P, r: number, h: number, mat = this.base, n = 40) {
    this.put(new T.CylinderGeometry(r, r, h, n), col, p, mat);
  }
  ring(col: number, p: P, r: number, wire: number, mat = this.metal, n = 52) {
    this.put(new T.TorusGeometry(r, wire, 5, n).rotateX(-pi / 2), col, p, mat);
  }
  sphere(col: number, p: P, size: P, yaw = 0, n = 14, mat = this.base) {
    this.put(
      new T.SphereGeometry(1, n, Math.max(4, n >> 1))
        .scale(...size)
        .rotateY(yaw),
      col,
      p,
      mat,
    );
  }
  curve(
    col: number,
    path: P[],
    wire: number,
    mat = this.base,
    closed = false,
    n = 20,
  ) {
    const spline = new T.CatmullRomCurve3(
      path.map((p) => new T.Vector3(...p)),
      closed,
    );
    this.put(new T.TubeGeometry(spline, n, wire, 5, closed), col, origin, mat);
  }
  bake() {
    for (const [mat, geos] of this.bins) {
      const mesh = new T.Mesh(mergeGeometries(geos), mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      for (const g of geos) g.dispose();
    }
    this.bins.clear();
  }
}

function painted(
  w: number,
  h: number,
  fn: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  fn(canvas.getContext("2d")!);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return new T.MeshStandardMaterial({
    map: texture,
    vertexColors: true,
    roughness: 0.7,
  });
}

// Quarter-cut walnut, with dark pores following the long axis.
function walnut(pattern?: ImageData) {
  const wood = painted(512, 256, (c) => {
    c.putImageData(pattern ?? walnutGrain(), 0, 0);
  });
  wood.roughness = 0.41;
  return wood;
}

function turntable(k: ObjectKit, wood: T.Material) {
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const x = i * 0.18,
        z = j * 0.148;
      k.disk(0x342525, [x, 0.008, z], 0.023, 0.016);
      k.disk(brass, [x, 0.018, z], 0.022, 0.012, k.metal);
    }

  k.box(0x241d1b, [0, 0.029, 0], [0.43, 0.019, 0.376], 0.007);
  k.box(0x82523d, [0, 0.039, 0], [0.439, 0.003, 0.385], 0.0015, k.metal);
  k.box(0xfff4e0, [0, 0.063, 0], [0.441, 0.047, 0.388], 0.006, wood);
  k.box(0x281d1b, [0, 0.085, 0], [0.438, 0.004, 0.385], 0.002);
  k.box(0xcbbda7, [0, 0.087, 0], [0.435, 0.003, 0.382], 0.0015, wood);
  // Inset brushed face plate with an etched switch and cue lamp.
  k.box(
    0x27252a,
    [-0.141, 0.062, 0.194],
    [0.112, 0.026, 0.003],
    0.002,
    k.metal,
  );
  k.box(0xbca782, [-0.149, 0.062, 0.196], [0.068, 0.003, 0.001], 0, k.metal);
  k.rod(0xc1874e, [-0.104, 0.062, 0.196], [-0.104, 0.062, 0.198], 0.003);
  for (const j of [-1, 1])
    k.rod(
      nickel,
      [-0.141 + j * 0.05, 0.062, 0.195],
      [-0.141 + j * 0.05, 0.062, 0.197],
      0.0016,
    );
  const x = -0.028;
  k.disk(black, [x, 0.093, 0], 0.169, 0.012);
  k.disk(nickel, [x, 0.104, 0], 0.168, 0.016, k.metal, 64);
  k.ring(0x755336, [x, 0.102, 0], 0.168, 0.0016);
  k.disk(black, [x, 0.114, 0], 0.167, 0.007);

  for (const y of [0.096, 0.1, 0.104, 0.109])
    k.ring(0x504845, [x, y, 0], 0.168, 0.00072, k.metal, 72);
  const lp = painted(768, 768, (c) => {
    // The stamper bands catch broad window-shaped highlights; the real
    // surface reflections and center spindle are lit by the room.
    c.translate(384, 384);
    const g = c.createConicGradient(-0.65, 0, 0);
    for (let i = 0; i < 2; i++) {
      for (const [j, color] of [
        "#0c0b0b",
        "#17191e",
        "#41444a",
        "#23262b",
        "#141417",
        "#101116",
        "#0d0c0c",
        "#23252a",
        "#13151a",
        "#0c0b0b",
      ].entries())
        g.addColorStop(0.5 * i + j / 18, color);
    }
    c.fillStyle = g;
    c.fillRect(-384, -384, 768, 768);
    const rnd = seeded(823);
    for (let d = 128; d <= 382; d += 2) {
      c.lineWidth = 0.6 + rnd();
      c.beginPath();
      c.arc(0, 0, d, 0, tau);
      c.strokeStyle = rnd() < 0.43 ? "#aaa49825" : "#00000070";
      c.stroke();
    }
    for (const d of [144, 181, 228, 265, 326, 365, 380]) {
      c.beginPath();
      c.arc(0, 0, d, 0, tau);
      c.lineWidth = 2;
      c.strokeStyle = "#030304";
      c.stroke();
      c.beginPath();
      c.arc(0, 0, d + 2, 0, tau);
      c.lineWidth = 0.8;
      c.strokeStyle = "#c2b9aa50";
      c.stroke();
    }
    c.beginPath();
    c.arc(0, 0, 122, 0, tau);
    c.fillStyle = "#b44e2c";
    c.fill();
    for (const d of [55, 107, 112]) {
      c.beginPath();
      c.arc(0, 0, d, 0, tau);
      c.strokeStyle = "#f2cf967a";
      c.lineWidth = 1.6;
      c.stroke();
    }
    c.font = "italic 700 37px Georgia";
    c.textAlign = "center";
    c.fillStyle = "#ffe4ac";
    c.fillText("Coast", 0, -44);
    c.font = "700 14px Arial";
    c.fillText("A", -78, 6);
    c.fillText("33⅓", 77, 6);
    c.font = "700 11px Arial";
    c.fillText("STEREO", 0, 75);
    c.font = "600 8px Arial";
    c.fillText("L O N G   P L A Y", 0, 89);
  });
  lp.roughness = 0.26;
  lp.metalness = 0.25;
  lp.envMapIntensity = 0.32;
  // Keep the reflections facing the window while the paper label turns.
  const label = new T.CircleGeometry(0.053, 48);
  const uv = label.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(
      i,
      0.5 + ((uv.getX(i) - 0.5) * 0.053) / 0.166,
      0.5 + ((uv.getY(i) - 0.5) * 0.053) / 0.166,
    );
  }
  const center = new ObjectKit(lp, k.metal);
  center.put(label.rotateX(-pi / 2), 0xffffff);
  center.bake();
  center.group.position.set(x, 0.1184, 0);
  k.group.add(center.group);
  k.put(
    new T.CircleGeometry(0.166, 80).rotateX(-pi / 2),
    0xffffff,
    [x, 0.118, 0],
    lp,
  );
  k.ring(0x171618, [x, 0.118, 0], 0.166, 0.00084, k.metal, 80);
  k.disk(0x1b1615, [x, 0.1189, 0], 0.0057, 0.0017);
  k.disk(nickel, [x, 0.126, 0], 0.0038, 0.014, k.metal, 16);
  k.sphere(nickel, [x, 0.133, 0], [0.0038, 0.002, 0.0038], 0, 10, k.metal);
  // Lift lever, counterweight ridges and arm rest.
  k.disk(0x574c42, [0.176, 0.106, -0.055], 0.0095, 0.031, k.metal, 20);
  k.box(black, [0.17, 0.12, -0.055], [0.037, 0.006, 0.012], 0.003);
  k.rod(nickel, [0.187, 0.107, -0.082], [0.19, 0.14, -0.043], 0.0021);
  k.sphere(black, [0.19, 0.14, -0.043], [0.0038, 0.0038, 0.009]);
  for (let i = 0; i < 4; i++) {
    const z = -0.176 + i * 0.005;
    k.rod(
      0x453a34,
      [0.171, 0.144, z],
      [0.171, 0.144, z + 0.0014],
      0.0205,
      k.metal,
      22,
    );
  }
  for (const s of [-1, 1]) {
    k.rod(
      nickel,
      [0.171 + s * 0.018, 0.144, -0.125],
      [0.171 + s * 0.024, 0.144, -0.125],
      0.011,
      k.metal,
      20,
    );
    k.rod(
      black,
      [0.171 + s * 0.024, 0.144, -0.125],
      [0.171 + s * 0.025, 0.144, -0.125],
      0.006,
    );
  }
  k.disk(0x312c27, [0.171, 0.098, -0.134], 0.031, 0.021);
  k.disk(nickel, [0.171, 0.118, -0.134], 0.023, 0.02, k.metal);
  k.rod(
    0x413330,
    [0.171, 0.144, -0.174],
    [0.171, 0.144, -0.12],
    0.019,
    k.metal,
    18,
  );
  k.rod(nickel, [0.171, 0.144, -0.175], [0.171, 0.144, -0.153], 0.02);
  k.rod(nickel, [0.171, 0.144, -0.13], [0.141, 0.141, 0.031], 0.005);
  k.rod(nickel, [0.141, 0.141, 0.031], [0.095, 0.14, 0.089], 0.005);
  k.box(
    black,
    [0.094, 0.13, 0.089],
    [0.022, 0.018, 0.048],
    0.002,
    k.base,
    -0.76,
  );
  k.box(
    nickel,
    [0.094, 0.141, 0.089],
    [0.025, 0.008, 0.052],
    0.003,
    k.metal,
    -0.76,
  );
  k.box(
    0x8c3020,
    [0.087, 0.126, 0.096],
    [0.017, 0.009, 0.027],
    0.003,
    k.base,
    -0.76,
  );
  k.rod(nickel, [0.103, 0.142, 0.095], [0.125, 0.152, 0.114], 0.0023);
  for (const z of [0.085, 0.096])
    k.disk(black, [0.094, 0.145, z], 0.0023, 0.002, k.base, 10);
  k.rod(black, [0.173, 0.054, 0.192], [0.173, 0.054, 0.201], 0.024);
  k.rod(nickel, [0.173, 0.054, 0.2], [0.173, 0.054, 0.218], 0.021, k.metal, 32);
  k.rod(
    0xb8a993,
    [0.173, 0.054, 0.218],
    [0.173, 0.054, 0.2186],
    0.018,
    k.metal,
    36,
  );
  for (let i = 0; i < 3; i++)
    k.rod(
      0x635f5b,
      [0.173, 0.054, 0.205 + i * 0.004],
      [0.173, 0.054, 0.206 + i * 0.004],
      0.0214,
      k.metal,
      32,
    );
  k.rod(black, [0.173, 0.063, 0.218], [0.173, 0.071, 0.218], 0.0016);
  k.disk(nickel, [-0.19, 0.09, 0.16], 0.012, 0.005, k.metal, 20);
  return center.group;
}

function controller(k: ObjectKit) {
  k.box(0x302f37, [0, 0.037, -0.019], [0.169, 0.044, 0.082], 0.019);
  k.box(0x15151f, [0, 0.059, -0.029], [0.06, 0.005, 0.039], 0.002);
  k.box(0x85c2dd, [0, 0.048, -0.061], [0.06, 0.003, 0.002]);
  for (const j of [-1, 1]) {
    k.sphere(
      0x26242a,
      [j * 0.081, 0.028, 0.011],
      [0.032, 0.03, 0.075],
      j * 0.32,
    );
    k.disk(0x37363c, [j * 0.068, 0.046, -0.02], 0.033, 0.027);
    const sx = j * 0.033;
    k.disk(0x15141a, [sx, 0.053, 0.013], 0.021, 0.018);
    k.disk(0x615e5c, [sx, 0.064, 0.013], 0.01, 0.013);
    k.disk(black, [sx, 0.074, 0.013], 0.015, 0.008);
    k.ring(0x5d5555, [sx, 0.078, 0.013], 0.013, 0.001, k.base, 24);
    k.box(0x10101a, [j * 0.071, 0.042, -0.06], [0.032, 0.02, 0.014], 0.005);
  }
  k.box(0x131118, [-0.068, 0.064, -0.02], [0.041, 0.012, 0.013], 0.003);
  k.box(0x131118, [-0.068, 0.064, -0.02], [0.013, 0.012, 0.041], 0.003);
  for (let i = 0; i < 4; i++) {
    const x = 0.068 + 0.019 * Math.cos((i * pi) / 2),
      z = -0.019 + 0.019 * Math.sin((i * pi) / 2);
    k.disk(0x0c0c11, [x, 0.062, z], 0.008, 0.009, k.base, 12);
    k.disk(
      [0xde6747, 0x87b79d, 0x80a9dd, 0xf4ca67][i],
      [x, 0.067, z],
      0.005,
      0.002,
      k.base,
      12,
    );
  }
}

function frame(
  k: ObjectKit,
  image: HTMLImageElement,
  wood: T.Material,
  invalidate?: () => void,
) {
  k.box(0x713c23, [0, 0.21, 0], [0.322, 0.42, 0.024], 0.006);
  k.box(0xdeb77d, [0, 0.21, 0.012], [0.295, 0.393, 0.01], 0.002);
  k.box(cream, [0, 0.21, 0.017], [0.28, 0.378, 0.003]);
  for (const side of [-1, 1]) {
    k.box(
      0xfff6ea,
      [0, 0.21 + side * 0.197, 0.011],
      [0.323, 0.026, 0.025],
      0.004,
      wood,
    );
    k.put(
      new RoundedBoxGeometry(0.377, 0.025, 0.024, 2, 0.003).rotateZ(pi / 2),
      0xf6e6cd,
      [side * 0.149, 0.21, 0.011],
      wood,
    );
    k.box(0x603222, [side * 0.139, 0.21, 0.023], [0.002, 0.377, 0.001]);
    k.box(0x603222, [0, 0.21 + side * 0.187, 0.024], [0.278, 0.002, 0.001]);
    k.box(
      brass,
      [0, 0.21 + side * 0.182, 0.02],
      [0.27, 0.004, 0.003],
      0.001,
      k.metal,
    );
    k.box(
      brass,
      [side * 0.135, 0.21, 0.02],
      [0.004, 0.365, 0.003],
      0.001,
      k.metal,
    );
  }
  k.put(
    new T.BoxGeometry(0.057, 0.229, 0.012).rotateX(0.51),
    0x6a3923,
    [0, 0.115, -0.068],
  );
  const photo = new T.MeshBasicMaterial({ color: 0xf9ecda });
  const print = new T.Mesh(new T.PlaneGeometry(0.257, 0.343), photo);
  print.position.set(0, 0.21, 0.019);
  k.group.add(print);
  const rest = k.group.rotation.x;
  let tilt = 1;
  function updatePrint(dt: number, reduced: boolean) {
    if (tilt === 1) return false;
    tilt = reduced ? 1 : Math.min(1, tilt + dt / 0.42);
    // A short, damped rock around the frame's base, keeping both feet planted.
    k.group.rotation.x =
      rest + 0.09 * Math.sin(tilt * 2 * pi) * (1 - tilt) ** 2;
    return tilt < 1;
  }
  let loading = 0;
  function setPrint() {
    const id = ++loading;
    return photoTexture(image)
      .then((tex) => {
        if (id !== loading) {
          tex.dispose();
          return;
        }
        const ratio = image.naturalWidth / image.naturalHeight;
        tex.repeat.set(Math.min(1, 0.75 / ratio), Math.min(1, ratio / 0.75));
        tex.offset.set((1 - tex.repeat.x) / 2, (1 - tex.repeat.y) / 2);
        if (photo.map) {
          tilt = 0;
          photo.map.dispose();
        }
        photo.map = tex;
        photo.needsUpdate = true;
        invalidate?.();
      })
      .catch(() => {}); // A missing print leaves the paper mount visible.
  }
  return { setPrint, printReady: setPrint(), updatePrint };
}

function notebook(k: ObjectKit) {
  const w = 0.409,
    h = 0.278;
  let seed = 764;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sheet = painted(768, 512, (c) => {
    c.fillStyle = "#fff3d8";
    c.fillRect(0, 0, 768, 512);
    for (let i = 0; i < 13500; i++) {
      c.fillStyle = i % 2 ? "#ffffff55" : "#99704816";
      c.fillRect(rand() * 768, rand() * 512, rand() * 3, 0.7);
    }
    c.strokeStyle = "#909da04f";
    c.lineWidth = 1.2;
    for (let i = 0; i < 19; i++) {
      const y = i * 23 + 62;
      c.beginPath();
      c.moveTo(50, y);
      c.lineTo(341, y);
      c.stroke();
      c.beginPath();
      c.moveTo(425, y);
      c.lineTo(716, y);
      c.stroke();
    }
    c.lineWidth = 2;
    c.strokeStyle = "#514232ae";
    for (let i = 0; i < 5; i++) {
      let x = 54;
      const y = i * 23 + 83;
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < (i === 4 ? 11 : 21); j++) {
        if (rand() < 0.22) {
          x += 9;
          c.moveTo(x, y);
          continue;
        }
        c.quadraticCurveTo(x - 4, y + rand() * 14 - 22, x + 4, y - rand() * 4);
        c.quadraticCurveTo(x + 17, y - rand() * 14, x + 13, y - rand() * 2);
        x += 10 + rand() * 6;
      }
      c.stroke();
    }
    c.fillStyle = "#7e4f3734";
    c.beginPath();
    c.ellipse(196, 354, 135, 21, -0.04, 0, tau);
    c.fill();
    // A little sketch of the water on the margin.
    for (let i = 0; i < 7; i++) {
      const y = 352 + 11 * i;
      c.beginPath();
      c.moveTo(62, y);
      for (let x = 62; x < 298; x += 23)
        c.quadraticCurveTo(x + 9, y - 6, x + 23, y);
      c.stroke();
    }
    c.strokeStyle = "#8b4a2f";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(126, 327);
    c.lineTo(232, 327);
    c.lineTo(217, 345);
    c.lineTo(145, 345);
    c.closePath();
    c.fillStyle = "#903e2e7a";
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(183, 334);
    c.lineTo(183, 241);
    c.lineTo(133, 316);
    c.lineTo(181, 318);
    c.stroke();
    c.beginPath();
    c.moveTo(190, 262);
    c.lineTo(220, 319);
    c.lineTo(190, 319);
    c.closePath();
    c.stroke();
    c.fillStyle = "#5e7d844d";
    c.fill();
    c.strokeStyle = "#45312436";
    c.lineWidth = 1.1;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.roundRect(4 + i * 3, 4 + i * 3, 760 - i * 6, 504 - i * 6, 7);
      c.stroke();
    }
    const grad = c.createLinearGradient(300, 0, 468, 0);
    grad.addColorStop(0, "#69452a00");
    grad.addColorStop(0.5, "#69452a82");
    grad.addColorStop(1, "#69452a00");
    c.fillStyle = grad;
    c.fillRect(300, 0, 168, 512);
  });
  k.box(0x633526, [0, 0.008, 0], [w + 0.01, 0.012, h + 0.008], 0.005);
  k.box(0xd2a36f, [0, 0.014, 0], [w, 0.013, h], 0.005);
  k.box(cream, [0, 0.021, 0], [w, 0.009, h], 0.003);
  k.box(
    0xbe4d30,
    [-0.026, 0.013, h / 2 + 0.007],
    [0.015, 0.003, 0.048],
    0,
    k.base,
    0.24,
  );
  k.rod(
    0xd6751c,
    [0.074, 0.053, -0.08],
    [0.179, 0.039, 0.092],
    0.006,
    k.base,
    6,
  );
  k.rod(
    0xdfb680,
    [0.074, 0.053, -0.08],
    [0.064, 0.054, -0.096],
    0.006,
    k.base,
    8,
    0.001,
  );
  k.rod(black, [0.064, 0.054, -0.096], [0.062, 0.054, -0.099], 0.001);
  k.rod(nickel, [0.171, 0.04, 0.08], [0.178, 0.039, 0.091], 0.0065);
  k.rod(0x9b4a36, [0.178, 0.039, 0.091], [0.181, 0.039, 0.097], 0.006, k.base);
  const g = new T.PlaneGeometry(w, h, 32, 1).rotateX(-pi / 2);
  const a = g.getAttribute("position");
  const height = (x: number) =>
    0.026 + 0.02 * Math.abs(Math.sin((2 * pi * x) / w));
  for (let i = 0; i < a.count; i++) a.setY(i, height(a.getX(i)));
  g.computeVertexNormals();
  k.put(g, 0xffffff, origin, sheet);
  // A continuous sweep along both edges avoids strips of the page block
  // showing through the print at shallow angles.
  const block = painted(128, 64, (c) => {
    c.fillStyle = "#ead5ae";
    c.fillRect(0, 0, 128, 64);
    for (let j = 0; j < 64; j += 3) {
      c.fillStyle = j % 2 ? "#9372536b" : "#fffcd79b";
      c.fillRect(0, j, 128, 1.4);
    }
  });
  for (const sign of [-1, 1]) {
    const lip = new T.PlaneGeometry(w, 0.01, 32, 1);
    const attr = lip.getAttribute("position");
    for (let j = 0; j < attr.count; j++) {
      const x = attr.getX(j);
      attr.setY(j, attr.getY(j) > 0.0 ? height(x) - 0.00014 : 0.016);
    }
    lip.computeVertexNormals();
    k.put(
      lip.rotateY(sign > 0 ? 0 : pi),
      0xffffff,
      [0, 0, sign * (h * 0.5 - 0.00025)],
      block,
    );
  }
  // Two black lacquer bands on the pencil ferrule.
  for (let j = 0; j < 2; j++)
    k.rod(
      0x513723,
      [0.172 + j * 0.003, 0.04, 0.082 + j * 0.005],
      [0.173 + j * 0.003, 0.04, 0.083 + j * 0.005],
      0.0066,
      k.metal,
    );
}

function laptop(k: ObjectKit) {
  k.box(0x9a9a9d, [0, 0.009, 0], [0.372, 0.017, 0.254], 0.007, k.metal);
  k.box(0x434349, [0, 0.016, 0], [0.371, 0.003, 0.253], 0.001);
  k.box(
    0xb6b8bc,
    [0, 0.021, 0],
    [0.373, 0.008, 0.255],
    0.004,
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.39,
      roughness: 0.56,
    }),
  );
  k.box(0x595664, [0, 0.014, 0.127], [0.066, 0.005, 0.002], 0.001);
}

function basketball(k: ObjectKit, pattern?: Grain["ball"]) {
  // Use fewer dimples around the poles to avoid stretching the grain.
  const width = 1024,
    height = 512;
  const relief = document.createElement("canvas");
  relief.width = width;
  relief.height = height;
  const bump = relief.getContext("2d")!;
  const leather = painted(width, height, (c) => {
    const { surface, depth } = pattern ?? ballGrain();
    c.putImageData(surface, 0, 0);
    bump.putImageData(depth, 0, 0);
    c.save();
    c.translate(353, 199);
    c.textAlign = "center";
    c.font = "italic 900 29px Georgia, serif";
    c.fillStyle = "#e1b66a87";
    c.fillText("Seaside", 0, 2, 97);
    c.fillStyle = "#2e170fec";
    c.fillText("Seaside", 0, 0, 97);
    c.font = "700 6px Arial";
    c.fillText("I N D O O R   /   O U T D O O R", 0, 11, 86);
    c.font = "600 9px Georgia";
    c.fillText("No. 7", 0, 24);
    c.beginPath();
    c.moveTo(-37, 21);
    c.lineTo(-17, 21);
    c.moveTo(17, 21);
    c.lineTo(37, 21);
    c.strokeStyle = "#351907";
    c.stroke();
    c.restore();
    c.fillStyle = "#281a12";
    c.beginPath();
    c.arc(367, 283, 3.5, 0, tau);
    c.fill();
  });
  leather.bumpMap = new T.CanvasTexture(relief);
  leather.bumpScale = 0.0012;
  leather.roughness = 0.66;
  k.sphere(0xffffff, origin, [0.15, 0.15, 0.15], 0, 56, leather);
  k.group.rotation.set(-0.154, -0.098, -0.137);
}

export function makeItems(
  parent: T.Group,
  image: HTMLImageElement,
  invalidate?: () => void,
) {
  const targets: Record<string, T.Object3D> = {};
  const base = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.69,
  });
  const metal = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.245,
    metalness: 0.72,
  });
  const kits: ObjectKit[] = [];
  // Draw all contact shadows into one tabletop mask. They stay off the pick list.
  const shade = document.createElement("canvas");
  shade.width = 1024;
  shade.height = 512;
  const c = shade.getContext("2d")!;
  c.scale(1024 / 1.72, 512 / 0.89);
  c.translate(0.86, -0.245);
  function item(
    id: string,
    x: number,
    z: number,
    yaw: number,
    w: number,
    d: number,
    r = 0.015,
  ) {
    const k = new ObjectKit(base, metal);
    kits.push(k);
    targets[id] = k.group;
    k.group.name = id;
    k.group.position.set(-2 + x, 1.32, z);
    k.group.rotation.y = yaw;
    parent.add(k.group);
    if (w) {
      c.save();
      c.translate(x, z);
      c.rotate(-yaw);
      c.fillStyle = "#2f0d044d";
      c.shadowColor = "#220d01ee";
      c.shadowBlur = 17;
      c.shadowOffsetY = 5;
      c.beginPath();
      c.roundRect(-w / 2, -d / 2, w, d, r);
      c.fill();
      c.restore();
    }
    return k;
  }
  const portrait = item("portrait", -0.032, 0.44, -0.08, 0.318, 0.046);
  portrait.group.rotation.x = -0.123;
  const pattern = takeGrain();
  const wood = walnut(pattern?.wood);
  const { setPrint, printReady, updatePrint } = frame(
    portrait,
    image,
    wood,
    invalidate,
  );
  const label = turntable(
    item("record", -0.583, 0.737, -0.046, 0.434, 0.38),
    wood,
  );
  notebook(item("notebook", -0.024, 0.895, 0.057, 0.412, 0.277));
  controller(item("pad", 0.187, 0.627, -0.12, 0.202, 0.09, 0.045));
  laptop(item("laptop", 0.507, 0.925, 0.052, 0.37, 0.254));
  meal(item("supper", 0.491, 0.538, 0.188, 0.23, 0.23, 0.115));
  coffee(item("coffee", 0.728, 0.602, 0.14, 0.122, 0.122, 0.061));
  const ball = item("ball", -1.07, 0.8, 0.23, 0, 0);
  ball.group.position.y = 1.24;
  basketball(ball, pattern?.ball);
  const plane = new T.Mesh(
    new T.PlaneGeometry(1.72, 0.89),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shade),
      color: 0x391806,
      transparent: true,
      depthWrite: false,
    }),
  );
  plane.rotation.x = -pi / 2;
  plane.position.set(-2, 1.321, 0.69);
  plane.raycast = () => {};
  parent.add(plane);
  for (const k of kits) k.bake();
  return { targets, setPrint, printReady, updatePrint, label };
}
