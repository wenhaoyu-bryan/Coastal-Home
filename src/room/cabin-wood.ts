import * as T from "three";
import { distantTexture, finishTexture } from "./finishes";

const textures = new Map<string, T.Texture>();
const deferred: (() => void)[] = [];
export function surfaceMap(key: string, color = false) {
  const entry = textures.get(key);
  if (entry) return entry;
  // Keep the upholstery shader and base weave identical while the
  // fine normal map transfers after the first frame.
  const map =
    key === "rough_linen_nor_gl"
      ? distantTexture(key, "#8080f9", deferred)
      : finishTexture(key);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 6;
  if (color) map.colorSpace = T.SRGBColorSpace;
  textures.set(key, map);
  return map;
}

export function cabinFinishes() {
  let n = 253987;
  const rand = () =>
    (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
  function surface(
    w: number,
    h: number,
    draw: (g: CanvasRenderingContext2D) => void,
  ) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d")!);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  const grain = surfaceMap("white_maple_veneer_Diffuse", true);
  const ash = surfaceMap("ash_veneer_Diffuse", true);
  const fibre = surfaceMap("ash_veneer_nor_gl"),
    thread = surfaceMap("rough_linen_nor_gl");
  // Plain flax curtains and blue-green linen with a fine sashiko running stitch.
  function fabric(stitched: boolean) {
    return surface(192, 192, (g) => {
      g.fillStyle = "#fffcf8";
      g.fillRect(0, 0, 192, 192);
      for (let i = 0; i < 192; i += 2) {
        g.globalAlpha = 0.06 + 0.18 * rand();
        g.fillStyle = "#675845";
        g.fillRect(0, i, 192, 1);
        g.fillRect(i, 0, 1, 192);
      }
      if (stitched) {
        g.globalAlpha = 0.12;
        g.setLineDash([4, 4]);
        g.strokeStyle = "#908566";
        g.lineWidth = 1.25;
        for (let j = -3; j < 4; j++) {
          g.beginPath();
          g.moveTo(j * 64, 0);
          g.lineTo(j * 64 + 192, 192);
          g.moveTo(j * 64, 192);
          g.lineTo(j * 64 + 192, 0);
          g.stroke();
        }
      }
    });
  }
  const rush = surface(1024, 192, (g) => {
    g.fillStyle = "#ead7aa";
    g.fillRect(0, 0, 1024, 192);
    for (let x = 0; x < 1024; x += 2) {
      g.fillStyle = rand() < 0.42 ? "#e2c996" : "#f9e6b4";
      g.fillRect(x, 0, 1, 192);
      for (let y = 8; y < 192; y += 16) {
        g.fillStyle = "#594d2629";
        g.fillRect(x, y + (x % 4), 2, 2);
      }
    }
    for (const y of [0, 179]) {
      g.fillStyle = "#49605a";
      g.fillRect(0, y, 1024, 13);
      g.fillStyle = "#a6b5a3";
      g.fillRect(0, y + 3, 1024, 1);
      g.fillRect(0, y + 10, 1024, 1);
    }
  });
  const paper = surface(128, 384, (g) => {
    const edge = g.createLinearGradient(0, 0, 0, 384);
    edge.addColorStop(0, "#ebb575");
    edge.addColorStop(0.35, "#fff8db");
    edge.addColorStop(0.6, "#fff9dc");
    edge.addColorStop(1, "#edbf88");
    g.fillStyle = edge;
    g.fillRect(0, 0, 128, 384);
    for (let y = 4; y < 384; y += 14) {
      g.fillStyle = "#9c62284d";
      g.fillRect(0, y, 128, 1.75);
      g.fillStyle = "#fffcdb93";
      g.fillRect(0, y + 2, 128, 1);
    }
    for (let i = 0; i < 4200; i++) {
      g.fillStyle = rand() > 0.5 ? "#faeccc37" : "#86522e17";
      g.fillRect(rand() * 128, rand() * 384, 1 + rand() * 2, 1);
    }
  });
  // One small atlas for the physical book bindings and pantry labels.
  const spine = surface(1024, 768, (g) => {
    const titles = [
      "SEASIDE",
      "野の花",
      "海と光",
      "SALT",
      "余白",
      "COFFEE",
      "一汁一菜",
      "米と麦",
      "KITCHEN",
      "茶の湯",
    ];
    const inks = [
      "#402e24",
      "#eeebe3",
      "#353832",
      "#e4e3dc",
      "#262321",
      "#321f17",
      "#49403a",
      "#f7f3e4",
      "#292721",
      "#c4c0ab",
    ];
    const paper = [
      "#ba9679",
      "#3a5149",
      "#daccb8",
      "#414441",
      "#a19c8c",
      "#e5decf",
      "#afb5a3",
      "#7d5444",
      "#cec7ac",
      "#3f4a43",
    ];
    for (let i = 0; i < 10; i++) {
      g.save();
      g.translate(i * 100, 0);
      g.fillStyle = paper[i];
      g.fillRect(0, 0, 100, 768);
      const band = g.createLinearGradient(0, 0, 100, 0);
      band.addColorStop(0, "#170e095c");
      band.addColorStop(0.17, "#ffffff18");
      band.addColorStop(0.8, "#554c4213");
      band.addColorStop(1, "#18120c5c");
      g.fillStyle = band;
      g.fillRect(0, 0, 100, 768);
      g.fillStyle = inks[i];
      g.fillRect(15, 40, 70, 3);
      g.fillRect(15, 719, 70, 2);
      g.font = "bold 25px Georgia";
      g.textAlign = "center";
      g.fillText("0" + (i + 1), 50, 679);
      if (/[A-Z]/.test(titles[i])) {
        g.translate(35, 90);
        g.rotate(Math.PI / 2);
        g.font = "bold 45px Georgia";
        g.textAlign = "left";
        g.fillText(titles[i], 0, 0);
      } else {
        g.font = "500 46px serif";
        Array.from(titles[i]).forEach((letter, j) =>
          g.fillText(letter, 50, 125 + j * 64),
        );
      }
      g.restore();
    }
  });
  const detail = surface(256, 256, (g) => {
    g.fillStyle = "#99887c";
    g.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 54000; j++) {
      g.globalAlpha = 0.17 + 0.58 * rand();
      g.fillStyle = rand() > 0.5 ? "#f8f4eb" : "#1c180f";
      g.fillRect(rand() * 256, rand() * 256, 1 + rand(), 1);
    }
  });
  return {
    revealLinen() {
      for (const load of deferred.splice(0)) load();
    },
    grain,
    linen: fabric(true),
    flax: fabric(false),
    rush,
    paper,
    spine,
    detail,
    ash,
    fibre,
    thread,
  };
}
