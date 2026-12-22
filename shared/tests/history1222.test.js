/* 每週得星的歷程：安全規則、夾上限、可疑紀錄 ⑦（2026-12-22）
   跑法：node shared/tests/history1222.test.js

   ⛔ 起因：每週分數 ＝ 60 ＋ 這週 history 的星數×4，而 history 是學生瀏覽器寫的，
      主控台對每一週各塞一筆假的，20 週全部 100 分。

   ⚠️ ① 是把規則檔裡那幾個函式**翻成 JS 來跑**，驗的是判斷邏輯；
      規則語法本身對不對，要看 Firebase Console 按「發布」時有沒有紅字。 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const section = t => console.log('\n── ' + t + ' ──');
const H = 3600e3, DAY = 24 * H, NOW = Date.parse('2027-04-14T10:00:00+08:00');

/* ── ① 規則 ─────────────────────────────────────── */
section('① 安全規則：只能往後加一筆、時間要接近現在');
const CODE = rd('shared/firestore.rules').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
function port(name) {
  const m = CODE.match(new RegExp('function ' + name + '\\((\\w*)\\) \\{([\\s\\S]*?)\\n    \\}'));
  if (!m) throw new Error('規則裡找不到 ' + name);
  return 'function ' + name + '(' + m[1] + ') {' + m[2]
    .replace(/(n(?:\[[^\]]*\])?) == (o(?:\[[^\]]*\])?)/g, 'EQ($1, $2)')
    .replace(/\b([no])\[([^\]:]*):([^\]]*)\]/g, 'SL($1, $2, $3)')
    .replace(/\b([no])\.size\(\)/g, '$1.length')
    .replace(/(\w+)\.get\(/g, 'GET($1, ')
    .replace(/resource\.data\.get\(/g, 'GET(resource.data, ')
    .replace(/ is number/g, '.constructor === Number') + '\n}';
}
const src = ['historyOf', 'historyEntryOk', 'historyNewOk', 'historyAppendOk'].map(port).join('\n');
ok(!/\bis\b|\.size\(\)|\[[^\]]*:/.test(src), '翻成 JS 沒有剩下規則專用的寫法');
const env = (oldH, newH) => {
  const EQ = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const SL = (a, i, j) => { if (!(i >= 0 && i < j && j <= a.length)) throw new Error('範圍不合法 ' + i + ':' + j); return a.slice(i, j); };
  const GET = (o, k, d) => (o[k] === undefined ? d : o[k]);
  const d = h => (h === undefined ? {} : { history: h });
  return new Function('request', 'resource', 'EQ', 'SL', 'GET', src + '\nreturn { up: historyAppendOk, add: historyNewOk };')(
    { time: { toMillis: () => NOW }, resource: { data: d(newH) } }, { data: d(oldH) }, EQ, SL, GET);
};
const up = (o, n) => { try { return env(o, n).up(); } catch (e) { return 'ERR ' + e.message; } };
const add = n => { try { return env(undefined, n).add(); } catch (e) { return 'ERR ' + e.message; } };
const E = (o) => Object.assign({ module: 'ethics', unit: '6-2', stars: 3, at: NOW }, o);
const old = [E({ at: NOW - 40 * DAY }), E({ unit: '6-1', stars: 2, at: NOW - 20 * DAY })];
ok(up(undefined, undefined) === true && up(old, old) === true, '★★★ 沒動到歷程的寫入（存草稿、記步驟）照過');
ok(up(old, old.concat(E())) === true && up(undefined, [E()]) === true, '★★★ 正常通關：最後面加一筆 ⇒ 過');
ok(up(old, old.concat(E({ stars: 0 }))) === true, '重考沒進步（0 顆）⇒ 過');
ok(up(old, old.concat(E({ at: NOW - 10 * H }))) === true, '電腦時間差幾個小時 ⇒ 過');
ok(up(old, old.concat(E({ at: NOW - 7 * DAY }))) === false, '★★★ 倒填上一週 ⇒ 擋');
ok(up(old, old.concat(E({ at: NOW + 7 * DAY }))) === false, '★★★ 預填下一週 ⇒ 擋');
ok(up(old, old.concat(E({ stars: 10 }))) === false && up(old, old.concat(E({ stars: -1 }))) === false, '★★★ 一筆 10 顆、負的 ⇒ 擋');
ok(up(old, old.concat(E(), E({ unit: '6-3' }))) === false, '★★ 一次塞兩筆 ⇒ 擋');
ok(up(old, old.concat(E({ kind: 'bonus', stars: 1 }))) === false, '★★ 自己寫老師的加分 ⇒ 擋');
ok(up(old, [E({ stars: 3 }), old[1]]) === false && up(old, [old[0]]) === false && up(old, []) === false, '★★★ 改掉、刪掉以前的 ⇒ 擋');
ok(up(old, [E()].concat(old)) === false, '★★ 插在前面 ⇒ 擋');
ok(up(old, old.concat({ module: 'ethics', stars: 3 })) === false && up(old, old.concat(E({ stars: '3' }))) === false, '沒寫時間、星數不是數字 ⇒ 擋');
ok(add(undefined) === true && add([E()]) === true, '★★★ 第一次建立文件：沒有歷程或一筆合格的 ⇒ 過');
ok(add([E(), E()]) === false && add([E({ at: NOW - 9 * DAY })]) === false, '★★★ 第一次就夾帶一整串 ⇒ 擋');

section('①b 滿 400 筆：report.js 真正送出去的那一份，規則要收');
(async () => {
  const big = Array.from({ length: 400 }, (_, i) => E({ unit: 'u' + i, at: NOW - (401 - i) * H * 5 }));
  /* 故意讓其中兩筆的時間前後顛倒（兩台電腦時間差一點）—— 重新排序的話規則就會擋 */
  big[200] = E({ unit: 'u200', at: big[199].at - 60e3 });
  for (const [n, name] of [[400, '剛好 400'], [401, '已經 401（概念星用 arrayUnion 直接加的）'], [399, '399']]) {
    const cur = big.concat(E({ unit: 'x' })).slice(0, n);
    let sent = null;
    const w = { CONFIG: { TERM: '11502' }, SSO: { sid: () => '1420101', me: () => ({}), embedded: () => false } };
    new Function('window', 'SSO', rd('shared/report.js'))(w, w.SSO);
    w.REPORT.configure({ db: 1, doc: () => 1, getDoc: async () => ({ exists: () => true, data: () => ({ history: cur }) }),
                         setDoc: async (r, p) => { sent = p; }, arrayUnion: e => ({ __u: e }) });
    await w.REPORT.unit('ethics', '6-3', { star: 3, score: 100 });
    const h = sent.history.__u ? cur.concat(sent.history.__u) : sent.history;
    h[h.length - 1].at = NOW;
    ok(up(cur, h) === true, '★★★ ' + name + ' ⇒ 收（送出 ' + h.length + ' 筆）');
    if (n === 400) {
      const bad = h.slice(); bad[100] = E({ unit: 'fake', at: NOW - 60 * DAY });
      ok(up(cur, bad) === false, '★★★ 趁整批重寫夾帶假的 ⇒ 擋');
    }
  }

  section('①c 掛對地方：只有下學期');
  const block = t => { const i = CODE.indexOf('match /' + t + '-progress/'); return CODE.slice(i, CODE.indexOf('match /', i + 10)); };
  const A = block('11501'), B = block('11502');
  ok(/allow create:[^;]*historyNewOk\(\)/.test(B) && /allow update:[^;]*historyAppendOk\(\)/.test(B), '★★★ 11502 建立、更新都有掛');
  ok(!/history/.test(A), '★★★ 11501 完全沒動（上學期的運算思維補記會用過去的日期）');
  ok(/allow get: if isTeacher\(\) \|\| isOwner\(sid\);/.test(B), '★★★ 11502 的進度只有老師和本人讀得到');

  /* ── ② 夾上限 ─────────────────────────────────── */
  section('② 教師端、闖關基地：每一關最多算到實際星數（下學期）');
  const load = (term) => {
    const w = {};
    new Function('window', rd(term + '/config.js'))(w);
    new Function('window', rd('shared/grading.js'))(w);
    return w;
  };
  const W2 = load('11502'), W1 = load('11501'), G2 = W2.GRADING, G1 = W1.GRADING;
  const sum = h => h.reduce((a, x) => a + (Number(x.stars) || 0), 0);
  const good = { modules: { ethics: { units: { '6-2': { star: 3 }, '6-1': { star: 2 } } }, thinking: { units: { 4: { star: 2 } } },
                            scratch: { quiz: { '4-2-1': { score: 5 } } } },
                 scratchVerified: { gains: [{ unit: '4-2-1', stars: 2, star: 2, at: NOW - DAY }] },
                 history: [E({ stars: 1, at: NOW - 9 * DAY }), E({ stars: 2, at: NOW - 2 * DAY }), E({ unit: '6-1', stars: 2 }),
                           { module: 'thinking', unit: '4', stars: 2, at: NOW }, { module: 'scratch', kind: 'quiz', unit: '4-2-1', stars: 3, at: NOW }] };
  ok(sum(G2.statHistory(good)) === 3 + 2 + 2 + 3 + 2, '★★★ 正常的學生一顆都不能少　←　' + sum(G2.statHistory(good)));
  ok(G2.statHistory(good).filter(x => x.unit === '6-2').map(x => x.stars).join() === '1,2', '★★ 各週拿到幾顆也不變（1 顆、再進步 2 顆）');
  const evil = JSON.parse(JSON.stringify(good));
  for (let i = 0; i < 20; i++) evil.history.push(E({ stars: 3, at: NOW - i * 7 * DAY }), E({ unit: '亂寫' + i }),
    { module: 'scratch', unit: '4-2-2', stars: 4, at: NOW - i * 7 * DAY }, { module: 'xyz', unit: '1', stars: 9, at: NOW },
    { module: 'scratch', kind: 'bonus', unit: '4-2-1', stars: 1, at: NOW }, { module: 'thinking', unit: String(i + 11), stars: 2, at: NOW });
  ok(sum(G2.statHistory(evil)) === sum(G2.statHistory(good)), '★★★ 塞 120 筆假的，總數一顆都不會多　←　' + sum(G2.statHistory(evil)));
  ok(G2.statHistory(evil).filter(x => x.by === 'backend').length === 1, '★★ 後端記的作品星照算，不會被假的時間蓋掉');
  ok(sum(G1.statHistory({ history: evil.history })) === sum(evil.history), '★★★ 上學期完全沒變（一筆一筆照加）');
  ok(evil.history.length === 125 && evil.history[5].stars === 3, '不改原始資料');
  ok(sum(G2.statHistory({})) === 0 && sum(G2.statHistory({ history: [null, 3] })) === 0, '沒資料、壞資料不出錯');

  /* ── ③ 可疑紀錄 ⑦ ─────────────────────────────── */
  section('③ 可疑紀錄 ⑦：兩學期都列得出來，正常的不會誤列');
  const AUDIT = require(path.join(ROOT, 'shared', 'audit.js'));
  const N1 = Date.parse('2026-12-22T10:00:00+08:00');
  const u1 = W1.CONFIG.UNITS.map(x => x[0]);
  const K = { ethics: ['1-1', '1-2', '3-1'], thinking: Array.from({ length: 10 }, (_, i) => String(i + 1)), flowchart: u1, scratch: u1 };
  const T = (o) => Object.assign({ module: 'ethics', unit: '1-1', stars: 3, at: N1 - 30 * DAY }, o);
  const run = (doc, passed) => AUDIT.histOdd({ '1410101': doc }, { G: G1, units: K, passed: passed === undefined ? { '1410101': ['3', '5'] } : passed, now: N1 });
  const kinds = r => r.map(x => x.kind + ':' + x.extra).join(',');
  const base = { modules: { ethics: { units: { '1-1': { star: 3 }, '1-2': { star: 2 } } }, flowchart: { units: ['2-1-1A'], imgUnits: { '2-1-1A': { at: 1 } } },
                            scratch: { unitStars: { '2-1-1A': 3 }, vidUnits: {} } },
    history: [T({ stars: 1 }), T({ stars: 2, at: N1 - 29 * DAY }), T({ unit: '1-2', stars: 2, at: N1 - 28 * DAY }), T({ stars: 0, at: N1 - 27 * DAY }),
              { module: 'flowchart', unit: '2-1-1A', stars: 2, at: N1 - 26 * DAY }, { module: 'flowchart', unit: '2-1-1A', kind: 'bonus', stars: 1, at: N1 - 25 * DAY },
              { module: 'scratch', unit: '2-1-1A', stars: 3, at: N1 - 25 * DAY },
              { module: 'thinking', challenge: 3, stars: 2, at: N1 - 24 * DAY }, { module: 'thinking', challenge: 5, stars: 2, at: N1 - 60 * DAY, backfill: true }] };
  ok(run(base).length === 0, '★★★ 正常的學生（含重考、交圖加分、運算思維補記過去日期）⇒ 不列　←　' + kinds(run(base)));
  const plus = (h, passed) => kinds(run(Object.assign({}, base, { history: base.history.concat(h) }), passed));
  ok(plus(T({ stars: 10, at: N1 })) === 'too-many:7', '★★★ 一筆 10 顆');
  ok(plus(T({ unit: '3-1', at: N1 - 50 * DAY })) === 'backdated:3', '★★★ 後來才寫、時間填在過去');
  ok(plus(T({ unit: '3-1', at: N1 })) === 'over:3', '★★★ 沒有那一關的星星卻有得星');
  ok(plus(T({ stars: 2, at: N1 })) === 'over:2', '★★ 同一關加起來超過實際');
  ok(plus(T({ unit: '9-9', at: N1 })) === 'unknown:3' && plus(T({ module: 'xyz', at: N1 })) === 'unknown:3', '★★ 不認得的關卡、科目');
  ok(plus(T({ at: N1 + 9 * DAY })) === 'future:3', '時間在未來');
  ok(plus({ module: 'thinking', challenge: 7, stars: 2, at: N1 }) === 'no-pass:2', '★★★ 運算思維：後端沒有這一題的通過紀錄');
  ok(plus({ module: 'thinking', challenge: 7, stars: 2, at: N1 }, null) === '', '★★ 通過紀錄讀不到 ⇒ 這一項不查，不可以把全班列出來');
  ok(plus({ module: 'thinking', challenge: 3, stars: 2, at: N1 }) === 'over:2', '同一題記了兩次');
  ok(plus({ module: 'scratch', unit: '2-1-1A', kind: 'bonus', stars: 1, at: N1 }) === 'over:1', '★★ 老師沒給的加分');
  ok(plus({ module: 'scratch', unit: '2-1-1B', stars: 3, at: N1 }) === '', '作品星不在這裡列（每週評分用後端的紀錄；① 已經在對）');
  ok(AUDIT.histOdd({ '1410100': { history: [T({ stars: 99 })] } }, { G: G1, units: K, now: N1 }).length === 0, '示範帳號（00 結尾）不列');
  ok(AUDIT.histOdd(null, {}).length === 0 && AUDIT.histOdd({ a: {} }, {}).length === 0, '沒資料不出錯');
  const AH = rd('shared/audit.html');
  ok(/state\.hist = AUDIT\.histOdd/.test(AH) && /\$\{histBox\(\)\}/.test(AH) && !/setDoc|updateDoc|deleteDoc|addDoc/.test(AH.replace(/\/\*[\s\S]*?\*\//g, '')), '★★★ 可疑紀錄頁有這一區，而且整頁不寫資料庫');
  const eth = [...rd('11501/content/ethics.js').matchAll(/\bid: "((?:ch\d-all|\d-\d|review-all))"/g)].map(m => m[1]).sort().join();
  const mine = (AH.match(/sec \|\| \[([^\]]*)\]/) || [])[1].replace(/['\s]/g, '').split(',').sort().join();
  ok(eth === mine, '★★ 上學期的章節代號和 content/ethics.js 一致');

  console.log('\n通過 ' + pass + '／失敗 ' + fail);
  process.exit(fail ? 1 : 0);
})();
