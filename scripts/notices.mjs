import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
copyFileSync("LICENSE", "dist/LICENSE");
writeFileSync(
  "dist/THIRD_PARTY.md",
  readFileSync("THIRD_PARTY.md", "utf8").replaceAll(
    "public/models/",
    "models/",
  ),
);
