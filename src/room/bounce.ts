import * as T from "three";
import { sunlight, type Mood } from "./surf";
import { fullLight, preloadLight, probeSize } from "./probes";

// Six directional irradiance probes per cell, baked from the actual cabin.
// Sample on the air side of the surface to avoid leaking through partitions.
const ambient = `
  vec3 N = inverseTransformDirection(normal,viewMatrix);
  vec3 uvw = (roomP+N*.035-vec3(-5.,.54,0.)) / vec3(7.84,2.08,2.24);
  uvw.z = clamp(uvw.z,.009,.991)*.5;
  vec3 back = uvw + vec3(0.,0.,.5);
  vec3 dir = step(0.,N);
  vec3 lobes = mix(texture(probes,back).rgb,texture(probes,uvw).rgb,dir);
  if (detailMix > 0.) {
    vec3 sharp = mix(texture(detailProbes,back).rgb,texture(detailProbes,uvw).rgb,dir);
    lobes = mix(lobes,sharp,detailMix);
  }
  float skyFactor=dot(lobes*lobes,N*N)*1.447;
  float inside=smoothstep(.01,.13,roomP.z)*(1.-smoothstep(2.11,2.19,roomP.z))
    *smoothstep(.54,.65,roomP.y)*(1.-smoothstep(2.53,2.61,roomP.y))
    *smoothstep(-4.93,-4.81,roomP.x)*(1.-smoothstep(2.15,2.41,roomP.x));
  vec3 bounceTint=mix(vec3(1.19,.98,.81),vec3(.86,.972,1.12),smoothstep(.04,.51,skyFactor));
  vec3 ambient=material.diffuseColor * (skyFactor*1.86+.127) * bounceTint * roomTint;
  reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,ambient,inside);
`;
export function bouncedLight(van: T.Group, invalidate: () => void) {
  const patched = new WeakSet<T.MeshStandardMaterial>();
  const tint = new T.Color();
  const amber = new T.Color(0xffc59f);
  const rose = new T.Color(0xffdfcc);
  const blueHour = new T.Color(0x829fda);
  const probes = { value: null as T.Data3DTexture | null };
  const detail = { value: null as T.Data3DTexture | null };
  const blend = { value: 0 };
  let upgrading = false,
    progress = 1;
  function volume(data: Uint8Array<ArrayBuffer>) {
    const map = new T.Data3DTexture(data, ...probeSize);
    map.minFilter = map.magFilter = T.LinearFilter;
    map.needsUpdate = true;
    return map;
  }
  function patch() {
    if (!probes.value) return;
    van.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const material = o.material;
      if (
        !(material instanceof T.MeshStandardMaterial) ||
        patched.has(material)
      )
        return;
      patched.add(material);
      const prior = material.onBeforeCompile;
      const key = material.customProgramCacheKey();
      material.customProgramCacheKey = () => key + "-irradiance";
      material.onBeforeCompile = (s, r) => {
        prior.call(material, s, r);
        s.uniforms.probes = probes;
        s.uniforms.detailProbes = detail;
        s.uniforms.detailMix = blend;
        s.uniforms.roomTint = { value: tint };
        s.vertexShader =
          "varying vec3 roomP;\n" +
          s.vertexShader.replace(
            "#include <project_vertex>",
            "#include <project_vertex>\n roomP=(modelMatrix*vec4(transformed,1.)).xyz;",
          );
        s.fragmentShader =
          "varying vec3 roomP;uniform highp sampler3D probes, detailProbes;uniform float detailMix;uniform vec3 roomTint;\n" +
          s.fragmentShader.replace(
            "#include <lights_fragment_end>",
            "#include <lights_fragment_end>\n" + ambient,
          );
      };
      material.needsUpdate = true;
    });
  }
  const ready = preloadLight().then((data) => {
    if (!data) return;
    probes.value = detail.value = volume(data);
    patch();
    invalidate();
  });
  return {
    ready,
    patch,
    get texture() {
      return probes.value;
    },
    // The same program is used throughout. The second sample pair runs
    // only during the short blend, then the first GPU texture is freed.
    async upgrade() {
      if (upgrading || !probes.value) return;
      upgrading = true;
      const data = await fullLight();
      if (!data) return;
      detail.value = volume(data);
      progress = 0;
      invalidate();
    },
    get changing() {
      return progress < 1;
    },
    update(dt: number) {
      if (progress >= 1) return;
      progress = Math.min(1, progress + dt / 0.65);
      blend.value = T.MathUtils.smoothstep(progress, 0, 1);
      if (progress === 1) {
        probes.value?.dispose();
        probes.value = detail.value;
        blend.value = 0;
      }
    },
    tint(mood: Mood, hour: number, night: number) {
      const { dusk, dawn, blue, daylight } = sunlight(hour);
      tint
        .setHex(
          mood === "day" ? 0xffffff : mood === "cloud" ? 0xccd6e4 : 0xffc39f,
        )
        .lerp(amber, dusk)
        .lerp(rose, dawn)
        .lerp(blueHour, blue)
        .multiplyScalar(daylight + 0.21 * blue);
      // The same occluded probes carry diffuse lamplight through the
      // cabin. Keep it out of the beach, sea and glass beyond the frame.
      tint.r += 0.34 * night;
      tint.g += 0.235 * night;
      tint.b += 0.143 * night;
    },
  };
}
