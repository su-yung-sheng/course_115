/* 參數調音台（第 2 關 4-2-2 副程式的參數）
   跑法：node shared/tests/paramlab.test.js

   ★ 老師 2026-12-17：參考 5016B，用「一定要手動才能完成」的操作教概念，不要全是選擇題。
     這裡要釘的：
       ① 和這一關的程式一致（起點、右下方畫、參數＝走幾點）
       ② 先拖出預測、才能執行；執行後講猜大還是猜小、差多少
       ③ 滑桿最小、最大都要拉到；藍色要和灰色一樣大（灰色的數字不寫出來）
       ④ 三件都做到、按「下一步」才 onPass */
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
['shared/paramlab.js', '11502/content/blocks.js'].forEach(f => W.eval(read(f)));
const P = W.PARAMLAB, LV = W.BLOCK_LEVELS, LAB = LV['4-2-2'].lab;

section('★★ 和第 2 關的程式一致');
{
  const g = JSON.stringify(LV['4-2-2'].goal);
  ok(!!LAB && LAB.kind === 'param', '第 2 關掛了參數調音台');
  ok(g.indexOf('"motion.goto","args":[-120,80]') >= 0, '★ 起點 (−120, 80) 和拼圖一樣');
  ok(g.indexOf('"my.callp","args":["畫正方形",' + LAB.ref + ']') >= 0, '★ 參考用的「畫正方形 (' + LAB.ref + ')」是拼圖裡真的有的一個');
  ok(/"motion.turnright","args":\[90\]/.test(g), '   右轉 90 ⇒ 正方形畫在右下方（舞台照這樣畫）');
  ok(LAB.target !== LAB.ask && LAB.target !== LAB.ref && (LAB.target - LAB.min) % 10 === 0, '★ 灰色目標是另一個數字，而且滑桿拉得到');
}

section('★ 規則（純函式）');
{
  const c = P._cfgOf(LAB);
  ok(P._sideFromPoint(0, 40, c) === 120, '★ 拖到 (0, 40) ⇒ 邊長 120（從起點量）');
  ok(P._sideFromPoint(-200, -200, c) === c.min, '   拖到起點外面 ⇒ 最小值');
  ok(P._badgeOf(5) === 3 && P._badgeOf(25) === 2 && P._badgeOf(60) === 1, '   徽章看預測差多少（只給老師看）');
  ok(/小/.test(P._feelOf(80, 120)) && /40/.test(P._feelOf(80, 120)) && /大/.test(P._feelOf(160, 120)), '★ 講猜大還是猜小、差多少');
}

const host = () => { const h = W.document.createElement('div'); W.document.body.appendChild(h); return h; };
const $ = (h, q) => h.querySelector(q);
const click = el => el.dispatchEvent(new W.Event('click', { bubbles: true }));
const slide = (h, v, up) => { const s = $(h, '#pm-sl'); s.value = String(v); s.dispatchEvent(new W.Event(up === false ? 'input' : 'change', { bubbles: true })); };

section('★★ 走一遍');
{
  const h = host();
  let got = null;
  const L = P.mount(h, Object.assign({}, LAB, { big: true, onPass: b => { got = b; } }));
  ok(/pm-big/.test(h.className), '   認得 big');
  ok(!$(h, 'input,textarea,select'), '★★ 第一段沒有任何輸入框（只能拖）');
  ok(/畫正方形 <span class="pm-v">50<\/span>/.test(h.innerHTML), '程式區有「畫正方形 (50)」當參考');
  click($(h, '#pm-run'));
  ok(!L._state().ran && /拖到/.test($(h, '#pm-msg').textContent), '★★ 還沒預測就執行 ⇒ 不給執行');
  click($(h, '[data-nudge="10"]'));
  ok(L._state().pred === 90, '★ −／＋ 按鈕也能調（拖不順的退路）');
  L._pred(80);
  click($(h, '#pm-run'));
  ok(L._state().ran && L._state().err === 40, '★ 執行 ⇒ 記下差多少');
  ok(/120/.test($(h, '#pm-msg').textContent) && /小/.test($(h, '#pm-msg').textContent) && /倍/.test($(h, '#pm-msg').textContent),
     '★★ 講實際是 120、猜小了，參數 120 就是走 120 點');
  ok(!!$(h, '#pm-sl') && !/160/.test($(h, '.pm-tip').textContent + $(h, '.pm-need').textContent), '★★ 第二段：滑桿出來了；灰色的數字不寫出來');
  slide(h, 160, false);
  ok(!L._state().matched, '★★ 拖過去的途中經過 160 不算（要停在那裡、放開）');
  slide(h, 160);
  ok(L._state().matched && /一樣大/.test($(h, '#pm-msg').textContent), '★ 拉到一樣大 ⇒ 打勾');
  ok(!$(h, '#pm-next'), '★★ 最小、最大還沒拉到 ⇒ 還不能下一步');
  slide(h, 10); slide(h, 200);
  ok(L._state().touched.lo && L._state().touched.hi, '★ 最小、最大都拉到');
  ok(!!$(h, '#pm-next') && /四個/.test($(h, '.pm-sum').textContent), '★★ 三件都做到 ⇒ 總結（沒有參數要寫四個副程式）＋下一步');
  click($(h, '#pm-next'));
  ok(got === 1, '★ onPass（預測差 40 ⇒ 徽章 1）');
}

section('★ 目標橫幅');
{
  const g = P.goal(LAB);
  ok(/參數/.test(g.why) && /拖到/.test(g.pass) && /10/.test(g.pass) && /200/.test(g.pass), '目標與標準都具體');
}

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
