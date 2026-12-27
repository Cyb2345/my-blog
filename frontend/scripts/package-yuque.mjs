import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { zipSync } from "fflate";

const files = [
  "manifest.json",
  "common.js",
  "worker.js",
  "bridge.js",
  "popup.js",
  "popup.html",
  "titles.js",
  "reader.js",
];
const entries = Object.fromEntries(
  files.map((name) => [
    name,
    readFileSync(new URL("../yuque-extension/" + name, import.meta.url)),
  ]),
);
const directory = new URL("../public/downloads/", import.meta.url);
mkdirSync(directory, { recursive: true });
writeFileSync(
  new URL("yuque-import.zip", directory),
  zipSync(entries, { mtime: new Date(2025, 0, 1) }),
);
