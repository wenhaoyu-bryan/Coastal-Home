import assert from "node:assert/strict";
import { readFileSync, realpathSync } from "node:fs";
import { sep } from "node:path";
const site = JSON.parse(readFileSync("content/site.json", "utf8"));

function localized(value) {
  for (const key of ["en", "zh"])
    assert(
      typeof value?.[key] === "string" && value[key].trim(),
      "Add en and zh text",
    );
}
localized(site.title);
for (const name of ["notes", "projects", "prints"]) {
  assert(
    Array.isArray(site[name]) && site[name].length,
    "Empty collection: " + name,
  );
}
for (const note of site.notes) {
  localized(note.title);
  localized(note.body);
}
for (const item of site.projects) {
  localized(item.title);
  localized(item.summary);
  assert(
    ["#study", "#court", "#journal", "#music", "#album"].includes(item.href) ||
      new URL(item.href).protocol === "https:",
    "Use HTTPS or a supported scene link",
  );
}
const ids = new Set();
for (const p of site.prints) {
  localized(p.caption);
  assert(
    /^[a-z0-9-]+$/.test(p.id) && !ids.has(p.id),
    "Use unique lowercase print IDs",
  );
  ids.add(p.id);
  assert(
    Number.isFinite(p.focus) && p.focus >= 0 && p.focus <= 100,
    "Focus must be 0–100",
  );
  assert(
    /^prints\/[a-z0-9_-]+\.(svg|webp|jpg|png)$/.test(p.file) &&
      realpathSync("public/" + p.file).startsWith(
        realpathSync("public/prints") + sep,
      ),
    "Use a local print",
  );
}
console.log(
  "Checked both languages, project links and " + ids.size + " local prints.",
);
