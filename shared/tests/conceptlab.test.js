/* 上學期（11501）概念互動 shared/conceptlab.js（2026-12-21）
   跑法：node shared/tests/conceptlab.test.js   （需要 jsdom）
   ⚠️ jsdom 沒有 PointerEvent，拖曳那一段由 Playwright 驗；這裡走模組的 drop()／tap()／run()。 */
'use strict';
const fs = require('fs');
const path = require('path');
let JSDOM;
try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('需要 jsdom'); process.exit(0); }
const root = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const section = t => console.log('\n── ' + t + ' ──');

const dom = new JSDOM('<!doctype html><body></body>');
const W = dom.window;
global.window = W; global.document = W.document;
new Function('window', read('shared/conceptlab.js'))(W);
const C = W.CONCEPTLAB;
const host = () => { const h = W.document.createElement('div'); W.document.body.appendChild(h); return h; };

section('① 班級置物櫃（清單的第幾項）');
{
  let got = null;
  const h = host();
  const L = C.mount(h, { kind: 'locker', onPass: b => { got = b; } });
  ok(L._state().list.join() === '書包,水壺,外套', '一開始三格：書包、水壺、外套');
  L.drop('item', 'box2');
  ok(L._state().step === 0 && /取代/.test(L._state().msg), '★ 添加卻放到有東西的格子 ⇒ 講「那是取代」，不前進');
  L.drop('item', 'end');
  ok(L._state().list.join() === '書包,水壺,外套,球拍' && L._state().step === 1, '添加 ⇒ 放到最後面');
  L.drop('item', 'gap3');
  ok(L._state().step === 1 && /第 3 項/.test(L._state().msg), '★ 插錯縫 ⇒ 講它會變成第幾項');
  L.drop('item', 'gap2');
  ok(L._state().list.join() === '書包,便當,水壺,外套,球拍', '插入第 2 項 ⇒ 後面的往後推');
  ok(/往後一格/.test(L._state().msg), '　訊息講「往後一格」');
  ok(h.querySelectorAll('.cl-box.moved').length === 3, '　往後推的三格畫成黃色');
  L.drop('item', 'gap4');
  ok(/插入/.test(L._state().msg) && L._state().step === 2, '★ 取代卻放進縫 ⇒ 講「那是插入」');
  L.drop('item', 'box4');
  ok(L._state().list[3] === '雨傘' && L._state().list.length === 5, '取代第 4 項 ⇒ 只換那一格，長度不變');
  L.drop('box2', 'trash');
  ok(L._state().step === 3 && /第 2 項/.test(L._state().msg), '★ 刪錯格 ⇒ 講「看格子編號，不是看東西」');
  L.drop('box1', 'trash');
  ok(L._state().list.join() === '便當,水壺,雨傘,球拍' && L._state().step === 4, '刪除第 1 項 ⇒ 後面的往前補');
  ok(got === null && !!h.querySelector('[data-next]'), '四件做完 ⇒ 總結＋下一步（還沒按不算過）');
  h.querySelector('[data-next]').onclick();
  ok(got === 1, '按下一步才 onPass（錯 4 次 ⇒ 徽章 1）');
}

section('② 計算成績（迴圈走訪清單）');
{
  let got = null;
  const h = host();
  const S = C.mount(h, { kind: 'sum', scores: [70, 50, 90, 64, 81], leftover: 245, onPass: b => { got = b; } });
  ok(S._state().total === 245 && S._state().phase === 'reset', '總分一開始留著上一次的 245');
  S.drop('score1', 'total');
  ok(S._state().total === 245 && /設為 0/.test(S._state().msg), '★ 沒歸零就加 ⇒ 擋下來，講要先設為 0');
  S.drop('zero', 'total');
  ok(S._state().total === 0 && S._state().phase === 'loop', '歸零');
  S.drop('score2', 'total');
  ok(S._state().total === 0 && /第 1 項/.test(S._state().msg), '★ 跳著加 ⇒ 擋下來（i 指著第 1 項）');
  S.drop('score1', 'total');
  ok(S._state().total === 70, '加第 1 項');
  S.drop('score1', 'total');
  ok(S._state().total === 70 && /加過/.test(S._state().msg), '★ 同一項加兩次 ⇒ 擋下來');
  S.drop('ptr', 'cell3');
  ok(S._state().i === 1 && /改變 1/.test(S._state().msg), '★ i 跳格 ⇒ 擋下來');
  S.drop('ptr', 'cell2'); S.drop('score2', 'total');
  S.drop('ptr', 'cell3'); S.drop('score3', 'total');
  S.drop('ptr', 'cell4'); S.drop('score4', 'total');
  S.drop('ptr', 'cell5'); S.drop('score5', 'total');
  ok(S._state().total === 355 && S._state().phase === 'avg', '五項加完：總分 355');
  S.drop('total', 'div');
  ok(Math.abs(S._state().avg - 71) < 1e-9, '平均 ＝ 355 ÷ 5 ＝ 71');
  S.drop('fail', 'avg');
  ok(S._state().judged === null && /≥ 60/.test(S._state().msg), '★ 判錯 ⇒ 擋下來');
  S.drop('pass', 'avg');
  ok(S._state().phase === 'done' && !!h.querySelector('[data-next]'), '判對 ⇒ 總結');
  h.querySelector('[data-next]').onclick();
  ok(got === 1, 'onPass（錯 5 次 ⇒ 徽章 1）');
}

section('③ 動物點點名（全域變數 vs 角色變數）');
{
  let got = null;
  const h = host();
  const P = C.mount(h, { kind: 'scope', onPass: b => { got = b; } });
  P.tap('dog');
  ok(P._state().clicks.dog === 0, '兩張卡還沒放好 ⇒ 不能點動物');
  P.drop('total', 'all'); P.drop('mine', 'all');
  P.tap('dog'); P.tap('dog'); P.tap('cat');
  ok(!P._state().good && /3/.test(P._state().msg) && /共用/.test(P._state().msg), '★ 「我的次數」放成大家共用 ⇒ 三隻都顯示 3，講為什麼');
  P.drop('mine', 'one');
  ok(P._state().clicks.dog === 0, '換位置 ⇒ 次數歸零重點');
  P.tap('dog'); P.tap('dog'); P.tap('cat');
  ok(P._state().good && P._state().g.total === 3, '總數 3（共用）、我的次數各記各的 ⇒ 過');
  ok(!!h.querySelector('[data-next]'), '總結＋下一步');
  h.querySelector('[data-next]').onclick();
  ok(got === 2, 'onPass（錯 1 次 ⇒ 徽章 2）');
}

section('④ 分身小貓（建立那一刻複製編號）');
{
  let got = null;
  const h = host();
  const K = C.mount(h, { kind: 'clone', onPass: b => { got = b; } });
  K.drop('make', 'slot0'); K.drop('inc', 'slot1');
  K.run();
  ok(K._state().clones.join() === '0,1,2' && !K._state().okOrder && /那一刻/.test(K._state().msg), '★ 先建立再加 1 ⇒ 0、1、2，講「複製的是那一刻」');
  K.drop('inc', 'slot0');
  ok(K._state().slots.join() === 'inc,make', '拖到另一格 ⇒ 兩塊對調');
  K.run();
  ok(K._state().clones.join() === '1,2,3' && K._state().okOrder, '先加 1 再建立 ⇒ 1、2、3');
  K.drop('set100', 'me');
  ok(K._state().me === 100 && K._state().clones.join() === '1,2,3', '★ 改本尊 ⇒ 分身都不變');
  K.drop('set100', 'c1');
  ok(K._state().clones.join() === '1,100,3', '★ 改一隻分身 ⇒ 只有它變');
  h.querySelector('[data-next]').onclick();
  ok(got === 2, 'onPass（錯 1 次 ⇒ 徽章 2）');
}

section('⑤ 接上 11501 流程圖關卡（預設關著）');
{
  const cfg = read('11501/config.js');
  ok(/CONCEPT_LABS: false/.test(cfg), '★★ config.js 的 CONCEPT_LABS 預設 false（上學期正在上課，老師：先做好、預設關著）');
  const F = {};
  new Function('window', read('11501/content/flowchart.js'))(F);
  const labs = F.FLOW_UNITS.filter(u => u.lab).map(u => u.id + ':' + u.lab).join(' ');
  ok(labs === '2-1-1A:locker 2-1-3:sum 2-2-1:scope 2-3-1:clone', '第 1、4、7、9 關掛上（' + labs + '）');
  ok(F.FLOW_UNITS.filter(u => u.lab).every(u => C.KINDS.indexOf(u.lab) >= 0), '　四種都是 CONCEPTLAB 認得的');
  const H = read('11501/flowchart.html');
  ok(/<script src="\.\.\/shared\/conceptlab\.js"><\/script>/.test(H), 'flowchart.html 載入 conceptlab.js');
  ok(/window\.CONFIG\.CONCEPT_LABS && u && u\.lab/.test(H), '★ 只有開關打開、這一關有 lab 才多一步');
  ok(/closest\('#begin-sel'\)\)\{ afterRead\(\); return; \}/.test(H), '　讀完資料 → afterRead（關著的時候直接 beginSelect，和以前一樣）');
  ok(/modules: \{ flowchart: \{ lab: \{ \[u\.id\]/.test(H), '　做完記在 modules.flowchart.lab（下次不用再做）');
}

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
