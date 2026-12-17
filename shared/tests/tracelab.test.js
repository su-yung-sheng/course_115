/* 當一次電腦：逐步追蹤「找出最小值位置」（第 7 關 6-2-1）
   跑法：node shared/tests/tracelab.test.js

   ★ 老師 2026-12-17：方案第 5 項「6-2-1 逐步追蹤」—— 親手拖箭頭，不要選擇題。
     這裡要釘的：
       ① 程式文字和這一關的答案、排序實驗室的 TRACE_CODE 一致
       ② 兩支箭頭都要親手拖；資料位置每次只能往下 1 格
       ③ 比較小才換、不小就「不用換」；換只能換到資料位置那一格
       ④ 每一種拖錯都講為什麼
       ⑤ 資料隨機，最小的不在第 1 項、途中至少換兩次
       ⑥ 跑完、按「下一步」才 onPass；第 6 關掛兩個實驗室 */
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
['shared/tracelab.js', 'shared/sortlab.js', 'shared/quiz.js', '11502/content/blocks.js'].forEach(f => W.eval(read(f)));
const T = W.TRACELAB, LV = W.BLOCK_LEVELS;

section('★★ 和這一關的程式一致');
{
  ok(JSON.stringify(T.CODE) === JSON.stringify(W.SORTLAB.TRACE_CODE), '★★ 程式文字和排序實驗室的「🔬 電腦是怎麼看出最小的」同一份');
  const g = JSON.stringify(LV['6-2-1'].goal);
  ok(/"data.setvar","args":\["資料位置",1\]/.test(g) && /"data.setvar","args":\["最小值位置",1\]/.test(g) &&
     /"data.changevar","args":\["資料位置",1\]/.test(g) && /"op.lt"/.test(g),
     '★ 這一關的答案真的是：兩個變數設 1、比「小於」、資料位置改變 1（箭頭照它走）');
  const lab = LV['6-2-1'].lab;
  ok(Array.isArray(lab) && lab[0].kind === 'sort' && lab[1].kind === 'trace', '排序實驗室在前、當一次電腦在後');
  ok(/兩個/.test(LV['6-2-1'].labIntro), '★ 有自己的說明（不會出現第 10 關的「排序、搜尋」）');
  const box = W.QUIZ._refBox(LV['6-2-1'], 'lab');
  ok(/最小/.test(box), '★ 概念檢測引「動手試一次」還引得到');
}

section('★ 規則（純函式）');
{
  let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  let good = true;
  for (let k = 0; k < 200; k++) {
    const a = T._makeData(6, rnd);
    if (new Set(a).size !== 6 || a.indexOf(Math.min(...a)) === 0 || T._changesOf(a) < 2) good = false;
  }
  ok(good, '★★ 隨機資料 200 組：不重複、最小的不在第 1 項、途中至少換兩次（答案不外露、而且有東西可追）');
  ok(T._expect([8, 5, 10], 2, 1, 'decide').swap && !T._expect([8, 5, 10], 3, 2, 'decide').swap, '比較小才換');
  ok(T._badgeOf(0) === 3 && T._badgeOf(2) === 2 && T._badgeOf(5) === 1, '   徽章看拖錯幾次（只給老師看）');
}

const host = () => { const h = W.document.createElement('div'); W.document.body.appendChild(h); return h; };
const $ = (h, q) => h.querySelector(q);
const click = el => el.dispatchEvent(new W.Event('click', { bubbles: true }));
const pick = (h, t) => {
  const el = $(h, '[data-tok="' + t + '"]');
  el.dispatchEvent(new W.MouseEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }));
  W.document.dispatchEvent(new W.MouseEvent('pointerup', { bubbles: true, clientX: 5, clientY: 5 }));
};
const put = (h, t, k) => { pick(h, t); click($(h, '[data-cell="' + k + '"]')); };

section('★★ 走一遍（課本那一組 8、5、10、1、7、3）');
{
  const h = host();
  let got = null;
  const L = T.mount(h, { data: [8, 5, 10, 1, 7, 3], big: true, onPass: b => { got = b; } });
  ok(/tr-big/.test(h.className), '   認得 big');
  ok(!$(h, 'input,textarea,select'), '★★ 沒有輸入框');
  ok(L._state().dp === 1 && L._state().mp === 1 && /先假設第 1 項最小/.test($(h, '#tr-msg').textContent), '★ 一開始兩個都在 1（先假設第 1 項最小）');
  put(h, 'mp', 2);
  ok(L._state().mp === 1 && /資料位置/.test($(h, '#tr-msg').textContent), '★ 這一步要先拖資料位置');
  put(h, 'dp', 3);
  ok(L._state().wrong === 1 && /改變 1/.test($(h, '#tr-msg').textContent) && /跳過/.test($(h, '#tr-msg').textContent), '★★ 跳格 ⇒ 講「一次只能改變 1，跳過的沒比到」');
  put(h, 'dp', 1);
  ok(L._state().wrong === 2 && /忘了往下一格/.test($(h, '#tr-msg').textContent), '★★ 原地 ⇒ 講「忘了往下，永遠停不下來」');
  put(h, 'dp', 2);
  ok(L._state().dp === 2 && L._state().phase === 'decide' && /5/.test($(h, '.tr-ask').textContent), '★ 往下一格 ⇒ 問「第 2 項（5）＜ 第 1 項（8）嗎」');
  click($(h, '#tr-keep'));
  ok(L._state().wrong === 3 && /比/.test($(h, '#tr-msg').textContent) && /搬過來/.test($(h, '#tr-msg').textContent), '★★ 比較小卻按「不用換」⇒ 講要搬過來');
  put(h, 'mp', 1);
  ok(L._state().wrong === 4 && /正在看的這一項/.test($(h, '#tr-msg').textContent), '★★ 換到別格 ⇒ 講「只能換成資料位置那一項」');
  put(h, 'mp', 2);
  ok(L._state().mp === 2 && L._state().phase === 'move' && L._state().cmp === 1, '★ 5 < 8 ⇒ 換，比了 1 次');
  put(h, 'dp', 3);                                   // 10
  put(h, 'mp', 3);
  ok(L._state().mp === 2 && /沒有/.test($(h, '#tr-msg').textContent) && /不用換/.test($(h, '#tr-msg').textContent), '★★ 10 不比 5 小卻換 ⇒ 講不用換');
  click($(h, '#tr-keep'));
  put(h, 'dp', 4); put(h, 'mp', 4);                 // 1 < 5
  put(h, 'dp', 5); click($(h, '#tr-keep'));         // 7
  put(h, 'dp', 6); click($(h, '#tr-keep'));         // 3
  const s = L._state();
  ok(s.finished && s.mp === 4 && s.cmp === 5, '★★ 跑完：最小在第 4 項，比了 5 次（6 個數字比 n−1 次）');
  ok(/5 次/.test($(h, '.tr-sum').textContent) && /第幾項/.test($(h, '.tr-sum').textContent), '★ 總結：比了幾次、記的是第幾項');
  ok(got === null, '★ 還沒按「下一步」不 onPass');
  click($(h, '#tr-next'));
  ok(got === 1, '★ onPass（拖錯 5 次 ⇒ 徽章 1）');
}

section('★ 目標橫幅');
{
  const g = T.goal();
  ok(/當電腦/.test(g.why) && /1 格/.test(g.pass) && /親手拖/.test(g.pass), '目標與標準都具體');
}

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
