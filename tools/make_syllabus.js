/* Builds the printable student syllabus for a subject, in the website design.
   Output: <subject>/syllabus.html (A4 pages; Canva can import it) and private/out/<subject>-syllabus.pdf
   Use:  node tools/make_syllabus.js rla        (run where Playwright is installed) */
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const dir = process.argv[2], root = path.resolve(__dirname, "..");
const W = {}; new Function("window", fs.readFileSync(path.join(root, dir, "data.js"), "utf8"))(W);
const CFG = {}; new Function("window", fs.readFileSync(path.join(root, dir, "config.js"), "utf8"))(CFG);
const C = W.COURSE, S = CFG.CFG, T = S.THEME;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const TONES = [["#DCEBFA", "#A8C7EA"], ["#DDF3E4", "#ABD6B6"], ["#FDE5D2", "#F3C7A5"], ["#E8E0F7", "#C2B3E6"], ["#F9DCE7", "#EBB5C9"], ["#FBF0C9", "#DDB94F"]];
const ICON = ["🧭", "📖", "⚖️", "✍️", "📝", "🏁"];
const phaseOf = n => C.phases.findIndex(p => p.sessions.includes(n));
const css = `
@page{size:A4;margin:0}
*{box-sizing:border-box}
body{margin:0;background:#888;font-family:'Poppins',Arial,sans-serif;color:#1B2A4A}
.page{width:794px;height:1123px;margin:0 auto 20px;background:#fff;position:relative;overflow:hidden;padding:56px 54px 64px;
  background-image:linear-gradient(rgba(27,42,74,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(27,42,74,.05) 1px,transparent 1px);background-size:22px 22px;page-break-after:always}
.band{position:absolute;left:0;top:0;right:0;height:14px;background:${T.bg};border-bottom:5px solid ${T.accent}}
.foot{position:absolute;left:54px;right:54px;bottom:24px;display:flex;justify-content:space-between;font-size:10px;color:#5D6780}
.eye{font-size:10px;letter-spacing:3px;text-transform:uppercase;font-weight:600;color:#5D6780;margin:0 0 4px}
h1{font-size:34px;line-height:1.1;margin:6px 0 8px}
h2{font-size:18px;margin:0 0 10px;display:flex;align-items:center;gap:10px}
h2 .no{font-size:11px;font-weight:600;background:${T.tint};border:1.5px solid ${T.tintLine};border-radius:7px;padding:1px 7px}
h3{font-size:14px;margin:0}
p{margin:0 0 8px;font-size:12px;line-height:1.55}
.cover{background:${T.bg};border:1.5px solid ${T.line};border-radius:20px;padding:24px 26px;position:relative;overflow:hidden;
  background-image:linear-gradient(rgba(255,255,255,.55) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.55) 1px,transparent 1px);background-size:22px 22px}
.cover .logo{width:58px;height:58px;border-radius:14px;float:right}
.motto{font-size:15px;font-weight:600;color:${T.accent};margin:0 0 8px}
.by{display:inline-block;background:#fff;border:1.5px solid ${T.line};border-radius:999px;padding:4px 12px;font-size:11px;margin-top:6px}
.facts{display:grid;grid-template-columns:repeat(4,1fr);border:1.5px solid #1B2A4A;border-radius:14px;background:#fff;margin:16px 0}
.facts div{padding:10px 12px;border-left:1.5px solid #C9CFDB}.facts div:first-child{border:0}
.facts small{display:block;font-size:8.5px;letter-spacing:2px;text-transform:uppercase;font-weight:600}
.facts b{display:block;font-size:14px;margin-top:2px}.facts span{font-size:9.5px;color:#5D6780}
.goal{background:#fff;border:1.5px solid #A8C7EA;border-left:6px solid ${T.accent};border-radius:12px;padding:10px 14px;margin:0 0 14px;font-size:12px}
.outs{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:1fr 1fr;gap:6px 14px}
.outs li{font-size:11.2px;line-height:1.4;padding-left:18px;position:relative}
.outs li::before{content:"✓";position:absolute;left:0;color:${T.accent};font-weight:700}
.parts{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:6px}
.parts div{border-radius:12px;padding:8px 9px;font-size:10px;line-height:1.35;border:1.5px solid}
.parts b{display:block;font-size:11.5px}
.phase{display:flex;align-items:center;gap:10px;margin:4px 0 8px}
.phase span{font-size:18px}
.phase b{font-size:12px;letter-spacing:2px;text-transform:uppercase}
.sess{background:#fff;border:1.5px solid #E2E4EC;border-radius:14px;padding:12px 14px;margin:0 0 10px;break-inside:avoid}
.sess .hd{display:flex;gap:10px;align-items:center;margin-bottom:6px}
.sess .n{flex:none;width:34px;height:34px;border-radius:10px;display:grid;place-items:center;font-weight:700;font-size:14px;border:1.5px solid}
.sess .sub{font-size:10.5px;color:#5D6780}
.sess ul{columns:2;column-gap:18px;margin:0;padding-left:16px}
.sess li{font-size:10.6px;line-height:1.42;margin:0 0 2px;break-inside:avoid}
.key{margin-top:7px;background:${T.tint};border:1px solid ${T.tintLine};border-radius:9px;padding:5px 10px;font-size:10.5px}
.cando{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.cando div{border-radius:12px;padding:9px 12px;font-size:11px;border:1.5px solid}
.cando small{display:block;font-size:9px;letter-spacing:2px;font-weight:700}
.note{font-size:9.5px;color:#5D6780;margin-top:10px}`;
const foot = (i, n) => `<div class="foot"><span>The GED Academy · ${esc(S.COURSE)} · Elevate with Ms. Maria · Learnovate</span><span>Page ${i} of ${n}</span></div>`;
const card = s => { const t = TONES[phaseOf(s.n) % 6]; return `<div class="sess"><div class="hd"><span class="n" style="background:${t[0]};border-color:${t[1]}">${s.n}</span><div><h3>Session ${s.n} · ${esc(s.title)}</h3><span class="sub">${esc(s.sub || "")}</span></div></div><ul>${s.topics.map(x => `<li>${esc(x)}</li>`).join("")}</ul>${s.key ? `<div class="key"><b>Key question:</b> ${esc(s.key)}</div>` : ""}</div>`; };
const phaseHead = i => `<div class="phase"><span>${ICON[i % 6]}</span><b>${esc(C.phases[i].name)}</b></div>`;
const coverPage = `<div class="band"></div>
  <div class="cover"><img class="logo" src="https://learnovateqa.github.io/GED/icons/icon-512.png" alt="">
    <p class="eye">GED® ${esc(S.COURSE)} · ${S.SESSIONS}-session student syllabus</p>
    <h1>${esc(S.COURSE)}</h1><p class="motto">${esc(T.motto)}</p><p style="max-width:520px">${esc(T.lede)}</p>
    <span class="by">● Prepared &amp; taught by <b>Ms. Maria</b> · Learnovate Qatar</span></div>
  <div class="facts">${C.facts.map(f => `<div><small>${esc(f[0])}</small><b>${esc(f[1])}</b><span>${esc(f[2])}</span></div>`).join("")}</div>
  <div class="goal"><b>Course goal.</b> ${esc(C.goal)}</div>
  <h2><span class="no">01</span>By the end of the course, you can</h2>
  <ul class="outs">${C.outcomes.map(o => `<li>${esc(o)}</li>`).join("")}</ul>
  <h2 style="margin-top:16px"><span class="no">02</span>Every session has five parts</h2>
  <div class="parts">${[["🖥️ Slides", "the main ideas, one at a time", 0], ["📖 Reviewer", "notes, weak and strong examples, words to know", 1], ["✏️ Workbook", "easy to challenge, with answers and why", 2], ["📝 Timed quiz", "35 GED-style questions with a clock", 3], ["🏅 Checklist", "tick what you can do and earn the badge", 4]].map(p => `<div style="background:${TONES[p[2]][0]};border-color:${TONES[p[2]][1]}"><b>${p[0]}</b>${p[1]}</div>`).join("")}</div>
  <p class="note">Test facts are from ged.com. Study online at learnovateqa.github.io/GED · GED® is a registered trademark. This syllabus is not affiliated with or endorsed by GED Testing Service.</p>`;
const lastPage = `<div class="band"></div><h2><span class="no">03</span>What you can do by Session ${S.SESSIONS}</h2>
  <div class="cando">${C.cando.map((c, i) => `<div style="background:${TONES[i % 6][0]};border-color:${TONES[i % 6][1]}"><small>${esc(c[0])}</small>${esc(c[1])}</div>`).join("")}</div>
  <h2 style="margin-top:22px"><span class="no">04</span>How to succeed</h2>
  <ul class="outs" style="grid-template-columns:1fr"><li>Come to every session, or study it at home on the website the same week.</li><li>Do the workbook before the quiz, and read the WHY for every answer.</li><li>Take the quiz in one sitting. It is timed, like the real test. You can try again.</li><li>After each quiz, send a screenshot of your score to Ms. Maria.</li><li>Ask for help early: email maria@me.learnovateqa.com or WhatsApp +974 7077 1337.</li></ul>
  <div class="cover" style="margin-top:22px;text-align:center"><p class="motto" style="font-size:20px;margin:0">Twelve sessions. One step at a time.</p><p style="margin:4px 0 0">Mistakes are how we learn here, so come and make some. · Ms. Maria</p></div>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 900, height: 1200 } });
  /* measure every phase heading and session card, then pack them into A4 pages */
  await p.setContent(`<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap" rel="stylesheet"><style>${css}</style><div class="page" id="m" style="height:auto">${C.phases.map((ph, i) => phaseHead(i) + C.sessions.filter(s => ph.sessions.includes(s.n)).map(card).join("")).join("")}</div>`);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
  const hs = await p.evaluate(() => [...document.querySelectorAll("#m > *")].map(e => { const cs = getComputedStyle(e); return e.getBoundingClientRect().height + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom); }));
  const blocks = []; C.phases.forEach((ph, i) => { blocks.push({ html: phaseHead(i), head: true }); C.sessions.filter(s => ph.sessions.includes(s.n)).forEach(s => blocks.push({ html: card(s) })); });
  blocks.forEach((x, i) => x.h = hs[i]);
  const LIMIT = 1123 - 56 - 64 - 30, pages = []; let cur = [], used = 0;
  blocks.forEach((x, i) => { const need = x.h + (x.head && blocks[i + 1] ? blocks[i + 1].h : 0); if (used + need > LIMIT && cur.length) { pages.push(cur); cur = []; used = 0; } cur.push(x.html); used += x.h; });
  if (cur.length) pages.push(cur);
  const all = [coverPage, ...pages.map(pg => `<div class="band"></div>${pg.join("")}`), lastPage];
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>${esc(S.COURSE)} · Student syllabus · The GED Academy</title><link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap" rel="stylesheet"><style>${css}</style></head><body>
${all.map((x, i) => `<section class="page" data-document-role="page" data-label="Page ${i + 1}">${x}${foot(i + 1, all.length)}</section>`).join("\n")}
</body></html>`;
  fs.writeFileSync(path.join(root, dir, "syllabus.html"), html);
  await p.goto("file://" + path.join(root, dir, "syllabus.html")); await p.waitForTimeout(1500);
  const over = await p.evaluate(() => [...document.querySelectorAll(".page")].map((pg, i) => { const r = pg.getBoundingClientRect(); const last = [...pg.children].filter(c => !c.matches(".foot,.band")).pop(); return last && last.getBoundingClientRect().bottom > r.bottom - 40 ? i + 1 : null; }).filter(Boolean));
  fs.mkdirSync(path.join(root, "private/out"), { recursive: true });
  await p.pdf({ path: path.join(root, "private/out", dir + "-syllabus.pdf"), format: "A4", printBackground: true, margin: { top: 0, bottom: 0, left: 0, right: 0 } });
  console.log(dir, "pages:", all.length, "| pages too full:", over.join(",") || "none");
  await b.close();
})();
