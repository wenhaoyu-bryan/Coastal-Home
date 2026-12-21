// Buffer movement while the first WebGL frame loads.
// A held direction remains active, a completed tap advances at most one step.
import type { navigation } from "./roam";

const movement = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowLeft",
  "ArrowRight",
  "ArrowDown",
]);
type Nav = ReturnType<typeof navigation>;
export function steering(room: HTMLElement) {
  const stick = document.createElement("div");
  stick.className = "joystick";
  const knob = document.createElement("b");
  stick.append(knob);
  room.after(stick);
  const events = new AbortController();
  const opts = { signal: events.signal };
  const held = new Set<string>();
  let nav: Nav | undefined,
    wake = () => {},
    id = -1,
    x = 0,
    y = 0,
    tap = "",
    tapX = 0,
    tapY = 0,
    originX = 0,
    originY = 0;
  const active = () =>
    !document.hidden && !document.querySelector("dialog[open]");
  function drive(e: PointerEvent) {
    if (e.pointerId !== id) return;
    const dx = e.clientX - originX,
      dy = e.clientY - originY;
    const d = Math.max(25, Math.hypot(dx, dy));
    x = dx / d;
    y = -dy / d;
    knob.style.transform = "translate(" + 24 * x + "px," + -24 * y + "px)";
    if (!nav && Math.hypot(x, y) > 0.2) {
      tapX = x;
      tapY = y;
      tap = "";
    }
    nav?.stick(x, y);
    wake();
  }
  function releaseStick() {
    if (id < 0) return;
    const captured = id;
    id = -1;
    if (stick.hasPointerCapture(captured))
      stick.releasePointerCapture(captured);
    knob.style.transform = "";
    x = y = 0;
    nav?.stick(0, 0);
    wake();
  }
  stick.onpointerdown = (e) => {
    if (!active() || id !== -1) return;
    const rect = stick.getBoundingClientRect();
    originX = rect.left + rect.width / 2;
    originY = rect.top + rect.height / 2;
    id = e.pointerId;
    stick.setPointerCapture(id);
    drive(e);
  };
  stick.onpointermove = drive;
  stick.onlostpointercapture =
    stick.onpointercancel =
    stick.onpointerup =
      (e) => {
        if (e.pointerId !== id) return;
        if (e.type !== "pointerup") tapX = tapY = 0;
        releaseStick();
      };
  function reset() {
    tap = "";
    tapX = tapY = 0;
    held.clear();
    nav?.keys.clear();
    releaseStick();
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        e.defaultPrevented ||
        e.target instanceof HTMLInputElement ||
        !movement.has(e.code) ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        !active()
      )
        return;
      e.preventDefault();
      if (e.repeat) return;
      held.add(e.code);
      if (!nav) {
        tap = e.code;
        tapX = tapY = 0;
      }
      if (nav?.busy) nav.stop();
      nav?.keys.add(e.code);
      wake();
    },
    opts,
  );
  window.addEventListener(
    "keyup",
    (e) => {
      held.delete(e.code);
      nav?.keys.delete(e.code);
    },
    opts,
  );
  window.addEventListener("blur", reset, opts);
  document.addEventListener("visibilitychange", reset, opts);
  return {
    releaseStick,
    reset,
    connect(controller: Nav, onInput: () => void) {
      nav = controller;
      wake = onInput;
      if (!active()) reset();
      if (!held.size && !x && !y && (tap || tapX || tapY)) {
        if (tap) nav.keys.add(tap);
        nav.stick(tapX, tapY);
        nav.step(0.05);
        nav.keys.clear();
        nav.stick(0, 0);
        return true;
      }
      for (const code of held) nav.keys.add(code);
      if (id !== -1) nav.stick(x, y);
      return !!(held.size || x || y);
    },
    dispose() {
      events.abort();
      stick.remove();
    },
  };
}
