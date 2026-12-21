import content from "../content/site.json";

export const zh = new URLSearchParams(location.search).get("lang") === "zh";
export const t = (cn: string, en: string) => (zh ? cn : en);
export const local = (pair: { zh: string; en: string }) => t(pair.zh, pair.en);
export const reduced = matchMedia("(prefers-reduced-motion: reduce)");
export type Mood = "day" | "cloud" | "dusk";
export const asset = (file: string) =>
  new URL(import.meta.env.BASE_URL + file.replace(/^\/+/, ""), document.baseURI)
    .href;
export const prints = content.prints.map((p) => ({
  ...p,
  caption: local(p.caption),
  file: asset(p.file),
  thumb: asset(p.file),
}));
export const { title, projects, notes } = content;
