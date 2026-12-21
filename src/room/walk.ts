import { stereo } from "../sound";
import { sundial } from "./sundial";
import type { steering } from "./steering";
import { finishesReady, photoTexture } from "./finishes";
import { furnish } from "./decor";
import { courtSurface } from "./court/park";
import { atCourt, court, gateX } from "./sideline";
import { bouncedLight } from "./bounce";
import { awningWindow } from "./casement";
import { daylight } from "./daylight";
import * as T from "three";
import { addShore } from "./shore";
import { makeItems } from "./cabin-items";
import { makeInterior } from "./cabin-interior";
import { cabinFinishes } from "./cabin-wood";
import { makeSleeper } from "./sleeper";
import { makeCamper } from "./motorhome";
import { entryDoor } from "./door";
import { navigation, type Stop } from "./roam";
import { height } from "./surf";
import { reduced, type Mood, t, prints } from "../site";

type View = {
  requested: boolean;
  revision: number;
  preloadPhoto(): void;
  image: HTMLImageElement;
  photo: { id: string; file: string; focus: number; caption: string };
  mood: Mood;
};
const pi = Math.PI;
const { smoothstep, clamp } = T.MathUtils;
const lineArt = (d: string) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" aria-hidden="true"><path d="' +
  d +
  '"/></svg>';
const icons = {
  ball: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2v20M5 5Q12 12 5 19M19 5Q12 12 19 19",
  table: "M2 9h20l-3-4H5L2 9Zm3 0v11M19 9v11M5 13h14",
  bed: "M3 18V5M3 16h18v3M4 12h17v4M9 12V8h9q3 0 3 3M6 9h.2",
  wheel: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 11h18M12 11v10",
  image: "M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M15 8h.5",
  water:
    "M2 15q2-2 5 0t5 0 5 0 5 0M2 19q2-2 5 0t5 0 5 0 5 0M6 11a6 6 0 1 1 12 0M2 11h20",
  turn: "M5 15a8 8 0 1 1 5 5M1 12l4 4 4-4",
  door: "M3 21h18M6 20V4l10-2v19M16 5h3v13M12 12v1",
  look: "M3 6h4M3 6v4M21 6h-4m4 0v4M3 18h4m-4 0v-4M21 18h-4m4 0v-4M9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0",
};
const words = {
  table: t("回到桌边", "Table"),
  breakfast: t("冷萃咖啡", "Cold brew"),
  bed: t("床边", "Bed"),
  cockpit: t("驾驶室", "Cab"),
  gallery: t("照片墙", "Photos"),
  kitchen: t("厨房", "Kitchen"),
  door: t("走到车门", "To the door"),
  open: t("开门", "Open door"),
  shut: t("关门", "Close door"),
  outside: t("下车走走", "Step outside"),
  back: t("走进车里", "Step inside"),
  sea: t("面朝大海", "Face the sea"),
  look: t("回头看车", "Look back"),
  shore: t("走到水边", "To the shore"),
  van: t("走回车旁", "To the van"),
  court: t("走到球场", "To the court"),
  play: t("投篮物理", "Shot physics"),
  seat: t("坐进驾驶座", "Driver’s seat"),
};
type Action = keyof typeof words;
// Give input, layout and image decoding a chance between expensive CPU stages.
const yieldToPage = () => new Promise<void>((done) => setTimeout(done, 0));
export async function mountWalk(
  room: HTMLElement,
  view: View,
  frame: HTMLImageElement,
  controls: ReturnType<typeof steering>,
  showPhoto: (id: string) => void,
  nextPrint: () => void,
) {
  const root = document.createElement("div"),
    canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {
    alpha: false,
    // Devices without a floating-point HDR target draw directly to the canvas.
    antialias: true,
  });
  if (!context) throw new Error("WebGL2 unavailable");
  const renderer = new T.WebGLRenderer({ canvas, context });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(61, 1, 0.026, 1000);
  await yieldToPage();
  const shore = addShore(scene, "day", { deferDunes: true });
  await yieldToPage();
  const van = makeCamper(),
    nav = navigation(),
    p = nav.p;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const shadow = shore.key.shadow;
  Object.assign(shadow.camera, {
    left: -6.6,
    right: 6.6,
    top: 8.2,
    bottom: -5.4,
  });
  shadow.mapSize.setScalar(3072);
  shadow.radius = 1.65;
  shadow.normalBias = 0.003;
  shadow.bias = -0.00004;
  shadow.camera.updateProjectionMatrix();
  shore.key.target.position.set(-0.91, 0, -0.78);
  let hour = 14,
    requestedHour = 14;
  shore.setHour(hour);
  renderer.shadowMap.needsUpdate = true;
  await yieldToPage();
  const bounce = new T.HemisphereLight(0xe7f2ff, 0xf5d1a4, 0.125);
  const ceiling = new T.PointLight(0xffcd8e, 0.5, 3.55, 1.65);
  ceiling.position.set(-2.26, 2.384, 1.27);
  scene.add(van, bounce, ceiling);
  const film = daylight(renderer, scene, camera);
  await yieldToPage();
  const windowLight = new T.PointLight(0xfff5e8, 0.87, 3.62, 1.92);
  windowLight.position.set(-2.31, 2.37, -0.29);
  const counterLight = new T.PointLight(0xffcd88, 0.38, 2.4, 1.6);
  counterLight.position.set(-0.14, 2.1, 1.61);
  scene.add(windowLight, counterLight);
  const { hinge, latch } = entryDoor();
  van.add(hinge);
  const finishes = cabinFinishes();
  await yieldToPage();
  const interior = makeInterior(van, finishes);
  const awning = awningWindow(van);
  let openWindow = true,
    warm = true,
    outsideLight = false,
    lift = 1,
    warmth = 1;
  const cabinMood = () => (openWindow || outsideLight ? "day" : view.mood);
  function illuminate(at = hour, lamps = warmth) {
    const power = smoothstep(lamps, 0, 1);
    // Fade up the fixtures as the skylight fades. Keep the paper shades
    // on their own dimmer so their fibres survive the brighter light.
    const night = power * (1 - smoothstep(shore.daylight, 0.22, 0.95));
    field.tint(studying ? "day" : cabinMood(), at, night);
    interior.illuminate(power, night);
    sleeper.illuminate(power, night);
    ceiling.intensity = 0.065 + 0.615 * power + 1.05 * night;
    counterLight.intensity = 0.36 * power + 0.64 * night;
    van.downlight.color.setRGB(
      0.34 + power * 1.93,
      0.38 + power * 1.27,
      0.46 + power * 0.59,
    );
  }
  const park = new T.Group();
  park.position.set(court.x, court.y, court.z);
  let running = false,
    paused = false,
    frameId = 0,
    last = 0;
  let inside = true,
    width = 0,
    heightPx = 0,
    density = 0,
    projection = 0;
  let studying = false;
  const resize = () => {
    if (studying) return;
    // Measure the parent before mounting the canvas.
    // Allocate the final HDR target once, even on a high-DPI phone.
    const viewport = root.isConnected ? root : (room.parentElement ?? room);
    const w = viewport.clientWidth,
      h = viewport.clientHeight;
    if (!w || !h) return;
    const ratio = inside
      ? Math.min(
          Math.max(devicePixelRatio, w < 880 ? 2 : 1),
          2,
          Math.sqrt(5000000 / (w * h)),
        )
      : Math.min(devicePixelRatio, 2, Math.sqrt(1900000 / (w * h)));
    if (width === w && heightPx === h && density === ratio) return;
    width = w;
    heightPx = h;
    density = ratio;
    renderer.setDrawingBufferSize(w, h, ratio);
    camera.aspect = w / h;
    projection = 0;
    invalidate();
  };
  const field = bouncedLight(van, invalidate);
  await yieldToPage();
  const warmCourt = courtSurface(park);
  resize();
  await yieldToPage();
  scene.add(park);
  function invalidate() {
    if (running && !frameId && !paused && !document.hidden)
      frameId = requestAnimationFrame(tick);
  }
  const sleeper = makeSleeper(van, invalidate);
  const { bed } = sleeper;
  illuminate();
  const decor = furnish(van, () => {
    field.patch();
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  });
  await yieldToPage();
  if (field.texture) {
    field.patch();
    renderer.initTexture(field.texture);
    film.prime();
    await yieldToPage();
  }
  const { targets, setPrint, printReady, updatePrint, label } = makeItems(
    van,
    frame,
    invalidate,
  );
  field.patch();
  const texLoader = new T.TextureLoader();
  const plate = new T.PlaneGeometry(1, 1);
  function print(
    file: string | null,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    yaw = pi,
  ) {
    const tex = file ? texLoader.load(file, invalidate) : new T.Texture();
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    const photo = new T.Mesh(plate, new T.MeshBasicMaterial({ map: tex }));
    photo.scale.set(w, h, 1);
    photo.position.set(x, y, z);
    photo.rotation.y = yaw;
    van.add(photo);
    return photo;
  }
  const gallery: (() => void)[] = [];
  const photoKeys = new Map<T.Object3D, string>();
  for (const [i, item] of prints.slice(0, 5).entries()) {
    const x = -1.93 + (2 - i) * 0.312,
      y = 1.776 + Math.cos(i * 2.481) * 0.047;
    const mat = new T.MeshStandardMaterial({ color: 0xfff8e8 });
    const border = new T.Mesh(new T.BoxGeometry(0.296, 0.379, 0.018), mat);
    border.position.set(x, y - 0.014, 2.061);
    van.add(border);
    // Load the full print only when the camera turns towards the gallery.
    const photo = print(item.thumb, 0.267, 0.325, x, y, 2.05);
    function fit(tx: T.Texture) {
      const img = tx.image as HTMLImageElement;
      const ratio = ((img.width / img.height) * 0.325) / 0.267;
      tx.repeat.set(Math.min(1, 1 / ratio), Math.min(1, ratio));
      tx.offset.set((1 - tx.repeat.x) * 0.5, (1 - tx.repeat.y) * 0.5);
    }
    photo.material.map!.onUpdate = fit;
    if (item.thumb !== item.file)
      gallery.push(() => {
        texLoader.load(item.file, (hi) => {
          hi.colorSpace = T.SRGBColorSpace;
          hi.anisotropy = 4;
          fit(hi);
          photo.material.map?.dispose();
          photo.material.map = hi;
          invalidate();
        });
      });
    photo.rotation.z = border.rotation.z = Math.cos(i * 3.8) * 0.049;
    photoKeys.set(photo, item.id);
    const tack = new T.Mesh(
      new T.SphereGeometry(0.016, 10, 6),
      new T.MeshStandardMaterial({ color: 0xc49155 }),
    );
    tack.position.set(x, y + 0.172, 2.042);
    van.add(tack);
  }
  // The closed window frames an album photo. Opening it or walking away
  // reveals the real-time coast behind the moving glass.
  const pane = print(null, 2.32, 0.886, -2, 1.931, -0.06, 0);
  pane.material.transparent = true;
  pane.material.color.setRGB(1.15, 1.18, 1.2);
  pane.material.depthWrite = false;
  const fading = pane.clone();
  fading.material = pane.material.clone();
  fading.material.map = null;
  fading.visible = false;
  fading.renderOrder = 5;
  van.add(fading);
  let dissolve = 1,
    currentView = "",
    currentPrint = frame.src;
  let seen = view.revision;
  let photoReady = false;
  const setSky = () => {
    const mood = cabinMood();
    illuminate();
    shore.setMood(mood, !running || reduced.matches);
    renderer.shadowMap.needsUpdate = true;
    invalidate();
  };
  function refreshPhotos() {
    let printChange;
    if (currentPrint !== frame.src) {
      currentPrint = frame.src;
      printChange = setPrint();
      root
        .querySelector(".frame-flip")
        ?.setAttribute("aria-description", frame.alt);
      invalidate();
    }
    if (seen !== view.revision || (running && view.requested && !currentView)) {
      if (running) seen = view.revision;
      if (running && openWindow) {
        toggleWindow();
        return printChange;
      }
    }
    if (openWindow) return printChange;
    if (currentView === view.photo.id) return printChange;
    const first = !currentView;
    currentView = view.photo.id;
    view.preloadPhoto();
    const src = view.photo.file;
    const focus = view.photo.focus;
    const ready = photoTexture(view.image)
      .then((next) => {
        if (currentView !== view.photo.id || view.photo.file !== src) {
          next.dispose();
          return;
        }
        const a = view.image.naturalWidth / view.image.naturalHeight / 2.62;
        next.repeat.set(Math.min(1, 1 / a), Math.min(1, a));
        next.offset.set(
          (1 - next.repeat.x) / 2,
          (1 - next.repeat.y) * (1 - clamp(focus / 100, 0, 1)),
        );
        fading.material.map?.dispose();
        fading.material.map = pane.material.map;
        fading.material.needsUpdate = true;
        dissolve = first || !running || reduced.matches ? 1 : 0;
        pane.material.map = next;
        photoReady = true;
        invalidate();
      })
      .catch(() => {}); // Retain the previous photo on network errors.
    setSky();
    return Promise.all([ready, printChange]);
  }
  // Give the lighting, furniture and photos a bounded time to load.
  let timeout = 0;
  const limit = new Promise<void>((done) => {
    timeout = window.setTimeout(done, 12000);
  });
  const maps = Promise.all([finishesReady(), refreshPhotos()]);
  await Promise.race([
    Promise.all([field.ready, decor.ready, printReady]),
    limit,
  ]);
  field.patch();
  // Shader variants depend on the presence of a map, not its pixels.
  // Compile against the HDR target while the last images are decoding.
  await film.prepare(Promise.race([maps, limit]));
  clearTimeout(timeout);
  // The visitor may have chosen a view or a print while downloads were pending.
  void refreshPhotos();
  const chairTarget = new T.Mesh(
    new T.BoxGeometry(1.19, 1.19, 1.92),
    new T.MeshBasicMaterial({ visible: false }),
  );
  chairTarget.position.set(1.613, 1.5, 1.118);
  van.add(chairTarget);
  root.className = "journey";
  canvas.className = "landscape";
  canvas.tabIndex = 0;
  const touch = matchMedia("(pointer: coarse)").matches;
  const help = touch
    ? t(
        "滑动环顾 · 左下角移动 · 轻点物件",
        "Swipe to look · Stick to move · Tap objects",
      )
    : t(
        "拖动环顾　WASD 移动　E 开关门",
        "Drag to look　 WASD to walk　 E for door",
      );
  canvas.ariaLabel = help;
  root.innerHTML =
    '<div class="directions"></div><div class="aim" hidden></div><div class="controls-tip">' +
    help +
    "</div>";
  root.prepend(canvas);
  const flip = document.createElement("button");
  flip.className = "frame-flip";
  flip.type = "button";
  flip.hidden = true;
  flip.ariaLabel = flip.title = t("更换相框照片", "Change photo");
  flip.setAttribute("aria-description", frame.alt);
  flip.innerHTML = lineArt(
    "M4 10a8.25 8.25 0 0 1 14-4l2 2m0-5v5h-5M20 14A8.25 8.25 0 0 1 6 18l-2-2m0 5v-5h5",
  );
  flip.onclick = () => {
    closeMenu();
    nextPrint();
    if (!reduced.matches)
      flip.firstElementChild!.animate(
        [{ transform: "rotate(-180deg)" }, { transform: "none" }],
        { duration: 360, easing: "cubic-bezier(.16,.82,.26,1)" },
      );
  };
  root.append(flip);
  // Pin the control to the wood, clear of the gamepad on smaller screens.
  const corner = new T.Vector3();
  let lastX = -1,
    lastY = -1;
  function positionFlip(atTable: boolean) {
    if (!atTable) {
      if (!flip.hidden) flip.hidden = true;
      return;
    }
    corner
      .set(0.161, touch ? 0.155 : 0.105, 0.025)
      .applyMatrix4(targets.portrait.matrixWorld)
      .project(camera);
    // The whole 44px hit area must sit outside the photo, not just the icon.
    const x = Math.round(((1 + corner.x) * width) / 2) + 25;
    const y = Math.round(((1 - corner.y) * heightPx) / 2);
    const hide = x < 44 || x > width - 24 || y < 76 || y > heightPx - 90;
    if (x !== lastX || y !== lastY || flip.hidden !== hide) {
      lastX = x;
      lastY = y;
      flip.hidden = hide;
      flip.style.transform = `translate(${x - 22}px,${y - 22}px)`;
    }
  }
  const panel = document.createElement("div");
  panel.className = "cabin-switches";
  panel.setAttribute("role", "group");
  panel.ariaLabel = t("时间与车窗", "Light and window");
  const control = (key: string, icon: string, name: string) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.cabin = key;
    b.innerHTML = lineArt(icon) + "<span></span>";
    b.querySelector("span")!.textContent = name;
    panel.append(b);
    return b;
  };
  const lightSwitch = control(
    "lamp",
    "M8 17h8m-7 3h6M8 14a6 6 0 1 1 8 0l-1 3H9zM12 1v1M3 4l1 1m17-1-1 1",
    t("暖灯", "Light"),
  );
  const opener = control(
    "window",
    "M3 4h18v16H3zM3 4l3 9h12l3-9M10 16h4",
    t("开窗", "Open window"),
  );
  const swap = control("change", icons.image, t("换景", "View"));
  root.append(panel);
  const showTime = sundial(panel, (h) => {
    requestedHour = h;
    invalidate();
  });
  const setLabels = () => {
    lightSwitch.setAttribute("aria-pressed", String(warm));
    lightSwitch.title = warm ? t("关灯", "Lights off") : t("开灯", "Lights on");
    opener.querySelector("span")!.textContent = openWindow
      ? t("关窗看照片", "View photos")
      : t("开窗", "Open window");
    opener.setAttribute("aria-expanded", String(openWindow));
    swap.hidden = opener.hidden || openWindow;
    showTime(openWindow || nav.outside());
    swap.title = t("换一片海", "Change the view");
  };
  function toggleWindow() {
    openWindow = !openWindow;
    if (!openWindow) void refreshPhotos();
    setSky();
    aim.hidden = true;
    setLabels();
    invalidate();
  }
  function toggleLamp() {
    warm = !warm;
    aim.hidden = true;
    setLabels();
    invalidate();
  }
  lightSwitch.onclick = toggleLamp;
  opener.onclick = toggleWindow;
  swap.onclick = () => {
    itemEl("sea")?.click();
    refreshPhotos();
  };
  setLabels();
  const find = (s: string) => root.querySelector<HTMLElement>(s)!;
  const directions = find(".directions"),
    aim = find(".aim");
  const step = document.querySelector<HTMLButtonElement>(".step-out")!,
    stepText = step.querySelector("span")!;
  const legend = document.getElementById("legend")!;
  room.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest(".spot"))
      closeMenu();
  });
  const closeMenu = () => {
    room.classList.remove("named");
    legend.setAttribute("aria-pressed", "false");
  };
  let primary: Action = "door",
    lastMenu = "";
  let picked = "";
  function action(key: Action) {
    closeMenu();
    aim.hidden = true;
    hover = null;
    invalidate();
    if (key === "play") {
      nav.stop();
      room.querySelector<HTMLButtonElement>(".ball")?.click();
      return;
    }
    if (key === "open" || key === "shut") {
      if ((key === "open") !== nav.open) nav.toggle();
    } else nav.visit(key);
  }
  const cup = room.querySelector<HTMLButtonElement>(".coffee")!;
  cup.onclick = () => action(nav.dest === "breakfast" ? "table" : "breakfast");
  function refreshControls() {
    const out = nav.outside();
    if (lightSwitch.hidden !== out) lightSwitch.hidden = out;
    showTime(openWindow || out);
    stereo.location(openWindow, out);
    const atWindow = Math.abs(p.x + 2) < 1.21 && Math.cos(p.yaw) > 0.4;
    if (opener.hidden !== (out || !atWindow)) opener.hidden = out || !atWindow;
    if (swap.hidden !== (opener.hidden || openWindow))
      swap.hidden = opener.hidden || openWindow;

    let list: [Action, keyof typeof icons][];
    if (out && atCourt(p.x, p.z)) {
      primary = nav.dest === "court" ? "court" : "play";
      list = [
        ["look", "turn"],
        ["shore", "water"],
        ["van", "door"],
      ];
    } else if (out) {
      primary = !nav.open
        ? Math.abs(p.x) < 1.32 && p.z > -2.16
          ? "open"
          : "van"
        : p.z > -2.16 && Math.abs(p.x) < 1.45
          ? "back"
          : nav.facingVan() || p.z < -13
            ? "van"
            : "shore";
      list = [
        [nav.facingVan() ? "sea" : "look", nav.facingVan() ? "water" : "turn"],
        [
          primary === "shore" ? "van" : "shore",
          primary === "shore" ? "door" : "water",
        ],
      ];
      list.push(["court", "ball"]);
      if (!nav.atThreshold() && p.z > -2.16 && Math.abs(p.x) < 1.2 && nav.open)
        list.push(["shut", "door"]);
    } else {
      primary =
        nav.byDoor() && Math.cos(p.yaw) > 0.38
          ? nav.open
            ? "outside"
            : "open"
          : "door";
      list = [
        ["table", "table"],
        ["bed", "bed"],
        ["gallery", "image"],
        ["kitchen", "water"],
        ["cockpit", "wheel"],
      ];
      if (nav.dest === "cockpit") primary = "seat";
      if (nav.byDoor() && nav.open && !nav.atThreshold())
        list.push(["shut", "door"]);
      if (
        nav.dest === "table" &&
        Math.cos(p.yaw) > Math.cos(0.35) &&
        Math.abs(p.pitch + 0.267) < 0.12
      )
        list.shift();
    }
    const id = primary + list.map((a) => a[0]).join(",") + nav.dest;
    if (id === lastMenu) return;
    lastMenu = id;
    cup.setAttribute("aria-pressed", String(nav.dest === "breakfast"));
    stepText.textContent = words[primary];
    directions.replaceChildren();
    for (const [k, icon] of list) {
      const button = document.createElement("button");
      button.dataset.visit = k;
      button.innerHTML = lineArt(icons[icon]) + "<span>" + words[k] + "</span>";
      button.setAttribute("aria-pressed", String(nav.dest === k));
      button.onclick = () => action(k);
      directions.append(button);
    }
  }
  const ray = new T.Raycaster(),
    mouse = new T.Vector2();
  const hitNames = new Map<T.Object3D, string>(
    Object.entries(targets).map(([name, o]) => [o, name]),
  );
  for (const [photo, id] of photoKeys) hitNames.set(photo, "photo/" + id);
  hitNames.set(hinge, "hinge");
  hitNames.set(bed, "bed");
  hitNames.set(chairTarget, "seat");
  hitNames.set(pane, "window");
  hitNames.set(awning.frame, "window");
  hitNames.set(interior.lamp, "lamp");
  const interactive = [...hitNames.keys()];
  function pick(x: number, y: number) {
    mouse.set((x / root.clientWidth) * 2 - 1, 1 - (2 * y) / root.clientHeight);
    ray.setFromCamera(mouse, camera);
    const out = nav.outside();
    if (!out) {
      const hit = ray.intersectObjects(interactive, true)[0];
      if (hit) {
        let obj: T.Object3D | null = hit.object;
        while (obj && !hitNames.has(obj)) obj = obj.parent;
        if (obj) return hitNames.get(obj)!;
      }
      const d = ray.ray.direction;
      if (d.z < -0.05 && Math.abs(p.x - (p.z * d.x) / d.z) < 0.447)
        return nav.open ? "outside" : "hinge";
      if (d.y < -0.15) return "floor";
      return "";
    }
    if (ray.intersectObject(hinge).length && p.z > -3 && Math.abs(p.x) < 1.1)
      return "hinge";
    if (ray.intersectObject(awning.frame, true).length) return "window";
    if (ray.intersectObject(van, true).length) return nav.open ? "back" : "van";
    if (ray.intersectObject(park, true).length)
      return atCourt(p.x, p.z) ? "play" : "court";
    return ray.ray.direction.y < -0.09 ? "floor" : "shore";
  }
  const itemEl = (name: string) => room.querySelector<HTMLElement>("." + name);
  const doorAction = (): Action =>
    nav.open
      ? nav.atThreshold()
        ? nav.outside()
          ? "back"
          : "outside"
        : "shut"
      : "open";
  function nameOf(id: string) {
    if (id.startsWith("photo/"))
      return prints.find((k) => k.id === id.slice(6))?.caption;
    if (id === "hinge") return words[doorAction()];
    if (id === "floor") return "";
    if (id === "coffee" && nav.dest === "breakfast") return words.table;
    if (id === "lamp") return lightSwitch.title;
    if (id === "window") return opener.textContent;
    if (id === "sea") return t("换一片海", "Change the view");
    if (id in words) return words[id as Action];
    return id ? itemEl(id)?.getAttribute("aria-label") : "";
  }
  function use(id: string) {
    if (!id) return;
    closeMenu();
    invalidate();
    aim.hidden = true;
    if (id.startsWith("photo/")) {
      showPhoto(id.slice(6));
      return;
    }
    if (id === "window") return toggleWindow();
    if (id === "lamp") return toggleLamp();
    if (id === "hinge") {
      action(doorAction());
      return;
    }
    if (id === "floor") {
      const { origin: o, direction: d } = ray.ray;
      const k = Math.min(
        17,
        (height(p.z) + (nav.outside() ? 0 : 0.59) - o.y) / d.y,
      );
      nav.gotoFloor(o.x + d.x * k, o.z + d.z * k);
      return;
    }
    if (id !== "sea" && id in words) {
      action(id as Action);
      return;
    }
    itemEl(id)?.click();
    refreshPhotos();
  }
  let hover: { x: number; y: number } | null = null;
  type Press = {
    id: number;
    x: number;
    y: number;
    lx: number;
    ly: number;
    onFrame?: boolean;
    moved: boolean;
  };
  let drag: Press | null = null;
  const interactiveNow = () =>
    !paused && !document.querySelector("dialog[open]");
  let tapped: Press | undefined;
  canvas.onpointerdown = (e) => {
    // The first thumb may already be driving the stick.
    if (drag || e.button !== 0 || !interactiveNow()) return;
    closeMenu();
    tapped = undefined;
    canvas.setPointerCapture(e.pointerId);
    aim.hidden = true;
    hover = null;
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lx: e.clientX,
      ly: e.clientY,
      moved: false,
    };
  };
  let hoverId = 0;
  function updateHover() {
    hoverId = 0;
    if (hover && !drag) {
      picked = pick(hover.x, hover.y);
      const title = nameOf(picked);
      canvas.style.cursor = title ? "pointer" : "grab";
      aim.hidden = !title;
      if (title) {
        aim.textContent = title;
        aim.style.left = clamp(hover.x, 84, root.clientWidth - 84) + "px";
        aim.style.top = Math.max(48, hover.y) + "px";
      }
      hover = null;
    }
  }
  canvas.onpointermove = (e) => {
    if (!drag) {
      if (e.pointerType === "mouse") {
        hover = { x: e.clientX, y: e.clientY };
        if (!hoverId) hoverId = requestAnimationFrame(updateHover);
      }
      return;
    }
    if (e.pointerId !== drag.id) return;
    // A thumb can drift a few pixels on this small target. Keep deliberate
    // camera drags responsive everywhere else.
    const distance = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
    if (!drag.moved && distance > 5) {
      const slop = e.pointerType === "touch" ? 12 : 8;
      if (distance <= slop && !nav.outside())
        drag.onFrame ??= pick(drag.x, drag.y) === "portrait";
      drag.moved = distance > slop || !drag.onFrame;
    }
    if (drag.moved) {
      // Touch pans the world. A mouse steers in the direction it moves.
      const gain =
        (e.pointerType === "touch" ? 1 : -1) *
        Math.min(0.0064, 2.92 / Math.min(1060, canvas.clientWidth));
      nav.look(
        (e.clientX - drag.lx) * gain,
        (e.clientY - drag.ly) * gain * 0.62,
      );
      drag.lx = e.clientX;
      drag.ly = e.clientY;
      canvas.style.cursor = "grabbing";
      invalidate();
    }
  };
  canvas.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return;
    tapped = drag.moved ? undefined : drag;
    drag = null;
    canvas.style.cursor = "grab";
  };
  // Wait for the native click. Opening a modal on pointerup can send
  // the following touch-generated click straight to a control inside it.
  canvas.onclick = () => {
    if (!tapped || !interactiveNow()) return;
    const { x, y, onFrame } = tapped;
    tapped = undefined;
    use(onFrame ? "portrait" : pick(x, y));
  };
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    if (drag?.id !== e.pointerId) return;
    drag = null;
    canvas.style.cursor = "grab";
  };
  canvas.onpointerleave = () => {
    hover = null;
    aim.hidden = true;
  };
  const events = new AbortController(),
    opts = { signal: events.signal };
  window.addEventListener(
    "coastmaterial",
    () => {
      renderer.shadowMap.needsUpdate = true;
      invalidate();
    },
    opts,
  );
  window.addEventListener("coastfinish", invalidate, opts);
  const release = () => {
    controls.reset();
    hover = drag = null;
    tapped = undefined;
    aim.hidden = true;
    invalidate();
  };
  window.addEventListener("blur", release, opts);
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        e.target instanceof HTMLInputElement ||
        !interactiveNow() ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      )
        return;
      if (e.key === "Escape") {
        closeMenu();
        if (nav.dest === "breakfast") action("table");
        else nav.stop();
        invalidate();
        return;
      }
      if (e.code === "KeyL" && !nav.outside()) {
        if (!e.repeat) toggleLamp();
        return;
      }
      if (e.code === "KeyF" && !panel.hidden && !opener.hidden) {
        if (!e.repeat) toggleWindow();
        return;
      }
      if (e.code === "KeyE") {
        if (!e.repeat) action(atCourt(p.x, p.z) ? "play" : doorAction());
        return;
      }
      if (e.code === "KeyH") {
        if (!e.repeat) action("table");
        return;
      }
    },
    opts,
  );
  let idleTimer = 0;
  const unsubscribe = stereo.listen(invalidate);
  let clock = 0,
    lastAngle = -1;
  function focusShadows(wide: boolean) {
    if (shadow.camera.right > 10 !== wide) {
      Object.assign(
        shadow.camera,
        wide
          ? { left: -12.6, right: 12.6, top: 12, bottom: -11 }
          : { left: -6.6, right: 6.6, top: 8.2, bottom: -5.4 },
      );
      const offset = new T.Vector3(
        wide ? court.x : -0.91,
        0,
        wide ? court.z + 4 : -0.78,
      ).sub(shore.key.target.position);
      shore.key.position.add(offset);
      shore.key.target.position.add(offset);
      shadow.camera.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate = true;
    }
  }
  function tick(now: number, prime = false) {
    frameId = 0;
    if (!prime && (paused || (document.hidden && running))) return;
    const dt = last ? Math.max(0, Math.min(0.064, (now - last) / 1000)) : 0;
    last = now;
    const eye = nav.step(dt);
    // Slow the idle sea at the table, but always wake immediately on input.
    const atTable =
      p.z > 1.78 &&
      Math.abs(p.x + 2) < 0.42 &&
      Math.cos(p.yaw) > 0.94 &&
      !nav.busy;
    // Defer distant plants and the second sky until after first paint.
    if (
      running &&
      (camera.aspect >= 0.6 ||
        nav.moving ||
        nav.dest !== "table" ||
        openWindow ||
        nav.open)
    )
      shore.detail();
    if (!atTable || nav.open) shore.reveal();
    if (!atTable) {
      decor.reveal();
      sleeper.reveal();
      if (nav.dest === "gallery" || Math.cos(p.yaw) < -0.28)
        for (const load of gallery.splice(0)) load();
    }
    const approachingCourt = nav.dest === "court";
    if (approachingCourt) controls.releaseStick();
    if (nav.open || nav.outside()) warmCourt(invalidate);
    if (outsideLight !== (nav.open || nav.outside())) {
      outsideLight = nav.open || nav.outside();
      setSky();
    }
    const changingHour = hour !== requestedHour;
    if (changingHour) {
      const delta = requestedHour - hour;
      hour =
        reduced.matches || Math.abs(delta) < 0.02
          ? requestedHour
          : hour + delta * (1 - Math.exp(-8 * dt));
      shore.setHour(hour);
      windowLight.intensity = 0.87 * shore.daylight;
      renderer.shadowMap.needsUpdate = true;
    }
    field.update(dt);
    if (!reduced.matches) clock += dt;
    if ((inside && p.z < -1.45) || (!inside && p.z > 0.12)) {
      inside = !inside;
      shadow.radius = inside ? 1.65 : 2.8;
      resize();
    }
    const move = (x: number, on: boolean, speed: number) =>
      reduced.matches ? Number(on) : clamp(x + (on ? dt : -dt) * speed, 0, 1);
    lift = move(lift, openWindow, 0.84);
    if (awning.setOpening(lift)) renderer.shadowMap.needsUpdate = true;
    const nextLight = move(warmth, warm, 2.7);
    if (changingHour || nextLight !== warmth) {
      warmth = nextLight;
      illuminate();
    }
    // The eye follows the floor continuously down the two actual treads.
    const outdoor = 1 - smoothstep(p.z, -1.1, 0);
    const narrow = clamp((1.36 - camera.aspect) * 1.25, 0, 1);
    const seated =
      smoothstep(p.z, 1.33, 1.94) *
      (1 - smoothstep(Math.abs(p.x + 2), 0.44, 1.2));
    const wallView =
      smoothstep(-Math.cos(p.yaw), 0.45, 1) *
      (1 - smoothstep(Math.abs(p.x + 2), 0.75, 1.12));
    const atGate = smoothstep(p.x, gateX - 0.65, gateX + 1.55) * outdoor;
    // A small camera arc follows the moving sash without losing the table.
    // Blend back to the walking camera before leaving the table.
    const lean =
      seated *
      Math.sin(pi * lift) *
      0.34 *
      smoothstep(Math.cos(p.yaw), 0.38, 0.94);
    const baseFov =
      65 +
      narrow * 13 +
      seated * (-3 + narrow * 31) -
      lean * (4 + 7 * narrow) -
      6 * outdoor +
      wallView * 8 -
      10 * atGate;
    // Lean in over the plate, keeping both the glass and breakfast in view on phones.
    const fov = T.MathUtils.lerp(baseFov, 27 + 39 * narrow, p.detail);
    if (projection !== fov) {
      projection = camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.position.set(
      p.x,
      eye - 0.067 * lean,
      p.z - (0.177 - 0.14 * narrow) * lean,
    );
    camera.rotation.set(p.pitch + 0.068 * lean, p.yaw, 0, "YXZ");
    const angle = smoothstep(nav.door, 0.1, 1) * 1.905;
    focusShadows(p.x > 2.95 && nav.outside());
    if (lastAngle !== angle) {
      lastAngle = hinge.rotation.y = angle;
      renderer.shadowMap.needsUpdate = true;
    }
    latch.rotation.z = Math.sin(pi * smoothstep(nav.door, 0, 0.4)) * 0.32;
    pane.material.opacity =
      (1 - smoothstep(lift, 0.115, 0.64)) *
      (1 - smoothstep(Math.abs(p.x + 2), 0.42, 1.47)) *
      smoothstep(p.z, 0.6, 1.78);
    pane.visible = photoReady && pane.material.opacity > 0.001;
    pane.material.depthWrite = pane.material.opacity > 0.985;

    dissolve = reduced.matches ? 1 : Math.min(1, dissolve + dt * 1.23);
    fading.visible = dissolve < 1 && pane.visible;
    fading.material.opacity =
      (1 - smoothstep(dissolve, 0, 1)) * pane.material.opacity;
    if (shore.changing) renderer.shadowMap.needsUpdate = true;
    shore.update(clock);
    const spinning = stereo.playing && inside && !reduced.matches;
    if (spinning) label.rotation.y = -stereo.currentTime * ((2 * pi) / 1.8);
    if (updatePrint(dt, reduced.matches)) invalidate();
    film.render(outdoor);
    positionFlip(atTable);
    if (approachingCourt && !nav.busy) action("play");
    else refreshControls();
    const wavesVisible = !atTable || openWindow || nav.open;
    if (
      nav.moving ||
      lift !== Number(openWindow) ||
      warmth !== Number(warm) ||
      hour !== requestedHour ||
      dissolve < 1 ||
      shore.changing ||
      field.changing
    )
      invalidate();
    else if (!reduced.matches && (wavesVisible || spinning)) {
      if (!atTable) invalidate();
      else if (!idleTimer)
        idleTimer = window.setTimeout(
          () => {
            idleTimer = 0;
            invalidate();
          },
          touch ? 40 : 26,
        );
    } else last = 0;
  }
  root.addEventListener("pointerdown", () => root.classList.add("touched"), {
    once: true,
  });
  room.before(root);
  resize();
  const moving = controls.connect(nav, () => {
    if (!last) last = performance.now() - 16;
    hover = null;
    aim.hidden = true;
    root.classList.add("touched");
    invalidate();
  });
  const now = performance.now();
  if (moving) last = now - 16;
  tick(now);
  // Let the compositor present the canvas before enabling exploration.
  await new Promise<void>((done) => requestAnimationFrame(() => done()));
  running = true;
  document.body.classList.add("live");
  // Consume updates that landed while the compositor was presenting.
  invalidate();
  finishes.revealLinen();
  void field.upgrade();
  decor.upgrade();
  void refreshPhotos();
  document.addEventListener(
    "visibilitychange",
    () => {
      last = 0;
      invalidate();
    },
    opts,
  );
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  const watch = new MutationObserver(() => {
    refreshPhotos();
    invalidate();
  });
  watch.observe(room, {
    subtree: true,
    attributes: true,
    attributeFilter: ["src", "class", "aria-description"],
  });
  const modal = document.querySelector<HTMLDialogElement>("#scene")!;
  paused = modal.open;
  const modalWatch = new MutationObserver(() => {
    paused = modal.open;
    closeMenu();
    release();
    refreshPhotos();
  });
  modalWatch.observe(modal, { attributes: true, attributeFilter: ["open"] });
  step.removeAttribute("data-open");
  const hideHelp = () => root.classList.add("touched");
  directions.addEventListener("click", hideHelp);
  window.addEventListener("keydown", hideHelp, {
    signal: events.signal,
    once: true,
  });
  window.setTimeout(hideHelp, 6200);
  step.onclick = () => {
    hideHelp();
    action(primary);
  };
  canvas.addEventListener("webglcontextlost", () => {
    document.body.classList.add("flat");
    document.body.classList.remove("live");
    running = false;
    cancelAnimationFrame(hoverId);
    cancelAnimationFrame(frameId);
    controls.dispose();
    events.abort();
    unsubscribe();
    window.clearTimeout(idleTimer);
    observer.disconnect();
    watch.disconnect();
    modalWatch.disconnect();
    root.remove();
    stepText.textContent = t("需要 WebGL 2", "WebGL 2 required");
    step.disabled = true;
  });
  function fromCourt() {
    release();
    hideHelp();
    nav.fromCourt();
    // Paint the gate, then resume walking once the dialog closes.
    cancelAnimationFrame(frameId);
    last = 0;
    tick(performance.now(), true);
    last = 0;
    return canvas;
  }
  // The study borrows the paused WebGL scene. Navigation, clock and the
  // visitor's window and lamp preferences must survive the demonstration.
  function study() {
    if (!running || !modal.open || studying) return;
    studying = true;
    // Freeze the visitor's actual view behind the screen rather than
    // projecting the inspection camera across the entire backdrop.
    const backdrop = document.createElement("canvas");
    backdrop.className = "study-backdrop";
    backdrop.width = 720;
    backdrop.height = Math.round(720 / camera.aspect);
    film.render(1 - smoothstep(p.z, -1.1, 0));
    backdrop
      .getContext("2d")!
      .drawImage(canvas, 0, 0, backdrop.width, backdrop.height);
    canvas.after(backdrop);
    const saved = camera.clone();
    const wasWide = shadow.camera.right > 10;
    const originalMood = cabinMood();
    shore.setMood("day", true);

    const photos = [pane.visible, fading.visible];
    pane.visible = fading.visible = false;
    awning.setOpening(1);
    warmCourt(invalidate);
    const hourOfDay = (time: number, wide = false, lamps = 1) => {
      focusShadows(wide);
      shore.setHour(time);
      windowLight.intensity = 0.87 * shore.daylight;
      illuminate(time, lamps);
      renderer.shadowMap.needsUpdate = true;
    };
    return {
      renderer,
      camera,
      van,
      park,
      targets,
      film,
      hourOfDay,
      restore() {
        camera.copy(saved);
        [pane.visible, fading.visible] = photos;
        awning.setOpening(lift);
        backdrop.remove();
        shore.setMood(originalMood, true);
        studying = false;
        hourOfDay(hour, wasWide, warmth);
        width = projection = last = 0;
        resize();
        if (running && !context!.isContextLost())
          film.render(1 - smoothstep(p.z, -1.1, 0));
      },
    };
  }
  return { visit: action, refreshPhotos, fromCourt, study };
}
