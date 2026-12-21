import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

const vertexShader = `
varying vec2 vUv;
void main(){
  vUv=uv;
  gl_Position=vec4(position.xy,0.,1.);
}
`;
// Reconstruct view-space geometry from the resolved depth buffer. Take the
// smaller of two one-sided differences so silhouettes don't self-shadow.
const depth = `
varying vec2 vUv;
uniform sampler2D zMap;
uniform vec2 pixel;
uniform vec2 frustum;
uniform vec2 depthFit;
float distanceAt(vec2 uv){return depthFit.x/(depthFit.y-texture2D(zMap,uv).r);}
vec3 surface(vec2 uv){
  float d=distanceAt(uv);
  return vec3((uv*2.-1.)*frustum*d,-d);
}
vec3 tangentAt(vec3 p,vec2 uv,vec2 stepUV){
  vec3 r=surface(uv+stepUV)-p,l=p-surface(uv-stepUV);
  return abs(r.z)<abs(l.z)?r:l;
}
float grain(vec2 fc){
  return fract(52.982*fract(dot(fc,vec2(.06711056,.00583715))));
}
`;
const occlusion =
  depth +
  `
void main(){
  // AO runs below full resolution. Reconstruct each point on the same
  // texel centre as its nearest depth sample, even on odd-sized targets.
  // A half-pixel mismatch otherwise casts horizontal bands across flat floors.
  vec2 uv=(floor(vUv*vec2(textureSize(zMap,0)))+.5)*pixel;
  vec3 p=surface(uv);
  // The composite fades AO out at 14 m. Keep an extra metre for the depth filter.
  if(p.z< -15.) {gl_FragColor=vec4(1.,0.,0.,1.);return;}
  vec3 n=normalize(cross(tangentAt(p,uv,vec2(pixel.x,0.)),tangentAt(p,uv,vec2(0.,pixel.y))));
  float r=clamp(-p.z*.184,.115,.74);
  vec2 extent=min(vec2(.26),r/(-2.*p.z*frustum))/pixel;
  float angle=6.283*grain(gl_FragCoord.xy);
  vec2 dir=vec2(cos(angle),sin(angle));
  float sum=0.;
  for(int j=0;j<24;j++){
    float t=(float(j)+1.5)/25.;
    vec2 h=uv+floor(dir*extent*t*t+.5)*pixel;
    h=clamp(h,.5*pixel,1.-.5*pixel);
    vec3 w=surface(h)-p;
    float dist=max(.0001,length(w));
    float power=1.-smoothstep(r*.12,r,dist);
    sum+=power*max(dot(w,n)/dist-.048,0.);
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  }
  gl_FragColor=vec4(exp(-sum*.302),0.,0.,1.);
}
`;
const finish =
  depth +
  `
uniform sampler2D lighting;
uniform sampler2D ao;
uniform vec2 aoStep;
uniform float outside;

void main(){
  float d=distanceAt(vUv);
  float w=1.,a=texture2D(ao,vUv).r;
  if(d<14.){
    for(int j=0;j<8;j++){
      float phi=float(j)*2.39996;
      vec2 uv=vUv+aoStep*vec2(cos(phi),sin(phi))*sqrt(float(j)+.5);
      float k=1./(1.+abs(d-distanceAt(uv))*31./max(.1,d));
      w+=k;
      a+=texture2D(ao,uv).r*k;
    }
  }
  vec3 c=texture2D(lighting,vUv).rgb;
  float occ=mix(mix(.091,1.,a/w),1.,smoothstep(6.,14.,d));
  c*=mix(vec3(occ),vec3(occ*occ),.24*outside);
  float l=dot(c,vec3(.2126,.7152,.0722));
  vec3 glare=vec3(0.);
  if(outside>.02) for(int i=0;i<9;i++){
    float r=float(i)+.5;
    vec2 offset=vec2(cos(2.4*r),sin(2.4*r))*pixel*r*1.94;
    glare+=max(texture2D(lighting,vUv+offset).rgb-vec3(.87),0.);
  }
  c+=outside*min(glare*.011,vec3(.13));
  c=mix(c,vec3(l),mix(.04,.018,outside));
  c*=mix(vec3(1.185,1.19,1.207),vec3(1.035),outside);
  c*=1.-mix(.135,.295,outside)*pow(length((vUv-.5)*1.45),2.);
  // A soft highlight shoulder retains detail in sunlit linen and sand.
  vec3 high=max(vec3(0.),c-.54);
  c=min(c,vec3(.54))+.47*(1.-exp(-high/.49));
  c=pow(max(vec3(.0001),c),vec3(1.09));
  c+=vec3(.0025,.0026,.0032);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(grain(gl_FragCoord.yx)-.5)*mix(.005,.014,outside);
}
`;

export function daylight(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  options: { court?: boolean } = {},
) {
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = new RoomEnvironment();
  const reflections = pmrem.fromScene(environment, 0.033);
  environment.dispose();
  pmrem.dispose();
  scene.environment = reflections.texture;
  scene.environmentIntensity = 0.215;
  if (!renderer.extensions.has("EXT_color_buffer_float"))
    return {
      prime() {},
      prepare: (maps: Promise<unknown>) =>
        Promise.all([maps, renderer.compileAsync(scene, camera)]),
      render() {
        renderer.render(scene, camera);
      },
    };
  const frame = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    samples: Math.min(renderer.capabilities.maxSamples, 4),
    depthTexture: new T.DepthTexture(1, 1),
  });
  const buffer = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const size = new T.Vector2();
  const uniforms = {
    pixel: { value: new T.Vector2() },
    frustum: { value: new T.Vector2() },
    depthFit: {
      value: new T.Vector2(
        (camera.near * camera.far) / (camera.far - camera.near),
        camera.far / (camera.far - camera.near),
      ),
    },
    aoStep: { value: new T.Vector2() },
    outside: { value: 0 },
    zMap: { value: frame.depthTexture },
    ao: { value: buffer.texture },
    lighting: { value: frame.texture },
  };
  function pass(fragmentShader: string) {
    return new FullScreenQuad(
      new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
      }),
    );
  }
  const aoRatio = options.court ? 0.5 : 0.69;
  const contact = pass(occlusion),
    photo = pass(finish);
  function matchSize() {
    renderer.getDrawingBufferSize(size);
    if (frame.width !== size.x || frame.height !== size.y) {
      frame.setSize(size.x, size.y);
      buffer.setSize(
        Math.floor(size.x * aoRatio),
        Math.floor(size.y * aoRatio),
      );
      uniforms.pixel.value.set(1 / size.x, 1 / size.y);
      uniforms.aoStep.value.set(1 / buffer.width, 1 / buffer.height);
    }
  }
  if (!options.court) {
    // Match FullScreenQuad's position + UV layout. A mesh without
    // positions or one with normals would compile a different variant.
    const screen = new T.PlaneGeometry().deleteAttribute("normal");
    renderer.setRenderTarget(buffer);
    renderer.compile(new T.Mesh(screen, contact.material), camera);
    renderer.setRenderTarget(null);
    renderer.compile(new T.Mesh(screen, photo.material), camera);
  }
  return {
    prime() {
      // The shell, terrain and lights are fixed. Submit them before
      // painting the table so the driver can compile during CPU work.
      matchSize();
      renderer.setRenderTarget(frame);
      renderer.compile(scene, camera);
      renderer.setRenderTarget(null);
    },
    async prepare(decoded: Promise<unknown>) {
      matchSize();
      renderer.setRenderTarget(frame);
      const compiling = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      await decoded;
      // Upload large maps in short batches during parallel shader compilation.
      // With one synchronous upload on the first draw the page would freeze.
      const maps = new Set<T.Texture>();
      const collect = (texture?: T.Texture<{ width: number }>) => {
        if (texture?.image && texture.image.width >= 512) maps.add(texture);
      };
      scene.traverseVisible((object) => {
        if (!(object instanceof T.Mesh)) return;
        const { map, normalMap, bumpMap } = object.material;
        if (!object.geometry.boundingSphere)
          object.geometry.computeBoundingSphere();
        if (object.material instanceof T.ShaderMaterial) {
          for (const { value } of Object.values(object.material.uniforms)) {
            if (value instanceof T.Texture) collect(value);
          }
        }
        collect(map);
        collect(normalMap);
        collect(bumpMap);
      });
      let start = performance.now();
      for (const map of maps) {
        renderer.initTexture(map);
        if (performance.now() - start > 7) {
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
          start = performance.now();
        }
      }
      await compiling;
      // Query shader bindings before submitting the MSAA scene. Waiting
      // until the first post pass would block on all previous draws.
      for (const p of renderer.info.programs ?? []) p.getUniforms();
    },
    render(outside: number) {
      matchSize();
      uniforms.outside.value = outside;
      uniforms.frustum.value.set(
        1 / camera.projectionMatrix.elements[0],
        1 / camera.projectionMatrix.elements[5],
      );
      renderer.setRenderTarget(frame);
      renderer.render(scene, camera);
      renderer.setRenderTarget(buffer);
      contact.render(renderer);
      renderer.setRenderTarget(null);
      photo.render(renderer);
    },
  };
}
