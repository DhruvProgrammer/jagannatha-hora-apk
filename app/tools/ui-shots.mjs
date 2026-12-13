// Captures phone-viewport screenshots of every tab over CDP, and reports any
// console errors / page exceptions. Used to verify the UI that ships in the APK.
//   node app/tools/ui-shots.mjs [cdpPort]
import { writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const require = createRequire(join(ROOT, "package.json"));
let WebSocket;
for (const p of ["ws", "./node_modules/rea-agents/node_modules/ws"]) {
  try { WebSocket = require(p); break; } catch (e) { /* try next */ }
}
if (!WebSocket) throw new Error("ws module not found (run setup-rea.sh)");
const PORT = Number(process.argv[2] || 9222);
const OUT = join(ROOT, "verification");
mkdirSync(OUT, { recursive: true });

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = list.find((t) => t.type === "page" && t.url.includes("8080"));
if (!page) throw new Error("app page not found in CDP target list");

const ws = new WebSocket(page.webSocketDebuggerUrl, { perMessageDeflate: false });
await new Promise((res, rej) => { ws.once("open", res); ws.once("error", rej); });

let id = 0;
const pending = new Map();
const problems = [];
ws.on("message", (raw) => {
  const m = JSON.parse(raw.toString());
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === "Runtime.exceptionThrown") {
    problems.push("EXCEPTION: " + JSON.stringify(m.params.exceptionDetails?.exception?.description || m.params).slice(0, 300));
  }
  if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(m.params.type)) {
    problems.push(m.params.type.toUpperCase() + ": " + m.params.args.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 300));
  }
});
const send = (method, params = {}) => new Promise((res) => {
  const n = ++id; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params }));
});
const evaluate = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) problems.push("EVAL: " + JSON.stringify(r.result.exceptionDetails).slice(0, 200));
  return r.result?.result?.value;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await send("Runtime.enable");
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 412, height: 915, deviceScaleFactor: 2, mobile: true });
await send("Page.reload", { ignoreCache: false });
await sleep(3500);

const boot = await evaluate("({boot: document.getElementById('bootMsg').textContent, hidden: document.getElementById('boot').classList.contains('hidden'), cities: (window.CITIES_RAW||'').split('\\n').length, lagna: document.querySelector('#summaryCard .chip')?.textContent})");
console.log("boot state:", JSON.stringify(boot));

async function shot(name) {
  const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  if (!r.result?.data) { console.log("no screenshot for", name); return; }
  writeFileSync(join(OUT, `ui-${name}.png`), Buffer.from(r.result.data, "base64"));
  console.log("saved ui-" + name + ".png");
}

const tabs = ["chart", "planets", "dasha", "ashtakavarga", "panchanga", "more"];
for (const t of tabs) {
  await evaluate(`document.querySelector('.tab[data-page="${t}"]').click(); window.scrollTo(0,0); 1`);
  await sleep(700);
  await shot(t);
}

// south indian chart style
await evaluate(`document.querySelector('.tab[data-page="chart"]').click(); document.querySelector('.seg-btn[data-style="south"]').click(); 1`);
await sleep(600);
await shot("south");

// navamsa
await evaluate(`(()=>{const s=document.getElementById('vargaSelect'); s.value='9'; s.dispatchEvent(new Event('change')); window.scrollTo(0,0);})(); 1`);
await sleep(600);
await shot("navamsa");

// birth sheet + place search
await evaluate(`document.querySelector('.seg-btn[data-style="north"]').click(); document.getElementById('btnEdit').click(); 1`);
await sleep(600);
await evaluate(`(()=>{const f=document.getElementById('fPlace'); f.value='porba'; f.dispatchEvent(new Event('input'));})(); 1`);
await sleep(700);
await shot("birth-sheet");
const places = await evaluate("document.querySelectorAll('#placeResults .place').length");
console.log("place search hits for 'porba':", places);
await evaluate(`document.querySelector('#placeResults .place')?.click(); document.getElementById('btnCloseSheet').click(); 1`);

// dasha expanded
await evaluate(`document.querySelector('.tab[data-page="dasha"]').click(); document.querySelector('#dashaList .drow .dhead').click(); window.scrollTo(0,0); 1`);
await sleep(700);
await shot("dasha-open");

// yogini dasha system
await evaluate(`document.querySelector('.seg-btn[data-system="yogini"]').click(); window.scrollTo(0,0); 1`);
await sleep(700);
await shot("yogini");
const yoginiFacts = await evaluate(`({
  title: document.getElementById('dashaTitle').textContent.replace(/\\s+/g,' ').trim(),
  periods: document.querySelectorAll('#dashaList .drow').length,
  now: document.querySelector('#dashaNow .now-grid')?.textContent.replace(/\\s+/g,' ').trim()
})`);
console.log("yogini:", JSON.stringify(yoginiFacts));
await evaluate(`document.querySelector('.seg-btn[data-system="ashtottari"]').click(); window.scrollTo(0,0); 1`);
await sleep(700);
await shot("ashtottari");
const ashFacts = await evaluate(`({
  title: document.getElementById('dashaTitle').textContent.replace(/\\s+/g,' ').trim(),
  periods: document.querySelectorAll('#dashaList .drow').length,
  now: document.querySelector('#dashaNow .now-grid')?.textContent.replace(/\\s+/g,' ').trim()
})`);
console.log("ashtottari:", JSON.stringify(ashFacts));
await evaluate(`document.querySelector('.seg-btn[data-system="vimshottari"]').click(); 1`);

// ashtakavarga: switch BAV planet + true node
await evaluate(`document.querySelector('.tab[data-page="ashtakavarga"]').click(); document.querySelector('.seg-btn[data-bav="Sa"]').click(); window.scrollTo(0,0); 1`);
await sleep(700);
await shot("ashtakavarga-saturn");
const avFacts = await evaluate(`({
  savCells: document.querySelectorAll('#savRow .av-cell').length,
  savTotal: [...document.querySelectorAll('#savRow .av-cell b')].reduce((a,b)=>a+ +b.textContent,0),
  bavRows: document.querySelectorAll('#bavGrid .av-table tbody tr').length,
  bavCols: document.querySelectorAll('#bavGrid .av-table thead th').length,
  bavFoot: [...document.querySelectorAll('#bavGrid .av-table tfoot td')].map(x=>x.textContent).join('/'),
  planets: document.querySelectorAll('#bavPick .seg-btn').length
})`);
console.log("ashtakavarga:", JSON.stringify(avFacts));

await evaluate(`document.querySelector('.tab[data-page="more"]').click(); (()=>{const s=document.getElementById('nodeSelect'); s.value='true'; s.dispatchEvent(new Event('change'));})(); 1`);
await sleep(900);
const nodeFact = await evaluate(`document.querySelector('#planetTable .prow:nth-child(9)')?.textContent.replace(/\\s+/g,' ').trim()`);
console.log("true-node Rahu row:", nodeFact);
await evaluate(`(()=>{const s=document.getElementById('nodeSelect'); s.value='mean'; s.dispatchEvent(new Event('change'));})(); 1`);
await sleep(600);

const facts = await evaluate(`({
  planets: document.querySelectorAll('#planetTable .prow').length,
  dashas: document.querySelectorAll('#dashaList .drow').length,
  vargas: document.querySelectorAll('#vargaStrip .vcell').length,
  panchanga: document.querySelectorAll('#panchangaGrid .pcell').length,
  ephemeris: document.getElementById('ephemerisInfo').textContent,
  now: document.querySelector('#dashaNow .now-grid')?.textContent.replace(/\\s+/g,' ').trim()
})`);
console.log("rendered:", JSON.stringify(facts, null, 1));
console.log(problems.length ? "CONSOLE PROBLEMS:\n" + problems.join("\n") : "NO CONSOLE ERRORS");
ws.close();
process.exit(problems.some((p) => p.startsWith("EXCEPTION")) ? 1 : 0);
