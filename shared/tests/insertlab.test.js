/* 拖牌插入（第 8 關 6-2-2 插入排序）
   跑法：node shared/tests/insertlab.test.js

   ★ 老師 2026-12-17：「6-2-2 的拖牌插入」—— 親手拖，不要選擇題。
     這裡要釘的：
       ① 找位置的規則和這一關的程式一樣（從左往右，遇到比自己大的停；都沒有 ⇒ 長度＋1）
       ② 放錯講為什麼（太右：已經比它大了；太左：還比它小）
       ③ 兩種停下來的原因都要遇過
       ④ 隨機牌：不重複、兩種原因都會出現、至少一次插在中間
       ⑤ 排完、按「下一步」才 onPass；第 7 關掛兩個實驗室 */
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
['shared/insertlab.js', 'shared/sortlab.js', 'shared/quiz.js', '11502/content/blocks.js'].forEach(f => W.eval(read(f)));
const I = W.INSERTLAB, LV = W.BLOCK_LEVELS;

section('★★ 和這一關的程式一致');
{
  const g = JSON.stringify(LV['6-2-2'].goal);
  ok(/"data.setvar","args":\["插入位置",1\]/.test(g) && /"control.repeatuntil","args":\[\{"id":"op.or"/.test(g) &&
     /"op.gt","args":\[\{"id":"list.item","args":\["已排序資料"/.test(g) && /"op.gt","args":\[\{"id":"data.var","args":\["插入位置"\]\},\{"id":"list.length"/.test(g),
     '★★ 這一關的答案真的是：插入位置從 1、重複直到〈第(插入位置)項 > 新牌〉或〈插入位置 > 長度〉');
  ok(I._slotOf([2, 5, 9], 7) === 2 && I._slotOf([2, 5, 9], 1) === 0 && I._slotOf([2, 5, 9], 12) === 3 && I._slotOf([], 4) === 0,
     '★ 找位置：第一張比它大的前面；都沒有 ⇒ 最後');
  const lab = LV['6-2-2'].lab;
  ok(Array.isArray(lab) && lab[0].kind === 'sort' && lab[1].kind === 'insert', '排序實驗室在前、拖牌插入在後');
  ok(!LV['6-2-2'].labIntro, '說明統一寫在 labshell.js');
  ok(/插/.test(W.QUIZ._refBox(LV['6-2-2'], 'lab')), '★ 概念檢測引「動手試一次」還引得到');
}

section('★ 規則（純函式）');
{
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  let good = true;
  for (let k = 0; k < 200; k++) {
    const d = I._makeDeck(5, rnd), r = I._roundsOf(d).slice(1);
    if (new Set(d).size !== 5 || !r.some(x => x.why === 'big') || !r.some(x => x.why === 'end') || !r.some(x => x.slot > 0 && x.slot < x.len)) good = false;
  }
  ok(good, '★★ 隨機牌 200 副：不重複、兩種停下來的原因都有、至少一次插在中間');
  ok(/已經比 7 大/.test(I._wrongMsg([2, 9, 12], 7, 2)) && /前面/.test(I._wrongMsg([2, 9, 12], 7, 2)), '★★ 放太右 ⇒ 講「已經比它大了，插在它前面」');
  ok(/比 7 小/.test(I._wrongMsg([2, 5, 9], 7, 1)) && /往右/.test(I._wrongMsg([2, 5, 9], 7, 1)), '★★ 放太左 ⇒ 講「還比它小，再往右」');
  ok(I._badgeOf(0) === 3 && I._badgeOf(2) === 2 && I._badgeOf(4) === 1, '   徽章看拖錯幾次（只給老師看）');
}

const host = () => { const h = W.document.createElement('div'); W.document.body.appendChild(h); return h; };
const $ = (h, q) => h.querySelector(q);
const click = el => el.dispatchEvent(new W.Event('click', { bubbles: true }));
const pickNew = h => {
  const el = $(h, '#in-new');
  el.dispatchEvent(new W.MouseEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }));
  W.document.dispatchEvent(new W.MouseEvent('pointerup', { bubbles: true, clientX: 5, clientY: 5 }));
};
const put = (h, g) => { pickNew(h); click($(h, '[data-gap="' + g + '"]')); };

section('★★ 走一遍（7、3、9、5、12）');
{
  const h = host();
  let got = null;
  const L = I.mount(h, { deck: [7, 3, 9, 5, 12], big: true, onPass: b => { got = b; } });
  ok(/in-big/.test(h.className), '   認得 big');
  ok(!$(h, 'input,textarea,select'), '★★ 沒有輸入框');
  ok(/touch-action:none/.test(read('shared/insertlab.js')), '★ 新牌可以用手指拖');
  click($(h, '[data-gap="0"]'));
  ok(/先點橘框/.test($(h, '#in-msg').textContent), '   沒拿牌就點縫 ⇒ 提醒');
  put(h, 0);                                   // 7
  put(h, 1);                                   // 3 放到 7 後面 ⇒ 錯
  ok(L._state().wrong === 1 && /已經比 3 大/.test($(h, '#in-msg').textContent), '★★ 3 放太右 ⇒ 「7 已經比 3 大了」');
  put(h, 0);
  ok(JSON.stringify(L._state().hand) === '[3,7]' && L._state().seen.big && /往後讓一格/.test($(h, '#in-msg').textContent), '★ 3 插在 7 前面；7 往後讓一格；原因①');
  ok(!!$(h, '.in-card.moved'), '   讓位的那張亮起來');
  ok(/停下來的原因/.test($(h, '.in-cond').textContent) && /比了 1 次/.test($(h, '.in-cond').textContent), '★ 每一張都講為什麼停下來、比了幾次');
  put(h, 1);                                   // 9 放到 3、7 中間 ⇒ 錯
  ok(/比 9 小/.test($(h, '#in-msg').textContent) && /往右/.test($(h, '#in-msg').textContent), '★★ 9 放太左 ⇒ 「7 比 9 小，再往右」');
  put(h, 2);
  ok(L._state().seen.end && /最後面/.test($(h, '#in-msg').textContent), '★★ 9 插在最後 ⇒ 原因②');
  put(h, 1);                                   // 5
  put(h, 4);                                   // 12
  const s = L._state();
  ok(s.done && JSON.stringify(s.hand) === '[3,5,7,9,12]', '★★ 排好了');
  ok(/兩種/.test($(h, '.in-sum').textContent), '★ 總結：停下來有兩種情況');
  ok(got === null, '★ 還沒按「下一步」不 onPass');
  /* 2026-12-29（老師：「保留數字，把方向講清楚」）：最後猜一題「換個方向比」才能下一步 */
  ok($(h, '#in-next').disabled && h.querySelectorAll('[data-dir]').length === 3, '★ 先猜「從第一張／最後一張比，哪一種少」才能下一步');
  click($(h, '[data-dir="front"]'));
  ok(!$(h, '#in-next').disabled && /15 次/.test($(h, '.in-dir').textContent) && /5 次/.test($(h, '.in-dir').textContent) && /完全相反/.test($(h, '.in-dir').textContent),
    '★★ 猜完攤開兩種方向的次數（排好的 15 對 5、相反的 5 對 15），猜錯也能往下');
  { const C = I._cmpsOf, s = a => a.reduce((p, q) => p + q, 0), up = Array.from({ length: 100 }, (_, i) => i), dn = up.slice().reverse();
    ok(s(C(up, 'front')) === 4950 && s(C(up, 'back')) === 99 && s(C(dn, 'front')) === 99 && s(C(dn, 'back')) === 4950, '★★ 100 筆：和期末檢核、第 10 關用的 99／4950 對得起來'); }
  click($(h, '#in-next'));
  ok(got === 2, '★ onPass（拖錯 2 次 ⇒ 徽章 2）');
}

section('★ 講到「插入排序比幾次」的地方，都要標明從哪邊比');
{
  const rd = f => require('fs').readFileSync(require('path').join(__dirname, '..', '..', f), 'utf8');
  const fin = rd('11502/content/final.js').split('\n').filter(l => /^\{"q"/.test(l)).map(l => JSON.parse(l.replace(/,\s*$/, '')).q).filter(q => /插入排序法/.test(q) && /要比幾次|省很多|會發生什麼事/.test(q));
  ok(fin.length === 5 && fin.every(q => /從最後一張往前比/.test(q)), '★★ 期末檢核五題（' + fin.length + '）');
  ok(/插入排序（從最後一張往前比）：最壞/.test(rd('11502/content/blocks.js')) && /從手上的最後一張往前比/.test(rd('11502/content/blocks.js')), '第 7、10 關的概念檢測');
  { const w2 = {}; new Function('window', 'document', rd('shared/sortlab.js'))(w2, {}); const F = w2.SORTLAB._frontCompares, s = a => I._cmpsOf(a, 'front').reduce((p, q) => p + q, 0);
    ok([[1, 2, 3, 4], [4, 3, 2, 1], [5, 9, 2, 7, 4, 6]].every(a => F(a, 'asc') === s(a)) && [[1, 2, 3, 4], [4, 3, 2, 1], [5, 9, 2, 7, 4, 6]].every(a => w2.SORTLAB._costOf(a, 'insertion', 'asc').compares === I._cmpsOf(a, 'back').reduce((p, q) => p + q, 0)), '★★ 兩支模組算的次數一致（從前、從後）'); }
  ok(/從手上的最後一張往前比/.test(rd('shared/sortlab.js')), '第 7 關「要比幾次」的題目有寫方向');
  ok(/從最後一張往前比/.test(rd('shared/bigcost.js')) && (rd('shared/sortlab.js').match(/從最後一張往前比/g) || []).length >= 4 && /從最後一張往前比/.test(rd('shared/labshell.js')), '排序實驗室、大比拼、第 10 關成本');
}

section('★ 兩種原因沒都遇到 ⇒ 再來一副');
{
  const h = host();
  const L = I.mount(h, { deck: [1, 2, 3] });     // 每一張都插在最後：只有原因②
  put(h, 0); put(h, 1); put(h, 2);
  ok(!L._state().done && L._state().deck.length === 5 && /再來一副/.test($(h, '#in-msg').textContent), '★★ 只遇到一種 ⇒ 換一副新牌再來');
}

section('★ 目標橫幅');
{
  const g = I.goal({ n: 5 });
  ok(/理牌/.test(g.why) && /5 張/.test(g.pass) && /兩種/.test(g.pass) && /拖進/.test(g.pass), '目標與標準都具體');
}

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
