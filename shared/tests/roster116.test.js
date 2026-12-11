/* 八年級名冊 → 九年級網站（course_116）匯出（老師 2026-12-11）
   跑法：node shared/tests/roster116.test.js
   ★ 把教師端的 export116Roster 真的跑一次（假的名冊），再用 course_116/shared/roster.html 的檢查規則逐行驗。 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const TE = { 11501: fs.readFileSync(path.join(ROOT, '11501', 'teacher.html'), 'utf8'),
             11502: fs.readFileSync(path.join(ROOT, '11502', 'teacher.html'), 'utf8') };
const te = TE[11502];
// 兩學期共用同一份名冊 ⇒ 兩個教師端都要有匯出按鈕，而且是同一段程式（老師 2026-12-11 在 11501 找不到）
const seg = t => t.slice(t.indexOf('let r116 = {'), t.indexOf('window.download116Roster = download116Roster;'));
ok(/onclick="export116Roster\(\)"/.test(TE[11501]) && /onclick="export116Roster\(\)"/.test(TE[11502]), '★★ 上下學期的教師端名冊管理都有「匯出給九年級網站」');
ok(seg(TE[11501]).length > 500 && seg(TE[11501]) === seg(TE[11502]), '★ 兩邊是同一段程式（改一邊要改另一邊）');

// course_116 名冊管理頁的檢查（照抄它的 parse：學號 7 位、班級 9 開頭三位、座號 1～40、有姓名、學號不重複）
function parse116(text) {
  const out = [], bad = [], seen = {};
  String(text).split(/\r?\n/).forEach((line, i) => {
    const t = line.trim(); if (!t) return;
    const c = t.split(/[,\t，]/).map(x => x.trim());
    if (c.length < 4) { bad.push(i); return; }
    const [sid, cls, seat, name] = c;
    if (!/^\d{7}$/.test(sid) || !/^9\d{2}$/.test(cls) || !/^\d{1,2}$/.test(seat) || +seat < 1 || +seat > 40 || !name || seen[sid]) { bad.push(i); return; }
    seen[sid] = 1; out.push({ sid, cls, seat, name });
  });
  return { out, bad };
}

const a = te.indexOf('let r116 = {'), b = te.indexOf('window.export116Roster = export116Roster;');
ok(a > 0 && b > a, '教師端有匯出給九年級的那一段');
const docs = [
  { id: '1410112', d: { studentId: '1410112', cls: '801', no: 12, name: '王小明', unlocks_json: '{}' } },
  { id: '1410101', d: { studentId: '1410101', cls: '801', no: 1, name: '李小華' } },
  { id: '1411203', d: { studentId: '1411203', cls: '812', no: 3, name: '陳很長的名字超過十二個字的人名' } },
  { id: '1420905', d: { studentId: '1420905', cls: '809', no: '5', name: '林同學' } },
  { id: 'abc', d: { studentId: 'abc', cls: '801', no: 2, name: '測試帳號' } },
  { id: '1410199', d: { studentId: '1410199', cls: '未分班', no: 1, name: '轉出' } },
  { id: '1410150', d: { studentId: '1410150', cls: '801', no: 50, name: '座號太大' } },
  { id: '1410160', d: { studentId: '1410160', cls: '801', no: 6, name: '' } }
];
const els = {};
const fakeDoc = { getElementById: id => (els[id] = els[id] || { value: '', textContent: '', innerHTML: '' }) };
const rdb = { collection: () => ({ get: async () => ({ forEach: f => docs.forEach(x => f({ id: x.id, data: () => x.d })) }) }) };
const esc = s => String(s);
const run = new Function('rdb', 'COL', 'document', 'esc', 'showToast', te.slice(a, b) + '\nreturn { export116Roster, getR: () => r116 };');
const api = run(rdb, 'roster', fakeDoc, esc, () => {});
api.export116Roster().then(() => {
  const text = els['r116-text'].value, r = api.getR();
  const lines = text.split('\n');
  ok(r.rows.length === 4 && lines.length === 4, '★ 有效的 4 位都匯出');
  ok(lines[0] === '1410101,901,1,李小華' && lines[1] === '1410112,901,12,王小明', '★★ 班級 801 → 901，同班照座號排');
  ok(lines[2].startsWith('1420905,909,5,') && lines[3].startsWith('1411203,912,3,'), '　班級排序（909 在 912 前面），座號字串也轉成數字');
  ok(lines[3].split(',')[3].length === 12, '　姓名截到 12 字（course_116 只收 12 字）');
  ok(r.skipped.length === 4 && ['abc', '1410199', '1410150', '1410160'].every(x => r.skipped.includes(x)), '★ 學號不對、不是 8xx 班、座號超過 40、沒有姓名 ⇒ 略過並列出');
  const p = parse116(text);
  ok(p.bad.length === 0 && p.out.length === 4, '★★★ 貼到 course_116 名冊管理：每一行都通過它的檢查');
  ok(!/學號/.test(text), '★ 複製的文字沒有標題列（course_116 會把標題當成錯誤、整批擋下）');
  ok(!/unlocks|code|stage_pass|hasCode/.test(text), '　只有學號、班級、座號、姓名（不帶驗證碼、放行、進度）');
  ok(/'\\ufeff學號,班級,座號,姓名\\n'/.test(te), '　CSV（給 Excel）才有標題列，而且有 BOM（Excel 開中文不亂碼）');
  console.log('\n通過 ' + pass + '／失敗 ' + fail);
  process.exit(fail ? 1 : 0);
});
