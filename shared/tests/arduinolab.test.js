/* 下學期（11502）5016B：成績、通關、教師端（老師 2026-11-30；2026-12-17 改回和上學期同一個規格）
   跑法：node shared/tests/arduinolab.test.js   （教師端那一段需要 jsdom）
   ★ 老師 2026-12-17：「與上學期相同的規格，四節課，最後是專題文件」
       ⇒ 配分、完成條件、依序開放都和上學期一樣；只有名冊欄位（arduino_11502_json）和名稱不同。
   ⚠️ 11-30 那一版（PBL：10／10／10／30／40、modules.arduino.work）已經換掉；
      那一版的頁面與測試封存在 _archive/2026-12-17-11502-5016B-PBL版/。
   頁面本身（四節的模組、模擬任務、動畫）的測試在 lab11502.test.js。 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const section = t => console.log('\n── ' + t + ' ──');

const W0 = {};
new Function('window', read('shared/labscore.js'))(W0);
const L1 = W0.LABSCORE, L2 = L1.forTerm('11502');

section('① 規則（labscore.js 的 forTerm）');
ok(L1.forTerm('11501') === L1 && L1.forTerm() === L1 && L2 !== L1, '★ 上學期的呼叫端不必改（LABSCORE＝上學期）；forTerm(\'11502\') 是另一份');
ok(L1.FIELD === 'arduino_json' && L2.FIELD === 'arduino_11502_json', '★★ 名冊欄位分開（名冊兩學期共用，不可以混在一起）');
ok(JSON.stringify(L2.POINTS) === JSON.stringify(L1.POINTS) && L2.score({}).max === 100, '★★ 2026-12-17：配分和上學期一樣（1～4 節各 15、第 5 節 40）');
const H2 = read('11502/5016b.html');
ok(L2.LESSONS.every(u => H2.indexOf('title: "' + L2.TITLES[u] + '"') >= 0), '   各節名稱＝頁面卡片標題');
ok(/自動百葉窗/.test(L2.TITLES.u1) && /中控面板/.test(L2.TITLES.u4) && L2.TITLES.u5 === L1.TITLES.u5, '   第 1～4 節是這學期的四個組合；第 5 節同上學期');
{
  const info = L2.fromRoster({ arduino_11502_json: JSON.stringify({ ok: { u1: { at: 1 } } }), arduino_json: JSON.stringify({ ok: { u1: {}, u2: {}, u3: {} } }) });
  ok(L2.openUpTo({}, info) === 2, '★★ 老師通關才開下一節：第 1 節通關 ⇒ 開到第 2 節（上學期的通關不算數）');
  ok(L2.openUpTo({ u1: { warm: { at: 1 }, checks: { at: 1 } }, u2: { warm: { at: 1 }, checks: { at: 1 } } }, info) === 2, '   學生自己做完第 2 節，老師還沒通關 ⇒ 不開第 3 節');
  ok(L2.openUpTo({}, L2.fromRoster({ arduino_11502_json: '{"open":4}' })) === 4 && L2.openUpTo({}, null, true) === 5, '   老師放行、備課模式照樣有用');
  const sc = L2.score({ u1: { warm: { at: 1 }, checks: { at: 1 } }, u5: { warm: { at: 1 } } }, L2.fromRoster({ arduino_11502_json: JSON.stringify({ ok: { u1: {} } }) }));
  ok(sc.total === 25 && sc.parts.u1.pts === 15 && sc.parts.u5.pts === 10 && sc.done === 1, '   分數：第 1 節 15（暖身 3＋檢核 6＋通關 6）＋第 5 節設計單 10 ＝ 25');
  ok(L2.status({}, null) === 'todo' && L2.status({ u1: { warm: { at: 1 } } }, null) === 'in-progress', '   狀態：沒做／進行中');
  ok(/等老師檢查實作/.test(L2.lockText(2, { u1: { warm: { at: 1 }, checks: { at: 1 } } })) && /要先完成/.test(L2.lockText(3, {})), '   鎖住的原因：做完在等老師／還沒做完');
  ok(L2.partName('u1', 'verify') === '老師實作驗收' && L2.partName('u5', 'checks') === '成果卡', '   每一格的名稱');
}
ok(Object.isFrozen(L2) && Object.isFrozen(L2.POINTS.u5) && Object.isFrozen(L1.POINTS.u1), '★ 規則凍住（主控台改不了配分）');

section('② 教師端：入口、獨立頁 ?term=11502');
ok(/<a href="\.\.\/shared\/labpass\.html\?term=11502" data-bust/.test(read('11502/teacher.html')), '★ 11502 教師端有「🔧 5016B 專題」（同一頁 labpass.html，?term=11502）');
const P = read('shared/labpass.html');
ok(/window\.LABSCORE\.forTerm\(window\.__TERM\)/.test(P) && /L\.FIELD/.test(P) && !/arduino_json: raw/.test(P), '★★ 獨立頁跟著學期拿規則、寫那個學期自己的名冊欄位');
ok(!/function detail2/.test(P) && !/L\.TERM === '11502'/.test(P), '   畫面不再分學期（下學期和上學期同一套）');

let JSDOM; try { JSDOM = require('jsdom').JSDOM; } catch (e) {}
if (!JSDOM) { console.log('（沒有 jsdom，略過畫面測試）'); finish(); }
else run().then(finish, e => { console.log(e); fail++; finish(); });

async function run() {
  const s0 = P.indexOf('window.LABPASS = (function'), s1 = P.indexOf('</script>', s0);
  const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="toast"></div></body>', { runScripts: 'outside-only', url: 'https://x/course_115/shared/labpass.html?term=11502' });
  const w = dom.window;
  w.__TERM = '11502';
  new Function('window', read('shared/labscore.js'))(w);
  const roster = { '1510101': { cls: '801', no: 1, name: '王小明', arduino_json: '{"ok":{"u1":{},"u2":{}}}' }, '1510102': { cls: '801', no: 2, name: '李小華' } };
  const T = Date.parse('2027-03-03T10:00:00+08:00');
  const prog = { '1510101': { modules: { arduino: {
    u1: { warm: { at: T, startAt: T - 300000, ms: 300000 }, sim: { at: T + 1000, ms: 60000 }, checks: { at: T + 2000, ms: 240000 },
          say: { text: '兩個數字一樣的話會一直轉來轉去' } } } } } };
  const writes = [];
  const A = {
    rosterAll: async () => Object.keys(roster).map(id => ({ id, data: roster[id] })),
    rosterOfClass: async cls => Object.keys(roster).filter(id => roster[id].cls === cls).map(id => ({ id, data: roster[id] })),
    progress: async id => prog[id] || null,
    rosterGet: async id => roster[id] || null,
    rosterMerge: async (id, obj) => { writes.push([id, obj]); roster[id] = Object.assign({}, roster[id], obj); }
  };
  w.confirm = () => true;
  w.eval(P.slice(s0, s1));
  const $ = q => w.document.querySelector(q), $$ = q => [...w.document.querySelectorAll(q)];
  await w.LABPASS.start(A);
  ok(/第 1 節　自動百葉窗/.test($('#labLessonTitle').textContent), '下學期的節名');
  ok($$('#labGrid [data-st]').map(e => e.dataset.st).join() === 'green,gray', '★ 上學期的通關（arduino_json）不算 ⇒ 做完的人是淺綠、等老師通關');
  await w.LABPASS.pass(0);
  ok(writes.length === 1 && writes[0][1].arduino_11502_json && !('arduino_json' in writes[0][1]), '★★ 通關寫 arduino_11502_json，上學期那一格完全不碰');
  ok(JSON.parse(roster['1510101'].arduino_json).ok.u2 && JSON.parse(roster['1510101'].arduino_11502_json).ok.u1, '   兩學期的通關各自留著');
  $('[data-view="table"]').click();
  const txt = $('#labTable').textContent;
  ok(/15／15/.test(txt) && /第 2 節/.test(txt), '📋 成績表：第 1 節 15／15、可進到第 2 節');
  ok(/第 1～4 節各 15 分/.test($('#app').textContent), '   成績表說明和上學期同一個配分');
  $('[data-toggle="0"]').click();
  ok(/一直轉來轉去/.test($('#labTable').textContent), '★ 點姓名看學生「用自己的話說」（和上學期同一套）');

  /* ── 闖關基地：專題卡顯示分數，不給星 ── */
  const hub = read('11502/hub.html');
  ok(/<script src="\.\.\/shared\/labscore\.js"><\/script>/.test(hub) && /LABSCORE\.forTerm\('11502'\)/.test(hub) && /state\.roster\) \? L2\.fromRoster\(state\.roster\)/.test(hub),
     '★ 11502 闖關基地載 labscore.js，專題卡用下學期的規則＋名冊');
  ok(/stars: 0, levelSum: 0/.test(hub) && /🔧 專題 \$\{d\.labScore\.total\}／100 分/.test(hub), '   卡片顯示「🔧 專題 xx／100 分」，不回傳星星');
  /* ── 存檔：和上學期同一套（modules.arduino.uN.{warm|sim|checks|say|plan|work}），不碰星星 ── */
  const save = H2.slice(H2.indexOf('window.LABSAVE'), H2.indexOf('</script>', H2.indexOf('window.LABSAVE')));
  ok(/arduino/.test(save) && !/stars:/.test(save), '★ 存 modules.arduino；不寫 stars');
  ok(/<script src="config\.js"><\/script>/.test(H2) && /<script src="\.\.\/shared\/auth\.js"><\/script>/.test(H2), '   接上登入（auth.js）與學期設定（config.js）');
}

function finish() {
  console.log('\n通過 ' + pass + '／失敗 ' + fail);
  process.exit(fail ? 1 : 0);
}
