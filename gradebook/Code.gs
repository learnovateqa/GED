/**
 * The GED Academy · grade book and teacher portal script
 * Elevate with Ms. Maria · Learnovate Qatar
 *
 * This script lives inside YOUR Google Sheet. The website sends student work to it, and it writes the rows.
 * It holds no passwords and no student data in its code, so it is safe to keep a copy in the public repository.
 *
 * SET-UP (once) — the README has the same steps with more detail:
 *  1. Create a new Google Sheet, for example "GED_Academy_Gradebook".
 *  2. Extensions > Apps Script. Delete the sample code, paste this whole file, and press Save.
 *  3. Choose the function "setup" in the toolbar and press Run. Allow the permissions. It creates every tab.
 *  4. Go back to the Sheet and reload it. A new menu "GED Academy" appears.
 *     Choose GED Academy > Set teacher password, and type your own password (10 characters or more).
 *  5. In the Students tab, type each student: Name, Access code, Group.
 *  6. In Apps Script: Deploy > New deployment > type "Web app" > Execute as: Me > Who has access: Anyone > Deploy.
 *  7. Copy the Web app URL and give it to Claude (it goes into rla/config.js and social-studies/config.js).
 *  8. Open the teacher portal on the website, sign in, and press "Import quiz answer keys" to load quiz-keys.json.
 *  When this code changes later: Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy.
 */

const TAB = { settings: 'Settings', students: 'Students', progress: 'Progress', wb: 'Workbooks', quiz: 'Quiz_Scores', mock: 'Mock_Tests', keys: 'Quiz_Keys', essay: 'Essays' };
const HEAD = {
  Settings: ['Setting', 'Value'],
  Students: ['Name', 'Access code', 'Group (optional)', 'Active (yes / no)', 'Notes', 'Name the student typed', 'Last sign-in'],
  Progress: ['Access code', 'Name', 'Subject', 'Sessions completed', 'Data (JSON)', 'Last updated'],
  Workbooks: ['Timestamp', 'Access code', 'Name', 'Subject', 'Session', 'Score', 'Total', 'By level', 'Wrong question numbers'],
  Quiz_Scores: ['Timestamp', 'Access code', 'Name', 'Subject', 'Session', 'Score', 'Total', 'Attempt', 'Minutes used', 'Unanswered', 'Error log (question: skill)', 'Skills to review'],
  Mock_Tests: ['Timestamp', 'Access code', 'Name', 'Subject', 'Session', 'Score', 'Total', 'By skill', 'Wrong question numbers', 'Minutes used'],
  Essays: ['Essay ID', 'Timestamp', 'Access code', 'Name', 'Subject', 'Session', 'Type', 'Articles', 'Words', 'Minutes used', 'Response', 'Trait 1 (0-2)', 'Trait 2 (0-2)', 'Trait 3 (0-2)', 'Total (0-6)', 'Comment for the student', 'Marked on'],
  Quiz_Keys: ['Quiz (subject-session)', 'Answer key (JSON) · imported from the teacher portal · do not edit']
};
const SUBJECTS = { rla: 'RLA', ss: 'Social Studies', science: 'Science', math: 'Math' };

/* ---------- small helpers ---------- */
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_(name) {
  const s = ss_(); let sh = s.getSheetByName(name);
  if (!sh) { sh = s.insertSheet(name); sh.appendRow(HEAD[name]); sh.setFrozenRows(1); }
  return sh;
}
function rows_(name) { const v = sheet_(name).getDataRange().getValues(); v.shift(); return v; }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function clean_(s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n || 200); }
function code_(s) { return clean_(s, 20).toUpperCase(); }
function norm_(s) { return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').replace(/[.!?,;:]+$/, '').trim(); }
function hash_(salt, pw) {
  const b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + pw, Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join('');
}

/* ---------- run once ---------- */
function setup() {
  Object.keys(HEAD).forEach(sheet_);
  const st = sheet_(TAB.settings);
  if (st.getLastRow() < 2) {
    st.appendRow(['Teacher password', 'Not set yet. Use the menu: GED Academy > Set teacher password']);
    st.appendRow(['Note', 'The password is never stored in this Sheet or on the website. Only a scrambled code (a salted hash) is kept inside the script.']);
  }
  const s1 = ss_().getSheetByName('Sheet1'); if (s1 && s1.getLastRow() === 0 && ss_().getSheets().length > 1) ss_().deleteSheet(s1);
}
function onOpen() {
  SpreadsheetApp.getUi().createMenu('GED Academy').addItem('Set teacher password', 'setPassword').addToUi();
}
function setPassword() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Teacher password', 'Type a new password for the teacher portal (10 characters or more). Do not use a student access code.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const pw = r.getResponseText();
  if (pw.length < 10) { ui.alert('Too short. Use 10 characters or more.'); return; }
  savePassword_(pw);
  ui.alert('Saved. Use this password in the teacher portal.');
}
function savePassword_(pw) {
  const salt = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperties({ salt: salt, hash: hash_(salt, pw) });
  const st = sheet_(TAB.settings);
  if (st.getLastRow() >= 2) st.getRange(2, 2).setValue('Set on ' + new Date().toDateString() + '. To change it, use the menu again.');
}

/* ---------- second way to set the password (if the GED Academy menu does not appear) ----------
   1. In Apps Script: Project Settings (gear icon) > Script Properties > Add script property.
      Property: NEW_TEACHER_PASSWORD   Value: your new password (10 characters or more). Save.
   2. Back in the Editor, choose the function applyNewPassword and press Run.
   The password is turned into a scrambled code and the property is deleted at once. */
function applyNewPassword() {
  const p = PropertiesService.getScriptProperties(), pw = p.getProperty('NEW_TEACHER_PASSWORD');
  if (!pw) { Logger.log('No NEW_TEACHER_PASSWORD found. Add it in Project Settings > Script Properties, then run this again.'); return; }
  p.deleteProperty('NEW_TEACHER_PASSWORD');
  if (pw.length < 10) { Logger.log('Too short. Use 10 characters or more, then try again.'); return; }
  savePassword_(pw);
  Logger.log('Password saved. You can now sign in to the teacher portal.');
}

/* ---------- the teacher password: checked here, never on the website ---------- */
function teacherOk_(pw) {
  const cache = CacheService.getScriptCache(), fails = Number(cache.get('fails') || 0);
  if (fails >= 5) return 'locked';                                   /* 5 wrong tries: wait 10 minutes */
  const p = PropertiesService.getScriptProperties(), salt = p.getProperty('salt'), hash = p.getProperty('hash');
  if (!salt || !hash) return 'nopassword';
  if (hash_(salt, String(pw || '')) === hash) return 'ok';
  cache.put('fails', String(fails + 1), 600);
  return 'wrong';
}

/* ---------- students ---------- */
function student_(code) {
  const v = rows_(TAB.students);
  for (let i = 0; i < v.length; i++) {
    if (code_(v[i][1]) === code && code) {
      if (/^(no|n|false|0)$/i.test(String(v[i][3]).trim())) return null;
      return { row: i + 2, name: clean_(v[i][0], 80), group: clean_(v[i][2], 60) };
    }
  }
  return null;
}

/* ---------- the website talks to this function ---------- */
function doGet() { return out_({ ok: true, service: 'The GED Academy grade book' }); }
function doPost(e) {
  let b; try { b = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'bad' }); }
  try {
    if (b.action === 'teacher') return out_(teacher_(b));
    if (b.action === 'keys') return out_(keys_(b));
    if (b.action === 'students') return out_(students_(b));
    if (b.action === 'mark') return out_(mark_(b));
    if (b.action === 'quizkey') { const ok = teacherOk_(b.password); if (ok !== 'ok') return out_({ ok: false, error: ok }); const k = key_(String(b.program) + (b.mock ? '-mock-' : '-') + (Number(b.session) || 0)); return out_(k ? { ok: true, key: k } : { ok: false, error: 'nokey' }); }
    const code = code_(b.code), st = student_(code);
    if (!st) return out_({ ok: false, error: 'code' });
    const prog = SUBJECTS[b.program] ? b.program : '';
    if (!prog) return out_({ ok: false, error: 'program' });
    const name = st.name || clean_(b.name, 80), lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (b.action === 'login') return out_(login_(b, code, st, prog));
      if (b.action === 'progress') return out_(progress_(b, code, name, prog));
      if (b.action === 'workbook') return out_(workbook_(b, code, name, prog));
      if (b.action === 'quiz') return out_(quiz_(b, code, name, prog));
      if (b.action === 'mock') return out_(mock_(b, code, name, prog));
      if (b.action === 'essay') return out_(essay_(b, code, name, prog));
      if (b.action === 'myessays') return out_(myessays_(b, code, prog));
    } finally { lock.releaseLock(); }
    return out_({ ok: false, error: 'action' });
  } catch (err) { return out_({ ok: false, error: 'server', detail: String(err) }); }
}

function login_(b, code, st, prog) {
  const sh = sheet_(TAB.students);
  sh.getRange(st.row, 6, 1, 2).setValues([[clean_(b.name, 80), new Date()]]);
  let state = null;
  rows_(TAB.progress).forEach(function (r) { if (code_(r[0]) === code && r[2] === SUBJECTS[prog]) { try { state = JSON.parse(r[4]); } catch (e) {} } });
  return { ok: true, name: st.name || clean_(b.name, 80), state: state };
}
function progress_(b, code, name, prog) {
  const sh = sheet_(TAB.progress), v = rows_(TAB.progress), data = JSON.stringify(b.state || {}).slice(0, 45000);
  const row = [code, name, SUBJECTS[prog], Number(b.done) || 0, data, new Date()];
  for (let i = 0; i < v.length; i++) if (code_(v[i][0]) === code && v[i][2] === SUBJECTS[prog]) { sh.getRange(i + 2, 1, 1, row.length).setValues([row]); return { ok: true }; }
  sh.appendRow(row); return { ok: true };
}
function workbook_(b, code, name, prog) {
  sheet_(TAB.wb).appendRow([new Date(), code, name, SUBJECTS[prog], Number(b.session) || 0, Number(b.score) || 0, Number(b.total) || 0,
    clean_(JSON.stringify(b.levels || {}), 300), clean_((b.wrong || []).join(', '), 300)]);
  return { ok: true };
}

/* quiz and mock test answers are marked HERE, with the keys in the Quiz_Keys tab. The website never has the keys. */
function key_(id) {
  const v = rows_(TAB.keys);
  for (let i = 0; i < v.length; i++) if (String(v[i][0]) === id) { try { return JSON.parse(v[i][1]); } catch (e) { return null; } }
  return null;
}
function right_(key, ans) {
  if (Array.isArray(key)) {
    if (!Array.isArray(ans)) return key.map(norm_).indexOf(norm_(ans)) >= 0;      /* a list of accepted words */
    if (key.length !== ans.length) return false;
    for (let i = 0; i < key.length; i++) if (!right_(key[i], ans[i])) return false;
    return true;
  }
  if (ans === null || ans === undefined || Array.isArray(ans)) return false;
  return typeof key === 'number' ? Number(ans) === key && ans !== '' : norm_(key) === norm_(ans);
}
function quiz_(b, code, name, prog) {
  const n = Number(b.session) || 0, key = key_(prog + '-' + n), ans = Array.isArray(b.answers) ? b.answers : [], skills = Array.isArray(b.skills) ? b.skills : [];
  if (!key) return { ok: false, error: 'nokey' };
  let score = 0; const log = [], miss = {};
  key.forEach(function (k, i) {
    if (right_(k, ans[i])) { score++; return; }
    const s = clean_(skills[i] || 'General', 40); log.push('Q' + (i + 1) + ': ' + s); miss[s] = (miss[s] || 0) + 1;
  });
  const review = Object.keys(miss).sort(function (x, y) { return miss[y] - miss[x]; }).map(function (s) { return s + ' (' + miss[s] + ')'; }).join(', ');
  let attempt = 1; rows_(TAB.quiz).forEach(function (r) { if (code_(r[1]) === code && r[3] === SUBJECTS[prog] && Number(r[4]) === n) attempt++; });
  const mins = Math.round((Number(b.seconds) || 0) / 6) / 10;
  sheet_(TAB.quiz).appendRow([new Date(), code, name, SUBJECTS[prog], n, score, key.length, attempt, mins || '', Number(b.blank) || 0, log.join('; ') || 'none', review || 'none']);
  return { ok: true, score: score, total: key.length, attempt: attempt };
}
function mock_(b, code, name, prog) {
  const n = Number(b.session) || 0, key = key_(prog + '-mock-' + n), ans = Array.isArray(b.answers) ? b.answers : [], skills = Array.isArray(b.skills) ? b.skills : [];
  if (!key) return { ok: false, error: 'nokey' };
  let score = 0; const wrong = [], by = {};
  key.forEach(function (k, i) {
    const ok = right_(k, ans[i]), s = clean_(skills[i] || 'General', 40);
    by[s] = by[s] || [0, 0]; by[s][1]++; if (ok) { score++; by[s][0]++; } else wrong.push(i + 1);
  });
  sheet_(TAB.mock).appendRow([new Date(), code, name, SUBJECTS[prog], n, score, key.length, JSON.stringify(by), wrong.join(', '), Number(b.minutes) || '']);
  return { ok: true, score: score, total: key.length, bySkill: by, wrong: wrong };
}

/* ---------- teacher portal ---------- */
function teacher_(b) {
  const ok = teacherOk_(b.password); if (ok !== 'ok') return { ok: false, error: ok };
  const iso = function (d) { return d instanceof Date ? d.toISOString() : String(d); };
  return {
    ok: true,
    students: rows_(TAB.students).filter(function (r) { return r[1]; }).map(function (r) { return { name: r[0], code: code_(r[1]), group: r[2], notes: r[4], active: !/^(no|n|false|0)$/i.test(String(r[3]).trim()), typed: r[5], last: r[6] ? iso(r[6]) : '' }; }),
    progress: rows_(TAB.progress).map(function (r) { let s = {}; try { s = JSON.parse(r[4]); } catch (e) {} return { code: code_(r[0]), subject: r[2], done: r[3], state: s, at: iso(r[5]) }; }),
    workbooks: rows_(TAB.wb).map(function (r) { return { at: iso(r[0]), code: code_(r[1]), subject: r[3], session: r[4], score: r[5], total: r[6], levels: r[7], wrong: r[8] }; }),
    quizzes: rows_(TAB.quiz).map(function (r) { return { at: iso(r[0]), code: code_(r[1]), subject: r[3], session: r[4], score: r[5], total: r[6], attempt: r[7], minutes: r[8], blank: r[9], log: r[10], review: r[11] }; }),
    mocks: rows_(TAB.mock).map(function (r) { return { at: iso(r[0]), code: code_(r[1]), subject: r[3], session: r[4], score: r[5], total: r[6], bySkill: r[7], wrong: r[8], minutes: r[9] }; }),
    essays: rows_(TAB.essay).filter(function (r) { return r[0]; }).map(function (r) { return { id: String(r[0]), at: iso(r[1]), code: code_(r[2]), name: r[3], subject: r[4], session: r[5], mode: r[6], practice: r[7], words: r[8], minutes: r[9], text: String(r[10]), t1: r[11], t2: r[12], t3: r[13], total: r[14], comment: r[15], marked: r[16] ? iso(r[16]) : '' }; }),
    keys: rows_(TAB.keys).map(function (r) { return String(r[0]); })
  };
}
/* ---------- essays (Extended Response practice) ----------
   A student sends an essay; the teacher marks the three traits (0, 1 or 2 each) in the portal; the student then sees the marks. */
function essay_(b, code, name, prog) {
  const id = 'E' + new Date().getTime().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase();
  const text = String(b.text == null ? '' : b.text).replace(/\r/g, '').slice(0, 20000);
  sheet_(TAB.essay).appendRow([id, new Date(), code, name, SUBJECTS[prog], Number(b.session) || 0, clean_(b.mode, 20), clean_(b.practice, 120),
    Number(b.words) || 0, b.seconds ? Math.round(Number(b.seconds) / 60) : '', /^[=+\-@]/.test(text) ? "'" + text : text, '', '', '', '', '', '']);
  return { ok: true, id: id };
}
function myessays_(b, code, prog) {
  const n = Number(b.session) || 0, iso = function (d) { return d instanceof Date ? d.toISOString() : String(d); };
  return { ok: true, essays: rows_(TAB.essay).filter(function (r) { return code_(r[2]) === code && r[4] === SUBJECTS[prog] && (!n || Number(r[5]) === n); })
    .map(function (r) { return { id: String(r[0]), at: iso(r[1]), session: r[5], mode: r[6], practice: r[7], words: r[8], marked: !!r[16], t1: Number(r[11]) || 0, t2: Number(r[12]) || 0, t3: Number(r[13]) || 0, comment: r[16] ? String(r[15]) : '' }; }) };
}
function mark_(b) {
  const ok = teacherOk_(b.password); if (ok !== 'ok') return { ok: false, error: ok };
  const sh = sheet_(TAB.essay), v = rows_(TAB.essay), t = [b.t1, b.t2, b.t3].map(function (x) { x = Number(x); return x === 0 || x === 1 || x === 2 ? x : 0; });
  for (let i = 0; i < v.length; i++) if (String(v[i][0]) === String(b.id)) {
    const c = clean_(b.comment, 600);
    sh.getRange(i + 2, 12, 1, 6).setValues([[t[0], t[1], t[2], t[0] + t[1] + t[2], /^[=+\-@]/.test(c) ? "'" + c : c, new Date()]]);
    return { ok: true };
  }
  return { ok: false, error: 'noessay' };
}
function keys_(b) {
  const ok = teacherOk_(b.password); if (ok !== 'ok') return { ok: false, error: ok };
  const sh = sheet_(TAB.keys), v = rows_(TAB.keys), keys = b.keys || {};
  let n = 0;
  Object.keys(keys).forEach(function (id) {
    if (!/^[a-z]+(-mock)?-\d+$/.test(id) || !Array.isArray(keys[id])) return;
    const val = JSON.stringify(keys[id]); let done = false;
    for (let i = 0; i < v.length; i++) if (String(v[i][0]) === id) { sh.getRange(i + 2, 2).setValue(val); done = true; }
    if (!done) { sh.appendRow([id, val]); v.push([id, val]); }
    n++;
  });
  return { ok: true, saved: n };
}

/* ---------- students, managed from the teacher portal ----------
   The teacher can add, edit, move and stop students without opening the Sheet.
   Access codes are made here, so two students never get the same code. */
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   /* no 0/O or 1/I, which look alike */
function newCode_(used) {
  for (let t = 0; t < 1000; t++) {
    let c = ''; for (let i = 0; i < 6; i++) c += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
    if (!used[c]) { used[c] = true; return c; }
  }
  throw new Error('no free code');
}
function students_(b) {
  const ok = teacherOk_(b.password); if (ok !== 'ok') return { ok: false, error: ok };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheet_(TAB.students);
    sh.getRange(1, 1, 1, HEAD.Students.length).setValues([HEAD.Students]);
    const v = rows_(TAB.students), used = {}, rowOf = {};
    v.forEach(function (r, i) { const c = code_(r[1]); if (c) { used[c] = true; rowOf[c] = i + 2; } });
    const added = [];
    (b.add || []).forEach(function (s) {
      const name = clean_(s.name, 80); if (!name) return;
      const c = newCode_(used);
      sh.appendRow([name, c, '', 'yes', clean_(s.notes, 200), '', '']);
      added.push({ name: name, code: c });
    });
    (b.update || []).forEach(function (s) {
      const row = rowOf[code_(s.code)]; if (!row) return;
      const cur = sh.getRange(row, 1, 1, 5).getValues()[0];
      let code = code_(s.code);
      if (s.newCode) {
        const old = code; delete used[code]; code = newCode_(used);
        /* move the student's earlier results to the new code, so nothing is lost */
        [TAB.progress, TAB.wb, TAB.quiz, TAB.mock, TAB.essay].forEach(function (name) {
          const t = sheet_(name), col = name === TAB.progress ? 1 : name === TAB.essay ? 3 : 2, vals = rows_(name);
          vals.forEach(function (r, i) { if (code_(r[col - 1]) === old) t.getRange(i + 2, col).setValue(code); });
        });
      }
      sh.getRange(row, 1, 1, 5).setValues([[
        s.name !== undefined ? clean_(s.name, 80) : cur[0], code,
        cur[2],
        s.active !== undefined ? (s.active ? 'yes' : 'no') : cur[3],
        s.notes !== undefined ? clean_(s.notes, 200) : cur[4]]]);
    });
    return { ok: true, added: added };
  } finally { lock.releaseLock(); }
}
