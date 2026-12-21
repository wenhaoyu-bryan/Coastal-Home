import { asset } from "../site";
import type { Grain } from "./grain";

// Decode and orient large maps before GPU upload. WebGL ignores flipY on
// ImageBitmap, so apply the same orientation when constructing the bitmap.
async function decodeSurface(name: string) {
  const path = asset("finishes/" + name + ".webp");
  if (typeof createImageBitmap === "function") {
    try {
      const res = await fetch(path, { priority: "low" });
      if (!res.ok) return null;
      return await createImageBitmap(await res.blob(), {
        imageOrientation: "flipY",
        premultiplyAlpha: "none",
      });
    } catch {
      // Fall back to the browser's image decoder.
    }
  }
  const image = new Image();
  image.src = path;
  return image.decode().then(
    () => image,
    () => null,
  );
}
const requests = new Map<string, ReturnType<typeof decodeSurface>>();
export function surfaceImage(name: string) {
  let pending = requests.get(name);
  if (!pending) {
    pending = decodeSurface(name);
    requests.set(name, pending);
  }
  return pending;
}
// Decode the daylight sky and wood while the renderer downloads.
export function preloadCabin() {
  for (const name of [
    "white_maple_veneer_Diffuse",
    "ash_veneer_nor_gl",
    "ash_veneer_Diffuse",
    "kloofendal_48d_partly_cloudy",
  ])
    void surfaceImage(name);
}

// Generate the exact leather and walnut texels off the input thread while
// Three downloads. A blocked or late worker never gates the first frame.
let worker: Worker | undefined;
let computed: Grain | undefined;
function stopWorker() {
  worker?.terminate();
  worker = undefined;
}
export function startGrain() {
  try {
    worker = new Worker(new URL("./grain.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (event: MessageEvent<Grain>) => {
      computed = event.data;
      stopWorker();
    };
    worker.onerror = stopWorker;
  } catch {
    // Use the synchronous generators in cabin-items.
  }
}
export function takeGrain() {
  stopWorker();
  const result = computed;
  computed = undefined;
  return result;
}
