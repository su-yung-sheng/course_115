/* 小鳥試驗場（第 4 關 4-3-1 小鳥吃蟲）
   跑法：node shared/tests/birdlab.test.js

   ★ 老師 2026-12-17：參考 5016B，用「一定要手動才能完成」的操作教概念，不要全是選擇題。
     這裡要釘的：
       ① 判斷和這一關的程式一樣：碰到顏色 橘（嘴巴）且 滑鼠鍵被按下
       ② 先拖卡片預測四種情況，舞台才打開
       ③ 四種都要親手做出來（光打開舞台不算）
       ④ 反例：按著、身體碰到、嘴巴沒碰到 ⇒ 吃不到
       ⑤ 找到反例、按「下一步」才 onPass
       ⑥ 第 4 關掛兩個實驗室，概念檢測還引得到「且／或」 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');

let JSDOM;
try { ({ JSDOM } = require('jsdom')); }
catch (e) { console.error('這份測試需要 jsdom：先執行  npm install jsdom'); process.exit(2); }

let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const section = t => console.log('\n── ' + t + ' ──');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

const dom = new JSDOM('<!DOCTYPE html><body></body>', { pretendToBeVisual: true });
const W = dom.window;
global.window = W; global.document = W.document;
['shared/birdlab.js', 'shared/logiclab.js', 'shared/quiz.js', '11502/content/blocks.js'].forEach(f => W.eval(read(f)));
const B = W.BIRDLAB, LV = W.BLOCK_LEVELS;

section('★★ 規則和這一關的程式一樣');
{
  const g = JSON.stringify(LV['4-3-1'].goal);
  ok(/"op.and","args":\[\{"id":"sensing.touchcolor","args":\["橘"\]\},\{"id":"sensing.mousedown"\}\]/.test(g),
     '這一關的條件真的是「碰到顏色 橘 且 滑鼠鍵被按下」（規則照它寫）');
  const worm = { x: 200, y: 80 };
  const m = B._mouthOf({ x: 230, y: 80, pressed: false });
  ok(m.x < 230, '嘴巴在左邊（🐦 面向左）');
  const s1 = B._senseOf({ x: 224, y: 78, pressed: true }, worm);
  ok(s1.mouth && s1.press && s1.eat, '★ 嘴巴碰到＋按著 ⇒ 吃到');
  const s2 = B._senseOf({ x: 224, y: 78, pressed: false }, worm);
  ok(s2.mouth && !s2.eat, '★★ 嘴巴碰到、沒按 ⇒ 吃不到（且）');
  const s3 = B._senseOf({ x: 200, y: 112, pressed: true }, worm);
  ok(s3.body && !s3.mouth && !s3.eat && B._isCounter(s3), '★★ 從下面用身體碰 ⇒ 身體碰到、嘴巴沒碰到 ⇒ 反例做得出來');
  ok(B._caseOf(s1) === 'yy' && B._caseOf(s2) === 'ny' && B._caseOf(s3) === 'yn', '四種情況分得出來');
  ok(/且/.test(B._whyOf('ny')) && /兩邊/.test(B._whyOf('ny')) && /嘴巴沒碰到/.test(B._whyOf('yn')), '★ 預測錯時講為什麼（且要兩邊都成立）');
  ok(B._badgeOf(4) === 3 && B._badgeOf(3) === 2 && B._badgeOf(1) === 1, '   徽章看預測對幾個（只給老師看）');
}

const host = () => { const h = W.document.createElement('div'); W.document.body.appendChild(h); return h; };
const $ = (h, q) => h.querySelector(q);
const click = el => el.dispatchEvent(new W.Event('click', { bubbles: true }));
const pickTok = (h, t) => {
  const el = $(h, '[data-tok="' + t + '"]');
  el.dispatchEvent(new W.MouseEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }));
  W.document.dispatchEvent(new W.MouseEvent('pointerup', { bubbles: true, clientX: 5, clientY: 5 }));
};
const predict = (h, key, t) => { pickTok(h, t); click($(h, '[data-case="' + key + '"]')); };

section('★★ 只能動手：沒有選擇題、沒有輸入框');
{
  const h = host();
  B.mount(h, { big: true });
  ok(!$(h, 'input,textarea,select'), '★★ 沒有輸入框');
  ok(/bd-big/.test(h.className), '   認得 big');
  const src = read('shared/birdlab.js').replace(/\/\*[\s\S]*?\*\//g, '');
  ok(/touch-action:none/.test(src) && /getBoundingClientRect/.test(src) && !/elementFromPoint/.test(src),
     '★ 手指拖得動；放置目標用幾何量（不問 elementFromPoint）');
  ok(/pointerType/.test(src), '★ 分得出滑鼠和手指（手指一碰不算「按下」，不然平板做不出「沒按但碰到」）');
}

section('★★ 走一遍：預測 → 親手做出四種 → 找反例 → 下一步');
{
  const h = host();
  let got = null;
  const L = B.mount(h, { onPass: b => { got = b; } });
  ok(L._state().phase === 1 && /lock/.test($(h, '#bd-stage').className), '★★ 還沒預測 ⇒ 舞台鎖著');
  click($(h, '[data-case="nn"]'));
  ok(/先點上面/.test(L._state().msg), '★ 沒拿卡片就點情況 ⇒ 告訴他先拿卡片');
  predict(h, 'nn', 'no'); predict(h, 'ny', 'eat');   // ← 故意猜錯一個（常見的誤解：碰到就吃）
  predict(h, 'yn', 'no'); predict(h, 'yy', 'eat');
  ok(L._state().phase === 2 && !/lock/.test($(h, '#bd-stage').className), '★★ 四種都預測 ⇒ 舞台打開');
  ok(Object.keys(L._state().done).length === 0, '★★ 打開舞台的當下不會自己打勾（要真的動過）');
  ok(!!$(h, '.bd-cond') && /碰到顏色/.test($(h, '.bd-cond').textContent), '★ 條件兩邊現場亮出來');

  const st0 = $(h, '#bd-stage');
  L._moveTo(120, 200); L._moveTo(60, 210);               // 走遠一點 ⇒ 沒按、沒碰到
  ok(L._state().done.nn && L._state().done.nn.ok, '★ 做出「沒按、沒碰到」');
  ok($(h, '#bd-stage') === st0, '★★ 做到一種情況、畫面重畫，舞台還是同一個元素（手指拖曳不會斷）');
  const w = L._worm();
  L._moveTo(w.x + 24, w.y - 2);                           // 嘴巴對準蟲、沒按
  ok(L._state().done.ny && !L._state().done.ny.ok, '★★ 做出「沒按、嘴巴碰到」—— 和預測不一樣');
  ok(/且/.test($(h, '[data-case="ny"]').textContent) && /兩邊/.test($(h, '[data-case="ny"]').textContent), '★★ 那一張卡片講為什麼');
  L._moveTo(330, 200); L._press(true);                    // 按著、沒碰到
  ok(L._state().done.yn && L._state().done.yn.ok, '★ 做出「按著、沒碰到」');
  L._press(false);
  const w2 = L._worm();
  L._moveTo(w2.x + 24, w2.y - 2); L._press(true);          // 按著、嘴巴碰到 ⇒ 吃掉
  ok(L._state().done.yy && L._state().eaten === 1, '★★ 做出「按著、嘴巴碰到」⇒ 吃掉一隻');
  ok(JSON.stringify(L._worm()) !== JSON.stringify(w2), '★ 吃掉 ⇒ 補一隻（和這一關的程式一樣）');
  ok(L._state().phase === 3 && /反例/.test($(h, '.bd-tip').textContent), '★★ 四種都做出來 ⇒ 第三段：找反例');
  L._press(false);
  const w3 = L._worm();
  L._moveTo(w3.x, w3.y + 32); L._press(true);              // 從下面用身體碰
  ok(L._state().counter && /碰到顏色 橘/.test($(h, '.bd-goal').textContent), '★★ 身體碰到、嘴巴沒碰到 ⇒ 找到反例，講出「只有嘴巴算數」');
  ok(got === null, '★ 還沒按「下一步」不 onPass');
  click($(h, '#bd-next'));
  ok(got === 2, '★ 按下一步 ⇒ onPass（預測對 3 個 ⇒ 徽章 2）');
}

section('★★ 第 4 關掛兩個實驗室');
{
  const lab = LV['4-3-1'].lab;
  ok(Array.isArray(lab) && lab[0].kind === 'logic' && lab[1].kind === 'bird', '條件判斷實驗室在前、小鳥試驗場在後');
  ok(!!LV['4-3-1'].labIntro && /兩個/.test(LV['4-3-1'].labIntro), '★ 有自己的說明（不會出現第 10 關的「排序、搜尋」）');
  const box = W.QUIZ._refBox(LV['4-3-1'], 'lab');
  ok(/「且」|「或」/.test(box), '★★ 概念檢測引「動手試一次」還引得到「且／或」');
  const lvl = read('11502/level.html');
  ok(/lv\.labIntro \? lv\.labIntro/.test(lvl) && /l\.title \|\|/.test(lvl), '   關卡頁認得 labIntro、title');
  ok(/birdlab\.js/.test(lvl) && /kind === 'bird'/.test(lvl), '   關卡頁載入、認得 bird');
}

section('★ 目標橫幅');
{
  const g = B.goal();
  ok(/且/.test(g.why) && /4 種/.test(g.pass) && /反例/.test(g.pass) && /拖卡片/.test(g.pass), '目標與標準都具體');
}

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
