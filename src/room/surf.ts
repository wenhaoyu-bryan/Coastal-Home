import * as T from "three";
import { finishTexture, distantTexture } from "./finishes";

export type Mood = "day" | "dusk" | "cloud";
export const height = (z: number) => Math.max(-14, Math.min(0, z + 3)) / 30;

// One solar arc for the lacquer, sky, cabin probes and wave reflections.
// Keep a long, low evening over the visible bay. All colour math is linear.
export function sunlight(hour: number) {
  const { smoothstep } = T.MathUtils;
  const dawn = 1 - smoothstep(hour, 6, 9);
  const x = -0.165 + 0.638 * smoothstep(hour, 8, 15) + 0.005 * (hour - 6);
  const rise =
    0.425 * Math.sin(((hour - 5.15) * Math.PI) / 14.05) +
    0.23 * Math.exp(-0.33 * (hour - 11.7) ** 2) -
    0.015 * dawn;
  const dusk = 1 - smoothstep(rise, 0.06, 0.37);
  const noon = smoothstep(rise, 0.44, 0.64);
  const blue = smoothstep(hour, 18.7, 20);
  const daylight = (1 + 0.1 * noon - 0.24 * dusk) * (1 - blue * 0.71);
  return { x, rise, dusk, dawn, noon, blue, daylight };
}

function noise() {
  let seed = 4547382;
  const pixels = new Uint8Array(256 * 256);
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    pixels[i] = seed >>> 24;
  }
  const tex = new T.DataTexture(pixels, 256, 256, T.RedFormat);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// A tile of independent random samples serves clouds, wavelets and sand.
// All spatial inputs are world coordinates. No texture stays fixed to the eye.
const base = `
 uniform sampler2D grain;
 uniform float clock;
 uniform vec3 sun;
 uniform float dusk;
 uniform float grey;
 uniform float dawn, noon, blue;
 uniform float sunOffset;
 float n(vec2 p){return texture2D(grain,p/256.).r;}
 float fb(vec2 p){
   mat2 r=mat2(1.68,1.23,-1.23,1.68);
   float f=.53*n(p);p=r*p+7.;
   f+=.26*n(p);p=r*p;
   f+=.135*n(p);p=r*p;
   return f+.075*n(p);
 }
 vec3 palette(vec3 a,vec3 b,vec3 c){return a*(1.-dusk-grey)+b*dusk+c*grey;}
 float shore(float x){
   return -14.43+.13*sin(x*.63)+.38*sin(x*.24)+.86*sin(1.07*clock+.22*x)+.18*cos(.9*x-.75*clock);
 }
`;

// Upper hemisphere of two CC0 HDR skies. Directions stay anchored to the
// world when the camera moves between the van and the other side of the court.
const sky = `
 varying vec3 w;
 uniform sampler2D noonSky, eveningSky;
 ${base}
 void main(){
   vec3 d=normalize(w-cameraPosition);
   float x=atan(d.x,-d.z)*.15915494;
   float y=asin(clamp(d.y,0.,1.))*.627;
   // Align the bright part of each cloud bank with the sun. Both
   // panoramas wrap in azimuth, so turning around never reveals a seam.
   vec3 day=texture2D(noonSky,vec2(x+.594-sunOffset,y+.018)).rgb;
   vec3 evening=texture2D(eveningSky,vec2(x+.657-sunOffset,y+.012)).rgb;
   day=mix(day,vec3(dot(day,vec3(.22,.7,.08))),.09-.065*noon);
   day*=1.+.075*noon;
   float l=length(d-sun);
   float light=exp(-4.4*l);
   float haze=exp(-max(0.,d.y)*6.2);
   // Peach cirrus over a cooler horizon at dawn. The western light
   // deepens to amber, leaving a last band of pink after sunset.
   vec3 warm=mix(vec3(1.23,.64,.39),vec3(1.1,.71,.67),dawn);
   vec3 clear=vec3(.54,.68,.91);
   evening*=mix(clear,warm,clamp(.16+.53*haze+.95*light,0.,1.));
   vec3 col=palette(day,evening,mix(day,vec3(.53,.55,.59),.68));
   vec3 fog=palette(vec3(.80,.825,.85),mix(vec3(.99,.50,.29),vec3(.96,.65,.64),dawn),vec3(.7,.73,.77));
   col=mix(fog,col,smoothstep(-.03,.067,d.y));
   vec3 twilight=col*vec3(.075,.16,.35)+vec3(.018,.033,.087);
   twilight+=vec3(.5,.122,.057)*haze*(.14+light);
   col=mix(col,twilight,blue);
   float disc=1.-smoothstep(.011,.016,l);
   vec3 rays=mix(vec3(1.,.84,.57),vec3(1.,.49,.15),dusk);
   col+=(rays*(.27*light+1.34*exp(-38.*l))+vec3(9.,6.,3.)*disc)
      *(1.-grey)*(1.-blue)*smoothstep(-.012,.025,sun.y);
   gl_FragColor=vec4(col,1.);
 }`;

const wave = `
 varying vec3 w;
 varying vec2 slope;
 varying float crest;
 ${base}
 float swell(vec2 p){
  float a=p.y*1.36-clock*2.53+.73*sin(p.x*.76+clock*.25)+.37*sin(p.x*1.28);
  float b=.71*p.y-.26*p.x-clock*1.69;
  return .102*sin(a)+.07*sin(b)+.028*cos(2.09*p.y+.82*p.x-3.2*clock)+.05*pow(.5+.5*sin(a),5.);
 }
 void main(){
   vec2 p=position.xz;
   float offshore=-p.y-13.;
   float swellSize=smoothstep(1.,6.,offshore)*(1.+grey*.61);
   float h=swell(p);
   slope=swellSize*(vec2(swell(p+vec2(.052,0.)),swell(p+vec2(0.,.052)))-h)/.052;
   crest=h;
   float run=shore(p.x)-p.y;
   float surf=max(-.405+h*swellSize,(p.y+3.)/30.+.015+.022*smoothstep(-.5,.72,run));
   w=vec3(p.x,surf,p.y);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.);
 }`;
const foam = `
 varying vec3 w;
 varying vec2 slope;
 varying float crest;
 uniform vec3 shoreOrigin;
 ${base}
 void main(){
  vec2 p=w.xz;
  vec3 toEye=cameraPosition+shoreOrigin-w;
  float d=length(toEye);
  vec3 eye=normalize(toEye);
  float tide=shore(p.x)-p.y;
  vec2 gp=p-vec2(clock*.182,clock*.47);
  float warp=fb(gp*vec2(1.23,2.62));
  float wash=tide+.61*(warp-.51)+.061*(fb(gp*17.)-.51);
  if(wash<0.)discard;
  float ocean=smoothstep(4.,32.,tide);
  float breakers=smoothstep(1.,8.,tide);
  vec2 waves=p*vec2(2.43,7.81);
  vec2 f=waves+vec2(.36*clock,-2.11*clock)+.68*warp;
  vec2 detail=vec2(fb(f),fb(waves*1.42+vec2(30.,2.*clock)))-.5;
  vec2 norm=slope+detail*vec2(.34,.52)*(.57+.46*breakers);
  vec3 normal=normalize(vec3(-norm.x,1.,-norm.y));
  vec3 reflectDir=reflect(-eye,normal);
  float f0=pow(1.-max(0.,dot(eye,normal)),3.);
  vec3 aqua=palette(vec3(.037,.304,.339),vec3(.397,.473,.557),vec3(.243,.582,.637));
  vec3 deep=palette(vec3(.016,.118,.212),vec3(.152,.164,.292),vec3(.126,.253,.39));
  vec3 sky=palette(vec3(.72,.866,.949),vec3(1.,.581,.417),vec3(.762,.792,.89));
  vec3 color=mix(aqua,deep,smoothstep(0.,19.,tide+2.*(warp-.5)));
  color+=vec3(.32,.23,.12)*(warp-.48)*exp(-.091*tide);
  color=mix(color,sky,(.053+.35*f0)*(.81-.49*ocean));
  color+=.024*sin(slope.y*3.);
  vec3 shallows=palette(vec3(.32,.453,.396),vec3(.719,.535,.435),vec3(.551,.643,.677));
  color=mix(shallows,color,smoothstep(0.,3.2,wash));
  vec3 spark=palette(vec3(1.,1.,.86),vec3(1.,.702,.324),vec3(.61,.648,.788));
  float path=exp(-abs(reflectDir.x-sun.x)*(6.+3.*ocean));
  float spot=max(0.,dot(reflectDir,sun));
  float shine=(.053*path+pow(spot,66.)*.73+pow(spot,540.)*2.18)*(1.-grey*.79)
    +pow(spot,22.)*.39*dusk;
  spark=mix(spark,vec3(1.,.72,.57),dawn);
  color+=spark*shine*(1.-blue)*smoothstep(-.012,.025,sun.y);
  // A thinning lace of foam, with a coherent leading edge and porous wake.
  float granules=n(gp*103.);
  float swirls=fb(gp*vec2(7.9,13.2)+4.9*warp)+.13*(granules-.5);
  float froth=smoothstep(.285,.612,swirls+.25*warp-.13);
  float head=1.-smoothstep(.023,.059+.192*froth,wash);
  float wake=1.-smoothstep(.038,.72+warp,wash);
  float whitecap=smoothstep(.086,.18,crest+.103*(warp-.5))*smoothstep(.01,.22,breakers);
  float breaking=(1.-smoothstep(3.,9.,tide))*.8+.14;
  float shoal=1.-smoothstep(.016,.18+.6*warp,abs(wash-1.9-.58*sin(p.x*.714+clock)-.22*warp));
  float white=clamp(head+froth*pow(wake,1.4)+breaking*froth*(whitecap*1.25+shoal),0.,1.);
  vec3 milk=palette(vec3(.991,.995,1.),vec3(1.,.835,.719),vec3(.91,.922,.956));
  color=mix(color,milk*(.927+.071*granules),white);
  color=mix(color,sky,.49*smoothstep(40.,460.,d));
  color*=vec3(1.)+noon*vec3(.06,.17,.18)-dusk*vec3(.17,.27,.26);
  color+=vec3(-.012,.036,.069)*dawn;
  color=mix(color,color*vec3(.135,.26,.46)+vec3(.14,.027,.015)*path*ocean,blue);
  gl_FragColor=vec4(color,1.);
 }`;

// Add low contrast striation to limestone and mottled crowns to the pines.
export function terrainNoise(mat: T.MeshStandardMaterial) {
  const grain = noise();
  mat.onBeforeCompile = (s) => {
    s.uniforms.grain = { value: grain };
    s.vertexShader =
      "attribute float flex;varying float rim;varying vec3 landP;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlandP=position;rim=flex;",
      );
    s.fragmentShader =
      "varying float rim;varying vec3 landP;\n" +
      base +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
     vec2 c=vec2(landP.x+landP.z*.54, landP.y+.29*landP.z);
     float terrainValue=fb(c*1.06);
     float ripple=fb(c*vec2(.87,4.7)+3.*terrainValue);
     float top=smoothstep(-.48,.39,landP.y-rim+(terrainValue-.5)*2.6+(fb(c*.256)-.5)*3.9);
     if(rim>.01){
       vec3 cliff=mix(vec3(.31,.238,.167),vec3(.72,.6,.495),ripple);
       vec3 green=mix(vec3(.014,.048,.044),vec3(.15,.238,.094),terrainValue);
       diffuseColor.rgb=mix(cliff,green,top);
     }
     float strata=mix(ripple,terrainValue,top);
     diffuseColor.rgb *= .392+strata*.72+.255*n(c*8.);
     diffuseColor.rgb *= .59+.84*fb(c*3.7+vec2(ripple*3.,0.));
   `,
      );
  };
  mat.addEventListener("dispose", () => grain.dispose());
}

export function waterAndSky(
  scene: T.Scene,
  mood: Mood,
  sun: T.Vector3,
  later: (() => void)[],
  covered: boolean,
) {
  function load(name: string, average?: string) {
    const tex = average
      ? distantTexture(name, average, later)
      : finishTexture(name);
    tex.wrapS = T.RepeatWrapping;
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }
  const uniforms = {
    noonSky: {
      value: load(
        "kloofendal_48d_partly_cloudy",
        covered || mood === "dusk" ? "#9eaccc" : undefined,
      ),
    },
    eveningSky: {
      value: load(
        "evening_road_01",
        covered || mood !== "dusk" ? "#93acc0" : undefined,
      ),
    },
    shoreOrigin: { value: new T.Vector3() },
    clock: { value: 0 },
    sun: { value: sun },
    grain: { value: noise() },
    dusk: { value: +(mood === "dusk") },
    grey: { value: +(mood === "cloud") },
    dawn: { value: 0 },
    noon: { value: 0 },
    blue: { value: 0 },
    sunOffset: { value: 0 },
  };
  const skybox = new T.Mesh(
    new T.SphereGeometry(775, 78, 35),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      vertexShader:
        "varying vec3 w; void main(){ w=position; gl_Position=(projectionMatrix*viewMatrix*vec4(position,1.)).xyww;}",
      fragmentShader: sky,
      depthWrite: false,
    }),
  );
  skybox.material.addEventListener("dispose", () =>
    uniforms.grain.value.dispose(),
  );
  // The sky writes far depth. Render after opaque objects and water to
  // avoid shading clouds behind solid walls, furniture and terrain.
  skybox.renderOrder = 2;
  scene.add(skybox);
  const sheet = new T.PlaneGeometry(1, 1, 224, 171);
  const vertices = sheet.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const across = vertices.getX(i) * 2,
      depth = vertices.getY(i) + 0.5;
    const z = 11 + depth * 19 + depth ** 4 * 118 + depth ** 9 * 440;
    vertices.setXYZ(i, across * (26 + 0.74 * z) + across ** 7 * 66, 0, -z);
  }
  const plane = new T.Mesh(
    sheet,
    new T.ShaderMaterial({
      uniforms,
      vertexShader: wave,
      fragmentShader: foam,
      side: T.DoubleSide,
    }),
  );
  plane.onBeforeRender = () => {
    uniforms.shoreOrigin.value
      .setFromMatrixPosition(plane.matrixWorld)
      .negate();
  };
  plane.renderOrder = 1;
  scene.add(plane);

  const dunes = load("coast_sand_02_Diffuse", "#81725b"),
    bump = load("coast_sand_02_nor_gl", "#8080f7");
  bump.colorSpace = T.NoColorSpace;
  for (const m of [dunes, bump]) {
    m.wrapT = T.RepeatWrapping;
    m.anisotropy = 6;
  }
  const sand = new T.MeshStandardMaterial({
    normalMap: bump,
    normalScale: new T.Vector2(0.71, 0.71),
    roughness: 0.96,
  });

  sand.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { grit: { value: dunes } });
    s.vertexShader =
      "varying vec3 groundP;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n groundP=position;",
      );
    s.fragmentShader =
      "uniform sampler2D grit; varying vec3 groundP;\n" +
      base +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
   vec2 tile=groundP.xz;
   float large=fb(tile*.56);
   float small=fb(tile*vec2(6.,14.)+large*1.73);
   float speckle=n(tile*127.);
   float glint=n(tile*55.);
   vec3 sandColor=mix(vec3(.424,.29,.173),vec3(.923,.788,.586),large*.43+small*.57);
   vec3 textureSand=texture2D(grit,tile*.39).rgb;
   sandColor=mix(sandColor,textureSand*vec3(2.1,2.54,3.14),.82);
   sandColor*=.78+.15*speckle+.09*glint;
   float ripple=sin(14.*tile.y+4.3*tile.x+large*8.+small*2.);
   sandColor*=1.+.035*ripple*smoothstep(.19,.78,large);
   sandColor*=1.-.37*smoothstep(.872,.931,glint);
   float wet=1.-smoothstep(-13.22,-11.95,tile.y+.34*large+.075*small-.14*sin(.43*tile.x));
   sandColor=mix(sandColor,sandColor*.415,wet);
   float shallow=1.-smoothstep(-14.36,-12.82,tile.y+.21*small);
   vec3 v=normalize(groundP-cameraPosition);
   vec3 glow=palette(vec3(.377,.526,.634),vec3(.875,.518,.263),vec3(.382,.427,.537));
   sandColor=mix(sandColor,glow,shallow*(.62+.21*small));
   sandColor+=.36*shallow*pow(max(0.,dot(v.xz,sun.xz)),23.)*vec3(1.,.77,.42)*dusk;
   // Diffuse occlusion underneath the chassis and a tighter shadow at
   // each tyre keep the wheels grounded in direct sun and overcast light.
   vec2 body = abs(tile-vec2(-1.16,1.135));
   float shade = 1.-smoothstep(0.,1.04,length(max(body-vec2(3.44,.79),vec2(0.))));
   vec2 tyre = (abs(tile-vec2(-.38,1.135))-vec2(2.01,.986))*vec2(.84,1.24);
   float contact = 1.-smoothstep(.064,.32,length(tyre));
   diffuseColor.rgb*=sandColor*(1.-.48*shade)*(1.-.76*contact);
   `,
      );
  };
  const beach = new T.PlaneGeometry(205, 112, 2, 112);
  const g = beach.attributes.position;
  for (let i = 0; i < g.count; i++) {
    const z = -g.getY(i) + 34;
    beach.attributes.uv.setXY(i, g.getX(i) * 0.39, z * 0.39);
    g.setXYZ(i, g.getX(i), height(z) + Math.min(0, z + 15) * 0.41, z);
  }
  beach.computeVertexNormals();
  const floor = new T.Mesh(beach, sand);
  floor.receiveShadow = true;
  scene.add(floor);
  return {
    tick(t: number) {
      uniforms.clock.value = t;
    },
    light(dusk: number, grey: number, arc: ReturnType<typeof sunlight>) {
      uniforms.dusk.value = dusk;
      uniforms.grey.value = grey;
      uniforms.dawn.value = arc.dawn;
      uniforms.noon.value = arc.noon;
      uniforms.blue.value = arc.blue;
      uniforms.sunOffset.value = Math.atan2(sun.x, -sun.z) / (2 * Math.PI);
    },
  };
}
