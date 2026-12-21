import * as T from "three";
import { boxFactory, placePart } from "./cabin-parts";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type XYZ = [number, number, number];
type XY = [number, number];
const tau = 2 * Math.PI;
const v = (...p: XYZ) => new T.Vector3(...p);
const ivory = 0xfff1d2,
  sage = 0x668e80,
  darkSage = 0x335751,
  amber = 0xe89852,
  graphite = 0x223032,
  tire = 0x151a20,
  steel = 0xb7c1be,
  bone = 0xe7d6b2,
  honey = 0xe9c893,
  oak = 0xd2a675,
  walnut = 0x56362a,
  linen = 0xe7cca3,
  rust = 0xc5633d;

// Vehicle coordinates in metres. Door centre is (0, .58, 0), looking out along -Z.
// Bake the fixed components once, sharing one draw call per surface finish.
export function makeCamper() {
  const camper = new T.Group();
  camper.name = "Coastal camper";
  const enamel = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.53,
      metalness: 0.08,
    }),
    trim = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.29,
      metalness: 0.45,
    }),
    fabric = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
    }),
    warm = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.81,
      emissive: 0x543c22,
      emissiveIntensity: 0.48,
    }),
    lights = new T.MeshBasicMaterial({ vertexColors: true }),
    glass = new T.MeshPhongMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.3,
      side: T.DoubleSide,
      depthWrite: false,
      shininess: 70,
    }),
    bins = new Map<T.Material, T.BufferGeometry[]>();

  function put(
    input: T.BufferGeometry,
    color: number,
    p: XYZ,
    mat: T.Material,
    turn?: T.Euler | T.Quaternion,
  ) {
    const g = input.index ? input.toNonIndexed() : input;
    if (input.index) input.dispose();
    g.deleteAttribute("uv");
    if (turn && (turn.x || turn.y || turn.z))
      g.applyQuaternion(
        turn instanceof T.Euler ? new T.Quaternion().setFromEuler(turn) : turn,
      );
    placePart(g, p, color);
    if (!bins.has(mat)) bins.set(mat, []);
    bins.get(mat)!.push(g);
  }
  const makePanel = boxFactory();
  function box(
    color: number,
    p: XYZ,
    size: XYZ,
    r = 0,
    mat: T.Material = enamel,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    put(
      makePanel(size, r, r > 0.1 ? 2 : 1),
      color,
      p,
      mat,
      new T.Euler(rx, ry, rz),
    );
  }
  function rod(
    color: number,
    a: XYZ,
    b: XYZ,
    r: number,
    mat: T.Material = trim,
    n = 10,
  ) {
    const start = v(...a),
      end = v(...b),
      delta = end.clone().sub(start);
    put(
      new T.CylinderGeometry(r, r, delta.length(), n),
      color,
      start.lerp(end, 0.5).toArray(),
      mat,
      new T.Quaternion().setFromUnitVectors(v(0, 1, 0), delta.normalize()),
    );
  }
  function torus(
    color: number,
    p: XYZ,
    r: number,
    t: number,
    mat: T.Material = trim,
    arc = tau,
  ) {
    put(
      new T.TorusGeometry(r, t, t > 0.08 ? 8 : 5, arc === tau ? 36 : 22, arc),
      color,
      p,
      mat,
    );
  }
  function panel(
    color: number,
    outline: XY[],
    z: number,
    depth: number,
    mat: T.Material = enamel,
  ) {
    const shape = new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)));
    put(
      new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }),
      color,
      [0, 0, z],
      mat,
    );
  }
  function loop(
    color: number,
    path: XY[],
    z: number,
    r: number,
    mat: T.Material = trim,
  ) {
    path.forEach(([x, y], i) => {
      const next = path[(i + 1) % path.length];
      rod(color, [x, y, z], [...next, z], r, mat);
    });
  }
  // Underbody and continuous floor through the door.
  box(graphite, [-1.21, 0.39, 1.135], [7.26, 0.28, 1.42], 0.055, fabric);
  box(walnut, [-1.14, 0.545, 1.135], [7.64, 0.07, 2.1], 0.02, warm);
  for (let i = 0; i < 13; i++)
    box(
      i % 3 ? 0xe2c798 : 0xe9d1ae,
      [-1.2, 0.58, 0.12 + i * 0.165],
      [7.45, 0.022, 0.161],
      0,
      warm,
    );
  box(steel, [0, 0.555, 0], [0.95, 0.058, 0.19], 0.018, trim);
  // Each skirt follows the arch, leaving real clearance around the tyre.
  function skirt(x: number, left: number, right: number, z: number) {
    const outline: XY[] = [
      [left, 1.4],
      [right, 1.4],
      [right, 0.45],
    ];
    for (let i = 0; i <= 24; i++)
      outline.push([
        x + 0.516 * Math.cos((i * Math.PI) / 24),
        0.45 + 0.516 * Math.sin((i * Math.PI) / 24),
      ]);
    outline.push([left, 0.45]);
    panel(sage, outline, z, 0.088);
    // The dark wheel well screens the edges of the planks from outside.
    panel(
      0x1f2328,
      outline.slice(3, -1),
      z === 0 ? 0.018 : z + 0.047,
      0.022,
      fabric,
    );
  }
  for (const x of [-2.39, 1.63]) {
    rod(graphite, [x, 0.435, 0.12], [x, 0.435, 2.15], 0.075, fabric);

    for (const sign of [-1, 1]) {
      const z = 1.135 + sign * 0.986,
        y = 0.443;
      box(
        darkSage,
        [x, 0.795, z - sign * 0.1],
        [1.05, 0.32, 0.308],
        0.067,
        fabric,
      );
      const at = (off: number) => z + off * sign;
      const disk = (
        col: number,
        r: number,
        d: number,
        offset: number,
        mat: T.Material = trim,
      ) => rod(col, [x, y, at(offset)], [x, y, at(offset + d)], r, mat, 32);
      disk(tire, 0.388, 0.251, -0.126, fabric);
      torus(tire, [x, y, z], 0.317, 0.126, fabric);
      disk(graphite, 0.286, 0.016, 0.123);
      torus(0x3f4240, [x, y, at(0.13)], 0.352, 0.007, fabric);
      torus(steel, [x, y, at(0.14)], 0.254, 0.022);
      disk(ivory, 0.239, 0.02, 0.132, enamel);
      for (let i = 0; i < 10; i++) {
        const a = (i * tau) / 10;
        const sx = x + 0.196 * Math.cos(a),
          sy = y + 0.196 * Math.sin(a);
        rod(darkSage, [sx, sy, at(0.15)], [sx, sy, at(0.155)], 0.026, fabric);
      }
      disk(sage, 0.146, 0.015, 0.151, enamel);
      torus(steel, [x, y, at(0.171)], 0.132, 0.008);
      disk(steel, 0.072, 0.029, 0.157);
      for (let i = 0; i < 5; i++) {
        const a = (i * tau) / 5,
          sx = x + 0.098 * Math.cos(a),
          sy = y + 0.098 * Math.sin(a);
        rod(graphite, [sx, sy, at(0.166)], [sx, sy, at(0.181)], 0.011, trim, 6);
      }
      torus(darkSage, [x, 0.45, at(0.154)], 0.532, 0.041, fabric, Math.PI);
      torus(bone, [x, 0.45, at(0.18)], 0.552, 0.009, enamel, Math.PI);
    }
  }
  for (const side of [-1, 1]) {
    const face = (d: number) => 1.135 + side * (1.135 + d),
      z = side === -1 ? 0 : 2.182;
    skirt(-2.39, -5.02, -0.46, z);
    box(ivory, [-4.865, 2.037, face(-0.044)], [0.31, 1.274, 0.088]);
    box(ivory, [-3.568, 2.037, face(-0.044)], [0.169, 1.274, 0.088]);
    if (side === -1) {
      box(ivory, [-4.181, 1.44, 0.044], [1.07, 0.087, 0.088]);
      box(ivory, [-4.181, 2.517, 0.044], [1.07, 0.314, 0.088]);
      loop(
        graphite,
        [
          [-4.69, 1.49],
          [-3.65, 1.49],
          [-3.65, 2.36],
          [-4.69, 2.36],
        ],
        -0.01,
        0.027,
        fabric,
      );
      box(0x9fbbc4, [-4.166, 1.923, 0.044], [1.054, 0.9, 0.008], 0, glass);
    } else box(ivory, [-4.18, 2.037, face(-0.044)], [1.07, 1.274, 0.088]);
    skirt(1.63, 0.46, 2.56, z);
    if (side === 1) box(sage, [0, 0.925, face(-0.044)], [0.92, 0.95, 0.088]);
    for (const [a, b] of side === -1
      ? [
          [-5.01, -0.46],
          [0.46, 2.56],
        ]
      : [[-5.01, 2.56]]) {
      box(bone, [(a + b) / 2, 1.361, face(0.006)], [b - a, 0.056, 0.023]);
      box(amber, [(a + b) / 2, 1.304, face(0.008)], [b - a, 0.021, 0.017]);
    }
    for (const [a, b] of [
      [-5.01, -2.94],
      [-1.84, -0.46],
      [0.46, 1.08],
      [2.18, 2.56],
    ]) {
      box(
        darkSage,
        [(a + b) / 2, 0.475, face(0.002)],
        [b - a, 0.094, 0.092],
        0.025,
      );
      box(
        steel,
        [(a + b) / 2, 0.531, face(0.022)],
        [b - a, 0.022, 0.031],
        0,
        trim,
      );
    }
    if (side === 1) {
      box(darkSage, [0, 0.475, face(0.002)], [0.936, 0.094, 0.092], 0.025);
      box(steel, [0, 0.531, face(0.022)], [0.934, 0.022, 0.031], 0, trim);
    }
    // Shallow inset access hatch and vent louvres.
    box(darkSage, [-1.255, 0.903, face(0.009)], [0.68, 0.344, 0.016], 0.008);
    box(sage, [-1.255, 0.903, face(0.02)], [0.65, 0.316, 0.012], 0.006);
    for (let j = 0; j < 4; j++)
      box(
        darkSage,
        [-1.312, 0.836 + 0.043 * j, face(0.027)],
        [0.44, 0.016, 0.01],
      );
    rod(steel, [-1.02, 0.897, face(0.019)], [-1.02, 0.897, face(0.042)], 0.027);
    // Rear lounge window and vertical posts.
    box(ivory, [-3.33, 2.037, face(-0.044)], [0.34, 1.274, 0.088], 0.03);
    box(ivory, [-0.65, 2.037, face(-0.044)], [0.38, 1.274, 0.088]);
    box(ivory, [-2.005, 2.524, face(-0.044)], [2.31, 0.3, 0.088]);
    box(ivory, [-2.005, 1.445, face(-0.044)], [2.31, 0.09, 0.088]);
    if (side === 1) box(ivory, [0, 2.036, face(-0.044)], [0.92, 1.272, 0.088]);
    const edge = face(0.017);
    const outline: XY[] = [
      [-3.16, 1.56],
      [-3.09, 1.49],
      [-0.92, 1.49],
      [-0.84, 1.56],
      [-0.84, 2.31],
      [-0.92, 2.38],
      [-3.09, 2.38],
      [-3.16, 2.31],
    ];
    loop(graphite, outline, edge, 0.034, fabric);
    loop(steel, outline, face(0.042), 0.009);
    if (side === 1)
      box(0x7195a2, [-2, 1.935, face(-0.02)], [2.29, 0.89, 0.008], 0, glass);
    // Driver's door and sloping A pillar.
    const cab: XY[] = [
      [0.46, 1.4],
      [2.56, 1.4],
      [1.989, 2.67],
      [0.46, 2.67],
    ];
    const win: XY[] = [
      [0.83, 1.54],
      [2.389, 1.54],
      [1.93, 2.484],
      [0.83, 2.484],
    ];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      panel(ivory, [cab[i], cab[j], win[j], win[i]], z, 0.088);
    }
    panel(0x568293, win, face(-0.05), 0.007, glass);
    loop(graphite, win, edge, 0.034, fabric);
    rod(graphite, [2.048, 1.54, edge], [2.048, 2.25, edge], 0.018);
    box(darkSage, [0.765, 0.906, face(0.009)], [0.014, 0.874, 0.018]);
    box(graphite, [0.968, 1.203, face(0.019)], [0.24, 0.081, 0.041], 0.018);
    box(steel, [0.968, 1.221, face(0.045)], [0.21, 0.027, 0.032], 0.01, trim);
    box(amber, [2.4, 1.154, face(0.006)], [0.158, 0.062, 0.046], 0.013);
    // Wing mirror.
    rod(graphite, [2.264, 1.478, face(0)], [2.33, 1.634, face(0.23)], 0.027);
    box(darkSage, [2.33, 1.746, face(0.265)], [0.132, 0.28, 0.168], 0.05);
    box(steel, [2.267, 1.75, face(0.265)], [0.015, 0.216, 0.131], 0.007, trim);
  }
  // Tail, rear glass, and ladder.
  box(sage, [-5.012, 0.925, 1.135], [0.17, 0.95, 2.27], 0.074);
  box(ivory, [-5.013, 2.04, 1.135], [0.154, 1.28, 2.27], 0.06);
  box(graphite, [-5.09, 1.944, 1.135], [0.056, 0.774, 1.67], 0.026);
  box(0x385465, [-5.115, 1.944, 1.135], [0.02, 0.697, 1.59], 0.009);
  for (const z of [0.17, 2.1]) {
    box(graphite, [-5.1, 0.9, z], [0.08, 0.47, 0.164], 0.021);
    box(0xac3529, [-5.142, 0.989, z], [0.036, 0.246, 0.131], 0.016);
    box(amber, [-5.142, 0.772, z], [0.036, 0.12, 0.131], 0.016);
  }
  for (const z of [1.515, 1.915]) {
    rod(steel, [-5.19, 0.656, z], [-5.19, 2.913, z], 0.021);
    rod(steel, [-5.19, 2.913, z], [-4.995, 2.913, z], 0.021);
    rod(steel, [-5.19, 0.656, z], [-5.036, 0.656, z], 0.021);
  }
  for (let i = 0; i < 8; i++)
    rod(
      steel,
      [-5.19, 0.776 + 0.28 * i, 1.515],
      [-5.19, 0.776 + 0.28 * i, 1.915],
      0.016,
    );
  box(amber, [-5.1, 1.32, 1.135], [0.023, 0.023, 2.16]);
  box(bone, [-5.1, 1.367, 1.135], [0.023, 0.055, 2.16]);
  // Nose, split windscreen, wipers and twin headlights.
  box(sage, [2.54, 0.919, 1.135], [0.26, 0.967, 2.27], 0.079);
  box(ivory, [2.518, 1.421, 1.135], [0.27, 0.144, 2.25], 0.065);
  const slope = Math.atan(0.571 / 1.27);
  box(
    0x587689,
    [2.276, 2.022, 1.135],
    [0.027, 1.32, 2.12],
    0,
    glass,
    0,
    0,
    slope,
  );
  for (const z of [0.048, 1.135, 2.222])
    rod(
      z === 1.135 ? graphite : ivory,
      [2.56, 1.4, z],
      [1.989, 2.67, z],
      z === 1.135 ? 0.023 : 0.07,
    );
  for (const z of [0.62, 1.65]) {
    rod(graphite, [2.593, 1.483, z + 0.25], [2.486, 1.688, z - 0.117], 0.014);
    rod(graphite, [2.504, 1.682, z - 0.339], [2.504, 1.682, z + 0.272], 0.017);
  }
  box(graphite, [2.671, 0.94, 1.135], [0.055, 0.43, 1.07], 0.025);
  for (let i = 0; i < 6; i++)
    box(
      steel,
      [2.702, 0.771 + i * 0.065, 1.135],
      [0.018, 0.015, 1.01],
      0,
      trim,
    );
  for (const z of [0.326, 1.944]) {
    rod(steel, [2.65, 1.022, z], [2.722, 1.022, z], 0.188, trim, 28);
    rod(0xffe5ab, [2.72, 1.022, z], [2.73, 1.022, z], 0.151, lights, 28);
    box(amber, [2.682, 0.715, z], [0.069, 0.086, 0.23], 0.032);
  }
  for (const x of [-3.556, 2.632]) {
    box(graphite, [x, 0.495, 1.135], [0.237, 0.228, 2.345], 0.081, fabric);
    box(
      steel,
      [x + (x < 0 ? -0.109 : 0.109), 0.529, 1.135],
      [0.035, 0.035, 2.216],
      0.017,
      trim,
    );
  }
  // Rounded roof shell, rain channel and skylight.
  box(ivory, [-1.499, 2.792, 1.135], [7.298, 0.433, 2.34], 0.191);
  box(bone, [-1.499, 2.671, 1.135], [7.309, 0.053, 2.36], 0.024);
  box(ivory, [-0.11, 3.008, 1.157], [1.23, 0.138, 1.03], 0.066);
  box(darkSage, [-0.11, 3.084, 1.157], [1.065, 0.093, 0.886], 0.044);
  // Cockpit. The lounge and galley are in cabin-interior.
  const leather = 0x273031,
    carbon = 0x151b1c,
    pewter = 0x858d8c,
    saddle = 0xb08a66,
    moss = 0x697b6f;
  // Woven seat fabric with perforations and faint alternating yarn.
  const cloth = document.createElement("canvas");
  cloth.width = cloth.height = 256;
  const cc = cloth.getContext("2d")!;
  cc.fillStyle = "#faf7ef";
  cc.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 2) {
    cc.fillStyle = i % 6 ? "#796e6113" : "#b8aa9b34";
    cc.fillRect(i, 0, 1, 256);
    cc.fillRect(0, i, 256, 1);
  }
  cc.fillStyle = "#1c17155c";
  for (let y = 3; y < 256; y += 8)
    for (let x = 2; x < 256; x += 8) {
      cc.beginPath();
      cc.arc(x + (y % 16 > 8 ? 4 : 0), y, 0.99, 0, tau);
      cc.fill();
    }
  const weave = new T.CanvasTexture(cloth);
  weave.colorSpace = T.SRGBColorSpace;
  weave.wrapS = weave.wrapT = T.RepeatWrapping;
  weave.repeat.set(3, 4);
  const upholstery = new T.MeshStandardMaterial({
    map: weave,
    bumpMap: weave,
    bumpScale: 0.0003,
    color: 0xa7b39f,
    roughness: 0.93,
  });
  const seatParts: T.BufferGeometry[] = [];
  for (const z of [0.57, 1.7]) {
    box(carbon, [1.39, 0.854, z], [0.472, 0.53, 0.486], 0.028, fabric);
    box(leather, [1.392, 1.045, z], [0.582, 0.086, 0.59], 0.028);
    box(moss, [1.374, 1.139, z], [0.61, 0.152, 0.599], 0.073, fabric);
    box(
      moss,
      [1.045, 1.46, z],
      [0.16, 0.691, 0.583],
      0.076,
      fabric,
      0,
      0,
      0.131,
    );
    for (const s of [-1, 1]) {
      const y = z + s * 0.235;
      box(moss, [1.396, 1.172, y], [0.579, 0.127, 0.113], 0.054, fabric);
      box(
        moss,
        [1.11, 1.477, y],
        [0.191, 0.615, 0.128],
        0.063,
        fabric,
        0,
        0,
        0.14,
      );
      rod(0xd5c7ac, [1.02, 1.768, y], [1.097, 1.195, y], 0.002, fabric);
      rod(
        steel,
        [0.998, 1.785, z + s * 0.079],
        [0.998, 1.89, z + s * 0.079],
        0.009,
      );
      rod(
        carbon,
        [0.998, 1.793, z + s * 0.079],
        [0.998, 1.812, z + s * 0.079],
        0.019,
        fabric,
      );
      box(carbon, [1.123, 1.142, z + s * 0.299], [0.162, 0.153, 0.024], 0.011);
      rod(
        pewter,
        [1.139, 1.153, z + s * 0.31],
        [1.139, 1.153, z + s * 0.325],
        0.034,
      );
    }
    // Contoured upholstered inserts. A stitched pocket on each rear face.
    seatParts.push(
      new RoundedBoxGeometry(0.55, 0.061, 0.387, 2, 0.028).translate(
        1.399,
        1.191,
        z,
      ),
    );
    for (let i = 0; i < 5; i++)
      seatParts.push(
        new RoundedBoxGeometry(0.108, 0.108, 0.381, 2, 0.028)
          .rotateZ(0.13)
          .translate(1.148 - i * 0.014, 1.281 + i * 0.105, z),
      );
    seatParts.push(
      new RoundedBoxGeometry(0.049, 0.575, 0.418, 2, 0.022)
        .rotateZ(0.129)
        .translate(0.972, 1.488, z),
    );
    box(
      moss,
      [0.971, 1.376, z],
      [0.065, 0.264, 0.438],
      0.026,
      fabric,
      0,
      0,
      0.08,
    );
    box(
      0x44574d,
      [0.932, 1.496, z],
      [0.021, 0.022, 0.43],
      0.006,
      fabric,
      0,
      0,
      0.08,
    );
    rod(
      0xb5ad92,
      [0.92, 1.495, z - 0.205],
      [0.92, 1.495, z + 0.205],
      0.0017,
      fabric,
    );
    for (const side of [-1, 1])
      rod(
        0xb5ad92,
        [0.94, 1.48, z + side * 0.207],
        [0.96, 1.282, z + side * 0.207],
        0.0018,
        fabric,
      );
    box(
      moss,
      [0.997, 1.927, z],
      [0.154, 0.198, 0.393],
      0.07,
      fabric,
      0,
      0,
      -0.048,
    );
    seatParts.push(
      new RoundedBoxGeometry(0.151, 0.177, 0.327, 3, 0.053)
        .rotateZ(-0.048)
        .translate(0.991, 1.925, z),
    );
    box(0x4e594e, [0.918, 1.928, z], [0.009, 0.025, 0.062], 0.004);
    rod(
      0xccbc9d,
      [0.913, 1.928, z - 0.018],
      [0.913, 1.928, z + 0.018],
      0.0017,
      fabric,
    );
  }
  const seats = new T.Mesh(mergeGeometries(seatParts), upholstery);
  seats.receiveShadow = seats.castShadow = true;
  camper.add(seats);
  seatParts.forEach((g) => g.dispose());

  // Inset vents, glovebox and twin-lens instrument binnacle.
  box(leather, [2.267, 1.277, 1.135], [0.526, 0.325, 2.113], 0.059, fabric);
  box(0xb49370, [1.991, 1.299, 1.135], [0.031, 0.199, 2.015], 0.01);
  box(pewter, [1.974, 1.396, 1.135], [0.012, 0.008, 2.001], 0.004, trim);
  box(leather, [2.133, 1.099, 1.137], [0.243, 0.173, 1.985], 0.045, fabric);
  box(carbon, [1.97, 1.293, 0.645], [0.016, 0.157, 0.511], 0.006);
  box(0x97795e, [1.965, 1.293, 0.645], [0.014, 0.149, 0.504], 0.006);
  box(carbon, [1.946, 1.333, 0.637], [0.025, 0.026, 0.103], 0.009);
  box(steel, [1.932, 1.34, 0.637], [0.007, 0.011, 0.089], 0.003, trim);
  for (const z of [0.267, 0.945, 1.329, 2.035]) {
    box(pewter, [1.971, 1.306, z], [0.031, 0.144, 0.125], 0.014, trim);
    box(carbon, [1.964, 1.306, z], [0.03, 0.13, 0.112], 0.013);
    for (let i = 0; i < 6; i++)
      box(
        0x445050,
        [1.944, 1.252 + i * 0.021, z],
        [0.018, 0.005, 0.104],
        0,
        fabric,
        0,
        0,
        -0.3,
      );
    box(steel, [1.933, 1.315, z], [0.01, 0.014, 0.045], 0.003, trim);
  }
  box(0x222b2a, [2.124, 1.477, 1.704], [0.282, 0.158, 0.49], 0.059, fabric);
  box(carbon, [2.017, 1.438, 1.704], [0.097, 0.222, 0.446], 0.043);
  // All dials are aligned to the driver, with their local +X along cabin +Z.
  const panelRotation = (tilt: number) =>
    new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().makeBasis(
        v(0, 0, 1),
        v(Math.sin(tilt), Math.cos(tilt), 0),
        v(-Math.cos(tilt), Math.sin(tilt), 0),
      ),
    );
  function display(
    g: T.BufferGeometry,
    p: XYZ,
    angle: number,
    w: number,
    h: number,
    paint: (ctx: CanvasRenderingContext2D) => void,
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    paint(canvas.getContext("2d")!);
    const map = new T.CanvasTexture(canvas);
    map.anisotropy = 4;
    map.colorSpace = T.SRGBColorSpace;
    const panel = new T.Mesh(
      g,
      new T.MeshBasicMaterial({ map, toneMapped: false }),
    );
    panel.position.set(...p);
    panel.quaternion.copy(panelRotation(angle));
    camper.add(panel);
  }
  for (const z of [1.599, 1.807]) {
    const speed = z < 1.7,
      rot = panelRotation(0.384);
    put(
      new T.CylinderGeometry(0.101, 0.101, 0.083, 48).rotateX(Math.PI / 2),
      carbon,
      [1.966, 1.456, z],
      fabric,
      rot,
    );
    put(
      new T.TorusGeometry(0.095, 0.004, 7, 52),
      steel,
      [1.929, 1.471, z],
      trim,
      rot,
    );
    display(
      new T.CircleGeometry(0.091, 64),
      [1.926, 1.472, z],
      0.384,
      384,
      384,
      (c) => {
        const glow = c.createRadialGradient(180, 220, 15, 192, 192, 187);
        glow.addColorStop(0, "#343b3c");
        glow.addColorStop(1, "#10191c");
        c.fillStyle = glow;
        c.fillRect(0, 0, 384, 384);
        c.translate(192, 192);
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillStyle = "#eddcb0";
        c.font = "bold 18px sans-serif";
        c.fillText(speed ? "km/h" : "×1000 rpm", 0, -58);
        const count = speed ? 10 : 8;
        for (let i = 0; i <= count * 5; i++) {
          const a = -2.33 + (4.66 * i) / (count * 5);
          c.save();
          c.rotate(a);
          c.fillStyle = !speed && i > 31 ? "#fe6a3c" : "#f6eee1";
          c.fillRect(-2, -174, i % 5 ? 3 : 5, i % 5 ? 10 : 23);
          c.restore();
          if (i % 5 === 0) {
            c.font = "bold 22px sans-serif";
            c.fillText(
              String((i / 5) * (speed ? 20 : 1)),
              130 * Math.sin(a),
              -130 * Math.cos(a),
            );
          }
        }
        c.fillStyle = "#070b0d";
        c.fillRect(-54, 71, 108, 41);
        c.fillStyle = "#f8b970";
        c.font = "bold 23px monospace";
        c.fillText(speed ? "00000" : "P", 0, 92);
        c.rotate(-2.33);
        c.fillStyle = "#ed703b";
        c.beginPath();
        c.moveTo(-6, 25);
        c.lineTo(0, -147);
        c.lineTo(6, 25);
        c.fill();
        c.fillStyle = "#848681";
        c.beginPath();
        c.arc(0, 0, 15, 0, tau);
        c.fill();
      },
    );
  }
  // The wheel, boss, spokes and controls all share the same tilted plane.
  const steering = panelRotation(0.447),
    hub = v(1.749, 1.492, 1.71);
  const at = (x: number, y: number, z: number): XYZ =>
    v(x, y, z).applyQuaternion(steering).add(hub).toArray();
  rod(carbon, [2.077, 1.319, 1.71], at(0, 0, 0.01), 0.043, fabric, 28);
  for (const side of [-1, 1]) {
    rod(
      carbon,
      at(0, 0, -0.087),
      at(side * 0.159, 0.044, -0.077),
      0.009,
      fabric,
    );
    rod(
      leather,
      at(side * 0.116, 0.033, -0.08),
      at(side * 0.164, 0.045, -0.077),
      0.015,
    );
    rod(
      steel,
      at(side * 0.147, 0.04, -0.08),
      at(side * 0.15, 0.041, -0.079),
      0.016,
    );
  }
  put(
    new T.TorusGeometry(0.194, 0.019, 12, 72),
    0x202323,
    hub.toArray(),
    fabric,
    steering,
  );
  put(
    new T.TorusGeometry(0.181, 0.0015, 5, 72),
    0x9e8b75,
    at(0, 0, 0.014),
    fabric,
    steering,
  );
  for (const angle of [0, Math.PI, -Math.PI / 2]) {
    const place = (radius: number, d: number) =>
      at(Math.cos(angle) * radius, Math.sin(angle) * radius, d);
    const local = (w: number, h: number, d: number, r: number) =>
      new RoundedBoxGeometry(w, h, d, 1, r).rotateZ(angle);
    put(
      local(0.168, 0.051, 0.027, 0.011),
      leather,
      place(0.116, 0),
      fabric,
      steering,
    );
    put(
      local(0.147, 0.034, 0.004, 0.002),
      pewter,
      place(0.116, 0.014),
      trim,
      steering,
    );
    put(
      local(0.122, 0.026, 0.007, 0.003),
      carbon,
      place(0.114, 0.017),
      enamel,
      steering,
    );
    if (angle >= 0)
      for (let i = 0; i < 3; i++) {
        put(
          local(0.019, 0.02, 0.004, 0.0015),
          0x3e4545,
          place(0.095 + 0.022 * i, 0.021),
          enamel,
          steering,
        );
        put(
          local(0.008, 0.001, 0.001, 0),
          ivory,
          place(0.095 + 0.022 * i, 0.024),
          lights,
          steering,
        );
      }
  }
  put(
    new T.CylinderGeometry(0.076, 0.071, 0.051, 56).rotateX(Math.PI / 2),
    leather,
    at(0, 0, 0.014),
    fabric,
    steering,
  );
  put(
    new T.TorusGeometry(0.069, 0.002, 6, 56),
    steel,
    at(0, 0, 0.039),
    trim,
    steering,
  );
  put(
    new T.TorusGeometry(0.026, 0.0017, 6, 32),
    steel,
    at(0, 0, 0.04),
    trim,
    steering,
  );
  rod(steel, at(-0.016, 0, 0.041), at(0.016, 0, 0.041), 0.0019);
  // Centre stack, parking brake and selector.
  box(carbon, [1.965, 1.301, 1.136], [0.041, 0.205, 0.266], 0.012);
  display(
    new T.PlaneGeometry(0.231, 0.087),
    [1.943, 1.353, 1.136],
    0,
    640,
    240,
    (c) => {
      c.fillStyle = "#132224";
      c.fillRect(0, 0, 640, 240);
      c.fillStyle = "#e0ba89";
      c.font = "36px monospace";
      c.fillText("AUX", 30, 63);
      c.fillText("STANDBY", 439, 63);
      c.font = "64px monospace";
      c.fillText("—   —   —", 140, 161);
      for (let i = 0; i < 48; i++)
        c.fillRect(32 + i * 12, 202, 3, i % 4 === 0 ? 22 : 9);
    },
  );
  for (const z of [1.054, 1.136, 1.218]) {
    rod(steel, [1.951, 1.257, z], [1.927, 1.257, z], 0.03, trim, 32);
    rod(leather, [1.924, 1.257, z], [1.893, 1.257, z], 0.026, fabric, 32);
    box(ivory, [1.892, 1.273, z], [0.004, 0.012, 0.002], 0, lights);
  }
  rod(steel, [2.047, 1.087, 1.157], [1.796, 1.204, 1.157], 0.014);
  box(leather, [1.794, 1.214, 1.157], [0.057, 0.086, 0.063], 0.028, fabric);
  rod(steel, [1.956, 2.529, 1.135], [1.926, 2.379, 1.135], 0.012);
  box(graphite, [1.876, 2.374, 1.135], [0.063, 0.106, 0.303], 0.025);
  box(0x809d99, [1.84, 2.374, 1.135], [0.009, 0.086, 0.28], 0.004, trim);
  for (let i = 0; i < 12; i++)
    box(
      i % 2 ? 0xf0e4cc : 0xf9eedc,
      [-1.464, 2.565, 0.112 + i * 0.184],
      [6.86, 0.047, 0.182],
      0,
      warm,
    );
  const downlight = lights.clone();
  for (const x of [-2.337, -0.078, 1.332])
    rod(0xffdd9e, [x, 2.526, 1.135], [x, 2.546, 1.135], 0.101, downlight, 24);
  // Open entry, exposed hinge, threshold and folding two-step.
  for (const x of [-0.455, 0.455])
    box(honey, [x, 1.555, 0.041], [0.04, 1.979, 0.119], 0.012, warm);
  box(ivory, [0, 2.583, 0.045], [0.941, 0.181, 0.095], 0.031);
  box(0xffd081, [0, 2.556, -0.036], [0.54, 0.05, 0.05], 0.018, lights);
  rod(steel, [-0.47, 0.577, -0.029], [-0.47, 2.483, -0.029], 0.029);
  for (const x of [-0.361, 0.361])
    rod(graphite, [x, 0.53, 0.062], [x, 0.147, -0.466], 0.033);
  for (let i = 0; i < 2; i++) {
    box(
      graphite,
      [0, 0.175 + 0.192 * i, -0.415 + 0.262 * i],
      [0.832, 0.052, 0.287],
      0.019,
    );
    for (let j = 0; j < 3; j++)
      box(
        honey,
        [0, 0.205 + 0.192 * i, -0.502 + 0.262 * i + j * 0.087],
        [0.798, 0.024, 0.076],
        0.007,
        warm,
      );
  }
  // Low woven mat with alternating selvedge and short fringe.
  box(rust, [0, 0.012, -1.061], [1.518, 0.023, 0.872], 0.009, fabric);
  for (const z of [-1.426, -1.377, -0.739, -0.69])
    box(bone, [0, 0.027, z], [1.479, 0.009, 0.025], 0, fabric);
  for (let i = -5; i <= 5; i++)
    box(
      i % 2 ? 0xb85036 : 0xcb6943,
      [i * 0.128, 0.026, -1.062],
      [0.093, 0.006, 0.582],
      0,
      fabric,
    );
  for (const side of [-1, 1])
    for (let i = 0; i < 35; i++)
      box(
        linen,
        [0.775 * side, 0.012, -1.482 + i * 0.025],
        [0.069, 0.009, 0.014],
        0,
        fabric,
      );
  // Short, striped canvas shade, sloped from the roller to the leading edge.
  const pitch = -0.219;
  rod(bone, [-3.29, 2.825, -0.076], [0.822, 2.825, -0.076], 0.081);
  for (let i = -2; i < 24; i++) {
    const x = -2.89 + i * 0.157;
    const color = i % 2 ? ivory : 0x96b2a0;
    box(color, [x, 2.676, -0.687], [0.157, 0.027, 1.298], 0, fabric, pitch);
    box(color, [x, 2.485, -1.324], [0.157, 0.121, 0.021], 0, fabric);
  }
  rod(amber, [-3.284, 2.533, -1.324], [0.804, 2.533, -1.324], 0.022);
  for (const x of [-3.223, 0.748]) {
    rod(steel, [x, 1.936, -0.037], [x, 2.51, -1.317], 0.022);
    rod(bone, [x, 2.782, -0.069], [x, 2.51, -1.317], 0.024);
    box(steel, [x, 1.948, -0.024], [0.064, 0.156, 0.078], 0.018, trim);
  }
  for (const [material, parts] of bins) {
    const merged = mergeGeometries(parts);
    const mesh = new T.Mesh(merged, material);
    mesh.castShadow =
      material !== glass && material !== lights && material !== downlight;
    mesh.receiveShadow = mesh.castShadow;
    camper.add(mesh);
    parts.forEach((part) => part.dispose());
  }
  return Object.assign(camper, { downlight });
}
