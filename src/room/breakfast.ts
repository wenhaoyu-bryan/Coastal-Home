import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { ObjectKit } from "./cabin-items";

type Point = [number, number, number];
const tau = Math.PI * 2;
const lathe = (profile: [number, number][]) =>
  new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    64,
  );
const finish = (
  roughness: number,
  props: T.MeshStandardMaterialParameters = {},
) => new T.MeshStandardMaterial({ vertexColors: true, roughness, ...props });

// Keep the surface variation fixed as the camera moves around the table.
function texture(
  paint: (ctx: CanvasRenderingContext2D, random: () => number) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  let seed = 957;
  paint(
    canvas.getContext("2d")!,
    () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  );
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Model the folded sheet along its length. The seam curls under the front
// edge, the ends pinch in, and the bottom flattens against the plate.
function omelet(u: number, angle: number): Point {
  const t = Math.sin((u - 0.5) * Math.PI);
  const taper = (1 - t * t) ** 0.43;
  const seam = angle + 1.66 + 0.09 * Math.sin(t * 9) + 0.14 * t;
  const fold = Math.exp(-((seam / 0.175) ** 2));
  const ripple =
    0.028 * Math.sin(t * 15 + angle * 4) +
    0.026 * Math.sin(t * 10 - angle * 3) +
    0.012 * Math.cos(t * 29 + angle * 7);
  const radius = taper * (1 + ripple - 0.28 * fold);
  return [
    0.095 * t,
    Math.max(0.009, 0.012 + 0.019 * taper + 0.025 * Math.cos(angle) * radius),
    0.016 - 0.017 * t * t - 0.046 * Math.sin(angle) * radius,
  ];
}

function fork(k: ObjectKit) {
  const silver = 0xe2e4dc;
  const z = 0.164;
  k.rod(
    silver,
    [0.099, 0.004, z],
    [-0.035, 0.01, z],
    0.0054,
    k.metal,
    10,
    0.0026,
  );
  k.sphere(silver, [0.083, 0.004, z], [0.025, 0.0035, 0.008], 0, 14, k.metal);
  k.box(silver, [-0.045, 0.009, z], [0.025, 0.004, 0.025], 0.002, k.metal);
  for (const d of [-0.0105, -0.0035, 0.0035, 0.0105]) {
    const end = z + d;
    k.rod(
      silver,
      [-0.055, 0.009, end],
      [-0.076, 0.003, end],
      0.002,
      k.metal,
      7,
    );
    k.rod(
      silver,
      [-0.076, 0.003, end],
      [-0.102, 0.008, end],
      0.002,
      k.metal,
      7,
      0.0005,
    );
  }
}

export function meal(k: ObjectKit) {
  const glaze = finish(0.21);
  k.put(
    lathe([
      [0, 0.005],
      [0.075, 0.005],
      [0.076, 0.001],
      [0.082, 0.001],
      [0.083, 0.004],
      [0.098, 0.005],
      [0.107, 0.008],
      [0.118, 0.014],
      [0.129, 0.017],
      [0.148, 0.019],
      [0.15, 0.021],
      [0.149, 0.023],
      [0.146, 0.0235],
      [0.127, 0.022],
      [0.116, 0.019],
      [0.103, 0.012],
      [0.096, 0.01],
      [0.084, 0.009],
      [0, 0.009],
    ]),
    0xf9fbff,
    [0, 0, 0],
    glaze,
  );
  k.ring(0xc69042, [0, 0.0235, 0], 0.146, 0.00125, k.base, 76);
  k.ring(0xc09963, [0, 0.022, 0], 0.128, 0.00048, k.metal, 76);
  fork(k);

  const egg = new T.PlaneGeometry(1, 1, 52, 32);
  const { position, uv } = egg.attributes;
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(i, ...omelet(uv.getX(i), (uv.getY(i) - 0.5) * tau));
  }
  egg.computeVertexNormals();
  const butter = texture((c, random) => {
    const toast = c.createLinearGradient(0, 0, 0, 256);
    toast.addColorStop(0, "#b2530d");
    toast.addColorStop(0.33, "#ffb615");
    toast.addColorStop(0.51, "#ffda54");
    toast.addColorStop(0.72, "#ffb621");
    toast.addColorStop(1, "#b2530d");
    c.fillStyle = toast;
    c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 1400; i++) {
      c.fillStyle = i % 4 ? "#fff6b32c" : "#ad511527";
      c.beginPath();
      c.ellipse(
        random() * 512,
        random() * 256,
        random() * 7,
        random() * 2.8,
        random() * Math.PI,
        0,
        tau,
      );
      c.fill();
    }
  });
  k.put(
    egg,
    0xffffff,
    [0, 0, 0],
    finish(0.448, { map: butter, emissive: 0x663700 }),
  );
  // A narrow scatter of cut chives following the crown.
  for (let i = 0; i < 38; i++) {
    const u = 0.5 + 0.217 * Math.cos(i * 2.4) * Math.sin(i * 0.271 + 1.5);
    const p = omelet(u, 0.29 * Math.sin(i * 4.25) - 0.125);
    p[1] += 0.0014;
    k.box(
      [0x4b741a, 0x4a8c22, 0x789b20][i % 3],
      p,
      [0.006 + 0.002 * Math.sin(i), 0.0026, 0.003],
      0,
      k.base,
      i * 0.82,
    );
  }
  // Cherry tomatoes with a few folded baby leaves at the back of the plate.
  for (const [x, z, col] of [
    [-0.076, -0.044, 0xf32e11],
    [-0.044, -0.063, 0xff4815],
  ]) {
    k.sphere(col, [x, 0.029, z], [0.019, 0.019, 0.018], x, 18, glaze);
    for (let i = 0; i < 5; i++) {
      const a = (i * tau) / 5;
      k.sphere(
        0x3f5913,
        [x + 0.005 * Math.sin(a), 0.047, z + 0.005 * Math.cos(a)],
        [0.0025, 0.0013, 0.008],
        a,
        8,
      );
    }
  }
  for (let i = 0; i < 9; i++) {
    const a = 2.4 * i;
    const blade = new T.SphereGeometry(1, 12, 6).scale(0.012, 0.0016, 0.023);
    const v = blade.attributes.position;
    for (let j = 0; j < v.count; j++)
      v.setY(j, v.getY(j) + 0.42 * Math.abs(v.getX(j)) + 8 * v.getZ(j) ** 2);
    blade.computeVertexNormals();
    blade.rotateX(-0.38 - 0.33 * Math.cos(i)).rotateY(a);
    k.put(blade, [0x629a1c, 0x406426, 0x96ad25][i % 3], [
      -0.008 + 0.019 * Math.sin(a),
      0.03,
      -0.071 + 0.016 * Math.cos(a),
    ]);
  }
}

export function coffee(k: ObjectKit) {
  k.disk(0x885839, [0, 0.0035, 0], 0.062, 0.007);
  k.disk(0xb98455, [0, 0.007, 0], 0.061, 0.001);
  // Vary the path length of light through the dark body of the drink.
  const amber = texture((c, random) => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#d18a37");
    g.addColorStop(0.06, "#833006");
    g.addColorStop(0.23, "#3e1403");
    g.addColorStop(0.5, "#210e04");
    g.addColorStop(0.88, "#913205");
    g.addColorStop(1, "#fd9c2f");
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 32; i++) {
      c.fillStyle = i % 2 ? "#fb9a331a" : "#29070033";
      c.fillRect(i * 16, 0, 1 + random() * 5, 256);
    }
  });
  k.put(
    new T.CylinderGeometry(0.048, 0.042, 0.13, 64, 1, true),
    0xffffff,
    [0, 0.088, 0],
    finish(0.34, { map: amber, emissive: 0x100300, envMapIntensity: 0.42 }),
  );
  const water = finish(0.085);
  k.put(
    new T.CircleGeometry(0.048, 64).rotateX(-Math.PI / 2),
    0x422011,
    [0, 0.153, 0],
    water,
  );
  k.ring(0x99521e, [0, 0.153, 0], 0.0474, 0.00085, water, 64);
  const ice = finish(0.068, {
    transparent: true,
    opacity: 0.64,
    envMapIntensity: 3,
    metalness: 0.24,
  });
  for (const [i, [x, y, z]] of [
    [-0.018, 0.154, 0.015],
    [0.018, 0.151, 0.017],
    [-0.017, 0.161, -0.017],
    [0.018, 0.153, -0.017],
  ].entries()) {
    const cube = new RoundedBoxGeometry(0.033, 0.036, 0.032, 2, 0.0045)
      .rotateX(0.38 + i * 0.73)
      .rotateY(i * 1.66)
      .rotateZ(0.38);
    k.put(cube, i % 2 ? 0xeedabd : 0xc7def0, [x, y, z], ice);
  }
  // A real hollow rim and a heavy base. Fresnel opacity keeps the middle
  // clear without a second transmission render of the whole scene.
  const glass = finish(0.074, {
    transparent: true,
    depthWrite: false,
    color: 0xe0f1f4,
    metalness: 0.16,
    envMapIntensity: 2,
    vertexColors: false,
  });
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      float edge=1.0-abs(dot(normalize(vViewPosition),normal));
      // Soft reflections of the two bright panes on either side of the table.
      float x=normal.x;
      float light=smoothstep(.62,.72,-x)*(1.0-smoothstep(.737,.786,-x))
                + .8*(1.0-smoothstep(.005,.026,abs(x-.48)))
                + .62*(1.0-smoothstep(.015,.09,abs(x-.83)));
      outgoingLight+=vec3(.43,.52,.59)*light;
      diffuseColor.a=.032+.77*pow(max(edge,0.0),2.4)+.29*light;
      #include <opaque_fragment>
    `,
    );
  };
  const wall = new T.Mesh(
    lathe([
      [0, 0.008],
      [0.042, 0.008],
      [0.045, 0.009],
      [0.046, 0.012],
      [0.046, 0.025],
      [0.0515, 0.182],
      [0.051, 0.184],
      [0.05, 0.1845],
      [0.049, 0.184],
      [0.0485, 0.182],
      [0.0425, 0.026],
      [0.041, 0.023],
      [0.038, 0.022],
      [0, 0.022],
    ]),
    glass,
  );
  wall.renderOrder = 2;
  k.group.add(wall);
  const gleam = finish(0.1, {
    transparent: true,
    opacity: 0.62,
    envMapIntensity: 3,
  });
  k.ring(0xe9faff, [0, 0.184, 0], 0.0503, 0.001, gleam);
  k.ring(0xfaf6ea, [0, 0.012, 0], 0.045, 0.00155, gleam);
  for (let i = 0; i < 67; i++) {
    const a = i * 2.4 + Math.sin(728 * i),
      h = 0.033 + 0.118 * ((i * 0.72158) % 1);
    const r = 0.046 + (0.0055 * (h - 0.025)) / 0.157;
    const size = 0.0006 + 0.0007 * (1 + Math.sin(i * 0.81));
    k.sphere(
      0xabb6b5,
      [r * Math.sin(a), h, r * Math.cos(a)],
      [size, size * 1.16, size * 0.62],
      a,
      6,
      gleam,
    );
  }
}
