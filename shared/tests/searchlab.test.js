/* 搜尋實驗室的測試（shared/searchlab.js ＋ 第 8 關的關卡資料）
   跑法：node shared/tests/searchlab.test.js

   ★ 這一關的判定不是「拼對積木」，是「有沒有照演算法走」。
     所以要驗的是規則本身：跳著點會不會被擋、找到會不會停、
     找不到會不會走完 —— 這三件事任何一件破了，
     學生照樣「通關」，而他學到的是錯的東西，畫面上看不出來。 */
'use strict';

/* 2026-12-16：積木盒的一項可以是 'id' 或 { id, args }（先填好的值）—— 比對時只看 id */
const palIds = p => (p || []).map(x => typeof x === 'string' ? x : x && x.id);
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');

let JSDOM;
try { ({ JSDOM } = require('jsdom')); }
catch (e) { console.error('這份測試需要 jsdom：先執行  npm install jsdom'); process.exit(2); }

let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const is = (got, want, l) => ok(JSON.stringify(got) === JSON.stringify(want),
  l + (JSON.stringify(got) === JSON.stringify(want) ? ''
       : `　←　期望 ${JSON.stringify(want)}，實得 ${JSON.stringify(got)}`));
const section = t => console.log('\n── ' + t + ' ──');

const dom = new JSDOM('<!DOCTYPE html><body><div id="h"></div></body>', { pretendToBeVisual: true });
const W = dom.window;
global.window = W; global.document = W.document;
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
/* ⚠️ 挑戰與證書在 shared/labtest.js。沒載的話 LABTEST 是 undefined，
   searchlab 會判定「沒有挑戰資料」直接放行 —— 整段挑戰測不到。 */
W.eval(read('shared/labtest.js'));
W.eval(read('shared/searchlab.js'));
W.eval(read('shared/blocks.js'));
W.eval(read('11502/content/blocks.js'));
const S = W.SEARCHLAB, L = W.BLOCK_LEVELS;

/* ── 規則 ──────────────────────────────────────────── */
section('★ 不准跳 —— 這是「循序」兩個字的全部意思');
const list = [8, 5, 10, 1, 7];
ok(S._checkSequential(list, 0, 0).ok, '第一步點第 1 項 → 可以');
ok(!S._checkSequential(list, 0, 2).ok, '★ 第一步就想點第 3 項（目標所在）→ 擋下來');
ok(/不可以跳|一個接一個/.test(S._checkSequential(list, 0, 2).msg),
   '   訊息要講「不能跳」，不是只說錯了');
ok(!/第\s*1\s*項|第一項/.test(S._checkSequential(list, 0, 4).msg),
   '★ 訊息不告訴他該點哪一格 —— 講了就變成照指示按，' +
   '而「下一個是誰」正是要他自己記住的事');
ok(!S._checkSequential(list, 2, 1).ok, '回頭點已經比過的 → 擋下來');
ok(/已經比過|不會回頭/.test(S._checkSequential(list, 2, 1).msg),
   '   回頭和亂跳要給不一樣的訊息（他犯的錯不同）');
ok(!S._checkSequential([], 0, 0).ok, '空清單不會爆');

section('★ 找到就停、找完就結束');
is(S._stepResult(list, 10, 0), { found: false, done: false, at: 0 }, '第 1 項 8 → 不是，繼續');
is(S._stepResult(list, 10, 1), { found: false, done: false, at: 1 }, '第 2 項 5 → 不是，繼續');
is(S._stepResult(list, 10, 2), { found: true,  done: true,  at: 2 }, '★ 第 3 項 10 → 找到，結束（課本 p.204）');
is(S._stepResult(list,  9, 4), { found: false, done: true,  at: 4 },
   '★ 找 9 比到最後一項 → 沒找到，但也結束了（課本 p.205 那一條）');
ok(S._stepResult(list, 9, 4).done && !S._stepResult(list, 9, 4).found,
   '★ done 和 found 是兩件事 —— 「找完了沒找到」也是一種結束');

section('比較次數');
is(S._countSequential(list, 8), 1, '目標在第 1 項 → 比 1 次（最好的情況）');
is(S._countSequential(list, 10), 3, '課本的例子：找 10 → 比 3 次');
is(S._countSequential(list, 7), 5, '目標在最後一項 → 比滿 5 次');
is(S._countSequential(list, 9), 5, '★ 找不到 → 也要比滿 5 次（要說「沒有」就得每格都看過）');

section('★ 出題');
is(S._makeCase({ course: 'hit' }), { items: [8, 5, 10, 1, 7], target: 10 },
   '★ course:hit 就是課本 p.204 那一題（學生看的和課本要同一組數字）');
is(S._makeCase({ course: 'miss' }), { items: [8, 5, 10, 1, 7], target: 9 },
   '★ course:miss 是課本 p.205 那一題 —— 同一列資料，只換目標');
{
  /* ⚠️ 隨機題不可以是排好的。
     循序搜尋的長處就是「不必先排序」，給他一列排好的資料，
     他會以為兩件事有關係 —— 而下一關（二元搜尋）才是真的要排序。 */
  let sortedHits = 0, missHits = 0, badTarget = 0;
  for (let k = 0; k < 200; k++) {
    const c = S._makeCase({ size: 8 });
    if (S._isSorted(c.items)) sortedHits++;
    if (c.items.indexOf(c.target) < 0) missHits++;
    if (c.items.length !== 8) badTarget++;
  }
  ok(sortedHits === 0, '★ 隨機題不會是排好的（200 題裡 ' + sortedHits + ' 題）');
  ok(missHits > 20 && missHits < 130,
     '★ 有一部分題目是找不到的（200 題裡 ' + missHits + ' 題）—— ' +
     '只玩找得到的，學生不會知道迴圈為什麼需要結束條件');
  ok(badTarget === 0, '   題目長度都對');
  const c1 = S._makeCase({ size: 6, miss: false });
  ok(c1.items.indexOf(c1.target) >= 0, 'miss:false → 目標一定在裡面');
  const c2 = S._makeCase({ size: 6, miss: true });
  ok(c2.items.indexOf(c2.target) < 0, 'miss:true → 目標一定不在裡面');
}

/* ── 畫面與流程 ────────────────────────────────────── */
section('★ 真的掛起來走一遍');
{
  const host = document.getElementById('h');
  let passed = 0;
  const sim = S.mount(host, { mode: 'sequential', course: 'hit',
                              onPass: () => { passed++; } });
  const cells = () => [...host.querySelectorAll('[data-i]')];
  is(cells().length, 5, '五格資料都畫出來了');
  ok(/10/.test(host.querySelector('.qs-target').textContent), '目標資料顯示出來了');

  /* 想抄捷徑：直接點第 3 格（答案就在那裡） */
  cells()[2].onclick();
  is(sim._state().tried, 0, '★ 跳著點：比較次數沒有增加（那一步根本沒算數）');
  ok(/不可以跳/.test(host.querySelector('.qs-msg').innerHTML), '   而且有講原因');

  cells()[0].onclick();
  is(sim._state().tried, 1, '點第 1 項 → 比較次數 1');
  cells()[1].onclick();
  cells()[2].onclick();
  is(sim._state().tried, 3, '★ 照順序走到第 3 項 → 比了 3 次（和課本一樣）');
  ok(sim._state().ended, '   找到了，這一輪結束');
  ok(sim._state().sawHit, '   記下「找得到」走過了');
  is(passed, 0, '★ 只走過找得到的還不算通過 —— 還差找不到那一條');
  ok(/還差一種情況/.test(host.querySelector('.qs-msg').innerHTML),
     '   而且要明講還差什麼，不是靜靜地不放行');

  /* 再走一次找不到的 */
  const host2 = document.createElement('div');
  document.body.appendChild(host2);
  let passed2 = 0;
  const sim2 = S.mount(host2, { mode: 'sequential', course: 'miss',
                                onPass: () => { passed2++; } });
  const c2 = () => [...host2.querySelectorAll('[data-i]')];
  for (let i = 0; i < 5; i++) c2()[i].onclick();
  is(sim2._state().tried, 5, '★ 找不到：五格全部比過');
  ok(sim2._state().ended && !sim2._state().sawHit, '   結束了，而且沒找到');
  ok(/查無此資料/.test(host2.querySelector('.qs-msg').innerHTML),
     '★ 要講出「查無此資料」—— 那是課本的用詞，也是迴圈結束條件的由來');
  is(passed2, 0, '   這一台只走過找不到，同樣不放行');
  host2.remove();
}

/* ═══ 二元搜尋（第 9 關）═══════════════════════════════
   ⚠️ 這一段全部照課本 6-3-2 的那一列數字驗
     （12、13、27、34、39、42、58、60、67、71、88、92、95）。
     課本每一回合都寫出開始位置／結束位置／二分位置，
     所以每一步都對得起來 —— 對不起來就是我們算錯，不是課本錯。 */
const BIG = [12, 13, 27, 34, 39, 42, 58, 60, 67, 71, 88, 92, 95];

section('★ 二分位置：（開始＋結束）÷2，取整數部分');
is(S._midOf(1, 13), 7, '（1＋13）÷2 ＝ 7');
is(S._midOf(8, 13), 10, '★（8＋13）÷2 ＝ 10.5 → 取 10（課本 p.208：取整數部分）');
is(S._midOf(8, 9), 8, '★（8＋9）÷2 ＝ 8.5 → 取 8，不是四捨五入的 9');
is(S._midOf(9, 9), 9, '範圍只剩一格 → 就是那一格');
is(S._midOf(6, 6), 6, '（6＋6）÷2 ＝ 6');

section('★ 只能點二分位置 —— 算不出來就過不去');
ok(S._checkMid(1, 13, 7).ok, '第 1 回合點第 7 項 → 可以');
ok(!S._checkMid(1, 13, 9).ok, '★ 直接點第 9 項（67 就在那裡）→ 擋下來');
ok(/正中間|÷ 2/.test(S._checkMid(1, 13, 9).msg), '   訊息要講規則（開始＋結束）÷2');
ok(!/第\s*7\s*項/.test(S._checkMid(1, 13, 9).msg),
   '★ 不告訴他答案是第幾項 —— 算中間位置正是這一關要他會的事');
ok(!S._checkMid(8, 13, 3).ok, '點到已經砍掉的那一半 → 擋下來');
ok(/已經被排除/.test(S._checkMid(8, 13, 3).msg), '   而且要講「那半邊被排除了」，不是只說錯');

section('★ 砍哪一半');
is(S._sideOf(58, 67), 'right', '中間值 58 < 目標 67 → 取後（右）半部');
is(S._sideOf(71, 67), 'left', '中間值 71 > 目標 67 → 取前（左）半部');
is(S._sideOf(67, 67), 'hit', '相等 → 找到了');
is(S._narrow(1, 13, 7, 'right'), { lo: 8, hi: 13 }, '★ 新範圍不含第 7 項（課本 p.207）');
is(S._narrow(8, 13, 10, 'left'), { lo: 8, hi: 9 }, '★ 新範圍不含第 10 項');
ok(!S._empty(9, 9), '範圍剩一格 → 還沒空');
ok(S._empty(6, 5), '★ 開始位置大於結束位置 → 範圍空了（查無此資料）');

section('★ 比較次數：課本說幾次就是幾次');
is(S._countBinary(BIG, 67), 4, '★ 找 67 → 4 回合（課本 p.208～209）');
is(S._countBinary(BIG, 40), 4, '★ 找 40 → 4 回合後範圍空掉，查無此數字（課本 p.210～211）');
is(S._countBinary(BIG, 58), 1, '目標剛好在正中間 → 1 次');
is(S._countSequential(BIG, 67), 9,
   '★ 同一列資料，循序搜尋找 67 要 9 次 —— 4 對 9，這個差距就是第 9 關的全部重點');

section('★ 二元搜尋的資料一定要排序');
is(S._makeCase({ mode: 'binary', course: 'hit' }), { items: BIG, target: 67 },
   '★ course:hit 就是課本那一列，找 67');
is(S._makeCase({ mode: 'binary', course: 'miss' }), { items: BIG, target: 40 },
   '★ course:miss 是同一列找 40');
{
  let bad = 0;
  for (let k = 0; k < 120; k++) {
    if (!S._isSorted(S._makeCase({ mode: 'binary', size: 11 }).items)) bad++;
  }
  ok(bad === 0,
     '★ 隨機出的二元搜尋題一定是排好的（120 題裡 ' + bad + ' 題沒排）—— ' +
     '那是它的前提，不是巧合');
}

section('★ 照課本走一遍 67（4 回合）');
{
  const host = document.createElement('div');
  document.body.appendChild(host);
  let done = 0;
  const sim = S.mount(host, { mode: 'binary', course: 'hit', onPass: () => { done++; } });
  const cell = n => host.querySelectorAll('[data-i]')[n - 1];   // n 用課本的 1 起算
  const side = s => host.querySelector('[data-side="' + s + '"]').onclick();

  /* 想抄捷徑：67 就在第 9 項，直接點 */
  cell(9).onclick();
  is(sim._state().tried, 0, '★ 直接點目標那一格：比較次數沒有增加');

  cell(7).onclick();
  is(sim._state().phase, 'side', '點對二分位置 → 換學生決定砍哪一半');
  side('left');
  is(sim._state().lo + '~' + sim._state().hi, '1~13',
     '★ 砍錯邊 → 範圍不動（58 < 67，目標在右邊）');
  ok(/砍錯邊|被你丟掉/.test(host.querySelector('.qs-msg').innerHTML),
     '   而且要講後果：砍錯就把目標丟掉了');
  side('right');
  is(sim._state().lo + '~' + sim._state().hi, '8~13', '第 1 回合後 → 8～13（課本一樣）');

  cell(10).onclick(); side('left');
  is(sim._state().lo + '~' + sim._state().hi, '8~9', '第 2 回合後 → 8～9');
  cell(8).onclick(); side('right');
  is(sim._state().lo + '~' + sim._state().hi, '9~9', '第 3 回合後 → 9～9');
  cell(9).onclick();
  ok(sim._state().ended && sim._state().sawHit, '第 4 回合找到了');
  is(sim._state().tried, 4, '★ 總共比 4 次 —— 和課本一模一樣');
  ok(/循序搜尋要比 9 次/.test(host.querySelector('.qs-msg').innerHTML),
     '★ 找到時要把「循序要幾次」一起講出來 —— 那個對照是這一關的重點');
  is(done, 0, '只走過找得到的，還不放行');
  host.remove();
}

section('★ 走一遍找不到的 40（範圍縮到空）');
{
  const host = document.createElement('div');
  document.body.appendChild(host);
  const sim = S.mount(host, { mode: 'binary', course: 'miss' });
  const cell = n => host.querySelectorAll('[data-i]')[n - 1];
  const side = s => host.querySelector('[data-side="' + s + '"]').onclick();

  cell(7).onclick(); side('left');    // 58 > 40 → 左
  is(sim._state().lo + '~' + sim._state().hi, '1~6', '第 1 回合後 → 1～6');
  cell(3).onclick(); side('right');   // 27 < 40 → 右
  is(sim._state().lo + '~' + sim._state().hi, '4~6', '第 2 回合後 → 4～6');
  cell(5).onclick(); side('right');   // 39 < 40 → 右
  is(sim._state().lo + '~' + sim._state().hi, '6~6', '第 3 回合後 → 6～6');
  cell(6).onclick(); side('left');    // 42 > 40 → 左 → 空
  ok(sim._state().ended && sim._state().sawMiss, '第 4 回合之後範圍空了，結束');
  is(sim._state().tried, 4, '★ 比了 4 次（課本 p.211）');
  const t = host.querySelector('.qs-msg').innerHTML;
  ok(/查無此資料/.test(t), '★ 要講「查無此資料」—— 課本的用詞');
  ok(/大於/.test(t), '★ 也要講清楚是「開始位置大於結束位置」—— 那就是迴圈的結束條件');
  host.remove();
}

/* ═══ ★ 驗收挑戰：三關三顆星 ═══════════════════════════
   ★ 自由玩的通過條件是「照規則走完」—— 那證明他**會操作**。
     真正的證據是：動手之前先說得出「這一題要比幾次」。
   ⚠️⚠️ 這三顆星**不是**系統的星數（那只有作品星與概念星兩組，
        各有唯一的寫入者）。它是挑戰徽章，畫在證書上，
        另外記在 modules.scratch.lab 給老師看。 */
section('★ 三關的題目');
{
  is(S.TESTS.sequential.worstAns(12), 12,
     '★ 循序 12 筆最壞比 12 次（目標在最後或根本沒有）');
  is(S.TESTS.binary.worstAns(15), 4,
     '★ 二元 15 筆最壞比 4 次（15→7→3→1→空）');
  ok(!S.TESTS.compare, '★ 大比拼沒有挑戰 —— 它本來就是一步一步按著數的');
  is(S._realCount('sequential', [8, 5, 10, 1, 7], 10), 3, '這一題實際比 3 次（課本）');
  is(S._realCount('binary', BIG, 67), 4, '這一題實際比 4 次（課本）');
  ok(S.TESTS.sequential.worstAsk.indexOf('最壞') >= 0, '第 3 關問的是「最壞」，不是「這一題」');
  ok(/砍一半|砍四次/.test(S.TESTS.binary.worstWhy),
     '   二元的解釋講「一直砍一半」（那才是最壞次數的由來）');
  ok(/searchlab/.test('searchlab') && /不必真的走/.test(read('shared/searchlab.js')),
     '★ 畫面上會講「這一關不必真的走」—— 不然學生會以為要走一遍');
}

section('★★ 一個學生從自由玩一路挑戰到金牌');
['sequential', 'binary'].forEach(mode => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  let badge = null;
  const sim = S.mount(host, { mode: mode, course: 'hit', onPass: b => { badge = b; } });
  /* 走完**這一題**就停。
     ⚠️ 2026-08-18 之後，挑戰每一關結束時系統會自己換一題
        （老師：「過了第一關後，換題會是相同數字」那一條的修法）——
        走完一題之後 ended 會被重設成 false。
        只看 ended 的話，這個迴圈會一路把下一關也走完，
        於是「第 1 關過了沒」讀到的其實是第 2 關的訊息。
     ⇒ 記住這一題是哪一題，題目一換就停。 */
  const walk = () => {
    const tag = () => { const s = sim._state(); return s.items.join(',') + '|' + s.target; };
    const mine = tag();
    for (let k = 0; k < 60; k++) {
      const st = sim._state();
      if (st.ended || tag() !== mine) return;
      if (mode === 'binary') {
        if (st.phase === 'side') {
          const w = Number(st.items[st.mid - 1]) < Number(st.target) ? 'right' : 'left';
          host.querySelector('[data-side="' + w + '"]').onclick();
          continue;
        }
        const m = Math.floor((st.lo + st.hi) / 2);
        host.querySelectorAll('[data-i]')[m - 1].onclick();
      } else {
        host.querySelectorAll('[data-i]')[st.next].onclick();
      }
    }
  };
  const nextQ = () => host.querySelector('#qs-new').onclick();

  walk(); nextQ(); walk();
  ok(!!host.querySelector('.lt-box'), '★ ' + mode + '：自由玩過了 → 挑戰出現');
  ok(/驗收挑戰 1／3/.test(host.textContent), '   從第 1 關開始');
  ok(badge === null, '★ ' + mode + '：挑戰還沒過 → 還不放行');

  nextQ();
  const st1 = sim._state();
  const real = S._realCount(mode, st1.items, st1.target);
  host.querySelector('#qs-g').value = real;
  host.querySelector('[data-g="1"]').onclick();
  walk();
  ok(/猜中了/.test(host.querySelector('#qs-tsay').textContent),
     '★ ' + mode + '：猜中實際次數 → 過第 1 關');
  ok(/驗收挑戰 2／3/.test(host.textContent), '   進到第 2 關');
  ok(/目前 1 ★/.test(host.textContent), '   拿到 1 顆星');

  nextQ(); walk();
  ok(/零失誤/.test(host.querySelector('#qs-tsay').textContent),
     '★ ' + mode + '：整題沒點錯 → 過第 2 關');
  ok(/驗收挑戰 3／3/.test(host.textContent), '   進到第 3 關');

  host.querySelector('#qs-g').value = 99;
  host.querySelector('[data-g="3"]').onclick();
  ok(/不是 99/.test(host.querySelector('#qs-tsay').textContent), '   答錯會說不是');
  ok(badge === null, '★ ' + mode + '：第 3 關沒過 → 還是不放行');
  const want = S.TESTS[mode].worstAns(S.TESTS[mode].worstSize);
  host.querySelector('#qs-g').value = want;
  host.querySelector('[data-g="3"]').onclick();
  is(badge, 3, '★★ ' + mode + '：三關全過 → 拿到 3 顆星才放行');
  ok(/★★★/.test(host.textContent), '   證書上是三顆實心星');
  ok(/金牌/.test(host.textContent), '   金牌');
  host.remove();
});

section('★ 猜錯不會擋死，可以一直重來');
{
  const host = document.createElement('div');
  document.body.appendChild(host);
  let badge = null;
  const sim = S.mount(host, { mode: 'sequential', course: 'hit', onPass: b => { badge = b; } });
  /* 同上：題目一換就停（挑戰每一關結束都會自動換題）。 */
  const walk = () => {
    const tag = () => { const s = sim._state(); return s.items.join(',') + '|' + s.target; };
    const mine = tag();
    for (let k = 0; k < 60; k++) {
      const st = sim._state(); if (st.ended || tag() !== mine) return;
      host.querySelectorAll('[data-i]')[st.next].onclick();
    } };
  const nextQ = () => host.querySelector('#qs-new').onclick();
  walk(); nextQ(); walk();
  for (let t = 0; t < 3; t++) {
    nextQ();
    host.querySelector('#qs-g').value = 999;
    host.querySelector('[data-g="1"]').onclick();
    walk();
  }
  ok(/實際是/.test(host.querySelector('#qs-tsay').textContent), '★ 猜錯會告訴他實際幾次');
  ok(/驗收挑戰 1／3/.test(host.textContent), '★ 還停在第 1 關，可以再試（不會鎖死）');
  ok(badge === null, '   而且沒有偷偷放行');
  host.remove();
}

section('★ 大比拼沒有挑戰，跑完就放行');
{
  const host = document.createElement('div');
  document.body.appendChild(host);
  let badge = 'x';
  /* ⚠️ stepMs:0 是測試用的：賽跑同步跑完，不開六秒鐘的計時器。 */
  S.mount(host, { mode: 'compare', stepMs: 0, onPass: b => { badge = b; } });
  const runSize = n => {
    host.querySelector('[data-size="' + n + '"]').onclick();
    let g = 0;
    while (host.querySelector('[data-cut]') && g++ < 60) host.querySelector('[data-cut]').onclick();
    /* ★ 2026-08-17 起還要看兩種搜尋比一場 ——
       砍一半只要按 11 下，那是**快的那一邊**；
       循序那 1024 次不看著它跑完，差距就只是表格上的一個數字。 */
    const r = host.querySelector('[data-race]');
    if (r) r.onclick();
  };
  /* 先砍完但不比賽跑 → 還不可以放行 */
  host.querySelector('[data-size="13"]').onclick();
  let g0 = 0;
  while (host.querySelector('[data-cut]') && g0++ < 60) host.querySelector('[data-cut]').onclick();
  ok(!!host.querySelector('[data-race]'), '★★ 砍完之後出現「讓兩種搜尋比一場」');
  S.SIZES.forEach(runSize);
  /* ★ 2026-08-17 又多一關：最後「資料大爆炸」要先猜一個數字。
     ⚠️ 猜**錯**照樣過 —— 要的是他先給一個數字，
        才會對「2300 萬人只要 25 次」這個答案有反應。 */
  is(badge, 'x', '★★ 四種都跑完但還沒猜 → 還不放行');
  const guess = v => {
    const box = host.querySelector('#qs-boom-in');
    if (box) { box.value = String(v); host.querySelector('[data-boom]').onclick(); }
  };
  guess(25);
  is(badge, 0, '★ 四種都跑完＋猜過一次才放行（徽章 0 —— 它沒有挑戰）');
  /* ⚠️ 2026-08-17 資料量加大之後，賽跑有兩種模式：
       小資料量逐次畫 → 講「放慢成 N 毫秒」
       大資料量快轉   → 講「照時間比例快轉」
     所以這裡不可以只找「放慢」那一個詞（第一版就是這樣紅的）。 */
  ok(/放慢|快轉/.test(host.textContent),
     '★★ 畫面上講明動畫動過手腳（不然學生會以為電腦搜尋要跑好幾秒）');
  ok(/比例是真的|都是真的/.test(host.textContent), '　　但強調比例是真的');
  ok(!host.querySelector('.lt-box'), '   畫面上也沒有挑戰區');
  host.remove();
}

section('★★ 徽章不是系統的星數');
{
  /* ⚠️ 系統只有兩組星，各有唯一的寫入者：
       🧩 作品星 unitStars（Colab 批改）、🧠 概念星（quiz 現算）。
     再開第三組會讓 hub 的分母錯掉，也會讓「這顆星是誰給的」說不清楚。 */
  const lvHtml = read('11502/level.html');
  ok(/saveLab/.test(lvHtml), '關卡頁把徽章存起來');
  /* 2026-12-21：saveLab 另外記 labDone（哪一個實驗室做完了），寫法改成先組 upd 再一次寫 */
  ok(/modules: \{ scratch: \{ lab:/.test(lvHtml) || (/upd\.lab = \{ \[unitId\]/.test(lvHtml) && /modules: \{ scratch: upd \}/.test(lvHtml)),
     '★ 存在 modules.scratch.lab —— 自己一個欄位');
  /* ⚠️ 要找的是**定義**那一處，不是 onPass 裡的呼叫 ——
     indexOf 抓到的是先出現的那個呼叫，取樣就整段偏掉。 */
  const i = lvHtml.indexOf('window.saveLab = async');
  ok(i > 0, '找得到 saveLab 的定義');
  const seg = lvHtml.slice(Math.max(0, i - 500), i + 900);
  ok(/不是星數/.test(seg), '★★ 而且註解寫明它不是星數');
  /* 去掉註解再比對 —— 註解裡正好會解釋「為什麼不碰 unitStars」。
     ⚠️ 這是今天第九次同一種錯：「不可以出現」的檢查一律先去註解。 */
  const code = seg.replace(/\/\*[\s\S]*?\*\//g, ' ');
  ok(!/unitStars/.test(code), '   程式碼本身完全沒有碰 unitStars');
  ok(/只往上不往下/.test(seg), '   重做拿比較少不會把紀錄蓋掉');
}

/* ── 關卡資料 ──────────────────────────────────────── */
section('★ 第 8 關（6-3-1）的關卡資料');
{
  const lv = L['6-3-1'];
  ok(!!lv, '關卡存在');
  /* 2026-12-18：第 8 關再掛一個「當一次電腦（循序搜尋）」（seqlab.js）。
     十關走查後（老師：「其餘部份調整」）：當一次電腦排第一，搜尋實驗室只留驗收挑戰（testOnly）、排第二。 */
  const lab8 = [].concat(lv.lab).find(l => l.kind === 'search');
  ok(lab8 && lab8.mode === 'sequential' && lab8.course === 'hit' && lab8.testOnly === true,
     '★ 宣告了循序搜尋的 lab（只留驗收挑戰 testOnly）—— level.html 靠它決定要不要有「動手試一次」那一步');
  ok(!!S.INFO[lab8.mode], '   lab.mode 在 SEARCHLAB.INFO 裡查得到');
  ok((lv.quiz || []).length >= 6, '概念檢測 ' + lv.quiz.length + ' 題（抽 5，要 6 題以上）');
  /* ⚠️⚠️ 2026-08-17 老師：「為什麼第十關概念檢測每一個提示都一樣？
     不是應該配合題目調整重點就好嗎？」
     原因不是 hint（那幾題本來就不同），是**引用框**：
     多數題目寫同一個 ref，refBox 就把同一段內容貼在每一題底下 ——
     那塊比 hint 長得多，看起來就一模一樣。
     ★ 所以規則從「每一題都要有 ref」改成：
       ① 至少要有幾題指得回來源（不是全部都不給）
       ② **不可以多數題目指同一個來源**
     ⚠️ 沒有 ref 是可以的 —— 有些題目的線索就在 hint 裡，
        硬指一個來源只會讓提示變得又長又重複。 */
  {
    const refs = lv.quiz.map(q => q.ref);
    const has = refs.filter(r => r !== undefined && r !== null);
    ok(has.length >= 2, '　　至少兩題指得回來源（' + has.length + '／' + refs.length + '）');
    const cnt = {};
    refs.forEach(r => { const k = String(r); cnt[k] = (cnt[k] || 0) + 1; });
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    ok(top[1] <= Math.ceil(refs.length * 0.7),
       '★★ 沒有多數題目指同一個來源（最多的是 ' + top[0] + '：' +
       top[1] + '／' + refs.length + '）—— 那會讓每一題的提示長得一樣');
  }

  ok(lv.quiz.every(q => (q.need || []).every(n => (n.any || []).length >= 3)),
     '★ 每個概念群至少 3 種同義說法 —— 寧可放過，不可錯殺');
  ok(lv.quiz.every(q => q.min && q.hint && q.why), '每一題都有 min／hint／why');

  /* 拼圖是縮小版，但仍然要判得對、改壞要判得錯。 */
  const B = W.BLOCKS;
  const build = l => (l || []).map(x => {
    const d = B.DEFS[x.id];
    return { uid: 'u' + Math.random(), id: x.id,
             args: (x.args != null ? x.args : (d.args || [])).map(
               v => (v && typeof v === 'object') ? build([v])[0] : v),
             children: x.children ? build(x.children)
                                  : ((d.shape === 'c' || d.shape === 'c2') ? [] : null),
             children2: x.children2 ? build(x.children2) : (d.shape === 'c2' ? [] : null) };
  });
  const got = build(lv.goal);
  ok(B._same(got, lv.goal, lv.loose || []), '★ 照答案拼 → 判對');

  /* ★ 這一條是這一關拼圖唯一真正的考點。
     少了「位置改變 1」，程式永遠停在第 1 項 —— 那就是無窮迴圈，
     而畫面上它看起來只是「少一塊」。
     ⚠️ 2026-08-17：原本用寫死的索引（goal[2]）抓那個迴圈。
        那天依老師的範例檔改寫這一關（報告結果搬到迴圈外面），
        塊數和順序都變了 —— 於是這裡直接爆掉。
        ★ 改成**用 id 找**：關卡資料的順序本來就會變，
          測試不該把它當成契約。 */
  const idxOf = (l, id) => l.findIndex(n => n.id === id);
  /* ⚠️ 2026-12-16 拆掉合成積木：迴圈是真正的「重複直到 ⟨⟨…⟩ 或 ⟨…⟩⟩」，報告用「如果…否則」 */
  const iLoop = idxOf(got, 'control.repeatuntil');
  ok(iLoop >= 0, '★ 找得到那個「重複直到」（兩個停止條件的那一塊）');

  const noStep = JSON.parse(JSON.stringify(got));
  noStep[iLoop].children = noStep[iLoop].children.filter(n => n.id !== 'data.changevar');
  ok(!B._same(noStep, lv.goal, lv.loose || []),
     '★ 漏掉「位置改變 1」→ 判錯（那是無窮迴圈）');

  /* 位置加 1 放到迴圈外面 —— 同樣是停在第 1 項 */
  const outside = JSON.parse(JSON.stringify(got));
  const moved = outside[iLoop].children.pop();
  outside.push(moved);
  ok(!B._same(outside, lv.goal, lv.loose || []),
     '★ 把「位置改變 1」搬到迴圈外面 → 判錯');

  /* 起點不是 1 */
  const from0 = JSON.parse(JSON.stringify(got));
  from0[idxOf(got, 'data.setvar')].args[1] = 0;
  ok(!B._same(from0, lv.goal, lv.loose || []), '   起點不是第 1 項 → 判錯');

  /* ★★ 兩個停止條件要用「或」：用「且」的話找到了也停不下來；只放一個的話找不到時停不下來 */
  const useAnd = JSON.parse(JSON.stringify(got));
  useAnd[iLoop].args[0].id = 'op.and';
  ok(!B._same(useAnd, lv.goal, lv.loose || []), '★★ 「或」換成「且」→ 判錯');
  const oneCond = JSON.parse(JSON.stringify(got));
  oneCond[iLoop].args[0] = oneCond[iLoop].args[0].args[1];
  ok(!B._same(oneCond, lv.goal, lv.loose || []), '★★ 只放「詢問的答案 = …」一個條件 → 判錯（找不到時停不下來）');

  /* ★★ 報告結果要在迴圈**外面**。寫在裡面的話，找不到時程式什麼都不會說。 */
  ok(idxOf(got, 'control.ifelse') > iLoop,
     '★★ 「如果 位置 > 長度…否則」在迴圈**外面** —— 找不到也要說話');
  const noNone = got.filter(n => n.id !== 'control.ifelse');
  ok(!B._same(noNone, lv.goal, lv.loose || []),
     '★★ 少了迴圈外那段報告 → 判錯（找不到的時候一片安靜）');
  const inside = JSON.parse(JSON.stringify(got));
  inside[iLoop].children.push(JSON.parse(JSON.stringify(got[idxOf(got, 'control.ifelse')].children2[0])));
  ok(!B._same(inside, lv.goal, lv.loose || []),
     '★ 把「說出找到了」塞回迴圈裡 → 判錯（那是舊版的寫法）');

  /* 誘餌要在調色盤上，而且不可以混進答案 */
  const used = new Set();
  (function w(l) { (l || []).forEach(n => { used.add(n.id);
    (n.args || []).forEach(a => { if (a && typeof a === 'object') w([a]); });
    w(n.children); w(n.children2); }); })(lv.goal);
  ['op.and', 'control.if', 'control.repeat', 'events.whenflag'].forEach(id => {
    ok(palIds(lv.palette).indexOf(id) >= 0, '★ 調色盤上有誘餌 ' + id);
    ok(!used.has(id), '   誘餌 ' + id + ' 沒有混進答案');
  });
  ok(palIds(lv.palette).filter(id => !B.DEFS[id]).length === 0, '調色盤沒有不存在的積木');
  ok([...used].filter(id => palIds(lv.palette).indexOf(id) < 0).length === 0,
     '答案要的積木調色盤都給了');
}

section('★ 第 9 關（6-3-2）的關卡資料');
{
  const lv = L['6-3-2'];
  ok(!!lv, '關卡存在');
  /* 2026-12-18：第 9 關再掛一個「拖邊界」（binlab.js）；走查後拖邊界排第一、搜尋實驗室只留驗收挑戰 */
  const lab9 = [].concat(lv.lab).find(l => l.kind === 'search');
  ok(lab9 && lab9.mode === 'binary' && lab9.course === 'hit' && lab9.testOnly === true,
     '★ 宣告了 binary 的 lab（只留驗收挑戰 testOnly）');
  ok(!!S.INFO[lab9.mode], '   lab.mode 在 SEARCHLAB.INFO 裡查得到');
  ok((lv.quiz || []).length >= 6, '概念檢測 ' + lv.quiz.length + ' 題');
  /* ⚠️⚠️ 2026-08-17 老師：「為什麼第十關概念檢測每一個提示都一樣？
     不是應該配合題目調整重點就好嗎？」
     原因不是 hint（那幾題本來就不同），是**引用框**：
     多數題目寫同一個 ref，refBox 就把同一段內容貼在每一題底下 ——
     那塊比 hint 長得多，看起來就一模一樣。
     ★ 所以規則從「每一題都要有 ref」改成：
       ① 至少要有幾題指得回來源（不是全部都不給）
       ② **不可以多數題目指同一個來源**
     ⚠️ 沒有 ref 是可以的 —— 有些題目的線索就在 hint 裡，
        硬指一個來源只會讓提示變得又長又重複。 */
  {
    const refs = lv.quiz.map(q => q.ref);
    const has = refs.filter(r => r !== undefined && r !== null);
    ok(has.length >= 2, '　　至少兩題指得回來源（' + has.length + '／' + refs.length + '）');
    const cnt = {};
    refs.forEach(r => { const k = String(r); cnt[k] = (cnt[k] || 0) + 1; });
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    ok(top[1] <= Math.ceil(refs.length * 0.7),
       '★★ 沒有多數題目指同一個來源（最多的是 ' + top[0] + '：' +
       top[1] + '／' + refs.length + '）—— 那會讓每一題的提示長得一樣');
  }

  ok(lv.quiz.every(q => (q.need || []).every(n => (n.any || []).length >= 3)),
     '★ 每個概念群至少 3 種同義說法');

  const B = W.BLOCKS;
  const build = l => (l || []).map(x => {
    const d = B.DEFS[x.id];
    return { uid: 'u' + Math.random(), id: x.id,
             args: (x.args != null ? x.args : (d.args || [])).map(
               v => (v && typeof v === 'object') ? build([v])[0] : v),
             children: x.children ? build(x.children)
                                  : ((d.shape === 'c' || d.shape === 'c2') ? [] : null),
             children2: x.children2 ? build(x.children2) : (d.shape === 'c2' ? [] : null) };
  });
  const got = build(lv.goal);
  ok(B._same(got, lv.goal, lv.loose || []), '★ 照答案拼 → 判對');

  /* ★★ 這一關拼圖唯一真正的考點：那個「否則」。
     只寫「那麼」的話，中間值比目標大時範圍完全不動 → 無窮迴圈。
     而畫面上它看起來只是「少一小塊」。
     ⚠️ 2026-08-17：原本用寫死的索引 goal[3] 抓那個迴圈 ——
        那天依老師的範例檔改寫這一關（多了詢問、報告搬到迴圈外），
        索引整個位移，測試直接爆掉。★ 改成用 id 找。 */
  const idxOf = (l, id) => l.findIndex(n => n.id === id);
  const iLoop = idxOf(got, 'control.repeatuntil');
  ok(iLoop >= 0, '★ 找得到那個「重複直到」（兩個停止條件的那一塊）');
  const iIf = got[iLoop].children.findIndex(n => n.id === 'control.ifelse');

  const noElse = JSON.parse(JSON.stringify(got));
  noElse[iLoop].children[iIf].children2 = [];
  ok(!B._same(noElse, lv.goal, lv.loose || []),
     '★★ 「否則」那格空著 → 判錯（另外那一半永遠砍不掉，範圍不動＝無窮迴圈）');

  /* 兩邊放反：該右移的時候左移 —— 目標被砍掉，永遠找不到 */
  const swap = JSON.parse(JSON.stringify(got));
  const ie = swap[iLoop].children[iIf];
  const t = ie.children; ie.children = ie.children2; ie.children2 = t;
  ok(!B._same(swap, lv.goal, lv.loose || []),
     '★ 開始位置與結束位置的調整放反 → 判錯（等於每次都砍掉有目標的那一半）');

  /* 算二分位置放到迴圈外面：範圍變了中間點卻不重算 */
  const outside = JSON.parse(JSON.stringify(got));
  const mid = outside[iLoop].children.shift();
  outside.splice(iLoop, 0, mid);
  ok(!B._same(outside, lv.goal, lv.loose || []),
     '★ 「算二分位置」搬到迴圈外面 → 判錯（範圍變了卻不重算，永遠指同一格）');

  /* 結束位置寫死成 13 —— 換一組資料就不能用 */
  const hard = JSON.parse(JSON.stringify(got));
  hard[got.findIndex(n => n.id === 'data.setvar' && n.args[0] === '結束位置')].args[1] = 13;
  ok(!B._same(hard, lv.goal, lv.loose || []),
     '   結束位置打死 13（不用清單長度）→ 判錯');

  /* ★★ 迴圈外要報告結果 */
  const iRep = got.map(n => n.id).lastIndexOf('control.ifelse');
  ok(iRep > iLoop, '★★ 找到／沒有在迴圈**外面**報告 —— 找不到也要說話');
  const noReport = got.filter((n, i) => i !== iRep);
  ok(!B._same(noReport, lv.goal, lv.loose || []),
     '★★ 少了迴圈外那段報告 → 判錯');
  const noPM1 = JSON.parse(JSON.stringify(got));
  noPM1[iLoop].children[iIf].children  = [{ uid: 'a', id: 'data.setvar', args: ['開始位置', { id: 'data.var', args: ['位置'] }], children: null, children2: null }];
  noPM1[iLoop].children[iIf].children2 = [{ uid: 'b', id: 'data.setvar', args: ['結束位置', { id: 'data.var', args: ['位置'] }], children: null, children2: null }];
  ok(!B._same(noPM1, lv.goal, lv.loose || []),
     '★★ 收斂不用 ±1 → 判錯（範例檔就是這樣漏掉最後一項的）');

  ['data.changevar', 'control.if', 'control.repeat', 'op.and'].forEach(id => {
    ok(palIds(lv.palette).indexOf(id) >= 0, '★ 調色盤上有誘餌 ' + id);
  });
  const used = new Set();
  (function w(l) { (l || []).forEach(n => { used.add(n.id);
    (n.args || []).forEach(a => { if (a && typeof a === 'object') w([a]); });
    w(n.children); w(n.children2); }); })(lv.goal);
  ok(!used.has('data.changevar'),
     '★ 「位置改變 1」沒有混進答案 —— 那是上一關循序搜尋的做法，最容易拿錯');
  ok(!used.has('control.if'), '   單向的「如果…那麼」沒有混進答案（這一關要雙向）');
  ok(palIds(lv.palette).filter(id => !B.DEFS[id]).length === 0, '調色盤沒有不存在的積木');
  ok([...used].filter(id => palIds(lv.palette).indexOf(id) < 0).length === 0, '答案要的積木都給了');

  /* 兩關的用詞要一致 —— 學生是連著上的。
     ⚠️⚠️ 2026-08-17 老師：「全部使用上傳程式中的變數名稱。」
        範例檔（11502_單元九）的變數是 **位置／開始位置／結束位置**，
        課本 p.208 把中間那一格叫「二分位置」。
        ⇒ 系統一律跟範例檔走 —— 學生在拼圖上看到的字，
          回 Scratch 要找得到同一個變數。
        ★ 課本的講法沒有消失：實驗室的規則裡留了一句
          「（課本上把這個位置叫「二分位置」）」，翻課本才不會斷掉。 */
  const j9 = JSON.stringify(lv);
  ok(/開始位置/.test(j9) && /結束位置/.test(j9) && /位置/.test(j9),
     '★ 用詞跟範例檔（開始位置／結束位置／位置）');
  ok(!/二分位置/.test(j9),
     '★★ 關卡資料裡不再出現「二分位置」—— 那是課本的講法，範例檔叫「位置」');
  ok(/二分位置/.test(fs.readFileSync(path.join(__dirname, '..', 'searchlab.js'), 'utf8')),
     '★ 但實驗室仍留著一句對照，學生翻課本 p.208 才接得上');
}

/* ═══ 大比拼（第 10 關）═══════════════════════════════ */
section('★ 最壞情況要比幾次 —— 對得上課本的習題');
is(S._afterCut(13), 6, '13 筆比完中間那筆 → 剩 6 筆（新範圍不含它）');
is(S._afterCut(1), 0, '剩 1 筆比完 → 範圍空了');
is(S._worstSequential(50), 50, '循序最壞 = 全部比一遍');
is(S._worstBinary(50), 6, '★ 50 筆 → 6 次（課本 p.220 習題的答案）');
is(S._worstBinary(1024), 11, '★ 1024 筆 → 11 次（課本 p.220 習題的答案）');
is(S._worstBinary(13), 4, '13 筆 → 4 次（和課本找 67 的回合數一樣）');
is(S._worstBinary(1), 1, '只有 1 筆 → 1 次');
{
  /* 資料翻倍，二元搜尋只多比一次 —— 這一關要學生看見的就是這件事。 */
  const bad = [8, 16, 32, 64, 128, 256, 512].filter(
    n => S._worstBinary(n * 2) !== S._worstBinary(n) + 1);
  ok(bad.length === 0, '★ 資料翻一倍，二元搜尋只多比一次（' + bad.join('、') + '）');
}

section('★ 大比拼：四種資料量都要跑過');
{
  const host = document.createElement('div');
  document.body.appendChild(host);
  let done = 0;
  const sim = S.mount(host, { mode: 'compare', stepMs: 0, onPass: () => { done++; } });
  const size = n => host.querySelector('[data-size="' + n + '"]').onclick();
  const cutBtn = () => host.querySelector('[data-cut]');
  const raceBtn = () => host.querySelector('[data-race]');

  ok(!!size, '四個資料量的按鈕都畫出來了');
  /* ⚠️⚠️ 2026-08-17 老師：「數字太小不符合關卡名稱『資料大爆炸』」。
     從 [13,50,100,1024] 換成 [13,1024,100萬,1億]——
     最大那一檔要按 27 下才砍得完，而「按 20 下砍完一百萬筆」
     是學生自己按出來的，比看動畫強得多。
     ★ 13 留著：那是課本 p.204 的例子，概念檢測也在問它。 */
  is(S.SIZES, [13, 1024, 1000000, 100000000],
     '★★ 資料量夠大了（13 是課本的例子，後面三檔跳大）');
  ok(S._worstBinary(1000000) === 20, '　　一百萬筆按 20 下就砍完');
  ok(S._worstBinary(100000000) === 27, '　　一億筆也才 27 下');

  S.SIZES.forEach(n => {
    size(n);
    let guard = 0;
    while (cutBtn() && guard++ < 60) cutBtn().onclick();
    is(sim._state().table[n], S._worstBinary(n),
       n + ' 筆：學生按了 ' + sim._state().table[n] + ' 下，和算出來的一樣');
    /* ★ 砍完還不算走過這一種資料量 —— 要看兩種搜尋比一場。
       ⚠️ 那 11 下是「快的那一邊」；循序的 1024 次不看它跑完，
          差距就只是表格上的一個數字（老師 2026-08-17 試跑時的原話：
          「一直按下一步就過了，沒有體驗到數字的差距與時間成本」）。 */
    is(done, 0, '   ' + n + ' 筆砍完了，但還沒比賽跑 → 不放行');
    raceBtn().onclick();
    if (n !== 1024) is(done, 0, '   還沒跑完全部 → 不放行');
  });
  is(done, 0, '★★ 四種都跑完但還沒猜「資料大爆炸」→ 還不放行');
  const box = host.querySelector('#qs-boom-in');
  box.value = '25';
  host.querySelector('[data-boom]').onclick();
  is(done, 1, '★ 四種都砍完＋都比過一場＋猜過 → 放行');
  is(host.querySelectorAll('.qs-tbl tr').length - 1, 4, '對照表累積了四列');
  const tbl = host.querySelector('.qs-tbl').textContent;
  ok(/100,000,000/.test(tbl) && /27/.test(tbl),
     '★★ 表格上看得到 1 億對 27 —— 那個對比不必解釋');
  ok(/1,000,000/.test(tbl), '★ 大數字有千分位（不然是一串看不懂的 0）');
  host.remove();
}
{
  /* ⚠️ 只跑最小的那一個不可以就放行。
     13 筆是 13 對 4 —— 差距不夠大，學生會覺得「好像也沒差多少」，
     而那正好是這一關要打掉的錯覺。 */
  const host = document.createElement('div');
  document.body.appendChild(host);
  let done = 0;
  S.mount(host, { mode: 'compare', stepMs: 0, onPass: () => { done++; } });
  host.querySelector('[data-size="13"]').onclick();
  let guard = 0;
  while (host.querySelector('[data-cut]') && guard++ < 60) host.querySelector('[data-cut]').onclick();
  host.querySelector('[data-race]').onclick();
  is(done, 0, '★ 只跑 13 筆 → 不放行（差距不夠大，看不出重點）');
  ok(/還有/.test(host.querySelector('.qs-msg').innerHTML), '   而且要講還差哪幾個');
  /* ★ 砍完卻沒比賽跑的時候，訊息要指名是哪一種資料量在等 */
  const h2 = document.createElement('div');
  document.body.appendChild(h2);
  S.mount(h2, { mode: 'compare', stepMs: 0, onPass: () => {} });
  /* ⚠️ 不要寫死資料量 —— 2026-08-17 把 100 換成一百萬之後，
     這一行直接抓不到按鈕（是 crash 不是紅字）。★ 用 SIZES 拿。 */
  h2.querySelector('[data-size="' + S.SIZES[1] + '"]').onclick();
  let g2 = 0;
  while (h2.querySelector('[data-cut]') && g2++ < 60) h2.querySelector('[data-cut]').onclick();
  ok(/比一場/.test(h2.textContent),
     '★★ 砍完之後畫面上請他「讓兩種搜尋比一場」');
  h2.remove();
  host.remove();
}

section('★★ 賽跑：時間感是這一步唯一要給的東西');
{
  /* ★ 老師 2026-08-17 試跑的原話：
       「目前只要一直按下一步就過了，沒有體驗到數字的差距與時間成本」
     診斷：1024 筆按 11 下就結束 —— 學生體驗到的只有**快的那一邊**。
     ⇒ 讓循序搜尋當場跑給他看，他要等。那個等待就是教學內容。 */
  const host = document.createElement('div');
  document.body.appendChild(host);
  const sim = S.mount(host, { mode: 'compare', stepMs: 0, onPass: () => {} });
  host.querySelector('[data-size="1024"]').onclick();
  let g = 0;
  while (host.querySelector('[data-cut]') && g++ < 60) host.querySelector('[data-cut]').onclick();
  host.querySelector('[data-race]').onclick();

  const t = host.textContent;
  ok(/1024 \/ 1024 次/.test(t.replace(/\s+/g, ' ')) || /1024/.test(t),
     '★ 循序那一條真的跑到 1024');
  ok(/11 \/ 11 次/.test(t.replace(/\s+/g, ' ')) || /11/.test(t), '   二元那一條跑到 11');
  ok(/差 <b>93<\/b> 倍|93/.test(host.innerHTML), '★★ 講出差幾倍（1024 對 11 是 93 倍）');
  ok(/你等了多久/.test(t), '★★ 而且問他「你等了多久」—— 那才是這一步要留下的印象');
  is(host.querySelectorAll('.qs-lane').length, 2, '兩條跑道都畫出來了');
  is(host.querySelectorAll('.qs-lane .fill').length, 2, '   各有一條進度條');

  /* ⚠️ 每一次比較放慢成 6ms：1024 次要等 6 秒。
     那個數字是刻意的 —— 調快就沒有等待，也就沒有這一步。 */
  const src = read('shared/searchlab.js');
  const m = src.match(/var STEP_MS = \(opts\.stepMs != null\) \? Number\(opts\.stepMs\) : (\d+)/);
  ok(!!m, '找得到每一步的毫秒數');
  const ms = m ? Number(m[1]) : 0;
  ok(ms >= 4, '★★ 放慢到 ' + ms + 'ms／次 —— 1024 筆要等 ' +
     (1024 * ms / 1000).toFixed(1) + ' 秒（調太快就沒有「等待」這件事了）');
  ok(1024 * ms / 1000 >= 3, '   最大那一次至少要等三秒以上');

  /* ⚠️ 離開這一步要把計時器停掉，不然它會繼續跑並且畫到已經清空的畫面上 */
  const code = src.replace(/\/\*[\s\S]*?\*\//g, ' ');
  const iD = code.indexOf('destroy: function');
  ok(iD > 0 && /clearInterval/.test(code.slice(iD, iD + 220)),
     '★★ destroy 會停掉賽跑的計時器');
  /* 換資料量也要收乾淨 */
  const iS = code.indexOf('function startSize');
  ok(iS > 0 && /clearInterval/.test(code.slice(iS, iS + 260)),
     '★ 換資料量也會把上一輪的賽跑停掉');
  host.remove();
}

section('★★ 砍一半的當下要有感（不是只有一行小字）');
{
  /* ★ 老師 2026-08-17：「除了按幾下這個動作外…操作端也是點下去，
     感受不夠強烈」——按鈕的手感是恆定的，變化全在一行小字裡。
     ⇒ 三件事：範圍條崩塌、大字報排除幾筆、循序搜尋的同步進度。 */
  const host = document.createElement('div');
  document.body.appendChild(host);
  S.mount(host, { mode: 'compare', stepMs: 0, onPass: () => {} });
  host.querySelector('[data-size="1000000"]').onclick();

  ok(!!host.querySelector('.qs-cut'), '砍一半那一段畫得出來');
  ok(/按下去/.test(host.textContent), '★ 還沒按之前先請他按下去看看');
  const bars0 = host.querySelectorAll('.qs-two .fill');
  ok(bars0.length === 2, '★★ 兩條進度：你的、和一個一個找的');
  ok(/100%/.test(bars0[0].getAttribute('style')) &&
     /100%/.test(bars0[1].getAttribute('style')),
     '　　一開始兩條都是滿的（都還沒找）');

  /* 砍第一下 */
  host.querySelector('[data-cut]').onclick();
  const t1 = host.textContent;
  ok(/這一下排除了/.test(t1), '★★ 大字報「這一下排除了幾筆」');
  ok(/500,000/.test(t1), '★★ 一百萬筆的第一下就排除 50 萬筆（而且有千分位）');
  const bars1 = host.querySelectorAll('.qs-two .fill');
  const wBin = parseFloat(bars1[0].style.width), wSeq = parseFloat(bars1[1].style.width);
  ok(Math.round(wBin) === 50, '★★ 你那一條當場掉到一半（' + Math.round(wBin) + '%）');
  ok(wSeq > 99.9, '★★ 而一個一個找的那一條幾乎沒動（' + wSeq.toFixed(4) + '%）');
  ok(bars1[0].className.indexOf('hit') >= 0, '★ 被砍的那一條會抖一下（震動特效）');

  /* ★★ 這一段的關鍵訊息：同樣按 N 下，兩邊差多少 */
  /* ⚠️ 量詞跟著場景走（本書／首歌／位同學），不要寫死「筆」——
     2026-08-17 加了場景之後，寫死「筆」的斷言就紅了。 */
  ok(/才看到第 1 本書/.test(t1),
     '★★ 當下就把對照講出來：「一個一個找的話，1 次才看到第 1 本書」');
  ok(/📚|圖書館/.test(t1), '★★ 而且看得出現在的場景是圖書館藏書');

  /* 砍完 */
  let g = 0;
  while (host.querySelector('[data-cut]') && g++ < 60) host.querySelector('[data-cut]').onclick();
  const t2 = host.textContent;
  ok(/你按 20 下就砍完了 1,000,000 本書/.test(t2.replace(/\s+/g, ' ')),
     '★★ 砍完講「你按 20 下就砍完了 1,000,000 本書」');
  ok(/999,980/.test(t2),
     '★★ 而且講出對照：一個一個找 20 下之後還剩 999,980 筆沒看');

  /* ⚠️ 不做音效（一班三十台同時響會很吵），震動只用 CSS */
  const src = read('shared/searchlab.js');
  ok(!/new Audio|AudioContext|\.play\(\)/.test(src),
     '★★ 沒有音效（電腦教室一班三十台同時響會很吵）');
  ok(/prefers-reduced-motion/.test(src),
     '★★ 開了「減少動態效果」就不抖 —— 會暈車的人要能關掉');
  host.remove();
}

section('★★ 場景要看得出來（老師：不然與所有字相同）');
{
  /* ★ 老師 2026-08-17：「排隊似乎不是實際應用例子，請改成適用大數量的
     生活實例，並以明顯的標示 —— 不然與所有字相同，看不出目前操作的是
     什麼場景應用中。」
     ⚠️ 舊說法是「1000 個人按身高排好」——一億個人排隊給你找不是真實應用。
     ★ 四種資料量各配一個**真的會這樣做**的場景（資料先排好所以查得快，
       那正是資料庫索引在做的事）。 */
  const host = document.createElement('div');
  document.body.appendChild(host);
  S.mount(host, { mode: 'compare', stepMs: 0, onPass: () => {} });

  ok(!host.querySelector('.qs-scene'), '還沒選資料量之前不畫場景橫幅');
  /* ⚠️ 2026-08-17 老師：「全校座號表？沒有這種實例」——
     學校查座號是「幾年幾班幾號」直接定位，根本不必搜尋。
     ★ 換成紙本字典：翻到中間、決定往前還往後 —— 那是真的有人在做的二元搜尋。 */
  const scenes = [[13, '課本'], [1024, '字典'], [1000000, '圖書館'], [100000000, '音樂']];
  scenes.forEach(([n, key]) => {
    host.querySelector('[data-size="' + n + '"]').onclick();
    const bar = host.querySelector('.qs-scene');
    ok(!!bar, n.toLocaleString() + '：有場景橫幅');
    ok(bar && bar.textContent.indexOf(key) >= 0,
       '　　　場景是「' + key + '」（實得「' + (bar ? bar.querySelector('b').textContent : '') + '」）');
  });

  /* ★★ 「明顯」不是形容詞 —— 要真的和內文長得不一樣 */
  const css = read('shared/searchlab.js');
  ok(/\.qs-scene\{[^}]*background:#0e7490[^}]*color:#fff/.test(css),
     '★★ 橫幅有底色（和內文長得不一樣，一眼看得出來）');
  ok(/\.qs-scene b\{[^}]*font-size:16px/.test(css), '★ 場景名稱字級比內文大');

  /* ⚠️ 舊的「排隊／身高」說法不可以留著 */
  const w2 = {};
  new Function('window', css)(w2);
  const life = w2.SEARCHLAB.INFO.compare.life;
  ok(!/排好隊|身高/.test(life),
     '★★ 大比拼的生活例子不再是「一群人按身高排好」（那不是真實應用）');
  ok(/歌|音樂/.test(life), '★ 換成音樂 App 的歌單（本來就照歌名排好）');
  host.remove();
}

section('★★ 還差什麼要看得見（老師卡在這裡）');
{
  /* ⚠️⚠️ 老師 2026-08-17：「四個範例都看完了，怎麼不能進入下一階段？」
     通過條件被加嚴了（每種資料量要砍完＋比賽跑，最後還要猜一次），
     而畫面上只有一行小字在講還差什麼 —— 那等於沒講。
     ★ 這是第二次犯同一個錯（第一次是第 9 關）。
       ⇒ 條件有幾項，畫面上就要有幾個勾。 */
  const host = document.createElement('div');
  document.body.appendChild(host);
  S.mount(host, { mode: 'compare', stepMs: 0, onPass: () => {} });

  const todo = () => host.querySelector('.qs-todo');
  ok(!!todo(), '★★ 一進來就看得到「這一步要完成」的清單');
  is(todo().querySelectorAll('li').length, S.SIZES.length + 1,
     '★★ 四種資料量 ＋ 資料大爆炸，一項一個勾');
  ok(/0 \/ 5/.test(todo().textContent), '　　一開始 0／5');

  /* 砍完但沒比賽跑 → 那一項要顯示「還沒比賽跑」，不是打勾 */
  host.querySelector('[data-size="13"]').onclick();
  let g = 0;
  while (host.querySelector('[data-cut]') && g++ < 60) host.querySelector('[data-cut]').onclick();
  ok(/還沒比賽跑/.test(todo().textContent),
     '★★ 砍完了但沒比賽跑 → 清單上寫「還沒比賽跑」（這正是老師卡住的那一步）');
  ok(/0 \/ 5/.test(todo().textContent), '　　而且還沒算完成');
  host.querySelector('[data-race]').onclick();
  ok(/1 \/ 5/.test(todo().textContent), '★ 比完賽跑才算 1／5');

  /* 四種都跑完 → 清單上「資料大爆炸」變成「就差這個了」 */
  S.SIZES.slice(1).forEach(n => {
    host.querySelector('[data-size="' + n + '"]').onclick();
    let k = 0;
    while (host.querySelector('[data-cut]') && k++ < 60) host.querySelector('[data-cut]').onclick();
    host.querySelector('[data-race]').onclick();
  });
  ok(/4 \/ 5/.test(todo().textContent), '★ 四種都跑完＝4／5');
  ok(/就差這個了/.test(todo().textContent),
     '★★ 而且明講「就差這個了」—— 老師就是在這一步卡住的');
  host.remove();
}

section('★★ 量級要看得出來（比例條會把它藏起來）');
{
  /* ⚠️ 老師 2026-08-17：「長條圖與『圖書館藏書』之間感受不到數量的變化」。
     診斷：進度條是**比例**，1,024 和 100 萬都從滿格開始，長得一模一樣 ——
     量級差異在那條圖上完全消失了。 */
  const host = document.createElement('div');
  document.body.appendChild(host);
  S.mount(host, { mode: 'compare', stepMs: 0, onPass: () => {} });
  host.querySelector('[data-size="1000000"]').onclick();

  const bar = host.querySelector('.qs-scene');
  ok(/1,000,000 本書/.test(bar.textContent), '★ 橫幅直接寫總量（100 萬本書）');
  ok(/976 倍|977 倍/.test(bar.textContent),
     '★★ 而且講「是上一個場景的幾倍」（1,024 頁的字典 → 100 萬本書）');

  const sc = host.querySelector('.qs-scale');
  ok(!!sc, '★★ 範圍條下面有一把量級的參考尺');
  ok(/字典/.test(sc.textContent), '　　標的是上一個場景');
  ok(/不到 1%/.test(sc.textContent),
     '★★ 那本字典在這條線上不到 1% —— 那條細到看不見的線就是量級差異本身');
  const seg = sc.querySelector('.seg');
  ok(parseFloat(seg.style.width) < 1, '　　寬度真的算出來是 ' + seg.style.width);

  /* 最小的那一種沒有「上一個」，不可以畫出一把空的尺 */
  host.querySelector('[data-size="13"]').onclick();
  ok(!host.querySelector('.qs-scale'), '★ 第一種資料量沒有參考尺（沒有上一個場景）');
  host.remove();
}

section('★★ 看得到「一整排資料」發生什麼事');
{
  /* ★ 老師 2026-08-17：「在一整排資料中找到資料？」
     ⚠️ 進度條只講「比了幾次」，看不到資料本身怎麼被刷掉。
     ⇒ 資料量小的時候把整排畫出來：
         循序 —— 一格一格往右，走過的變灰
         二元 —— 跳到中間，被砍掉的那一半整片變灰 */
  const host = document.createElement('div');
  document.body.appendChild(host);
  S.mount(host, { mode: 'compare', stepMs: 0, onPass: () => {} });
  host.querySelector('[data-size="13"]').onclick();
  let g = 0;
  while (host.querySelector('[data-cut]') && g++ < 60) host.querySelector('[data-cut]').onclick();
  host.querySelector('[data-race]').onclick();

  const cells = host.querySelector('.qs-cells');
  ok(!!cells, '★★ 13 筆會把整排資料畫出來');
  const rows = cells.querySelectorAll('.row');
  is(rows.length, 2, '　　兩排：循序一排、二元一排');
  is(rows[0].querySelectorAll('.c').length, 13, '　　每排 13 格');
  /* 跑完之後：循序整排都走過（灰），二元只剩幾格沒被砍 */
  const goneSeq = rows[0].querySelectorAll('.c.gone').length;
  const goneBin = rows[1].querySelectorAll('.c.gone').length;
  ok(goneSeq >= 12, '★★ 循序那一排幾乎整排都走過了（' + goneSeq + '／13）');
  ok(goneBin >= 12, '★★ 二元那一排也刷掉了 —— 但它只比了 4 次（' + goneBin + '／13）');

  /* ★★ 老師 2026-08-18：「只有一個動畫嗎？」
     ⚠️ 舊規則是「大資料量不畫格子」—— 結果四種資料量裡只有 13 筆有畫面，
        另外三種只剩兩條進度條。學生走到 1024 那一格會以為動畫沒了。
     ⇒ 改成**一格代表好幾筆**：格數封頂，四種都畫得出同一種畫面。
     ⚠️ 但一定要講「一格 = 幾筆」——
        不講的話學生會以為一百萬筆真的只有 60 個。 */
  host.querySelector('[data-size="1000000"]').onclick();
  let k = 0;
  while (host.querySelector('[data-cut]') && k++ < 60) host.querySelector('[data-cut]').onclick();
  host.querySelector('[data-race]').onclick();
  const big = host.querySelector('.qs-cells');
  ok(!!big, '★★ 一百萬筆也畫得出格子（壓縮成一格代表好幾筆）');
  const bigRows = big.querySelectorAll('.row');
  is(bigRows.length, 2, '　　一樣是兩排');
  const bn = bigRows[0].querySelectorAll('.c').length;
  ok(bn > 1 && bn <= 60, '★★ 格數封頂（實得 ' + bn + ' 格，不是一百萬格）');
  is(bigRows[1].querySelectorAll('.c').length, bn,
     '★★ 兩排格數一樣 —— 不一樣的話「誰刷掉比較多」沒得比');
  ok(/一格 = /.test(big.textContent),
     '★★ 有寫「一格 = 幾筆」（不寫的話一百萬看起來只有 ' + bn + ' 個）');
  host.remove();
}

section('★★ 動畫要慢到看得見，而且不是只能看一次');
{
  /* ★★ 老師 2026-08-18：「怎麼找不到可以看動畫的位置？只有一個動畫嗎？」
     ⚠️ 診斷不是「沒有動畫」—— 動畫一直都在跑，只是：
        ① 13 筆 × 6 毫秒 = 0.08 秒　整段在眨眼之前就結束，畫面只留下最後一格
        ② 而 13 筆偏偏是唯一畫得出格子的那一種 → 唯一有畫面的也是唯一看不到的
        ③ 跑完就停在結果，沒有任何「再看一次」的入口
        ④ 換一種資料量再換回來，cuts 被清成 0 —— 要重按二十幾下才回得去
     ★ 這四件事單獨看都不像 bug，合起來就是「找不到動畫」。 */
  ok(S.CELL_MS >= 150,
     '★★ 逐次動畫每一步至少 150 毫秒（實得 ' + S.CELL_MS + '）—— 6 毫秒是看不見的');
  const total = 13 * S.CELL_MS;
  ok(total >= 2000,
     '★★ 13 筆整段至少 2 秒（實得 ' + (total / 1000).toFixed(1) + ' 秒）');
  /* ⚠️ 這一條要**跟著 CELL_MAX 走**：畫得出格子的那幾種資料量都要慢下來，
     不然哪天 CELL_MAX 調大，又會出現「有格子但看不到」的那一種。 */
  ok(S.RACE_MAX >= S.CELL_MAX,
     '★ 逐次模式的範圍涵蓋畫得出格子的資料量（' + S.RACE_MAX + ' ≥ ' + S.CELL_MAX + '）');

  const host = document.createElement('div');
  document.body.appendChild(host);
  S.mount(host, { mode: 'compare', stepMs: 0, onPass: () => {} });
  host.querySelector('[data-size="13"]').onclick();
  let g = 0;
  while (host.querySelector('[data-cut]') && g++ < 60) host.querySelector('[data-cut]').onclick();
  host.querySelector('[data-race]').onclick();
  ok(!!host.querySelector('[data-race]'),
     '★★ 跑完之後還有「再放一次」的按鈕（原本跑完就沒有入口了）');
  ok(/再放一次/.test(host.textContent), '　　而且按鈕上寫得出來是在放動畫');

  /* ★★ 換走再換回來：不可以要學生重按一次砍一半 */
  host.querySelector('[data-size="1024"]').onclick();
  host.querySelector('[data-size="13"]').onclick();
  ok(!host.querySelector('[data-cut]'),
     '★★ 換回跑過的資料量，不用重按一次「砍掉一半」');
  ok(!!host.querySelector('[data-race]'),
     '★★ 而且看得到「再放一次」—— 不是一片空白的格子');
  const back = host.querySelector('.qs-cells');
  ok(back && back.querySelectorAll('.c.gone').length > 0,
     '★ 格子停在「已經跑完」的樣子（不是被清成全新的一排）');
  host.remove();
}

section('★★ 入口要看得到、結論要畫線（老師 2026-08-18）');
{
  /* ⚠️ 老師是對**排序**那顆播放鈕說「太不明顯，找很久才發現」，
     但這一邊是同一種毛病、只是輕一級：
     🏁 那顆和上面的「資料量」按鈕長得一模一樣（都是白底外框）。
     ★ 兩個實驗室是上下疊在同一頁的 —— 入口的樣子要一致，
       不然學生在排序那邊學會的「找那個大按鈕」，到這邊就失效了。 */
  const src = read('shared/searchlab.js').replace(/',\s*'/g, '');
  ok(/\.qs-go\{/.test(src), '★★ 賽跑的入口有自己的區塊樣式（.qs-go）');
  ok(/\.qs-go button\{[^}]*background:#0891b2/.test(src),
     '★ 主要動作是實心底色（和旁邊的白底選鈕分得開）');
  ok(/prefers-reduced-motion/.test(src), '★★ 呼吸動畫可以關掉');

  const host = document.createElement('div');
  document.body.appendChild(host);
  S.mount(host, { mode: 'compare', stepMs: 0, onPass: () => {} });
  host.querySelector('[data-size="13"]').onclick();
  let g = 0;
  while (host.querySelector('[data-cut]') && g++ < 60) host.querySelector('[data-cut]').onclick();
  const go = host.querySelectorAll('.qs-go');
  ok(go.length === 1, '★★ 砍完之後畫面上有一個（而且只有一個）「按這裡」');
  ok(/比一場/.test(go[0].textContent), '　　那顆就是賽跑的入口');

  /* ── 結論的螢光筆 ─────────────────────────────────
     ★ 老師：「結論要加上螢光筆畫線記號…學生在看完大量資料後才會更有感受。」 */
  ok(!/\.hl\s*\{|\.hl-b\s*\{/.test(src),
     '★★ 模組沒有自己再寫一份 .hl（樣式只能有一份，在 theme.css）');
  host.querySelector('[data-race]').onclick();
  const win = host.querySelector('.qs-race .win');
  ok(!!win, '賽跑跑完有結論');
  const marks = win.querySelectorAll('.hl, .hl-b').length;
  ok(marks > 0, '★★ 結論真的畫了螢光筆');
  ok(marks <= 3, '★★ 最多三處（實得 ' + marks + '）—— 畫太多等於沒畫');
  ok(win.querySelectorAll('.hl').length >= 1, '★ 黃筆畫在結論（差幾倍）上');
  ok(win.querySelectorAll('.hl-b').length >= 1, '★ 藍筆畫數量');
  host.remove();

  /* ── 開場那三行也要畫（老師 2026-08-18）─────────────
     ⚠️ 那是學生進到這一步看到的第一段字，讀純文字時眼睛是滑過去的。
     ⚠️ 但上限比「有沒有畫」更重要 —— 畫太多等於沒畫。 */
  const I = S.INFO.compare;
  const cnt = t => (String(t).match(/class="hl(-b)?"/g) || []).length;
  const total = cnt(I.rule) + cnt(I.why) + cnt(I.life);
  ok(cnt(I.rule) >= 1, '★★ 規則那一行有畫（' + cnt(I.rule) + ' 處）');
  ok(cnt(I.why) >= 1, '★★ 原理那一行有畫（' + cnt(I.why) + ' 處）');
  ok(cnt(I.life) >= 1, '★ 生活案例（音樂 App）那一行也有（' + cnt(I.life) + ' 處）');
  ok(total <= 4, '★★ 整段最多四處（實得 ' + total + '）');
  const marked = (I.rule + I.why + I.life).match(/class="hl(-b)?">([^<]*)</g) || [];
  ok(marked.some(m => /少掉一半|全部比一遍/.test(m)),
     '★★ 畫的是兩種搜尋真正的差別（全部比一遍／每次少一半）');
  ok(marked.some(m => /1 億/.test(m)), '★ 數量用藍筆（1 億首歌）');
}

section('★★ 資料大爆炸：數字要真的爆起來');
{
  /* ★ 老師 2026-08-17：「數字太小不符合關卡名稱『資料大爆炸』」。
     1024 對 11 稱不上爆炸 —— 學生只會覺得「喔，比較少」。
     真正的震撼：全台灣 2300 萬人，二元搜尋只要 25 次；
     全世界 80 億人也才 33 次 —— 資料量 348 倍，次數只多 8 次。 */
  ok(S._worstBinary(23000000) === 25, '★★ 2300 萬筆 → 二元搜尋 25 次');
  ok(S._worstBinary(8000000000) === 33, '★★ 80 億筆 → 33 次');
  ok(S._worstBinary(8000000000) - S._worstBinary(23000000) === 8,
     '★★ 資料量變成 348 倍，次數只多 8 次 —— 這一關要的就是這個對比');

  const host = document.createElement('div');
  document.body.appendChild(host);
  S.mount(host, { mode: 'compare', stepMs: 0, onPass: () => {} });
  const run = n => {
    host.querySelector('[data-size="' + n + '"]').onclick();
    let g = 0;
    while (host.querySelector('[data-cut]') && g++ < 60) host.querySelector('[data-cut]').onclick();
    host.querySelector('[data-race]').onclick();
  };
  /* ⚠️ 要看的是**那一段互動**（.qs-boom）在不在，不是整頁有沒有這五個字 ——
     「還差什麼」的清單上本來就會列著「💥 資料大爆炸：猜一次」，
     那是刻意的（學生要知道還有這一項）。整頁掃的話這一條會誤報。 */
  ok(!host.querySelector('.qs-boom'),
     '★ 還沒跑完四種資料量之前不出現 —— 先有小數字的直覺，大數字才震撼');
  ok(/資料大爆炸/.test(host.querySelector('.qs-todo').textContent),
     '★ 但清單上要先列出來（學生要知道後面還有一項）');
  S.SIZES.forEach(run);
  ok(/資料大爆炸/.test(host.textContent), '★★ 四種都跑完之後才出現');
  ok(/2300 萬/.test(host.textContent), '　　問的是全台灣 2300 萬人');
  ok(!/25/.test(host.querySelector('.qs-boom').textContent),
     '★★ 還沒猜之前不可以先把答案 25 印在畫面上');

  /* 空白不可以按過去 */
  host.querySelector('[data-boom]').onclick();
  ok(!/答案是/.test(host.textContent), '★ 沒填數字就送出 → 擋下來');

  /* 猜得離譜 → 給一次修正機會，不是直接揭曉 */
  const guess = v => {
    host.querySelector('#qs-boom-in').value = String(v);
    host.querySelector('[data-boom]').onclick();
  };
  guess(50000);
  ok(/再猜一次/.test(host.textContent),
     '★★ 猜得離譜（5 萬 vs 25）→ 請他再猜一次，不是直接公布');
  guess(30);
  const t = host.querySelector('.qs-boom').textContent;
  ok(/答案是/.test(t) && /25/.test(t), '★★ 第二次就揭曉 —— 猜錯也過，重點是猜過');

  /* 自己填任意數字 */
  ok(/全世界/.test(t), '★ 有快捷鈕可以跳到全世界 80 億');
  host.querySelector('[data-boomn="8000000000"]').onclick();
  const t2 = host.querySelector('.qs-boom').textContent;
  ok(/8,000,000,000/.test(t2), '★★ 80 億印出來有千分位（不然是一串看不懂的 0）');
  ok(/33 次/.test(t2), '★★ 而且算得出 33 次');
  ok(/小時|分鐘/.test(t2),
     '★ 換算成時間 —— 80 億筆循序搜尋要跑好幾小時，那才是「爆炸」的實感');
  ok(/每秒比一百萬次/.test(t2),
     '★★ 而且寫明時間是怎麼換算的（不寫的話那個秒數是憑空冒出來的）');
  ok(/比例是真的/.test(t2), '　　但強調比例是真的');

  /* 自己填一個數字 */
  host.querySelector('#qs-boom-n').value = '1000000';
  host.querySelector('[data-boomn="0"]').onclick();
  ok(/1,000,000/.test(host.querySelector('.qs-boom').textContent),
     '★ 自己填 100 萬也算得出來');
  host.remove();
}

section('★ 第 10 關（6-3-3）的關卡資料');
{
  /* ⚠️⚠️ 2026-08-17 整段重寫。
     這一段原本在測第 10 關的**程式拼圖**（停止條件、否則、存答案…），
     但那天老師說：「第十關應該不需要程式，因為比較的是大量程式的效能」——
     拼圖拿掉了，那支「兩個停止條件」的循序搜尋**搬回第 8 關**。
     ⇒ 舊斷言全部指向已經不存在的 goal[4]，測試直接爆掉（不是紅字，是 crash）。
     ★ 教訓：這一支跑很久（jsdom＋大量案例），那天我沒跑到它就說「相關測試全綠」。
       改關卡結構的時候，**跑得慢的測試才是最容易被漏掉的那一個**。 */
  const lv = L['6-3-3'];
  ok(!!lv, '關卡存在');
  /* ⚠️⚠️ 2026-08-17 老師：「動手試一次就只有搜尋，沒有排序。應該是兩個都要」
     —— 第 6、7 關（排序）和第 8、9 關（搜尋）在前面是分開教的，
     第 10 關才是把它們放在一起比的地方。⇒ lab 從一個物件變成**兩個**。
     ★ 順序照課本：先排序再搜尋。 */
  ok(Array.isArray(lv.lab) && lv.lab.length === 2,
     '★★ 第 10 關掛**兩個**實驗室（排序大比拼＋搜尋大比拼）');
  /* 2026-12-18 走查：兩個都加了 predict（播放／砍之前先拖記號猜次數） */
  is(lv.lab[0], { kind: 'sort', mode: 'compare', predict: true }, '　　① 排序（第 6、7 關），先猜再播');
  is(lv.lab[1], { kind: 'search', mode: 'compare', predict: true }, '　　② 搜尋（第 8、9 關），先猜再砍');
  ok(!!S.INFO[lv.lab[1].mode], '   搜尋那一個的 mode 在 SEARCHLAB.INFO 裡查得到');
  ok((lv.quiz || []).length >= 6, '概念檢測 ' + lv.quiz.length + ' 題');
  /* ⚠️⚠️ 2026-08-17 老師：「為什麼第十關概念檢測每一個提示都一樣？
     不是應該配合題目調整重點就好嗎？」
     原因不是 hint（那幾題本來就不同），是**引用框**：
     多數題目寫同一個 ref，refBox 就把同一段內容貼在每一題底下 ——
     那塊比 hint 長得多，看起來就一模一樣。
     ★ 所以規則從「每一題都要有 ref」改成：
       ① 至少要有幾題指得回來源（不是全部都不給）
       ② **不可以多數題目指同一個來源**
     ⚠️ 沒有 ref 是可以的 —— 有些題目的線索就在 hint 裡，
        硬指一個來源只會讓提示變得又長又重複。 */
  {
    const refs = lv.quiz.map(q => q.ref);
    const has = refs.filter(r => r !== undefined && r !== null);
    ok(has.length >= 2, '　　至少兩題指得回來源（' + has.length + '／' + refs.length + '）');
    const cnt = {};
    refs.forEach(r => { const k = String(r); cnt[k] = (cnt[k] || 0) + 1; });
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
    ok(top[1] <= Math.ceil(refs.length * 0.7),
       '★★ 沒有多數題目指同一個來源（最多的是 ' + top[0] + '：' +
       top[1] + '／' + refs.length + '）—— 那會讓每一題的提示長得一樣');
  }

  ok(lv.quiz.every(q => (q.need || []).every(n => (n.any || []).length >= 3)),
     '★ 每個概念群至少 3 種同義說法');

  ok(!lv.goal, '★★ 這一關**沒有程式拼圖** —— 它比的是第 8、9 關寫過的那兩支');
  ok(!lv.palette, '   調色盤也拿掉了');
  ok(lv.finish && lv.finish.kind === 'bigcost',
     '★ 最後一步是實作體驗「資料大爆炸」（不是上傳作品）');
}

section('★ 第 8 關留的洞，第 8 關自己補起來了');
{
  /* ⚠️ 第 8 關的 tips 一度寫著「回到真的 Scratch 時，『重複直到』要再加一個條件」，
     把完整版留給第 10 關。2026-08-17 那支程式搬回第 8 關之後，
     這一關本來就該把兩個停止條件講完 —— 不可以再留伏筆。 */
  const l8 = JSON.stringify(L['6-3-1']);
  ok(/兩個/.test(l8) && /超過/.test(l8),
     '★★ 第 8 關自己就講完「兩個停止條件」與「位置超過長度」');
  ok(/流程圖/.test(l8), '   而且指回課本 p.215 的流程圖');
  ok(!/第 10 關|下一關再/.test(JSON.stringify(L['6-3-1'].tips)),
     '★ 不再把完整版推給第 10 關（那支程式已經搬回來了）');
}

/* ═══ ★★ 一個學生從頭走到底，一定要過得了關 ═══════════════
   ⚠️ 2026-08-12 抓到的當機級錯誤，而且是這一份測試自己漏掉的：
      「換一題」原本寫成 reset(makeCase(opts)) —— opts 裡還帶著 course:'hit'，
      所以每次都回課本那一題。按幾次都一樣，
      而通過條件要「找得到＋找不到各一次」⇒ **這一關永遠過不了**。

   ★ 為什麼前面那些測試沒抓到
     它們是 mount 兩台，一台 course:'hit'、一台 course:'miss'，
     各自驗各自的 —— 那條路學生根本走不到。
     學生只有一台，而且只會按「換一題」。
   ⇒ 這一段一律**只用 UI**、**只用一個實例**，模擬真的學生。 */
section('★★ 只按畫面上的按鈕，從頭走到底');
['sequential', 'binary'].forEach(mode => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  let passed = 0;
  const sim = S.mount(host, { mode: mode, course: 'hit', onPass: () => { passed++; } });
  const targets = [];
  for (let step = 0; step < 200 && !host.querySelector('.lt-box'); step++) {
    const st = sim._state();
    if (st.ended) {                       // 走完一題 → 按「換一題」
      targets.push(st.target);
      host.querySelector('#qs-new').onclick();
      continue;
    }
    if (mode === 'binary') {
      if (st.phase === 'side') {          // 決定砍哪一半
        const want = Number(st.items[st.mid - 1]) < Number(st.target) ? 'right' : 'left';
        host.querySelector('[data-side="' + want + '"]').onclick();
        continue;
      }
      const m = Math.floor((st.lo + st.hi) / 2);
      host.querySelectorAll('[data-i]')[m - 1].onclick();
    } else {
      host.querySelectorAll('[data-i]')[st.next].onclick();
    }
  }
  /* ⚠️ 2026-08-12 之後「自由玩走完」不再直接 onPass —— 它會開啟驗收挑戰。
     這一段原本要釘的是「學生走得完，不會卡死」，那個意圖沒有變，
     只是終點從 onPass 換成「挑戰出現」。 */
  ok(sim._state().sawHit && sim._state().sawMiss,
     '★★ ' + mode + '：老老實實走 → 找得到與找不到都遇得到（不會卡死）');
  ok(!!host.querySelector('.lt-box'),
     '★ ' + mode + '：自由玩走完 → 驗收挑戰出現');
  ok(targets.length >= 1 && targets.length <= 6,
     '   ' + mode + '：走了 ' + (targets.length + 1) + ' 題就走完自由玩（不必一直換）');
  host.remove();
});

section('★ 換一題要真的換');
['sequential', 'binary'].forEach(mode => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const sim = S.mount(host, { mode: mode, course: 'hit' });
  const seen = new Set([sim._state().target]);
  for (let i = 0; i < 10; i++) {
    host.querySelector('#qs-new').onclick();
    seen.add(sim._state().target);
  }
  ok(seen.size >= 3, '★ ' + mode + '：按十次換一題，出了 ' + seen.size + ' 種不同的目標');
  host.remove();
});

section('★ 第二題就是課本的另一半');
{
  /* 課本用同一列資料示範兩次（找得到／找不到）——
     學生按第一次「換一題」時，就該看到書上的第二個例子。 */
  const host = document.createElement('div');
  document.body.appendChild(host);
  const sim = S.mount(host, { mode: 'sequential', course: 'hit' });
  is(sim._state().target, 10, '第 1 題是課本 p.204 的找 10');
  host.querySelector('#qs-new').onclick();
  is(sim._state().target, 9, '★ 第 2 題是課本 p.205 的找 9（同一列資料）');
  is(sim._state().items, [8, 5, 10, 1, 7], '   資料列沒變，只換目標');
  host.remove();

  const h2 = document.createElement('div');
  document.body.appendChild(h2);
  const s2 = S.mount(h2, { mode: 'binary', course: 'hit' });
  is(s2._state().target, 67, '二元第 1 題是找 67');
  h2.querySelector('#qs-new').onclick();
  is(s2._state().target, 40, '★ 二元第 2 題是找 40（課本 p.210）');
  h2.remove();
}

/* ═══ ★ 逐步示範（按下一步慢慢看）═══════════════════════
   ⚠️ 示範是**求助**，不是開場。
      一開場就放示範的話，學生會照著示範按 —— 那就沒有在想了。
      ⇒ 收在一顆按鈕後面，卡住才看。（和第 4 關的「慢動作重看」同一個設計。） */
section('★ 循序搜尋的示範');
{
  const st = S._demoSteps('sequential', [8, 5, 10, 1, 7], 10);
  is(st.length, 4, '★ 課本 p.204 的例子走 4 步（開場 ＋ 三個回合）');
  ok(st.every(x => x.note && x.note.length > 8), '每一步都有一句解說');
  ok(/第 1 項/.test(st[0].note), '開場先講「從第 1 項開始」');
  ok(/8/.test(st[1].note) && /不是它/.test(st[1].note), '第 1 步：8 不是目標');
  ok(st[3].found && /找到了/.test(st[3].note), '★ 第 3 步找到 10');
  ok(/後面那幾項不必再比/.test(st[3].note),
     '★ 找到就停 —— 這句話要講出來（那是迴圈跳出的由來）');
  is(st[3].n, 3, '   比較次數 3，和 _countSequential 一致');

  const miss = S._demoSteps('sequential', [8, 5, 10, 1, 7], 9);
  is(miss.length, 6, '找 9 要走完五項');
  ok(/查無此資料/.test(miss[5].note), '★ 找不到那一條要講「查無此資料」');
}

section('★ 二元搜尋的示範 —— 每一步都對得回課本');
{
  const st = S._demoSteps('binary', BIG, 67);
  ok(/已經由小到大排好/.test(st[0].note), '★ 開場先講前提：資料要先排序');
  /* 課本 p.208～209 的四個回合，數字一個都不能錯 */
  ok(/（1＋13）÷ 2 = 7/.test(st[1].note), '★ 第 1 回合：(1+13)÷2 = 7');
  ok(/58/.test(st[1].note), '   第 7 項是 58');
  ok(/（8＋13）÷ 2 = 10.5 → 取整數部分 <b>10<\/b>/.test(st[3].note),
     '★★ 第 2 回合：10.5 要寫出來，再講取整數部分 10（課本就是這樣算的）');
  ok(/（8＋9）÷ 2 = 8.5 → 取整數部分 <b>8<\/b>/.test(st[5].note),
     '★★ 第 3 回合：8.5 → 8（不是四捨五入的 9）');
  ok(/（9＋9）÷ 2 = 9/.test(st[7].note), '   第 4 回合：9');
  ok(st[8].found && /找到了/.test(st[8].note), '★ 第 4 回合找到 67');
  is(st[8].n, 4, '   比了 4 次，和 _countBinary 一致');
  ok(/循序搜尋要比 9 次/.test(st[8].note),
     '★ 找到時要把「循序要幾次」一起講 —— 4 對 9 才是這一關的重點');
  /* 砍掉哪一半、為什麼砍，每一步都要說 */
  ok(/小.*右邊|右邊.*小/.test(st[2].note), '★ 講清楚「比目標小 → 目標在右邊」');
  ok(/大.*左邊|左邊.*大/.test(st[4].note), '★ 也講清楚「比目標大 → 在左邊」');
  ok(/砍掉/.test(st[2].note) && /第 7 項/.test(st[2].note),
     '★ 要講「連同二分位置整個砍掉」—— 新範圍不含它');

  const miss = S._demoSteps('binary', BIG, 40);
  ok(miss[miss.length - 1].done && !miss[miss.length - 1].found, '找 40 → 沒找到');
  ok(/大於/.test(miss[miss.length - 1].note) && /查無此資料/.test(miss[miss.length - 1].note),
     '★ 結尾要講「開始位置大於結束位置 → 查無此資料」');
}

section('★ 示範掛得起來，而且是「卡住才看」');
{
  const host = document.createElement('div');
  document.body.appendChild(host);
  const sim = S.mount(host, { mode: 'binary', course: 'hit' });
  ok(!!host.querySelector('#qs-dgo'), '★ 一開始只有一顆按鈕 —— 示範不會自己跳出來');
  ok(!host.querySelector('.qs-demo .say'), '   還沒按就沒有解說（不會先洩題）');

  host.querySelector('#qs-dgo').onclick();
  ok(!!host.querySelector('.qs-demo .say'), '按下去才出現');
  ok(/第 0 步/.test(host.querySelector('.qs-demo .h').textContent), '從第 0 步開始');

  host.querySelector('[data-d="1"]').onclick();
  ok(/第 1 步/.test(host.querySelector('.qs-demo .h').textContent), '★ 按「下一步」走一步');
  /* ★ 格子要跟著示範走 —— 不然畫面在講第 3 步，格子卻停在別的地方。 */
  host.querySelector('[data-d="1"]').onclick();
  host.querySelector('[data-d="1"]').onclick();
  ok(host.querySelectorAll('.qs-cell.cut').length > 0,
     '★ 砍掉的那一半在畫面上劃掉了（' + host.querySelectorAll('.qs-cell.cut').length + ' 格）');

  host.querySelector('[data-d="9"]').onclick();
  ok(/找到了/.test(host.querySelector('.qs-demo .say').textContent), '「一路看完」直接到最後');
  ok(!!host.querySelector('[data-d="0"]'), '   跑完了給「再看一次」');

  host.querySelector('[data-d="-1"]').onclick();
  ok(!!host.querySelector('#qs-dgo'), '★ 關得掉 —— 關掉之後回到「自己試」');
  ok(!host.querySelector('.qs-demo .say'), '   關掉就不佔版面');
  host.remove();
}

section('★ 大比拼那一關不需要示範');
{
  /* 它本來就是一步一步按的 —— 再加一個示範等於同一件事做兩次。 */
  const host = document.createElement('div');
  document.body.appendChild(host);
  S.mount(host, { mode: 'compare' });
  ok(!host.querySelector('#qs-dgo'), '★ 大比拼沒有示範按鈕');
  host.remove();
}

/* ── 關卡頁真的接得上 ──────────────────────────────── */
section('★ level.html 接得上');
{
  const src = read('11502/level.html');
  ok(/searchlab\.js/.test(src) && /sortlab\.js/.test(src), '兩支實驗室都載進來了');
  ok(/key:'lab'/.test(src), '步驟列裡有 lab 這一步');
  ok(/lv\.lab && labMod\(lv\.lab\)/.test(src),
     '★ 沒宣告 lab 或模組沒載到就不出現這一步 —— 不留點不動的空步驟');
  const i = src.indexOf("s.key === 'lab'");
  ok(i > 0, '找得到 lab 那一段的畫面');
  /* ⚠️ 取樣範圍要夠寬。原本取 900 字，2026-08-12 在那一段補了
     big:true 的說明之後，onPass 就被推到 900 字之外 ——
     測試變紅，但**程式其實沒壞**。
     ★ 這種「加註解害測試變紅」的假警報最傷：
       下一個人會直接把檢查刪掉，而不是把範圍調寬。 */
  /* 2026-12-18 再調寬：兩個實驗室加了「還差哪一個」的標題與提示框，onPass 又往後推了一點。 */
  const seg = src.slice(i, i + 6200);
  ok(/onPass/.test(seg), '★ 通過條件交給模組決定（不然模組和關卡頁會各有一套規則）');
  ok(/advance\(\)/.test(seg), '通過之後會往下一步走');
  /* ★★ 兩個實驗室的話，要**都**過了才往下走。
     ⚠️ 在第一個的 onPass 裡就 advance 的話，第二個等於沒有人做 ——
        那正是老師 2026-08-17 指出的缺口。 */
  /* ⚠️ 不可以只找「labDone 和 every 都出現過」——
     突變測試證明：把 `if (labs.every(…)) advance();` 換成 `advance();`
     之後，兩個字仍然分別存在於別的地方，測試照樣綠。
     ★ 要比對的是**那一整句**：兩個都完成了才走。 */
  /* 2026-12-24：驗收型的實驗室改成先留一顆「看完說明，按這裡下一步」（labAll），規矩不變：要每一個都過。 */
  /* 2026-12-25：改由 shared/labshell.js 一題一題往下，最後一題做完才叫 onAll */
  ok(/onAll: \(\) => \{ advance\(\); \}/.test(seg) && /if \(k < list\.length\) \{ open\(\);[\s\S]{0,90}else finish\(\)/.test(fs.readFileSync(path.join(__dirname, '..', 'labshell.js'), 'utf8')),
     '★★ 兩個實驗室都過了才 advance（不是第一個過就走）');

  /* ★ 操作要排在概念檢測前面 —— 題目問的就是他在實驗室看到的事。
     順序反了，他只能猜系統想看什麼字。 */
  const fn = src.slice(src.indexOf('function steps()'), src.indexOf('function stepDone'));
  ok(fn.indexOf("key:'lab'") < fn.indexOf("key:'quiz'"),
     '★ 動手試一次排在概念檢測**前面**');
  ok(fn.indexOf("key:'lab'") < fn.indexOf("key:'blocks'"),
     '   也排在程式拼圖前面');
}

/* ═══════════════════════════════════════════════════════
   2026-08-17 老師試跑第 9 關時回報的兩件事
   ═══════════════════════════════════════════════════════ */

section('★★ 挑戰要換題就自己換（老師 2026-08-18）');
{
  /* ★★ 老師：「二元搜尋法過了第一關後，換題會是相同數字，這是 bug？
     循序搜尋也是相同狀況。」
     ⚠️ 病根有三層，缺一層都還是會被學生看成「題目沒換」：
       ① 開挑戰的時候，手上那一題**剛剛才被他走完** ——
          第 1 關要他「先別動手，猜這一題要比幾次」，可是答案就寫在畫面上，
          而且題目已經結束，「現在真的走一遍」根本走不了。
       ② 他只能去按「換一題」，於是拿**舊題目的猜測**驗**新題目** → 永遠判錯。
       ③ 隨機出題沒有「不可以和上一題一樣」的保護。
     ⇒ 每一關結算時系統自己換，而且保證和上一題不同。 */
  ['sequential', 'binary'].forEach(mode => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const sim = S.mount(host, { mode: mode, course: 'hit', onPass: () => {} });
    const tag = () => { const s = sim._state(); return s.items.join(',') + '|' + s.target; };
    const walk = () => {
      const mine = tag();
      for (let k = 0; k < 60; k++) {
        const st = sim._state();
        if (st.ended || tag() !== mine) return;
        if (mode === 'binary') {
          if (st.phase === 'side') {
            const w = Number(st.items[st.mid - 1]) < Number(st.target) ? 'right' : 'left';
            host.querySelector('[data-side="' + w + '"]').onclick();
            continue;
          }
          host.querySelectorAll('[data-i]')[Math.floor((st.lo + st.hi) / 2) - 1].onclick();
        } else {
          host.querySelectorAll('[data-i]')[st.next].onclick();
        }
      } };
    walk(); host.querySelector('#qs-new').onclick(); walk();
    ok(/驗收挑戰 1／3/.test(host.textContent), mode + '：自由玩過了 → 挑戰出現');
    /* ★★ 挑戰一開始的那一題必須是**沒走過**的 */
    ok(!sim._state().ended,
       '★★ ' + mode + '：挑戰的第一題是新的、還沒走過的（不是他剛走完的那一題）');
    const t1 = tag();
    const real = S._realCount(mode, sim._state().items, sim._state().target);
    host.querySelector('#qs-g').value = real;
    host.querySelector('[data-g="1"]').onclick();
    walk();
    const box = host.querySelector('#qs-tsay').textContent;
    ok(/猜中了/.test(box), '★★ ' + mode + '：猜的和驗的是同一題 → 過第 1 關');
    ok(/已經換了一題/.test(box), '★★ 而且直說「已經換了一題」，不是叫他自己去按');
    ok(tag() !== t1, '★★ 第 2 關真的是另一題（' + mode + '）');
    ok(!sim._state().ended, '★ 而且是完整的一題，不是走到一半的殘局');
    host.remove();
  });

  /* ★ 還沒猜就走完 —— 原本這裡是一條**安靜的死路**（只有 return）。 */
  {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const sim = S.mount(host, { mode: 'sequential', course: 'hit', onPass: () => {} });
    const tag = () => { const s = sim._state(); return s.items.join(',') + '|' + s.target; };
    const walk = () => { const mine = tag();
      for (let k = 0; k < 60; k++) { const st = sim._state();
        if (st.ended || tag() !== mine) return;
        host.querySelectorAll('[data-i]')[st.next].onclick(); } };
    walk(); host.querySelector('#qs-new').onclick(); walk();
    const before = tag();
    walk();                                   // 不猜就直接走完
    const msg = host.querySelector('#qs-tsay').textContent;
    ok(/先猜再走/.test(msg),
       '★★ 還沒猜就走完 → 講出原因（原本是安靜的死路，什麼都不會發生）');
    ok(tag() !== before, '★★ 而且換一題讓他重來（不然題目結束了，點不動）');
    host.remove();
  }

  /* ★ 不可以和上一題一樣 —— 連換 20 次都要不同 */
  {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const sim = S.mount(host, { mode: 'binary', course: 'hit', onPass: () => {} });
    const tag = () => { const s = sim._state(); return s.items.join(',') + '|' + s.target; };
    host.querySelector('#qs-new').onclick();   // 課本第二題（同一列、不同目標，那是刻意的）
    let same = 0;
    for (let i = 0; i < 20; i++) {
      const b = tag();
      host.querySelector('#qs-new').onclick();
      if (tag() === b) same++;
    }
    is(same, 0, '　　連按 20 次「換一題」，沒有一次和上一題完全相同');

    /* ★★ 老師 2026-08-18：「搜尋的換一題問題還是在，**通關後是同樣數量**，
       未闖關會順利換數量。」
       ⚠️ 只保證「整組資料不一樣」是不夠的 ——
          數字全換、但**筆數一樣**的話，格子數不變、
          二元搜尋第一個中間位置也不變，看起來就是「同一種題目換幾個數字」。
          而「這一題有幾筆」正是這兩關要他每次重新算的東西。
       ★ 這一條盯**連續兩次**：學生的體感是「這次和上次一樣嗎」，
         不是「二十次裡有沒有出現過不同的」。 */
    ['sequential', 'binary'].forEach(m => {
      const hh = document.createElement('div');
      document.body.appendChild(hh);
      const s2 = S.mount(hh, { mode: m, course: 'hit', onPass: () => {} });
      const got = [];
      for (let i = 0; i < 15; i++) {
        hh.querySelector('#qs-new').onclick();
        got.push(s2._state().items.length);
      }
      let rep = 0;
      for (let i = 1; i < got.length; i++) if (got[i] === got[i - 1]) rep++;
      is(rep, 0, '★★ ' + m + '：連按 15 次換一題，沒有一次**筆數**和上一次相同（' +
         got.join(',') + '）');
      hh.remove();
    });
    /* ⚠️⚠️ 上面那一條**擋不住任何東西**：數字是 1～99 隨機取 8～15 個，
       就算完全沒有防重複，連抽 20 次也幾乎不會撞到 ——
       突變測試把重抽整段拿掉，它照樣綠。
       ★ 統計式的斷言對「罕見事件」是無效的保護。
       ⇒ 真正釘住這件事的是下面這一條：程式裡要有那個比對。 */
    const src = read('shared/searchlab.js').replace(/\/\*[\s\S]*?\*\//g, ' ');
    ok(/function freshCase/.test(src), '★★ 有一支專門「抽到不一樣為止」的 freshCase()');
    ok(/!==\s*now/.test(src), '★★ 而且真的拿新題目和**目前這一題**比對過');
    ok(/for \(var t = 0; t < 12/.test(src),
       '★ 重抽有次數上限 —— 抽不到就算了，卡住比重複更糟');
    host.remove();
  }
}

section('★★ 換一題要真的換到不同的資料量');
{
  /* ⚠️ 原本寫死 binary→13、sequential→8。
     所以「換一題」拿到的永遠是 13 項 ——
       · 第一次的中間項**永遠是第 7 項**，學生背位置就好
       · 13 是奇數，(1+13)÷2 = 7 剛好整除
         ⇒ 學生**永遠碰不到**「除不盡取整數部分」，
           而那正是這個公式最容易錯的地方。 */
  const sizes = {};
  for (let k = 0; k < 300; k++) sizes[S._makeCase({ mode: 'binary' }).items.length] = 1;
  const got = Object.keys(sizes).map(Number).sort((a, b) => a - b);
  ok(got.length >= 4, '★★ 二元搜尋的隨機題有多種資料量（' + got.join('、') + '）');
  ok(got.some(n => n % 2 === 0),
     '★★ 而且**有偶數** —— 不然永遠碰不到「除不盡要取整數部分」');
  ok(got.some(n => n % 2 === 1), '   也有奇數');

  /* 第一次的中間項要真的會變 */
  const mids = {};
  for (let k = 0; k < 300; k++) {
    const c = S._makeCase({ mode: 'binary' });
    mids[S._midOf(1, c.items.length)] = 1;
  }
  ok(Object.keys(mids).length >= 3,
     '★★ 第一次的中間項會變（第 ' + Object.keys(mids).sort().join('、') + ' 項）—— ' +
     '固定的話學生背位置就好，不必真的算');

  /* 偶數筆的時候，中間項要是「無條件捨去」那一個 */
  ok(S._midOf(1, 14) === 7, '★★ 14 項 → (1+14)÷2 = 7.5 → 取 7（無條件捨去）');
  ok(S._midOf(1, 12) === 6, '   12 項 → 6.5 → 取 6');
  ok(S._midOf(8, 13) === 10, '   後半段 8～13 → 10.5 → 取 10');

  /* ⚠️ 但課本那一題不可以跟著變 —— 學生要對得回課本 p.208 */
  for (let k = 0; k < 20; k++) {
    const c = S._makeCase({ mode: 'binary', course: 'hit' });
    if (c.items.length !== 13) { ok(false, '★★ 課本題被改成 ' + c.items.length + ' 筆了'); break; }
    if (k === 19) ok(true, '★★ 課本那一題**維持 13 筆**（學生要對得回課本）');
  }
}

section('★★ 三關全過才放行 —— 這件事畫面上要講');
{
  /* ⚠️ 老師實際卡住的地方：自由玩走了三次還是不能往下一步，
     因為放行的開關（onPass）只在挑戰第 3 關答對時才會被扳動 ——
     而畫面上從來沒說過「三關全過才放行」。
     學生只會以為系統壞了，然後一直重玩自由玩那一段。 */
  const src = read('shared/searchlab.js');
  ok(/三關全過.{0,12}下一步/.test(src),
     '★★ 原始碼裡有講明「三關全過才能往下一步」');

  const host = document.createElement('div');
  document.body.appendChild(host);
  const sim = S.mount(host, { mode: 'binary', course: 'hit' });
  /* 走完**這一題**就停。
     ⚠️ 2026-08-18 之後，挑戰每一關結束時系統會自己換一題
        （老師：「過了第一關後，換題會是相同數字」那一條的修法）——
        走完一題之後 ended 會被重設成 false。
        只看 ended 的話，這個迴圈會一路把下一關也走完，
        於是「第 1 關過了沒」讀到的其實是第 2 關的訊息。
     ⇒ 記住這一題是哪一題，題目一換就停。 */
  const walk = () => {
    const tag = () => { const s = sim._state(); return s.items.join(',') + '|' + s.target; };
    const mine = tag();
    for (let k = 0; k < 60; k++) {
      const st = sim._state();
      if (st.ended || tag() !== mine) return;
      if (st.phase === 'side') {
        const w = Number(st.items[st.mid - 1]) < Number(st.target) ? 'right' : 'left';
        host.querySelector('[data-side="' + w + '"]').onclick();
        continue;
      }
      host.querySelectorAll('[data-i]')[Math.floor((st.lo + st.hi) / 2) - 1].onclick();
    }
  };
  walk(); host.querySelector('#qs-new').onclick(); walk();
  ok(/三關全過/.test(host.textContent),
     '★★ 挑戰一打開，畫面上就講明這是通關條件');
  ok(/驗收挑戰 1／3/.test(host.textContent) && /往下一步/.test(host.textContent),
     '★ 標題列也一直帶著這句 —— 中途才進來的人也看得到');
  host.remove();
}

section('★★ 第 3 關要有東西可以推（不是想不出來就卡死）');
{
  ['binary', 'sequential'].forEach(mode => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    let badge = null;
    const sim = S.mount(host, { mode: mode, course: 'hit', onPass: b => { badge = b; } });
    const walk = () => {
      for (let k = 0; k < 60; k++) {
        const st = sim._state();
        if (st.ended) return;
        if (mode === 'binary') {
          if (st.phase === 'side') {
            const w = Number(st.items[st.mid - 1]) < Number(st.target) ? 'right' : 'left';
            host.querySelector('[data-side="' + w + '"]').onclick();
            continue;
          }
          host.querySelectorAll('[data-i]')[Math.floor((st.lo + st.hi) / 2) - 1].onclick();
        } else {
          host.querySelectorAll('[data-i]')[st.next].onclick();
        }
      }
    };
    const nextQ = () => host.querySelector('#qs-new').onclick();
    /* 走到第 3 關 */
    walk(); nextQ(); walk(); nextQ();
    const st1 = sim._state();
    host.querySelector('#qs-g').value = S._realCount(mode, st1.items, st1.target);
    host.querySelector('[data-g="1"]').onclick();
    walk();
    nextQ(); walk();
    ok(/驗收挑戰 3／3/.test(host.textContent), mode + '：走到第 3 關');

    ok(!host.querySelector('.qs-aid'),
       '★★ ' + mode + '：一開始**沒有**計數器 —— 先給的話這一題就白出了');

    host.querySelector('#qs-g').value = 99;
    host.querySelector('[data-g="3"]').onclick();
    ok(!!host.querySelector('.qs-aid'),
       '★★ ' + mode + '：答錯一次之後，計數器才長出來');
    ok(/自己按按看|自己數/.test(host.textContent),
       '★ ' + mode + '：而且叫他自己按 —— 不是把答案印給他看');

    /* ★★ 工具數出來的，一定要和標準答案一樣。
       對不起來的話比沒有工具更糟：他照著數還是被判錯。 */
    const want = S.TESTS[mode].worstAns(S.TESTS[mode].worstSize);
    let taps = 0;
    for (let k = 0; k < 40; k++) {
      const b = host.querySelector('[data-aid="go"]');
      if (!b || b.disabled) break;
      b.onclick(); taps++;
    }
    ok(taps === want,
       '★★ ' + mode + '：一直按到範圍空掉 = ' + taps + ' 次，' +
       '和標準答案 ' + want + ' **一模一樣**');
    ok(/你按了/.test(host.textContent), '   而且直接報出按了幾次');

    host.querySelector('[data-aid="rst"]').onclick();
    ok(/還剩 /.test(host.textContent), '★ 「重來」把計數器歸零，可以再數一次');

    ok(badge === null, '   數完還是要自己填答案（不會自動過關）');
    host.querySelector('#qs-g').value = want;
    host.querySelector('[data-g="3"]').onclick();
    is(badge, 3, '★★ ' + mode + '：填對 → 三關全過，放行');
    host.remove();
  });
}


/* ═══════════════════════════════════════════════════════
   2026-12-18 十關走查（老師：「其餘部份調整」）
   ═══════════════════════════════════════════════════════ */
section('★★ 大比拼「先猜再砍」（predict：砍之前先拖 ✂️ 猜要砍幾下）');
{
  const host = document.createElement('div');
  document.body.appendChild(host);
  const L = S.mount(host, { mode: 'compare', predict: true, stepMs: 0 });
  host.querySelector('[data-size="13"]').onclick();
  ok(!!host.querySelector('#qs-ruler'), '★ 選了資料量 → 出現可以拖的尺（✂️）');
  ok(host.querySelector('[data-cut]').disabled, '★ 還沒猜 → 「比一次，砍掉一半」按不下去');
  host.querySelector('[data-cut]').onclick();
  ok(L._state().cuts === 0 && /先猜/.test(host.textContent), '　　硬按也不會砍，而且講要先猜');
  host.querySelector('[data-pn="1"]').onclick();
  ok(L._pred()[13] === 11, '退路：按 ＋ 從 10 開始加（不必拖也做得到）');
  L._predict(6);
  ok(L._pred()[13] === 6 && !host.querySelector('[data-cut]').disabled, '猜了 6 下 → 可以砍了');
  L._predict(99);
  ok(L._pred()[13] === 30, '　　猜的範圍是 0～30（超過就停在 30）');
  L._predict(6);
  host.querySelector('[data-cut]').onclick();
  ok(!host.querySelector('#qs-ruler') && /你猜 6 下/.test(host.textContent), '砍了第一下 → 尺收起來，只留「你猜 6 下」');
  L._predict(2);
  ok(L._pred()[13] === 6, '★ 砍下去之後就不能改猜（不然就是看答案改答案）');
  let g = 0;
  while (host.querySelector('[data-cut]') && g++ < 60) host.querySelector('[data-cut]').onclick();
  ok(/你猜 6 下，✅ 實際 4 下/.test(host.textContent), '★ 砍完：對照「你猜幾下、實際幾下」');
  ok(host.querySelectorAll('.qs-ruler .tok').length === 2, '　　尺上同時畫出 ✂️（猜的）和 ✅（實際）');
  const r = host.querySelector('[data-race]'); if (r) r.onclick();
  host.querySelector('[data-size="1024"]').onclick();
  ok(!!host.querySelector('#qs-ruler') && L._pred()[1024] === undefined, '★ 換一種資料量 → 要重新猜');
  L._predict(15);
  g = 0; while (host.querySelector('[data-cut]') && g++ < 60) host.querySelector('[data-cut]').onclick();
  ok(/上一個場景的 <b>79<\/b> 倍|上一個場景的 79 倍/.test(host.innerHTML.replace(/<\/?b>/g, '').replace(/\s+/g, ' ')) &&
     /只多砍了 7 下/.test(host.textContent),
     '★★ 對照上一個：「資料是上一個的 79 倍，卻只多砍了 7 下」');
  /* 沒宣告 predict 的話照舊（其他測試、別的關卡） */
  const h2 = document.createElement('div'); document.body.appendChild(h2);
  S.mount(h2, { mode: 'compare', stepMs: 0 });
  h2.querySelector('[data-size="13"]').onclick();
  ok(!h2.querySelector('#qs-ruler') && !h2.querySelector('[data-cut]').disabled, '沒寫 predict → 沒有尺、照舊直接砍');
  ok(/先拖 ✂️ 猜/.test(S.goal({ mode: 'compare', predict: true }).pass) && !/先拖/.test(S.goal({ mode: 'compare' }).pass),
     '★ 過關標準橫幅跟著講「先拖 ✂️ 猜」（沒 predict 的不講）');
}

section('★★ 第 8、9 關的搜尋實驗室只留驗收挑戰（testOnly）');
{
  ['sequential', 'binary'].forEach(m => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const L = S.mount(host, { mode: m, course: 'hit', testOnly: true });
    ok(/驗收挑戰 1／3/.test(host.textContent), m + '：一進來就是驗收挑戰第 1 關（不必再自由玩一次）');
    ok(L._state().sawHit && L._state().sawMiss, '　　找得到、找不到算已經走過（前一個實驗室走過了）');
    ok(!host.querySelector('#qs-dgo'), '　　逐步示範收起來（前一個實驗室已經一步一步做過）');
    ok(/前面已經親手走過/.test(host.textContent) && !/自由玩的部分過了/.test(host.textContent),
       '　　訊息講「前面已經親手走過」，不是「自由玩過了」');
    const g = S.goal({ mode: m, testOnly: true });
    ok(/三關全過/.test(g.pass) && !/自由玩/.test(g.pass), '　　過關標準只寫驗收挑戰');
  });
}

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
