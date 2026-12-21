import { t } from "../site";

export function sundial(panel: HTMLElement, change: (hour: number) => void) {
  const title = t("调整时间", "Time of day");
  const button = document.createElement("button");
  button.className = "hour";
  button.title = title;
  button.setAttribute("aria-controls", "sunlight");
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.6 1.6m12.8 12.8L20 20M4 20l1.6-1.6M18.4 5.6L20 4"/></svg><span></span>`;
  const box = document.createElement("div");
  box.id = "sunlight";
  const presets: [number, string][] = [
    [6, t("日出", "Dawn")],
    [12, t("正午", "Noon")],
    [18.5, t("日落", "Sunset")],
    [20, t("入夜", "Dusk")],
  ];
  box.innerHTML = `<div class="hour-presets">${presets.map(([h, name]) => '<button data-hour="' + h + '">' + name + "</button>").join("")}</div>
    <input type="range" min="360" max="1200" step="5" value="840" aria-label="${title}">`;
  panel.prepend(button);
  panel.append(box);
  const slider = box.querySelector("input")!;
  const items = box.querySelectorAll("button");
  const show = (on: boolean) => {
    box.hidden = !on;
    button.setAttribute("aria-expanded", String(on));
  };
  const update = () => {
    const mins = slider.valueAsNumber;
    const text = [Math.floor(mins / 60), mins % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
    button.querySelector("span")!.textContent = text;
    button.ariaLabel = title + " · " + text;
    slider.setAttribute("aria-valuetext", text);
    items.forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        String(Number(b.dataset.hour) === mins / 60),
      ),
    );
    change(mins / 60);
  };
  slider.oninput = update;
  for (const b of items)
    b.onclick = () => {
      slider.valueAsNumber = Number(b.dataset.hour) * 60;
      update();
    };
  button.onclick = (e) => {
    show(!!box.hidden);
    if (!e.detail && !box.hidden) slider.focus();
  };
  document.addEventListener("pointerdown", (e) => {
    if (
      e.target instanceof Node &&
      !box.contains(e.target) &&
      !button.contains(e.target)
    )
      show(false);
  });
  panel.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !box.hidden) {
      e.stopPropagation();
      show(false);
      button.focus();
    }
  });
  panel.addEventListener("focusout", (e) => {
    if (!panel.contains(e.relatedTarget as Node)) show(false);
  });
  show(false);
  update();
  return (visible: boolean) => {
    if (button.hidden === !visible) return;
    button.hidden = !visible;
    if (!visible) show(false);
  };
}
