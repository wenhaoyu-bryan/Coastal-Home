import { asset } from "./site";

function deck() {
  const audio = new Audio();
  audio.preload = "none";
  audio.loop = true;
  return audio;
}
const music = deck(),
  surf = deck();
surf.src = asset("audio/surf.m4a");
let track = "",
  volume = 0.22;
const listeners = new Set<() => void>();
function update() {
  surf.volume = music.paused ? volume : volume * 0.32;
  listeners.forEach((fn) => fn());
}
for (const player of [music, surf]) {
  player.addEventListener("playing", update);
  player.addEventListener("pause", update);
}
export const stereo = {
  listen(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  get playing() {
    return !music.paused;
  },
  get currentTime() {
    return music.currentTime;
  },
  get record() {
    return music.paused ? "" : track;
  },
  get waves() {
    return !surf.paused;
  },
  location(open: boolean, out: boolean) {
    const level = out ? 0.38 : open ? 0.22 : 0.065;
    if (volume !== level) {
      volume = level;
      update();
    }
  },
  async toggle(id: "surf" | "shore" | "dusk") {
    const player = id === "surf" ? surf : music;
    if (player === music && id !== track) {
      track = id;
      player.src = asset("audio/" + track + ".m4a");
    } else if (!player.paused) {
      player.pause();
      return;
    }
    player.volume = player === music ? 0.48 : volume;
    await player.play();
  },
};
