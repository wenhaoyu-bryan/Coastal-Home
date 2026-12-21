import { local, notes, prints, projects, t } from "./site";
import { stereo } from "./sound";

function element<K extends keyof HTMLElementTagNameMap>(tag: K, label = "") {
  const node = document.createElement(tag);
  node.textContent = label;
  return node;
}

export function renderPage(root: HTMLElement, name: string, id?: string) {
  const body = element("div");
  body.className = "paper " + name;
  root.append(body);
  if (name === "projects") {
    for (const item of projects) {
      const a = element("a");
      a.href = item.href;
      if (a.protocol === "https:" && !item.href.startsWith("#")) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
      a.append(
        element("h2", local(item.title) + " ↗"),
        element("p", local(item.summary)),
      );
      body.append(a);
    }
  } else if (name === "music") {
    const status = element("p");
    status.role = "status";
    const record = element("div");
    record.className = "vinyl";
    const tracks = (["shore", "dusk"] as const).map((key, i) => {
      const btn = element("button");
      btn.onclick = () => {
        status.textContent = "";
        stereo
          .toggle(key)
          .catch(
            () => (status.textContent = t("无法播放音频", "Audio unavailable")),
          );
      };
      return { key, btn, label: i ? t("暮色", "Dusk") : t("岸边", "Shore") };
    });
    body.append(record, ...tracks.map((track) => track.btn), status);
    const sync = () => {
      record.classList.toggle("spinning", stereo.playing);
      for (const { key, btn, label } of tracks) {
        const playing = stereo.record === key;
        btn.textContent = (playing ? "Ⅱ  " : "▶  ") + label;
        btn.setAttribute("aria-pressed", String(playing));
      }
    };
    sync();
    return stereo.listen(sync);
  } else {
    const journal = name === "journal";
    const items = journal ? notes : prints;
    let index = Math.max(
      0,
      prints.findIndex((p) => p.id === id),
    );
    const sheet = element("article");
    const controls = element("div");
    controls.className = "paging";
    const prev = element("button", "←"),
      next = element("button", "→"),
      count = element("span");
    prev.ariaLabel = t("上一页", "Previous");
    next.ariaLabel = t("下一页", "Next");
    count.ariaLive = "polite";
    controls.append(prev, count, next);
    body.append(sheet, controls);
    function show(offset: number) {
      index = (index + offset + items.length) % items.length;
      count.textContent = index + 1 + " / " + items.length;
      if (journal) {
        const item = notes[index];
        sheet.replaceChildren(
          element("h2", local(item.title)),
          element("p", local(item.body)),
        );
      } else {
        const print = prints[index],
          img = element("img");
        img.src = print.file;
        img.alt = print.caption;
        sheet.replaceChildren(img, element("p", print.caption));
        history.replaceState(null, "", "#album/" + print.id);
      }
    }
    show(0);
    prev.onclick = () => show(-1);
    next.onclick = () => show(1);
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") show(-1);
      if (e.key === "ArrowRight") show(1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }
}
