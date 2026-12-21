import { prints } from "../site";
import { surfaceMap } from "./cabin-wood";
import * as T from "three";
import { boxFactory, placePart } from "./cabin-parts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type XYZ = [number, number, number];
const pine = 0xfffdff,
  cedar = 0xe0c4a6,
  paper = 0xfffaf1,
  indigo = 0x526476,
  sage = 0x9fae9f,
  tea = 0x7c5335;

export function makeSleeper(parent: T.Group, invalidate?: () => void) {
  const bed = new T.Group();
  bed.name = "bed";
  parent.add(bed);
  // Fixed seeds keep details on the cloth and books stable between visits.
  let n = 28;
  const rand = () => (n = (n * 16807) % 2147483647) / 2147483647;
  function swatch(fn: (c: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#fffcf6";
    c.fillRect(0, 0, 512, 512);
    fn(c);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 4;
    return new T.MeshStandardMaterial({
      map: tex,
      vertexColors: true,
      roughness: 0.84,
    });
  }
  const maple = surfaceMap("white_maple_veneer_Diffuse", true);
  const blond = new T.MeshStandardMaterial({
    map: maple,
    vertexColors: true,
    roughness: 0.63,
    bumpMap: maple,
    bumpScale: 0.0016,
  });
  const linen = swatch((c) => {
    for (let j = 0; j < 512; j += 2) {
      c.fillStyle = "#78654d";
      c.globalAlpha = 0.095 * rand();
      c.fillRect(0, j, 512, 1);
      c.fillRect(j, 0, 1, 512);
    }
    for (let i = 0; i < 7200; i++) {
      c.fillStyle = i % 2 ? "#6a583d" : "#fff";
      c.globalAlpha = 0.12 * rand();
      c.fillRect(rand() * 512, rand() * 512, 0.45 + rand() * 5, 1);
    }
  });
  linen.normalMap = surfaceMap("rough_linen_nor_gl");
  linen.normalScale.setScalar(0.39);
  linen.roughness = 0.97;
  linen.side = T.DoubleSide;
  const lit = new T.MeshBasicMaterial({ vertexColors: true });
  const bins = new Map<T.Material, T.BufferGeometry[]>();
  function add(
    g: T.BufferGeometry,
    col: number,
    p: XYZ,
    mat: T.Material = blond,
  ) {
    if (g.index) {
      const original = g;
      g = g.toNonIndexed();
      original.dispose();
    }
    placePart(g, p, col);
    if (!bins.has(mat)) bins.set(mat, []);
    bins.get(mat)!.push(g);
  }
  function bake(root: T.Group) {
    for (const [mat, parts] of bins) {
      const m = new T.Mesh(mergeGeometries(parts), mat);
      m.castShadow = m.receiveShadow = mat !== lit;
      root.add(m);
      parts.forEach((p) => p.dispose());
    }
    bins.clear();
  }
  const makePanel = boxFactory();
  function box(
    color: number,
    p: XYZ,
    size: XYZ,
    r = 0,
    mat: T.Material = blond,
  ) {
    const g = makePanel(size, r);
    const uv = g.getAttribute("uv");
    const off = rand();
    for (let i = 0; i < uv.count; i++) {
      const a = uv.getX(i),
        b = uv.getY(i);
      const face = Math.floor((3 * i) / uv.count);
      const w = face === 0 ? size[2] : size[0];
      const h = face === 1 ? size[2] : size[1];
      if (h > w) uv.setXY(i, h * b, a * w + off);
      else uv.setXY(i, a * w, b * h + off);
    }
    add(g, color, p, mat);
  }
  function tube(
    c: number,
    p: XYZ,
    r: number,
    h: number,
    mat: T.Material = blond,
  ) {
    add(new T.CylinderGeometry(r, r, h, 18), c, p, mat);
  }
  const mid = -4.265;
  // Tansu drawers and low slatted headboard.
  box(tea, [mid, 0.724, 1.135], [1.1, 0.265, 1.93], 0.028);
  for (let j = 0; j < 3; j++) {
    const z = 0.496 + j * 0.638;
    box(pine, [-3.709, 0.732, z], [0.036, 0.228, 0.626], 0.012);
    box(tea, [-3.687, 0.773, z], [0.012, 0.021, 0.133], 0.006);
  }
  box(cedar, [mid, 0.88, 1.136], [1.164, 0.065, 1.99], 0.019);
  box(pine, [mid, 1.176, 0.154], [1.174, 0.614, 0.052], 0.02);
  for (let i = 0; i < 15; i++)
    box(
      cedar,
      [mid - 0.53 + i * 0.076, 1.187, 0.188],
      [0.027, 0.52, 0.024],
      0.004,
    );
  box(pine, [mid, 1.466, 0.175], [1.19, 0.045, 0.104], 0.008);
  box(cedar, [mid, 1.437, 0.195], [1.185, 0.008, 0.04]);
  box(pine, [-3.629, 1.024, 0.148], [0.162, 0.878, 0.037], 0.006);
  box(pine, [-3.626, 1.47, 0.145], [0.172, 0.038, 0.079], 0.004);
  // The planks at the tail run vertically. Narrow reveals make real shadows.
  box(cedar, [-4.912, 1.56, 1.137], [0.035, 1.966, 2.12]);
  for (let i = 0; i < 13; i++)
    box(
      [pine, 0xfef7ef, 0xfffaf9][i % 3],
      [-4.89, 1.56, 0.175 + i * 0.16],
      [0.032, 1.945, 0.157],
      0.003,
    );
  box(cedar, [-4.851, 2.479, 1.14], [0.086, 0.12, 2.094], 0.015);
  box(0xffe2ab, [-4.83, 2.416, 1.14], [0.018, 0.008, 1.933], 0, lit);
  // Recessed storage over the foot of the bed and a small open bookcase.
  box(pine, [mid, 1.55, 2.151], [1.268, 1.923, 0.046]);
  box(cedar, [mid, 2.274, 2.006], [1.206, 0.463, 0.299], 0.022);
  for (const s of [-1, 1]) {
    box(pine, [mid + s * 0.298, 2.279, 1.851], [0.584, 0.429, 0.033], 0.011);
    box(tea, [mid + s * 0.069, 2.224, 1.831], [0.028, 0.098, 0.015], 0.007);
  }
  box(cedar, [mid, 1.717, 2.027], [1.183, 0.041, 0.221], 0.009);
  box(cedar, [mid, 1.783, 1.932], [1.186, 0.021, 0.014]);
  let x = -4.417;
  for (let i = 0; i < 12; i++) {
    const w = 0.019 + rand() * 0.031,
      h = 0.187 + rand() * 0.079,
      d = 0.135 + rand() * 0.035;
    const front = 2.1 - d,
      col = [
        indigo,
        0xd3bb99,
        0xa5a295,
        0xe8dfce,
        0x904c38,
        0xfdf5e7,
        0x474243,
      ][i % 7];
    box(
      0xe5d6be,
      [x + w / 2, 1.738 + h / 2, front + d / 2],
      [w - 0.006, h - 0.009, d - 0.013],
    );
    for (const xx of [x + 0.0015, x + w - 0.0015])
      box(col, [xx, 1.738 + h / 2, front + d / 2], [0.003, h, d]);
    box(col, [x + w / 2, 1.738 + h / 2, front], [w, h, 0.009], 0.003, linen);
    for (let j = 0; j < 4; j++)
      box(
        i % 3 === 2 ? tea : paper,
        [x + w / 2, 1.738 + h - 0.024 - 0.005 * j, front - 0.005],
        [w * (0.35 + 0.3 * rand()), 0.002, 0.002],
      );
    box(0xb39260, [x + w / 2, 1.756, front - 0.005], [w * 0.75, 0.004, 0.002]);
    x += w + 0.0015;
  }
  box(0xc9bbaa, [-4.634, 1.84, 2.034], [0.327, 0.199, 0.176], 0.007, linen);
  box(0xad9d8e, [-4.634, 1.935, 2.034], [0.335, 0.027, 0.187], 0.003, linen);
  box(0xc4a468, [-4.634, 1.85, 1.942], [0.092, 0.04, 0.008], 0.003);
  box(paper, [-4.634, 1.85, 1.937], [0.08, 0.027, 0.002]);
  for (let i = 0; i < 2; i++)
    box(
      tea,
      [-4.634, 1.854 - 0.006 * i, 1.935],
      [0.05 - i * 0.025, 0.001, 0.002],
    );
  // Pinched linen curtains at both sides of the real window.
  for (const s of [-1, 1]) {
    const g = new T.PlaneGeometry(1, 1, 32, 12);
    const a = g.getAttribute("position");
    for (let i = 0; i < a.count; i++) {
      const u = a.getX(i) + 0.5,
        v = a.getY(i) + 0.5;
      const width = 0.084 + 0.45 * (v - 0.42) ** 2;
      a.setXYZ(
        i,
        s * (0.566 - u * width),
        v * 0.956,
        0.03 * Math.sin(u * 31.416) * (0.7 + Math.abs(v - 0.42)),
      );
    }
    g.computeVertexNormals();
    add(g, paper, [-4.165, 1.455, 0.171], linen);
    box(
      sage,
      [-4.165 + s * 0.53, 1.86, 0.178],
      [0.139, 0.05, 0.081],
      0.012,
      linen,
    );
  }
  box(pine, [-4.165, 2.407, 0.157], [1.258, 0.059, 0.113], 0.014);
  // Washi pendant, ribbed shell and brass finials.
  const lx = -4.67,
    lz = 0.415;
  tube(tea, [lx, 2.289, lz], 0.004, 0.425);
  tube(tea, [lx, 2.072, lz], 0.043, 0.042);
  const washi = swatch((c) => {
    const glow = c.createLinearGradient(0, 0, 0, 512);
    for (const [i, color] of [
      "#bb8852",
      "#ffeece",
      "#fff8e7",
      "#ffe1b2",
      "#bb875b",
    ].entries())
      glow.addColorStop(i / 4, color);
    c.fillStyle = glow;
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = "#a85d3118";
      c.fillRect(rand() * 512, rand() * 512, 3 + rand() * 6, 0.8);
    }
  });
  washi.emissiveMap = washi.map;
  washi.emissive.setHex(0xffd090);
  washi.emissiveIntensity = 0.93;
  add(
    new T.SphereGeometry(1, 32, 24).scale(0.152, 0.148, 0.152),
    0xffebbc,
    [lx, 1.93, lz],
    washi,
  );
  for (let i = -8; i <= 8; i++) {
    const t = i * 0.11;
    add(
      new T.TorusGeometry(0.152 * Math.sqrt(1 - t * t), 0.0008, 4, 28).rotateX(
        Math.PI / 2,
      ),
      0xe6bd84,
      [lx, 1.93 + t * 0.148, lz],
      lit,
    );
  }
  tube(tea, [lx, 1.783, lz], 0.041, 0.018);

  // A recessed mount, slim ash frame and the first print in the album.
  const art = new T.MeshStandardMaterial({
    roughness: 0.73,
    vertexColors: true,
  });
  const ratio = 0.454 / 0.577;
  const loader = new T.TextureLoader();
  function crop(tex: T.Texture<HTMLImageElement>) {
    const r = tex.image.width / tex.image.height;
    tex.repeat.set(Math.min(1, ratio / r), Math.min(1, r / ratio));
    tex.offset.set((1 - tex.repeat.x) / 2, (1 - tex.repeat.y) / 2);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    invalidate?.();
  }
  // Keep the tiny print visible during a fast turn while the original loads.
  const print = prints[0];
  if (print) art.map = loader.load(print.thumb, crop);
  let revealed = false;
  function reveal() {
    if (revealed || !print || print.file === print.thumb) return;
    revealed = true;
    loader.load(print.file, (tex) => {
      crop(tex);
      art.map?.dispose();
      art.map = tex;
    });
  }
  const cy = 1.863,
    cz = 1.297;
  box(0x805939, [-4.857, cy, cz], [0.042, 0.753, 0.621], 0.003);
  box(0xfffbf2, [-4.834, cy, cz], [0.006, 0.73, 0.599]);
  for (const sign of [-1, 1]) {
    box(
      0x68472f,
      [-4.836, cy + sign * 0.369, cz],
      [0.032, 0.015, 0.621],
      0.002,
    );
    box(
      0x68472f,
      [-4.836, cy, cz + sign * 0.303],
      [0.032, 0.732, 0.015],
      0.002,
    );
  }
  add(
    new T.PlaneGeometry(0.454, 0.577).rotateY(Math.PI / 2),
    0xf7ecdc,
    [-4.83, cy + 0.01, cz],
    art,
  );
  bake(parent);

  // The mattress, pillows, quilt and blanket together form one interactive bed.
  box(paper, [mid, 0.994, 1.144], [1.124, 0.168, 1.93], 0.065, linen);
  box(0xf0e6d9, [mid, 1.134, 1.361], [1.103, 0.135, 1.408], 0.065, linen);
  // Work in metres of fabric, including the drop over the aisle edge.
  // Layers share the same creases so that the throw rests on the duvet.
  function cloth(x: number, z: number, layer: "quilt" | "cuff" | "throw"): XYZ {
    const { sin, cos, exp } = Math;
    const w = z - 1.36;
    const roll = T.MathUtils.smoothstep(x, 0.469, 0.67);
    const foot = layer === "throw";
    const edge = layer === "cuff" ? 0.017 : foot ? 0.021 : 0;
    const pinch = (d: number) => exp(-d * d);
    const folds =
      0.011 * sin(19 * x + 3 * sin(4 * w)) * sin(9 * w + x) +
      0.008 * cos(21 * w + 4 * x + sin(13 * x)) +
      0.004 * cos(42 * x - 15 * w + 2 * sin(6 * x + w)) +
      0.003 * sin(68 * w + 9 * x) * cos(22 * x + 7 * w);
    const crease =
      0.023 * pinch((x - 0.21 + 0.28 * w) * 21) -
      0.01 * pinch((x - 0.174 + 0.28 * w) * 43) +
      0.016 * pinch((x + 0.34 + 0.11 * sin(w * 4)) * 17) -
      0.019 * pinch((w + 0.401 - 0.095 * x) * 21);
    const skirt =
      0.014 * sin(36 * w + x * 4) +
      0.01 * sin(49 * w - x * 7) +
      0.009 * sin(19 * w);
    // A rounded fold turns cloth into a hanging panel, preserving the weave's scale.
    const bend = Math.max(x - 0.482, 0);
    const angle = Math.min(Math.PI / 2, bend / 0.097);
    const drop =
      0.097 * (1 - cos(angle)) + Math.max(0, bend - (0.097 * Math.PI) / 2);
    const edgeFold =
      pinch((x - 0.481 + 0.082 * sin(8 * w)) * 11) * sin(58 * w - 10 * x);
    const height =
      1.209 + (0.043 + folds + crease) * (1 - x * x * 1.2) + 0.008 * edgeFold;
    const hem =
      layer === "cuff"
        ? 0.011 * pinch((w + 0.49 + 0.012 * sin(9 * x)) * 42)
        : foot
          ? 0.005 * sin(x * 26 + 4 * w)
          : 0;
    const width = Math.min(x, 0.482) + 0.097 * sin(angle);
    return [
      width + roll * (skirt + edge),
      height +
        edge +
        hem -
        drop +
        roll * (0.015 * sin(10 * w) + 0.012 * sin(17 * w + 1.9)),
      z +
        0.022 * sin(8 * x + 0.9 * w) +
        0.009 * cos(17 * x + 8 * w) +
        0.035 * x +
        roll * 0.006 * cos(30 * w),
    ];
  }
  function drape(
    z: number,
    depth: number,
    color: number,
    layer: "quilt" | "cuff" | "throw",
    stripe = false,
  ) {
    const end = layer === "throw" ? 0.865 : layer === "cuff" ? 0.733 : 0.762;
    const g = new T.PlaneGeometry(
      1,
      1,
      98,
      stripe ? 1 : Math.max(26, Math.round(depth * 66)),
    );
    const pos = g.getAttribute("position"),
      uv = g.getAttribute("uv");
    for (let i = 0; i < pos.count; i++) {
      const x = -0.581 + (end + 0.581) * uv.getX(i);
      const s = z + depth * (0.5 - uv.getY(i));
      const [a, b, c] = cloth(x, s, layer);
      pos.setXYZ(i, a + (stripe ? 0.002 : 0), b + (stripe ? 0.0022 : 0), c);
      uv.setXY(i, x * 2.8, -s * 2.8);
    }
    g.computeVertexNormals();
    add(g, color, [mid, 0, 0], linen);
    // Roll each loose hem under itself to hide the underside of the lifted cloth.
    if (stripe) return;
    for (const side of [-1, 1]) {
      const strip = new T.PlaneGeometry(1, 1, 98, 5);
      const pp = strip.getAttribute("position"),
        tt = strip.getAttribute("uv");
      for (let i = 0; i < pp.count; i++) {
        const x = -0.581 + (end + 0.581) * tt.getX(i);
        const s = z + side * depth * 0.5;
        const [a, b, c] = cloth(x, s, layer);
        const nearAisle = T.MathUtils.smoothstep(x, 0.47, 0.67);
        const angle = (1 - tt.getY(i)) * Math.PI;
        const r = layer === "quilt" ? 0.024 : 0.009;
        const roll = r * (1 - Math.cos(angle));
        pp.setXYZ(
          i,
          a - roll * nearAisle,
          b - roll * (1 - nearAisle),
          c + side * r * Math.sin(angle),
        );
        tt.setXY(i, x * 2.8, -(s + side * r * angle) * 2.8);
      }
      strip.computeVertexNormals();
      add(strip, color, [mid, 0, 0], linen);
    }
  }
  drape(1.365, 1.424, 0xf8f3e8, "quilt");
  drape(0.8, 0.264, paper, "cuff");
  drape(1.724, 0.474, indigo, "throw");
  for (const d of [-1, 1]) {
    drape(1.724 + d * 0.192, 0.0045, 0xd7cdbd, "throw", true);
    drape(1.724 + d * 0.179, 0.0025, 0xd7cdbd, "throw", true);
  }
  // Short knotted threads along the selvage.
  for (let i = 0; i < 55; i++) {
    const z = 1.497 + i * 0.0084;
    const [x, y, w] = cloth(0.865, z, "throw");
    const ax = x + 0.004 * (rand() - 0.5),
      length = 0.023 + rand() * 0.015;
    for (const dir of [-1, 1]) {
      const a = new T.Vector3(x, y + 0.002, w + dir * 0.002);
      const b = new T.Vector3(ax, y - 0.009, w);
      const c = new T.Vector3(
        ax + (rand() - 0.5) * 0.011,
        y - length,
        w + dir * rand() * 0.008,
      );
      add(
        new T.TubeGeometry(new T.CatmullRomCurve3([a, b, c]), 4, 0.0013, 4),
        i % 5 ? 0xc4b9a8 : 0x8e9088,
        [mid, 0, 0],
        linen,
      );
    }
  }
  bake(bed);
  const bedside = new T.PointLight(0xffbd78, 0.195, 1.82, 1.7);
  bedside.position.set(lx, 1.93, lz);
  parent.add(bedside);
  return {
    bed,
    reveal,
    illuminate(level: number, night: number) {
      washi.emissiveIntensity = level * 1.3;
      bedside.intensity = level * 0.195 + 0.51 * night;
    },
  };
}
