import * as T from "three";
import { surfaceImage } from "./cabin-preload";

// Only track materials used by the scene. The default Three.js loader is
// also used by other views, which can open while the cabin is preparing.
const pending = new Set<Promise<void>>();
export function finishTexture(name: string) {
  const tex = new T.Texture();
  const job = surfaceImage(name).then((image) => {
    pending.delete(job);
    if (!image) return;
    tex.image = image;
    tex.needsUpdate = true;
    window.dispatchEvent(new Event("coastmaterial"));
  });
  pending.add(job);
  return tex;
}
export const finishesReady = () => Promise.all(pending);

// A distant finish starts at its average colour. Keep the texture and all
// shader bindings in place as the full resolution image is uploaded.
export function distantTexture(
  name: string,
  color: string,
  queue: (() => void)[],
) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 1;
  const c = tile.getContext("2d")!;
  c.fillStyle = color;
  c.fillRect(0, 0, 1, 1);
  const tex = new T.Texture<HTMLCanvasElement | HTMLImageElement | ImageBitmap>(
    tile,
  );
  tex.needsUpdate = true;
  queue.push(() => {
    void surfaceImage(name).then((image) => {
      if (!image) return;
      tex.dispose();
      tex.image = image;
      tex.needsUpdate = true;
      window.dispatchEvent(new Event("coastfinish"));
    });
  });
  return tex;
}

// Reuse the existing picture rather than fetching it again with a different
// CORS mode. A new texture snapshots each change to the frame or the window.
export async function photoTexture(image: HTMLImageElement) {
  await image.decode();
  const texture = new T.Texture(image);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
