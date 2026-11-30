/* ===== The GED Academy · study hub =====
   One copy of this file runs every subject. The subject's own folder holds:
   config.js (settings), data.js (syllabus) and sessionNN.json (the content of each session). */
(function () {
  const { esc, t, store, toast } = GED, $ = s => document.querySelector(s), main = $("#main");
  const two = n => String(n).padStart(2, "0");
  const fmt = s => esc(s).replace(/~~(.+?)~~/g, "<s>$1</s>").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*([^*\n]+?)\*/g, "<i>$1</i>").replace(/\n/g, "<br>");
  const norm = s => String(s == null ? "" : s).toLowerCase().replace(/[\s ]+/g, " ").replace(/[.!?,;:]+$/, "").trim();
  const LEVELS = [["easy", "Easy", "green"], ["guided", "Guided", "blue"], ["application", "Application", "peach"], ["challenge", "Challenge", "lav"]];
  const TYPE = { mc: "Multiple choice", dropdown: "Drop-down", fill: "Fill in the blank", drag: "Drag and drop", hotspot: "Hot spot (select an area)" };
  const LESSON = {};
  /* each subject has its own look (colours come from its config.js) */
  if (CFG.THEME) {
    const r = document.documentElement.style, T = CFG.THEME;
    r.setProperty("--pink", T.bg); r.setProperty("--pink-line", T.line); r.setProperty("--tint", T.tint); r.setProperty("--tint-b", T.tintLine);
    if (T.accent) { r.setProperty("--brand", T.accent); r.setProperty("--brand-d", T.accentDark || T.accent); }
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = T.bg;
  }

  /* ---------- who is signed in, and their saved work ---------- */
  const API = {
    on: () => /^https:\/\/script\.google\.com\//.test(CFG.API || "") || /^http:\/\/localhost/.test(CFG.API || ""),
    async post(body) { const r = await fetch(CFG.API, { method: "POST", body: JSON.stringify(Object.assign({ program: CFG.ID }, body)) }); return r.json(); }
  };
  /* Teacher view: the teacher portal opens sessions in this same tab. No sign-in, nothing is saved or sent. */
  const TEACH = (() => { try { return sessionStorage.getItem("ged-teacher") || ""; } catch (e) { return ""; } })();
  let auth = TEACH ? { code: "TEACHER", name: "Teacher view" } : store.get("auth", null);                       /* { code, name } — one sign-in for every subject */
  const who = () => (auth ? auth.code : "guest");
  const K = k => CFG.ID + ":" + who() + ":" + k;
  let state = store.get(K("state"), { s: {} });
  const ss = n => (state.s[n] = state.s[n] || {});
  const partsDone = n => { const x = state.s[n] || {}; return { slides: !!x.sl, reviewer: !!x.rev, workbook: !!x.wb, quiz: !!(x.quiz && x.quiz.length), essay: !!(x.essays && x.essays.length), mock: !!(x.mocks && x.mocks.length), extra: !!(x.xwb && Object.keys(x.xwb).length), checklist: !!x.badge }; };
  const doneCount = () => Object.keys(state.s).filter(n => state.s[n].badge).length;

  /* Everything a student does is sent to Ms. Maria's grade book without a button.
     If the phone is offline, the message waits in a queue and goes when the internet is back. */
  function send(msg) {
    if (!API.on() || !auth || TEACH) return;
    const box = store.get("outbox", []); box.push(Object.assign({ program: CFG.ID, code: auth.code, name: auth.name, at: new Date().toISOString() }, msg));
    store.set("outbox", box); flush();
  }
  let busy = false;
  async function flush() {
    if (busy || !API.on()) return; busy = true;
    try {
      let box = store.get("outbox", []);
      while (box.length) { const r = await API.post(box[0]); if (!r || !r.ok) { if (r && r.error === "code") { box.shift(); store.set("outbox", box); continue; } break; } box = store.get("outbox", []); box.shift(); store.set("outbox", box); }
    } catch (e) { /* offline: try again later */ }
    busy = false;
  }
  window.addEventListener("online", flush);
  let saveT;
  function save() {
    store.set(K("state"), state);
    clearTimeout(saveT); saveT = setTimeout(() => send({ action: "progress", done: doneCount(), state }), 1200);
  }

  /* ---------- sign in ---------- */
  function gate(msg) {
    main.classList.add("wide", "gatev");
    main.innerHTML = `<section class="glog">
      <div class="gbrand">
        <p class="eyebrow">GED® ${esc(CFG.COURSE)} · ${CFG.SESSIONS} sessions</p>
        <h1>${esc(CFG.THEME && CFG.THEME.motto ? CFG.THEME.motto : CFG.COURSE)}</h1>
        <p class="glede">${esc(CFG.THEME && CFG.THEME.lede ? CFG.THEME.lede : COURSE.tagline)}</p>
        <ul class="gfeat">
          <li><span aria-hidden="true">🖥️</span><div><b>Slides and reviewer</b><br>Clear notes with weak and strong examples.</div></li>
          <li><span aria-hidden="true">✏️</span><div><b>Workbook</b><br>Easy to challenge, with every answer and why.</div></li>
          <li><span aria-hidden="true">📝</span><div><b>Timed quiz</b><br>35 GED-style questions with a clock.</div></li>
          <li><span aria-hidden="true">🏅</span><div><b>Badges</b><br>Finish a session and earn its badge.</div></li>
        </ul>
        <p class="gby">Prepared &amp; taught by <b>Ms. Maria</b></p>
      </div>
      <div class="gform">
        <p class="eyebrow">🔑 ${esc(t("code_required"))}</p><h2>${esc(t("sign_in"))}</h2>
        <p>Type the access code from Ms. Maria and your full name.</p>
      <form id="gate" autocomplete="off">
        <label class="field"><span>Access code</span><input class="en" name="code" required autocapitalize="characters" inputmode="text" maxlength="12"></label>
        <label class="field"><span>Your full name</span><input class="en" name="name" required maxlength="60" autocomplete="name"></label>
        <p class="err" id="gerr" role="alert">${esc(msg || "")}</p>
        <button class="btn primary" style="width:100%" type="submit">${esc(t("sign_in"))}</button>
      </form>
      <p class="small muted" style="margin-top:12px">No code? <a href="mailto:${esc(CFG.EMAIL)}?subject=${encodeURIComponent("Access code for The GED Academy")}">${esc(t("contact"))}</a>${CFG.WHATSAPP ? ` or <a href="${wa("Hello Ms. Maria, I need an access code for The GED Academy (" + CFG.SHORT + ").")}" target="_blank" rel="noopener">WhatsApp</a>` : ""}</p>
        <p class="small muted" style="margin:14px 0 0">You sign in once on each phone or computer.</p>
      </div>
    </section>`;
    $("#gate").onsubmit = async e => {
      e.preventDefault();
      const f = e.target, code = f.code.value.trim().toUpperCase(), name = f.name.value.trim().replace(/\s+/g, " "), btn = f.querySelector("button");
      btn.disabled = true; btn.innerHTML = `<span class="wait">Checking…</span>`;
      try {
        const r = await API.post({ action: "login", code, name });
        if (!r.ok) { $("#gerr").textContent = r.error === "code" ? "This code is not correct. Check it and try again." : "Something went wrong. Please try again."; btn.disabled = false; btn.textContent = t("sign_in"); return; }
        auth = { code, name: r.name || name }; store.set("auth", auth);
        const mine = store.get(K("state"), null);
        state = mergeState(mine, r.state); store.set(K("state"), state);
        signBtn(); route();
      } catch (err) { $("#gerr").textContent = "No internet, or the grade book did not answer. Please try again."; btn.disabled = false; btn.textContent = t("sign_in"); }
    };
  }
  /* keep the most complete record of each session (this phone and the grade book) */
  function mergeState(a, b) {
    a = a && a.s ? a : { s: {} }; b = b && b.s ? b : { s: {} };
    const out = { s: {} };
    new Set([...Object.keys(a.s), ...Object.keys(b.s)]).forEach(n => {
      const x = a.s[n] || {}, y = b.s[n] || {};
      out.s[n] = Object.assign({}, y, x, { mocks: (x.mocks || []).length >= (y.mocks || []).length ? x.mocks : y.mocks, plan: x.plan || y.plan, sl: x.sl || y.sl, essays: (x.essays || []).length >= (y.essays || []).length ? x.essays : y.essays, xwb: Object.assign({}, y.xwb, x.xwb), rev: x.rev || y.rev, wb: (x.wb && y.wb ? (x.wb.at > y.wb.at ? x.wb : y.wb) : x.wb || y.wb), quiz: (x.quiz || []).length >= (y.quiz || []).length ? x.quiz : y.quiz, check: x.check || y.check, badge: x.badge || y.badge });
    });
    return out;
  }
  function signBtn() {
    const b = $("#signBtn"); if (!b) return;
    b.hidden = !API.on(); if (!API.on()) return;
    b.textContent = auth ? "👤 " + auth.name.split(" ")[0] : "🔑 " + t("sign_in");
    b.onclick = () => {
      if (!auth) return gate();
      if (confirm("Sign out " + auth.name + "?")) { auth = null; store.del("auth"); state = { s: {} }; signBtn(); route(); }
    };
  }

  /* ---------- session content ---------- */
  const ready = n => (COURSE.ready || []).includes(n);
  async function lesson(n) {
    if (LESSON[n]) return LESSON[n];
    const r = await fetch("session" + two(n) + ".json", { cache: "no-cache" }); if (!r.ok) throw new Error("missing");
    const L = await r.json(); L.quiz = L.quiz || []; linkPassages(L.workbook); linkPassages(L.quiz); if (L.mock) linkPassages(L.mock.sections.flatMap(s => s.items || []));
    return (LESSON[n] = L);
  }
  /* WhatsApp: opens a chat with Ms. Maria, with a short message already typed */
  const wa = (text) => CFG.WHATSAPP ? `https://wa.me/${CFG.WHATSAPP}?text=${encodeURIComponent(text)}` : "";
  const waBtn = (text, label, cls) => CFG.WHATSAPP ? `<a class="btn ${cls || "soft sm"} wab" href="${wa(text)}" target="_blank" rel="noopener"><span aria-hidden="true">💬</span> ${esc(label || "WhatsApp Ms. Maria")}</a>` : "";
  const sess = n => COURSE.sessions.find(s => s.n === n);
  /* Canva slides: canva.json in the subject folder holds one Canva "view" link per session, e.g. { "1": "https://www.canva.com/design/…/view" }.
     When a session has a link, the viewer shows the Canva deck, so edits made in Canva appear on the site at once. */
  const CANVA = {};
  const canvaReady = fetch("canva.json", { cache: "no-cache" }).then(r => (r.ok ? r.json() : {})).then(j => Object.assign(CANVA, j)).catch(() => {});
  const canvaFor = n => { const m = String(CANVA[n] || "").match(/^https:\/\/(?:www\.)?canva\.com\/design\/([A-Za-z0-9_-]+)(?:\/([A-Za-z0-9_-]+))?/); return m ? `https://www.canva.com/design/${m[1]}/${m[2] && !/^(view|edit|watch)$/.test(m[2]) ? m[2] + "/" : ""}view` : ""; };
  /* a question marked "again" shows the passage of the question before it in a fold */
  const linkPassages = items => { let last = ""; items.forEach(it => { if (it.passage) last = it.passage; else if (it.again) it._prev = last; else if (it.sentences) last = it.sentences.join(" "); }); return items; };

  /* ====================== QUESTION TYPES ======================
     mc · dropdown · fill · drag (tap an item, then tap a box) · hotspot (tap the right sentence) */
  /* passages can hold tables ("| a | b |" lines; the first row is the header) and simple charts:
     "[bar] Title\nlabel: value\n…" or "[line] Title\n…" with an optional "unit: %" line. Charts are drawn as SVG with every value written on them. */
  function pieSVG(title, rows) {
    const tot = rows.reduce((a, r) => a + r[1], 0) || 1, C = ["var(--brand)", "#E0A458", "#7B6CC2", "#4FA3C7", "#C45B7A", "#8BB174", "#9A8F7A"];
    let a0 = -Math.PI / 2; const cx = 112, cy = 150, R = 100;
    const sl = rows.map((r, i) => { const a1 = a0 + r[1] / tot * 2 * Math.PI, big = a1 - a0 > Math.PI ? 1 : 0, x0 = cx + R * Math.cos(a0), y0 = cy + R * Math.sin(a0), x1 = cx + R * Math.cos(a1), y1 = cy + R * Math.sin(a1); const d = rows.length === 1 ? `M${cx - R},${cy}a${R},${R} 0 1,0 ${2 * R},0a${R},${R} 0 1,0 ${-2 * R},0` : `M${cx},${cy}L${x0},${y0}A${R},${R} 0 ${big},1 ${x1},${y1}Z`; a0 = a1; return `<path d="${d}" fill="${C[i % C.length]}" stroke="#fff" stroke-width="2"/>`; }).join("");
    const lg = rows.map((r, i) => `<rect x="236" y="${50 + i * 36}" width="22" height="22" rx="4" fill="${C[i % C.length]}"/><text x="266" y="${67 + i * 36}" font-size="20" fill="#1d2b4f">${esc(r[0])}: <tspan font-weight="700">${Math.round(r[1] / tot * 1000) / 10}%</tspan></text>`).join("");
    return `<figure class="chart"><svg viewBox="0 0 440 ${Math.max(270, 70 + rows.length * 36)}" role="img" aria-label="${esc(title)}: ${rows.map(r => esc(r[0]) + " " + r[1] + "%").join(", ")}"><text x="220" y="24" text-anchor="middle" font-size="19" font-weight="700" fill="#1d2b4f">${esc(title)}</text>${sl}${lg}</svg></figure>`;
  }
  function chartSVG(kind, title, rows, unit) {
    const W = 460, H = 280, L = 58, R = 12, T = 52, B = 40, max = Math.max(...rows.map(r => r[1]), 0), mag = Math.pow(10, Math.floor(Math.log10(max || 1))), step = [1, 2, 4, 10, 20].map(f => f * mag / 4).find(st => max / st <= 5) || mag, top = Math.max(step, Math.ceil(max / step) * step), iw = W - L - R, ih = H - T - B;
    const x = i => L + (kind === "bar" ? (i + 0.5) * iw / rows.length : rows.length < 2 ? iw / 2 : i * iw / (rows.length - 1)), y = v => T + ih - v / top * ih, grid = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
    const fmtv = v => (Math.round(v * 10) / 10).toLocaleString("en-US") + (unit === "%" ? "%" : "");
    let g = grid.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#d9dee5"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="15" fill="#5b6470">${fmtv(v)}</text>`).join("");
    if (kind === "bar") { const bw = Math.min(60, iw / rows.length * 0.6); g += rows.map((r, i) => `<rect x="${x(i) - bw / 2}" y="${y(r[1])}" width="${bw}" height="${T + ih - y(r[1])}" fill="var(--brand)" rx="3"/><text x="${x(i)}" y="${y(r[1]) - 5}" text-anchor="middle" font-size="16" font-weight="700" fill="#1d2b4f">${fmtv(r[1])}</text>`).join(""); }
    else g += `<polyline fill="none" stroke="var(--brand)" stroke-width="3" points="${rows.map((r, i) => x(i) + "," + y(r[1])).join(" ")}"/>` + rows.map((r, i) => `<circle cx="${x(i)}" cy="${y(r[1])}" r="4.5" fill="var(--brand)"/><text x="${x(i)}" y="${y(r[1]) - 10}" text-anchor="middle" font-size="16" font-weight="700" fill="#1d2b4f">${fmtv(r[1])}</text>`).join("");
    g += rows.map((r, i) => `<text x="${x(i)}" y="${H - B + 24}" text-anchor="middle" font-size="15" fill="#1d2b4f">${esc(r[0])}</text>`).join("");
    return `<figure class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}: ${rows.map(r => esc(r[0]) + " " + fmtv(r[1])).join(", ")}"><text x="${W / 2}" y="22" text-anchor="middle" font-size="17" font-weight="700" fill="#1d2b4f">${esc(title)}</text>${g}</svg></figure>`;
  }
  function paras(text) {
    return String(text).split("\n\n").map(p => {
      const lines = p.split("\n"), m = lines[0].match(/^\[(bar|line|pie)\]\s*(.*)$/);
      if (m) { let unit = ""; const rows = lines.slice(1).filter(l => { const u = l.match(/^unit:\s*(.*)$/); if (u) { unit = u[1].trim(); return false; } return l.trim(); }).map(l => { const i = l.lastIndexOf(":"); return [l.slice(0, i).trim(), parseFloat(l.slice(i + 1).replace(/[^0-9.\-]/g, ""))]; }); return m[1] === "pie" ? pieSVG(m[2], rows) : chartSVG(m[1], m[2], rows, unit); }
      if (/^\[map\]/.test(lines[0])) {   /* a schematic shaded map: "Name: label : shade" lines (shade 1 = darkest), "key: a | b | c", "scale: …" */
        let key = [], scale = ""; const regs = [];
        lines.slice(1).forEach(l => { const k = l.match(/^key:\s*(.*)$/), sc = l.match(/^scale:\s*(.*)$/); if (k) key = k[1].split("|").map(x => x.trim()); else if (sc) scale = sc[1].trim(); else if (l.trim()) { const parts = l.split(":"); regs.push([parts[0].trim(), (parts[1] || "").trim(), +(parts[2] || 3)]); } });
        return `<figure class="smap"><figcaption>${fmt(lines[0].replace(/^\[map\]\s*/, ""))}</figcaption><div class="sgrid">${regs.map(r => `<div class="sreg s${r[2]}"><b>${esc(r[0])}</b><span>${esc(r[1])}</span></div>`).join("")}</div>
          <div class="skey">${key.map((k, i) => `<span><i class="s${i + 1}"></i>${esc(k)}</span>`).join("")}<span class="scomp">N ▲</span>${scale ? `<span class="sscale">${esc(scale)}</span>` : ""}</div></figure>`;
      }
      if (lines.every(l => /^\|/.test(l.trim()))) { const rows = lines.map(l => l.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim())); return `<div class="scroll"><table class="tbl dtab"><thead><tr>${rows[0].map(c => `<th>${fmt(c)}</th>`).join("")}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${r.map(c => `<td>${fmt(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`; }
      return `<p>${fmt(p)}</p>`;
    }).join("");
  }
  function qHTML(it, i, total, pre) {
    const id = pre + i;
    let body = "";
    if (it.type === "mc") {
      const order = it._order || it.options.map((_, k) => k);
      body = `<div role="radiogroup" aria-label="Answers">${order.map(k => `<label class="opt en"><input type="radio" name="${id}" value="${k}"><span>${fmt(it.options[k])}</span></label>`).join("")}</div>`;
    } else if (it.type === "dropdown" || it.type === "fill") {
      body = `<p class="cloze en">${fmt(it.text).replace(/\{(\d+)\}/g, (_, j) => it.type === "dropdown"
        ? `<select data-b="${j}" aria-label="Choose for blank ${+j + 1}"><option value="">Choose…</option>${it.blanks[j].options.map((o, k) => `<option value="${k}">${esc(o)}</option>`).join("")}</select>`
        : `<input data-b="${j}" type="text" aria-label="Type the answer for blank ${+j + 1}" autocomplete="off" autocapitalize="off" spellcheck="false">`)}</p>`;
    } else if (it.type === "drag") {
      body = `<p class="hint">Tap an item. Then tap the box where it belongs. Tap an item in a box to move it again.</p>
        <div class="pool en" data-pool>${it.items.map((x, k) => `<button type="button" class="chipb" data-k="${k}" aria-pressed="false">${fmt(x)}</button>`).join("")}</div>
        <div class="bins en">${it.targets.map((x, k) => `<div class="bin" data-bin="${k}" role="button" tabindex="0"><b>${fmt(x)}</b><div class="in"></div></div>`).join("")}</div>`;
    } else if (it.type === "hotspot") {
      body = `<p class="hint">Tap the part of the text that answers the question.</p>
        <p class="hot en">${it.sentences.map((x, k) => `<button type="button" data-k="${k}" aria-pressed="false">${fmt(x)}</button>`).join(" ")}</p>`;
    }
    return `<div class="q" id="${id}" data-i="${i}" data-type="${it.type}">
      <p class="meta"><span>Question ${i + 1} of ${total}</span><span>·</span><span>${TYPE[it.type]}</span></p>
      ${it.again && it._prev ? `<details class="again"><summary>Show the passage again</summary><div class="pass en">${paras(it._prev)}</div></details>` : ""}
      ${it.passage ? `<div class="pass en">${it.ptitle ? `<b class="ti">${esc(it.ptitle)}</b>` : ""}${paras(it.passage)}</div>` : ""}
      ${it.q ? `<p class="stem en">${fmt(it.q)}</p>` : ""}${body}<div data-fb></div></div>`;
  }
  /* make the tap-based items work */
  function wire(root, onChange) {
    root.querySelectorAll('.q[data-type="drag"]').forEach(q => {
      const pick = c => q.querySelectorAll(".chipb").forEach(x => x.setAttribute("aria-pressed", x === c && c.getAttribute("aria-pressed") !== "true"));
      q.addEventListener("click", e => {
        if (q.classList.contains("locked")) return;
        const chip = e.target.closest(".chipb"), bin = e.target.closest("[data-bin]"), pool = e.target.closest("[data-pool]"), sel = q.querySelector('.chipb[aria-pressed="true"]');
        if (chip) { pick(chip); return; }
        if (sel && (bin || pool)) { (bin ? bin.querySelector(".in") : pool).appendChild(sel); sel.setAttribute("aria-pressed", "false"); onChange && onChange(); }
      });
      q.querySelectorAll("[data-bin]").forEach(b => b.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); b.click(); } }));
    });
    root.querySelectorAll('.q[data-type="hotspot"]').forEach(q => q.addEventListener("click", e => {
      const b = e.target.closest(".hot button"); if (!b || q.classList.contains("locked")) return;
      q.querySelectorAll(".hot button").forEach(x => x.setAttribute("aria-pressed", x === b)); onChange && onChange();
    }));
    root.addEventListener("change", () => onChange && onChange());
    root.addEventListener("input", e => { if (e.target.matches("input[type=text]")) onChange && onChange(); });
  }
  /* read one answer from the page:  mc/hotspot → number · dropdown/drag → numbers · fill → words */
  function read(q, it) {
    if (it.type === "mc") { const r = q.querySelector("input:checked"); return r ? +r.value : null; }
    if (it.type === "hotspot") { const b = q.querySelector('.hot button[aria-pressed="true"]'); return b ? +b.dataset.k : null; }
    if (it.type === "dropdown") return [...q.querySelectorAll("select")].map(s => (s.value === "" ? null : +s.value));
    if (it.type === "fill") return [...q.querySelectorAll("input[data-b]")].map(x => x.value.trim());
    if (it.type === "drag") return it.items.map((_, k) => { const c = q.querySelector(`.chipb[data-k="${k}"]`), b = c.closest("[data-bin]"); return b ? +b.dataset.bin : null; });
  }
  function write(q, it, a) {
    if (a == null) return;
    if (it.type === "mc") { const r = q.querySelector(`input[value="${a}"]`); if (r) r.checked = true; }
    if (it.type === "hotspot") q.querySelectorAll(".hot button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.k === a));
    if (it.type === "dropdown") q.querySelectorAll("select").forEach((s, j) => { if (a[j] != null) s.value = a[j]; });
    if (it.type === "fill") q.querySelectorAll("input[data-b]").forEach((x, j) => { x.value = a[j] || ""; });
    if (it.type === "drag") a.forEach((b, k) => { if (b != null) q.querySelector(`[data-bin="${b}"] .in`).appendChild(q.querySelector(`.chipb[data-k="${k}"]`)); });
  }
  const answered = (it, a) => a != null && (!Array.isArray(a) || a.every(x => x != null && x !== ""));
  function correct(it, a) {
    if (a == null) return false;
    if (it.type === "mc" || it.type === "hotspot") return a === it.answer;
    if (it.type === "dropdown") return it.blanks.every((b, j) => a[j] === b.answer);
    if (it.type === "fill") return it.blanks.every((b, j) => b.accept.map(norm).includes(norm(a[j])));
    if (it.type === "drag") return it.answer.every((x, j) => a[j] === x);
  }
  function keyText(it) {
    if (it.type === "mc") return it.options[it.answer];
    if (it.type === "hotspot") return it.sentences[it.answer];
    if (it.type === "dropdown") return it.blanks.map(b => b.options[b.answer]).join(" · ");
    if (it.type === "fill") return it.blanks.map(b => b.accept[0]).join(" · ");
    if (it.type === "drag") return it.targets.map((x, k) => x + ": " + it.items.filter((_, j) => it.answer[j] === k).join(", ")).join("\n");
  }
  /* after Submit: lock the question, mark it with a tick or cross (never colour alone), show the answer and WHY */
  const keyAnswer = (it, k) => {
    k = k === undefined ? (it.type === "dropdown" ? it.blanks.map(b => b.answer) : it.type === "fill" ? it.blanks.map(b => b.accept) : it.answer) : k;
    if (it.type === "fill") { it = Object.assign({}, it, { blanks: it.blanks.map((b, j) => Object.assign({}, b, { accept: k[j] })) }); return [it, k.map(x => x[0])]; }
    if (it.type === "dropdown") { it = Object.assign({}, it, { blanks: it.blanks.map((b, j) => Object.assign({}, b, { answer: k[j] })) }); return [it, k]; }
    return [Object.assign({}, it, { answer: k }), k];
  };
  function teacherShow(prefix, items, keys) {
    items.forEach((it0, i) => { const q = $("#" + prefix + i); if (!q || q.classList.contains("locked")) return; const [it, a] = keyAnswer(it0, keys ? keys[i] : undefined); write(q, it, a); reveal(q, it, a); });
  }
  function reveal(q, it, a) {
    const ok = correct(it, a), M = (good, txt) => `<span class="mark ${good ? "ok" : "bad"}" aria-hidden="true">${good ? "✓" : "✗"}</span><span class="sr">${good ? "Correct" : "Wrong"}${txt ? ": " + txt : ""}</span>`;
    q.classList.add("locked");
    q.querySelectorAll("input,select").forEach(x => { x.disabled = true; });
    if (it.type === "mc") q.querySelectorAll(".opt").forEach(l => {
      const k = +l.querySelector("input").value;
      if (k === it.answer) { l.classList.add("is-ok"); l.insertAdjacentHTML("beforeend", `<span class="tagr">${M(true)} ${k === a && !TEACH ? "Your answer · correct" : "Correct answer"}</span>`); }
      else if (k === a) { l.classList.add("is-bad"); l.insertAdjacentHTML("beforeend", `<span class="tagr">${M(false)} Your answer</span>`); }
    });
    if (it.type === "hotspot") q.querySelectorAll(".hot button").forEach(b => { const k = +b.dataset.k; if (k === it.answer) { b.classList.add("is-ok"); b.insertAdjacentHTML("beforeend", " ✓"); } else if (k === a) { b.classList.add("is-bad"); b.insertAdjacentHTML("beforeend", " ✗"); } });
    if (it.type === "dropdown") q.querySelectorAll("select").forEach((s, j) => { const g = a && a[j] === it.blanks[j].answer; s.classList.add(g ? "is-ok" : "is-bad"); s.insertAdjacentHTML("afterend", " " + M(g) + " "); });
    if (it.type === "fill") q.querySelectorAll("input[data-b]").forEach((x, j) => { const g = it.blanks[j].accept.map(norm).includes(norm(a && a[j])); x.classList.add(g ? "is-ok" : "is-bad"); x.insertAdjacentHTML("afterend", " " + M(g) + " "); });
    if (it.type === "drag") q.querySelectorAll(".chipb").forEach(c => { const k = +c.dataset.k, g = a && a[k] === it.answer[k]; c.classList.add(g ? "is-ok" : "is-bad"); c.insertAdjacentHTML("beforeend", g ? " ✓" : " ✗"); c.disabled = true; });
    q.querySelector("[data-fb]").innerHTML = `<div class="why ${ok ? "" : "bad"}"><b class="ans">${M(ok)} ${ok ? "Correct." : answered(it, a) ? "Not correct." : "No answer."}</b>
      ${ok && it.type === "mc" ? "" : `<span class="ans en"><b>Answer:</b> ${fmt(keyText(it))}</span>`}${it.why ? `<span><b>Why:</b> ${fmt(it.why)}</span>` : ""}${TEACH && it.skill ? `<span class="small muted" style="display:block">Skill: ${esc(it.skill)}</span>` : ""}</div>`;
    return ok;
  }

  /* ====================== PAGES ====================== */
  const tone = n => ["blue", "green", "peach", "lav", "rose", "gold"][(n - 1) % 6];
  function sessionRow(s) {
    const d = partsDone(s.n), open = ready(s.n), n = [d.reviewer, d.workbook, d.quiz, d.checklist].filter(Boolean).length;
    const st = !open ? "⏳ Opens soon" : d.checklist ? "🏅 Done" : n ? `${n} of 4 parts` : "Start →";
    const inner = `<span class="n t-${tone(s.n)}" style="background:var(--c);border-color:var(--b)">${s.n}</span><span class="tx"><b>${esc(s.title)}</b><small>${esc(s.sub || "")}</small></span><span class="st">${st}</span>`;
    return open ? `<a class="srow" href="#/session/${s.n}">${inner}</a>` : `<div class="srow off">${inner}</div>`;
  }
  function sessionList() {
    return COURSE.phases.map(p => `<p class="phase">${esc(p.name)}</p><div class="slist">${COURSE.sessions.filter(s => p.sessions.includes(s.n)).map(sessionRow).join("")}</div>`).join("");
  }
  const preview = () => API.on() ? "" : `<div class="banner">👀 <b>Preview.</b> The grade book is not connected yet. Your work is saved on this device only, and the short quiz cannot be marked.</div>`;

  function pageHome() {
    const done = doneCount(), next = COURSE.sessions.find(s => ready(s.n) && !partsDone(s.n).checklist) || COURSE.sessions[0];
    const started = done || partsDone(next.n).reviewer, open = (COURSE.ready || []).length;
    const ICON = ["🧭", "📖", "⚖️", "✍️", "📝", "🏁"], TONES = ["blue", "green", "peach", "lav", "rose", "gold"];
    const tiles = COURSE.phases.map((ph, i) => { const first = ph.sessions[0], label = ph.name.replace(/^Phase \d+ · /, ""); return `<a class="t-${TONES[i % 6]}" href="#/session/${first}"><span aria-hidden="true">${ICON[i % 6]}</span>${esc(label.charAt(0).toUpperCase() + label.slice(1))}<small>Session${ph.sessions.length > 1 ? "s" : ""} ${ph.sessions[0]}${ph.sessions.length > 1 ? "–" + ph.sessions[ph.sessions.length - 1] : ""}</small></a>`; }).join("");
    const how = [["blue", "🖥️", "Slides", "The main ideas, one slide at a time. Swipe or use the arrows."], ["green", "📖", "Reviewer", "Clear notes with weak and strong examples, tips and a word list."], ["peach", "✏️", "Workbook", "Easy to challenge. After you submit, see every answer and why."], ["lav", "📝", "Timed quiz", "35 GED-style questions with a clock. Your score goes to Ms. Maria."], ["rose", "🏅", "Checklist", "Tick what you can do now and earn the session badge."]];
    main.innerHTML = `<section class="shero2 fullbleed"><div class="in">
        <div>
          <a class="backl" href="../"><span aria-hidden="true">←</span> The GED Academy · all subjects</a>
          <p class="eyebrow" style="margin-top:16px">GED® ${esc(CFG.COURSE)} · ${CFG.SESSIONS} sessions</p>
          <h1>${esc(CFG.THEME && CFG.THEME.motto ? CFG.THEME.motto : CFG.COURSE)}</h1>
          <p class="lede">${auth && !TEACH ? `Welcome back, <b class="en">${esc(auth.name)}</b>. ` : ""}${esc(CFG.THEME && CFG.THEME.lede ? CFG.THEME.lede : COURSE.tagline)}</p>
          <div class="row" style="margin-top:18px"><a class="btn primary" href="#/session/${next.n}">${started ? "Continue" : "Start"} Session ${next.n} <span aria-hidden="true">→</span></a><a class="btn" href="#/syllabus">${esc(t("syllabus"))}</a></div>
          <p class="by">Prepared &amp; taught by <b>Ms. Maria</b></p>
        </div>
        <div class="tiles" aria-label="Parts of the course">${tiles}</div>
      </div></section>
      <div class="facts2">${COURSE.facts.map(f => `<div><small>${esc(f[0])}</small><b>${esc(f[1])}</b><span>${esc(f[2])}</span></div>`).join("")}</div>
      <p class="small muted" style="margin:6px 0 0">Test facts are from ged.com.</p>
      ${preview()}
      <div class="sh"><span class="no">01</span><h2>Your progress</h2></div>
      <div class="pgrid">
        <div class="card pcard"><div class="ring" style="--p:${Math.round(done / CFG.SESSIONS * 100)}"><div><b>${done}/${CFG.SESSIONS}</b><small>SESSIONS</small></div></div>
          <div style="flex:1;min-width:180px"><h3 style="margin:0">${done ? "Keep going" : "Your next step"}</h3><p style="margin:4px 0 10px">Session ${next.n}: ${esc(next.title)}</p><a class="btn primary sm" href="#/session/${next.n}">${started ? "Continue" : "Start"} <span aria-hidden="true">→</span></a></div></div>
        <a class="card t-gold nextc" href="#/me" style="background:var(--c)"><span aria-hidden="true">📈</span><b>My progress</b><span class="small">Badges, workbook scores and every quiz attempt.</span></a>
      </div>
      <div class="sh"><span class="no">02</span><h2>The twelve sessions</h2></div>
      <p>${open} session${open === 1 ? " is" : "s are"} open now. More open as the course goes on.</p>
      ${sessionList()}
      <div class="sh"><span class="no">03</span><h2>How each session works</h2></div>
      <div class="grid feat5">${how.map(h => `<div class="card t-${h[0]}" style="background:var(--c)"><h3><span aria-hidden="true">${h[1]}</span> ${esc(h[2])}</h3><p style="margin:0">${esc(h[3])}</p></div>`).join("")}</div>
      <div class="sh"><span class="no">04</span><h2>Your teacher</h2></div>
      <div class="card teacher"><div class="avatar" aria-hidden="true">M</div><div><h3 style="font-size:1.3rem;margin:0">Ms. Maria</h3><p class="muted" style="margin:0 0 6px">English Language Instructor</p><p>Mistakes are how we learn here, so come and make some. Message me any time between sessions.</p><div class="row"><a class="btn soft sm" href="mailto:${esc(CFG.EMAIL)}?subject=${encodeURIComponent("The GED Academy · " + CFG.SHORT)}">✉️ Email Ms. Maria</a>${waBtn("Hello Ms. Maria, I am studying " + CFG.SHORT + " on The GED Academy.")}</div></div></div>
      <div class="end"><h2>Twelve sessions. One step at a time.</h2><p>Read. Practise. Test yourself. Then do the next one.</p><a class="btn primary" href="#/session/${next.n}">${started ? "Continue" : "Start"} Session ${next.n} <span aria-hidden="true">→</span></a></div>`;
  }
  /* a coloured banner at the top of each inner page */
  const banner = (icon, eyebrow, title, sub, extra) => `<section class="pbanner"><span class="pbic" aria-hidden="true">${icon}</span><div><p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(title)}</h1>${sub ? `<p class="pbsub">${sub}</p>` : ""}${extra || ""}</div></section>`;
  function pageSessions() { main.innerHTML = `${banner("🗂️", CFG.COURSE, t("sessions"), "Twelve sessions. Each one has slides, a reviewer, a workbook, a timed quiz and a checklist.", `<div class="row" style="margin-top:12px"><span class="chip">🏅 ${doneCount()} of ${CFG.SESSIONS} complete</span><span class="chip">📂 ${(COURSE.ready || []).length} open now</span></div>`)}${preview()}${sessionList()}`; }

  function stepsBar(n, cur) {
    const d = partsDone(n), P = [...(LESSON[n] && (LESSON[n].slides || canvaFor(n)) ? [["slides", "🖥️", t("slides")]] : []), ["reviewer", "📖", t("reviewer")], ["workbook", "✏️", t("workbook")], ...(LESSON[n] && LESSON[n].quiz && LESSON[n].quiz.length ? [["quiz", "📝", t("quiz")]] : []), ...(LESSON[n] && LESSON[n].mock ? [["mock", "📋", "Practice test"]] : []), ...(LESSON[n] && LESSON[n].essay ? [["essay", "✍️", "Essay"]] : []), ...(LESSON[n] && LESSON[n].extra ? [["extra", "➕", "Extra practice"]] : []), ["checklist", "🏅", t("checklist")]];
    return `<nav class="steps" aria-label="Parts of this session">${P.map(p => `<a href="#/session/${n}/${p[0]}" class="${d[p[0]] ? "done" : ""}" ${p[0] === cur ? 'aria-current="step"' : ""}><i aria-hidden="true">${d[p[0]] && p[0] !== cur ? "✓" : p[1]}</i>${esc(p[2])}${d[p[0]] ? '<span class="sr"> (done)</span>' : ""}</a>`).join("")}</nav>`;
  }
  function head(L, s) {
    return `<p class="eyebrow">${esc(CFG.COURSE)}</p><h1>Session ${L.n}: ${esc(L.title)}</h1>
      <p class="row" style="gap:6px"><span class="chip">⏱ About ${L.minutes} minutes</span><span class="chip">Session ${L.n} of ${CFG.SESSIONS}</span></p>`;
  }

  /* ---------- Slides: one idea per slide, in the same design as the site. Arrows, swipe, keyboard, full screen. ---------- */
  function pageSlides(L) {
    const cv = canvaFor(L.n);
    if (cv) {
      main.innerHTML = `${head(L)}${stepsBar(L.n, "slides")}
        <div class="cframe"><iframe src="${esc(cv)}?embed" title="Session ${L.n} slides" loading="lazy" allow="fullscreen" allowfullscreen></iframe></div>
        <div class="row" style="margin-top:10px"><a class="btn sm" href="${esc(cv)}" target="_blank" rel="noopener">Open the slides in a new tab</a><span class="small muted">Press ⛶ on the slides for full screen.</span></div>
        <a class="btn primary" style="width:100%;margin-top:12px" href="#/session/${L.n}/reviewer" id="cvDone">Go to the reviewer <span aria-hidden="true">→</span></a>`;
      $("#cvDone").onclick = () => { if (!ss(L.n).sl) { ss(L.n).sl = true; save(); } };
      return;
    }
    const n = L.n, S = L.slides; let i = Math.min(store.get(K("sl" + n), 0), S.length - 1);
    main.innerHTML = `${head(L)}${stepsBar(n, "slides")}
      <div class="deck" id="deck" tabindex="0" aria-roledescription="slide viewer" aria-label="Slides for Session ${n}">
        <div class="slide" id="slide" aria-live="polite"></div>
        <div class="dbar"><button class="iconbtn" type="button" id="dPrev" aria-label="Previous slide">←</button>
          <span class="dcount" id="dCount"></span><div class="bar" style="flex:1"><i id="dBar"></i></div>
          <button class="iconbtn" type="button" id="dFull" aria-label="Full screen" aria-pressed="false">⛶</button>
          <button class="iconbtn dnext" type="button" id="dNext" aria-label="Next slide">→</button></div>
      </div>
      <p class="small muted" style="margin-top:8px">Swipe, or use the arrows. ⛶ opens the slides on the full screen.</p>
      <a class="btn primary" style="width:100%;margin-top:6px" href="#/session/${n}/reviewer">Go to the reviewer <span aria-hidden="true">→</span></a>`;
    const deck = $("#deck"), el = $("#slide");
    const show = k => {
      i = Math.max(0, Math.min(S.length - 1, k)); const sl = S[i]; store.set(K("sl" + n), i);
      el.className = "slide" + (sl.kind ? " s-" + sl.kind : "");
      el.innerHTML = sl.kind === "title"
        ? `<img src="../icons/academy.svg" alt="" class="slogo"><p class="eyebrow">${esc(CFG.COURSE)} · Session ${n}</p><h2>${fmt(sl.h)}</h2>${sl.sub ? `<p class="ssub">${fmt(sl.sub)}</p>` : ""}<p class="sby">The GED Academy · Ms. Maria</p>`
        : `<p class="eyebrow">Session ${n} · ${esc(L.title)}</p><h2>${fmt(sl.h)}</h2><div class="sbody rev">${(sl.blocks || []).map(block).join("")}</div>`;
      el.scrollTop = 0; GED.apply(el);
      $("#dCount").textContent = (i + 1) + " / " + S.length; $("#dBar").style.setProperty("--w", ((i + 1) / S.length * 100) + "%"); $("#dBar").style.width = ((i + 1) / S.length * 100) + "%";
      $("#dPrev").disabled = i === 0; $("#dNext").disabled = i === S.length - 1;
      if (i === S.length - 1 && !ss(n).sl) { ss(n).sl = true; save(); }
    };
    $("#dPrev").onclick = () => show(i - 1); $("#dNext").onclick = () => show(i + 1);
    deck.onkeydown = e => { if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); show(i + 1); } if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); show(i - 1); } if (e.key === "Escape") full(false); };
    let x0 = null, y0 = 0;
    el.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    el.addEventListener("touchend", e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(i + (dx < 0 ? 1 : -1)); }, { passive: true });
    const full = on => {
      deck.classList.toggle("fs", on); document.body.classList.toggle("nofs-scroll", on); $("#dFull").setAttribute("aria-pressed", on); $("#dFull").textContent = on ? "✕" : "⛶";
      try { if (on && deck.requestFullscreen) deck.requestFullscreen().catch(() => {}); else if (!on && document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
      if (on) deck.focus();
    };
    $("#dFull").onclick = () => full(!deck.classList.contains("fs"));
    if (/\/present$/.test(location.hash)) setTimeout(() => full(true), 50);
    document.onfullscreenchange = () => { if (!document.fullscreenElement && deck.classList.contains("fs")) full(false); };
    show(i);
  }

  /* ---------- 1 · Reviewer ---------- */
  function block(b) {
    if (b.p) return `<p>${fmt(b.p)}</p>`;
    if (b.list) return `<ul>${b.list.map(x => `<li>${fmt(x)}</li>`).join("")}</ul>`;
    if (b.steps) return `<ol>${b.steps.map(x => `<li>${fmt(x)}</li>`).join("")}</ol>`;
    if (b.flow) return `<div class="flow en">${b.flow.map(x => `<span>${esc(x)}</span>`).join('<i aria-hidden="true">→</i>')}</div>`;
    if (b.passage) return `<div class="pass en">${b.title ? `<b class="ti">${esc(b.title)}</b>` : ""}${paras(b.passage)}</div>`;
    if (b.question) return `<p class="en"><b>Question:</b> ${fmt(b.question)}</p>`;
    if (b.weak) return `<div class="box weak"><span class="lab">✗ Weak ${esc(b.label || "answer")}</span><span class="en">${fmt(b.weak)}</span>${b.note ? `<span class="note">${fmt(b.note)}</span>` : ""}</div>`;
    if (b.strong) return `<div class="box strong"><span class="lab">✓ Strong ${esc(b.label || "answer")}</span><span class="en">${fmt(b.strong)}</span>${b.note ? `<span class="note">${fmt(b.note)}</span>` : ""}</div>`;
    if (b.remember) return `<div class="box t-gold"><span class="lab">⭐ Remember this</span>${fmt(b.remember)}</div>`;
    if (b.mistake) return `<div class="box t-peach"><span class="lab">⚠️ Common mistake</span>${fmt(b.mistake)}</div>`;
    if (b.tip) return `<div class="box t-blue"><span class="lab">💡 Tip</span>${fmt(b.tip)}</div>`;
    if (b.table) return `<div class="scroll"><table class="tbl"><thead><tr>${b.table.head.map(h => `<th>${fmt(h)}</th>`).join("")}</tr></thead><tbody>${b.table.rows.map(r => `<tr>${r.map(c => `<td>${fmt(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    return "";
  }
  function pageReviewer(L) {
    main.innerHTML = `${head(L)}${stepsBar(L.n, "reviewer")}<div class="rev">
      <div class="box t-blue"><span class="lab">🎯 In this session</span>${fmt(L.intro)}</div>
      ${L.reviewer.map((sec, i) => `<section><h3>${i + 1}. ${esc(sec.h)}</h3>${sec.blocks.map(block).join("")}</section>`).join("")}
      <section><h3>Glossary</h3><div class="box t-lav"><span class="lab">📚 Words to know</span><dl class="gl">${L.glossary.map(g => `<dt class="en">${esc(g[0])}</dt><dd>${fmt(g[1])}</dd>`).join("")}</dl></div></section>
      <a class="btn primary" style="width:100%;margin-top:14px" href="#/session/${L.n}/workbook" id="revDone">I have read this. Go to the workbook <span aria-hidden="true">→</span></a></div>`;
    $("#revDone").onclick = () => { if (!ss(L.n).rev) { ss(L.n).rev = true; save(); } };
  }

  /* ---------- 2 · E-workbook: easy → guided → application → challenge; the key and WHY appear after Submit ---------- */
  function pageWorkbook(L, X) {
    /* X = one supplementary workbook (Extra practice): same engine, its own save keys and result */
    const n = L.n, items = X ? X.items : L.workbook, tag = X ? "x" + X.id : "", here = X ? `#/session/${n}/extra/${X.id}` : `#/session/${n}/workbook`;
    const res = X ? (ss(n).xwb || {})[X.id] : ss(n).wb, last = store.get(K("wbA" + n + tag), null);
    const review = !!(res && last);
    let draft = review ? last : store.get(K("wbD" + n + tag), {});
    let h = "", lv = "";
    items.forEach((it, i) => {
      if (it.level !== lv) { lv = it.level; const m = LEVELS.find(x => x[0] === lv); h += `<div class="lvlh" id="lv-${lv}"><span class="chip t-${m[2]}">${m[1]}</span><h3>${esc({ easy: "Warm up", guided: "Guided practice", application: "Apply it", challenge: "GED-level challenge" }[lv])}</h3></div>`; }
      h += qHTML(it, i, items.length, "w");
    });
    main.innerHTML = `${head(L)}${stepsBar(n, X ? "extra" : "workbook")}
      ${X ? `<p><a href="#/session/${n}/extra">← Extra practice</a></p><h2>${esc(X.title)}</h2>${X.intro ? `<div class="box t-blue">${fmt(X.intro)}</div>` : ""}` : ""}
      <p>Answer all ${items.length} questions. They start easy and get harder. When you submit, you see each answer and <b>why</b>.</p>
      <nav class="lvl" aria-label="Levels">${LEVELS.map(m => `<a href="${here}" data-lv="${m[0]}">${m[1]}</a>`).join("")}</nav>
      <div id="wbTop"></div><form id="wb">${h}</form>
      <div id="wbEnd"></div>`;
    main.querySelectorAll("[data-lv]").forEach(a => a.onclick = e => { e.preventDefault(); const el = $("#lv-" + a.dataset.lv); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); });
    const form = $("#wb"), Q = i => $("#w" + i);
    items.forEach((it, i) => write(Q(i), it, draft[i]));
    const collect = () => { const a = {}; items.forEach((it, i) => { a[i] = read(Q(i), it); }); return a; };
    function summary(r) {
      const lvl = LEVELS.map(m => { const xs = items.map((it, i) => [it, i]).filter(x => x[0].level === m[0]); return [m[1], xs.filter(x => r.ok[x[1]]).length, xs.length]; });
      const sk = {}; items.forEach((it, i) => { const k = it.skill || "General"; sk[k] = sk[k] || [0, 0]; sk[k][1]++; if (r.ok[i]) sk[k][0]++; });
      const strong = Object.keys(sk).filter(k => sk[k][0] / sk[k][1] >= 0.75), weak = Object.keys(sk).filter(k => sk[k][0] / sk[k][1] < 0.75);
      return `<div class="score" role="status"><p class="eyebrow">${esc(CFG.SHORT)} · Session ${n} · ${X ? esc(X.short || "Extra practice") : "Workbook"}</p><span class="big">${r.score} / ${r.total}</span>
        <p class="sayso">${esc(r.score / r.total >= 0.8 ? "Great work. You are ready for the quiz." : r.score / r.total >= 0.5 ? "Good start. Read the WHY for the questions you missed, then take the quiz." : n === 1 ? "This is your starting point, not a pass or fail. Read the WHY for each question. Then try again." : "Read the WHY for each question you missed. Then look at the reviewer again and try the workbook once more.")}</p>
        <div class="bylvl">${lvl.map(x => `<div>${x[0]}<b>${x[1]} / ${x[2]}</b></div>`).join("")}</div>
        <div style="text-align:start">${strong.length ? `<p><b>✓ Your strong skills:</b> ${esc(strong.join(", "))}</p>` : ""}${weak.length ? `<p><b>➜ Skills to practise:</b> ${esc(weak.map(k => `${k} (${sk[k][0]} of ${sk[k][1]} right)`).join(", "))}</p>` : ""}</div>
        <div class="row" style="justify-content:center;margin:4px 0 10px"><button class="btn soft sm" type="button" data-again>Try ${X ? "it" : "the workbook"} again</button>${X ? `<a class="btn primary sm" href="#/session/${n}/extra">Extra practice <span aria-hidden="true">→</span></a>` : `<a class="btn primary sm" href="#/session/${n}/quiz">Go to the quiz <span aria-hidden="true">→</span></a>`}</div>
        <p class="small muted" style="margin:0">${API.on() ? "✓ Saved. Ms. Maria can see your workbook result. You do not need to send it." : "Saved on this device."}</p></div>`;
    }
    function showKey(a, r) {
      items.forEach((it, i) => reveal(Q(i), it, a[i]));
      $("#wbTop").innerHTML = summary(r);
      $("#wbEnd").innerHTML = `<div class="row" style="margin-top:14px"><button class="btn soft" type="button" id="wbAgain">Try ${X ? "it" : "the workbook"} again</button><a class="btn primary" href="#/session/${n}/${X ? "extra" : "quiz"}" style="flex:1">${X ? "Extra practice" : "Go to the quiz"} <span aria-hidden="true">→</span></a></div>`;
      main.querySelectorAll("#wbAgain,[data-again]").forEach(b => b.onclick = () => { store.del(K("wbA" + n + tag)); store.del(K("wbD" + n + tag)); pageWorkbook(L, X); window.scrollTo(0, 0); });
    }
    if (TEACH) {
      $("#wbTop").innerHTML = `<div class="box t-gold">🎓 <b>Teacher view.</b> Go through the questions with the class, then show the answers and the reasons.</div><button class="btn primary" type="button" id="tShow">Show all answers</button>`;
      $("#tShow").onclick = () => { teacherShow("w", items); $("#tShow").remove(); };
      wire(form); return;
    }
    if (review) { showKey(last, res); return; }
    if (res) $("#wbTop").innerHTML = `<div class="box t-blue">Your last workbook score: <b>${res.score} / ${res.total}</b>. You can do the workbook again here.</div>`;
    wire(form, () => store.set(K("wbD" + n + tag), collect()));
    $("#wbEnd").innerHTML = `<p class="err" id="wbErr" role="alert"></p><button class="btn primary" style="width:100%" type="button" id="wbGo">Submit my workbook</button>`;
    $("#wbGo").onclick = () => {
      const a = collect(), miss = items.map((it, i) => i).filter(i => !answered(items[i], a[i]));
      if (miss.length && !$("#wbGo").dataset.sure) {
        $("#wbErr").textContent = `You have ${miss.length} question${miss.length > 1 ? "s" : ""} with no answer: ${miss.map(i => i + 1).join(", ")}. Answer them, or press Submit again to finish.`;
        $("#wbGo").dataset.sure = 1; Q(miss[0]).scrollIntoView({ behavior: "smooth", block: "center" }); return;
      }
      const ok = items.map((it, i) => correct(it, a[i]));
      const r = { score: ok.filter(Boolean).length, total: items.length, ok, at: new Date().toISOString() };
      const levels = {}; LEVELS.forEach(m => { const xs = items.map((it, i) => i).filter(i => items[i].level === m[0]); levels[m[0]] = xs.filter(i => ok[i]).length + "/" + xs.length; });
      store.set(K("wbA" + n + tag), a); store.del(K("wbD" + n + tag));
      if (X) { const x = ss(n); x.xwb = x.xwb || {}; x.xwb[X.id] = { score: r.score, total: r.total, at: r.at }; levels.extra = X.short || X.title; } else { ss(n).wb = r; ss(n).rev = true; }
      save();
      send({ action: "workbook", session: n, score: r.score, total: r.total, levels, wrong: ok.map((x, i) => x ? 0 : i + 1).filter(Boolean) });
      showKey(a, r); window.scrollTo({ top: 0, behavior: "smooth" });
    };
  }

  /* ---------- 3 · Short quiz: only the final score. No key, no review. Marked by the grade book. ---------- */
  function scoreCard(n, q, i) {
    const d = new Date(q.at);
    return `<div class="score" role="status"><p class="eyebrow">${esc(CFG.SHORT)} · Session ${n} · Short quiz</p><span class="big">${q.score} / ${q.total}</span>
      <p style="margin:6px 0 0"><b class="en">${esc(auth ? auth.name : "")}</b><br><span class="small">Attempt ${i} · ${esc(d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }))}, ${esc(d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }))}${q.secs ? ` · ${Math.floor(q.secs / 60)} min ${q.secs % 60} s` : ""}</span></p></div>
      <div class="box t-rose">📸 <b>Take a screenshot of your score and send it to Ms. Maria.</b><br>The quiz does not show the answers, because you can try again.
        ${CFG.WHATSAPP ? `<div style="margin-top:10px">${waBtn(`Hello Ms. Maria, here is my ${CFG.SHORT} Session ${n} quiz score: ${q.score} / ${q.total} (attempt ${i}). My screenshot is attached.`, "Send my score on WhatsApp", "primary sm")}</div>` : ""}</div>`;
  }
  function pageQuiz(L, fresh) {
    const n = L.n, tries = ss(n).quiz || [], top = `${head(L)}${stepsBar(n, "quiz")}`;
    if (TEACH) {
      main.innerHTML = `${top}<div class="box t-gold">🎓 <b>Teacher view.</b> ${L.quiz.length} questions. Students have ${L.quizMinutes || Math.ceil(L.quiz.length * 1.5)} minutes and see only their score. The answers below come from your grade book.</div>
        <button class="btn primary" type="button" id="tKey">Show the answers</button><p class="err" id="tErr" role="alert"></p>
        <form id="qz">${L.quiz.map((it, i) => qHTML(it, i, L.quiz.length, "z")).join("")}</form>`;
      wire($("#qz"));
      $("#tKey").onclick = async () => {
        const b = $("#tKey"); b.disabled = true; b.innerHTML = '<span class="wait">Getting the answers…</span>';
        try { const r = await API.post({ action: "quizkey", password: TEACH, session: n }); if (!r.ok) throw new Error(r.error); teacherShow("z", L.quiz, r.key); b.remove(); }
        catch (e) { b.disabled = false; b.textContent = "Show the answers"; $("#tErr").textContent = e.message === "nokey" ? "This quiz's answer key is not in the grade book yet. Import quiz-keys.json in the teacher portal." : "Could not get the answers. Sign in to the teacher portal again, then try."; }
      };
      return;
    }
    if (!API.on() || !auth) {
      main.innerHTML = `${top}<div class="box t-gold"><b>The short quiz is not open yet.</b><br>The quiz is marked by Ms. Maria's grade book. It opens when the grade book is connected and you are signed in.</div><a class="btn primary" style="width:100%" href="#/session/${n}/checklist">Go to the checklist <span aria-hidden="true">→</span></a>`; return;
    }
    if (tries.length && !fresh && !store.get(K("qzRun" + n), null)) {
      const q = tries[tries.length - 1];
      main.innerHTML = `${top}${scoreCard(n, q, tries.length)}
        ${tries.length > 1 ? `<p class="small muted">All your attempts: ${tries.map((x, i) => `#${i + 1}: ${x.score}/${x.total}`).join(" · ")}</p>` : ""}
        <button class="btn soft" style="width:100%" type="button" id="qAgain">Try the quiz again</button>
        <a class="btn primary" style="width:100%;margin-top:10px" href="#/session/${n}/checklist">Go to the checklist <span aria-hidden="true">→</span></a>`;
      $("#qAgain").onclick = () => { pageQuiz(L, true); window.scrollTo(0, 0); }; return;
    }
    /* a new attempt is timed. The clock keeps running if the student leaves the page, and answers are kept on the phone until they submit. */
    const mins = L.quizMinutes || Math.ceil(L.quiz.length * 1.5), KS = K("qzRun" + n);
    let run = store.get(KS, null);
    if (!run || !run.order || run.order.length !== L.quiz.length) {
      run = { start: Date.now(), order: L.quiz.map(it => (it.type === "mc" ? it.options.map((_, k) => k).sort(() => Math.random() - 0.5) : null)), a: {} };
      store.set(KS, run);
    }
    const items = L.quiz.map((it, i) => (run.order[i] ? Object.assign({}, it, { _order: run.order[i] }) : it));
    main.innerHTML = `${top}<div class="box t-blue"><b>${items.length} questions · ${mins} minutes.</b> The clock does not stop. When the time ends, your quiz is sent as it is. You see only your final score, and you can try again later.</div>
      <div class="qclock" id="qClock" role="timer" aria-live="off"><span>⏱ <b id="qLeft"></b> left</span><span id="qDone"></span></div>
      <form id="qz">${items.map((it, i) => qHTML(it, i, items.length, "z")).join("")}</form>
      <p class="err" id="qErr" role="alert"></p><button class="btn primary" style="width:100%" type="button" id="qGo">Submit my quiz</button>`;
    const collect = () => items.map((it, i) => read($("#z" + i), it));
    items.forEach((it, i) => write($("#z" + i), it, run.a[i]));
    const count = () => { const a = collect(); $("#qDone").textContent = `${items.filter((it, i) => answered(it, a[i])).length} / ${items.length} answered`; return a; };
    wire($("#qz"), () => { run.a = Object.assign({}, count()); store.set(KS, run); });
    count();
    let sent = false;
    const tick = () => {
      if (!document.body.contains($("#qLeft") || document.createElement("i"))) { clearInterval(tm); return; }
      const left = Math.max(0, Math.round((run.start + mins * 60000 - Date.now()) / 1000));
      $("#qLeft").textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
      $("#qClock").classList.toggle("low", left <= 300);
      if (left === 0 && !sent) { clearInterval(tm); toast("Time is up. Your quiz is being sent."); submit(true); }
    };
    const tm = setInterval(tick, 1000);
    async function submit(timeUp) {
      const a = collect(), miss = items.map((it, i) => i).filter(i => !answered(items[i], a[i])), btn = $("#qGo");
      if (!timeUp && miss.length && !btn.dataset.sure) {
        $("#qErr").textContent = `You have ${miss.length} question${miss.length > 1 ? "s" : ""} with no answer: ${miss.map(i => i + 1).join(", ")}. A blank answer is wrong. Answer them, or press Submit again to finish now.`;
        btn.dataset.sure = 1; $("#z" + miss[0]).scrollIntoView({ behavior: "smooth", block: "center" }); return;
      }
      sent = true; btn.disabled = true; btn.innerHTML = `<span class="wait">Marking your quiz…</span>`;
      const secs = Math.min(mins * 60, Math.round((Date.now() - run.start) / 1000));
      try {
        const r = await API.post({ action: "quiz", code: auth.code, name: auth.name, session: n, answers: a, skills: L.quiz.map(it => it.skill || ""), seconds: secs, blank: miss.length });
        if (!r.ok) throw new Error(r.error || "error");
        clearInterval(tm); store.del(KS);
        (ss(n).quiz = ss(n).quiz || []).push({ score: r.score, total: r.total, at: new Date().toISOString(), secs }); save();
        pageQuiz(L); window.scrollTo(0, 0);
      } catch (e) {
        sent = false; btn.disabled = false; btn.textContent = "Submit my quiz";
        $("#qErr").textContent = e.message === "nokey" ? "This quiz is not ready yet. Please tell Ms. Maria." : e.message === "code" ? "Your access code is not active. Please tell Ms. Maria." : "No internet, or the grade book did not answer. Your answers are still here. Please press Submit again.";
      }
    }
    $("#qGo").onclick = () => submit(false);
    tick();
  }

  /* ---------- Extra practice: supplementary workbooks (optional, not needed for the badge) ---------- */
  function pageExtra(L) {
    const n = L.n, got = ss(n).xwb || {};
    main.innerHTML = `${head(L)}${stepsBar(n, "extra")}
      <div class="box t-blue"><span class="lab">➕ Extra practice</span>More questions for students who want more. These are optional. They do not change your badge. Each one shows the answers and WHY after you submit.</div>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">${L.extra.map((X, i) => `<a class="card t-${["rose", "green", "lav", "gold"][i % 4]} nextc" style="background:var(--c)" href="#/session/${n}/extra/${X.id}"><span aria-hidden="true">✏️</span><b>${esc(X.title)}</b><span class="small">${X.items.length} questions${got[X.id] ? ` · last score ${got[X.id].score} / ${got[X.id].total} ✓` : ""}</span></a>`).join("")}</div>`;
  }

  /* ---------- Essay (Extended Response), Sessions 7–10 ----------
     plan: four planning boxes · paragraph: TELL SHOW PROVE SHOW PROVE CLOSE · full: four paragraphs + revise + S.C.A.N. · timed: 45 minutes, one box, rubric beside it.
     The articles come from essays.json (Ms. Maria's five practice pairs). Work saves on the phone and goes to the grade book when sent. */
  let ESSAYS = null;
  const essaysReady = () => ESSAYS ? Promise.resolve(ESSAYS) : fetch("essays.json", { cache: "no-cache" }).then(r => (r.ok ? r.json() : [])).then(j => (ESSAYS = Array.isArray(j) ? j : []));
  const TRAITS = [["Trait 1 · Arguments and evidence", "Says which writer is better supported. Uses relevant, specific evidence from both articles. Explains the evidence instead of only summarizing."],
    ["Trait 2 · Ideas and organization", "Ideas are developed, not just listed. Clear paragraphs in a logical order, with transitions. A formal tone."],
    ["Trait 3 · Clear, correct English", "Complete sentences, agreement, correct punctuation and word choice. Mistakes do not get in the way of meaning."]];
  const STARTERS = {
    show: ["She writes that “…” (paragraph _).", "He points out that “…” (paragraph _).", "According to ___, “…” (paragraph _)."],
    prove: ["This shows that ", "This matters because ", "This proves that ", "In other words, ", "This weakens the claim that "],
    concede: ["It is true that ", "Even so, "],
    claim: ["___ presents the better-supported argument, because "]
  };
  const PARTS = {
    plan: [["decision", "1 · My decision", "Which writer is better supported? One sentence.", "___ presents the better-supported argument."], ["proofA", "2 · Proof A", "A short quotation with its paragraph number, then why it is strong.", "“…” (paragraph _). This is strong support because …"], ["proofB", "3 · Proof B", "A second quotation, then why it is strong.", "“…” (paragraph _). This is strong support because …"], ["weak", "4 · The weaker writer", "One clear weakness, with a quotation.", "“…” (paragraph _). This is weak because …"]],
    paragraph: [["tell", "TELL", "Say what you will prove. No quotation yet.", "___ proves the point with ___, not guesses."], ["show1", "SHOW", "Your words + a short quotation + (paragraph _).", "She writes that “…” (paragraph _)."], ["prove1", "PROVE", "What does the quotation prove? Why does it matter?", "This shows that …"], ["show2", "SHOW", "A second quotation inside your sentence.", "She adds that “…” (paragraph _)."], ["prove2", "PROVE", "Explain the second quotation. Do not repeat it.", "This matters because …"], ["close", "CLOSE", "Link back to your claim in new words.", "For these reasons, …"]],
    full: [["intro", "1 · Introduction (3 sentences)", "The disagreement · what each writer argues · your claim with “because”.", ""], ["body1", "2 · The stronger writer", "TELL · SHOW · PROVE · SHOW · PROVE.", ""], ["body2", "3 · The weaker writer + concession", "Same moves. Agree with one fair point (“It is true that…”), then turn (“Even so,…”).", ""], ["concl", "4 · Conclusion (3 sentences)", "The fair point · the difference in method · your claim in new words. No new quotations.", ""]],
    timed: [["all", "Your response", "Write your whole response here.", ""]]
  };
  const REVISE = ["My claim is one clear sentence in paragraph 1.", "Every quotation has an explanation after it.", "I agree with one point from the weaker writer, then turn with “Even so”.", "I used the delete test on every explanation.", "My last sentence says the claim in new words."];
  const SCAN = ["S · Subjects and verbs agree (the evidence shows).", "C · Every sentence is complete (no “Because…” alone).", "A · One writer is he or she; writers act in the present (Ramos argues).", "N · No comma splices; full stops inside the quotation marks; it's = it is."];
  const words = s => (String(s || "").trim().match(/[A-Za-z0-9’'-]+/g) || []).length;
  /* live checks: simple, kind, and only about things a computer can see */
  function essayChecks(mode, v) {
    const all = Object.values(v).join("\n"), out = [];
    const quotes = (all.match(/[“"][^”"]{3,}[”"]/g) || []).length, nums = (all.match(/\(paragraph \d+\)/gi) || []).length;
    const proves = (all.match(/\b(this shows|this matters|this proves|in other words|which shows|this weakens)\b/gi) || []).length;
    const add = (ok, good, todo) => out.push([ok, ok ? good : todo]);
    if (mode === "plan") {
      add(/better[- ]supported/i.test(v.decision || ""), "Your decision says who is better supported.", "Say who is better supported (“___ presents the better-supported argument”).");
      add(quotes >= 3, "You have quotations for your proof.", "Put each piece of proof in quotation marks.");
      add(nums >= 3, "Your quotations have paragraph numbers.", "Add the paragraph number after each quotation: (paragraph 2).");
    }
    if (mode === "paragraph" || mode === "full") {
      add(quotes >= 2, `You quote the articles (${quotes} quotation${quotes === 1 ? "" : "s"}).`, "Quote the articles: put the writer's exact words in quotation marks.");
      add(quotes && nums >= quotes, "Every quotation has a paragraph number.", "Add a paragraph number after every quotation: (paragraph 2).");
      add(proves >= quotes && quotes > 0, "Every quotation is explained.", `Explain every quotation: ${quotes} quotation${quotes === 1 ? "" : "s"}, ${proves} explanation${proves === 1 ? "" : "s"} (“This shows that…”).`);
    }
    if (mode === "full") {
      add(/better[- ]supported/i.test(v.intro || "") && /because/i.test(v.intro || ""), "Your claim is in the introduction, with “because”.", "Put your claim in the introduction: “___ presents the better-supported argument, because…”.");
      add(/\b(it is true that|is right that|raises a fair)\b/i.test(v.body2 || "") && /\beven so\b/i.test(v.body2 || ""), "Paragraph 3 has a concession and a turn.", "In paragraph 3, agree with one fair point (“It is true that…”), then turn (“Even so,…”).");
      add(!/[“"][^”"]{3,}[”"]/.test(v.concl || ""), "No new quotations in the conclusion.", "Do not add new quotations in the conclusion.");
    }
    if (mode !== "timed" && /\b(i think|in my opinion|i believe)\b/i.test(all)) out.push([false, "Remove “I think” or “in my opinion”. Judge the evidence, not the topic."]);
    return out;
  }
  async function pageEssay(L) {
    const n = L.n, E = L.essay, mode = E.mode, top = `${head(L)}${stepsBar(n, "essay")}`; main.classList.add("wide");
    main.innerHTML = `${top}<div class="loader"><span class="ldots"><i></i><i></i><i></i><i></i></span><p>Opening the articles…</p></div>`;
    let P; try { P = await essaysReady(); } catch (e) { main.innerHTML = `${top}<div class="box t-peach">The articles did not load. Check your internet and try again.</div>`; return; }
    const KD = K("es" + n), draft = store.get(KD, { pid: (E.practice || [1])[0], v: {}, rev: [], scan: [] }), x = ss(n);
    const list = P.filter(p => !E.practice || E.practice.includes(p.id)), pr = () => P.find(p => p.id === draft.pid) || list[0];
    const sentList = (x.essays || []);
    const timed = mode === "timed", mins = E.minutes || 45;
    const article = (a, i) => `<article class="art" data-art="${i}" ${i ? "hidden" : ""}><h3 class="en">${esc(a.title)}</h3><p class="small muted en" style="margin:0 0 8px">${esc(a.author)}</p>${a.paras.map((t, j) => `<p class="en"><b class="pn">${j + 1}</b>${esc(t)}</p>`).join("")}</article>`;
    const p = pr();
    main.innerHTML = `${top}
      <div class="box t-blue"><span class="lab">✍️ ${esc(E.title || "Essay")}</span>${fmt(E.intro || "")}</div>
      ${!timed && list.length > 1 ? `<label class="field" style="max-width:420px"><span>Choose the articles</span><select id="esPick">${list.map(q => `<option value="${q.id}" ${q.id === p.id ? "selected" : ""}>${esc(q.topic)}</option>`).join("")}</select></label>` : ""}
      <div class="box t-gold en"><span class="lab">The task</span>${esc(p.prompt)}</div>
      ${timed ? `<div class="qclock" id="esClock" role="timer"><span>⏱ <b id="esLeft">${mins}:00</b> left</span><span id="esWords">0 words</span></div>` : ""}
      <div class="esgrid">
        <section class="arts"><div class="atabs" role="tablist">${p.passages.map((a, i) => `<button type="button" role="tab" data-t="${i}" aria-selected="${!i}">${esc(a.tab || "Article " + (i + 1))}</button>`).join("")}</div>${p.passages.map(article).join("")}</section>
        <section class="work">
          ${timed && !x.timedStart ? `<div class="box t-peach"><b>Test mode · ${mins} minutes.</b><br>The clock starts when you press Start and does not stop. No sentence starters and no checks, like the real test. When the time ends, your response is sent as it is.</div><button class="btn primary" type="button" id="esStart" style="width:100%">Start the ${mins} minutes</button>` : `
          <form id="esForm">${PARTS[mode].map(pt => `<label class="esbox"><span><b>${esc(pt[1])}</b>${pt[2] ? `<small>${esc(pt[2])}</small>` : ""}</span><textarea class="en" name="${pt[0]}" rows="${timed ? 22 : mode === "full" ? 7 : 3}" placeholder="${esc(pt[3])}" spellcheck="${timed ? "false" : "true"}">${esc(draft.v[pt[0]] || "")}</textarea></label>`).join("")}</form>
          ${!timed ? `<div class="chips" aria-label="Sentence starters"><span class="small muted">Tap to add a starter to the box you are writing in:</span><div class="row">${[...STARTERS.show, ...STARTERS.prove, ...(mode === "full" || mode === "plan" ? [...STARTERS.concede, ...STARTERS.claim] : [])].map(s => `<button type="button" class="chipb" data-s="${esc(s)}">${esc(s.replace(/ $/, "…"))}</button>`).join("")}</div></div>` : ""}
          <p class="small" id="esCount"></p>
          ${!timed ? `<div class="box" id="esChecks" aria-live="polite"></div>` : ""}
          ${mode === "full" ? `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));margin-top:10px"><div class="card t-lav" style="background:var(--c)"><h3>Revise · the argument</h3>${REVISE.map((r, i) => `<label class="ck"><input type="checkbox" data-rev="${i}" ${draft.rev[i] ? "checked" : ""}><span>${esc(r)}</span></label>`).join("")}</div><div class="card t-green" style="background:var(--c)"><h3>Edit · S.C.A.N.</h3>${SCAN.map((r, i) => `<label class="ck"><input type="checkbox" data-scan="${i}" ${draft.scan[i] ? "checked" : ""}><span>${esc(r)}</span></label>`).join("")}</div></div>` : ""}
          <p class="err" id="esErr" role="alert"></p>
          <button class="btn primary" type="button" id="esSend" style="width:100%">${API.on() && auth && !TEACH ? "Send to Ms. Maria" : "Save"}</button>`}
          ${mode === "full" || timed ? `<details class="rubric" ${timed ? "open" : ""}><summary>📋 How the essay is scored (0, 1 or 2 points each)</summary>${TRAITS.map(tr => `<p><b>${esc(tr[0])}</b><br>${esc(tr[1])}</p>`).join("")}</details>` : ""}
          <div id="esMine"></div>
        </section>
      </div>`;
    main.querySelectorAll(".atabs [data-t]").forEach(b => b.onclick = () => { main.querySelectorAll(".atabs [data-t]").forEach(o => o.setAttribute("aria-selected", o === b)); main.querySelectorAll(".art").forEach(a => a.hidden = a.dataset.art !== b.dataset.t); });
    const pick = $("#esPick"); if (pick) pick.onchange = () => { draft.pid = +pick.value; store.set(KD, draft); pageEssay(L); };
    if ($("#esStart")) { $("#esStart").onclick = () => { x.timedStart = Date.now(); x.timedPid = draft.pid; save(); pageEssay(L); }; showMine(); return; }
    const form = $("#esForm"), val = () => { const v = {}; form.querySelectorAll("textarea").forEach(t => v[t.name] = t.value); return v; };
    let last = form.querySelector("textarea");
    form.addEventListener("focusin", e => { if (e.target.matches("textarea")) last = e.target; });
    main.querySelectorAll(".chips [data-s]").forEach(b => b.onclick = () => { const t = last, s = b.dataset.s, at = t.selectionStart ?? t.value.length; t.value = t.value.slice(0, at) + (at && !/\s$/.test(t.value.slice(0, at)) ? " " : "") + s + t.value.slice(at); t.focus(); refresh(); });
    main.querySelectorAll("[data-rev]").forEach(c => c.onchange = () => { draft.rev[+c.dataset.rev] = c.checked; store.set(KD, draft); });
    main.querySelectorAll("[data-scan]").forEach(c => c.onchange = () => { draft.scan[+c.dataset.scan] = c.checked; store.set(KD, draft); });
    function refresh() {
      draft.v = val(); store.set(KD, draft);
      const w = words(Object.values(draft.v).join(" ")), tgt = mode === "full" || timed ? " · target 400–450" : "";
      $("#esCount").textContent = `${w} words${tgt} · ${Object.values(draft.v).join("\n\n").split(/\n\s*\n/).filter(s => s.trim()).length} paragraph(s)`;
      if ($("#esWords")) $("#esWords").textContent = w + " words";
      const c = $("#esChecks"); if (c) { const ch = essayChecks(mode, draft.v); c.innerHTML = `<span class="lab">Check as you write</span>${ch.map(k => `<div class="chk ${k[0] ? "ok" : "todo"}"><span class="mark ${k[0] ? "ok" : "bad"}" aria-hidden="true">${k[0] ? "✓" : "!"}</span>${esc(k[1])}</div>`).join("")}<p class="small muted" style="margin:6px 0 0">A computer finds some problems and misses others. Ms. Maria reads every essay.</p>`; }
    }
    form.addEventListener("input", refresh); refresh();
    let tm = null;
    if (timed) {
      const end = x.timedStart + mins * 60000;
      const tick = () => { if (!document.body.contains($("#esLeft") || document.createElement("i"))) { clearInterval(tm); return; } const left = Math.max(0, Math.round((end - Date.now()) / 1000)); $("#esLeft").textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0"); $("#esClock").classList.toggle("low", left <= 300); if (!left) { clearInterval(tm); toast("Time is up. Your response is being sent."); submit(true); } };
      tm = setInterval(tick, 1000); tick();
    }
    async function submit(timeUp) {
      const v = val(), text = PARTS[mode].map(pt => v[pt[0]].trim()).filter(Boolean).join("\n\n"), w = words(text), btn = $("#esSend");
      if (!timeUp && w < (mode === "plan" ? 15 : mode === "paragraph" ? 40 : 120)) { $("#esErr").textContent = "Write a little more before you send it."; return; }
      if (tm) clearInterval(tm);
      const rec = { at: new Date().toISOString(), mode, pid: draft.pid, words: w, secs: timed ? Math.round((Date.now() - x.timedStart) / 1000) : 0 };
      if (API.on() && auth && !TEACH) {
        btn.disabled = true; btn.innerHTML = `<span class="wait">Sending…</span>`;
        try { const r = await API.post({ action: "essay", code: auth.code, name: auth.name, session: n, mode, practice: pr().topic, text, words: w, seconds: rec.secs }); if (!r.ok) throw new Error(r.error); rec.id = r.id; }
        catch (e) { btn.disabled = false; btn.textContent = "Send to Ms. Maria"; $("#esErr").textContent = "No internet, or the grade book did not answer. Your writing is still here. Please try again."; return; }
      }
      (x.essays = x.essays || []).push(rec); if (timed) { delete x.timedStart; } save();
      if (timed) store.del(KD);
      toast(API.on() && auth && !TEACH ? "Sent. Ms. Maria will mark it." : "Saved on this device.");
      pageEssay(L);
    }
    $("#esSend").onclick = () => submit(false);
    showMine();
    async function showMine() {
      const box = $("#esMine"); if (!box) return;
      const mine = (ss(n).essays || []);
      if (!mine.length) return;
      const me = ss(n).self || {};
      box.innerHTML = `<div class="sh"><span class="no">✓</span><h2>Sent</h2></div><p class="small">${mine.length} response${mine.length > 1 ? "s" : ""} sent for this session. Ms. Maria's marks appear here.</p><div id="esMarks"></div>
        ${timed ? `<form id="esSelf" class="card t-lav" style="background:var(--c);margin-top:12px"><h3>Score your own essay first</h3><p class="small">Read your response again with the rubric. Give yourself 0, 1 or 2 for each trait. Then compare with Ms. Maria's marks.</p>
          ${TRAITS.map((tr, i) => `<fieldset class="selfr"><legend>${esc(tr[0])}</legend>${[0, 1, 2].map(v => `<label><input type="radio" name="s${i}" value="${v}" ${me["s" + i] === v ? "checked" : ""}> ${v}</label>`).join("")}</fieldset>`).join("")}
          <label class="esbox"><span><b>After the essay: what will I do better next time?</b><small>Time plan? More explanation? Fewer mistakes?</small></span><textarea name="next" rows="3">${esc(me.next || "")}</textarea></label>
          <button class="btn primary sm" type="submit">Save</button></form>` : ""}`;
      const sf = $("#esSelf"); if (sf) sf.onsubmit = e => { e.preventDefault(); const o = { next: sf.next.value.trim() }; [0, 1, 2].forEach(i => { const r = sf.querySelector(`[name=s${i}]:checked`); if (r) o["s" + i] = +r.value; }); ss(n).self = o; save(); toast("Saved."); };
      if (!API.on() || !auth || TEACH) return;
      try {
        const r = await API.post({ action: "myessays", code: auth.code, session: n });
        if (r.ok && r.essays.length) $("#esMarks").innerHTML = r.essays.map(e => `<div class="card" style="margin:8px 0"><p class="small muted" style="margin:0">${esc(new Date(e.at).toLocaleDateString())} · ${esc(e.practice)} · ${e.words} words</p>
          ${e.marked ? `<div class="bylvl">${[e.t1, e.t2, e.t3].map((v, i) => `<div>${esc(TRAITS[i][0].split(" · ")[1])}<b>${v} / 2</b></div>`).join("")}</div><p style="margin:0"><b>Total ${e.t1 + e.t2 + e.t3} / 6.</b> ${e.comment ? "Ms. Maria: " + esc(e.comment) : ""}</p>` : `<p style="margin:6px 0 0">⏳ Not marked yet.</p>`}</div>`).join("");
      } catch (e) {}
    }
  }

  /* ---------- Mock test (RLA Session 12): sections with their own clock, a break between sections, then an error analysis ----------
     The answers are marked by the grade book (key "rla-mock-12"); the site never has them. The essay section goes to the Essays tab. */
  const mockItems = L => (L.mock ? L.mock.sections.flatMap(s => s.items || []) : []);
  async function pageMock(L) {
    const n = L.n, M = L.mock, x = ss(n), top = `${head(L)}${stepsBar(n, "mock")}`, all = mockItems(L);
    let base = 0; const secs = M.sections.map(s => { const o = Object.assign({}, s, { from: base }); base += (s.items || []).length; return o; });
    const flow = []; secs.forEach((s, i) => { flow.push(Object.assign({ kind: s.essay ? "essay" : "q" }, s)); if (M.breakAfter === i + 1) flow.push({ kind: "break", title: "Break", minutes: M.breakMinutes || 10 }); });
    const clock = s => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    await essaysReady().catch(() => {});
    const shape = `<div class="mkmap">${flow.map((f, i) => `<div class="mk ${f.kind}"><b>${f.kind === "break" ? "☕ " : f.kind === "essay" ? "✍️ " : "📝 "}${esc(f.title)}</b><span>${f.minutes} min${f.items ? " · " + f.items.length + " questions" : ""}</span></div>`).join("")}</div>`;
    if (TEACH) {
      main.innerHTML = `${top}<div class="box t-gold">🎓 <b>Teacher view.</b> The whole practice test, section by section. Nothing is timed or saved here.</div>${shape}
        <button class="btn primary" type="button" id="tKey">Show the answers</button><p class="err" id="tErr" role="alert"></p>
        <form id="mk">${secs.map(s => `<h2 class="mksec">${esc(s.title)}</h2>${s.essay ? `<div class="box t-blue">The Extended Response uses the article pair “${esc(((ESSAYS || []).find(p => p.id === M.practice) || {}).topic || "practice " + M.practice)}”. Open Session 10's essay page to show students the articles.</div>` : s.items.map((it, j) => qHTML(it, s.from + j, all.length, "m")).join("")}`).join("")}</form>`;
      wire($("#mk"));
      $("#tKey").onclick = async () => {
        const b = $("#tKey"); b.disabled = true; b.innerHTML = '<span class="wait">Getting the answers…</span>';
        try { const r = await API.post({ action: "quizkey", password: TEACH, session: n, mock: true }); if (!r.ok) throw new Error(r.error); teacherShow("m", all, r.key); b.remove(); }
        catch (e) { b.disabled = false; b.textContent = "Show the answers"; $("#tErr").textContent = e.message === "nokey" ? "The practice test key is not in the grade book yet. Import quiz-keys.json in the teacher portal." : "Could not get the answers. Sign in to the teacher portal again, then try."; }
      };
      return;
    }
    if (!API.on() || !auth) { main.innerHTML = `${top}<div class="box t-gold"><b>The practice test is not open yet.</b><br>It is marked by Ms. Maria's grade book. It opens when the grade book is connected and you are signed in.</div>${shape}`; return; }
    const KR = K("mkRun" + n); let run = store.get(KR, null);
    const P = await essaysReady().catch(() => []), pr = P.find(p => p.id === M.practice) || P[0];
    const save2 = () => store.set(KR, run);
    /* ---- start screen, or the result of the last attempt ---- */
    if (!run) {
      const last = (x.mocks || [])[(x.mocks || []).length - 1];
      main.innerHTML = `${top}${last ? result(last) : ""}
        <div class="box t-blue"><span class="lab">📋 ${esc(M.title || "Practice test")}</span>${fmt(M.intro || "")}</div>${shape}
        <div class="box t-peach"><b>Before you start</b><ul style="margin:6px 0 0;padding-inline-start:1.2em"><li>Each section has its own clock. It does not stop if you leave the page.</li><li>When a section ends, you cannot go back to it.</li><li>The break is yours. Press Start when you are ready for the next section.</li><li>You see your score and the skills to practise at the end, not the answers.</li></ul></div>
        <button class="btn primary" type="button" id="mkGo" style="width:100%">${last ? "Take the practice test again" : "Start Section 1"}</button>`;
      if (last) wirePlan(last);
      $("#mkGo").onclick = () => { run = { st: 0, t0: Date.now(), a: {}, essay: "", used: {} }; save2(); pageMock(L); window.scrollTo(0, 0); };
      return;
    }
    const f = flow[run.st]; if (!f) return finish();
    const left = () => Math.max(0, Math.round((run.t0 + f.minutes * 60000 - Date.now()) / 1000));
    const next = () => { clearInterval(tm); run.used[run.st] = Math.round((Date.now() - run.t0) / 1000); run.st++; run.t0 = Date.now(); save2(); if (run.st >= flow.length) finish(); else { pageMock(L); window.scrollTo(0, 0); } };
    const prog = `<p class="small muted" style="margin:0 0 6px">Part ${run.st + 1} of ${flow.length}</p>`;
    let tm = null;
    if (f.kind === "break") {
      main.innerHTML = `${top}${prog}<div class="score" role="status"><p class="eyebrow">Break</p><span class="big" id="mkLeft">${clock(left())}</span><p>Stand up, drink some water, rest your eyes.<br>The next section starts only when you press the button.</p></div>
        <button class="btn primary" type="button" id="mkNext" style="width:100%">Start ${esc(flow[run.st + 1].title)}</button>`;
      tm = setInterval(() => { if (!$("#mkLeft")) return clearInterval(tm); const l = left(); $("#mkLeft").textContent = l ? clock(l) : "Break over"; if (!l) clearInterval(tm); }, 1000);
      $("#mkNext").onclick = () => next(); return;
    }
    main.innerHTML = `${top}${prog}<h2 style="margin:4px 0 8px">${esc(f.title)}</h2>
      <div class="qclock" id="mkClock" role="timer" aria-live="off"><span>⏱ <b id="mkLeft"></b> left in this section</span><span id="mkDone"></span></div>
      ${f.kind === "essay" ? `<div class="box t-gold en"><span class="lab">The task</span>${esc(pr.prompt)}</div>
        <div class="esgrid"><section class="arts"><div class="atabs" role="tablist">${pr.passages.map((a, i) => `<button type="button" role="tab" data-t="${i}" aria-selected="${!i}">${esc(a.tab)}</button>`).join("")}</div>${pr.passages.map((a, i) => `<article class="art" data-art="${i}" ${i ? "hidden" : ""}><h3 class="en">${esc(a.title)}</h3><p class="small muted en" style="margin:0 0 8px">${esc(a.author)}</p>${a.paras.map((t, j) => `<p class="en"><b class="pn">${j + 1}</b>${esc(t)}</p>`).join("")}</article>`).join("")}</section>
        <section class="work"><label class="esbox"><span><b>Your response</b></span><textarea class="en" id="mkEssay" rows="22" spellcheck="false">${esc(run.essay)}</textarea></label>
        <details class="rubric" open><summary>📋 How the essay is scored (0, 1 or 2 points each)</summary>${TRAITS.map(tr => `<p><b>${esc(tr[0])}</b><br>${esc(tr[1])}</p>`).join("")}</details></section></div>`
      : `<form id="mk">${f.items.map((it, j) => qHTML(it, f.from + j, all.length, "m")).join("")}</form>`}
      <p class="err" id="mkErr" role="alert"></p><button class="btn primary" type="button" id="mkNext" style="width:100%">Finish this section</button>`;
    if (f.kind === "essay") {
      main.classList.add("wide");
      main.querySelectorAll(".atabs [data-t]").forEach(b => b.onclick = () => { main.querySelectorAll(".atabs [data-t]").forEach(o => o.setAttribute("aria-selected", o === b)); main.querySelectorAll(".art").forEach(a => a.hidden = a.dataset.art !== b.dataset.t); });
      const ta = $("#mkEssay"), wc = () => { $("#mkDone").textContent = words(ta.value) + " words"; };
      ta.oninput = () => { run.essay = ta.value; save2(); wc(); }; wc();
    } else {
      const form = $("#mk"), Q = g => $("#m" + g);
      f.items.forEach((it, j) => write(Q(f.from + j), it, run.a[f.from + j]));
      const count = () => { f.items.forEach((it, j) => { run.a[f.from + j] = read(Q(f.from + j), it); }); save2(); $("#mkDone").textContent = `${f.items.filter((it, j) => answered(it, run.a[f.from + j])).length} / ${f.items.length} answered`; };
      wire(form, count); count();
    }
    const tick = () => { if (!$("#mkLeft")) return clearInterval(tm); const l = left(); $("#mkLeft").textContent = clock(l); $("#mkClock").classList.toggle("low", l <= 300); if (!l) { toast("Time is up for this section."); next(); } };
    tm = setInterval(tick, 1000); tick();
    $("#mkNext").onclick = () => {
      const b = $("#mkNext");
      if (f.kind === "q") { const miss = f.items.map((it, j) => f.from + j).filter(g => !answered(all[g], run.a[g])); if (miss.length && !b.dataset.sure) { $("#mkErr").textContent = `You have ${miss.length} question${miss.length > 1 ? "s" : ""} with no answer: ${miss.map(g => g + 1).join(", ")}. You cannot come back to this section. Answer them, or press the button again.`; b.dataset.sure = 1; return; } }
      else if (!b.dataset.sure && words(run.essay) < 150) { $("#mkErr").textContent = "Your response is short. You still have time. Press the button again to finish anyway."; b.dataset.sure = 1; return; }
      next();
    };
    async function finish() {
      main.innerHTML = `${top}<div class="loader"><span class="ldots"><i></i><i></i><i></i><i></i></span><p>Marking your practice test…</p></div>`;
      const answers = all.map((it, g) => run.a[g] == null ? null : run.a[g]), mins = Math.round(Object.values(run.used).reduce((s, v) => s + v, 0) / 60);
      try {
        if (run.essay.trim() && !run.essaySent) { const r = await API.post({ action: "essay", code: auth.code, name: auth.name, session: n, mode: "mock", practice: pr.topic, text: run.essay.trim(), words: words(run.essay), seconds: run.used[flow.findIndex(z => z.kind === "essay")] || 0 }); if (r.ok) { run.essaySent = true; save2(); (x.essays = x.essays || []).push({ at: new Date().toISOString(), mode: "mock", words: words(run.essay) }); } }
        const r = await API.post({ action: "mock", code: auth.code, name: auth.name, session: n, answers, skills: all.map(it => it.skill || ""), minutes: mins });
        if (!r.ok) throw new Error(r.error);
        const rec = { score: r.score, total: r.total, bySkill: r.bySkill, wrong: r.wrong, at: new Date().toISOString(), mins, blank: answers.filter((a, g) => !answered(all[g], a)).length };
        (x.mocks = x.mocks || []).push(rec); store.del(KR); save(); run = null;
        pageMock(L); window.scrollTo(0, 0);
      } catch (e) {
        main.innerHTML = `${top}<div class="box t-peach">${e.message === "nokey" ? "The practice test is not ready yet. Please tell Ms. Maria." : "No internet, or the grade book did not answer. Your answers are saved on this phone."}</div><button class="btn primary" type="button" id="mkRetry" style="width:100%">Try again</button>`;
        $("#mkRetry").onclick = finish;
      }
    }
    function result(r) {
      const sk = Object.entries(r.bySkill || {}).map(([k, v]) => [k, v[0], v[1]]).sort((a, b) => a[1] / a[2] - b[1] / b[2]);
      const pct = Math.round(r.score / r.total * 100), skillOf = g => (all[g - 1] || {}).skill || "";
      return `<div class="score" role="status"><p class="eyebrow">${esc(CFG.SHORT)} · Practice test</p><span class="big">${r.score} / ${r.total}</span>
          <p style="margin:6px 0 0"><b class="en">${esc(auth.name)}</b> · ${pct}% of the questions${r.mins ? ` · ${r.mins} minutes` : ""}</p>
          <p class="small" style="margin:6px 0 0">This is a class practice test, not a GED® score.${M.sections.some(z => z.essay) ? " Your essay is marked by Ms. Maria." : ""}</p></div>
        <div class="sh"><span class="no">1</span><h2>Your skills</h2></div>
        ${(() => { const row = s => `<tr><td>${esc(s[0])}</td><td>${s[1]} / ${s[2]}</td><td>${s[1] / s[2] >= 0.75 ? '<span class="mark ok" aria-hidden="true">✓</span> strong' : '<span class="mark bad" aria-hidden="true">!</span> practise'}</td></tr>`, tb = l => `<div class="scroll"><table class="tbl"><thead><tr><th>Skill</th><th>Right</th><th></th></tr></thead><tbody>${l.map(row).join("")}</tbody></table></div>`, weak = sk.filter(s => s[1] / s[2] < 0.75), strong = sk.filter(s => s[1] / s[2] >= 0.75);
          return `${weak.length ? `<p><b>Skills to practise (${weak.length})</b></p>${tb(weak)}` : `<p>✓ Every skill is strong.</p>`}${strong.length ? `<details class="card" style="margin-top:10px"><summary style="cursor:pointer;min-height:40px;font-weight:600">✓ Strong skills (${strong.length})</summary>${tb(strong)}</details>` : ""}`; })()}
        <div class="sh"><span class="no">2</span><h2>What I got wrong</h2></div>
        ${(r.wrong || []).length ? `<p class="small">For each question, choose why you got it wrong and write what you will do next time. This is your error log.</p>
        <form id="elog"><div class="scroll"><table class="tbl elog"><thead><tr><th>Q</th><th>Skill</th><th>Why I was wrong</th><th>My next strategy</th></tr></thead><tbody>${(r.wrong || []).map(g => { const e = (x.elog || {})[g] || {}; return `<tr><td><b>${g}</b></td><td>${esc(skillOf(g))}</td><td><select name="w${g}" aria-label="Why question ${g} was wrong"><option value="">Choose…</option>${WHY.map(w => `<option ${e.why === w ? "selected" : ""}>${esc(w)}</option>`).join("")}</select></td><td><input name="n${g}" value="${esc(e.next || "")}" aria-label="Next strategy for question ${g}" maxlength="200"></td></tr>`; }).join("")}</tbody></table></div>
        <button class="btn soft sm" type="submit" style="margin-top:8px">Save my error log</button></form>` : "<p>Nothing. Excellent work!</p>"}
        <div class="sh"><span class="no">3</span><h2>My readiness plan</h2></div>
        <form id="plan" class="card">${PLAN.map((q, i) => `<label class="esbox"><span><b>${esc(q[0])}</b><small>${esc(q[1])}</small></span><textarea name="p${i}" rows="2">${esc(((x.plan || {})["p" + i]) || "")}</textarea></label>`).join("")}
          <button class="btn primary" type="submit">Save my plan</button> <span class="small muted">Ms. Maria can see your plan.</span></form>
        ${CFG.WHATSAPP ? `<div class="row" style="margin:12px 0">${waBtn(`Hello Ms. Maria, I finished the ${CFG.SHORT} practice test: ${r.score} / ${r.total}. Skills to practise: ${sk.filter(s => s[1] / s[2] < 0.75).map(s => s[0]).join(", ") || "none"}.`, "Send my result on WhatsApp", "primary sm")}</div>` : ""}`;
    }
    function wirePlan() {
      const el = $("#elog"); if (el) el.onsubmit = e => { e.preventDefault(); x.elog = {}; el.querySelectorAll("select").forEach(sel => { const g = sel.name.slice(1); x.elog[g] = { why: sel.value, next: el["n" + g].value.trim() }; }); save(); toast("Your error log is saved."); };
      const f = $("#plan"); if (!f) return; f.onsubmit = e => { e.preventDefault(); x.plan = {}; PLAN.forEach((_, i) => { x.plan["p" + i] = f["p" + i].value.trim(); }); save(); toast("Your plan is saved."); }; }
  }
  const WHY = ["I did not know the skill", "I misread the question", "I fell for a trap answer", "I ran out of time", "I made a calculation mistake"];
  const PLAN = [["What I got wrong", "Which skills and question types?"], ["Why I got it wrong", "Did not know the rule? Read too fast? Ran out of time?"], ["What I will practise", "Which sessions and workbooks will I do again?"], ["My strategy next time", "One thing I will do differently in the test."], ["Before the GED® test", "What I will do each week until my test day."]];

  /* ---------- 4 · Checklist and badge ---------- */
  function pageChecklist(L) {
    const n = L.n, x = ss(n); x.check = x.check || L.checklist.map(() => false);
    const draw = () => {
      const d = partsDone(n), all = x.check.every(Boolean), need = [!d.reviewer && "read the reviewer", !d.workbook && "submit the workbook", API.on() && L.quiz && L.quiz.length && !d.quiz && "take the short quiz", API.on() && L.mock && !d.mock && "take the practice test", L.essay && !d.essay && "send your essay practice"].filter(Boolean);
      const earned = all && !need.length;
      if (earned && !x.badge) { x.badge = new Date().toISOString(); save(); toast("🏅 Session " + n + " badge earned!"); }
      main.innerHTML = `${head(L)}${stepsBar(n, "checklist")}<h3>Tick what you can do now</h3><p class="muted small">Be honest. If you cannot tick a box, read that part again or ask Ms. Maria.</p>
        <div class="card">${L.checklist.map((c, i) => `<label class="ck"><input type="checkbox" data-c="${i}" ${x.check[i] ? "checked" : ""}><span>I can ${fmt(c)}</span></label>`).join("")}</div>
        <div class="box t-gold" style="text-align:center;margin-top:14px"><div class="badge ${x.badge ? "" : "off"}" aria-hidden="true">🏅</div><b>Session ${n} badge${x.badge ? " earned ✓" : ""}</b><br>
        <span class="small">${x.badge ? "Well done. Ms. Maria can see that you finished this session." : need.length ? "To earn it, you still need to: " + esc(need.join(", ")) + "." : "Tick every box to earn it."}</span></div>
        ${x.badge && ready(n + 1) ? `<a class="btn primary" style="width:100%;margin-top:12px" href="#/session/${n + 1}">Go to Session ${n + 1} <span aria-hidden="true">→</span></a>` : `<a class="btn soft" style="width:100%;margin-top:12px" href="#/sessions">All sessions</a>`}`;
      main.querySelectorAll("[data-c]").forEach(c => c.onchange = () => { x.check[+c.dataset.c] = c.checked; save(); draw(); });
    };
    draw();
  }

  /* ---------- My progress ---------- */
  function pageMe() {
    const rows = COURSE.sessions.map(s => { const x = state.s[s.n] || {}; return `<tr><td>${s.n}</td><td style="white-space:normal;min-width:150px">${esc(s.title)}</td><td>${x.rev ? "✓" : "–"}</td><td>${x.wb ? x.wb.score + "/" + x.wb.total : "–"}</td><td>${x.quiz && x.quiz.length ? x.quiz.map(q => q.score + "/" + q.total).join(", ") : "–"}</td><td>${x.badge ? "🏅" : "–"}</td></tr>`; }).join("");
    const S = COURSE.sessions.map(s => state.s[s.n] || {}), wbs = S.filter(x => x.wb), qz = S.flatMap(x => x.quiz || []);
    const wbAvg = wbs.length ? Math.round(wbs.reduce((a, x) => a + x.wb.score / x.wb.total, 0) / wbs.length * 100) : 0;
    const best = S.map(x => (x.quiz && x.quiz.length ? Math.max(...x.quiz.map(q => q.score / q.total)) : null)).filter(v => v !== null);
    const qAvg = best.length ? Math.round(best.reduce((a, v) => a + v, 0) / best.length * 100) : 0;
    const stat = (tone, icon, label, val, sub) => `<div class="stat t-${tone}"><span aria-hidden="true">${icon}</span><small>${label}</small><b>${val}</b><em>${sub}</em></div>`;
    main.innerHTML = `${banner("📈", CFG.COURSE, t("progress"), auth ? `<b class="en">${esc(auth.name)}</b>` : "Your progress is saved on this device.")}${preview()}
      <div class="stats">
        ${stat("rose", "🏅", "Sessions complete", `${doneCount()} / ${CFG.SESSIONS}`, "reviewer, workbook, quiz and checklist")}
        ${stat("blue", "✏️", "Workbooks", `${wbs.length}`, wbs.length ? `average ${wbAvg}%` : "none submitted yet")}
        ${stat("green", "📝", "Quiz attempts", `${qz.length}`, best.length ? `best scores average ${qAvg}%` : "no quiz yet")}
        ${stat("gold", "⭐", "Badges", `${doneCount()}`, doneCount() ? "well done!" : "finish a session to earn one")}
      </div>
      <div class="sh"><span class="no">01</span><h2>Badges</h2></div><div class="badges">${COURSE.sessions.map(s => `<div class="t-${tone(s.n)}"><div class="badge ${(state.s[s.n] || {}).badge ? "" : "off"}" aria-hidden="true">${(state.s[s.n] || {}).badge ? "🏅" : s.n}</div>Session ${s.n}<span class="sr">${(state.s[s.n] || {}).badge ? " earned" : " not earned yet"}</span></div>`).join("")}</div>
      <div class="sh"><span class="no">02</span><h2>Scores</h2></div><div class="scroll"><table class="tbl ptable"><thead><tr><th>#</th><th>Session</th><th>Reviewer</th><th>Workbook</th><th>Quiz attempts</th><th>Badge</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  /* ---------- Syllabus ---------- */
  function pageSyllabus() {
    main.innerHTML = `${banner("🧭", "12-session syllabus", CFG.COURSE, "Prepared for Learnovate students by Ms. Maria.", `<div class="row" style="margin-top:12px"><a class="btn primary sm" href="syllabus.pdf" target="_blank" rel="noopener">⬇️ Download the syllabus (PDF)</a></div>`)}
      <div class="box t-blue"><span class="lab">Course goal</span>${esc(COURSE.goal)}</div>
      <div class="sh"><span class="no">01</span><h2>By the end, you can</h2></div><ul>${COURSE.outcomes.map(o => `<li>${esc(o)}</li>`).join("")}</ul>
      <div class="sh"><span class="no">02</span><h2>The twelve sessions</h2></div>
      ${COURSE.phases.map(p => `<p class="phase">${esc(p.name)}</p>${COURSE.sessions.filter(s => p.sessions.includes(s.n)).map(s => `<div class="card t-${tone(s.n)}" style="margin:8px 0"><span class="pill" style="border:1.5px solid var(--b)">Session ${s.n}</span><h3>${esc(s.title)}</h3><ul style="margin:0;padding-inline-start:1.2em">${s.topics.map(x => `<li>${esc(x)}</li>`).join("")}</ul>${s.key ? `<p class="small" style="margin:8px 0 0"><b>Key question:</b> ${esc(s.key)}</p>` : ""}</div>`).join("")}`).join("")}
      <div class="sh"><span class="no">03</span><h2>What you can do by Session 12</h2></div><div class="grid">${COURSE.cando.map((c, i) => `<div class="pillar t-${tone(i + 1)}"><small>${esc(c[0])}</small>${esc(c[1])}</div>`).join("")}</div>`;
  }

  /* ---------- Help ---------- */
  function pageHelp() {
    const H = (q, a) => `<details class="card" style="margin:8px 0"><summary style="font-weight:600;cursor:pointer;min-height:44px">${q}</summary><div style="margin-top:8px">${a}</div></details>`;
    main.innerHTML = `${banner("💬", "The GED Academy", t("help"), "Quick answers about signing in, studying and the quiz. Still stuck? Write to Ms. Maria.")}
      ${H("How do I sign in?", "<p>Ms. Maria gives you an access code. Type the code and your full name. You sign in one time on each phone or computer.</p>")}
      ${H("What do I do in each session?", "<ol><li><b>Slides:</b> look at the main ideas, one slide at a time.</li><li><b>Reviewer:</b> read the notes and examples.</li><li><b>Workbook:</b> answer the questions. After you submit, you see each answer and why.</li><li><b>Quiz:</b> take the short quiz. You see your score only. You can try again.</li><li><b>Checklist:</b> tick what you can do, and earn the badge.</li></ol>")}
      ${H("Do I need to send my work to Ms. Maria?", "<p>No. Your progress, workbook results and quiz scores go to Ms. Maria by themselves. After a quiz, please also take a screenshot of your score and send it to her.</p>")}
      ${H("Why does the quiz not show the answers?", "<p>You can take the quiz again. So the quiz shows your score only. The workbook shows every answer and the reason.</p>")}
      ${H("How do I change the language?", "<p>Press the 🌐 button at the top. Menus change to your language. You can also translate the explanations. Passages and questions always stay in English, like the real test.</p>")}
      ${H("How do I put this on my phone like an app?", "<p><b>Android (Chrome):</b> press ⋮ and then “Add to Home screen” or “Install app”.</p><p><b>iPhone (Safari):</b> press the Share button and then “Add to Home Screen”.</p>")}
      ${H("I have no internet. Can I study?", "<p>Pages you opened before still open. Your work is saved on your phone and goes to Ms. Maria when the internet is back. The short quiz needs internet.</p>")}
      <div class="row" style="margin-top:10px"><a class="btn primary" href="mailto:${esc(CFG.EMAIL)}?subject=${encodeURIComponent("Help: The GED Academy · " + CFG.SHORT)}">✉️ Email Ms. Maria</a>${waBtn("Hello Ms. Maria, I need help with The GED Academy (" + CFG.SHORT + ").", "WhatsApp Ms. Maria", "sm")}</div>`;
  }

  /* ---------- router ---------- */
  async function route() {
    const h = location.hash.replace(/^#\/?/, "").split("/"), page = h[0] || "home";
    main.classList.remove("gatev");
    main.classList.toggle("wide", page === "home" || (API.on() && !auth && page !== "help" && page !== "syllabus"));
    document.querySelectorAll(".tabs a, .navl a").forEach(a => { const p = a.getAttribute("href").replace(/^#\/?/, "") || "home"; (p === page || (p === "sessions" && page === "session")) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); });
    if (API.on() && !auth && page !== "help" && page !== "syllabus") return gate();
    if (TEACH && !document.getElementById("teachBar")) {
      const bar = document.createElement("div"); bar.id = "teachBar"; bar.className = "teachbar notranslate"; bar.setAttribute("translate", "no");
      bar.innerHTML = `<div class="wrap"><span>🎓 <b>Teacher view</b> · nothing is saved</span><a class="btn sm" href="../teacher/#teach">← Teacher portal</a></div>`;
      document.body.insertBefore(bar, document.body.firstChild);
    }
    if (page === "session") {
      const n = +h[1], s = sess(n);
      if (!s) { location.hash = "#/sessions"; return; }
      if (!ready(n)) { main.innerHTML = `<p class="eyebrow">${esc(CFG.COURSE)}</p><h1>Session ${n}: ${esc(s.title)}</h1><div class="box t-gold">⏳ <b>This session opens soon.</b> Ms. Maria will tell you when it is ready.</div><ul>${s.topics.map(x => `<li>${esc(x)}</li>`).join("")}</ul><a class="btn soft" href="#/sessions">All sessions</a>`; GED.apply(main); return; }
      main.innerHTML = `<div class="loader"><span class="ldots"><i></i><i></i><i></i><i></i></span><p>Opening Session ${n}…</p></div>`;
      let L; try { L = await lesson(n); await canvaReady; } catch (e) { main.innerHTML = `<div class="box t-peach">This session did not load. Check your internet and try again.</div>`; return; }
      ({ present: L.slides ? pageSlides : pageReviewer, slides: L.slides || canvaFor(n) ? pageSlides : pageReviewer, reviewer: pageReviewer, workbook: pageWorkbook, quiz: L.quiz && L.quiz.length ? pageQuiz : pageReviewer, mock: L.mock ? pageMock : pageReviewer, essay: L.essay ? pageEssay : pageReviewer, extra: L.extra ? (h[3] ? () => { const X = L.extra.find(e => String(e.id) === h[3]); X ? pageWorkbook(L, X) : pageExtra(L); } : pageExtra) : pageReviewer, checklist: pageChecklist }[h[2]] || (L.slides || canvaFor(n) ? pageSlides : pageReviewer))(L);
    } else ({ home: pageHome, sessions: pageSessions, me: pageMe, syllabus: pageSyllabus, help: pageHelp }[page] || pageHome)();
    GED.apply(main); main.focus({ preventScroll: true });
  }
  let lastHash = "";
  window.addEventListener("hashchange", () => { const top = location.hash.split("/").slice(0, 4).join("/"); if (top !== lastHash) window.scrollTo(0, 0); lastHash = top; route(); });
  document.addEventListener("ged-lang", () => { signBtn(); route(); });
  new MutationObserver(() => GED.apply(main)).observe(main, { childList: true });
  signBtn(); route(); flush();
})();
