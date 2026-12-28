/* 用滑鼠把第 1 關從頭點到尾時抓到的問題（2026-12-24）
   跑法：node shared/tests/clickthrough1224.test.js

   ★ 老師問：「自我檢測是真的開啟畫面來點選，還是只看程式？」
     之前是呼叫函式、比對文字；改成真的登入、點、拖、打字之後，
     才看到下面這些 —— 它們都不會有錯誤訊息，程式也沒有「壞」。 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');

let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const is = (a, b, l) => ok(a === b, l + '（實得 ' + JSON.stringify(a) + '）');
const section = t => console.log('\n── ' + t + ' ──');

let JSDOM;
try { ({ JSDOM } = require('jsdom')); }
catch (e) { console.error('這份測試需要 jsdom：先執行  npm install jsdom'); process.exit(2); }

const dom = new JSDOM('<!DOCTYPE html><body></body>', { pretendToBeVisual: true });
const W = dom.window;
global.window = W; global.document = W.document;
W.eval(fs.readFileSync(path.join(ROOT, 'shared', 'blocks.js'), 'utf8'));
W.eval(fs.readFileSync(path.join(ROOT, '11502', 'content', 'blocks.js'), 'utf8'));
const B = W.BLOCKS, L = W.BLOCK_LEVELS;

/** 把 goal 轉成可以載入工作區的節點（C 型積木要有空的 children 陣列） */
function build(list) {
  return (list || []).map(x => {
    const d = B.DEFS[x.id] || {};
    return {
      id: x.id,
      args: (x.args || (d.args || [])).map(a => (a && typeof a === 'object') ? build([a])[0] : a),
      children: x.children ? build(x.children)
                           : ((d.shape === 'c' || d.shape === 'c2') ? [] : null),
      children2: x.children2 ? build(x.children2) : (d.shape === 'c2' ? [] : null)
    };
  });
}

function mount(id) {
  const host = W.document.createElement('div');
  W.document.body.appendChild(host);
  const lv = L[id];
  let passed = null;
  const sim = B.mount(host, {
    palette: lv.palette, goal: lv.goal, sprites: lv.sprites,
    alts: lv.alts, loose: lv.loose, stepMs: 0,
    onPass: p => { passed = p; }
  });
  const click = t => [...host.querySelectorAll('button')]
                       .filter(b => b.textContent.indexOf(t) >= 0)[0].click();
  /* ⚠️ 訊息列就是那個 font-weight:700 的 div（模組裡的 msg）。
     不要用「開頭是 ✅／❌」去撈 —— 「程式區還是空的」兩個符號都沒有，
     撈不到會變成空字串，而空字串的斷言長得像通過。 */
  const msgEl = () => [...host.querySelectorAll('div')]
                        .filter(d => /font-weight:\s*700/.test(d.getAttribute('style') || ''))[0];
  return { host, sim, lv,
           check: () => { click('檢查答案'); return msgEl(); },
           msg: () => (msgEl() || {}).textContent || '',
           passed: () => passed,
           done: () => host.remove() };
}

section('檢查答案：畫面分「函式區／主程式」，編號也要各數各的');
{
  const goal = L['4-2-1'].sprites ? L['4-2-1'].sprites[0].goal : L['4-2-1'].goal;
  const msg = fn => { const g = build(goal); fn(g); const v = mount('4-2-1'); v.sim.loadAll([g]); v.check();
    const t = v.msg(); v.done(); return t; };
  const at = (g, id) => g.findIndex(n => n.id === id);
  let t = msg(g => { g[at(g, 'motion.goto')].args[0] = '0'; });
  ok(/主程式的第 3 塊積木/.test(t) && !/第 4 塊/.test(t), '★★ 定位積木是主程式的第 3 塊，不可以說成第 4 塊（定義不算在裡面）');
  t = msg(g => { g[at(g, 'control.repeat')].args[0] = '5'; });
  ok(/主程式的第 4 塊積木/.test(t), '   重複積木是主程式的第 4 塊');
  t = msg(g => { const d = g[at(g, 'my.define')]; d.children[at(d.children, 'control.repeat')].args[0] = '5'; });
  ok(/函式區的「定義」裡面的第 2 塊積木/.test(t), '★ 副程式裡面的錯 ⇒ 說是「函式區的定義裡面」');
}

section('看得到');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const BJ = src('shared/blocks.js'), LV = src('11502/level.html'), QZ = src('shared/quiz.js'), DV = src('shared/derive.js');
ok(/\.bk\.bk-bad:not\(\.bk-c\)\{--c:#dc2626 !important/.test(BJ), '★ 錯的那一塊整塊變紅（紅外框會被 clip-path 切掉，畫面上看不到）');
ok(/body\.wide-puz \.bk-main > \.bk-right\{position:sticky/.test(LV) && /\.bk-main > :first-child,/.test(LV),
   '★ 程式拼圖：積木盒和舞台跟著畫面走（1366×768 拼主程式時拿得到積木、按執行看得到舞台）');
['11501', '11502'].forEach(t => {
  const H = src(t + '/hub.html'), m = H.match(/<button id="logout" class="([^"]*)"/);
  ok(m && !/absolute/.test(m[1]), '★★ ' + t + ' 登出按鈕不釘在右上角（會被「累積星星」卡蓋住，點下去變成打開成績卡）');
});

section('寫的和畫面上的一樣');
ok(/it\.pick \? '先點選上面的程式/.test(DV), '★ 圈選題的按鈕不可以寫「先寫下你的想法」—— 那一題沒有地方寫');
ok(!/看你的 Scratch 檔案/.test(QZ), '   作品星不再是看 Scratch 檔案（拼圖拼對就有）');
ok(!/把三個套餐都組出來/.test(LV), '   套餐工廠的過關條件寫出三個小任務');

section('概念星：畫面說拿到就要存');
ok(/if \(okPass && opts\.onScore\) opts\.onScore\(score\);[\s\S]{0,120}#qz-next/.test(QZ), '★★ 顯示分數的當下就回報（不等按「往下做」）');
ok(/onScore: \(score\) => \{ if \(window\.saveQuiz\)/.test(LV), '   關卡頁接到就存');
{
  const p = LV.match(/onPass: \(score\) => \{[\s\S]*?advance\(\);/);
  ok(p && !/saveQuiz/.test(p[0]), '   按「往下做」不再存第二次');
}

section('第二輪（第 2～10 關）');
{
  const SL = src('shared/searchlab.js'), BC = src('shared/bigcost.js'), FT = src('shared/finaltest.js'),
        SO = src('shared/sortlab.js'), ML = src('shared/minlab.js'), WU = src('11502/warmup.html'), HB = src('11502/hub.html');
  const num = (t, k) => Number((t.match(new RegExp('var ' + k + ' = ([0-9.]+)')) || [])[1]);
  ok(num(SL, 'RACE_MAX') * num(SL, 'CELL_MS') / 1000 <= 20,
     '★★★ 逐次賽跑最久不超過 20 秒（1,024 筆 × 240 毫秒要跑 4 分鐘，而且沒跑完不能過關）');
  ok(/var be = breakEvenBy\(n, pick, sizeKind\);\s*return '<div class="bc-done">'/.test(BC), '★★ 結帳的結論和最後一題用同一個算法（原本一個寫 305、一個寫 306）');
  ok(/排序費 ' \+\s*hlb\(comma\(sortCost\(n, pick, sizeKind\)\)\)/.test(BC), '   「選好了」報的排序費和卡片上一樣（比較＋搬動）');
  ok((FT.match(/render\(\); toTop\(\);/g) || []).length === 2, '★ 期末檢核：交卷、重考後回到最上面（原本停在底部，看不到分數）');
  ok(/dv-drnext/.test(DV), '★★ 推導做完先看結論，按了才往下（原本直接跳走）');
  ok(/看完下面的說明，再往下/.test(src('shared/labshell.js')) && /LABSHELL\.mount/.test(LV), '★ 動手試一次做完先看說明，按了才往下');
  ok(/document\.body\.appendChild\(stageWrap\)|body\.appendChild\(/.test(BJ), '★★ 放大舞台要搬到最外層（原本被黑幕蓋住，點不到）');
  ok(!/class="card"/.test(SO) && /newc/.test(SO), '★ 插入排序的新牌不用 .card（會被全站樣式蓋成白色）');
  ok(/warmup\.html\?unit=/.test(LV) && /location\.replace\('warmup/.test(LV), '★★ 從學習地圖直接進關卡，也要先做新手訓練');
  const c = LV.slice(LV.indexOf("console.error('讀進度失敗'") - 300, LV.indexOf("console.error('讀進度失敗'") + 100);
  ok(!/warmup/.test(c), '   讀進度失敗時不擋人');
  ok(/'level\.html\?unit=' \+ encodeURIComponent\(back\)/.test(WU) && /findIndex\(u => u\[0\] === back\)/.test(WU), '   做完回到原本那一關；網址亂填不理');
  ok(/st !== 'lock' && href/.test(HB), '★ 學習地圖：做完的可以點回去複習，鎖住的不行');
}

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
