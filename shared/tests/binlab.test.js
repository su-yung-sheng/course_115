/* 拖邊界：二元搜尋（第 9 關 6-3-2）
   跑法：node shared/tests/binlab.test.js

   ★ 老師 2026-12-18：「加強 6-3-1～6-3-3」—— 親手拖左、右邊界，自己算中間、決定砍哪一半。
     這裡要釘的：
       ① 程式和這一關的答案一致（無條件捨去的中間、開始＝位置＋1、結束＝位置−1、開始 > 結束就停）
       ② 中間算錯 ⇒ 講公式（第二次才給答案）
       ③ 搬錯邊界、搬到位置本身（沒 ＋1／−1）、搬太遠 ⇒ 各講為什麼
       ④ 範圍空了才能停（找不到）；找到了就停
       ⑤ 兩輪：找得到、找不到；跑完、按「下一步」才 onPass */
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
['shared/binlab.js', 'shared/searchlab.js', 'shared/quiz.js', '11502/content/blocks.js'].forEach(f => W.eval(read(f)));
const B = W.BINLAB, LV = W.BLOCK_LEVELS;

section('★★ 和這一關的程式一致');
{
  const g = JSON.stringify(LV['6-3-2'].goal);
  ok(/"op.mathop","args":\["無條件捨去"/.test(g) && /"data.setvar","args":\["開始位置",\{"id":"op.add"/.test(g) &&
     /"data.setvar","args":\["結束位置",\{"id":"op.sub"/.test(g) && /"op.gt","args":\[\{"id":"data.var","args":\["開始位置"\]\},\{"id":"data.var","args":\["結束位置"\]\}\]/.test(g),
     '★★ 答案真的是：無條件捨去的中間、開始＝位置＋1、結束＝位置−1、開始 > 結束就停');
  ok(B._midOf(1, 13) === 7 && B._midOf(8, 13) === 10, '中間：(1＋13)÷2＝7、(8＋13)÷2＝10.5 ⇒ 10');
  const lab = LV['6-3-2'].lab;
  /* 2026-12-18 走查：拖邊界在前，搜尋實驗室只留驗收挑戰、在後 */
  ok(Array.isArray(lab) && lab[0].kind === 'bin' && lab[1].kind === 'search' && lab[1].testOnly === true,
     '拖邊界在前、搜尋實驗室（只剩驗收挑戰）在後');
  ok(!LV['6-3-2'].labIntro, '說明統一寫在 labshell.js');
  ok(/中間/.test(W.QUIZ._refBox(LV['6-3-2'], 'lab')) && /位置＋1/.test(W.QUIZ._refBox(LV['6-3-2'], 'lab')),
     '★ 概念檢測引「動手試一次」還引得到（中間、＋1／−1）');
}

section('★ 規則（純函式）');
{
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  let good = true;
  for (let k = 0; k < 200; k++) {
    const h = B._makeRound(13, true, rnd), m = B._makeRound(13, false, rnd);
    const sorted = a => a.every((v, i) => !i || a[i - 1] < v);
    if (!sorted(h.data) || !sorted(m.data) || h.data.indexOf(h.target) < 0 || m.data.indexOf(m.target) >= 0 ||
        B._stepsOf(h.data, h.target).c < 3 || B._stepsOf(m.data, m.target).c < 3) good = false;
  }
  ok(good, '★★ 隨機題 200 組：已排序、不重複；找得到／找不到都要比 3 次以上');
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
const BOOK = [3, 9, 15, 22, 28, 33, 41, 48, 56, 62, 67, 75, 88];

section('★★ 走一遍（13 個數字找 67，再找 50）');
{
  const h = host();
  let got = null;
  const L = B.mount(h, { rounds: [{ data: BOOK, target: 67 }, { data: BOOK, target: 50 }], big: true, onPass: b => { got = b; } });
  ok(/bn-big/.test(h.className) && !$(h, 'input,textarea,select'), '★★ 沒有輸入框；認得 big');
  ok(!!$(h, '[data-cell="0"]') && !!$(h, '[data-cell="14"]'), '★ 兩端各多一格（第 0 格、第 14 格）—— 才拖得到 ＋1／−1 之後的範圍外');
  put(h, 'lo', 2);
  ok(L._state().wrong === 1 && /先算中間/.test($(h, '#bn-msg').textContent), '   還沒算中間就搬邊界 ⇒ 先算中間');
  put(h, 'pos', 6);
  ok(L._state().wrong === 2 && /？/.test($(h, '#bn-msg').textContent) && !/⇒ 7/.test($(h, '#bn-msg').textContent), '★★ 中間點錯（第一次）⇒ 講公式、不直接給答案');
  put(h, 'pos', 7);
  ok(L._state().pos === 7 && L._state().phase === 'cmp' && L._state().cmps === 1, '★ 位置 ＝ 7（(1＋13)÷2）');
  put(h, 'hi', 6);
  ok(L._state().wrong === 3 && /右半邊/.test($(h, '#bn-msg').textContent) && /左界/.test($(h, '#bn-msg').textContent), '★★ 67 比 41 大卻搬結束 ⇒ 講「在右半邊，要搬左界」');
  put(h, 'lo', 7);
  ok(L._state().wrong === 4 && /已經比過了/.test($(h, '#bn-msg').textContent) && /不包含/.test($(h, '#bn-msg').textContent), '★★ 開始搬到 7（沒 ＋1）⇒ 講「不包含比過的那一格」');
  put(h, 'lo', 8);
  ok(L._state().lo === 8 && L._state().phase === 'mid' && /6 格/.test($(h, '#bn-msg').textContent), '★ 開始 ＝ 8，剩 6 格');
  ok(!!$(h, '[data-cell="5"].cut'), '★ 被砍掉的那一半變淡');
  put(h, 'pos', 11);
  ok(/10\.5/.test($(h, '#bn-msg').textContent) || L._state().wrong === 5, '   (8＋13)÷2＝10.5 —— 點 11 算錯');
  put(h, 'pos', 12);
  ok(/小數去掉|把小數去掉/.test($(h, '#bn-msg').textContent) && /⇒ 10/.test($(h, '#bn-msg').textContent), '★★ 第二次算錯 ⇒ 給出 10.5、無條件捨去 ⇒ 10');
  put(h, 'pos', 10);
  put(h, 'lo', 11);                                       // 67 > 62
  put(h, 'pos', 12);                                      // (11+13)/2 = 12 ⇒ 75
  put(h, 'hi', 11);                                       // 67 < 75
  put(h, 'pos', 11);                                      // 67
  put(h, 'lo', 12);
  ok(/找到了/.test($(h, '#bn-msg').textContent) && L._state().phase === 'cmp', '★ 第 11 項就是 67 還搬邊界 ⇒ 講找到了要停');
  click($(h, '#bn-stop'));
  ok(L._state().phase === 'hit' && L._state().cmps === 4 && /一個一個找要比 11 次/.test($(h, '#bn-msg').textContent), '★★ 找到 67：比了 4 次（循序要 11 次）');
  click($(h, '#bn-go'));
  ok(L._state().ri === 1 && L._state().lo === 1 && L._state().hi === 13, '第 2 輪：找 50，範圍回到 1～13');
  put(h, 'pos', 7); put(h, 'lo', 8);                      // 50 > 41
  put(h, 'pos', 10); put(h, 'hi', 9);                     // 50 < 62
  put(h, 'pos', 8); put(h, 'lo', 9);                      // 50 > 48
  click($(h, '#bn-stop'));
  ok(!L._state().results.includes('miss') && /範圍也還沒空/.test($(h, '#bn-msg').textContent), '★★ 範圍還有一格就按停 ⇒ 還不能停');
  put(h, 'pos', 9);                                       // 56
  put(h, 'hi', 8);                                        // 50 < 56 ⇒ 結束 = 8 < 開始 9
  ok(L._state().phase === 'empty' && /一格都不剩/.test($(h, '#bn-msg').textContent), '★★ 開始 9 > 結束 8 ⇒ 範圍空了');
  put(h, 'pos', 8);
  ok(/範圍空了/.test($(h, '#bn-msg').textContent), '★ 範圍空了還想算中間 ⇒ 講要停');
  click($(h, '#bn-stop'));
  ok(L._state().phase === 'miss' && /沒有符合的數字/.test($(h, '#bn-msg').textContent) && /只比了/.test($(h, '#bn-msg').textContent), '★★ 停：沒有符合的數字（不用全部比完）');
  click($(h, '#bn-go'));
  ok(L._state().finished && /不包含/.test($(h, '.bn-sum').textContent) && /小數去掉|把小數去掉/.test($(h, '.bn-sum').textContent), '★ 總結：不包含比過的、無條件捨去、範圍空了');
  click($(h, '#bn-next'));
  ok(got === 1, '★ onPass（做錯好幾次 ⇒ 徽章 1）');
}

section('★ 目標橫幅');
{
  const g = B.goal();
  ok(/邊界/.test(g.why) && /2 輪/.test(g.pass) && /親手拖/.test(g.pass), '目標與標準都具體');
}

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
