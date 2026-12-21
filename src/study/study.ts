import { reduced, t } from "../site";
import type { Walk, studyView } from "./study-view";
import "./study.css";

export type LoadRoom = () => Promise<Walk | undefined>;
const parts = [
  [
    t("线框", "Mesh"),
    t(
      "拖动分界线，看三角形怎样拼成这辆房车。",
      "Drag the divider to uncover the triangles that make up the camper.",
    ),
    "motorhome.ts",
    t(
      "车窗、桌面和灯罩都由三角形组成。",
      "The window, table and lampshade are all made of triangles.",
    ),
  ],
  [
    t("材质", "Materials"),
    t(
      "拖动分界线，给唱机装上木纹、金属和黑胶。",
      "Drag across the turntable to reveal wood grain, metal and vinyl.",
    ),
    "cabin-items.ts",
    t(
      "木纹和唱片的细槽用代码画出来，金属唱臂再接住窗外的光。",
      "Code draws the grain and grooves. The metal tonearm catches the light.",
    ),
  ],
  [
    t("光照", "Light"),
    t(
      "从清晨拖到入夜，看看阳光怎么落在桌上。",
      "Move the sun from dawn to dusk. Watch the light travel across the table.",
    ),
    "shore.ts",
    t(
      "太阳移向海平面，桌上的影子变长，车里的暖灯慢慢亮起来。",
      "As the sun drops, the shadows stretch and the cabin lights warm up.",
    ),
  ],
  [
    t("物理", "Physics"),
    t(
      "拖动时间轴，慢看一记三分球入网、落地、回弹。",
      "Scrub a three-pointer through the net and off the ground.",
    ),
    "court/physics.ts",
    t(
      "每隔 1/240 秒计算一次球的位置，串起来就是这记三分的轨迹。",
      "The trail connects 240 samples per second of simulated flight.",
    ),
  ],
  [
    t("交互", "Input"),
    t(
      "点击桌面物件，查看射线命中了哪个按钮。",
      "Select an object to see which button the camera ray picks.",
    ),
    "walk.ts",
    t(
      "从镜头发出一条射线，把碰到的物件与页面里的按钮连起来。",
      "A ray from the camera connects each object to its button on the page.",
    ),
  ],
];
const objects: Record<string, string> = {
  record: t("唱机", "Turntable"),
  portrait: t("相框", "Frame"),
  notebook: t("日记", "Journal"),
  ball: t("篮球", "Basketball"),
  pad: t("手柄", "Controller"),
  supper: t("早餐", "Breakfast"),
  coffee: t("咖啡", "Coffee"),
  laptop: t("电脑", "Laptop"),
};
const icon = (path: string) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  path +
  '"/></svg>';
const playIcon = icon("M6 4v16l13-8z");
const pauseIcon = icon("M8 5v14M16 5v14");
const clamp = (v: number) => Math.max(0, Math.min(v, 1));
const ease = (v: number) => {
  const x = clamp(v);
  return x * x * (3 - 2 * x);
};
const defaults = [0.385, 0.45, 0.89, 0.37, 0];
const duration = 18;
const repo = "https://github.com/wenhaoyu-bryan/Coastal-Home";

// The play button and manual controls use the same five scenes. There is
// no movie download, and the comparisons are composited at CSS speed.
export function mountStudy(root: HTMLElement, loadRoom: LoadRoom, initial = 0) {
  root.innerHTML = `<div class="study-stage" aria-busy="true">
    <canvas class="study-scene"></canvas><canvas class="study-layer"></canvas>
    <div class="study-track"><div class="study-handle">${icon("M9 6l-6 6 6 6M15 6l6 6-6 6")}</div></div>
    <div class="study-anchors"></div>
    <output class="study-read"></output>
    <input type="range" min="0" max="1000" step="1" value="385">
    <div class="study-pending" role="status">${t("正在读入房车模型…", "Loading the camper…")}</div>
  </div>
  <div class="study-controls">
    <div class="study-row">
      <button class="study-play" type="button" disabled>${playIcon} ${t("播放拆解", "Play tour")}<small>18s</small></button>
      <div class="study-chapters" role="group" aria-label="${t("房车拆解", "Explore the build")}">
        ${parts.map(([title], i) => '<button type="button"><small>0' + (i + 1) + "</small>" + title + "</button>").join("")}
      </div>
      <button class="study-copy" type="button">${icon("M9 15l6-6M10 6l2-2a5.657 5.657 0 0 1 8 8l-2 2M14 18l-2 2a5.657 5.657 0 0 1-8-8l2-2")}<span>${t("复制链接", "Copy link")}</span></button>
    </div>
    <div class="study-note"><p aria-live="polite"></p><a target="_blank" rel="noopener noreferrer"></a></div>
  </div>`;
  const get = <E extends HTMLElement>(sel: string) =>
    root.querySelector<E>(sel)!;
  const stage = get(".study-stage"),
    track = get(".study-track"),
    anchors = get(".study-anchors"),
    slider = get<HTMLInputElement>("input"),
    read = get("output"),
    pending = get(".study-pending"),
    play = get<HTMLButtonElement>(".study-play"),
    copy = get<HTMLButtonElement>(".study-copy"),
    copyLabel = get(".study-copy span"),
    caption = get(".study-note p"),
    source = get<HTMLAnchorElement>(".study-note a");
  const tabs = Array.from(
    root.querySelectorAll<HTMLButtonElement>(".study-chapters button"),
  );
  let view: ReturnType<typeof studyView> | undefined;
  let part = -1,
    value = 0,
    disposed = false,
    animation = 0,
    frame = 0,
    playing = false,
    time = 0,
    last = 0,
    copyTimer = 0;
  const markers = ["record", "portrait", "notebook", "supper"].map((key) => {
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = "<i></i><span>" + objects[key] + "</span>";
    button.dataset.object = key;
    button.onclick = () => selectObject(key);
    anchors.append(button);
    return button;
  });
  function selectObject(key: string) {
    stop();
    for (const button of markers) {
      const selected = button.dataset.object === key;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    }
    caption.textContent = objects[key] + " → button.spot." + key;
  }
  function markersAtCamera() {
    for (const button of markers) {
      const { x, y } = view!.point(button.dataset.object!);
      button.style.left = x + "%";
      button.style.top = y + "%";
    }
  }
  function failure() {
    stop();
    view?.dispose();
    view = undefined;
    stage.dataset.fallback = "true";
    stage.ariaBusy = "false";
    pending.textContent = t(
      "此设备无法显示实时模型，可切换下方章节查看源码。",
      "Live 3D unavailable. Select a chapter to explore its source.",
    );
    play.disabled = slider.disabled = true;
    pending.hidden = false;
  }
  function draw() {
    frame = 0;
    if (!view || disposed) return;
    try {
      view.render(part, value);
      if (part === 4) markersAtCamera();
      if (part === 3)
        read.textContent = (value * view.duration).toFixed(2) + " s";
      if (part === 2 || part === 3)
        slider.setAttribute("aria-valuetext", read.textContent!);
      stage.ariaBusy = "false";
      pending.hidden = true;
      play.disabled = false;
    } catch (e) {
      console.error(e);
      failure();
    }
  }
  function change(i: number, u: number) {
    const changed = part !== i;
    part = i;
    value = clamp(u);
    if (changed) {
      root.dataset.part = String(i);
      tabs.forEach((b, n) => b.setAttribute("aria-pressed", String(i === n)));
      const [name, desc, file] = parts[i];
      caption.textContent = playing ? parts[i][3] : desc;
      source.href = repo + "/blob/main/src/room/" + file;
      source.textContent = file + " ↗";
      slider.ariaLabel = name + " · " + desc;
      slider.removeAttribute("aria-valuetext");
      slider.hidden = i === 4;
      track.hidden = i >= 2;
      read.hidden = i < 2 || i === 4;
      anchors.hidden = i !== 4;
      for (const button of markers) {
        button.classList.remove("selected");
        button.setAttribute("aria-pressed", "false");
      }
    }
    if (i === 2) {
      const mins = Math.round(360 + 840 * value);
      read.textContent = [Math.floor(mins / 60), mins % 60]
        .map((n) => String(n).padStart(2, "0"))
        .join(":");
    }
    slider.value = String(Math.round(value * 1000));
    stage.style.setProperty("--position", value * 100 + "%");
    if (playing && i === 4)
      markers.forEach((b, n) =>
        b.classList.toggle(
          "selected",
          Math.floor(value * markers.length) === n,
        ),
      );
    if (!view) return;
    // Change both buffers in the same frame as the chapter label. Otherwise
    // the outgoing shot briefly appears behind the incoming divider.
    if (changed) {
      cancelAnimationFrame(frame);
      draw();
    } else if (!frame && (i === 2 || i === 3))
      frame = requestAnimationFrame(draw);
  }
  function playLabel() {
    play.innerHTML =
      (playing ? pauseIcon : playIcon) +
      (playing
        ? t("暂停", "Pause")
        : time > 0
          ? t("继续播放", "Resume")
          : t("播放拆解", "Play tour")) +
      "<small>18s</small>";
    play.setAttribute("aria-pressed", String(playing));
    root.classList.toggle("touring", playing);
    if (part >= 0) caption.textContent = parts[part][playing ? 3 : 1];
  }
  function stop(reset = true) {
    cancelAnimationFrame(animation);
    playing = false;
    last = 0;
    if (reset) time = 0;
    playLabel();
  }
  function tick(now: number) {
    if (!playing) return;
    if (last) time += Math.min(0.15, (now - last) / 1000);
    last = now;
    if (time >= duration) {
      stop();
      change(0, defaults[0]);
      return;
    }
    // Open on the familiar room, strip it down, and end on the same table.
    if (time < 4)
      change(0, ease((time - 0.2) / 2.12) - 0.56 * ease((time - 2.55) / 1.45));
    else if (time < 7.5) change(1, 1 - ease((time - 4.25) / 2.85));
    else if (time < 11.5) change(2, ease((time - 7.5) / 4));
    else if (time < 15) change(3, clamp((time - 11.5) / 3.4));
    else change(4, (time - 15) / 3);
    root.style.setProperty("--progress", (time / duration) * 100 + "%");
    animation = requestAnimationFrame(tick);
  }
  play.onclick = () => {
    if (playing) return stop(false);
    playing = true;
    playLabel();
    animation = requestAnimationFrame(tick);
  };
  const visibility = () => {
    if (document.hidden && playing) stop(false);
  };
  document.addEventListener("visibilitychange", visibility);
  tabs.forEach(
    (btn, i) =>
      (btn.onclick = () => {
        stop();
        change(i, defaults[i]);
      }),
  );
  slider.oninput = () => {
    if (playing || time) stop();
    change(part, slider.valueAsNumber / 1000);
  };
  slider.onpointerdown = () => {
    if (playing) stop();
  };
  slider.onkeydown = (e) => {
    const dir = ["ArrowRight", "ArrowUp"].includes(e.key)
      ? 1
      : ["ArrowLeft", "ArrowDown"].includes(e.key)
        ? -1
        : 0;
    if (dir) {
      e.preventDefault();
      stop();
      change(part, value + 0.025 * dir);
    }
  };
  stage.onclick = (e) => {
    if (part !== 4 || !view || (e.target as Element).closest("button")) return;
    const b = stage.getBoundingClientRect();
    const key = view.pick(
      (e.clientX - b.left) / b.width,
      (e.clientY - b.top) / b.height,
    );
    if (key && objects[key]) selectObject(key);
  };
  const resetCopy = copyLabel.textContent!;
  copy.title = copy.ariaLabel = resetCopy;
  copy.onclick = async () => {
    const url = new URL("#study", location.href).href;
    try {
      await navigator.clipboard.writeText(url);
      if (disposed) return;
      copyLabel.textContent = t("已复制", "Copied");
      copy.classList.add("copied");
      clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        copyLabel.textContent = resetCopy;
        copy.classList.remove("copied");
      }, 2000);
    } catch {
      if (disposed) return;
      window.prompt(t("复制作品链接", "Copy project URL"), url);
    }
  };
  const observer = new ResizeObserver(() => {
    if (!view) return;
    view.size();
    if (!frame) frame = requestAnimationFrame(draw);
  });
  observer.observe(stage);
  const start =
    Number.isInteger(initial) && initial >= 0 && initial < parts.length
      ? initial
      : 0;
  change(start, defaults[start]);
  Promise.all([loadRoom(), import("./study-view")])
    .then(([world, { studyView }]) => {
      if (disposed) return;
      const room = world?.study();
      if (!room) return failure();
      try {
        view = studyView(room, get("canvas"), get(".study-layer"));
      } catch (e) {
        room.restore();
        throw e;
      }
      draw();
      if (!reduced.matches && view)
        stage.animate([{ opacity: 0.72 }, { opacity: 1 }], { duration: 280 });
    })
    .catch((e) => {
      if (!disposed) {
        console.error(e);
        failure();
      }
    });
  return () => {
    if (disposed) return;
    disposed = true;
    stop();
    observer.disconnect();
    document.removeEventListener("visibilitychange", visibility);
    clearTimeout(copyTimer);
    cancelAnimationFrame(frame);
    view?.dispose();
    view = undefined;
    root.replaceChildren();
  };
}
