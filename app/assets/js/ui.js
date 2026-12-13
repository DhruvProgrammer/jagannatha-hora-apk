/* Hora UI — renders charts, tables and timelines from the Vedic engine. */
(function () {
  "use strict";
  const V = window.Vedic;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const STORE_KEY = "hora.charts.v1";
  const LAST_KEY = "hora.last.v1";
  const memoryStore = {};
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return memoryStore[k] ?? null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { memoryStore[k] = v; } }
  };

  const SAMPLE = {
    name: "Sample chart", year: 1990, month: 8, day: 15, hour: 10, minute: 30, second: 0,
    lat: 19.076, lon: 72.8777, tzHours: 5.5, place: "Mumbai, IN", tzName: "Asia/Kolkata"
  };

  const state = { chart: null, style: "north", varga: 1, input: { ...SAMPLE }, cities: [], openDasha: null,
                  dashaSystem: "vimshottari", bavPlanet: "Su" };

  /* ---------------------------------------------------------- cities --- */
  function loadCities() {
    const raw = window.CITIES_RAW || "";
    const out = [];
    for (const line of raw.split("\n")) {
      if (!line) continue;
      const p = line.split("|");
      if (p.length < 5) continue;
      out.push({ n: p[0], c: p[1], la: +p[2], lo: +p[3], tz: p[4], k: p[0].toLowerCase() });
    }
    state.cities = out;
  }

  function searchCities(q) {
    q = q.trim().toLowerCase();
    if (q.length < 2) return [];
    const pre = [], sub = [];
    for (const c of state.cities) {
      const i = c.k.indexOf(q);
      if (i === 0) { pre.push(c); if (pre.length >= 30) break; }
      else if (i > 0 && sub.length < 30) sub.push(c);
    }
    return pre.concat(sub).slice(0, 30);
  }

  /** Offset in hours for an IANA zone at a given instant (DST-aware). */
  function zoneOffset(tzName, utcMs) {
    try {
      const dtf = new Intl.DateTimeFormat("en-US", {
        timeZone: tzName, hour12: false, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit"
      });
      const parts = {};
      for (const p of dtf.formatToParts(new Date(utcMs))) if (p.type !== "literal") parts[p.type] = p.value;
      let h = +parts.hour; if (h === 24) h = 0;
      const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, h, +parts.minute, +parts.second);
      return (asUtc - Math.floor(utcMs / 1000) * 1000) / 3600000;
    } catch (e) { return null; }
  }

  function resolveTz(inp) {
    if (!inp.tzName) return inp.tzHours;
    const guess = Date.UTC(inp.year, inp.month - 1, inp.day, inp.hour, inp.minute || 0, inp.second || 0);
    let off = zoneOffset(inp.tzName, guess);
    if (off == null) return inp.tzHours;
    const off2 = zoneOffset(inp.tzName, guess - off * 3600000);
    return off2 == null ? off : off2;
  }

  const fmtOffset = (h) => {
    const s = h < 0 ? "−" : "+";
    const a = Math.abs(h);
    const hh = Math.floor(a), mm = Math.round((a - hh) * 60);
    return `UTC${s}${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  };

  /* ------------------------------------------------------ chart svg --- */
  const NORTH_ANCHOR = [
    [150, 62], [78, 32], [30, 80], [62, 150], [30, 220], [78, 268],
    [150, 238], [222, 268], [270, 220], [238, 150], [270, 80], [222, 32]
  ];
  const NORTH_SIGN = [
    [150, 14], [58, 13], [13, 58], [14, 150], [13, 242], [58, 287],
    [150, 287], [242, 287], [287, 242], [286, 150], [287, 58], [242, 13]
  ];
  const SOUTH_CELL = { 11: [0, 0], 0: [0, 1], 1: [0, 2], 2: [0, 3], 3: [1, 3], 4: [2, 3], 5: [3, 3], 6: [3, 2], 7: [3, 1], 8: [3, 0], 9: [2, 0], 10: [1, 0] };

  function planetLines(list, cx, cy, opts) {
    const o = opts || {};
    const size = list.length > 5 ? 10.5 : list.length > 3 ? 11.5 : 13;
    const lh = size + 2.2;
    const startY = cy - ((list.length - 1) * lh) / 2 + (o.dy || 0);
    return list.map((b, i) => {
      const label = b.ab + (b.retro ? "ʀ" : "");
      return `<text class="cg-pl" x="${cx}" y="${startY + i * lh}" text-anchor="middle" fill="${b.color}" font-size="${size}">${label}</text>`;
    }).join("");
  }

  function chartSVG(chart, vargaN, style) {
    const lagnaSign = vargaN === 1 ? chart.ascSign : V.vargaSign(chart.ascSid, vargaN);
    const items = chart.bodies.map((b) => ({
      ab: b.ab, color: b.color, retro: b.retro, key: b.key,
      sign: vargaN === 1 ? b.sign : b.vargas[vargaN]
    }));
    const S = 300, P = 12, T = (x) => x + P;
    let g = "";

    if (style === "north") {
      const byHouse = Array.from({ length: 12 }, () => []);
      for (const it of items) byHouse[(it.sign - lagnaSign + 12) % 12].push(it);
      g += `<rect class="cg-outer" x="${T(0)}" y="${T(0)}" width="${S}" height="${S}" rx="2"/>`;
      g += `<path class="cg-line" d="M${T(150)} ${T(0)} L${T(300)} ${T(150)} L${T(150)} ${T(300)} L${T(0)} ${T(150)} Z"/>`;
      g += `<path class="cg-line" d="M${T(0)} ${T(0)} L${T(300)} ${T(300)} M${T(300)} ${T(0)} L${T(0)} ${T(300)}"/>`;
      for (let h = 0; h < 12; h++) {
        const signIdx = (lagnaSign + h) % 12;
        const [sx, sy] = NORTH_SIGN[h], [ax, ay] = NORTH_ANCHOR[h];
        g += `<text class="cg-sign" x="${T(sx)}" y="${T(sy)}" text-anchor="middle">${signIdx + 1}</text>`;
        if (h === 0) g += `<text class="cg-lagna-t" x="${T(sx)}" y="${T(sy + 17)}" text-anchor="middle">As</text>`;
        g += planetLines(byHouse[h], T(ax), T(ay));
      }
    } else {
      const bySign = Array.from({ length: 12 }, () => []);
      for (const it of items) bySign[it.sign].push(it);
      const c = S / 4;
      for (let i = 0; i <= 4; i++) {
        g += `<line class="cg-line" x1="${T(0)}" y1="${T(i * c)}" x2="${T(S)}" y2="${T(i * c)}"/>`;
        g += `<line class="cg-line" x1="${T(i * c)}" y1="${T(0)}" x2="${T(i * c)}" y2="${T(S)}"/>`;
      }
      g += `<rect class="cg-outer" x="${T(0)}" y="${T(0)}" width="${S}" height="${S}" rx="2"/>`;
      g += `<rect x="${T(c)}" y="${T(c)}" width="${2 * c}" height="${2 * c}" fill="rgba(10,9,24,.72)" stroke="none"/>`;
      const v = V.VARGAS.find((x) => x.n === vargaN);
      g += `<text class="cg-center-t" x="${T(150)}" y="${T(138)}" text-anchor="middle">${esc(v ? v.sa : "D-" + vargaN)}</text>`;
      g += `<text class="cg-center-s" x="${T(150)}" y="${T(155)}" text-anchor="middle">${esc(v ? v.name : "")}</text>`;
      g += `<text class="cg-center-s" x="${T(150)}" y="${T(174)}" text-anchor="middle">Lagna ${V.SIGNS[lagnaSign].ab}</text>`;
      for (let s = 0; s < 12; s++) {
        const [r, col] = SOUTH_CELL[s];
        const x = col * c, y = r * c;
        g += `<text class="cg-sign" x="${T(x + 5)}" y="${T(y + 13)}">${V.SIGNS[s].ab}</text>`;
        if (s === lagnaSign) {
          g += `<path class="cg-lagna" d="M${T(x + 2)} ${T(y + c - 2)} L${T(x + 16)} ${T(y + c - 2)}" />`;
          g += `<text class="cg-sign" x="${T(x + c - 5)}" y="${T(y + 13)}" text-anchor="end" fill="#f2d089">As</text>`;
        }
        g += planetLines(bySign[s], T(x + c / 2), T(y + c / 2 + 6));
      }
    }
    return `<svg viewBox="0 0 ${S + 2 * P} ${S + 2 * P}" role="img" aria-label="chart">${g}</svg>`;
  }

  /* --------------------------------------------------------- render --- */
  function render() {
    const c = state.chart;
    if (!c) return;
    renderSummary(); renderChart(); renderStrip(); renderPlanets(); renderDasha();
    renderAshtakavarga(); renderPanchanga(); renderJaimini(); renderSpecialLagnas(); renderSaved();
  }

  function renderSummary() {
    const c = state.chart, i = c.input;
    const t = `${String(i.hour).padStart(2, "0")}:${String(i.minute).padStart(2, "0")}${i.second ? ":" + String(i.second).padStart(2, "0") : ""}`;
    const dateStr = `${String(i.day).padStart(2, "0")} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][i.month - 1]} ${i.year}`;
    $("chartSubtitle").textContent = `${dateStr} · ${t} · ${i.place || "—"}`;
    const moon = c.bodies.find((b) => b.key === "Mo"), sun = c.bodies.find((b) => b.key === "Su");
    $("summaryCard").innerHTML =
      `<div class="who">${esc(i.name || "Untitled chart")}</div>
       <div class="when">${dateStr} · ${t} · ${fmtOffset(i.tzHours)}<br>${esc(i.place || "Manual coordinates")} · ${Math.abs(i.lat).toFixed(3)}°${i.lat >= 0 ? "N" : "S"} ${Math.abs(i.lon).toFixed(3)}°${i.lon >= 0 ? "E" : "W"}</div>
       <div class="chips">
         <span class="chip">Lagna ${V.SIGNS[c.ascSign].en} ${V.dms(c.ascSid % 30, false)}</span>
         <span class="chip">Moon ${V.SIGNS[moon.sign].ab} · ${moon.nakshatra}</span>
         <span class="chip">Sun ${V.SIGNS[sun.sign].ab} ${V.dms(sun.degInSign, false)}</span>
         <span class="chip dim">${esc(c.ayanamsaName)} ${V.dms(c.ayanamsa, false)}</span>
       </div>`;
  }

  function renderChart() {
    const v = V.VARGAS.find((x) => x.n === state.varga) || V.VARGAS[0];
    $("vargaTitle").textContent = `${v.name} · ${v.sa}`;
    $("vargaUse").textContent = v.use;
    $("chartWrap").innerHTML = chartSVG(state.chart, state.varga, state.style);
    $("chartLegend").innerHTML = state.chart.bodies
      .map((b) => `<span><i style="color:${b.color}">${b.ab}</i>${esc(b.name)}</span>`).join("");
  }

  function renderStrip() {
    const asc = state.chart.ascSid;
    $("vargaStrip").innerHTML = V.VARGAS.map((v) => {
      const s = V.vargaSign(asc, v.n);
      return `<div class="vcell${v.n === state.varga ? " active" : ""}" data-v="${v.n}"><b>${v.sa}</b><span>${V.SIGNS[s].ab}</span></div>`;
    }).join("");
    for (const n of $("vargaStrip").querySelectorAll(".vcell")) {
      n.onclick = () => { state.varga = +n.dataset.v; $("vargaSelect").value = String(state.varga); renderChart(); renderStrip(); };
    }
  }

  function renderPlanets() {
    const c = state.chart;
    $("planetsHint").textContent = `${c.ayanamsaName} · sidereal`;
    $("planetTable").innerHTML = c.bodies.map((b) => {
      const badge = b.retro ? '<span class="badge r">R</span>' : "";
      const dg = b.dignity === "Exalted" ? '<span class="badge ex">EX</span>'
        : b.dignity === "Debilitated" ? '<span class="badge de">DB</span>'
        : b.dignity === "Own sign" ? '<span class="badge own">OWN</span>'
        : b.dignity === "Moolatrikona" ? '<span class="badge own">MT</span>' : "";
      return `<div class="prow" data-k="${b.key}">
        <div class="pglyph" style="color:${b.color}">${b.glyph}</div>
        <div><div class="pname">${esc(b.name)}${badge}${dg}</div><div class="pmeta">House ${b.house} · ${esc(V.SIGNS[b.sign].sa)}</div></div>
        <div><div class="pdeg">${V.dms(b.degInSign)}</div><div class="psign">${V.SIGNS[b.sign].en}</div></div>
        <div class="pnak">${esc(b.nakshatra)}<br><span style="color:var(--faint)">pada ${b.pada} · ${b.nakLord}</span></div>
      </div>`;
    }).join("");
    for (const row of $("planetTable").querySelectorAll(".prow")) row.onclick = () => showBody(row.dataset.k);

    const counts = new Map();
    for (const b of c.bodies) {
      if (!counts.has(b.nakIndex)) counts.set(b.nakIndex, []);
      counts.get(b.nakIndex).push(b.ab);
    }
    const rows = [...counts.entries()].sort((a, b) => a[0] - b[0]);
    $("nakList").innerHTML = rows.map(([idx, list]) => {
      const nk = V.NAKSHATRAS[idx];
      return `<div class="nak-row"><span class="nm">${esc(nk.name)}</span>
        <span class="nak-bar"><i style="width:${Math.min(100, list.length * 25)}%"></i></span>
        <span class="who">${list.join(" ")}</span></div>`;
    }).join("");

    $("upagrahaGrid").innerHTML = (c.upagrahas || []).map((u) =>
      `<div class="pcell"><small>${esc(u.name)}</small><b>${V.SIGNS[u.sign].ab} ${V.dms(u.degInSign, false)}</b>${u.part ? `<em>part ${u.part} of 8</em>` : ""}</div>`).join("");
  }

  function showBody(key) {
    const b = state.chart.bodies.find((x) => x.key === key);
    if (!b) return;
    const lines = V.VARGAS.map((v) => `${v.sa} ${V.SIGNS[b.vargas[v.n]].ab}`).join("  ·  ");
    toast(`${b.name}: ${V.SIGNS[b.sign].en} ${V.dms(b.degInSign)} · ${b.nakshatra} pada ${b.pada}`);
    const card = $("vargaStripCard");
    card.querySelector(".card-title").innerHTML = `${esc(b.name)} in each varga <span class="hint">tap a cell to open</span>`;
    $("vargaStrip").innerHTML = V.VARGAS.map((v) =>
      `<div class="vcell${v.n === state.varga ? " active" : ""}" data-v="${v.n}"><b>${v.sa}</b><span>${V.SIGNS[b.vargas[v.n]].ab}</span></div>`).join("");
    for (const n of $("vargaStrip").querySelectorAll(".vcell")) {
      n.onclick = () => { state.varga = +n.dataset.v; $("vargaSelect").value = String(state.varga); renderChart(); showBody(key); };
    }
    void lines;
  }

  function renderDasha() {
    const c = state.chart;
    const nowJd = V.julianDayUT(...(() => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours() + d.getMinutes() / 60, -d.getTimezoneOffset() / 60]; })());
    const yogini = state.dashaSystem === "yogini";
    const ashtottari = state.dashaSystem === "ashtottari";
    const moon = c.bodies.find((b) => b.key === "Mo");
    const dasha = yogini ? V.yoginiDasha(moon.lon, c.jd)
      : ashtottari ? V.ashtottariDasha(moon.lon, c.jd) : c.dasha;
    const cur = V.findCurrentDasha({ dasha }, nowJd);
    const nameOf = (k) => (V.PLANETS.find((p) => p.key === k) || {}).name || k;
    const labelOf = (p) => yogini && p.name ? p.name : nameOf(p.lord);
    const fd = (jd) => V.fmtDate(V.jdToDate(jd, c.input.tzHours));
    $("dashaTitle").innerHTML = yogini
      ? `Yogini dasha <span class="hint">36-year cycle</span>`
      : ashtottari
        ? `Ashtottari mahadasha <span class="hint">108-year cycle</span>`
        : `Vimshottari mahadasha <span class="hint">120-year cycle</span>`;
    for (const b of $("dashaSystem").querySelectorAll(".seg-btn"))
      b.classList.toggle("active", b.dataset.system === state.dashaSystem);

    $("dashaNow").innerHTML = cur
      ? `<div class="card-title">Running now <span class="hint">${V.fmtDate(V.jdToDate(nowJd, c.input.tzHours))}</span></div>
         <div class="now-grid">
           <div class="now-cell"><small>Maha</small><b>${cur.md.lord}</b><em>${esc(labelOf(cur.md))}</em></div>
           <div class="now-cell"><small>Antar</small><b>${cur.ad ? cur.ad.lord : "—"}</b><em>${cur.ad ? esc(labelOf(cur.ad)) : ""}</em></div>
           <div class="now-cell"><small>Pratyantar</small><b>${cur.pd ? cur.pd.lord : "—"}</b><em>${cur.pd ? esc(yogini ? cur.pd.name : nameOf(cur.pd.lord)) : ""}</em></div>
         </div>
         <div class="progress"><i style="width:${((nowJd - cur.md.start) / (cur.md.end - cur.md.start) * 100).toFixed(1)}%"></i></div>
         <div class="hint" style="margin-top:6px">${fd(cur.md.start)} → ${fd(cur.md.end)}</div>`
      : `<div class="card-title">Running now</div><div class="empty">The ${yogini || ashtottari ? "108" : "120"}-year span from this birth does not cover today.</div>`;

    const balance = dasha.balanceYears;
    $("dashaList").innerHTML = dasha.periods.map((p, idx) => {
      const isCur = cur && cur.md.lord === p.lord && cur.md.start === p.start;
      const open = state.openDasha === idx;
      const yrs = p.atBirth ? `${balance.toFixed(2)} y balance` : `${p.years} y`;
      let body = "";
      if (open) {
        body = `<div class="dbody">` + p.antar.map((a) => {
          const ac = isCur && cur.ad && cur.ad.lord === a.lord && cur.ad.start === a.start;
          return `<div class="arow${ac ? " current" : ""}"><b>${a.name || a.lord}</b><span>${fd(a.start)} → ${fd(a.end)}</span><span>${a.years.toFixed(2)}y</span></div>`;
        }).join("") + `</div>`;
      }
      return `<div class="drow${isCur ? " current" : ""}" data-i="${idx}">
        <div class="dhead"><div class="dlord" style="color:${(V.PLANETS.find((x) => x.key === p.lord) || {}).color || "var(--gold)"}">${p.lord}</div>
          <div><div class="dname">${esc(labelOf(p))}${p.atBirth ? " · at birth" : ""}${yogini && p.cycle > 1 ? " · cycle " + p.cycle : ""}</div>
            <div class="ddates">${fd(p.start)} → ${fd(p.end)}</div></div>
          <div class="dyears">${yrs}<br>${open ? "▴" : "▾"}</div></div>${body}</div>`;
    }).join("");
    for (const row of $("dashaList").querySelectorAll(".drow")) {
      row.querySelector(".dhead").onclick = () => {
        const i = +row.dataset.i;
        state.openDasha = state.openDasha === i ? null : i;
        renderDasha();
      };
    }
  }

  /* ------------------------------------------------- ashtakavarga --- */
  function renderAshtakavarga() {
    const c = state.chart;
    const av = V.ashtakavarga(c);
    // SAV: 12 sign cells, heat-mapped over the observed 18..40 band.
    const heat = (v, lo, hi) => {
      const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
      // Keep the tint light enough that gold/muted text stays WCAG AA.
      return `background:rgba(233,185,95,${(0.04 + t * 0.18).toFixed(3)});` +
             `border-color:rgba(233,185,95,${(0.12 + t * 0.3).toFixed(3)})`;
    };
    $("savRow").innerHTML = av.sarva.map((v, s) =>
      `<div class="av-cell${v >= 28 ? " strong" : v < 25 ? " weak" : ""}" style="${heat(v, 18, 40)}">
         <small>${V.SIGNS[s].ab}</small><b>${v}</b></div>`).join("");

    const planets = Object.keys(V.AV_TABLES);
    if (!planets.includes(state.bavPlanet)) state.bavPlanet = "Su";
    $("bavPick").innerHTML = planets.map((p) =>
      `<button class="seg-btn${p === state.bavPlanet ? " active" : ""}" data-bav="${p}">${p}</button>`).join("");
    for (const b of $("bavPick").querySelectorAll(".seg-btn")) {
      b.onclick = () => { state.bavPlanet = b.dataset.bav; renderAshtakavarga(); };
    }

    const sel = av.bhinna[state.bavPlanet];
    const pname = (V.PLANETS.find((p) => p.key === state.bavPlanet) || {}).name || state.bavPlanet;
    let h = `<div class="av-cellrow">` + sel.points.map((v, s) =>
      `<div class="av-cell" style="${heat(v, 0, 8)}"><small>${V.SIGNS[s].ab}</small><b>${v}</b></div>`).join("") + `</div>`;
    h += `<div class="hint" style="margin:8px 0 6px">${esc(pname)} — ${sel.total} bindus across the zodiac · swipe table sideways for all 12 signs</div>`;
    h += `<table class="av-table"><thead><tr><th>from</th>` +
      V.SIGNS.map((s) => `<th>${s.ab}</th>`).join("") + `</tr></thead><tbody>`;
    for (const ref of V.AV_REF) {
      h += `<tr><th>${ref}</th>` + sel.detail[ref].map((v) =>
        `<td class="${v ? "on" : ""}">${v ? "●" : "·"}</td>`).join("") + `</tr>`;
    }
    h += `</tbody><tfoot><tr><th>Σ</th>` + sel.points.map((v) => `<td>${v}</td>`).join("") +
      `</tr></tfoot></table>`;
    $("bavGrid").innerHTML = h;
  }

  function renderPanchanga() {
    const c = state.chart, p = c.panchanga;
    const cell = (label, value, sub) => `<div class="pcell"><small>${label}</small><b>${esc(value)}</b>${sub ? `<em>${esc(sub)}</em>` : ""}</div>`;
    $("panchangaGrid").innerHTML =
      cell("Tithi", p.tithi, `${(p.tithiElapsed * 100).toFixed(0)}% elapsed · #${p.tithiIndex}`) +
      cell("Nakshatra", p.nakshatra, `pada ${p.nakshatraPada}`) +
      cell("Yoga", p.yoga) +
      cell("Karana", p.karana) +
      cell("Vara", p.vara, `lord ${p.varaLord}`) +
      cell("Paksha", p.paksha, `Moon−Sun ${p.moonSunAngle.toFixed(2)}°`);

    const su = c.bodies.find((b) => b.key === "Su"), mo = c.bodies.find((b) => b.key === "Mo");
    $("luminary").innerHTML =
      cell("Sun", `${V.SIGNS[su.sign].en} ${V.dms(su.degInSign, false)}`, `${su.nakshatra} · house ${su.house}`) +
      cell("Moon", `${V.SIGNS[mo.sign].en} ${V.dms(mo.degInSign, false)}`, `${mo.nakshatra} · house ${mo.house}`) +
      cell("Sun speed", `${su.speed.toFixed(4)}°/day`) +
      cell("Moon speed", `${mo.speed.toFixed(3)}°/day`);

    const ex = c.bodies.filter((b) => b.dignity === "Exalted").map((b) => b.ab);
    const db = c.bodies.filter((b) => b.dignity === "Debilitated").map((b) => b.ab);
    const retro = c.bodies.filter((b) => b.retro).map((b) => b.ab);
    const own = c.bodies.filter((b) => b.dignity === "Own sign" || b.dignity === "Moolatrikona").map((b) => b.ab);
    const rs = c.riseSetTimes || {};
    const hhmm = (o) => (o ? `${String(o.hour).padStart(2, "0")}:${String(o.minute).padStart(2, "0")}` : "—");
    $("riseSetGrid").innerHTML =
      cell("Sunrise", hhmm(rs.sunrise)) + cell("Sunset", hhmm(rs.sunset)) +
      cell("Moonrise", hhmm(rs.moonrise)) + cell("Moonset", hhmm(rs.moonset));
    $("factors").innerHTML =
      cell("Exalted", ex.length ? ex.join(" ") : "none") +
      cell("Debilitated", db.length ? db.join(" ") : "none") +
      cell("Retrograde", retro.length ? retro.join(" ") : "none") +
      cell("Own / MT", own.length ? own.join(" ") : "none") +
      cell("Ayanamsa", V.dms(c.ayanamsa), c.ayanamsaName) +
      cell("Julian day", c.jd.toFixed(5), "UT at birth");
  }

  /* ---------------------------------------------------------- jaimini --- */
  function renderJaimini() {
    const c = state.chart;
    $("karakaRow").innerHTML = c.karakas.map((k) => {
      const p = V.PLANETS.find((x) => x.key === k.key) || {};
      return `<div class="kara"><b style="color:${p.color || "var(--gold)"}">${esc(p.ab || k.key)}</b><small>${k.code}</small></div>`;
    }).join("");
    $("arudhaRow").innerHTML = c.arudhas.houses.map((a) =>
      `<div class="vcell"><b>${a.code}</b><span>${V.SIGNS[a.arudha].ab}</span></div>`).join("");
  }

  /* --------------------------------------------------- special lagnas --- */
  function renderSpecialLagnas() {
    const sl = state.chart.specialLagnas || {};
    const at = (lon, signOnly) => {
      if (!Number.isFinite(lon)) return "—";
      const s = Math.floor(lon / 30) % 12;
      return `${V.SIGNS[s].ab}${signOnly ? "" : " " + V.dms(lon - s * 30, false)}`;
    };
    const cell = (label, val, sub) => `<div class="pcell"><small>${label}</small><b>${val}</b><em>${sub}</em></div>`;
    $("specialLagnaGrid").innerHTML =
      cell("Hora", at(sl.horaLagna), "1 sign / hour") +
      cell("Ghati", at(sl.ghatiLagna), "1 sign / ghati") +
      cell("Bhava", at(sl.bhavaLagna), "1 sign / 2 hours") +
      cell("Sree", at(sl.sreeLagna), "Moon's nakshatra share") +
      cell("Indu", at(sl.induLagna, true), "from the 9th lords") +
      cell("Varnada", at(sl.varnadaLagna, true), "lagna + hora lagna");
  }

  /* ---------------------------------------------------------- saved --- */
  function getSaved() { try { return JSON.parse(store.get(STORE_KEY) || "[]"); } catch (e) { return []; } }
  function setSaved(list) { store.set(STORE_KEY, JSON.stringify(list.slice(0, 60))); }

  function renderSaved() {
    const list = getSaved();
    $("savedList").innerHTML = list.length ? list.map((s, i) =>
      `<div class="srow"><div class="info"><b>${esc(s.name || "Untitled")}</b>
        <small>${s.day}/${s.month}/${s.year} · ${String(s.hour).padStart(2, "0")}:${String(s.minute).padStart(2, "0")} · ${esc(s.place || "—")}</small></div>
        <button data-load="${i}" title="Open" style="color:var(--gold);font-size:13px;font-weight:700">OPEN</button>
        <button data-del="${i}" title="Delete">×</button></div>`).join("")
      : `<div class="empty">No saved charts yet.</div>`;
    for (const b of $("savedList").querySelectorAll("[data-load]")) b.onclick = () => { state.input = { ...getSaved()[+b.dataset.load] }; recompute(); toast("Chart opened"); };
    for (const b of $("savedList").querySelectorAll("[data-del]")) b.onclick = () => { const l = getSaved(); l.splice(+b.dataset.del, 1); setSaved(l); renderSaved(); };
  }

  /* --------------------------------------------------------- compute --- */
  function recompute() {
    const inp = { ...state.input };
    inp.tzHours = resolveTz(inp);
    state.input = inp;
    state.chart = V.computeChart(inp);
    store.set(LAST_KEY, JSON.stringify(inp));
    render();
  }

  /* ------------------------------------------------------------ sheet --- */
  function openSheet() {
    const i = state.input;
    $("fName").value = i.name || "";
    $("fDate").value = `${String(i.year).padStart(4, "0")}-${String(i.month).padStart(2, "0")}-${String(i.day).padStart(2, "0")}`;
    $("fTime").value = `${String(i.hour).padStart(2, "0")}:${String(i.minute).padStart(2, "0")}:${String(i.second || 0).padStart(2, "0")}`;
    $("fPlace").value = i.place || "";
    $("fLat").value = i.lat; $("fLon").value = i.lon; $("fTz").value = i.tzHours;
    $("tzNote").textContent = i.tzName ? `Zone ${i.tzName} · resolved ${fmtOffset(i.tzHours)} for this date` : `Manual offset ${fmtOffset(i.tzHours)}`;
    $("placeResults").classList.add("hidden");
    $("sheetBackdrop").classList.remove("hidden");
    $("birthSheet").classList.remove("hidden");
  }
  function closeSheet() { $("sheetBackdrop").classList.add("hidden"); $("birthSheet").classList.add("hidden"); }

  function readForm() {
    const [y, m, d] = ($("fDate").value || "2000-01-01").split("-").map(Number);
    const t = ($("fTime").value || "12:00").split(":").map(Number);
    const place = $("fPlace").value.trim();
    const match = state.cities.find((c) => `${c.n}, ${c.c}` === place);
    return {
      name: $("fName").value.trim() || "Untitled chart",
      year: y, month: m, day: d, hour: t[0] || 0, minute: t[1] || 0, second: t[2] || 0,
      lat: +$("fLat").value || 0, lon: +$("fLon").value || 0, tzHours: +$("fTz").value || 0,
      place, tzName: match ? match.tz : (state.input.place === place ? state.input.tzName : null)
    };
  }

  let toastTimer = null;
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg; t.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add("hidden"), 2600);
  }

  /* ------------------------------------------------------------- boot --- */
  function wire() {
    for (const tab of $("tabbar").querySelectorAll(".tab")) {
      tab.onclick = () => {
        for (const t of $("tabbar").querySelectorAll(".tab")) t.classList.toggle("active", t === tab);
        for (const p of document.querySelectorAll(".page")) p.classList.add("hidden");
        $("page-" + tab.dataset.page).classList.remove("hidden");
        window.scrollTo({ top: 0, behavior: "smooth" });
        if (tab.dataset.page === "more") renderSaved();
      };
    }
    for (const b of $("styleSeg").querySelectorAll(".seg-btn")) {
      b.onclick = () => {
        state.style = b.dataset.style;
        for (const x of $("styleSeg").querySelectorAll(".seg-btn")) x.classList.toggle("active", x === b);
        renderChart();
      };
    }
    $("vargaSelect").innerHTML = V.VARGAS.map((v) => `<option value="${v.n}">${v.sa} · ${v.name}</option>`).join("");
    $("vargaSelect").onchange = (e) => { state.varga = +e.target.value; renderChart(); renderStrip(); };
    $("ayanamsaSelect").innerHTML = V.AYANAMSAS.map((a) => `<option value="${a.id}">${a.name}</option>`).join("");
    $("ayanamsaSelect").value = String(V.ayanamsaId);
    $("ayanamsaSelect").onchange = (e) => { V.setAyanamsa(+e.target.value); recompute(); toast("Ayanamsa: " + e.target.selectedOptions[0].text); };
    $("nodeSelect").value = V.nodeMode;
    $("nodeSelect").onchange = (e) => {
      V.setNodeMode(e.target.value); recompute();
      toast(e.target.value === "true" ? "True Rahu / Ketu" : "Mean Rahu / Ketu");
    };
    for (const b of $("dashaSystem").querySelectorAll(".seg-btn")) {
      b.onclick = () => { state.dashaSystem = b.dataset.system; state.openDasha = null; renderDasha(); };
    }

    $("btnEdit").onclick = openSheet;
    $("btnCloseSheet").onclick = closeSheet;
    $("sheetBackdrop").onclick = closeSheet;
    $("btnCompute").onclick = () => { state.input = readForm(); recompute(); closeSheet(); toast("Chart computed"); };
    $("btnNow").onclick = () => {
      const d = new Date();
      $("fDate").value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      $("fTime").value = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
      $("fTz").value = (-d.getTimezoneOffset() / 60).toFixed(2);
      $("tzNote").textContent = "Device time and offset applied · keep or change the place";
    };
    $("btnSample").onclick = () => { state.input = { ...SAMPLE }; openSheet(); };
    $("btnSave").onclick = () => {
      const list = getSaved();
      list.unshift({ ...state.input });
      setSaved(list); renderSaved(); toast("Saved to this device");
    };

    const currentSettings = () => window.Hora.Settings.create({ ayanamsa: V.ayanamsaId, node: V.nodeMode });
    $("btnJhdExport").onclick = () => {
      const i = state.input;
      const record = window.Hora.Chart.create({
        name: i.name, birth: {
          year: i.year, month: i.month, day: i.day, hour: i.hour, minute: i.minute, second: i.second || 0,
          place: i.place, lat: i.lat, lon: i.lon, tz: i.tzHours
        }, settings: currentSettings()
      });
      $("jhdText").value = window.Hora.Jhd.exportChart(record);
      toast("Exported - copy the text to a .jhd file");
    };
    $("btnJhdImport").onclick = () => {
      const text = $("jhdText").value.trim();
      if (!text) { toast("Paste a .jhd file first"); return; }
      try {
        const record = window.Hora.Jhd.importChart(text, currentSettings());
        const b = record.birth;
        state.input = {
          name: record.name, year: b.year, month: b.month, day: b.day, hour: b.hour, minute: b.minute,
          second: b.second, place: b.place, lat: b.lat, lon: b.lon, tzHours: b.tz, tzName: null
        };
        recompute(); toast("Imported from .jhd");
      } catch (e) { toast("Import failed: " + e.message); }
    };

    const pr = $("placeResults");
    $("fPlace").oninput = (e) => {
      const hits = searchCities(e.target.value);
      if (!hits.length) { pr.classList.add("hidden"); pr.innerHTML = ""; return; }
      pr.innerHTML = hits.map((c, i) =>
        `<div class="place" data-i="${i}">${esc(c.n)}<small>${esc(c.c)} · ${c.la.toFixed(2)}, ${c.lo.toFixed(2)} · ${esc(c.tz)}</small></div>`).join("");
      pr.classList.remove("hidden");
      for (const n of pr.querySelectorAll(".place")) {
        n.onclick = () => {
          const c = hits[+n.dataset.i];
          $("fPlace").value = `${c.n}, ${c.c}`;
          $("fLat").value = c.la; $("fLon").value = c.lo;
          const draft = readForm(); draft.tzName = c.tz; draft.place = `${c.n}, ${c.c}`;
          const off = resolveTz(draft);
          $("fTz").value = off;
          $("tzNote").textContent = `Zone ${c.tz} · resolved ${fmtOffset(off)} for this date`;
          pr.classList.add("hidden");
        };
      }
    };
    $("fDate").onchange = $("fTime").onchange = () => {
      const draft = readForm();
      if (draft.tzName) { const off = resolveTz(draft); $("fTz").value = off; $("tzNote").textContent = `Zone ${draft.tzName} · resolved ${fmtOffset(off)} for this date`; }
    };
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".place-field")) pr.classList.add("hidden");
    });
  }

  async function boot() {
    try {
      $("bootMsg").textContent = "Loading place database…";
      loadCities();
      $("bootMsg").textContent = "Starting Swiss Ephemeris…";
      const swe = await V.init();
      $("ephemerisInfo").textContent = `Swiss Ephemeris ${swe.swe_version()} · Moshier`;
      let last = null;
      try { last = JSON.parse(store.get(LAST_KEY) || "null"); } catch (e) { last = null; }
      state.input = last && last.year ? last : { ...SAMPLE };
      wire();
      recompute();
      $("boot").classList.add("gone");
      setTimeout(() => $("boot").classList.add("hidden"), 500);
    } catch (err) {
      $("bootMsg").textContent = "Startup failed: " + (err && err.message ? err.message : err);
      console.error(err);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
