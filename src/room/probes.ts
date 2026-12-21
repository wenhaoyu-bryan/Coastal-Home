import { asset } from "../site";
const width = 196,
  height = 52,
  depth = 112;
export const probeSize = [width, height, depth] as const;
const byteCount = width * height * depth * 4;
const compressed = typeof DecompressionStream !== "undefined";

async function loadProbes(entry: boolean, signal: AbortSignal) {
  const file = entry ? "cabin-entry.probes" : "cabin.probes";
  const res = await fetch(asset("finishes/" + file), {
    signal,
    priority: entry ? "high" : "low",
  });
  if (!res.ok || !res.body) throw new Error("Missing probe volume");
  // Application-level gzip works on static hosts without Content-Encoding.
  const stream = res.body.pipeThrough(new DecompressionStream("gzip"));
  const deltas = new Uint8Array(await new Response(stream).arrayBuffer());
  if (deltas.length !== byteCount) throw new Error("Invalid probe volume");
  const rgba = new Uint8Array(byteCount);
  let offset = 0;
  for (let channel = 0; channel < 4; channel++) {
    // During the walk, allow input and camera updates between color planes.
    if (!entry && channel)
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    let value = 0;
    for (let i = channel; i < byteCount; i += 4) {
      value += deltas[offset++];
      rgba[i] = value;
    }
  }
  return rgba;
}

async function fetchLight(entry: boolean) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), entry ? 8000 : 20000);
  try {
    if (compressed) return await loadProbes(entry, controller.signal);
    // Older browsers can still use the full bake without a decompressor.
    const raw = await fetch(asset("finishes/cabin.rgba"), {
      signal: controller.signal,
    });
    if (!raw.ok) return null;
    const rgba = new Uint8Array(await raw.arrayBuffer());
    return rgba.length === byteCount ? rgba : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// Begin alongside the 3D module. Transfer ownership to the renderer once
// ready so the first volume can be released after the transition.
let pending: ReturnType<typeof fetchLight> | undefined;
let usingFull = !compressed;
export function preloadLight() {
  return (pending ??= fetchLight(true).then((data) => {
    if (data || !compressed) return data;
    usingFull = true;
    return fetchLight(false);
  }));
}

export function fullLight() {
  pending = undefined;
  return usingFull ? null : fetchLight(false);
}
