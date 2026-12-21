// Same deterministic texels in the worker and in the synchronous fallback.
const pi = Math.PI,
  tau = 2 * pi;
export function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function smoothstep(x: number, min: number, max: number) {
  const t = Math.max(0, Math.min(1, (x - min) / (max - min)));
  return t * t * (3 - 2 * t);
}
export function walnutGrain() {
  const random = seeded(448);
  const p = new ImageData(512, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 512; x++) {
      const z =
        y +
        Math.sin(x * 0.024 + y * 0.046) * 1.8 +
        Math.sin(x * 0.008 + y * 0.02) * 4.5;
      const f =
        Math.sin(z * 0.27) * 8 +
        Math.sin(z * 1.9) * 5 +
        Math.cos(z * 0.099) * 13 -
        Math.pow(Math.max(0, Math.cos(z * 0.59)), 9) * 14 +
        (random() - 0.5) * 19;
      const i = (y * 512 + x) * 4;
      p.data[i] = 123 + f;
      p.data[i + 1] = 68 + 0.79 * f;
      p.data[i + 2] = 37 + 0.45 * f;
      p.data[i + 3] = 255;
    }

  return p;
}
export function ballGrain() {
  const random = seeded(1203),
    width = 1024,
    height = 512;
  const surface = new ImageData(width, height);
  const depth = new ImageData(width, height);
  const rows = 110;
  const waves = Float32Array.from(
    { length: width },
    (_, x) => 0.64 - 0.31 * Math.cos((2 * x * tau) / width),
  );
  const columns = Float32Array.from({ length: width }, (_, x) =>
    Math.cos((x * tau) / width),
  );
  for (let y = 0; y < height; y++) {
    const lat = (0.5 - y / height) * pi;
    const strip = (y / height) * rows;
    const row = Math.floor(strip);
    const stitches = Math.max(
      4,
      Math.round(rows * 2 * Math.sin(((row + 0.5) / rows) * pi)),
    );
    const shift = (row % 2) * 0.5;
    const dv = strip - row - 0.5;
    const equator = Math.abs(lat),
      circumference = Math.cos(lat),
      patina = 4 * Math.sin(lat * 23);
    for (let x = 0; x < width; x++) {
      const u = x / width,
        a = u * tau;
      const du = ((u * stitches + shift) % 1) - 0.5;
      const bead = Math.sqrt(Math.max(0, 1 - 4.5 * (du * du + dv * dv)));
      const wave = waves[x];
      const seam = Math.min(
        equator,
        Math.abs(equator - wave),
        Math.abs(circumference * columns[x]),
      );
      const groove = smoothstep(seam, 0.008, 0.021);
      const speckle = (random() - 0.5) * 26;
      const scuff =
        6 * Math.sin(a * 7 + lat * 3) + 4 * Math.cos(a * 19 - lat * 8) + patina;
      const pigment = groove * (0.78 + 0.29 * bead) + 0.07;
      const offset = 4 * (x + y * width);
      surface.data[offset] = 27 + (148 + scuff + speckle) * pigment;
      surface.data[offset + 1] = 17 + (55 + scuff + speckle * 0.62) * pigment;
      surface.data[offset + 2] = 11 + (24 + scuff + speckle * 0.45) * pigment;
      surface.data[offset + 3] = 255;
      depth.data[offset] =
        depth.data[offset + 1] =
        depth.data[offset + 2] =
          24 + groove * (80 + bead * 136);
      depth.data[offset + 3] = 255;
    }
  }

  return { surface, depth };
}
export type Grain = { wood: ImageData; ball: ReturnType<typeof ballGrain> };
