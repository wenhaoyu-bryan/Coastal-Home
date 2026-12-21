import "./style.css";
import "./room/walk.css";
import { local, prints, t, title, zh, type Mood } from "./site";
import { stereo } from "./sound";
import { steering } from "./room/steering";
import { preloadCabin, startGrain } from "./room/cabin-preload";
import { preloadLight } from "./room/probes";
import { renderPage } from "./pages";

const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const room = el("objects"),
  frame = new Image(),
  legend = el("legend");
const scene = el<HTMLDialogElement>("scene");
document.documentElement.lang = zh ? "zh-CN" : "en";
document.title = el("title").textContent = local(title);
el("journal").textContent = t("日记", "Journal");
el("projects").textContent = t("作品", "Work");
el("study").textContent = t("拆解房车", "Inside the build");
el("close").textContent = t("收起 ×", "Close ×");
legend.textContent = t("物件", "Objects");
legend.onclick = () =>
  legend.setAttribute("aria-pressed", String(room.classList.toggle("named")));
const language = el<HTMLAnchorElement>("lang");
language.textContent = t("EN", "中文");
language.href = zh ? "?lang=en" : "?lang=zh";
document.querySelector(".step-out span")!.textContent = t("车门", "Door");

function message(text: string) {
  el("notice").textContent = text;
  el("notice").hidden = false;
}
function updateAudio() {
  el("surf").setAttribute("aria-pressed", String(stereo.waves));
  el("surf").textContent = stereo.waves
    ? t("海浪 · 开", "Waves on")
    : t("海浪 · 关", "Waves off");
}
updateAudio();
stereo.listen(updateAudio);
el("surf").onclick = () =>
  stereo
    .toggle("surf")
    .catch(() => message(t("无法播放音频", "Audio unavailable")));

const view = {
  requested: false,
  revision: 0,
  image: new Image(),
  photo: prints[1] ?? prints[0],
  mood: "day" as Mood,
  preloadPhoto() {
    this.requested = true;
    if (this.image.src !== this.photo.file) this.image.src = this.photo.file;
  },
};
function showPhoto(id: string) {
  location.hash = "album/" + id;
}
let portrait = 0;
function displayPrint() {
  frame.src = prints[portrait].file;
  frame.alt = prints[portrait].caption;
}
displayPrint();
function spot(name: string, label: string, click: () => void) {
  const button = document.createElement("button");
  button.className = "spot " + name;
  button.textContent = label;
  button.setAttribute("aria-label", label);
  button.onclick = click;
  room.append(button);
  return button;
}
spot("portrait", t("相框", "Frame"), () =>
  showPhoto(prints[portrait].id),
).append(frame);
spot("laptop", t("作品", "Work"), () => (location.hash = "projects"));
spot("notebook", t("日记", "Journal"), () => (location.hash = "journal"));
spot("record", t("唱机", "Turntable"), () => (location.hash = "music"));
spot("supper", t("餐盘", "Breakfast"), () => showPhoto(prints.at(-1)!.id));
spot(
  "pad",
  t("探索房车", "Explore the build"),
  () => (location.hash = "study"),
);
spot("ball", t("投篮物理", "Shot physics"), () => (location.hash = "court"));
spot("coffee", t("冷萃咖啡", "Cold brew"), () => (location.hash = "journal"));
spot("sea", t("换景", "Change view"), () => {
  view.photo = prints[(prints.indexOf(view.photo) + 1) % prints.length];
  view.revision++;
  view.preloadPhoto();
  void world.then((w) => {
    void w?.refreshPhotos();
  });
});
preloadCabin();
void preloadLight();
startGrain();
const controls = steering(room);
const world = import("./room/walk")
  .then(({ mountWalk }) =>
    mountWalk(room, view, frame, controls, showPhoto, () => {
      portrait = (portrait + 1) % prints.length;
      displayPrint();
    }),
  )
  .catch((error) => {
    console.warn(error);
    document.body.classList.add("flat");
    message(
      t(
        "当前设备无法启动 3D，仍可浏览作品与日记。",
        "3D unavailable. Open Work or Journal to explore.",
      ),
    );
    return undefined;
  });

const page = el("page");
let dispose: (() => void) | undefined;
let revision = 0;
function route() {
  const generation = ++revision;
  dispose?.();
  dispose = undefined;
  page.replaceChildren();
  const [name, id] = location.hash.slice(1).split("/");
  const heading = new Map([
    ["music", t("唱机", "Turntable")],
    ["album", t("相册", "Prints")],
    ["journal", t("日记", "Journal")],
    ["projects", t("作品", "Work")],
    ["study", local(title)],
    ["court", t("投篮物理", "Shot physics")],
  ]).get(name);
  if (!heading) {
    scene.close();
    return;
  }
  room.classList.remove("named");
  legend.setAttribute("aria-pressed", "false");
  el("heading").textContent = heading;
  scene.classList.toggle("wide", name === "study" || name === "court");
  if (!scene.open) scene.showModal();
  el("close").focus({ preventScroll: true });
  if (scene.classList.contains("wide")) {
    page.textContent = t("准备场景…", "Preparing scene…");
    void import("./study/study")
      .then(({ mountStudy }) => {
        if (generation !== revision) return;
        const root = document.createElement("div");
        root.id = "coastal";
        page.replaceChildren(root);
        dispose = mountStudy(root, () => world, name === "court" ? 3 : 0);
      })
      .catch(() => {
        if (generation === revision)
          page.textContent = t("场景暂时无法加载。", "Scene unavailable.");
      });
  } else dispose = renderPage(page, name, id);
}
function closePage() {
  history.replaceState(null, "", location.pathname + location.search);
  route();
}
el("close").onclick = closePage;
scene.oncancel = (e) => {
  e.preventDefault();
  closePage();
};
window.addEventListener("hashchange", route);
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !scene.open && room.classList.contains("named"))
    legend.click();
});
route();
