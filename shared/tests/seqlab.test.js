/* 當一次電腦：循序搜尋（第 8 關 6-3-1）
   跑法：node shared/tests/seqlab.test.js

   ★ 老師 2026-12-18：「加強 6-3-1～6-3-3」—— 親手拖，不要選擇題。
     這裡要釘的：
       ① 程式和這一關的答案一致（位置設 1、重複直到〈位置 > 長度〉或〈答案 = 第(位置)項〉、位置改變 1）
       ② 位置一次只能往下 1 格；不是目標就不能停；是目標／超過長度就要停
       ③ 兩輪：找得到、找不到（兩種停法都要遇過）
       ④ 跑完、按「下一步」才 onPass；第 8 關掛兩個實驗室 */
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
['shared/seqlab.js', 'shared/searchlab.js', 'shared/quiz.js', '11502/content/blocks.js'].forEach(f => W.eval(read(f)));
const Q = W.SEQLAB, LV = W.BLOCK_LEVELS;

section('★★ 和這一關的程式一致');
{
  const g = JSON.stringify(LV['6-3-1'].goal);
  ok(/"data.setvar","args":\["位置",1\]/.test(g) && /"control.repeatuntil","args":\[\{"id":"op.or"/.test(g) &&
     /"op.gt","args":\[\{"id":"data.var","args":\["位置"\]\},\{"id":"list.length"/.test(g) && /"data.changevar","args":\["位置",1\]/.test(g),
     '★★ 答案真的是：位置設 1、重複直到〈位置 > 長度〉或〈答案 = 第(位置)項〉、位置改變 1');
  ok(Q.CODE.some(t => /就是它/.test(t) && /走出去了/.test(t)) && !/變數|重複|清單|長度/.test(Q.CODE.join('')), '   畫面上寫著兩種停下來的原因，用白話寫');
  const lab = LV['6-3-1'].lab;
  /* 2026-12-18 走查：當一次電腦在前（親手走過），搜尋實驗室只留驗收挑戰、在後 */
  ok(Array.isArray(lab) && lab[0].kind === 'seq' && lab[1].kind === 'search' && lab[1].testOnly === true,
     '當一次電腦在前、搜尋實驗室（只剩驗收挑戰）在後');
  ok(!LV['6-3-1'].labIntro, '說明統一寫在 labshell.js');
  ok(/停/.test(W.QUIZ._refBox(LV['6-3-1'], 'lab')), '★ 概念檢測引「動手試一次」還引得到');
}

section('★ 規則（純函式）');
{
  let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  let good = true;
  for (let k = 0; k < 200; k++) {
    const h = Q._makeRound(8, true, rnd), m = Q._makeRound(8, false, rnd);
    const at = h.data.indexOf(h.target);
    if (new Set(h.data).size !== 8 || at < 3 || at > 6 || m.data.indexOf(m.target) >= 0) good = false;
  }
  ok(good, '★★ 隨機題 200 組：找得到的在第 4～7 項（不在頭也不在尾）、找不到的真的不在');
  ok(Q._stopOf([5, 9, 2], 9, 2) === 'hit' && Q._stopOf([5, 9, 2], 9, 1) === '' && Q._stopOf([5, 9, 2], 7, 4) === 'end', '停止條件判得對');
}

const host = () => { const h = W.document.createElement('div'); W.document.body.appendChild(h); return h; };
const $ = (h, q) => h.querySelector(q);
const click = el => el.dispatchEvent(new W.Event('click', { bubbles: true }));
const pick = h => {
  const el = $(h, '#sq-tok');
  el.dispatchEvent(new W.MouseEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }));
  W.document.dispatchEvent(new W.MouseEvent('pointerup', { bubbles: true, clientX: 5, clientY: 5 }));
};
const put = (h, k) => { pick(h); click($(h, '[data-cell="' + k + '"]')); };

section('★★ 走一遍（課本 8、5、10、1、7 找 10；再找 9）');
{
  const h = host();
  let got = null;
  const L = Q.mount(h, { rounds: [{ data: [8, 5, 10, 1, 7], target: 10 }, { data: [8, 5, 10, 1, 7], target: 9 }], big: true, onPass: b => { got = b; } });
  ok(/sq-big/.test(h.className) && !$(h, 'input,textarea,select'), '★★ 沒有輸入框；認得 big');
  ok(!!$(h, '[data-cell="6"]') && /走出去了/.test($(h, '[data-cell="6"]').textContent), '★ 「走出去了」那一格畫出來了');
  click($(h, '#sq-stop'));
  ok(L._state().wrong === 1 && /兩種原因都沒有/.test($(h, '#sq-msg').textContent), '★★ 8 不是 10 就按停 ⇒ 講「兩個條件都不成立」');
  put(h, 3);
  ok(L._state().wrong === 2 && /不能跳/.test($(h, '#sq-msg').textContent), '★★ 跳格 ⇒ 講不能跳');
  put(h, 2); put(h, 3);
  ok(L._state().pos === 3 && L._state().cmps === 2, '一格一格往下');
  put(h, 4);
  ok(L._state().wrong === 3 && /要<b>停下來<\/b>|要停下來/.test($(h, '#sq-msg').innerHTML + $(h, '#sq-msg').textContent), '★★ 第 3 項就是 10 還往下 ⇒ 講要停');
  click($(h, '#sq-stop'));
  ok(L._state().roundEnd === 'hit' && /比了 3 次/.test($(h, '#sq-msg').textContent), '★★ 停在 10 ⇒ 找到了，比了 3 次');
  click($(h, '#sq-go'));
  ok(L._state().ri === 1 && L._state().pos === 1 && /9/.test($(h, '.sq-want').textContent), '第 2 輪：找 9，位置回到 1');
  [2, 3, 4, 5].forEach(k => put(h, k));
  click($(h, '#sq-stop'));
  ok(L._state().wrong === 4 && !L._state().roundEnd, '★ 停在最後一項（7 不是 9）⇒ 還不能停');
  put(h, 6);
  ok(L._state().pos === 6 && /走出去了/.test($(h, '#sq-msg').textContent), '★ 位置走到「超過長度」那一格');
  click($(h, '#sq-stop'));
  ok(L._state().roundEnd === 'end' && /沒有符合的數字/.test($(h, '#sq-msg').textContent) && /比了 5 次/.test($(h, '#sq-msg').textContent), '★★ 〈位置 > 長度〉⇒ 停：沒有符合的數字，比了 5 次');
  click($(h, '#sq-go'));
  ok(L._state().finished && /兩種/.test($(h, '.sq-sum').textContent), '★ 兩輪都跑完 ⇒ 總結兩個停止條件');
  ok(got === null, '★ 還沒按「下一步」不 onPass');
  click($(h, '#sq-next'));
  ok(got === 1, '★ onPass（做錯 4 次 ⇒ 徽章 1）');
}

section('★ 兩輪都同一種 ⇒ 補一輪另一種');
{
  const h = host();
  const L = Q.mount(h, { rounds: [{ data: [3, 4], target: 3 }, { data: [6, 7], target: 7 }] });
  click($(h, '#sq-stop')); click($(h, '#sq-go'));
  put(h, 2); click($(h, '#sq-stop')); click($(h, '#sq-go'));
  ok(!L._state().finished && L._state().ri === 2, '★★ 兩輪都是「找得到」⇒ 補第 3 輪（找不到）');
}

section('★ 目標橫幅');
{
  const g = Q.goal();
  ok(/停/.test(g.why) && /2 輪/.test(g.pass) && /親手拖/.test(g.pass), '目標與標準都具體');
}

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
