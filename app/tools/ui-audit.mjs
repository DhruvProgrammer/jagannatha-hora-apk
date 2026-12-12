// UI audit: drives the app in headless Chrome over CDP and checks objective
// quality signals - console errors, horizontal overflow, tiny text, small tap
// targets, WCAG contrast, duplicate ids, overflowing containers.
//   node app/tools/ui-audit.mjs [cdpPort] [appUrl]
import { createRequire } from "node:module";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const require = createRequire(join(ROOT, "package.json"));
let WebSocket;
for (const p of ["ws", "./node_modules/rea-agents/node_modules/ws"]) {
  try { WebSocket = require(p); break; } catch (e) { /* try next */ }
}
if (!WebSocket) throw new Error("ws module not found (run npm ci)");

const PORT = Number(process.argv[2] || 9222);
const APP = process.argv[3] || "http://127.0.0.1:8080";
const WIDTH = Number(process.argv[4] || 412);
const HEIGHT = WIDTH > 400 ? 915 : 800;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = list.find((t) => t.type === "page");
if (!page) throw new Error("no page target on the CDP endpoint");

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
  if (r.result?.exceptionDetails) return { __error: r.result.exceptionDetails.text };
  return r.result?.result?.value;
};

await send("Runtime.enable");
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: 2, mobile: true });
await send("Page.navigate", { url: APP });
await sleep(1200);
for (let i = 0; i < 40; i++) {
  const ready = await evaluate("!!document.getElementById('boot') && document.getElementById('boot').classList.contains('hidden')");
  if (ready === true) break;
  await sleep(500);
}
const boot = await evaluate("({msg: document.getElementById('bootMsg')?.textContent, hidden: document.getElementById('boot')?.classList.contains('hidden')})");
console.log("boot:", JSON.stringify(boot));

const AUDIT = String.raw`(() => {
  const out = {};
  const vw = window.innerWidth;
  out.viewport = vw + "x" + window.innerHeight;
  out.horizontalOverflow = Math.max(0, document.documentElement.scrollWidth - vw);

  const sig = (el) => el.tagName.toLowerCase()
    + (el.id ? "#" + el.id : "")
    + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "");

  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== "hidden" && cs.display !== "none" && cs.opacity !== "0";
  };

  // 1. text smaller than 10px
  const smallText = [];
  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el)) continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasText) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < 10) smallText.push({ el: sig(el), fs, text: el.textContent.trim().slice(0, 30) });
  }
  out.smallText = smallText.slice(0, 15);

  // 2. tap targets under 40px tall
  const smallTargets = [];
  for (const el of document.querySelectorAll("button, input, select, a[href], [role=button]")) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.height < 40) smallTargets.push({ el: sig(el), h: Math.round(r.height) });
  }
  out.smallTargets = smallTargets.slice(0, 15);

  // 3. WCAG contrast for text
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const [r, g, b, a = 1] = m[1].split(",").map(Number);
    return { r, g, b, a };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const bgOf = (el) => {
    const stack = [];
    for (let n = el; n; n = n.parentElement) {
      const cs = getComputedStyle(n);
      let c = parse(cs.backgroundColor);
      if (!c || c.a === 0) {
        // gradients leave backgroundColor transparent - approximate with the
        // first colour stop, then composite it over what is behind it
        if (cs.backgroundImage && cs.backgroundImage.includes("gradient")) {
          const m = cs.backgroundImage.match(/rgba?\([^)]+\)/);
          c = m ? parse(m[0]) : null;
        }
      }
      if (!c) continue;
      stack.push(c);
      if (c.a >= 1) break;
    }
    let out = { r: 11, g: 13, b: 20 };
    for (let i = stack.length - 1; i >= 0; i--) {
      const c = stack[i];
      out = { r: c.r * c.a + out.r * (1 - c.a), g: c.g * c.a + out.g * (1 - c.a), b: c.b * c.a + out.b * (1 - c.a) };
    }
    return out;
  };
  const low = [];
  const seen = new Set();
  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el)) continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasText) continue;
    const cs = getComputedStyle(el);
    const fg = parse(cs.color);
    if (!fg) continue;
    const bg = bgOf(el);
    const L1 = lum(fg), L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    const need = large ? 3 : 4.5;
    const key = sig(el) + "|" + cs.color;
    if (ratio < need && !seen.has(key)) {
      seen.add(key);
      low.push({ el: sig(el), ratio: +ratio.toFixed(2), need, fs: size, text: el.textContent.trim().slice(0, 25) });
    }
  }
  out.lowContrast = low.sort((a, b) => a.ratio - b.ratio).slice(0, 15);

  // 4. duplicate ids
  const ids = {};
  for (const el of document.querySelectorAll("[id]")) ids[el.id] = (ids[el.id] || 0) + 1;
  out.duplicateIds = Object.keys(ids).filter((k) => ids[k] > 1);

  // 5. containers that overflow horizontally without being scrollable
  const overflow = [];
  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.overflowX === "auto" || cs.overflowX === "scroll") continue;
    if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) {
      overflow.push({ el: sig(el), scroll: el.scrollWidth, client: el.clientWidth });
    }
  }
  out.containerOverflow = overflow.slice(0, 10);
  return out;
})()`;

const tabAudits = {};
const tabs = ["chart", "planets", "dasha", "ashtakavarga", "panchanga", "more"];
for (const t of tabs) {
  await evaluate(`document.querySelector('.tab[data-page="${t}"]').click(); window.scrollTo(0, 0); 1`);
  await sleep(600);
  tabAudits[t] = await evaluate(AUDIT);
}

// birth sheet
await evaluate(`document.querySelector('.tab[data-page="chart"]').click(); document.getElementById('btnEdit').click(); 1`);
await sleep(500);
tabAudits["birth-sheet"] = await evaluate(AUDIT);
await evaluate(`document.getElementById('btnCloseSheet').click(); 1`);

let hard = 0;
const report = (name, a) => {
  if (!a || a.__error) { console.log(name, "AUDIT ERROR", a && a.__error); hard++; return; }
  const issues = [];
  if (a.horizontalOverflow > 0) issues.push(`horizontal overflow ${a.horizontalOverflow}px`);
  if (a.smallText.length) issues.push(`${a.smallText.length} tiny text`);
  if (a.smallTargets.length) issues.push(`${a.smallTargets.length} small tap targets`);
  if (a.lowContrast.length) issues.push(`${a.lowContrast.length} low-contrast text`);
  if (a.duplicateIds.length) issues.push(`duplicate ids: ${a.duplicateIds.join(", ")}`);
  if (a.containerOverflow.length) issues.push(`${a.containerOverflow.length} overflowing containers`);
  console.log(`\n[${name}] ${issues.length ? issues.join(" | ") : "clean"}`);
  if (a.smallText.length) console.log("  tiny text:", a.smallText.map((x) => `${x.el} ${x.fs}px "${x.text}"`).join("\n             "));
  if (a.smallTargets.length) console.log("  small targets:", a.smallTargets.map((x) => `${x.el} ${x.h}px`).join(", "));
  if (a.lowContrast.length) console.log("  low contrast:", a.lowContrast.map((x) => `${x.ratio}:1 (need ${x.need}) ${x.el} "${x.text}"`).join("\n                 "));
  if (a.containerOverflow.length) console.log("  overflow:", a.containerOverflow.map((x) => `${x.el} ${x.scroll}>${x.client}`).join(", "));
  if (a.horizontalOverflow > 0 || a.duplicateIds.length) hard++;
};
for (const [name, a] of Object.entries(tabAudits)) report(name, a);

console.log("\nconsole problems:", problems.length ? "\n  " + problems.join("\n  ") : "none");
ws.close();
process.exit(hard > 0 || problems.some((p) => p.startsWith("EXCEPTION")) ? 1 : 0);
