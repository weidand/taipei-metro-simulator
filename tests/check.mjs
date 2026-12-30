#!/usr/bin/env node
// Static/data checks for the Taipei Metro simulator.
// Run from the project root: node tests/check.mjs
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import vm from "node:vm";

const read = (path) => readFileSync(path, "utf8");
let failures = 0;
function check(name, condition, detail = "") {
  if (condition) {
    console.log(`ok - ${name}`);
  } else {
    failures++;
    console.error(`FAIL - ${name}${detail ? `: ${detail}` : ""}`);
  }
}
function evalData(files, expression) {
  const code = files.map(read).join("\n") + `\n;(${expression});`;
  return vm.runInNewContext(code, Object.create(null), { timeout: 1000 });
}

// Build is reproducible and placeholders are gone.
const before = read("index.html");
execFileSync("python3", ["build.py"], { stdio: "pipe" });
const after = read("index.html");
check("index.html matches src/ build", before === after, "run python3 build.py and commit the result");
check("no build placeholders remain", !after.includes("__APP_CSS__") && !after.includes("__APP_JS__"));
check("generated-file notice present", after.includes("Generated from src/ by build.py"));

// Every source module parses on its own.
const jsFiles = [
  "src/js/00-helpers.js",
  "src/js/data/bannan-line.js",
  "src/js/simulator.js",
  "src/js/data/lines.js",
  "src/js/line-loader.js",
  "src/js/router-map.js",
  "src/js/data/fare-network.js",
  "src/js/fare.js",
  "src/js/data/timetable-config.js",
  "src/js/timetable.js",
  "src/js/data/i18n-translations.js",
  "src/js/i18n.js",
];
for (const file of jsFiles) {
  try {
    execFileSync("node", ["--check", file], { stdio: "pipe" });
    check(`syntax ${file}`, true);
  } catch (error) {
    check(`syntax ${file}`, false, String(error.stderr || error.message));
  }
}

// Data invariants.
const bannan = evalData(["src/js/data/bannan-line.js"], "{STATIONS,TERMINALS,TRANSFER_BADGES}");
check("Bannan Line has 23 stations", bannan.STATIONS.length === 23);
check("Bannan termini are BL23/BL01", bannan.STATIONS[0].code === "BL23" && bannan.STATIONS.at(-1).code === "BL01");

const lines = evalData(
  ["src/js/data/bannan-line.js", "src/js/data/lines.js"],
  "{LINES,RAW,TB}",
);
check("eight simulator lines defined", Object.keys(lines.LINES).length === 8, Object.keys(lines.LINES).join(","));
for (const [code, line] of Object.entries(lines.LINES)) {
  check(`${code} has at least one path`, Array.isArray(line.paths) && line.paths.length > 0);
}

const fare = evalData(
  ["src/js/data/bannan-line.js", "src/js/data/fare-network.js"],
  "{NET,FARE_TIERS}",
);
const fareStationNames = new Set();
for (const line of Object.values(fare.NET)) {
  for (const path of line.paths) for (const station of path) fareStationNames.add(station[1]);
}
check("fare network covers about 140 station names", fareStationNames.size >= 135, String(fareStationNames.size));
check("fare tiers end at NT$65", fare.FARE_TIERS.at(-1)[1] === 65);

const timetable = evalData(["src/js/data/timetable-config.js"], "{TIMETABLE_ORDER,TIMETABLE_CFG}");
check("timetable config covers eight lines", timetable.TIMETABLE_ORDER.length === 8 && Object.keys(timetable.TIMETABLE_CFG).length === 8);

const i18n = evalData(["src/js/data/i18n-translations.js"], "{I18N_D,I18N_X}");
const languages = ["zh-Hant", "zh-Hans", "en", "ja", "ko"];
check("five UI languages defined", languages.every((lang) => i18n.I18N_D[lang] && i18n.I18N_X[lang]));
const requiredKeys = ["intro", "sourcesH", "sourcesP1", "sourcesP2", "sourcesLinks", "disclaimerP", "cl0"];
for (const lang of languages) {
  check(`${lang} has documentation keys`, requiredKeys.every((key) => Boolean(i18n.I18N_X[lang][key])));
}

// IDs referenced through $("...") exist in the template.
const template = read("src/index.template.html");
const ids = new Set([...template.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
const referenced = new Set();
for (const file of jsFiles) {
  for (const match of read(file).matchAll(/\$\("([^"]+)"\)/g)) referenced.add(match[1]);
}
const missingIds = [...referenced].filter((id) => !ids.has(id));
check("all $() element IDs exist", missingIds.length === 0, missingIds.join(","));

// Mobile/audio compatibility guards stay in place.
const css = read("src/css/app.css");
const simulator = read("src/js/simulator.js");
check("viewport-fit=cover", template.includes("viewport-fit=cover"));
check("dynamic viewport height", css.includes("100dvh"));
check("safe-area insets", css.includes("env(safe-area-inset-top)") && css.includes("env(safe-area-inset-bottom)"));
check("44px touch targets", css.includes("min-height:44px"));
check("16px inputs prevent iOS focus zoom", css.includes("font-size:16px"));
check("voiceschanged handled", simulator.includes("voiceschanged"));
check("iOS interrupted audio handled", simulator.includes('"interrupted"'));
check("background speech stopped", simulator.includes("visibilitychange") && simulator.includes("stopSpeech()"));
check("first-gesture audio unlock", simulator.includes("unlockAudioOnce"));

if (failures) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nAll checks passed");
