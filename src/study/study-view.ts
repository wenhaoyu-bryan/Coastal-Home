import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { studyShot } from "./study-shot";

export type Walk = Awaited<ReturnType<typeof import("../room/walk").mountWalk>>;
type Room = NonNullable<ReturnType<Walk["study"]>>;

// Render the real geometry twice. The surface pass writes view normals and
// depth; the wire pass marks visible triangle edges in the alpha channel.
function model(room: Room, wire: boolean) {
  const { renderer, camera, van } = room;
  const scene = new T.Scene();
  const clay = new T.MeshStandardMaterial({
    color: 0xede7d9,
    roughness: 0.84,
    side: T.DoubleSide,
  });
  const normal = new T.MeshNormalMaterial({
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    side: T.DoubleSide,
  });
  const line = new T.MeshBasicMaterial({
    wireframe: true,
    transparent: true,
    opacity: 0,
    blending: T.NoBlending,
    depthWrite: false,
  });
  scene.background = new T.Color(wire ? 0x182e3c : 0xd6d6cb);
  if (!wire) {
    const key = new T.DirectionalLight(0xfff6ec, 2.18);
    key.position.set(-3, 4, -2);
    scene.add(key, new T.HemisphereLight(0xfffcf6, 0x948b7e, 1.67));
  }
  van.updateWorldMatrix(true, true);
  van.traverseVisible((o) => {
    if (
      !(o instanceof T.Mesh) ||
      o.material.visible === false ||
      o.material.transparent
    )
      return;
    const mesh = new T.Mesh(o.geometry, wire ? normal : clay);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(o.matrixWorld);
    if (wire) mesh.add(new T.Mesh(o.geometry, line));
    scene.add(mesh);
  });
  if (wire) {
    const { width: w, height: h } = renderer.domElement;
    const rt = new T.WebGLRenderTarget(w, h, {
      depthTexture: new T.DepthTexture(w, h),
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    });
    // Keep the drawing readable on dense upholstery meshes. Depth discontinuities
    // and changes in surface direction get more ink than internal triangulation.
    const ink = new T.ShaderMaterial({
      uniforms: {
        image: { value: rt.texture },
        z: { value: rt.depthTexture },
        px: { value: new T.Vector2(1 / w, 1 / h) },
      },
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D image,z;
      uniform vec2 px;
      float edge(vec2 p,vec4 n,float d){
        vec4 b=texture2D(image,p);
        return max(smoothstep(.00012,.0012,abs(texture2D(z,p).x-d)),
          smoothstep(.07,.32,length(n.rgb-b.rgb))*n.a*b.a);
      }
      void main(){
        vec4 n=texture2D(image,vUv);
        float d=texture2D(z,vUv).x;
        float stroke=max(edge(vUv+vec2(px.x,0.),n,d),edge(vUv+vec2(0.,px.y),n,d));
        vec2 g=abs(fract(gl_FragCoord.xy/42.)-.5);
        float grid=step(min(g.x,g.y),.012);
        vec3 blue=vec3(.057,.156,.196)+.026*grid;
        if(d<.99999) blue+=.061*(n.g*.7+n.b*.3)*n.a;
        gl_FragColor=vec4(mix(blue,vec3(.78,.94,.94),max(stroke*.91,(1.-n.a)*.36)),1.);
      }`,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new FullScreenQuad(ink);
    try {
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      quad.render(renderer);
    } finally {
      renderer.setRenderTarget(null);
      rt.dispose();
      ink.dispose();
      // FullScreenQuad shares geometry with the daylight pass.
    }
  } else renderer.render(scene, camera);
  clay.dispose();
  normal.dispose();
  line.dispose();
}

export function studyView(
  room: Room,
  primary: HTMLCanvasElement,
  layer: HTMLCanvasElement,
) {
  const { renderer, camera, film, targets } = room;
  const screen = renderer.domElement;
  const rendered = primary.getContext("2d", { alpha: false })!;
  const compared = layer.getContext("2d", { alpha: false })!;
  const ray = new T.Raycaster(),
    all = Object.values(targets);
  let shot: ReturnType<typeof studyShot> | undefined;
  let current = -1,
    width = 0,
    height = 0;
  function size() {
    const w = primary.clientWidth,
      h = primary.clientHeight;
    if (!w || !h || (w === width && h === height)) return;
    width = w;
    height = h;
    const ratio = Math.min(
      2,
      Math.max(1.35, devicePixelRatio),
      Math.sqrt(2050000 / (w * h)),
    );
    renderer.setDrawingBufferSize(w, h, ratio);
    camera.aspect = w / h;
    primary.width = layer.width = screen.width;
    primary.height = layer.height = screen.height;
    current = -1;
  }
  size();
  function render(i: number, u: number) {
    const change = i !== current;
    if (change) {
      current = i;
      if (shot) shot.group.visible = false;
      const aspect = camera.aspect;
      camera.fov =
        (2 * Math.atan(Math.max(0.48, 1.06 / aspect)) * 180) / Math.PI;
      camera.position.set(-2.255, 1.945, 1.981);
      camera.rotation.set(-0.29, -0.167, 0, "YXZ");
      if (i === 1) {
        camera.position.set(-2.28, 1.99, 1.54);
        camera.lookAt(-2.565, 1.405, 0.765);
        camera.fov =
          (2 * Math.atan(Math.max(0.215, 0.347 / aspect)) * 180) / Math.PI;
      }
      camera.updateProjectionMatrix();
      if (i !== 2) room.hourOfDay(i === 3 ? 16.5 : 14, i === 3);
    }
    if (i === 3) {
      shot ??= studyShot(room.park, targets.ball);
      shot.frame(camera, u);
    } else if (i === 2) room.hourOfDay(6 + 14 * u);
    else if (!change) return;
    film.render(i === 3 ? 1 : 0);
    rendered.drawImage(screen, 0, 0);
    if (i < 2) {
      model(room, i === 0);
      compared.drawImage(screen, 0, 0);
    }
  }
  function point(key: string) {
    const v = new T.Box3()
      .setFromObject(targets[key])
      .getCenter(new T.Vector3())
      .project(camera);
    return { x: (v.x + 1) * 50, y: (1 - v.y) * 50 };
  }
  function pick(x: number, y: number) {
    ray.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), camera);
    let o: T.Object3D | null =
      ray.intersectObjects(all, true)[0]?.object ?? null;
    while (o && !all.includes(o)) o = o.parent;
    return o?.name;
  }
  return {
    render,
    size,
    point,
    pick,
    get duration() {
      return shot?.duration ?? 0;
    },
    dispose() {
      shot?.dispose();
      room.restore();
    },
  };
}
