import { dunes } from "./dunes";
import * as T from "three";
import { height, waterAndSky, terrainNoise, sunlight, type Mood } from "./surf";

const tau = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const C = (rgb: number) => new T.Color(rgb);
const clamp = (x: number) => Math.max(0, Math.min(1, x));
// Reuse a patch-sized scratch buffer instead of putting every vertex into
// large, growing JS arrays. Cook one mesh per headland or tree so the driver
// can skip unseen parts of the coast, especially behind the cabin.
function buildGeometry(scene: T.Scene, wind: boolean) {
  const capacity = 15_000 * 3;
  const pos = new Float32Array(capacity * 3);
  const colors = new Uint8Array(capacity * 3);
  const normals = new Int8Array(capacity * 3);
  const weights = new Float32Array(capacity);
  const normal = V(),
    edge = V();
  let count = 0;
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    side: T.DoubleSide,
  });
  const clock = { value: 0 };
  if (wind)
    mat.onBeforeCompile = (s) => {
      s.uniforms.gustTime = clock;
      s.vertexShader =
        "uniform float gustTime;attribute float flex;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        float a=gustTime*1.73+position.x*.89+position.z*.52;
        transformed.x+=flex*(.53*sin(a)+.26*sin(a*1.76+position.y*4.1));
        transformed.z+=flex*.46*cos(a*1.54);
      `,
        );
    };
  if (!wind) terrainNoise(mat);
  function flush(castShadow = true) {
    if (!count) return;
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.BufferAttribute(pos.slice(0, count * 3), 3),
    );
    geo.setAttribute(
      "color",
      new T.BufferAttribute(colors.slice(0, count * 3), 3, true),
    );
    geo.setAttribute(
      "normal",
      new T.BufferAttribute(normals.slice(0, count * 3), 3, true),
    );
    geo.setAttribute("flex", new T.BufferAttribute(weights.slice(0, count), 1));
    const mesh = new T.Mesh(geo, mat);
    mesh.receiveShadow = castShadow;
    mesh.castShadow = castShadow;
    scene.add(mesh);
    count = 0;
  }
  function vertex(p: T.Vector3, color: T.Color, weight: number) {
    const i = count * 3;
    pos[i] = p.x;
    pos[i + 1] = p.y;
    pos[i + 2] = p.z;
    normals[i] = Math.round(normal.x);
    normals[i + 1] = Math.round(normal.y);
    normals[i + 2] = Math.round(normal.z);
    colors[i] = Math.round(clamp(color.r) * 255);
    colors[i + 1] = Math.round(clamp(color.g) * 255);
    colors[i + 2] = Math.round(clamp(color.b) * 255);
    weights[count++] = weight;
  }
  function tri(
    a: T.Vector3,
    b: T.Vector3,
    c: T.Vector3,
    color: T.Color,
    wa = 0,
    wb = 0,
    wc = 0,
  ) {
    if (count === capacity) flush();
    normal.subVectors(b, a).cross(edge.subVectors(c, a)).setLength(127);
    vertex(a, color, wa);
    vertex(b, color, wb);
    vertex(c, color, wc);
  }
  return { tri, flush, clock };
}

export function addShore(
  scene: T.Scene,
  mood: Mood,
  { deferDunes = false, covered = false } = {},
) {
  let seed = 481423;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const sun = V();
  const later: (() => void)[] = [];
  const surf = waterAndSky(scene, mood, sun, later, covered);
  function detail() {
    if (later.length) for (const load of later.splice(0)) load();
  }
  if (!deferDunes) detail();
  const key = new T.DirectionalLight();
  key.target.position.set(0, 0, -4);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, {
    left: -20,
    right: 20,
    top: 14,
    bottom: -14,
    near: 3,
    far: 85,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.017;
  key.shadow.bias = -0.00021;
  const fill = new T.HemisphereLight();
  const edge = new T.DirectionalLight();
  edge.position.set(-13, 6, 7);
  scene.add(key, key.target, fill, edge);
  const fog = new T.FogExp2(0xb4d7f2);
  scene.fog = fog;

  // The same world stays alive between album selections and changes
  // of hour. Update the existing lights and shader uniforms in place.
  const palette = {
    day: [C(0xffefd5), C(0xe4f4ff), C(0xd8a981), C(0xe7f2ff), C(0xb4d7f2)],
    cloud: [C(0xe4e8ff), C(0xe1ecff), C(0xd8a981), C(0xe7f2ff), C(0xc8cada)],
    dusk: [C(0xffae60), C(0xffded1), C(0xc17e5d), C(0xffcb91), C(0xeaa991)],
    dawn: [C(0xffc48d), C(0xffede8), C(0xc6897a), C(0xffdedf), C(0xf0c6bc)],
    blue: [C(0x99bbf9), C(0xacc3ff), C(0x827691), C(0xbdcdff), C(0x6e799f)],
  };
  const lamps = [
    key.color,
    fill.color,
    fill.groundColor,
    edge.color,
    fog.color,
  ];
  const stage = new T.Vector2();
  const from = new T.Vector2(),
    to = new T.Vector2();
  let lastTime = 0,
    startTime = 0;
  let arc = sunlight(14);
  function relight() {
    const { x, rise, dawn, noon, blue } = arc;
    // A grey or sunset photo can supply the window light independently
    // of the clock. The open window follows the full arc of the sun.
    const dusk = stage.x + (1 - stage.x) * arc.dusk;
    const cloud = stage.y * (1 - arc.dusk);
    const day = 1 - dusk - cloud;
    const height =
      T.MathUtils.lerp(rise, Math.min(0.092, rise), stage.x) *
      (1 - 0.24 * cloud);
    sun.set(x, height, -1).normalize();
    // Avoid grazing-angle shadow streaks at sunset. The direct light
    // fades out as the solar disc drops beneath the waterline.
    key.position
      .set(x, Math.max(0.106, height), -1)
      .setLength(41)
      .add(key.target.position);
    for (let i = 0; i < lamps.length; i++) {
      const dayColor = palette.day[i],
        duskColor = palette.dusk[i],
        cloudColor = palette.cloud[i];
      lamps[i]
        .setRGB(
          day * dayColor.r + dusk * duskColor.r + cloud * cloudColor.r,
          day * dayColor.g + dusk * duskColor.g + cloud * cloudColor.g,
          day * dayColor.b + dusk * duskColor.b + cloud * cloudColor.b,
        )
        .lerp(palette.dawn[i], dawn)
        .lerp(palette.blue[i], blue);
    }
    key.intensity =
      (4.85 * day + 2.75 * dusk + 1.02 * cloud) *
      T.MathUtils.smoothstep(height, -0.016, 0.086);
    // After sunset the sun has no contribution, including its shadow.
    // Keep its map allocated to avoid changing shader variants at dusk.
    key.shadow.autoUpdate = key.intensity > 0;
    if (!key.shadow.map) key.shadow.needsUpdate = true;
    fill.intensity =
      (1.025 - 0.18 * dusk + 0.24 * cloud + 0.085 * noon) * (1 - 0.42 * blue);
    edge.intensity = 0.205 - 0.08 * dusk + 0.17 * blue;
    fog.density =
      0.0091 * day +
      0.011 * dusk +
      0.014 * cloud +
      0.005 * dawn -
      0.0016 * noon;
    surf.light(dusk, cloud, arc);
  }
  function setHour(hour: number) {
    arc = sunlight(T.MathUtils.clamp(hour, 6, 20));
    relight();
  }
  function setMood(next: Mood, instant = false) {
    from.copy(stage);
    to.set(+(next === "dusk"), +(next === "cloud"));
    startTime = lastTime;
    if (instant) {
      stage.copy(to);
      relight();
    }
  }
  setMood(mood, true);

  const rock = buildGeometry(scene, false),
    foliage = buildGeometry(scene, true);
  const limestone = C(0xbaa07c),
    pine = C(0x365337),
    needles = C(0x8c904d),
    chalk = C(0xe7d8bd),
    ridge = C(0x597582),
    wash = new T.Color();
  // Eroded headlands. A shallow skirt of bare limestone meets darker
  // pine-covered slopes and cool receding ridges behind them.
  function cape(
    cx: number,
    cz: number,
    rx: number,
    rz: number,
    h: number,
    seed: number,
    far = false,
  ) {
    const rows = far ? 30 : 41,
      n = far ? 121 : 177;
    // Bake each radial profile once, and keep only two working rings.
    const ring = Array.from({ length: n + 1 }, (_, i) => {
      const a = (tau * (i % n)) / n;
      return {
        radius:
          1 +
          0.083 * Math.sin(5 * a + seed) +
          0.033 * Math.cos(13 * a + seed) +
          0.016 * Math.sin(23 * a),
        cos: Math.cos(a),
        sin: Math.sin(a),
        ripple: 0.275 * Math.sin(i * 1.5),
      };
    });
    let prev = ring.map(() => V()),
      row = ring.map(() => V());
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= n; i++) {
        const column = ring[i];
        const rad = (1 - j / rows) * column.radius;
        const x = column.cos * rad,
          z = column.sin * rad;
        const rough =
          0.144 * Math.sin(9 * x + seed + z * 4) +
          0.071 * Math.sin(17 * x - 12 * z) +
          0.025 * Math.sin(43 * x + 21 * z);
        let y =
          h *
          (0.86 + rough + 0.029 * rand()) *
          Math.pow(Math.max(0, 1 - rad * rad * 0.93), 0.82);
        if (j === 0) y = -3;
        else {
          y *= 0.15 + 0.85 * clamp((j - 0.21) / 4.3);
          y += column.ripple * rad;
        }
        row[i].set(cx + rx * x, y, cz + rz * z);
        if (i && j) {
          const a = prev[i - 1],
            b = prev[i],
            c = row[i - 1],
            d = row[i];
          if (far) wash.copy(ridge);
          else if (y > h * (0.134 + 0.139 * rand()))
            wash.copy(pine).lerp(needles, 0.28 * rand());
          else wash.copy(limestone).lerp(chalk, rand() * 0.37);
          wash.multiplyScalar(0.734 + 0.452 * rand());
          const edge = far ? 0 : 0.142 * h;
          rock.tri(a, c, b, wash, edge, edge, edge);
          rock.tri(c, d, b, wash, edge, edge, edge);
        }
      }
      [prev, row] = [row, prev];
    }
    rock.flush(false);
  }
  cape(-118, -129, 95, 41, 32, 6, true);
  cape(-84, -79, 65, 34, 15, 1);
  cape(-71, -58, 35, 22, 8, 9);
  cape(132, -113, 70, 31, 27, 2, true);
  cape(98, -57, 50, 36, 12, 6);
  cape(-56, 21, 39, 48, 14, 3);
  cape(68, 30, 37, 63, 12, 5);
  cape(0, 58, 73, 36, 18, 6);

  const ico = new T.IcosahedronGeometry(1, 1);
  const fragments = ico.attributes.position;
  const facet = [V(), V(), V()];
  function stone(x: number, z: number, size: number) {
    if (x > 4 && x < 24.6 && z > -13.9 && z < 5.9) return;
    const base = V(x, height(z) - 0.08 * size, z);
    const shade = limestone
      .clone()
      .lerp(C(0x5f594d), rand() * 0.83)
      .multiplyScalar(0.82 + rand() * 0.46);
    const h = size * (0.32 + rand() * 0.67);
    for (let i = 0; i < fragments.count; i++) {
      const p = facet[i % 3].fromBufferAttribute(fragments, i);
      p.multiplyScalar(
        1 + 0.09 * Math.sin(x * 3 + p.x * 8 + p.y * 4 + p.z * 6),
      );
      p.y *= h;
      p.x *= size;
      p.z *= size * 0.76;
      p.add(base);
      if (i % 3 === 2) rock.tri(facet[0], facet[1], facet[2], shade);
    }
  }
  const reveal = dunes(scene, rand);
  if (!deferDunes) reveal();
  for (let i = 0; i < 45; i++) {
    const x = rand() * 27 - 13,
      z = rand() * 17 - 16;
    const size = 0.018 + 0.084 * rand();
    for (let j = 0; j < 4; j++)
      stone(
        x + rand() * 0.61,
        z + rand() * 0.36,
        size * (0.38 + rand() * 0.74),
      );
  }
  ico.dispose();
  rock.flush();

  // Fine dune grass is the only geometry animated by the breeze.
  for (let i = 0; i < 159; i++) {
    const flank = i % 2 === 0;
    const x = flank
      ? (i % 4 === 0 ? 1 : -1) * (8.7 + rand() * 5)
      : rand() * 26 - 13;
    const z = flank ? -11.45 + rand() * 15.4 : 4.2 + rand() * 5.4;
    if (x > 4 && x < 24.6 && z > -13.9 && z < 5.9) continue;
    const h = 0.19 + rand() * 0.53;
    for (let j = 0; j < 41; j++) {
      const a = tau * rand(),
        r = rand() * 0.45;
      const p = V(x + Math.sin(a) * r, height(z) - 0.014, z + Math.cos(a) * r);
      const tip = p
        .clone()
        .add(
          V(
            h * Math.sin(a) * 0.52,
            h * (0.4 + 0.61 * rand()),
            h * Math.cos(a) * 0.54,
          ),
        );
      const shade = C(0x59662a).lerp(C(0xd6bc68), 0.88 * rand());
      const edge = V(0.007 * Math.cos(a), 0, -0.007 * Math.sin(a));
      foliage.tri(
        p.clone().sub(edge),
        p.clone().add(edge),
        tip,
        shade,
        0,
        0,
        0.102,
      );
    }
  }
  rock.flush();
  foliage.flush();
  const wind = foliage.clock;

  const sails: T.Group[] = [];
  for (const [x, z, scale] of [
    [28, -122, 0.56],
    [-16, -92, 0.73],
  ]) {
    const b = new T.Group();
    const hull = new T.Mesh(
      new T.CylinderGeometry(1, 0.75, 0.656, 24),
      new T.MeshStandardMaterial({ color: 0x695044 }),
    );
    hull.scale.set(2.7, 1, 0.875);
    b.add(hull);
    const mast = new T.Mesh(
      new T.CylinderGeometry(0.043, 0.055, 7.67, 7),
      new T.MeshStandardMaterial({ color: 0x67584c }),
    );
    mast.position.y = 3.83;
    b.add(mast);
    const pennant = new T.BufferGeometry();
    pennant.setAttribute(
      "position",
      new T.Float32BufferAttribute([0, 7.63, 0, 0, 7.18, 0, 1.25, 7.287, 0], 3),
    );
    b.add(
      new T.Mesh(
        pennant,
        new T.MeshBasicMaterial({ color: 0xbe3d2e, side: T.DoubleSide }),
      ),
    );
    const sail = new T.BufferGeometry();
    sail.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [
          -0.08, 0.44, 0, -0.08, 7.25, 0, -2.6, 0.56, 0, 0.13, 0.515, 0, 0.13,
          6.45, 0, 2.04, 0.47, 0,
        ],
        3,
      ),
    );
    sail.computeVertexNormals();
    b.add(
      new T.Mesh(
        sail,
        new T.MeshStandardMaterial({ color: 0xfff5d5, side: T.DoubleSide }),
      ),
    );
    b.position.set(x, -0.302, z);
    b.scale.setScalar(scale);
    sails.push(b);
    scene.add(b);
  }
  // Gliding birds follow a broad loop out over the water. Each wing
  // folds at its root and glides between brief flurries of wing beats.
  const plumage = new T.MeshStandardMaterial({
    color: 0xdedacf,
    side: T.DoubleSide,
  });
  const flock = Array.from({ length: 4 }, (_, i) => {
    const g = new T.Group();
    const body = new T.Mesh(new T.SphereGeometry(1, 8, 6), plumage);
    body.scale.set(0.075, 0.062, 0.249);
    g.add(body);
    const wings = [1, -1].map((s) => {
      const shape = new T.BufferGeometry();
      const coordinates = [
        0, 0, -0.067, 0, 0, 0.128, 0.31, 0.106, -0.088, 0.31, 0.106, -0.088, 0,
        0, 0.128, 0.335, 0.098, 0.045, 0.31, 0.106, -0.088, 0.335, 0.098, 0.045,
        0.742, 0.019, 0.167,
      ];
      shape.setAttribute(
        "position",
        new T.Float32BufferAttribute(coordinates, 3),
      );
      shape.computeVertexNormals();
      const item = new T.Mesh(shape, plumage);
      item.scale.x = s;
      g.add(item);
      return item;
    });
    scene.add(g);
    return (t: number) => {
      const a = t * 0.159 - 0.28 - i * 0.091;
      const radius = 18 - i * 1.44;
      g.position.set(
        radius * Math.sin(a),
        5.52 + 0.6 * i + 0.38 * Math.sin(t * 0.56 + i * 2.8),
        -28 + 9.4 * Math.cos(a),
      );
      g.rotation.y = Math.atan2(-radius * Math.cos(a), 9.4 * Math.sin(a));
      g.rotation.z = 0.19 * Math.sin(t * 0.7 + i);
      const flap =
        Math.max(0, Math.sin(t * 1.46 + i)) * 0.55 * Math.cos(t * 11 + 0.7 * i);
      wings[0].rotation.z = 0.08 + flap;
      wings[1].rotation.z = -0.08 - flap;
    };
  });
  return {
    key,
    reveal,
    detail,
    setMood,
    setHour,
    get daylight() {
      return arc.daylight;
    },
    get changing() {
      return !stage.equals(to);
    },
    update(time: number) {
      lastTime = time;
      if (!stage.equals(to)) {
        const u = clamp((time - startTime) / 0.84);
        if (u === 1) stage.copy(to);
        else stage.lerpVectors(from, to, u * u * (3 - 2 * u));
        relight();
      }
      for (const bird of flock) bird(time);
      surf.tick(time);
      wind.value = time;
      sails.forEach((g, i) => {
        g.position.y = -0.302 + Math.sin(time * 1.53 + i) * 0.086;
        g.rotation.z = Math.sin(time * 1.05 + i) * 0.044;
      });
    },
  };
}
