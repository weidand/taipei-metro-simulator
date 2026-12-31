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
check("timetable config covers eight lines", timetable.TIMETABLE_ORDER.length === 8
  && ["BR","R","G","O","BL","Y","A","LB"].every((c) => timetable.TIMETABLE_CFG[c]));
// Airport Express timetable: ~15-min headway, A1->A13 about 38 min,
// stops only A1/A3/A8/A12/A13, switchable in the timetable page.
const aExp = timetable.TIMETABLE_CFG.Aexpress;
check("airport express timetable model (15-min headway, 38-min run)",
  aExp && aExp.peak[0] === 15 && aExp.off === 15 && aExp.late === 15
  && Object.keys(aExp.offsets).join(",") === "A1,A3,A8,A12,A13"
  && aExp.offsets.A13 - aExp.offsets.A1 >= 35 && aExp.offsets.A13 - aExp.offsets.A1 <= 39);
check("airport express timetable switch + five-language note",
  read("src/index.template.html").includes('id="tt-service"')
  && read("src/index.template.html").includes('data-service="express"')
  && read("src/js/timetable.js").includes("snapStationToService")
  && read("src/js/timetable.js").includes("CFG.Aexpress")
  && !read("src/js/data/i18n-translations.js").includes("未分直達車")
  && !read("src/js/data/i18n-translations.js").includes("do not separate Express")
  && (read("src/js/data/i18n-translations.js").match(/"ttService":/g) || []).length === 5);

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

// Network map: operator filter, legend highlight, pinch zoom, zoom i18n.
const routerMap = read("src/js/router-map.js");
const i18nJs = read("src/js/i18n.js");
for (const op of ["all", "taipei", "newtaipei", "taoyuan"]) {
  check(`operator filter ${op}`, template.includes(`data-operator-filter="${op}"`));
}
check("legend line filter buttons", (template.match(/data-line-filter=/g) || []).length === 11);
check("legend capsule cards with code badges", (template.match(/class="lg-code"/g) || []).length === 10
  && (template.match(/class="lg-dot"/g) || []).length === 11
  && css.includes(".map-legend{display:grid") && css.includes("repeat(2,1fr)"));
// Line badges: solid line colour + white code, no white ring/border
// (timetable line picker, fare dropdown, simulator route head, map
// legend dots and operator dots). Transfer-station white circles on
// the map / route strip are station symbols and stay untouched.
check("line badges have no white ring",
  css.includes("font-size:1.15rem;border:0;box-shadow:0 4px 16px")
  && css.includes(".route-head .bl-badge{display:grid;place-items:center;width:52px;height:52px;flex:none;border:0;")
  && !css.includes("border:3px solid #fff")
  && !css.includes("inset 0 0 0 2.5px")
  && !css.includes("inset 0 0 0 1.5px rgba(255,255,255"));
check("zoom level display", template.includes('id="map-zoom-level"'));
check("default map zoom is 100%", routerMap.includes("const defaultZoom=()=>100")
  && template.includes('id="map-zoom-level" aria-live="polite">100%'));
check("map centers on central area first open", routerMap.includes("centerMap"));
// First-open position must not depend on entry path: fixed px base width
// (not max(container,1050), which differed hidden vs shown and截断顶部),
// inner margin-centered when narrower than the widened desktop container,
// centering triggered on every first show, desktop anchor keeps top visible.
check("map base width fixed, not container-dependent",
  routerMap.includes("const baseWidth=()=>(window.innerWidth<=640)?900:1050")
  && !routerMap.includes("Math.max(scroller.clientWidth"));
check("map inner horizontally centered in container",
  css.includes(".map-inner{width:100%;margin:0 auto}"));
check("map centers on first show via any entry, keeps position after",
  routerMap.includes("onMapShown=()=>{ensureMapSvg();if(!mapCentered)centerMap(false);}")
  && routerMap.includes('if(name==="map"&&onMapShown)'));
check("desktop map anchor keeps top (Tamsui end) visible",
  routerMap.includes("scroller.clientHeight/2/scale+90")
  && routerMap.includes("inner.offsetLeft+w*860/1920"));
// Memory: the ~440-node network SVG must not be in the initial DOM.
// build.py lifts it out of the template into a JS string; router-map
// injects it on first map open and frees the string. Fare graph and
// timetable grid likewise initialise on first visit to their pages.
const builtBody = after.slice(after.indexOf("<body"), after.lastIndexOf("<script>"));
check("network SVG lazy: absent from initial DOM, present as JS string",
  !builtBody.includes('id="network-svg"')
  && after.includes("var NETWORK_SVG=")
  && routerMap.includes("inner.innerHTML=NETWORK_SVG")
  && routerMap.includes("NETWORK_SVG=null"));
check("initial DOM element count slimmed (no map nodes)",
  (builtBody.match(/<[a-zA-Z][^>]*>/g) || []).length < 500,
  String((builtBody.match(/<[a-zA-Z][^>]*>/g) || []).length));
check("fare graph + timetable lazy init on first page visit",
  read("src/js/fare.js").includes("function ensureFareGraph()")
  && read("src/js/fare.js").includes("__lazyInit=window.__lazyInit||{}).fare=initFare")
  && read("src/js/timetable.js").includes("__lazyInit=window.__lazyInit||{}).timetable=initTimetable")
  && routerMap.includes("window.__lazyInit[name]"));
check("pinch zoom handling", routerMap.includes("pinch") && routerMap.includes("pointers"));
// Pinch must work across the whole 70%-320% range on phones: px width from a
// base width (no %-width + min-width clamp), no width transition while
// pinching (anchor math would lag), midpoint anchor with pan, touch-action
// none + overscroll containment, pointercancel and iOS gesture guards.
check("pinch zoom px base width, no min-width clamp",
  routerMap.includes("baseWidth") && routerMap.includes('baseWidth()*zoom/100)+"px"')
  && !css.includes(".map-inner{min-width") && !css.includes("#map-view .map-inner{min-width"));
check("no width transition while pinching",
  !css.includes(".map-inner{width:100%;min-width:760px;transition")
  && css.includes(".map-inner.zoom-anim{transition:width")
  && routerMap.includes('inner.classList.remove("zoom-anim")'));
check("pinch midpoint anchor with pan",
  routerMap.includes("mx-pinch.mx") && routerMap.includes("(sl+cx-(panX||0))*f-cx"));
check("map touch-action none + overscroll contain",
  css.includes("touch-action:none") && css.includes("overscroll-behavior:contain")
  && css.includes("#map-view .map-inner,#map-view .map-inner svg{touch-action:none}"));
check("pointercancel + iOS gesture guard",
  routerMap.includes('"pointercancel"') && routerMap.includes("gesturestart")
  && routerMap.includes('e.type==="pointerup"'));
check("operator/line tagging by color", routerMap.includes("COLOR_LINE") && routerMap.includes("data-operator"));
// Transfer pills/labels carry every serving line/operator, so highlighting
// one line dims unrelated transfer stations instead of leaving them bright.
const transferGroups = [...template.matchAll(
  /<g class="transfer-station" data-station="([^"]+)" data-lines="([^"]+)" data-operators="([^"]+)">/g,
)].map((m) => ({ name: m[1], lines: m[2].split(" "), operators: m[3].split(" ") }));
const transferByName = new Map(transferGroups.map((g) => [g.name, g]));
const dimForLine = (name, code) => !transferByName.get(name)?.lines.includes(code);
const dimForOperator = (name, op) => !transferByName.get(name)?.operators.includes(op);
check("transfer stations tagged with serving lines/operators",
  transferGroups.length === 27
  && routerMap.includes('getAttribute("data-lines")')
  && routerMap.includes("!lines.includes(lineFilter)")
  && routerMap.includes("!operators.includes(opFilter)"));
check("highlighting G dims unrelated transfer stations, keeps G transfers bright",
  ["板橋", "頭前庄", "三重", "新北產業園區", "頂埔", "南港展覽館", "動物園", "景安", "十四張"]
    .every((name) => dimForLine(name, "G"))
  && ["中山", "北門", "西門", "中正紀念堂", "古亭", "大坪林", "七張", "南京復興", "松江南京"]
    .every((name) => !dimForLine(name, "G")));
check("operator filter dims transfer stations with no serving operator",
  dimForOperator("台北車站", "newtaipei") && dimForOperator("三重", "newtaipei")
  && !dimForOperator("板橋", "newtaipei") && dimForOperator("動物園", "newtaipei")
  && !dimForOperator("動物園", "taipei")
  && !dimForOperator("台北車站", "taoyuan") && dimForOperator("板橋", "taoyuan"));
// Clicking the selected operator again returns to "all"; "all" stays "all".
check("operator filter toggle back to all",
  routerMap.includes('opFilter=(op!=="all"&&opFilter===op)?"all":op'));
// Maokong Gondola is operated by Taipei Metro, not New Taipei Metro.
check("Maokong Gondola under Taipei operator filter",
  routerMap.includes('GONDOLA:"taipei"') && !routerMap.includes('GONDOLA:"newtaipei"')
  && template.includes('BR · R · G · O · BL · <span data-i18n="lnGondola">')
  && template.includes('<span class="map-op-codes">Y · LB · V · K</span>'));
check("aria-label i18n applied", i18nJs.includes("data-i18n-aria"));
check("station label halo", css.includes("paint-order:stroke"));
for (const lang of languages) {
  check(`${lang} has map filter/zoom keys`,
    ["zoomOut", "zoomReset", "zoomIn", "opAll", "opTaipei", "opNewTaipei", "opTaoyuan"]
      .every((key) => Boolean(i18n.I18N_D[lang][key])));
}

// Airport Express path + schematic map geometry.
check("Airport MRT has commuter and express paths", lines.LINES.A.paths.length === 2);
check("Airport Express stops A1/A3/A8/A12/A13 (east Taipei first, west airport last)",
  lines.LINES.A.paths[1][1].map((s) => s[0]).join(",") === "A1,A3,A8,A12,A13");
check("Airport commuter keeps A1-A13", lines.LINES.A.paths[0][1].length === 13);
for (const lang of languages) {
  check(`${lang} has express/commuter keys`,
    ["branchCommuter", "branchExpress"]
      .every((key) => Boolean(i18n.I18N_D[lang][key] || i18n.I18N_X[lang][key])));
}
const svg = template.slice(template.indexOf('<svg id="network-svg"'),
  template.indexOf("</svg>", template.indexOf('<svg id="network-svg"')));
let octilinear = true;
for (const m of svg.matchAll(/<polyline points="([^"]+)"/g)) {
  const pts = m[1].split(" ").map((q) => q.split(",").map(Number));
  for (let i = 1; i < pts.length; i++) {
    const dx = Math.abs(pts[i][0] - pts[i - 1][0]);
    const dy = Math.abs(pts[i][1] - pts[i - 1][1]);
    if (dx && dy && dx !== dy) octilinear = false;
  }
}
check("network map segments are horizontal/vertical/45-degree", octilinear);
check("no express dashed overlay on map", !svg.includes("stroke-dasharray"));
// Bannan must not be emphasised: same width (7) as other main lines, no pale
// halo polyline underneath; the wide click hit area stays fully transparent.
check("Bannan line not emphasised: width 7 like other main lines, no halo, hit area transparent",
  /<polyline points="[^"]+" fill="none" stroke="#0070bd" stroke-width="7"/.test(svg)
  && !svg.includes("#bfe0f5")
  && /id="map-bl-hit"[^>]*stroke="rgba\(0,112,189,0\)"/.test(svg));
check("Circular Line enters Jing'an without hook",
  svg.includes("640,2010 680,2050 720,2050") && !svg.includes("640,2050"));
check("Zhonghe-Xinlu south: diagonal from Guting turns into one vertical straight, Dingxi-Yongan-Jingan-Nanshijiao evenly spaced",
  svg.includes("810,1690 720,1780 720,1870 720,1960 720,2050 720,2140") && !svg.includes("720,1780 720,1960"));
check("Circular Line Shisizhang-Dapinglin single horizontal straight, avoids Jingmei",
  svg.includes("900,2050 990,2050 1170,2050") &&
  svg.includes("1026,1906 1098,1978 1170,2050") &&
  !svg.includes("1080,1960 1170,1960") && !svg.includes("1098,2050"));
check("Danhai LRT leaves Hongshulin horizontally",
  svg.includes("240,270 330,270 420,270") && !svg.includes("330,180"));
check("Sanchong hub: orange single 45-degree straight Daqiaotou-Sanchong, airport diagonal in / horizontal out",
  svg.includes("610,1230 550,1290 490,1350 430,1410 340,1500 230,1500 160,1570 90,1640 20,1710 -50,1780") &&
  svg.includes("230,1300 320,1300 430,1410 660,1410 720,1470") &&
  !svg.includes("430,1320 430,1410") && !svg.includes("320,1410 230,1500"));
check("Zhonghe-Xinlu Huilong branch single 45-degree straight, all stations collinear, no vertical segment",
  svg.includes("230,1500 160,1570 90,1640 20,1710 -50,1780") &&
  !svg.includes("140,1590 140,1680"));
check("Hongshulin label on left side of station pill",
  svg.includes('<text x="220" y="276.65"'));
check("Daqiaotou / Minquan W. Rd labels centred below pills, one baseline; Taipei Bridge label left of diagonal",
  svg.includes('<text x="536" y="1296.65" font-size="19" fill="#223" text-anchor="end">台北橋</text>') &&
  svg.includes('<text x="610" y="1259.2" font-size="19" font-weight="700" fill="#223" text-anchor="middle">大橋頭</text>') &&
  svg.includes('<text x="720" y="1259.2" font-size="19" font-weight="700" fill="#223" text-anchor="middle">民權西路</text>'));
check("Wenhu north/east inverted-U: top horizontal, 45-degree down to Huzhou, vertical to Nangang Exhibition Center",
  svg.includes("1620,1110 1620,1020 1620,930 1620,840 1530,750 1440,750 1350,750 1260,750 1170,750 1080,750 990,750 990,930 990,1110 990,1390"));
check("Wenhu Nanjing Fuxing-Zhongxiao Fuxing straight vertical",
  svg.includes("990,1110 990,1390 990,1470 990,1600 990,1690"));
check("Wenhu south single diagonal then horizontal to Zoo",
  svg.includes("990,1690 1080,1780 1170,1870 1260,1960 1350,2050 1440,2050 1530,2050 1620,2050"));
check("Circular Xinpu Minsheng 45-degree diagonal into Banqiao, no right-angle jog",
  svg.includes("230,1500 230,1600 320,1690") && !svg.includes("320,1650"));
check("Songshan-Xindian south: Guting-Wanlong-Jingmei-Dapinglin one continuous 45-degree diagonal (no horizontal Jingmei segment), Dapinglin to Xindian single diagonal straight",
  svg.includes("810,1690 882,1762 954,1834 1026,1906 1098,1978 1170,2050 1260,2140 1350,2230 1440,2320") &&
  svg.includes("1260,2140 1170,2140") &&
  !svg.includes("1026,1906 1098,1906"));
check("Zhonghe-Xinlu O badges at both termini (Huilong and Nanshijiao)",
  (svg.match(/fill="#f8b61c"\/><text[^>]*>O<\/text>/g) || []).length === 2);
check("central labels clear of lines: Beimen/Zhongshan above green, Ximen/Taipei Main below blue, Shuanglian right, Shandao Temple below",
  svg.includes('<text x="620" y="1368.65" font-size="19" font-weight="700" fill="#223" text-anchor="end">北門</text>') &&
  svg.includes('<text x="700" y="1368.65" font-size="19" font-weight="700" fill="#223" text-anchor="end">中山</text>') &&
  svg.includes('<text x="620" y="1504.65" font-size="19" font-weight="700" fill="#223" text-anchor="end">西門</text>') &&
  svg.includes('<text x="700" y="1504.65" font-size="19" font-weight="700" fill="#223" text-anchor="end">台北車站</text>') &&
  svg.includes('<text x="734" y="1316.65" font-size="19" fill="#223" text-anchor="start">雙連</text>') &&
  svg.includes('<text x="810" y="1499.2" font-size="19" fill="#223" text-anchor="middle">善導寺</text>'));
const transferLabels = ["台北車站", "板橋", "頂埔", "南港展覽館", "大坪林", "景安"];
for (const name of transferLabels) {
  const hits = [...svg.matchAll(new RegExp(`>${name}</text>`, "g"))].length;
  check(`transfer station ${name} drawn once`, hits === 1, String(hits));
}

// Branch switching follows the Bannan baseline: west = towards the last
// station (left end of the strip), east = towards the first (right end).
// Every path of a line must share that orientation on the common segment,
// so switching 主線↔新北投支線 / 小碧潭支線 / 迴龍·蘆洲 / 普通·直達
// never flips the strip or the travel direction.
const pathCodes = (line, i) => line.paths[i][1].map((s) => s[0]);
check("R branch oriented like main line (Guangci first, Xinbeitou last)",
  pathCodes(lines.LINES.R, 1)[0] === "R01" && pathCodes(lines.LINES.R, 1).at(-1) === "R22A");
check("G branch oriented like main line (Songshan first, Xiaobitan last)",
  pathCodes(lines.LINES.G, 1)[0] === "G19" && pathCodes(lines.LINES.G, 1).at(-1) === "G03A");
for (const code of ["R", "G", "O", "A"]) {
  const [a, b] = [pathCodes(lines.LINES[code], 0), pathCodes(lines.LINES[code], 1)];
  const commonA = a.filter((c) => b.includes(c)).join(",");
  const commonB = b.filter((c) => a.includes(c)).join(",");
  check(`${code} paths share common-segment orientation (branch switch keeps direction)`,
    commonA.length > 0 && commonA === commonB);
}
// Same-line branch switch keeps the current station and direction; a
// station unique to the old path falls back to the nearest shared station
// (Xinbeitou→Beitou, Xiaobitan→Qizhang, branch-only→Daqiaotou,
// commuter-only→nearest express stop) instead of jumping to the start.
const lineLoader = read("src/js/line-loader.js");
// All eight lines audited against the Bannan baseline: array first =
// east/south-east terminus (strip right, ▶), last = west/north-west
// terminus (strip left, ◀), for every path including branches.
const TERMINI = {
  BR: [["BR24", "BR01"]],
  R: [["R01", "R28"], ["R01", "R22A"]],
  G: [["G19", "G01"], ["G19", "G03A"]],
  O: [["O01", "O21"], ["O01", "O54"]],
  Y: [["Y07", "Y20"]],
  A: [["A1", "A13"], ["A1", "A13"]],
  LB: [["LB12", "LB01"]],
};
for (const [code, paths] of Object.entries(TERMINI)) {
  paths.forEach(([east, west], i) => {
    const codes = pathCodes(lines.LINES[code], i);
    check(`${code} path ${i} termini east=${east} (right) west=${west} (left)`,
      codes[0] === east && codes.at(-1) === west);
  });
}
check("BL termini east=BL23 (right) west=BL01 (left), the baseline",
  bannan.STATIONS[0].code === "BL23" && bannan.STATIONS.at(-1).code === "BL01");
check("branch switch preserves station and direction, nearest-shared fallback",
  lineLoader.includes("const sameLine=state.lineCode===code")
  && lineLoader.includes("state.direction=reversed?(prevDirection===\"west\"?\"east\":\"west\"):prevDirection")
  && lineLoader.includes("newCodes.indexOf(prevCodes[prevIndex])")
  && lineLoader.includes("prevIndex+d,prevIndex-d")
  && lineLoader.includes("state.enroute=false"));
check("desktop container widened to 1600px", css.includes("width:min(1600px") && css.includes(".home .intro{max-width:900px"));
check("route strip stations evenly fill width, line ends at first/last dot centres (no tail)",
  css.includes(".route-track{position:relative;display:flex;width:100%;min-width:calc(var(--route-count,12)*62px + 52px)")
  && css.includes("left:calc(26px + (100% - 52px)/(var(--route-count,12)*2));right:calc(26px + (100% - 52px)/(var(--route-count,12)*2))")
  && css.includes(".route-station{position:relative;flex:1 1 0;min-width:0")
  && css.includes(".route-track{min-width:calc(var(--route-count,12)*74px + 52px)")
  && read("src/js/simulator.js").includes('els.routeTrack.style.setProperty("--route-count",STATIONS.length)'));
// Standalone indexable timetable page (timetable.html), built by build.py
// from src/timetable.template.html + the timetable section extracted from
// the index template + the timetable JS subset (no copied logic/data).
{
  const ttBefore = read("timetable.html");
  execFileSync("python3", ["build.py"], { stdio: "pipe" });
  const tt = read("timetable.html");
  check("timetable.html matches src/ build", ttBefore === tt, "run python3 build.py and commit the result");
  check("timetable.html generated-file notice, no placeholders",
    tt.includes("Generated from src/ by build.py")
    && !tt.includes("__APP_CSS__") && !tt.includes("__APP_JS__") && !tt.includes("__TT_SECTION__"));
  check("timetable.html SEO head (title/canonical/OG/JSON-LD)",
    tt.includes("<title>台北捷運時刻表查詢｜捷運時刻表首末班與下一班｜北捷播報站</title>")
    && tt.includes('<link rel="canonical" href="https://tpmetro.cc.cd/timetable.html">')
    && tt.includes('property="og:title" content="台北捷運時刻表查詢｜捷運時刻表首末班與下一班｜北捷播報站"')
    && tt.includes('name="keywords" content="時刻表,台北捷運時刻表,北捷時刻表,捷運時刻表,')
    && tt.includes('name="description" content="時刻表查詢：台北捷運時刻表與捷運時刻表，')
    && !tt.includes("<h1>台北捷運時刻表</h1>") && !tt.includes("捷運時刻表查詢：文湖線")
    && tt.includes('"@type":"WebApplication"') && tt.includes('"name":"台北捷運時刻表"'));
  check("timetable.html usable controls + brand/home/map/fare links",
    tt.includes('id="timetable-view"') && !tt.includes('id="timetable-view" hidden')
    && tt.includes('id="tt-lines"') && tt.includes('id="tt-grid"')
    && tt.includes('href="./"') && tt.includes('href="./#/map"') && tt.includes('href="./#/fare"'));
  check("timetable.html reuses timetable logic/data modules",
    tt.includes("TIMETABLE_CFG") && tt.includes("Aexpress") && tt.includes("__docTitles"));
  check("copyright year 2026-2027 dynamic, running-days cross-year",
    after.includes("© 2026–2027 微淡.") && tt.includes("© 2026–2027 微淡.")
    && read("feedback.html").includes("© 2026–2027 微淡.")
    && read("LICENSE").includes("Copyright (c) 2026-2027")
    && read("src/js/i18n.js").includes('new Date().getFullYear()')
    && read("src/js/i18n.js").includes("new Date(2026,11,31)"));
  check("standalone timetable page launched: in sitemap, homepage footer links it",
    read("sitemap.xml").includes("<loc>https://tpmetro.cc.cd/timetable.html</loc>")
    && after.includes('class="sf-footlinks"><a href="timetable.html">台北捷運時刻表</a>'));
  check("footer support block restored with feedback only, timetable stays in footlinks",
    after.includes('<h4 data-i18n="footSupport">項目支持</h4><a class="sf-btn" href="feedback.html">')
    && after.includes('<span data-i18n="footFeedback">意見反饋</span>')
    && after.includes('class="sf-footlinks"><a href="timetable.html">台北捷運時刻表</a></div>')
    && (after.match(/data-i18n="footFeedback"/g) || []).length === 1
    && (after.match(/data-i18n="footSupport"/g) || []).length === 1);
}
if (failures) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("\nAll checks passed");
