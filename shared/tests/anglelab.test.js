/* 小貓繞一圈（第 3 關 4-2-3 正多邊形）
   跑法：node shared/tests/anglelab.test.js

   ★ 老師 2026-12-17：參考 5016B，用「一定要手動才能完成」的操作（拉動、旋轉）教概念。
     這裡要釘的：
       ① 角度只能用轉的（旋鈕／−＋ 按鈕），沒有輸入框
       ② 沒合起來 ⇒ 講「n × 角度 = 多少，比 360 多／少多少」，叫他轉多一點或少一點
       ③ 只有 72 度（5 × 72 = 360）算過；144 度合得起來但是星形（繞兩圈）
       ④ 旋鈕轉到底會卡住，不會從 180 跳回 0
       ⑤ 用五邊形 —— 推導和拼圖都沒出現過（答案不外露） */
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
['shared/anglelab.js', '11502/content/blocks.js'].forEach(f => W.eval(read(f)));
const A = W.ANGLELAB, LV = W.BLOCK_LEVELS, LAB = LV['4-2-3'].lab;

section('★ 規則（純函式）');
{
  ok(A._verdictOf(5, 70, 72).poly, '★★ 5 × 72 = 360 ⇒ 正五邊形，合起來');
  ok(!A._verdictOf(5, 70, 90).closed && !A._verdictOf(5, 70, 71).closed && !A._verdictOf(5, 70, 73).closed,
     '★★ 90、71、73 都合不起來（差 1 度也不行 —— 誤差會一路累積）');
  const s = A._verdictOf(5, 70, 144);
  ok(s.closed && s.star && !s.poly && s.turns === 2, '★★ 144 度合得起來但是星形（繞兩圈 720 度）');
  ok(A._dialNext(170, 200) === 180 && A._dialNext(10, 300) === 0, '★ 轉過頭 ⇒ 卡在 180／0');
  ok(A._dialNext(180, 10) === 180, '★★ 卡在 180 時，游標繞到正上方附近不會直接跳回 0');
  ok(A._dialNext(90, 95.4) === 95, '   一般轉動取整數度');
  ok(A._badgeOf(1) === 3 && A._badgeOf(4) === 2 && A._badgeOf(9) === 1, '   徽章看走幾圈才合起來（只給老師看）');
}

section('★★ 第 3 關：五邊形是新的（答案不外露）');
{
  ok(!!LAB && LAB.kind === 'angle' && LAB.n === 5, '第 3 關掛了小貓繞一圈，畫五邊形');
  const used = JSON.stringify(LV['4-2-3'].derive) + JSON.stringify(LV['4-2-3'].goal);
  const ns = (LV['4-2-3'].derive.steps || []).map(s => s.n).filter(Boolean);
  ok(ns.indexOf(5) < 0 && !/"畫圖形",5,/.test(used), '★ 推導和拼圖都沒有五邊形');
  ok(!/72/.test(JSON.stringify(LV['4-2-3'].scene) + JSON.stringify(LV['4-2-3'].derive)), '★ 情境和推導沒有寫出 72');
}

const host = () => { const h = W.document.createElement('div'); W.document.body.appendChild(h); return h; };
const $ = (h, q) => h.querySelector(q);
const click = el => el.dispatchEvent(new W.Event('click', { bubbles: true }));

section('★★ 走一遍');
{
  const h = host();
  let got = null;
  const L = A.mount(h, Object.assign({}, LAB, { big: true, onPass: b => { got = b; } }));
  ok(/ag-big/.test(h.className), '   認得 big');
  ok(!$(h, 'input,textarea,select'), '★★ 沒有輸入框（角度只能用轉的）');
  ok(L._state().ang === 90 && /正五邊形/.test($(h, '.ag-tip').textContent), '從 90 度開始（正方形的習慣），畫正五邊形');
  click($(h, '#ag-run'));
  ok(!L._state().poly && /450/.test($(h, '#ag-msg').textContent) && /多了 90 度/.test($(h, '#ag-msg').textContent) && /少一點/.test($(h, '#ag-msg').textContent),
     '★★ 90 度 ⇒ 5 × 90 = 450，多了 90 度，要轉少一點');
  ok(/沒接上/.test($(h, '#ag-stage').textContent), '★ 舞台上看得到缺口');
  L._set(144); click($(h, '#ag-run'));
  ok(!L._state().poly && /星形/.test($(h, '#ag-msg').textContent) && /2 圈/.test($(h, '#ag-msg').textContent), '★★ 先轉到 144 ⇒ 合起來但是星形，不算');
  click($(h, '[data-step="-10"]')); click($(h, '[data-step="-1"]'));
  ok(L._state().ang === 133, '★ −／＋ 按鈕也能轉（轉不順的退路）');
  L._set(60); click($(h, '#ag-run'));
  ok(/少了 60 度/.test($(h, '#ag-msg').textContent) && /多一點/.test($(h, '#ag-msg').textContent), '★★ 60 度 ⇒ 少了 60 度，要轉多一點');
  L._set(72); click($(h, '#ag-run'));
  ok(L._state().poly && /360/.test($(h, '#ag-msg').textContent), '★★ 72 度 ⇒ 合起來了');
  ok(/360 ÷ 5/.test($(h, '.ag-sum').textContent) && /加碼/.test($(h, '.ag-star').textContent), '★ 總結 360 ÷ 邊數；星星是加碼');
  L._set(144); click($(h, '#ag-run'));
  ok(L._state().star && /兩圈/.test($(h, '.ag-star').textContent), '★ 加碼：轉 144 畫出星星');
  click($(h, '#ag-next'));
  ok(got === 2, '★ 按下一步 ⇒ onPass（第 4 次才合起來 ⇒ 徽章 2；加碼那一次不算）');
}

section('★ 鍵盤也轉得動');
{
  const h = host();
  const L = A.mount(h, LAB);
  $(h, '#ag-dial').dispatchEvent(new W.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
  ok(L._state().ang === 89 && $(h, '#ag-read').textContent === '89' && $(h, '#ag-code-a').textContent === '89', '← 鍵 ⇒ 少 1 度，數字和程式都跟著變');
}

section('★ 目標橫幅');
{
  const g = A.goal(LAB);
  ok(/360/.test(g.why) && /轉旋鈕/.test(g.pass) && /5 條邊/.test(g.pass), '目標與標準都具體');
}

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
