/* 一關一頁：五步驟與依序開放
   跑法：node shared/tests/levelpage.test.js   （需要 jsdom）

   ★ 這一份最重要的一條是「依序開放不能被繞過」。

     拆成兩頁之後，闖關地圖不畫連結只是**不方便**：
     學生把 level.html?unit=4-2-3 打進網址列就繞過去了。
     真正的鎖必須長在 level.html 自己身上（以及 firestore.rules）。 */
'use strict';
const fs = require('fs');
const path = require('path');
let JSDOM;
try { ({ JSDOM } = require('jsdom')); }
catch (e) { console.log('這份測試需要 jsdom：先執行  npm install jsdom'); process.exit(0); }

const root = path.join(__dirname, '..', '..');
const levelSrc = fs.readFileSync(path.join(root, '11502', 'level.html'), 'utf8');
const mapSrc = fs.readFileSync(path.join(root, '11502', 'scratch.html'), 'utf8');

let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const section = t => console.log('\n── ' + t + ' ──');

const UNITS = [['4-2-1','平行的正方形'],['4-2-2','愈畫愈大的正方形'],
               ['4-2-3','畫圖形'],['4-3-1','小鳥吃蟲'],['6-1-1','排隊比高矮']];

/** 開一次 level.html，stars 是已經拿到的星數 */
function level(unitId, stars, tweak, moreCfg) {
  const html = (tweak ? tweak(levelSrc) : levelSrc)
    .replace(/<script src="[^"]*"><\/script>/g, '')
    .replace(/<script type="module">[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, { url: 'https://x/course_115/11502/level.html?unit=' + unitId });
  const w = dom.window;
  global.document = w.document; global.window = w; global.location = w.location;
  global.sessionStorage = w.sessionStorage; global.URLSearchParams = w.URLSearchParams;
  w.CONFIG = Object.assign(
    { TERM: '11502', UNITS: UNITS, AIGUIDE: { GAS_URL: 'x', KEY: '' }, COLLECTIONS: {} },
    moreCfg || {});
  ['grading.js','readhold.js','blocks.js','derive.js','ai-guide.js','askai.js','combo.js','labshell.js','editlab.js','paramlab.js','anglelab.js','tracelab.js','insertlab.js','seqlab.js','binlab.js','answer.js','quiz.js']
    .forEach(f => new Function('window', fs.readFileSync(path.join(root, 'shared', f), 'utf8'))(w));
  new Function('window', fs.readFileSync(path.join(root, '11502', 'content', 'blocks.js'), 'utf8'))(w);
  const code = html.match(/<script>\n(const \$[\s\S]*?)<\/script>/)[1];
  w.eval(code);
  if (stars) w.applyProgress(stars, {});   // 走真正的入口，不要偷改內部變數
  return w;
}
const stepsOf = w => [...w.document.querySelectorAll('.stp')].map(b => b.textContent.replace(/\s+/g, ''));
const text = w => w.document.getElementById('app').textContent.replace(/\s+/g, ' ');

section('★ 依序開放：直接打網址也要擋得住');
ok(/function unitOpen/.test(levelSrc), 'level.html 自己有 unitOpen()');
ok(/GRADING/.test(levelSrc), '   而且用的是共用的 GRADING 規則，不是自己另寫一套');
{
  const w = level('4-2-3');   // 第 3 關，前面都沒過
  ok(/這一關還沒開/.test(text(w)), '★ 沒過前一關 → 擋下（這是拆成兩頁之後最容易破的地方）');
  ok(stepsOf(w).length === 0, '   而且不畫出任何步驟');
}
{
  const w = level('4-2-1');
  ok(!/這一關還沒開/.test(text(w)), '第 1 關本來就開著');
}
{
  const w = level('4-2-2', { '4-2-1': 3 });
  ok(!/這一關還沒開/.test(text(w)), '★ 前一關拿到星數之後，第 2 關就開了');
}
{
  const w = level('沒有這一關');
  ok(/找不到這一關/.test(text(w)), '亂打 unit → 講清楚，不要白畫面');
}
/* 備課模式：config 的 OPEN_ALL_UNITS 打開時，十關全部進得去。
   ⚠️ 上面那幾條「擋得住」的測試用的是**測試自己造的 config**（沒有這個旗標），
      所以就算真的 config 開著，它們仍然在驗真正的鎖 —— 這是刻意的。
      旗標本身的可見性（橘色橫幅、11501 不可以開）由 openall.test.js 顧。 */
{
  const w = level('4-2-3', null, src => src, { OPEN_ALL_UNITS: true });
  ok(!/這一關還沒開/.test(text(w)),
     '★ 備課模式開著 → 第 3 關直接進得去（改內容時不必先通關前兩關）');
  ok(/備課模式/.test(text(w)),
     '★ 而且畫面上一定看得到橫幅 —— 安靜地全開，就等於哪天忘了關也沒人發現');
}

section('步驟的順序');
{
  /* ⚠️ 2026-08-10 多了「概念檢測」，變成六步。
     ★ 順序才是重點，不是步數：
       看懂 → 分析 → 確認 → **考觀念** → 動手拼 → 實作。
       概念檢測一定要在程式拼圖**之前** ——
       排在後面的話，拼對了就沒有人會回頭讀。 */
  const s = stepsOf(level('4-2-1'));
  /* ⚠️ 2026-08-10 第 1 關多了「套餐工廠」，同一天「確認理解」併回問題分析
     （圈選題和寫作題本來就是那一段的一部分，搬到另一頁等於把一件事切兩半）。 */
  /* ⚠️ 2026-12-17 第 1 關多了「動手試一次」（改需求大挑戰，shared/editlab.js）——
     排在問題分析之後、概念檢測之前（和其他關的實驗室同一個位置）。 */
  const want = ['情境解說','套餐工廠','問題分析','動手試一次','概念檢測','程式拼圖','實作測試'];
  ok(s.length === want.length, '第 1 關有七步（' + s.join(' ') + '）');
  want.forEach((n, i) => ok((s[i] || '').indexOf(n) >= 0, '   第 ' + (i + 1) + ' 步是「' + n + '」'));
}
{
  /* ⚠️ 沒有資料的步驟要直接不出現，不要留一個空殼 ——
     第 5 關（排隊比高矮）課本用的是圖解，本來就沒有拼圖。 */
  const s = stepsOf(level('6-1-1', { '4-2-1':3,'4-2-2':3,'4-2-3':3,'4-3-1':3 }));
  ok(s.every(x => x.indexOf('程式拼圖') < 0), '★ 沒有 goal 的關卡不放拼圖那一步');
  /* ⚠️ 2026-08-17：第 5 關**沒有實作測試**了。
     它是觀念導入，沒有程式作品要交（見 GRADING.GATE.NO_UPLOAD）——
     最後一步換成 100 人的「實作體驗」。
     ★ 要釘的還是同一件事：**最後一定要有一步**，不然畫面會空掉。 */
  ok(s.some(x => x.indexOf('實作體驗') >= 0),
     '★★ 第 5 關的最後一步是「實作體驗」（不是實作測試 —— 這一關沒有作品要交）');
  ok(s.every(x => x.indexOf('實作測試') < 0),
     '★ 而且**不該**再出現「實作測試」—— 那會叫學生去交一個不存在的作業');
}
{
  /* 沒有任何思考關卡資料的關（第 4 關）不能變成一片空白 */
  const s = stepsOf(level('4-3-1', { '4-2-1':3,'4-2-2':3,'4-2-3':3 }));
  ok(s.length >= 2, '★ 沒有題目的關卡至少要有「情境 → 實作測試」（' + s.join(' ') + '）');
}

section('步驟之間不能亂跳');
{
  const w = level('4-2-1');
  const btns = [...w.document.querySelectorAll('.stp')];
  ok(btns[0].className.indexOf('stp-now') >= 0, '一進來停在第 1 步');
  ok(btns[2].disabled === true, '★ 還沒走到的步驟按不下去 —— 不然學生會跳過分析直接拼');
  /* ⚠️ 下一步也是鎖著的 —— 要按「看懂了，開始分析」那顆按鈕才會前進。
     這是刻意的：步驟列是進度指示，不是快速選單。 */
  ok(btns[1].disabled === true, '   下一步也要按過按鈕才開（步驟列不是快速選單）');
}

section('情境解說的內容');
{
  const x = {};
  new Function('window', fs.readFileSync(path.join(root, '11502', 'content', 'blocks.js'), 'utf8'))(x);
  ['4-2-1','4-2-2','4-2-3'].forEach(id => {
    const sc = x.BLOCK_LEVELS[id].scene;
    ok(!!sc, id + ' 有情境');
    ok(sc && sc.why && sc.why.length > 40, '   ' + id + ' 講得出「為什麼要學這個」');
    ok(sc && (sc.shots || []).length >= 3, '   ' + id + ' 有畫面描述（先看懂目標再分析）');
  });
  /* ⚠️ 情境不可以把答案講出來 —— 它要讓人看懂目標，不是看到解法。 */
  const s1 = x.BLOCK_LEVELS['4-2-1'].scene;
  ok(!/右轉 90|重複 4 次|移動 30/.test(JSON.stringify(s1)),
     '★ 第 1 關的情境沒有洩漏積木答案');
  /* ★ 文字說明和互動體驗要講同一個比喻 ——
     兩邊講不一樣的東西，等於要學生學兩次。 */
  ok(/套餐|點餐|主餐/.test(s1.why),
     '★ 「為什麼要學這個」也用速食店套餐開場（和套餐工廠同一個比喻）');
  ok(s1.why.indexOf('套餐') < s1.why.indexOf('校務行政'),
     '   而且排在校務行政系統前面 —— 從他最熟的東西開始');
}

/* ── 🖍️ 情境解說的螢光筆 ─────────────────────────
   ★ 為什麼要畫
     情境是一段純文字，而學生讀純文字時眼睛是滑過去的。
     畫起來的那一句，是「這一關真正在講的事」。
   ⚠️ 一段最多兩三處。畫太多等於沒畫 ——
      學生會直接略過所有黃色的東西。
   ⚠️ 不可以畫在答案上（例如「右轉 90 度」），那等於把解法圈給他看。 */
section('🖍️ 情境解說的重點提示');
{
  const x = {};
  new Function('window', fs.readFileSync(path.join(root, '11502', 'content', 'blocks.js'), 'utf8'))(x);
  const count = t => (String(t).match(/class="hl"/g) || []).length;
  ['4-2-1','4-2-2','4-2-3'].forEach(id => {
    const sc = x.BLOCK_LEVELS[id].scene;
    const n = count(sc.why) + count(JSON.stringify(sc.shots || []));
    ok(n >= 1, id + ' 的情境有畫重點（' + n + ' 處）');
    ok(n <= 4, '   ' + id + ' 沒有畫太多（' + n + ' 處）—— 畫太多等於沒畫');
    /* 螢光筆裡面不可以是積木答案 */
    const marked = (sc.why + JSON.stringify(sc.shots || []))
      .match(/class="hl">([^<]*)</g) || [];
    ok(!marked.some(m => /右轉 90|重複 4 次|移動 30 點|移動 60 點/.test(m)),
       '   ★ ' + id + ' 沒有把積木答案圈起來');
  });
}
{
  /* ★ 樣式只能有一份。兩份會慢慢長得不一樣，而且沒有人會發現是哪一天開始的。 */
  const theme = fs.readFileSync(path.join(root, 'shared', 'theme.css'), 'utf8');
  ok(/\.hl\s*\{/.test(theme), '螢光筆的樣式在 shared/theme.css');
  ok(!/^\s*\.hl\{/m.test(levelSrc), '★ 關卡頁不要再自己寫一份 .hl');
  ok(/theme\.css/.test(levelSrc), '   而且關卡頁真的載了 theme.css');
}

/* ── ★ 08 範本的規矩，每一關都要守 ─────────────────
   （見 shared/docs/08_關卡製作範本.md）

   ⚠️ 2026-08-11 之前這一段只檢查 4-2-1。
      結果是：4-2-2 的八問裡有七問沒有選擇題（貼提示就通關）、
      六問連 keys 都沒有（AI 引導掛不上去）、
      收尾的寫作題沒有 keys（只剩字數，亂打十五個字就過）——
      **測試全綠**，因為它只看範本那一關。
      範本守得再好，沒有人照著做也沒有用。

   ★ 「上線中」的定義：有 scene ＋ quiz ＋ goal 三樣。
     這不是名單，是資料自己說了算 —— 新關卡一寫完就自動被納入檢查，
     不必記得回來加名字（會忘的那一步就是漏洞會長出來的地方）。
     還在寫的關卡（例如 6-1-1 只有 analysis）印一行提醒，不算失敗。 */
section('★ 08 範本的規矩：每一關都要守');
{
  const x = {};
  new Function('window', fs.readFileSync(path.join(root, '11502', 'content', 'blocks.js'), 'utf8'))(x);
  const ALL = x.BLOCK_LEVELS;
  const live = Object.keys(ALL).filter(id => ALL[id].scene && ALL[id].quiz && ALL[id].goal);
  const wip = Object.keys(ALL).filter(id => live.indexOf(id) < 0);

  ok(live.indexOf('4-2-1') >= 0 && live.indexOf('4-2-2') >= 0,
     '上線中的關卡：' + live.join('、'));
  if (wip.length) console.log('     （還在寫，先不檢查：' + wip.join('、') + '）');

  ok(ALL['4-2-1'].combo === true, '第 1 關開著套餐工廠');

  const len = t => String(t).replace(/[\s，。、？！]/g, '').length;
  const bad = { keys: [], hint: [], ask: [], pick: [], opt: [], len: [] };

  live.forEach(id => {
    const a = ALL[id].analysis;
    if (!a) return;                       // 4-2-3 課本用推導，本來就沒有問題分析
    a.qs.forEach((q, i) => {
      const at = id + ' 第' + (i + 1) + '問';
      /* ★ 每一問都要有 keys —— 沒有的話「問問看」掛不上去，
         因為 AI 不知道要往哪個方向引導。 */
      if (!(q.keys || []).length) bad.keys.push(at);
      if (!q.hint || q.hint.length <= 10) bad.hint.push(at);
      /* ★ 要嘛有圈選題，要嘛有 3 題以上可以抽。
         都沒有就退回「寫一句」，而那**擋不住把提示貼上來**。 */
      if (!q.pick && (q.asks || []).length < 3) bad.ask.push(at);
      (q.asks || []).forEach((k, j) => {
        const w = at + '第' + (j + 1) + '題';
        if (k.options.length !== 4 || !k.why) bad.opt.push(w);
        /* ★ 選項的**長度**不可以出賣答案。
           ⚠️ 第一版每一題的正解都是描述最詳細、字最多的那一個 ——
              學生用「選最長的」就能過關，那和瞎猜沒差多少，
              而且他學到的是「猜題技巧」不是這一關的概念。
           ⇒ 兩條：四個選項字數差 ≤ 4；正解不可以比別人長 2 字以上。
           ⚠️ 這只擋得住「最明顯的那種洩題」。真正要靠的還是
              「錯的選項要是像樣的誤解」—— 那沒辦法自動測，只能自己念一遍。 */
        const L = k.options.map(len);
        const spread = Math.max(...L) - Math.min(...L);
        const lead = L[k.answer] - Math.max(...L.filter((_, y) => y !== k.answer));
        if (spread > 4) bad.len.push(w + ' 字數差 ' + spread);
        if (lead >= 2) bad.len.push(w + ' 正解長 ' + lead + ' 字');
      });
    });
    /* ⚠️ 一整關只放一題圈選 —— 每一問都要圈會變成問卷。 */
    if (a.qs.filter(q => q.pick).length !== 1) bad.pick.push(id);
  });

  const say = (arr, label) => ok(arr.length === 0, label + (arr.length ? '　←　' + arr.join('、') : ''));
  say(bad.keys, '★ 每一問都有 keys（沒有的話 AI 引導掛不上去）');
  say(bad.hint, '   每一問都有提示');
  say(bad.ask, '★ 每一問有圈選題或 3 題以上可以抽 —— 都沒有就退回「寫一句」，而那擋不住貼提示');
  say(bad.pick, '★ 一整關只放一題圈選');
  say(bad.opt, '   每題判斷題四個選項，而且說得出「為什麼是它」');
  say(bad.len, '★ 選項長度不出賣答案（字數差 ≤4、正解沒有明顯較長）');

  /* 收尾的寫作題。⚠️ 沒有 keys 的話它只剩字數，亂打十五個字就通關。 */
  live.forEach(id => {
    const a = ALL[id].analysis;
    if (!a) return;
    ok(a.write && a.write.keys && a.write.hintText && a.write.sample,
       '★ ' + id + ' 收尾的寫作題有 keys／hintText／sample');
    /* ⚠️ hintText 只能講方向，不可以把 keys 的名稱寫進去 —— 那就是答案。 */
    ok(!(a.write.keys || []).some(g => a.write.hintText.indexOf(g.name) >= 0),
       '   ' + id + ' 的 hintText 沒有把 keys 的名稱寫出來（那就是答案，貼上去就過了）');
  });

  const lv = ALL['4-2-1'];
  const a = lv.analysis;
  ok(!!lv.task && !!lv.scene && !!lv.analysis && !!lv.quiz && !!lv.goal,
     '範本 4-2-1 七個步驟的資料都在（task／scene／analysis／quiz／goal）');

  ok((lv.quiz || []).length >= 6, '概念檢測題庫 ' + lv.quiz.length + ' 題（抽 5，建議 6 題以上）');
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

  ok((lv.tips || []).length >= 3, '有給老師的提示（tips）');

  const doc = fs.readFileSync(path.join(root, 'shared', 'docs', '08_關卡製作範本.md'), 'utf8');
  ok(/4-2-1/.test(doc) && /檢查清單/.test(doc),
     '★ 範本文件存在，而且指名 4-2-1 是那個範本');
  ok(/亂按、亂貼、貼提示/.test(doc),
     '   最後一條是「自己扮演一次想混過去的學生」—— 前幾輪的洞全是這樣發現的');
}

section('闖關地圖那一頁');
ok(/level\.html\?unit=/.test(mapSrc), '卡片連到 level.html');
ok(!/grader-frame|pre-box/.test(mapSrc), '★ 上傳區與思考關卡已經搬走，不要兩邊各一份');
ok(/const tag = open \? 'a' : 'article'/.test(mapSrc), '只有開放的關卡才是連結');
ok(/window\.applyProgress/.test(levelSrc) && /applyProgress = function/.test(levelSrc),
   '★ applyProgress 要有定義 —— 只呼叫不定義的話，每一關都會停在「只開第 1 關」');
ok(/只有 ① 的話等於沒鎖/.test(mapSrc), '   註解要講明「不畫連結」不是鎖');

section('⏱️ 純閱讀的步驟要停留 30 秒');
{
  const w = level('4-2-1');
  const go = w.document.getElementById('go');
  ok(!!go, '情境解說有「往下走」的按鈕');
  ok(go.disabled === true, '★ 一進來按鈕是鎖著的 —— 沒有判定條件的步驟，按一下就過去等於沒讀');
  ok(/\（\d+\）/.test(go.textContent),
     '   按鈕上看得到秒數（' + go.textContent.trim() + '）');
  /* ★ 只給數字，不要解釋規則。
     「這一段沒有題目所以請讀 30 秒」讀起來像在說「我知道你不會讀」，
     而且那句話本身就佔掉了要讀的注意力。 */
  ok(!w.document.getElementById('holdmsg'),
     '★ 不對學生解釋「為什麼要等」—— 只顯示秒數');
  /* ⚠️ 釘「畫面上沒有」，不是「原始碼裡不准提」——
     註解正是在說明為什麼不給學生看，把註解也一起禁掉是搞錯對象。 */
  ok(!/至少讀 |切到別的分頁或視窗，倒數會停下來/.test(
       levelSrc.replace(/\/\*[\s\S]*?\*\//g, '')),
     '   而且註解以外的地方（真的會顯示的字串）也沒有那種說明');
  /* ★ 按不下去就是按不下去：把 disabled 的按鈕點下去不可以前進。 */
  go.dispatchEvent(new w.Event('click'));
  ok(w.document.querySelectorAll('.stp')[0].className.indexOf('stp-now') >= 0,
     '★ 硬按也不會跳到下一步');
}
ok(/HOLD_STEPS = \[10, 20, 30\]/.test(levelSrc), '停留 10 → 20 → 30 秒（老師 2026-11-20：看今天拼圖沒拼對幾次）');
{
  /* ★ 規則本身在 shared/readhold.js（readhold.test.js 顧），
     這裡只釘「這一頁真的有接上去、而且沒有自己再判一次」。
     ⚠️ 自己再判一次正是這次出事的原因：11501 和 11502 各寫一套，
        兩邊各自對一半、各自錯一半，而且沒有人會發現。 */
  const code = levelSrc.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/[^\n]*/gm, ' ');
  ok(/readhold\.js/.test(levelSrc), '★ 有載入 shared/readhold.js');
  ok(/READHOLD\.start\(/.test(code), '   而且真的用它，不是自己另寫一個計時器');
  ok(!/visibilityState|hasFocus|setInterval/.test(code),
     '★ 這一頁不可以自己再判一次「有沒有在讀」—— 兩份規則一定會走鐘');
  /* 沒載到就放行：少讀 30 秒的代價遠小於整節課卡在一個不會動的按鈕前面 */
  ok(/!window\.READHOLD/.test(code),
     '★ 沒載到 readhold.js 要直接放行，不是把學生鎖死');
}
{
  const hold = levelSrc.slice(levelSrc.indexOf('function nextBtn'), levelSrc.indexOf('function draw'));
  /* 畫面文字歸這一頁管：11502 只給數字，11501 講得詳細，
     那是兩邊刻意的選擇。但「重來」兩邊都要說出口。 */
  ok(/暫停/.test(hold), '短暫離開只是暫停（通知、輸入法、被老師叫一下）');
  ok(/離開太久/.test(hold),
     '★ 重來要說出口 —— 秒數自己跳回 30 而沒有說明，看起來就是系統壞了');
}
{
  /* ★ 已經通關的關卡回來查資料，不該再被鎖 30 秒。
     強制停留是為了「第一次別亂點」，不是懲罰。
     這一條原本只有 11501 有（readSecondsFor），11502 漏掉。 */
  const w = level('4-2-1', { '4-2-1': 3 });
  const go = w.document.getElementById('go');
  ok(go && go.disabled === false,
     '★ 已經拿到作品星的關卡 → 不必再等（回來查資料被鎖 30 秒只會讓人覺得在找麻煩）');
  ok(!/（\d+）|暫停/.test(go.textContent),
     '   按鈕直接是可以按的（' + go.textContent.trim() + '）');
}
{
  /* ★ 2026-11-20 老師：閱讀時間看「這一關今天程式拼圖沒拼對幾次」—— 0 次 10 秒、1 次 20 秒、2 次以上 30 秒。
     以日期記在資料庫，重開視窗不會變回 10 秒；隔天重新從 10 秒算。 */
  section('⏱️ 閱讀時間 10 → 20 → 30 秒（老師 2026-11-20）');
  const d = new Date(), today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const at = (rf) => {
    const w = level('4-2-1');
    w.applyReadFails(rf); w.applyProgress({}, {});
    return { w, txt: w.document.getElementById('go').textContent, foot: w.document.getElementById('foot').textContent };
  };
  ok(/（10）/.test(at({}).txt), '★ 今天第一次 ⇒ 10 秒（' + at({}).txt.trim() + '）');
  ok(!/沒拼對/.test(at({}).foot), '   沒錯過就不多講話');
  const one = at({ [today]: { '4-2-1': 1 } });
  ok(/（20）/.test(one.txt), '★ 今天拼圖沒拼對 1 次 ⇒ 20 秒');
  ok(/沒拼對 1 次/.test(one.foot) && /明天會重新從 10 秒算/.test(one.foot), '   講清楚為什麼變長、明天會恢復');
  ok(/（30）/.test(at({ [today]: { '4-2-1': 2 } }).txt) && /（30）/.test(at({ [today]: { '4-2-1': 9 } }).txt), '★ 2 次以上 ⇒ 30 秒（不再往上加）');
  ok(/（10）/.test(at({ '2000-01-01': { '4-2-1': 5 } }).txt), '★ 不是今天的次數不算 ⇒ 隔天從 10 秒');
  ok(/（10）/.test(at({ [today]: { '4-2-2': 5 } }).txt), '別關的次數不影響這一關');
  /* 拼圖沒拼對 ⇒ +1 並存進資料庫 */
  const w = level('4-2-1'); const saved = [];
  w.saveReadFails = (day, units) => saved.push([day, units]);
  w.eval('simWrong("4-2-1"); simWrong("4-2-1");');
  ok(saved.length === 2 && saved[1][0] === today && saved[1][1]['4-2-1'] === 2, '★ 每沒拼對一次 +1，以今天的日期存進資料庫');
  ok(/onWrong: \(\) => simWrong\(unit\.id\)/.test(levelSrc), '程式拼圖接上 onWrong');
  ok(/mergeFields: \['modules\.scratch\.readFails'\]/.test(levelSrc), '★ 只換掉 readFails 這一格（作品星那幾格不碰）');
  ok(/applyReadFails\([\s\S]{0,80}\)[\s\S]{0,420}applyProgress\(/.test(levelSrc), '讀進度時先交次數再重畫');
  const blk = fs.readFileSync(path.join(root, 'shared', 'blocks.js'), 'utf8');
  const chk = blk.slice(blk.indexOf('function check()'), blk.indexOf('function diffHint'));
  ok(/diffHint\(got, best\)\);\s*[\s\S]{0,300}if \(!passed && opts\.onWrong\) opts\.onWrong/.test(chk), '★ 積木模組：判定沒拼對才通知（空的程式區、已經拼對過的不算）');
  ok(chk.indexOf('程式區還是空的') < chk.indexOf('opts.onWrong'), '   空的程式區在前面就回去了，不會算一次');
}
ok(/function render\(\) \{\s*\n?\s*stopHold\(\)/.test(levelSrc),
   '★ render 一開始就清掉計時器 —— 不清的話倒數會愈跳愈快，而且看不出原因');
ok(/onFail:[\s\S]{0,300}held = \{\}/.test(levelSrc),
   '★ 概念檢測沒過退回第 1 步時，停留要重新算 —— 按一下就滑過去等於沒有退回');
{
  /* 有判定條件的步驟不必再加時間 —— 那是雙重處罰。 */
  const draw = levelSrc.slice(levelSrc.indexOf('function draw'));
  ok(!/BLOCKS\.mount[\s\S]{0,400}nextBtn\([^)]*true/.test(draw),
     '★ 程式拼圖不加停留 —— 它本來就要拼對才過得去');
}

/* ── 📍 記錄點 ─────────────────────────────────────
   ★ 為什麼要有
     這一關有六步，走完十幾分鐘。當機、按到關閉、下課先關機 ——
     任何一件事發生，學生就得整關重跑。而重跑第二次他不會更認真讀，
     只會更快亂點過去。
   ⚠️ 存不進去**不可以擋闖關**。11502 的進度在 2027-02-01 之前
      只有測試帳號寫得進去，規則沒發布的話連測試帳號也會被擋 ——
      那時候學生照樣要走得完這一關。 */
section('📍 記錄點：重進來可以接回上次那一步');
{
  const w = level('4-2-1');
  /* 第 4 個參數就是記錄點。走真正的入口，不要偷改內部變數。 */
  w.applyProgress({}, {}, {}, { '4-2-1': 3 });
  const now = [...w.document.querySelectorAll('.stp')]
    .findIndex(b => b.className.indexOf('stp-now') >= 0);
  ok(now === 3, '★ 上次做完 3 步 → 這次從第 4 步開始（現在在第 ' + (now + 1) + ' 步）');
  const t = w.document.getElementById('app').textContent;
  ok(/上次做到/.test(t),
     '★ 而且要講一聲 —— 沒說就把人丟到第 4 步，學生會以為系統壞了');
  const back = w.document.getElementById('fromTop');
  ok(!!back, '★ 留得回第 1 步（想重看的通常是認真的那一個）');
  back.dispatchEvent(new w.Event('click', { bubbles: true }));
  const now2 = [...w.document.querySelectorAll('.stp')]
    .findIndex(b => b.className.indexOf('stp-now') >= 0);
  ok(now2 === 0, '   按下去真的回得去（現在在第 ' + (now2 + 1) + ' 步）');
  ok(!/上次做到/.test(w.document.getElementById('app').textContent),
     '   回去之後那句提示就收起來，不要一直掛著');
}
{
  const w = level('4-2-1');
  w.applyProgress({}, {}, {}, {});
  ok(!/上次做到/.test(w.document.getElementById('app').textContent),
     '第一次進來不顯示記錄點的提示');
}
{
  /* ⚠️ 七個地方要前進。各寫一次的話，漏掉的那一個不會有任何症狀 ——
     學生當下走得過去，只是那一步沒被記下來。 */
  const body = levelSrc.replace(/\/\*[\s\S]*?\*\//g, ' ');
  ok(!/at\+\+/.test(body.replace(/function advance[\s\S]*?\n\}/, '')),
     '★ 只有 advance() 一個地方會往前走 —— 前進和存記錄點不可以分開寫');
  ok(/saveStep/.test(body) && /window\.saveStep/.test(body),
     '   advance() 會存記錄點，而且用 window. 前綴（少寫過五次，每次都整頁掛掉）');
  ok(/n <= cur/.test(levelSrc),
     '★ 記錄點只往前不往後 —— 學生點回第 3 步再看一次，不該把紀錄退回去');
  ok(/console\.warn\('記錄點沒存成功/.test(levelSrc),
     '★ 存不進去只記在主控台，不擋闖關（規則還沒發布的期間會一直失敗）');
}

section('📐 版面：步驟多了也不可以被切掉');
{
  /* ⚠️ 步驟從五個長到七個之後，原本的 max-w-3xl 放不下 ——
     而且步驟列是 overflow-x:auto，最後一個會被切掉一半。
     ★ 捲動比「切掉」更糟的地方在於：沒有捲軸提示，
       學生不會知道右邊還有東西，他看到的只是一個壞掉的畫面。 */
  ok(/flex-wrap:wrap/.test(levelSrc.slice(levelSrc.indexOf('.steps-bar{'), levelSrc.indexOf('.stp{'))),
     '★ 步驟列會換行，不靠橫向捲動');
  ok(!/overflow-x:auto/.test(levelSrc), '   不要再用捲動的版本');
  /* ★ 步驟列要包成一張滿版卡片。
     只是一排 chip 的話寬度跟著內容走，和底下滿版的白卡一比
     就變成「上面短、下面長」，看起來像跑版。 */
  ok(/\.steps-bar\{[^}]*background:#fff/.test(levelSrc.replace(/\s+/g, '')) ||
     /steps-bar\{[\s\S]{0,200}background:#fff/.test(levelSrc),
     '★ 步驟列是一張滿版卡片 —— 和底下的內容對齊同一條邊');
  /* ★ 釘的是「兩頁同寬」，不是「一定要某個數字」——
     從地圖點進關卡會「跳一下」的話，看起來像兩個網站。 */
  const wOf = src => (src.match(/<main class="(max-w-\w+)/) || [])[1];
  ok(wOf(levelSrc) && wOf(levelSrc) === wOf(mapSrc),
     '★ 關卡頁和闖關地圖同寬（都是 ' + wOf(levelSrc) + '）—— 不同寬會像兩個網站');
  /* ★ 2026-12-23 程式拼圖那一步加寬（老師）：只有電腦、只有那一步；標題和其他步驟照舊同寬。 */
  {
    const css = levelSrc.slice(0, levelSrc.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g, '');
    const wide = css.split('@media').filter(x => /wide-puz/.test(x));
    ok(wide.length === 2 && wide.every(x => /^\s*\(min-width:1200px\)/.test(x)), '★★ 加寬只在 1200px 以上（平板、手機不動）');
    ok(/#body\{[^}]*margin-left:calc/.test(wide[0]) && !/transform/.test(wide[0]), '★ 用 margin 置中（transform 會和進場動畫打架，畫面跑出右邊）');
    ok(/classList\.toggle\('wide-puz', s\.key === 'blocks' \|\| s\.key === 'puzzle'\)/.test(levelSrc) && /classList\.remove\('wide-puz'\)/.test(levelSrc),
       '★★ 只有「程式拼圖」加寬，換步驟就恢復');
  }
  ok(!/作品星只有這裡拿得到|批改完才會開下一關/.test(levelSrc.replace(/\/\*[\s\S]*?\*\//g, '')),
     '★★ 實作測試不可以再說「上傳批改完才開下一關」—— 拼圖拼對就通關了，上傳是加分');
  ok(/@media \(max-width:520px\)/.test(levelSrc),
     '   手機上縮小字和內距 —— 一列塞得下比較多個');
}

section('🍔 套餐工廠只掛在第 1 關');
{
  const s2 = stepsOf(level('4-2-2', { '4-2-1': 3 }));
  ok(s2.every(x => x.indexOf('套餐工廠') < 0),
     '★ 第 2 關沒有套餐（' + s2.join(' ') + '）—— 它教的是參數，再玩一次同樣的東西只是過場');
}

/* ★ 真的讓時間走一次。
   前面那些都是「有沒有寫這段程式」，這一條測的是「它會不會動」——
   而 2026-08-10 的教訓正是：倒數看起來寫好了，實際上一秒都沒走
   （判 document.hidden，而 jsdom 的 visibilityState 預設是 'prerender'）。
   ⚠️ 症狀是「還要 30 秒」停在畫面上不動，沒有任何錯誤訊息，
      學生就永遠進不了下一步。**結構測試抓不到這種 bug。** */
(async () => {
  section('⏱️ 倒數真的會走（把 30 秒換成 2 秒跑一次）');
  const w = level('4-2-1', null, src => src.replace('HOLD_STEPS = [10, 20, 30]', 'HOLD_STEPS = [2, 2, 2]'));
  const go = () => w.document.getElementById('go');
  ok(go().disabled === true, '一開始鎖著');
  await new Promise(r => setTimeout(r, 1200));
  ok(/（1）/.test(go().textContent), '★ 一秒之後真的少一秒（' + go().textContent.trim() + '）');
  await new Promise(r => setTimeout(r, 1500));
  ok(go().disabled === false, '★ 時間到就解鎖');
  ok(!/（\d+）|暫停/.test(go().textContent),
     '   而且按鈕文字要變回正常（' + go().textContent.trim() + '）');
  go().dispatchEvent(new w.Event('click'));
  const nowStep = [...w.document.querySelectorAll('.stp')]
    .find(b => b.className.indexOf('stp-now') >= 0).textContent.replace(/\s+/g, '');
  ok(nowStep.indexOf('情境解說') < 0, '★ 解鎖之後按下去真的會前進（現在在「' + nowStep + '」）');

  /* ★ 上面這一段順便證明了一條退路：jsdom 的 document.hasFocus()
     從頭到尾回 false，秒數照樣走完了 ——
     也就是「這個環境報不出焦點時，不准拿失焦當作離開」有生效。
     那一條寫錯的話，倒數會永遠停在原地，而畫面上只有一個不動的
     「（暫停）」，沒有任何錯誤訊息。 */

  /* 焦點真的接上去了沒。
     ⚠️ 完整的行為（寬限期、重算、保險絲）在 readhold.test.js ——
        那些是規則，規則只有一份，不要在兩邊各測一次。
        這裡只確認「這一頁真的把規則接上了」。 */
  section('🪟 並列視窗：焦點跑掉這一頁也停得下來');
  {
    const w2 = level('4-2-1', null, src => src.replace('HOLD_STEPS = [10, 20, 30]', 'HOLD_STEPS = [20, 20, 20]'));
    const b = () => w2.document.getElementById('go').textContent;
    let focus = true;
    w2.document.hasFocus = () => focus;      // 這一下讓 sawFocus 閂起來
    await new Promise(r => setTimeout(r, 1200));
    ok(/（19|18）/.test(b()), '有焦點時正常倒數（' + b().trim() + '）');
    /* 視窗還看得見（visibilityState 仍是 'visible'），只是焦點跑掉 ——
       這正是「並排兩個視窗、在另一邊做事」的樣子。 */
    focus = false;
    await new Promise(r => setTimeout(r, 1200));
    ok(/暫停/.test(b()),
       '★ 頁面看得見但焦點在別的視窗 → 停（' + b().trim() + '）');
  }

  /* ── ★ 每一關的情境要用課本自己的生活案例 ─────────────
     ⚠️ 2026-08-12 抓到三處：
          第 6 關的選擇排序我寫「整理書箱」—— 課本是撲克牌理牌方法一
          第 9 關的二元搜尋我寫「猜數字」—— 課本是交換禮物方法二
          第 8 關漏了課本 6-3 的開場（大賣場找用品、排隊人龍找朋友）
        三個都不算錯，但**不是學生手上那本書寫的**。
     ★ 為什麼要緊
       學生讀課本、也看這個網站。兩邊各講各的比喻，
       他會以為那是兩件事，而不是同一件事的兩種說法。
       ⚠️ 尤其第 6、7 關和第 8、9 關 —— 課本刻意用**同一個情境**
          示範兩種方法（同一副撲克牌、同一場交換禮物），差別才看得出來。
          換掉其中一個，那個對照就沒了。 */
  console.log('\n── ★ 情境有沒有用到課本的生活案例 ──');
  {
    const V = new JSDOM('<!DOCTYPE html><body></body>', { pretendToBeVisual: true }).window;
    const g = global.window, gd = global.document;
    global.window = V; global.document = V.document;
    ['shared/sortlab.js', 'shared/searchlab.js', 'shared/logiclab.js',
     'shared/blocks.js', '11502/content/blocks.js']
      .forEach(f => V.eval(fs.readFileSync(path.join(root, f), 'utf8')));
    const LV = V.BLOCK_LEVELS;

    /* 這一關「自己的」文字＝關卡資料 ＋ 它自己那一個實驗室的說明。
       ⚠️ 不可以把三支實驗室的文案混在一起比 ——
          那會讓別關的例子算到這一關頭上（我第一版就是這樣，白高興一場）。 */
    const textOf = id => {
      const lv = LV[id];
      let t = JSON.stringify(lv);
      /* 2026-12-17：lv.lab 可以是陣列（第 4、7、10 關掛兩個）—— 每一個都要算進來 */
      [].concat(lv.lab || []).forEach(l => {
        const m = l.kind === 'sort' ? V.SORTLAB
                : l.kind === 'search' ? V.SEARCHLAB : l.kind === 'logic' ? V.LOGICLAB : null;
        const info = m && m.INFO && m.INFO[l.mode];
        if (info) t += JSON.stringify(info);
        if (l.kind === 'logic') t += JSON.stringify(m.FORMS);
        if (l.trace && V.SORTLAB.TRACE_CODE) t += JSON.stringify(V.SORTLAB.TRACE_CODE);
      });
      return t;
    };

    const ANCHOR = {
      '4-2-1': [['校務行政系統', '課本 4-1 校務行政系統'],
                ['電腦主機', '課本 4-1 電腦主機'],
                ['七上|繪圖篇|巢狀', '課本 4-2 先備知識（七上繪圖篇）']],
      '4-2-2': [['汽車|傳動', '課本 4-2-2 汽車傳動模式']],
      '4-2-3': [['360', '課本補充：外角 360÷邊數'], ['正六邊形', '課本的三種圖形']],
      '4-3-1': [['草原', '課本 4-3 草原背景'], ['分身', '課本 4-3 分身'],
                ['顏色|嘴巴', '課本 p.157 用嘴巴的顏色判定']],
      '6-1-1': [['身高', '課本 6-2 依身高排座位'],
                ['座號|考卷|聯絡簿|叫號', '課本 6-2 教學叮嚀（收考卷／叫號）']],
      '6-2-1': [['理牌|撲克|牌', '★課本 6-2 生活案例：理牌方法一']],
      '6-2-2': [['理牌|撲克|牌', '★課本 6-2 生活案例：理牌方法二']],
      '6-3-1': [['交換禮物|紙牌', '★課本 6-3 生活案例：方法一（依座號比）'],
                ['大賣場|人龍|排隊', '課本 6-3 開場（大賣場／排隊人龍）']],
      '6-3-2': [['交換禮物|中間位置', '★課本 6-3 生活案例：方法二（說中間的數字）'],
                ['猜數字', '課本 6-3 補充資源：猜數字']],
      '6-3-3': [['1000|1024', '課本 p.203 資料量暴增']]
    };
    let gaps = 0;
    Object.keys(ANCHOR).forEach(id => {
      const t = textOf(id);
      ANCHOR[id].forEach(([re, name]) => {
        const hit = new RegExp(re).test(t);
        if (!hit) gaps++;
        ok(hit, (name[0] === '★' ? '★ ' : '   ') + id + ' 用到「' + name.replace('★', '') + '」');
      });
    });
    ok(gaps === 0, '★ 十關的情境都對得回課本');

    /* ★★ 課本刻意用同一個情境示範兩種方法 —— 那個對照不能斷。 */
    ok(/理牌|撲克|牌/.test(textOf('6-2-1')) && /理牌|撲克|牌/.test(textOf('6-2-2')),
       '★★ 第 6、7 關用**同一副撲克牌**（課本就是這樣示範兩種理牌方法的）');
    ok(/交換禮物/.test(textOf('6-3-1')) && /交換禮物/.test(textOf('6-3-2')),
       '★★ 第 8、9 關用**同一場交換禮物**（課本的方法一與方法二）');
    global.window = g; global.document = gd;
  }

  console.log('\n（含套餐與倒數）通過 ' + pass + '／失敗 ' + fail);
  process.exit(fail ? 1 : 0);
})();
