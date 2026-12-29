/* 下學期第 5、10 關給星：拼流程圖 2⭐＋實作體驗 2⭐
   老師 2026-12-28：「第 5、10 關 加星星,因為也是有體驗活動的過程」
   跑法：node shared/tests/puzzlestar.test.js */
'use strict';
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(R, f), 'utf8');
let pass = 0, fail = 0; const ok = (c, l, x) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l + (c ? '' : '　' + (x || ''))); };
const w = {}; const load = f => new Function('window', read('shared/' + f + '.js'))(w);
['drawjudge', 'algojudge', 'puzzle-levels', 'algojudge1', 'puzzle-levels1', 'puzzlejudge', 'flowguide', 'flowbuild', 'grading', 'route', 'audit'].forEach(load);
new Function('window', read('11502/config.js'))(w);
const J = w.PUZZLEJUDGE, G = w.GRADING, UNITS = ['6-1-1', '6-3-3'], SID = [1410101, 1410700, 1411213, 1420533];
const card = t => ({ id: 'flow.card', args: [t] }), ask = (u, part, p, sid, ver) => J.check({ term: '11502', unit: u, part, sid, ver, programs: p });

console.log('── 後端重新核對流程圖');
let all = true, cellsOk = true, swapOk = true, swaps = 0, same = true, bad = 0, n = 0;
for (const u of UNITS) for (const s of SID) for (let v = 0; v < 25; v++) {
  const t = J.flowOf('11502', u).tasks(s, v)[0], N = w.FLOWBUILD.nodes(t.guide).map(x => x.t); n++;
  cellsOk = cellsOk && JSON.stringify(J.cells(t.guide)) === JSON.stringify(N);
  all = all && ask(u, 0, [{ p: N.map(card) }], s, v).ok;
  /* 兩格對調：和學生頁面的檢查說法一致 */
  for (let i = 0; i < N.length; i++) for (let k = i + 1; k < N.length; k++) { const P = N.slice(); [P[i], P[k]] = [P[k], P[i]]; swaps++;
    same = same && ask(u, 0, [{ p: P.map(card) }], s, v).ok === w.FLOWBUILD.judge(w.FLOWBUILD.nodes(t.guide), P, t.flow.any).ok; }
  for (const P of [[], N.slice(1), N.concat(N[0]), N.map(() => N[0]), t.flow.traps.concat(N.slice(3)), N.slice().reverse()]) if (ask(u, 0, [{ p: P.map(card) }], s, v).ok) bad++;
}
ok(cellsOk, '★★ 每一格的順序和學生頁面畫的流程圖一樣（' + n + ' 份題目）');
ok(all, '★★★ 拼對的都過'); ok(same, '★★★ 任兩格對調（' + swaps + ' 種）：後端和頁面判得一樣'); ok(!bad, '★★★ 空的、少一張、多一張、整張同一個字、放陷阱卡 ⇒ 不給星', bad);
const t1 = J.flowOf('11502', '6-1-1').tasks(1410101, 3)[0], N1 = J.cells(t1.guide);
let other = 0; for (let v = 0; v < 40; v++) if (!ask('6-1-1', 0, [{ p: N1.map(card) }], 1410102, v).ok) other++;
ok(other > 20, '★ 抄別人的流程圖，多半對不上自己的題目（40 份裡 ' + other + ' 份不過）');
ok(ask('6-1-1', 1, [{ p: [{ id: 'play.done' }] }], 1410101, 3).ok && !ask('6-1-1', 1, [], 1410101, 3).ok && !ask('6-1-1', 2, [{ p: [{ id: 'play.done' }] }], 1410101, 3).ok, '★ 第 1 題＝實作體驗；沒有第 3 題');
ok([null, 'x', [[null]], [[{ id: 'flow.card', args: [{}] }]], [{ p: 5 }]].every(p => !ask('6-3-3', 0, p, 1410101, 0).ok), '　亂送的資料不會過，也不會當掉');
ok(!J.levelOf('11502', '6-1-1') && J.check({ term: '11501', unit: '6-1-1', part: 0, sid: 1, ver: 0, programs: [] }).code === 'nolevel', '　不會被當成有積木拼圖的關卡；上學期沒有這一關');

console.log('── 星數與通關');
const ids = w.CONFIG.UNITS.map(u => u[0]);
ok(G.moduleMax(10, ids).scratch === 50 && 30 + 20 + 50 === 100, '★★★ 下學期滿分 100（閱讀 30＋運算思維 20＋程式 50；老師 2026-12-28「補足100個最高星星數」）');
ok(ids.map(u => G.unitMax(u)).join() === '4,4,5,5,4,6,6,6,6,4', '★★ 每一關最多幾顆：4、4、5、5、4、6、6、6、6、4', ids.map(u => G.unitMax(u)).join());
{ const a = new Function('window', read('11501/config.js')), x = {}; a(x); const l = x.CONFIG.UNITS.map(u => u[0]); ok(G.moduleMax(10, l).scratch === 40 && l.every(u => !G.PUZZLE_WEIGHTS[u]), '★★ 上學期不變：十關 × 4 ＝ 40'); }
{ const py = JSON.parse(read('11502/backend.ipynb')).cells.map(c => [].concat(c.source).join('')).join('\n'), m = py.match(/PUZZLE_WEIGHTS = (\{.*\})/), t = JSON.stringify(G.PUZZLE_WEIGHTS);
  ok(m && JSON.stringify(JSON.parse(m[1].replace(/\(/g, '[').replace(/\)/g, ']'))) === t && JSON.stringify(J.WEIGHTS) === t, '★★★ 三張給星表（判定、網頁、後端）一模一樣'); }
ok(J.stars({ p3: {} }, '6-2-1') === 1 && J.stars({ p0: {}, p3: {} }, '6-2-1') === 2 && J.stars({ p0: {}, p1: {}, p2: {} }, '6-2-1') === 6 && J.stars({ p0: {}, p2: {} }, '4-3-1') === 4 && J.stars({ p0: {}, p1: {}, p2: {} }, '4-2-1') === 4, '★★ 只做前半段 1、整題 2（不會變 3）、全部 6');
{ const half = w.PUZZLELEVELS.filter(l => l.tasks(1410101, 0)[0].half).map(l => l.unit).join(); ok(half === '6-2-1,6-2-2,6-3-1,6-3-2' && w.PUZZLELEVELS1.every(l => !l.tasks(1410101, 0)[0].half), '★ 分兩段的是第 6～9 關；上學期沒有'); }
ok(!G.GATE.cleared('6-2-1', null, { '6-2-1': 1 }, {}) && G.GATE.cleared('6-2-1', null, { '6-2-1': 2 }, {}) && !w.ROUTE.unitDone('6-2-1', { unitStars: { '6-2-1': 1 } }), '★★★ 只拿到前半段的 1⭐ 不算通關，不會開下一關');
const st = x => ({ '6-1-1': x });
ok(!G.GATE.cleared('6-1-1', null, st(2), {}) && G.GATE.cleared('6-1-1', null, st(4), {}) && G.GATE.cleared('6-1-1', null, {}, { '6-1-1': true }), '★★★ 只拼完流程圖（2⭐）不算通關；做完體驗才開下一關（後端沒開也開得了）');
ok(!w.ROUTE.unitDone('6-1-1', { unitStars: st(2) }) && w.ROUTE.unitDone('6-1-1', { unitStars: st(4) }), '★★ 學習地圖同一個判斷');
const full = { modules: { scratch: { unitStars: ids.reduce((o, u) => (o[u] = G.unitMax(u), o), {}) }, thinking: { level: 10 }, ethics: { units: ['5-1', '5-2', '5-3', '5-4', '5-5', '5-all', '6-1', '6-2', '6-3', '6-all'].reduce((o, u) => (o[u] = { star: 3 }, o), {}) } } };
ok(G.totalStars(full, ['ethics', 'thinking', 'scratch']) === 100, '★★ 全部拿滿 ⇒ 總星數 100，和分母一樣', G.totalStars(full, ['ethics', 'thinking', 'scratch']));

console.log('── 頁面');
/* 2026-12-29 線上（視窗 866px）走到的兩個毛病 */
{ const UI = read('shared/puzzleui.js'), SG = read('shared/stepguide.js');
  ok(/\.pz-cloud\{flex:1 0 100%;white-space:nowrap/.test(UI) && /min-width:1200px\)\{\.pz-cloud\{flex:1 1 0\}/.test(UI), '★★ 存檔狀態自己一列：字變長變短，程式區不會跟著上下跳（會害學生拿錯積木）');
  ok(/can = !!opt\.half && [^\n]*opt\.half\.ready\(programs\)/.test(SG) && /ready: function \(ps\) \{ try \{ return t\.half\.judge\(ps\)\.ok/.test(UI), '★★ 「前半段做好了，先檢查」要現在檢查真的會過才出現'); }
const P = read('shared/puzzlepage.js'), L = read('11502/level.html');
ok(/PZ\.played\(u,/.test(L) && L.indexOf('window.savePlay(u)') < L.indexOf('PZ.played(u,'), '★ 做完體驗：先記通關、再送後端給星');
/* 老師 2026-12-28「兩個都採用建議」：第 10 關要期末檢核答對 6 題，才記通關、給後 2⭐ */
ok(/if \(hasFinal\) \{ advance\(\); return; \}\s*if \(window\.savePlay\) window\.savePlay\(u\);/.test(L) && /score < window\.FINALTEST\.DONE \|\| finSent\) return;[\s\S]{0,160}savePlay\(u\);\s*finSent = /.test(L), '★★★ 第 10 關：體驗做完只往下走，檢核 6 題以上才記通關、送後端');
ok(/Promise\.race\(\[sent\.catch/.test(L), '★ 後端沒開也不會卡住（最多等 6 秒，之後自動補送）');
ok(/flowOnly\(u\) \? S\.count\(u\) > 0/.test(P), '★ 流程圖「拼好了」要有存下那一份，才補送得了');
const A = w.AUDIT || w.AUDITLIB || {}; const odd = A.simOdd && A.simOdd({ a: { scratchVerified: { puzzle: { '6-1-1': { p0: { runs: 0, secs: 90 }, p1: { runs: 0, secs: 5 } } } } } });
if (odd) ok(odd.length === 1 && /實作體驗/.test(odd[0].why) && !/執行/.test(odd[0].why), '★ 可疑紀錄：這兩關沒有「執行」可以按，不列；5 秒就做完體驗才列', JSON.stringify(odd));
console.log('\n通過 ' + pass + '／失敗 ' + fail); process.exit(fail ? 1 : 0);
