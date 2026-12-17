/* 改需求大挑戰（第 1 關 4-2-1 副程式）
   跑法：node shared/tests/editlab.test.js

   ★ 老師 2026-12-17：參考 5016B，用「一定要手動才能完成」的操作教概念，不要全是選擇題。
     這裡要釘的：
       ① 畫面上沒有選擇題、沒有輸入框 —— 只能拖（或點貼紙再點數字）
       ② 要找到全部的邊長才算；漏改在舞台上看得到
       ③ 拖錯會講「那個數字是什麼」
       ④ 先左後右；兩邊都做完、按「下一步」才 onPass
       ⑤ 數字和第 1 關的程式一致 */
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

const dom = new JSDOM('<!DOCTYPE html><body><div id="h"></div></body>', { pretendToBeVisual: true });
const W = dom.window;
global.window = W; global.document = W.document;
W.eval(read('shared/editlab.js'));
W.eval(read('11502/content/blocks.js'));
const E = W.EDITLAB, LV = W.BLOCK_LEVELS;
const LAB = LV['4-2-1'].lab;

section('★ 規則（純函式）');
{
  const cfg = { from: 30, to: 40, copies: 6, gap: 60 };
  const sides = p => p.reduce((n, l) => n + (l.f || []).filter(f => f.k === 'side').length, 0);
  ok(sides(E._leftProgram(cfg)) === 6, '★★ 左邊（複製 6 份）有 6 個邊長要改');
  ok(sides(E._rightProgram(cfg)) === 1, '★★ 右邊（副程式）只有 1 個');
  const kinds = new Set(E._leftProgram(cfg).concat(E._rightProgram(cfg)).flatMap(l => (l.f || []).map(f => f.k)));
  ok(['gap', 'turn', 'times4', 'times6', 'pos'].every(k => kinds.has(k)), '★ 混著別的數字（間隔、轉角、次數、起點）—— 答案不外露');
  ok(E._sizesOf('R', [40], cfg).every(s => s === 40), '★★ 右邊改一處 ⇒ 六個一起變');
  ok(E._missOf(E._sizesOf('L', [40, 40, 30, 40, 40, 30], cfg), 40).join() === '3,6', '★★ 左邊漏改 ⇒ 算得出是第幾個');
  ok(E._badgeOf(0, 0) === 3 && E._badgeOf(1, 1) === 2 && E._badgeOf(3, 0) === 1, '   徽章（只給老師看）');
  ok(/間隔/.test(E._wrongMsg('gap', 60)) && /轉角/.test(E._wrongMsg('turn', 90)) &&
     /幾個/.test(E._wrongMsg('times6', 6)) && /起點/.test(E._wrongMsg('pos', -140)),
     '★★ 拖錯會講那個數字是什麼');
  ok(/−140/.test(E._wrongMsg('turn', -140)), '   負號用全形「−」');
}

section('★★ 和第 1 關的程式一致');
{
  ok(!!LAB && LAB.kind === 'edit', '第 1 關掛了這個實驗室');
  const g = JSON.stringify(LV['4-2-1'].goal);
  ok(g.indexOf('"motion.move","args":[' + LAB.from + ']') >= 0, '★ 邊長 ' + LAB.from + ' 和拼圖的答案一樣');
  ok(g.indexOf('"motion.move","args":[' + LAB.gap + ']') >= 0, '★ 間隔 ' + LAB.gap + ' 一樣');
  ok(g.indexOf('"control.repeat","args":[' + LAB.copies + ']') >= 0, '★ 六個正方形一樣');
  ok(g.indexOf('"motion.goto","args":[-140,-20]') >= 0, '   起點 (−140, −20) 一樣');
}

/* ── 畫面 ── */
const host = () => { const h = W.document.createElement('div'); W.document.body.appendChild(h); return h; };
const $ = (h, q) => h.querySelector(q);
const $$ = (h, q) => [...h.querySelectorAll(q)];
const click = el => el.dispatchEvent(new W.Event('click', { bubbles: true }));
/* 點貼紙（pointerdown＋pointerup 沒移動 ＝ 點一下） */
const pick = h => {
  const s = $(h, '#ed-stk');
  s.dispatchEvent(new W.MouseEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5, button: 0 }));
  W.document.dispatchEvent(new W.MouseEvent('pointerup', { bubbles: true, clientX: 5, clientY: 5 }));
};
const put = (h, sel) => { pick(h); click($(h, sel)); };
const sideSel = (p, i) => '.ed-f[data-p="' + p + '"][data-k="side"]' + (i == null ? '' : '[data-i="' + i + '"]');

section('★★ 只能動手：沒有選擇題、沒有輸入框');
{
  const h = host();
  E.mount(h, Object.assign({}, LAB, { big: true }));
  ok(!$(h, 'input,textarea,select') && !$(h, '[data-pick]'), '★★ 畫面上沒有任何輸入框或選項');
  ok(/ed-big/.test(h.className), '   認得 big');
  ok($$(h, sideSel('L')).length === 6 && $$(h, sideSel('R')).length === 1, '畫出 6＋1 個邊長格');
  ok(/touch-action:none/.test(read('shared/editlab.js')), '★ 貼紙可以用手指拖（touch-action:none）');
  ok(/getBoundingClientRect/.test(read('shared/editlab.js')) && !/elementFromPoint/.test(read('shared/editlab.js').replace(/\/\*[\s\S]*?\*\//g, '')),
     '★ 放置目標用幾何量（不問 elementFromPoint，見 blocks.js 的教訓）');
}

section('★★ 走一遍：左邊漏改 → 看得到 → 補完 → 右邊 1 處 → 下一步');
{
  const h = host();
  let got = null;
  const lab = E.mount(h, Object.assign({}, LAB, { onPass: b => { got = b; } }));
  click($(h, sideSel('L', 0)));
  ok(/先點上面/.test(lab._state().msg), '★ 沒拿貼紙就點數字 ⇒ 告訴他先拿貼紙');
  put(h, '.ed-f[data-p="L"][data-k="gap"]');
  ok(lab._state().wrong.L === 1 && /間隔/.test($(h, '#ed-msg').textContent), '★★ 拖到 60 ⇒ 拖錯，講「那是間隔」');
  ok(!!$(h, '.ed-pan[data-pan="L"] #ed-msg'), '★ 訊息畫在左邊那一格裡（手機上兩邊上下排，畫在最下面看不到）');
  put(h, sideSel('R', 0));
  ok(lab._state().vals.R[0] === 30 && /先把/.test($(h, '#ed-msg').textContent), '★★ 右邊鎖著（先改左邊）');
  click($(h, '[data-run="L"]'));
  ok(/還沒改/.test($(h, '#ed-msg').textContent), '   一個都沒改就執行 ⇒ 說還沒改');
  [0, 1, 2, 3, 4].forEach(i => put(h, sideSel('L', i)));
  ok(lab._state().vals.L.filter(v => v === 40).length === 5, '改了 5 處');
  click($(h, '[data-run="L"]'));
  ok(!lab._state().ok.L && lab._state().missed === 1, '★★ 漏改第 6 個 ⇒ 不算過');
  ok(/第 6 個/.test($(h, '#ed-msg').textContent) && /往下捲/.test($(h, '#ed-msg').textContent), '★★ 講出第幾個漏改、往下捲找');
  ok(/還是 30/.test($(h, '.ed-pan[data-pan="L"] .ed-stage').textContent), '★★ 舞台上看得到那個沒變的（紅色虛線）');
  put(h, sideSel('L', 5));
  click($(h, '[data-run="L"]'));
  ok(lab._state().ok.L && /換右邊|右邊/.test($(h, '#ed-msg').textContent), '★ 六個都改 ⇒ 左邊過，換右邊');
  ok(!$(h, '.ed-pan[data-pan="R"].lock'), '   右邊解鎖');
  put(h, '.ed-f[data-p="R"][data-k="times6"]');
  ok(/幾個/.test($(h, '#ed-msg').textContent), '★ 右邊拖到 6 ⇒ 講「那是要畫幾個」');
  put(h, sideSel('R', 0));
  click($(h, '[data-run="R"]'));
  ok(lab._state().ok.R && /1 處/.test($(h, '#ed-msg').textContent), '★★ 右邊改 1 處，六個一起變');
  ok(got === null, '★★ 還沒按「下一步」不 onPass（比較表要讓他看到）');
  const sum = $(h, '.ed-sum').textContent;
  ok(/6 處/.test(sum) && /1 處/.test(sum) && /漏改 1 次/.test(sum), '★★ 比較表：6 處 vs 1 處，連漏改次數一起列');
  click($(h, '#ed-next'));
  ok(got === 1 || got === 2, '★ 按下一步 ⇒ onPass 帶徽章（這一輪錯了 3 次 ⇒ ' + got + '）');
  click($(h, '#ed-next'));
  ok(lab._state().passed, '   只叫一次');
}

section('★ 鍵盤也拿得起貼紙');
{
  const h = host();
  const lab = E.mount(h, LAB);
  $(h, '#ed-stk').dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  ok(lab._state().held, 'Enter ⇒ 拿起貼紙');
}

section('★ 目標橫幅');
{
  const g = E.goal(LAB);
  ok(/需求改了/.test(g.why) && /6 處/.test(g.pass) && /1 處/.test(g.pass) && /親手拖/.test(g.pass), '目標與標準都具體');
}

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
