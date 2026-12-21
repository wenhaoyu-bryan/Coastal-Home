import * as T from "three";
import { boxFactory, placePart } from "./cabin-parts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { cabinFinishes } from "./cabin-wood";

type XYZ = [number, number, number];
const v = (...a: XYZ) => new T.Vector3(...a);
const circle = Math.PI * 2;
const hinoki = 0xe2cdb1,
  cypress = 0xceaf91,
  trim = 0xbca185,
  dark = 0x594936,
  putty = 0xe6d4bd,
  gold = 0xc3ac87,
  cream = 0xf8f5ee;

export function makeInterior(parent: T.Group, finishes = cabinFinishes()) {
  const { grain, linen, flax, rush, paper, spine, detail, ash, fibre, thread } =
    finishes;
  const solid = (
    roughness: number,
    map: T.Texture | null = null,
    metalness = 0,
  ) =>
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness,
      metalness,
      map,
      side: T.FrontSide,
    });
  const wood = solid(0.54, grain),
    tableTop = solid(0.43, ash),
    green = solid(0.9, linen),
    cotton = solid(0.88, flax),
    brass = solid(0.3, null, 0.48),
    enamel = solid(0.42),
    rug = solid(0.96, rush);
  const glow = new T.MeshBasicMaterial({ vertexColors: true });
  const washi = new T.MeshBasicMaterial({ vertexColors: true, map: paper });
  const binding = solid(0.65, spine),
    steel = solid(0.265, null, 0.8),
    iron = solid(0.72, null, 0.4);
  cotton.side = T.DoubleSide;
  // Fine relief follows the wood fibres and the actual warp and weft.
  function tactile(mat: T.MeshStandardMaterial, map: T.Texture, scale: number) {
    mat.bumpMap = map;
    mat.bumpScale = scale;
  }
  for (const m of [wood, tableTop]) {
    m.normalMap = fibre;
    m.normalScale.setScalar(0.65);
    m.color.setRGB(1.41, 1.54, 1.72);
  }
  tableTop.color.setRGB(2.11, 2.34, 2.68);
  for (const m of [green, cotton]) {
    m.normalMap = thread;
    m.normalScale.setScalar(0.325);
  }
  tactile(enamel, detail, 0.0014);
  tactile(iron, detail, 0.009);
  tactile(rug, rush, 0.012);

  // Batch opaque parts by finish. A single colour attribute lets the same
  // wood swatch take different stains on the dining table, wall and trim.
  const bins = new Map<T.Material, T.BufferGeometry[]>();
  function add(
    g: T.BufferGeometry,
    color: number,
    mat: T.Material,
    p: XYZ,
    rot?: T.Euler | T.Quaternion,
  ) {
    if (g.index) {
      const old = g;
      g = old.toNonIndexed();
      old.dispose();
    }
    if (rot && (rot.x || rot.y || rot.z))
      g.applyQuaternion(
        rot instanceof T.Euler ? new T.Quaternion().setFromEuler(rot) : rot,
      );
    placePart(g, p, color);
    if (!bins.has(mat)) bins.set(mat, []);
    bins.get(mat)!.push(g);
  }
  let offset = 0;
  const makePanel = boxFactory();
  function block(
    color: number,
    p: XYZ,
    dim: XYZ,
    r = 0,
    mat: T.Material = wood,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const g = makePanel(dim, r, r > 0.026 ? 2 : 1);
    // Lay the grain along the long edge, including on end-caps and door jambs.
    if (mat === wood || mat === tableTop || mat === green || mat === cotton) {
      const uv = g.getAttribute("uv");
      const size = mat === tableTop ? 1.085 : mat === wood ? 1.235 : 0.42;
      const delta = (offset += 0.327);
      for (let i = 0; i < uv.count; i++) {
        const face = Math.floor((i * 3) / uv.count);
        const w = dim[face === 0 ? 2 : 0],
          h = dim[face === 1 ? 2 : 1];
        const a = (uv.getX(i) * w) / size,
          b = (uv.getY(i) * h) / size;
        const across = mat === tableTop ? 1.55 : mat === wood ? 1.24 : 1;
        if (w >= h) uv.setXY(i, a + delta, b * across + delta);
        else uv.setXY(i, b + delta, a * across + delta);
      }
    }
    add(g, color, mat, p, new T.Euler(rx, ry, rz));
  }
  function pipe(
    color: number,
    a: XYZ,
    b: XYZ,
    r: number,
    mat: T.Material = brass,
    tip = r,
    segs = 12,
  ) {
    const start = v(...a),
      target = v(...b),
      d = target.clone().sub(start);
    const g = new T.CylinderGeometry(tip, r, d.length(), segs);
    add(
      g,
      color,
      mat,
      start.lerp(target, 0.5).toArray(),
      new T.Quaternion().setFromUnitVectors(v(0, 1, 0), d.normalize()),
    );
  }
  function oval(
    color: number,
    p: XYZ,
    r: XYZ,
    mat: T.Material = enamel,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    add(
      new T.SphereGeometry(1, 10, 7).scale(...r),
      color,
      mat,
      p,
      new T.Euler(rx, ry, rz),
    );
  }
  // Flush cypress doors with a finger rebate instead of protruding handles.
  function drawer(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    dir = 1,
  ) {
    block(0x725c45, [x, y, z], [w, h, 0.023]);
    if (h > 0.34 && dir === -1) {
      for (let j = 0; j < 19; j++)
        block(
          j % 3 ? hinoki : 0xe3ccb1,
          [x + (j - 9) * 0.0235, y, z - 0.024],
          [0.02, h - 0.018, 0.008],
          0.0016,
        );
    }
    block(
      hinoki,
      [x, y, z + 0.011 * dir],
      [w - 0.006, h - 0.006, 0.023],
      0.005,
    );
    block(
      0x5b4536,
      [x, y + 0.24 * h, z + (h > 0.34 ? 0.03 : 0.023) * dir],
      [0.108, 0.014, 0.005],
      0.002,
    );
    block(
      cypress,
      [x, y + 0.24 * h + 0.005, z + (h > 0.34 ? 0.032 : 0.026) * dir],
      [0.105, 0.003, 0.003],
      0.001,
    );
  }

  // Milk-white wall panels with light hinoki sills. Keep the aisle beside
  // the camera open to the rear berth.
  block(putty, [-2, 1.06, 0.105], [2.86, 0.86, 0.034]);
  for (let i = 0; i < 8; i++) {
    const x = -3.239 + i * 0.354;
    block(hinoki, [x, 1.056, 0.128], [0.35, 0.81, 0.023], 0.004);
    block(
      i % 2 ? 0xe6daca : 0xe7dccc,
      [x, 1.557, 2.156],
      [0.351, 1.93, 0.035],
      0.003,
    );
  }
  // Thin vertical reveal strips below the picture rail and at the window.
  for (let j = 0; j < 70; j++) {
    const x = -3.359 + j * 0.0394;
    block(
      j % 3 ? hinoki : 0xe1ccac,
      [x, 1.177, 0.147],
      [0.034, 0.513, 0.022],
      0.002,
    );
  }
  block(dark, [-2, 1.434, 0.153], [2.82, 0.008, 0.025]);
  for (const x of [-3.28, -0.723]) {
    for (let i = -2; i <= 2; i++)
      block(
        cypress,
        [x + i * 0.021, 1.974, 0.136],
        [0.015, 0.871, 0.022],
        0.002,
      );
  }
  block(trim, [-2, 1.34, 2.122], [2.81, 0.019, 0.032], 0.003);
  block(cypress, [-2, 1.359, 2.13], [2.82, 0.04, 0.027], 0.006);
  block(hinoki, [-2, 2.47, 2.102], [2.84, 0.123, 0.127], 0.009);
  block(cypress, [-2, 1.463, 0.138], [2.86, 0.057, 0.11], 0.006);
  block(hinoki, [-2, 1.49, 0.151], [2.86, 0.022, 0.128], 0.007);
  for (const s of [-1, 1]) {
    const xx = -2 + s * 1.295;
    block(cream, [xx, 1.954, 0.106], [0.32, 0.975, 0.04], 0.012, enamel);
    block(hinoki, [-2 + s * 1.164, 1.934, 0.141], [0.036, 0.932, 0.072], 0.011);
    block(cypress, [-2 + s * 1.365, 1.549, 0.133], [0.022, 1.94, 0.039], 0.006);
  }
  block(cream, [-1.962, 2.46, 0.174], [2.718, 0.194, 0.194], 0.008, enamel);
  block(cypress, [-1.96, 2.37, 0.211], [2.724, 0.027, 0.158], 0.006);
  block(0xffedbd, [-1.96, 2.356, 0.266], [2.52, 0.006, 0.013], 0.003, glow);
  for (let j = 0; j < 4; j++)
    drawer(-2.958 + j * 0.664, 2.458, 0.272, 0.664, 0.152);
  for (const x of [-3.265, -2.652, -2.039, -1.426, -0.813, 0.565]) {
    block(hinoki, [x, 2.538, 1.16], [0.043, 0.047, 1.99], 0.006);
  }

  // Cotton curtain gathered at a single tie. Preserve irregular tension,
  // varying pleat depth and a gently scalloped lower hem.
  function curtain(s: number) {
    const w = 92,
      h = 30;
    const cloth = new T.PlaneGeometry(1, 1, w, h);
    const pos = cloth.getAttribute("position"),
      uv = cloth.getAttribute("uv");
    for (let j = 0; j <= h; j++) {
      const t = j / h;
      const flare = t < 0.626 ? (0.626 - t) / 0.626 : (t - 0.626) / 0.374;
      const breadth = 0.136 + (t < 0.626 ? 0.176 : 0.144) * flare ** 1.45;
      for (let i = 0; i <= w; i++) {
        const u = i / w,
          pleat = circle * (u * 5 + 0.09 * Math.sin(t * 5 + u * 3));
        const x =
          -2 +
          s * (1.173 + 0.042 * Math.sin(Math.PI * t) + (0.28 - u) * breadth);
        const y = 2.352 - 0.938 * t + 0.007 * Math.cos(pleat) * t ** 5;
        const z =
          0.211 +
          (0.008 + 0.012 * flare) * Math.sin(pleat) +
          0.002 * Math.cos(pleat * 2) +
          0.0015 * Math.sin(pleat * 3 + t * 9) +
          0.012 * Math.sin(t * 9) +
          0.017 * Math.sin(u * 3.14);
        const k = j * (w + 1) + i;
        pos.setXYZ(k, x, y, z);
        uv.setXY(k, u * 1.2, t * 3.24);
      }
    }
    cloth.computeVertexNormals();
    add(cloth, 0xeee8db, cotton, [0, 0, 0]);
    const x = -2 + 1.184 * s;
    block(
      0xaca697,
      [x, 1.767, 0.235],
      [0.202, 0.06, 0.052],
      0.021,
      cotton,
      0,
      0,
      s * 0.12,
    );
    for (const a of [-1, 1])
      pipe(
        gold,
        [x - 0.089, 1.767 + a * 0.021 - s * 0.01, 0.261],
        [x + 0.089, 1.767 + a * 0.021 + s * 0.01, 0.261],
        0.0017,
      );
  }
  curtain(-1);
  curtain(1);

  // A low backrest at the sleeping end preserves the view to the bed.
  for (const s of [-1, 1]) {
    const x = -2 + 1.106 * s;
    const top = s === -1 ? 1.418 : 1.55;
    block(trim, [x, 0.79, 0.726], [0.46, 0.39, 1.186], 0.013);
    block(hinoki, [x, 0.81, 0.733], [0.461, 0.349, 1.19], 0.012);
    drawer(x, 0.791, 1.328, 0.422, 0.313);
    block(0x737e75, [x, 1.018, 0.732], [0.489, 0.144, 1.196], 0.044, green);
    block(0xaeafa0, [x, 1.001, 0.732], [0.49, 0.005, 1.198], 0.002, green);
    block(
      cypress,
      [x + s * 0.206, (top + 0.726) / 2, 0.737],
      [0.044, top - 0.726, 1.219],
      0.016,
    );
    block(
      0x9ca498,
      [x + s * 0.138, (top + 1.059) / 2, 0.743],
      [0.119, top - 1.059, 1.172],
      0.046,
      green,
      0,
      0,
      -s * 0.068,
    );
    pipe(
      0xadaf9d,
      [x + s * 0.137, top, 0.213],
      [x + s * 0.137, top, 1.271],
      0.003,
      green,
    );
  }
  // Unstained cypress top and a single trestle leave the entrance clear.
  block(cypress, [-2, 1.274, 0.69], [1.56, 0.027, 0.74], 0.011);
  block(trim, [-2, 1.283, 0.69], [1.707, 0.011, 0.88], 0.004);
  block(0xfff8ef, [-2, 1.301, 0.69], [1.72, 0.038, 0.89], 0.014, tableTop);
  block(hinoki, [-2, 0.918, 0.715], [0.098, 0.637, 0.191], 0.012);
  block(cypress, [-2, 0.627, 0.714], [0.478, 0.071, 0.345], 0.018);
  block(hinoki, [-2, 1.214, 0.714], [1.23, 0.107, 0.226], 0.012);
  // Rush runner, bound at the long edges with indigo tape.
  block(0x74796a, [-1.85, 0.599, 1.692], [2.42, 0.014, 0.558]);
  block(cream, [-1.85, 0.61, 1.692], [2.414, 0.012, 0.55], 0, rug);
  function lathe(
    points: [number, number][],
    color: number,
    mat: T.Material,
    at: XYZ,
  ) {
    add(
      new T.LatheGeometry(
        points.map(([r, y]) => new T.Vector2(r, y)),
        40,
      ),
      color,
      mat,
      at,
    );
  }
  function book(
    index: number,
    x: number,
    y: number,
    z: number,
    h: number,
    w = 0.041,
  ) {
    const dir = z < 1 ? 1 : -1;
    const color = [
      0xba9679, 0x3a5149, 0xdaccb8, 0x414441, 0xa19c8c, 0xe5decf, 0xafb5a3,
      0x7d5444, 0xcec7ac, 0x3f4a43,
    ][index];
    block(color, [x, y + h / 2, z], [w, h, 0.131], 0.003, enamel);
    block(
      cream,
      [x, y + h / 2, z - 0.004 * dir],
      [w - 0.006, h - 0.006, 0.129],
      0.001,
      enamel,
    );
    const g = new T.PlaneGeometry(w - 0.002, h - 0.002, 5, 1);
    const uv = g.getAttribute("uv"),
      pos = g.getAttribute("position");
    for (let i = 0; i < uv.count; i++) {
      pos.setZ(i, 0.002 * (1 - (uv.getX(i) * 2 - 1) ** 2));
      uv.setX(i, (100 * index + 2 + 96 * uv.getX(i)) / 1024);
    }
    g.computeVertexNormals();
    add(
      g,
      0xffffff,
      binding,
      [x, y + h / 2, z + 0.066 * dir],
      new T.Euler(0, dir > 0 ? 0 : Math.PI, 0),
    );
  }
  // Washi pendant hung from the header. Lathed profile and fine bamboo
  // hoops keep the pendant round and luminous from any seat in the van.
  const lampX = -3.176,
    lampZ = 0.406;
  const shell = Array.from({ length: 25 }, (_, i) => {
    const a = -1.28 + (2.56 * i) / 24;
    return new T.Vector2(
      0.119 * Math.pow(Math.cos(a), 0.86),
      0.143 * Math.sin(a),
    );
  });
  add(new T.LatheGeometry(shell, 32), 0xffffff, washi, [lampX, 2.112, lampZ]);
  pipe(dark, [lampX, 2.243, lampZ], [lampX, 2.538, lampZ], 0.0035, brass);
  pipe(
    hinoki,
    [lampX, 2.511, lampZ],
    [lampX, 2.544, lampZ],
    0.041,
    wood,
    0.041,
    22,
  );
  for (const side of [-1, 1]) {
    const y = 2.112 + side * 0.138;
    pipe(
      0x765335,
      [lampX, y - 0.005, lampZ],
      [lampX, y + 0.005, lampZ],
      0.042,
      wood,
      0.042,
      24,
    );
  }
  const lantern = new T.PointLight(0xffb664, 0.57, 2.34, 1.72);
  lantern.position.set(lampX, 2.106, lampZ);
  parent.add(lantern);

  // Right-hand book nook between the large picture window and the door.
  block(hinoki, [-0.623, 1.846, 0.195], [0.26, 0.027, 0.214], 0.006);
  for (let i = 0; i < 5; i++)
    book(
      i,
      -0.701 + i * 0.04,
      1.86,
      0.192 + 0.007 * Math.sin(i),
      0.163 + 0.021 * (i % 3),
      0.039,
    );
  block(cypress, [-0.619, 2.091, 0.213], [0.268, 0.027, 0.249], 0.006);
  for (const x of [-0.733, -0.508])
    pipe(gold, [x, 1.854, 0.278], [x, 1.946, 0.278], 0.0035);
  pipe(gold, [-0.733, 1.946, 0.278], [-0.508, 1.946, 0.278], 0.0035);
  // Small galley opposite the entry. Socketed stove, sink and tap.
  const counterY = 1.323;
  block(dark, [0, 0.89, 1.981], [1.437, 0.585, 0.314], 0.016);
  block(cypress, [0, 0.905, 1.98], [1.443, 0.449, 0.372], 0.019);
  for (let i = 0; i < 3; i++) {
    const x = -0.461 + 0.461 * i;
    drawer(x, 1.181, 1.785, 0.459, 0.166, -1);
    drawer(x, 0.897, 1.785, 0.459, 0.386, -1);
  }
  // Sectioned worktop with a true stainless basin below the stone.
  block(cypress, [0, 1.266, 1.774], [1.478, 0.062, 0.023], 0.007);
  for (const sign of [-1, 1])
    block(cypress, [sign * 0.71, 1.222, 1.97], [0.037, 0.176, 0.36], 0.007);
  function slab(x1: number, x2: number, z1: number, z2: number) {
    block(
      0xddd8cb,
      [(x1 + x2) / 2, 1.303, (z1 + z2) / 2],
      [x2 - x1, 0.04, z2 - z1],
      0.004,
      enamel,
    );
  }
  slab(-0.743, 0.022, 1.745, 2.169);
  slab(0.426, 0.743, 1.745, 2.169);
  slab(0.019, 0.429, 1.745, 1.811);
  slab(0.019, 0.429, 2.041, 2.169);
  block(0xe6dbcd, [0, 1.302, 1.745], [1.486, 0.039, 0.007], 0.003, enamel);
  block(0xd5cfc5, [0, 1.554, 2.132], [1.452, 0.511, 0.05], 0.009, enamel);
  for (let i = 0; i < 24; i++)
    for (let j = 0; j < 2; j++) {
      const xi = (i - 11.5) * 0.059;
      const tile = [0xc4c9c2, 0xc9cbc1, 0xc5cfc9, 0xcbcbc7, 0xc1c5bf][
        (i * 7 + j) % 5
      ];
      block(
        tile,
        [xi, 1.434 + j * 0.216, 2.111 + Math.sin(2 * i + j) * 0.001],
        [0.057, 0.214, 0.02],
        0.003,
        enamel,
      );
    }
  block(hinoki, [0, 1.993, 2.139], [1.456, 0.499, 0.051], 0.009);
  block(trim, [0.018, 2.37, 2.014], [1.485, 0.309, 0.31], 0.022);
  for (let i = 0; i < 3; i++)
    drawer(-0.458 + i * 0.474, 2.371, 1.868, 0.471, 0.267, -1);
  block(0xffecbe, [0, 2.211, 1.928], [1.248, 0.014, 0.039], 0.004, glow);
  // A narrow hanging dish towel.
  for (const x of [0.296, 0.618])
    pipe(gold, [x, 1.202, 1.741], [x, 1.202, 1.688], 0.011);
  pipe(gold, [0.284, 1.202, 1.689], [0.631, 1.202, 1.689], 0.013);
  // The towel folds over the rail, loosening into waves towards the hem.
  function towel(start: number, end: number, color: number, rows: number) {
    const width = 48;
    const mesh = new T.PlaneGeometry(1, 1, width, rows);
    const pos = mesh.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i),
        t = start + (end - start) * (0.5 - pos.getY(i));
      const fold =
        0.004 * Math.sin(u * 25 + t) +
        0.009 * Math.sin(14 * u + 0.9 * t) +
        0.003 * Math.cos(57 * u + 0.43 * t);
      const x = 0.464 + 0.205 * u + 0.004 * Math.sin(t * 4);
      const y =
        1.212 - t * 0.332 + 0.006 * t * t * Math.cos(u * 17) + 0.007 * u * t;
      const z =
        1.668 + fold * (0.46 + 0.71 * t) + 0.003 * Math.cos(13 * t + u * 2);
      pos.setXYZ(i, x, y, z);
    }
    mesh.computeVertexNormals();
    add(mesh, color, cotton, [0, 0, 0]);
  }
  towel(0, 0.857, cream, 18);
  towel(0.857, 0.882, 0x586668, 1);
  towel(0.882, 0.904, cream, 1);
  towel(0.904, 0.916, 0x738076, 1);
  towel(0.916, 1, cream, 2);
  block(cream, [0.464, 1.209, 1.689], [0.205, 0.023, 0.057], 0.011, cotton);
  const nickel = 0xaba7a0;
  block(0x777875, [0.224, 1.193, 1.926], [0.4, 0.016, 0.227], 0.007, steel);
  for (const side of [-1, 1]) {
    block(
      nickel,
      [0.224 + 0.192 * side, 1.261, 1.926],
      [0.022, 0.135, 0.235],
      0.008,
      steel,
    );
    block(
      nickel,
      [0.224, 1.261, 1.926 + 0.109 * side],
      [0.39, 0.135, 0.023],
      0.009,
      steel,
    );
    block(
      0xc4c2b8,
      [0.224 + 0.2 * side, counterY, 1.926],
      [0.033, 0.012, 0.256],
      0.005,
      steel,
    );
    block(
      0xc4c2b8,
      [0.224, counterY, 1.926 + 0.114 * side],
      [0.429, 0.012, 0.03],
      0.005,
      steel,
    );
  }
  pipe(
    nickel,
    [0.234, 1.2, 1.971],
    [0.234, 1.205, 1.971],
    0.036,
    steel,
    0.036,
    24,
  );
  pipe(
    0x454648,
    [0.234, 1.204, 1.971],
    [0.234, 1.206, 1.971],
    0.024,
    steel,
    0.024,
    24,
  );
  for (let j = -2; j <= 2; j++)
    block(
      nickel,
      [0.234 + j * 0.007, 1.206, 1.971],
      [0.002, 0.002, 0.039],
      0,
      steel,
    );
  pipe(0x3f3b31, [0.23, 1.483, 1.941], [0.23, 1.487, 1.941], 0.014, steel);
  pipe(gold, [0.23, 1.322, 2.075], [0.23, 1.532, 2.075], 0.016);
  pipe(gold, [0.23, 1.318, 2.075], [0.23, 1.361, 2.075], 0.034, brass, 0.024);
  add(
    new T.TorusGeometry(0.067, 0.015, 8, 24, Math.PI),
    gold,
    brass,
    [0.23, 1.532, 2.008],
    new T.Euler(0, Math.PI / 2, 0),
  );
  pipe(gold, [0.23, 1.485, 1.941], [0.23, 1.534, 1.941], 0.016);
  for (const s of [-1, 1]) {
    const x = 0.23 + 0.082 * s;
    pipe(gold, [x, 1.339, 2.074], [x, 1.37, 2.074], 0.011);
    pipe(gold, [x - 0.021, 1.37, 2.074], [x + 0.021, 1.37, 2.074], 0.006);
    pipe(gold, [x, 1.37, 2.053], [x, 1.37, 2.095], 0.006);
  }
  // Inset gas hob, enamelled cast-iron trivets and brushed steel knobs.
  block(0x595859, [-0.365, 1.325, 1.916], [0.509, 0.012, 0.312], 0.005, steel);
  block(0x242724, [-0.365, 1.333, 1.916], [0.5, 0.012, 0.304], 0.005, enamel);
  for (const x of [-0.478, -0.252]) {
    const z = 1.947;
    for (const [r, h] of [
      [0.073, 1.343],
      [0.053, 1.352],
      [0.043, 1.367],
    ]) {
      pipe(0x2d2d2b, [x, 1.338, z], [x, h, z], r, iron, r, 28);
    }
    add(
      new T.TorusGeometry(0.047, 0.004, 6, 40),
      0x777366,
      steel,
      [x, 1.352, z],
      new T.Euler(Math.PI / 2, 0, 0),
    );
    for (let i = 0; i < 4; i++) {
      const a = (i * circle) / 4 + 0.7854;
      const at = (distance: number, y: number): XYZ => [
        x + Math.sin(a) * distance,
        y,
        z + Math.cos(a) * distance,
      ];
      block(
        0x373734,
        at(0.086, 1.359),
        [0.012, 0.039, 0.016],
        0.003,
        iron,
        0,
        a,
      );
      block(
        0x343430,
        at(0.071, 1.376),
        [0.011, 0.009, 0.051],
        0.003,
        iron,
        0,
        a,
      );
    }
    pipe(0x484743, [x, 1.339, 1.79], [x, 1.345, 1.79], 0.021, iron, 0.021, 24);
    pipe(nickel, [x, 1.343, 1.79], [x, 1.364, 1.79], 0.018, steel, 0.017, 24);
    block(0x2d302b, [x, 1.365, 1.779], [0.002, 0.0015, 0.009], 0, iron);
    for (let j = -4; j <= 4; j++) {
      block(
        0xccc8bf,
        [
          x + 0.029 * Math.sin(j * 0.38),
          1.339,
          1.79 + 0.029 * Math.cos(j * 0.38),
        ],
        [0.001, 0.001, 0.005],
        0,
        steel,
        0,
        j * 0.38,
      );
    }
  }
  const pot: XYZ = [-0.478, 1.38, 1.947];
  lathe(
    [
      [0.007, 0.001],
      [0.065, 0.001],
      [0.078, 0.01],
      [0.089, 0.033],
      [0.089, 0.057],
      [0.083, 0.073],
      [0.068, 0.086],
      [0.054, 0.091],
      [0.052, 0.096],
      [0.047, 0.097],
      [0.046, 0.092],
    ],
    0x3c403d,
    iron,
    pot,
  );
  for (let ring = 0; ring < 7; ring++) {
    const rad = 0.089 - 0.006 * ((ring - 3) / 3) ** 2;
    add(
      new T.TorusGeometry(rad, 0.001, 4, 38),
      0x55574e,
      iron,
      [pot[0], pot[1] + 0.022 + ring * 0.008, pot[2]],
      new T.Euler(Math.PI / 2, 0, 0),
    );
  }
  lathe(
    [
      [0.052, 0.096],
      [0.053, 0.102],
      [0.038, 0.107],
      [0.004, 0.11],
      [0, 0.11],
    ],
    0x2d2d2b,
    iron,
    pot,
  );
  pipe(
    0x605548,
    [-0.478, 1.487, 1.947],
    [-0.478, 1.502, 1.947],
    0.011,
    iron,
    0.009,
  );
  oval(0x715441, [-0.478, 1.504, 1.947], [0.018, 0.011, 0.018], wood);
  add(
    new T.TorusGeometry(0.073, 0.005, 8, 38, Math.PI),
    0x2c2a26,
    iron,
    [-0.478, 1.457, 1.947],
  );
  for (let j = 0; j < 19; j++) {
    const a = 0.86 + 0.079 * j;
    const at = (t: number): XYZ => [
      -0.478 + 0.073 * Math.cos(t),
      1.457 + 0.073 * Math.sin(t),
      1.947,
    ];
    pipe(j % 2 ? 0xae8053 : 0x987247, at(a), at(a + 0.079), 0.007, wood);
  }
  pipe(
    0x3a3e39,
    [-0.403, 1.42, 1.947],
    [-0.355, 1.489, 1.947],
    0.022,
    iron,
    0.011,
    20,
  );
  pipe(0x191a19, [-0.355, 1.489, 1.947], [-0.354, 1.49, 1.947], 0.009, iron);
  // Turned stoneware with a foot, rolled rim and three mandarins.
  lathe(
    [
      [0, 0],
      [0.041, 0],
      [0.042, 0.006],
      [0.054, 0.009],
      [0.082, 0.033],
      [0.089, 0.048],
      [0.088, 0.052],
      [0.085, 0.052],
      [0.077, 0.038],
      [0.049, 0.018],
      [0, 0.016],
    ],
    0xaba592,
    enamel,
    [0.568, 1.324, 1.938],
  );
  for (let i = 0; i < 3; i++) {
    const a = (i * circle) / 3;
    const x = 0.568 + 0.042 * Math.cos(a),
      z = 1.938 + 0.042 * Math.sin(a);
    oval(
      [0xe0942d, 0xd37d18, 0xeb9a2c][i],
      [x, 1.385, z],
      [0.039, 0.035, 0.037],
    );
    pipe(0x686334, [x, 1.415, z], [x + 0.003, 1.424, z], 0.004, iron);
    oval(
      0x647340,
      [x + 0.013, 1.422, z],
      [0.018, 0.002, 0.007],
      enamel,
      0.18,
      0.46,
      0.16,
    );
  }
  block(hinoki, [0.013, 1.782, 2.007], [1.46, 0.049, 0.209], 0.008);
  block(0xfee5ae, [0, 1.756, 1.948], [1.198, 0.009, 0.036], 0.004, glow);
  for (let i = 0; i < 4; i++) {
    const x = -0.558 + i * 0.117,
      h = 1.926 + (i % 3) * 0.026;
    const jar: XYZ = [x, 1.807, 2.009];
    const height = h - 1.807;
    lathe(
      [
        [0.035, 0],
        [0.044, 0.004],
        [0.047, 0.012],
        [0.047, height - 0.018],
        [0.045, height - 0.008],
        [0.037, height - 0.005],
        [0.036, height],
      ],
      i % 2 ? 0xc4bfb0 : 0xefebe2,
      enamel,
      jar,
    );
    pipe(dark, [x, h - 0.004, 2.009], [x, h, 2.009], 0.038, iron, 0.038, 24);
    pipe(cypress, [x, h, 2.009], [x, h + 0.011, 2.009], 0.043, wood, 0.042, 24);
    oval(0xbca284, [x, h + 0.015, 2.009], [0.014, 0.009, 0.014], wood);
    for (let j = 0; j <= 3; j++)
      block(
        0x605e57,
        [x, 1.865 + j * 0.006, 1.961],
        [j % 2 ? 0.012 : 0.022, 0.002, 0.002],
        0,
        enamel,
      );
  }
  for (let i = 0; i < 5; i++)
    book(
      i + 5,
      -0.034 + i * 0.043,
      1.807,
      2.019 + 0.008 * Math.cos(i),
      0.196 + (i % 3) * 0.024,
      0.042,
    );

  let lamp!: T.Mesh;
  for (const [finish, parts] of bins) {
    const mesh = new T.Mesh(mergeGeometries(parts), finish);
    mesh.castShadow = mesh.receiveShadow = finish !== glow && finish !== washi;
    if (finish === washi) lamp = mesh;
    parent.add(mesh);
    parts.forEach((part) => part.dispose());
  }
  return {
    lamp,
    illuminate(level: number, night: number) {
      lantern.intensity = 0.57 * level + 0.42 * night;
      washi.color.setRGB(
        0.52 + level * 2.38,
        0.55 + level * 1.17,
        0.6 + level * 0.14,
      );
      glow.color.setRGB(
        0.4 + level * 2.55,
        0.42 + level * 1.13,
        0.45 + level * 0.18,
      );
    },
  };
}
