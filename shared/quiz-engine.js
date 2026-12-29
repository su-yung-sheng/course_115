/* =====================================================================
   章節測驗引擎（版型單一來源）
   ---------------------------------------------------------------------
   這支負責「長什麼樣子」與「怎麼跑」，完全不含任何課程內容。
   內容一律由 content/*.js 提供 window.QUIZ_CONTENT。

   用法（頁面外殼只要三行）：
     <script src="content/ethics.js"></script>        內容資料
     <script src="shared/quiz-engine.js"></script>    版型與流程（本檔）
     <script type="module" src="shared/quiz-firebase.js"></script>  資料庫接線

   ★ 這裡就是正本，改這裡就好。
     ⚠️ 這幾行本來寫著「請改 _shared/quiz-engine.js 再執行 sync_shared.py」——
        那是 2026-07 併成單一 repo **之前**的做法，那支檔案和那個腳本都已經不存在。
        照著做的話會去改一個不存在的檔案，然後以為改好了（見 docs/01 §3）。

   ⚠️ 本檔刻意寫成「一般 script」而非 module：
      module 會被延後執行，已登入的學生會先看到空白畫面再跳章節頁。
      一般 script 解析到就執行，畫面不會閃。
   ===================================================================== */
(function () {
  'use strict';

  var C = window.QUIZ_CONTENT;
  if (!C) { console.error('[quiz-engine] 找不到 window.QUIZ_CONTENT，請先載入內容資料檔'); return; }

  /* ★★ 讀完就把它從 window 上拿掉（老師 2026-08-17 問「還有什麼漏洞」）。
     ⚠️ 原本題庫掛在全域，學生在 Console 打一行 `QUIZ_CONTENT`，
        370 題一次全部帶走 —— 擋複製擋的是一題一題，這裡是整批。
     ★ 拿掉之後題目只活在這個閉包裡，Console 讀不到。
     ⚠️ 但這**不是**把題庫藏起來了：content/*.js 本身還是公開的檔案，
        view-source 或直接開 GitHub 都拿得到（repo 是公開的）。
        這一步擋的是「在考試當下順手一行帶走」，不是「拿不到題庫」。
     ⚠️ quiz-firebase.js 是 module，會在這支之後才執行 ——
        它只用 window.QUIZ 檢查引擎在不在，不讀 QUIZ_CONTENT（已確認）。 */
  try { delete window.QUIZ_CONTENT; }
  catch (e) { window.QUIZ_CONTENT = undefined; }

  /* 答錯時的「想一想」提示（老師 2026-10-08）：content/*.hints.js 提供
     window.QUIZ_HINTS = { 題幹原文: 提示 }。沒有這個檔 ＝ 和以前一模一樣。
     ⚠️ 讀完一樣從 window 拿掉（理由同上：不要讓 Console 一行就整批帶走）。 */
  var HINTS = window.QUIZ_HINTS || {};
  try { delete window.QUIZ_HINTS; } catch (e) { window.QUIZ_HINTS = undefined; }
  function hintFor(item) {
    /* 段落題庫的題目自己帶著提示 h（11-06：整章挑戰改用新題庫，答錯只給「想一想」） */
    var h = item && typeof item.h === 'string' ? item.h
          : (item && Object.prototype.hasOwnProperty.call(HINTS, item.q) ? HINTS[item.q] : '');
    return typeof h === 'string' ? h.trim() : '';
  }

  /* ── 段落閱讀模式（老師 2026-11-06）─────────────────────────
     「資訊倫理的題目能調整為先閱讀課本段落，再出題？答錯後說明為什麼以加強理解」
     ★ content/*.read.js 提供 window.QUIZ_READ = { target, sections: { 小節id: { src, paras: [
         { title, text: [課本原文段落…], qs: [ { q, options, a, x } ] } ] } } }
       由 shared/tools/build-read.js 從不進 repo 的原稿產生（a＝答案雜湊、x＝用正解加密的說明）。
     ★ 流程：讀一段 → 這一段連續答對幾題 → 讀下一段 … 全部段落走完 ＝ 通關（每節共連對 10 題，見下方 readNeed）。
       答錯 ⇒ 公布正解＋理由（同樣 10 秒閱讀、2 秒後可跳過）⇒ 換同一段的另一題。
       這一段的題目都考過了 ⇒ 回到這一段課文再讀一次，再換一組。
     ★ 老師 11-06：「原來的作答時失焦原則與其他防弊規則要保留，只有調整作答形式」——
       遮罩、離開就換題（換同一段的另一題）、攔複製、作答速度紀錄、容錯 20 題的警示單、
       答案雜湊，全部走原本的程式，這裡只換「出哪一題、什麼時候讀課文」。
     ★ 作答時可以按「📖 回頭看課文」對照（老師 11-06：「前面的形式比較好，有課本對照」）。
     ⚠️ 上線日期：config.js 的 READ_MODE_FROM（'2026-11-25'）。之前一律走舊的連對 10 題；
        網址加 ?preview=read 可以先預覽（給老師試做）。沒有段落資料的章節（整章挑戰、總整理）照舊。 */
  var READ = window.QUIZ_READ || null;
  try { delete window.QUIZ_READ; } catch (e) { window.QUIZ_READ = undefined; }
  /* ★ 通關條件（老師 11-06：「原來是連續答對 10 題，有沒有類似的難度設計？」）
       每一節一樣要「連對 10 題」，平均分到各段：5 段 → 每段 2 題、4 段 → 3/3/2/2、3 段 → 4/3/3。
       答錯 ⇒ 只有「這一段」的連對歸零（前面已經過的段落保留，不必重讀）。
       ⇒ 總題數和舊模式一樣至少 10 題，星等（答對率）門檻不用改，段落多寡也不會造成星等不公平。
       ⚠️ 第一版是「每段答對 2 題、答錯不歸零」：3 段的節只要 6 題，錯 1 題就掉到 2 星，
          而舊模式錯 1 題還是 3 星（至少 10/11）。 */
  function readTarget() { return (READ && READ.target) || TARGET; }
  /** 第 p 段要連續答對幾題 */
  function readNeed(p) {
    var N = rd.sec.paras.length, T = readTarget();
    return Math.max(1, Math.floor(T / N) + (p < T % N ? 1 : 0));
  }
  function readTotal() { var s = 0; for (var i = 0; i < rd.sec.paras.length; i++) s += readNeed(i); return s; }
  function readCounter() {
    var done = rd.got; for (var i = 0; i < rd.p; i++) done += readNeed(i);
    return '連對: ' + done + ' / ' + readTotal() + '（第 ' + (rd.p + 1) + ' / ' + rd.sec.paras.length + ' 段）';
  }
  /* 頁面有掛段落題庫、卻沒有載到（檔案 503／傳到一半斷掉）⇒ 不可以默默退回舊題庫（不用讀課文就能過），請他重新整理。
     平常 semester.js 的載入保護會先處理；這裡是第二道（檔案有來但內容不完整時，那一道看不出來）。2026-12-29 */
  function readBroken() {
    return !(READ && READ.sections) && readLive() && !!(document.querySelector && document.querySelector('script[src*=".read.js"]'));
  }
  function readPreview() {
    try { return new URLSearchParams(location.search).get('preview') === 'read'; } catch (e) { return false; }
  }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  /** 這一節要不要用段落閱讀模式 */
  /** 新題庫是否已上線（上線日到了，或預覽網址） */
  function readLive() {
    if (readPreview()) return true;
    var from = (window.CONFIG && window.CONFIG.READ_MODE_FROM) || '';
    return !!from && todayKey() >= from;
  }
  function readOn(id) {
    var sec = READ && READ.sections && READ.sections[id];
    if (!sec || !sec.paras || !sec.paras.length) return false;
    return readLive();
  }
  function readQuestions(id) {
    var sec = READ && READ.sections && READ.sections[id];
    return sec ? sec.paras.reduce(function (a, p) { return a.concat(p.qs || []); }, []) : [];
  }

  // ── 預設值：內容資料沒寫的就用這些 ────────────────────────
  var TARGET    = C.target   || 10;   // 目標連對題數
  var MAX_WRONG = C.maxWrong || 20;   // 容錯上限，超過就跳學習警示單
  /* ★ 每題倒數（老師 2026-11-06：「避免發呆，每題設定倒數 60 秒，原有計時保留，
       超過算答錯，連續兩次退回章節起點」；選「現在就生效」「只用在正式挑戰」「這次挑戰作廢、從頭開始」）
       ‧ 只在正式挑戰（舊的連對模式、段落閱讀模式都算）；記憶補給站不限時。
       ‧ 時間到 ＝ 答錯：扣容錯、連對歸零（段落模式：這一段歸零），一樣顯示答錯說明。
       ‧ 連續兩題時間到 ⇒ 這次挑戰作廢（不記成績），回到教材頁／第 1 段從頭開始。
       ‧ 中間有任何一題送出答案，連續次數就歸零。
       ‧ 原本的總計時照走；倒數只在「題目在畫面上」時跑——解釋畫面、課文段落、
         離開畫面被收走題目（離開就換題）時都停；回來換新題重新算 60 秒。
       ⚠️ 時間到「不」進逐題統計（QSTAT）：那不是答錯，是沒作答，算進去會把題目難度灌高。
          另外記在 behav.timeout，回報在 extra.timeout 給老師看。 */
  var Q_LIMIT   = C.questionSeconds || 60;
  var KEEP      = C.keepRecords || 3; // 每個章節保留幾筆闖關紀錄
  /* 通關後的重複練習（老師 2026-10-05：「通關後加入一個重複練習，每次十題，
     一樣採用失焦機制，幫助複習」；名稱老師選「🧠 記憶補給站」）。
     ★ 內容檔寫了 practice 才有（目前只有 11501），沒寫 ＝ 和以前一模一樣。 */
  /* ★ 10-05 第二版（老師）：入口改放在章節選單最下面（總整理下方）、明顯提示；
       從**已通關的章節**出題：答錯過的最多 5 題，其餘從答對過的任選；沒有錯題就全部任選。 */
  var PRACTICE  = C.practice ? { label: C.practice.label || '🧠 記憶補給站',
                                 size: C.practice.size || 10,
                                 weak: C.practice.weak || 5 } : null;
  var passedIds = [];   // 已通關（有星）的章節 id —— paintBadges 讀完進度後填

  /* ===================================================================
     色票：不用字串拼接組 class，避免 Tailwind CDN 掃不到而失效
     每個模組色都要在這裡登記一組，對照《設計規範》的模組代表色
     =================================================================== */
  var PALETTE = {
    pink:    { text:'text-pink-600',    textDark:'text-pink-700',    hover:'hover:text-pink-500',    bg:'bg-pink-600',    bgHover:'hover:bg-pink-700',    soft:'bg-pink-50',    softText:'text-pink-700',    softHover:'hover:bg-pink-600',    chip:'bg-pink-100 text-pink-700 border-pink-300',       border:'border-pink-500',    optHover:'hover:bg-pink-50 hover:border-pink-300',       optSel:['bg-pink-100','border-pink-500','text-pink-800'],       shadow:'shadow-pink-100' },
    indigo:  { text:'text-indigo-600',    textDark:'text-indigo-700',    hover:'hover:text-indigo-500',    bg:'bg-indigo-600',    bgHover:'hover:bg-indigo-700',    soft:'bg-indigo-50',    softText:'text-indigo-700',    softHover:'hover:bg-indigo-600',    chip:'bg-indigo-100 text-indigo-700 border-indigo-300',       border:'border-indigo-500',    optHover:'hover:bg-indigo-50 hover:border-indigo-300',       optSel:['bg-indigo-100','border-indigo-500','text-indigo-800'],       shadow:'shadow-indigo-100' },
    blue:    { text:'text-blue-600',    textDark:'text-blue-700',    hover:'hover:text-blue-500',    bg:'bg-blue-600',    bgHover:'hover:bg-blue-700',    soft:'bg-blue-50',    softText:'text-blue-700',    softHover:'hover:bg-blue-600',    chip:'bg-blue-100 text-blue-700 border-blue-300',       border:'border-blue-500',    optHover:'hover:bg-blue-50 hover:border-blue-300',       optSel:['bg-blue-100','border-blue-500','text-blue-800'],       shadow:'shadow-blue-100' },
    emerald: { text:'text-emerald-600', textDark:'text-emerald-700', hover:'hover:text-emerald-500', bg:'bg-emerald-600', bgHover:'hover:bg-emerald-700', soft:'bg-emerald-50', softText:'text-emerald-700', softHover:'hover:bg-emerald-600', chip:'bg-emerald-100 text-emerald-700 border-emerald-300', border:'border-emerald-500', optHover:'hover:bg-emerald-50 hover:border-emerald-300', optSel:['bg-emerald-100','border-emerald-500','text-emerald-800'], shadow:'shadow-emerald-100' },
    purple:  { text:'text-purple-600',  textDark:'text-purple-700',  hover:'hover:text-purple-500',  bg:'bg-purple-600',  bgHover:'hover:bg-purple-700',  soft:'bg-purple-50',  softText:'text-purple-700',  softHover:'hover:bg-purple-600',  chip:'bg-purple-100 text-purple-700 border-purple-300',   border:'border-purple-500',  optHover:'hover:bg-purple-50 hover:border-purple-300',   optSel:['bg-purple-100','border-purple-500','text-purple-800'],   shadow:'shadow-purple-100' },
    orange:  { text:'text-orange-600',  textDark:'text-orange-700',  hover:'hover:text-orange-500',  bg:'bg-orange-600',  bgHover:'hover:bg-orange-700',  soft:'bg-orange-50',  softText:'text-orange-700',  softHover:'hover:bg-orange-600',  chip:'bg-orange-100 text-orange-700 border-orange-300',   border:'border-orange-500',  optHover:'hover:bg-orange-50 hover:border-orange-300',   optSel:['bg-orange-100','border-orange-500','text-orange-800'],   shadow:'shadow-orange-100' },
    teal:    { text:'text-teal-600',    textDark:'text-teal-700',    hover:'hover:text-teal-500',    bg:'bg-teal-600',    bgHover:'hover:bg-teal-700',    soft:'bg-teal-50',    softText:'text-teal-700',    softHover:'hover:bg-teal-600',    chip:'bg-teal-100 text-teal-700 border-teal-300',       border:'border-teal-500',    optHover:'hover:bg-teal-50 hover:border-teal-300',       optSel:['bg-teal-100','border-teal-500','text-teal-800'],       shadow:'shadow-teal-100' }
  };
  var MAIN = PALETTE[C.color] || PALETTE.pink;   // 全站主色（登入頁、測驗頁、通關卡）
  function pal(name) { return PALETTE[name] || MAIN; }

  /* ===================================================================
     1. 樣式：版型的一部分，跟著引擎走，不放在各頁
     =================================================================== */
  var STYLE = ''
    + "@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700;900&display=swap');"
    + "body{font-family:'Noto Sans TC',sans-serif;background:linear-gradient(135deg,#f5f7fa 0%,#c3cfe2 100%);min-height:100vh}"
    + ".glass-card{background:rgba(255,255,255,.95);backdrop-filter:blur(10px);border-radius:1.5rem;box-shadow:0 15px 35px rgba(0,0,0,.1)}"
    + ".pass-card{background:#fff;border:4px solid #3b82f6;position:relative;overflow:hidden}"
    + ".pass-card::before{content:'通 關';position:absolute;top:30px;right:-40px;transform:rotate(45deg);background:#10b981;color:#fff;padding:8px 50px;font-weight:900;font-size:1rem;box-shadow:0 4px 6px rgba(0,0,0,.1);z-index:10}"
    + ".study-note-box{background:#fffdf5;border-left:6px solid #f59e0b}"
    /* ── 失焦遮罩與浮水印（老師 2026-08-17）────────────────────
       ⚠️⚠️ 先說清楚它**不能**做什麼：
         · PrintScreen 由作業系統直接複製畫面，網頁收不到任何事件
         · Win+Shift+S 是**先把畫面凍結成圖**才顯示選取介面 ——
           等瀏覽器收到失焦事件，那張圖早就拍好了
         ⇒ 這兩樣**擋不住瞬間截圖**。網路上教的「偵測 PrintScreen 就遮住」
           在 Win+Shift+S 面前是無效的，不要以為裝了就安全。
       ★ 它們真正擋到的是：
         · 遮罩：「一邊開著題目、一邊在旁邊視窗跟 AI 打字問答」——
           切走題目就沒了，要切回來重看
         · 浮水印：截圖會連班級座號一起拍進去（嚇阻＋可追溯）
       ⚠️ 浮水印一定要 pointer-events:none —— 不然它會吃掉選項的點擊，
          那就從「防作弊」變成「這題點不下去」。 */
    /* 從地圖直接打開某一節：進度讀完之前先不要露出選單（老師 2026-12-28：「會先顯示選單再快速跳到章節?」） */
    + "#chapter-screen.qz-opening>*{display:none!important}"
    + "#chapter-screen.qz-opening::before{content:attr(data-opening);display:block;text-align:center;"
    +   "padding:90px 16px;font-size:20px;font-weight:900;color:#475569}"
    /* ⚠️ 要用 clip：斜著的浮水印比卡片大，hidden 其實還捲得動 ——
         按鈕被捲進畫面時，卡片裡面會自己往下捲 20px，標題和計時被切掉一半。 */
    + "#quiz-screen{position:relative;overflow:hidden;overflow:clip}"
    + ".qz-steps{display:flex;gap:4px;margin:-18px 0 26px}"
    + ".qz-steps i{flex:1;height:8px;border-radius:99px;background:#e2e8f0;transition:background .25s}"
    + ".qz-steps i.on{background:#10b981}"
    + ".qz-yes{position:absolute;left:32px;bottom:40px;z-index:15;pointer-events:none;"
    +   "background:#059669;color:#fff;font-weight:900;font-size:16px;padding:8px 18px;border-radius:99px;white-space:nowrap;"
    +   "box-shadow:0 8px 20px rgba(5,150,105,.35);animation:qz-yes 1.3s ease-out forwards}"
    + "@keyframes qz-yes{0%{opacity:0;transform:translateY(10px)}12%,75%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-6px)}}"
    + ".qz-mark{position:absolute;inset:0;pointer-events:none;z-index:5;"
    +   "display:flex;align-items:center;justify-content:center;"
    +   "font-weight:900;font-size:clamp(20px,5.2vw,52px);letter-spacing:.12em;"
    +   "color:rgba(100,116,139,.10);transform:rotate(-22deg);white-space:nowrap;"
    +   "user-select:none;-webkit-user-select:none}"
    + ".qz-veil{position:absolute;inset:0;z-index:20;border-radius:1.5rem;"
    +   "background:rgba(248,250,252,.98);backdrop-filter:blur(6px);"
    +   "display:flex;flex-direction:column;align-items:center;justify-content:center;"
    +   "gap:10px;text-align:center;padding:24px}"
    + ".qz-veil b{font-size:20px;color:#334155}"
    + ".qz-veil span{font-size:14px;color:#64748b;line-height:1.9}"
    + ".study-note-box h4{color:#b45309;font-weight:900;margin-top:1rem;margin-bottom:.5rem;font-size:1.1rem}"
    + ".study-note-box ul{list-style-type:disc;padding-left:1.5rem;margin-bottom:1rem}"
    + ".study-note-box p{margin-bottom:.5rem}"
    + ".study-note-box .sec-head{margin-top:2rem;padding-top:1rem;border-top:2px dashed #fcd34d;color:#92400e;font-weight:900;font-size:1.25rem}"
    + ".study-note-box .sec-head:first-child{margin-top:0;padding-top:0;border-top:0}"
    + "@keyframes pop{0%{transform:scale(.9);opacity:0}100%{transform:scale(1);opacity:1}}"
    + ".animate-pop{animation:pop .4s cubic-bezier(.175,.885,.32,1.275) forwards}"
    + ".pdf-link{display:inline-flex;align-items:center;background-color:#fff;color:#475569;border:1px solid #cbd5e1;font-size:.75rem;padding:3px 12px;border-radius:9999px;margin-left:12px;font-weight:700;transition:all .2s;text-decoration:none}"
    + ".pdf-link:hover{background-color:#f1f5f9;color:#1e293b;border-color:#94a3b8}"
    + ".hl{background:linear-gradient(transparent 52%,rgba(250,204,21,.65) 52%);font-weight:800}"
    + ".hl-b{background:linear-gradient(transparent 52%,rgba(147,197,253,.7) 52%);font-weight:800}";

  /* ===================================================================
     2. 章節資料整理：把內容資料攤平成引擎好用的形式
     =================================================================== */
  var NODES = {};    // id -> { id, title, notes, questions }
  var ORDER = [];    // 所有可挑戰的 id，順序即畫面順序（用來算「已通關 n / 全部」）

  C.chapters.forEach(function (ch) {
    var secs = ch.sections || [];
    secs.forEach(function (s) {
      NODES[s.id] = { id:s.id, title:s.title, notes:s.notes || '', questions:s.questions || [] };
      ORDER.push(s.id);
    });
    if (ch.challenge) {
      var cg = ch.challenge;
      // 整章挑戰沒給題庫就自動合併小節題庫；沒給教材就自動串接小節教材
      var qs = cg.questions || secs.reduce(function (a, s) { return a.concat(s.questions || []); }, []);
      var nt = cg.notes;
      if (!nt) {
        nt = secs.map(function (s) {
          return '<div class="sec-head">' + s.title + '</div>' + (s.notes || '');
        }).join('');
      }
      NODES[cg.id] = { id:cg.id, title:cg.title || ch.title, notes:nt, questions:qs };
      ORDER.push(cg.id);
    }
  });

  /* ★ 整章挑戰：舊模式、新題庫（老師 2026-11-06：
       「整章挑戰用的是新題庫吧？這是複習用的，是舊模式，新題庫，不用維持兩套不同的題庫」）
       ‧ 新題庫上線（READ_MODE_FROM／?preview=read）後，整章挑戰的題目＝所屬小節段落題庫的聯集；
         沒有小節的（總整理 review-all）＝這學期全部小節。
       ‧ 作答仍是舊模式：連對 10 題、答錯全部歸零、只給「想一想」（題目的 h），不公布答案。
       ‧ 有任何一個小節還沒有段落題庫，這一章就整章照舊用舊題庫——不在同一份挑戰裡混兩套。
       ‧ 記憶補給站讀的是 NODES[挑戰].questions，所以也跟著只剩新題庫。 */
  if (READ && READ.sections && readLive()) {
    var allSecIds = [];
    C.chapters.forEach(function (ch) { (ch.sections || []).forEach(function (s) { allSecIds.push(s.id); }); });
    C.chapters.forEach(function (ch) {
      if (!ch.challenge || !NODES[ch.challenge.id]) return;
      var ids = (ch.sections || []).map(function (s) { return s.id; });
      if (!ids.length) ids = allSecIds;
      if (!ids.length || !ids.every(function (id) { var r = READ.sections[id]; return r && r.paras && r.paras.length; })) return;
      NODES[ch.challenge.id].questions = ids.reduce(function (a, id) { return a.concat(readQuestions(id)); }, []);
    });
  }

  /* ===================================================================
     3. 版型：整個畫面由這裡產生，兩個學期共用同一份
     =================================================================== */
  function chapterCard(ch) {
    var p = pal(ch.color);
    var secs = ch.sections || [];
    var cg = ch.challenge;
    var html = '<div class="p-5 border border-slate-200 rounded-2xl bg-white shadow-sm">';

    // 大標題（本身就是整章測驗的入口）
    if (cg && cg.style !== 'block') {
      html += '<div class="flex justify-between items-start mb-4"><div class="flex flex-wrap items-center">'
           +    '<button data-ch="' + cg.id + '" class="qz-open text-xl font-black ' + p.textDark
           +    ' text-left ' + p.hover + ' hover:underline transition flex items-center cursor-pointer">'
           +    ch.title
           +    '<span class="ml-2 text-xs font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ' + p.chip + '">'
           +    (cg.label || '🎯 點我挑戰整章測驗') + '</span></button>'
           +    (ch.pdf ? '<a href="' + ch.pdf + '" target="_blank" class="pdf-link">課本教材 PDF</a>' : '')
           +  '</div></div>';
    } else {
      html += '<div class="flex justify-between items-start mb-4"><div class="flex flex-wrap items-center">'
           +    '<h3 class="text-xl font-black ' + p.textDark + '">' + ch.title + '</h3>'
           +    (ch.pdf ? '<a href="' + ch.pdf + '" target="_blank" class="pdf-link">課本教材 PDF</a>' : '')
           +  '</div></div>';
    }

    // 小節按鈕：一律兩欄起跳，桌機最多三欄（版型固定，不由內容決定）
    if (secs.length) {
      html += '<div class="grid grid-cols-2 md:grid-cols-3 gap-3">';
      secs.forEach(function (s) {
        html += '<button data-ch="' + s.id + '" class="qz-open py-2 ' + p.soft + ' ' + p.softText
             +  ' rounded-lg font-bold text-xs ' + p.softHover + ' hover:text-white transition">' + s.title + '</button>';
      });
      html += '</div>';
    }

    // 沒有小節、只有一顆大按鈕的章節（例如總整理與綜合測驗）
    if (cg && cg.style === 'block') {
      html += '<button data-ch="' + cg.id + '" class="qz-open w-full py-3 ' + p.soft + ' ' + p.softText
           +  ' rounded-lg font-bold text-sm ' + p.softHover + ' hover:text-white transition">'
           +  (cg.label || '開始挑戰') + '</button>';
    }
    return html + '</div>';
  }

  function render() {
    var s = document.createElement('style'); s.textContent = STYLE; document.head.appendChild(s);
    if (C.siteTitle) document.title = C.siteTitle;
    document.body.className = 'p-4 md:p-8 text-slate-800';

    var hubHref = (C.hubPage || 'hub.html');
    var html = ''

    // 返回基地：固定左上，每頁只放一顆
    + '<a id="back-to-hub" href="' + hubHref + '" title="返回闖關基地" style="position:fixed;top:1rem;left:1rem;z-index:9999;display:inline-flex;align-items:center;gap:.35rem;background:#1e293b;color:#fff;font-weight:700;font-size:.875rem;padding:.5rem .875rem;border-radius:9999px;box-shadow:0 10px 15px -3px rgba(0,0,0,.2);text-decoration:none;">&#8592; 返回基地</a>'

    + '<div id="app" class="max-w-2xl mx-auto">'

    // 1. 身分確認
    +   '<div id="login-screen" class="glass-card p-10 max-w-md mx-auto mt-8 text-center">'
    +     '<span class="' + MAIN.text + ' font-bold tracking-widest uppercase text-sm">' + (C.schoolLine || '') + '</span>'
    +     '<h1 class="text-3xl font-black text-slate-800 mt-2 leading-tight">' + (C.headline || '') + '</h1>'
    +     '<p id="sso-msg" class="mt-8 text-slate-500 font-bold">正在從闖關基地確認身分…</p>'
    +   '</div>'

    // 2. 章節選擇
    +   '<div id="chapter-screen" class="glass-card p-10 hidden animate-pop">'
    +     '<div class="text-center mb-8">'
    +       '<h2 id="welcome-info" class="text-lg font-bold text-slate-500 mb-2"></h2>'
    +       '<h2 class="text-2xl font-black text-slate-800">請選擇學習章節</h2>'
    +       '<p id="chapter-progress" class="mt-2 text-sm font-bold text-slate-500">讀取進度中…</p>'
    /* 闖關路線（11502，老師 2026-11-18）：還沒開放的小節為什麼鎖著、還差什麼 */
    +       '<p id="route-note" class="hidden mt-3 text-sm font-bold text-indigo-800 bg-indigo-50 border-2 border-indigo-200 rounded-xl px-4 py-2 leading-relaxed"></p>'
    +       '<p class="mt-1 text-xs text-slate-400 leading-relaxed">💡 小提示：<span class="hl">章節大標題也是測驗</span>，點下去可一次挑戰整章；下方小方塊則是單一小節的測驗。</p>'
    +     '</div>'
    +     '<div class="space-y-6">' + C.chapters.map(chapterCard).join('') + '</div>'
    /* 🧠 記憶補給站：放在最後一章（總整理）下方，要一眼看得到 */
    +     (PRACTICE
          ? '<div id="qz-practice" class="mt-6 p-5 rounded-2xl border-2 border-amber-300 bg-white shadow-sm">'
            +   '<div class="flex items-center gap-3 mb-2">'
            +     '<span class="text-4xl" aria-hidden="true">🧠</span>'
            +     '<div><div class="text-xl font-black text-slate-800">' + PRACTICE.label.replace(/^🧠\s*/, '')
            +       ' <span class="ml-1 align-middle text-[11px] font-black bg-amber-100 text-amber-800 border border-amber-300 px-2 py-0.5 rounded-full">複習用</span></div>'
            +     '<div class="text-xs font-bold text-slate-500 leading-relaxed">從你<b>已通關的章節</b>出 ' + PRACTICE.size
            +       ' 題：答錯過的先出（最多 ' + PRACTICE.weak + ' 題），其餘隨機・每題公布正解・不計分</div></div>'
            +   '</div>'
            +   '<button id="qz-practice-go" disabled class="w-full mt-2 py-3 rounded-xl font-black text-lg transition '
            +     MAIN.bg + ' text-white ' + MAIN.bgHover + ' disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed">'
            +     '🔒 通關任一章節後開放</button>'
            + '</div>'
          : '')
    +   '</div>'

    // 3. 章節重點閱讀
    +   '<div id="study-screen" class="glass-card p-8 hidden animate-pop">'
    +     '<h2 id="study-title" class="text-2xl font-black text-slate-800 mb-6 border-b-4 ' + MAIN.border + ' pb-2 inline-block">章節重點</h2>'
    +     '<div id="study-content" class="study-note-box p-6 mb-8 text-slate-700 leading-relaxed space-y-4 text-lg max-h-[60vh] overflow-y-auto"></div>'
    +     '<div class="flex space-x-4">'
    +       '<button id="back-chapters-btn" class="flex-1 py-4 bg-slate-100 text-slate-600 font-bold rounded-xl hover:bg-slate-200 transition">返回目錄</button>'
    +       '<button id="start-quiz-btn" class="flex-2 px-10 py-4 ' + MAIN.bg + ' text-white font-black rounded-xl ' + MAIN.bgHover + ' shadow-lg ' + MAIN.shadow + ' transition transform active:scale-95">開始測驗挑戰</button>'
    +     '</div>'
    +   '</div>'

    // 4. 測驗
    +   '<div id="quiz-screen" class="glass-card p-8 hidden animate-pop">'
    +     '<div class="flex justify-between items-center mb-8 border-b pb-6">'
    +       '<div class="max-w-[70%]">'
    +         '<div id="current-chapter-title" class="' + MAIN.text + ' font-black text-xl leading-tight"></div>'
    +         '<div class="flex items-center space-x-3 mt-2">'
    +           '<span id="score-counter" class="bg-orange-500 text-white text-xs px-3 py-1 rounded-full font-black shadow-sm">連對: 0 / ' + TARGET + '</span>'
    +           '<span id="target-counter" style="display:none" class="bg-slate-100 text-slate-500 text-xs px-3 py-1 rounded-full font-bold">目標連對: ' + TARGET + '</span>'
    +           '<span id="wrong-counter" class="bg-red-100 text-red-600 text-xs px-3 py-1 rounded-full font-bold shadow-sm">容錯: ' + MAX_WRONG + '</span>'
    +         '</div>'
    +       '</div>'
    +       '<div class="flex flex-col items-end gap-1">'
    +         '<div id="timer" class="text-red-500 font-mono font-black text-2xl bg-red-50 px-4 py-1 rounded-lg border border-red-100">00:00</div>'
    +         '<div id="q-countdown" class="hidden text-xs font-black px-3 py-1 rounded-full bg-sky-100 text-sky-700" title="每題 ' + Q_LIMIT + ' 秒內要作答">⏳ 這題 ' + Q_LIMIT + ' 秒</div>'
    +       '</div>'
    +     '</div>'
    /* ★ 2026-12-29：一格一格看得到還差幾題（原本只有「連對: 3 / 10」和重複的「目標連對: 10」兩顆小字） */
    +     '<div id="qz-steps" class="qz-steps" aria-hidden="true"></div>'
    +     '<div id="question-container" class="min-h-[300px]"></div>'
    /* 浮水印與遮罩都掛在 quiz-screen 裡（它是 position:relative） */
    +     '<div id="qz-mark" class="qz-mark"></div>'
    +     '<div class="mt-10 flex justify-end">'
    +       '<button id="next-btn" class="px-10 py-4 ' + MAIN.bg + ' text-white font-black rounded-xl shadow-xl ' + MAIN.bgHover + ' transition transform active:scale-95">送出答案</button>'
    +     '</div>'
    +   '</div>'

    // 5. 通關卡
    +   '<div id="result-screen" class="glass-card p-8 hidden animate-pop">'
    +     '<div class="pass-card rounded-[2rem] p-8 shadow-2xl">'
    +       '<div class="text-center mb-6">'
    +         '<h2 class="text-4xl font-black ' + MAIN.text + ' tracking-wide">🎉 測驗通關卡</h2>'
    +         '<p class="text-[10px] text-slate-400 font-bold tracking-[0.3em] mt-1">資訊科技學習系統</p>'
    +         '<div id="res-stars" class="mt-3 text-4xl leading-none tracking-widest" aria-live="polite"></div>'
    +         '<p id="res-starnote" class="mt-2 text-sm font-bold text-slate-500"></p>'
    +       '</div>'
    +       '<div class="bg-slate-50/50 border-y-4 border-double border-slate-100 rounded-xl p-6 mb-6">'
    +         '<div class="flex justify-around items-center mb-4">'
    +           '<div class="text-center"><span class="block text-[10px] text-slate-400 font-black mb-1">班級</span><span id="res-class" class="text-2xl font-black text-slate-800"></span></div>'
    +           '<div class="h-8 w-[2px] bg-slate-200"></div>'
    +           '<div class="text-center"><span class="block text-[10px] text-slate-400 font-black mb-1">座號</span><span id="res-no" class="text-2xl font-black text-slate-800"></span></div>'
    +           '<div class="h-8 w-[2px] bg-slate-200"></div>'
    +           '<div class="text-center"><span class="block text-[10px] text-slate-400 font-black mb-1">姓名</span><span id="res-name" class="text-2xl font-black text-slate-800"></span></div>'
    +         '</div>'
    +         '<div class="text-center pt-2 border-t border-slate-100"><span class="text-[10px] text-slate-400 font-black mr-2">挑戰日期</span><span id="res-date" class="text-sm font-bold text-slate-600 tracking-widest"></span></div>'
    +       '</div>'
    +       '<div class="space-y-4 mb-8">'
    +         '<div class="bg-slate-50 p-5 rounded-2xl border border-slate-100"><span class="text-[10px] text-slate-400 font-black block mb-1">完成章節</span><span id="res-chapter" class="font-black ' + MAIN.textDark + ' text-lg leading-tight"></span></div>'
    +         '<div class="grid grid-cols-2 gap-4">'
    +           '<div class="bg-slate-50 p-4 rounded-xl border border-slate-100 text-center"><span class="text-[10px] text-slate-400 font-black block mb-1">花費時間</span><span id="res-duration" class="font-black text-orange-600 text-lg"></span></div>'
    +           '<div class="bg-slate-50 p-4 rounded-xl border border-slate-100 text-center"><span class="text-[10px] text-slate-400 font-black block mb-1">正確率</span><span id="res-rate" class="font-black text-green-600 text-lg">0%</span></div>'
    +         '</div>'
    +       '</div>'
    +       '<div class="grid grid-cols-2 gap-4 text-center mb-8">'
    +         '<div><div class="text-[10px] text-slate-400 font-bold">答對</div><div id="res-correct" class="text-2xl font-black text-green-500">0</div></div>'
    +         '<div><div class="text-[10px] text-slate-400 font-bold">作答題數</div><div id="res-total" class="text-2xl font-black text-slate-800">0</div></div>'
    +       '</div>'
    +       '<p id="pass-msg" class="text-center text-sm text-slate-400 mb-8 italic font-bold"></p>'
    +       '<button id="cert-return-btn" class="w-full bg-slate-900 text-white py-5 rounded-2xl font-black text-xl shadow-xl hover:bg-black transition transform active:scale-95">完成挑戰</button>'
    +     '</div>'
    +   '</div>'

    // 5-2. 記憶補給站的結果（不計分、不是通關卡）
    +   (PRACTICE
        ? '<div id="practice-screen" class="glass-card p-8 hidden animate-pop">'
          +   '<h2 class="text-2xl font-black text-slate-800 mb-1">' + PRACTICE.label + '</h2>'
          +   '<p id="prac-chapter" class="text-sm font-bold text-slate-500 mb-6"></p>'
          +   '<div class="text-center mb-6"><span id="prac-score" class="text-5xl font-black text-slate-800"></span>'
          +     '<p id="prac-msg" class="mt-2 font-bold text-slate-500"></p></div>'
          +   '<div id="prac-review" class="space-y-3 mb-8 max-h-[45vh] overflow-y-auto pr-1"></div>'
          +   '<div class="flex gap-3">'
          +     '<button id="prac-back" class="flex-1 py-4 bg-slate-100 text-slate-600 font-bold rounded-xl hover:bg-slate-200 transition">返回目錄</button>'
          +     '<button id="prac-again" class="flex-1 py-4 ' + MAIN.bg + ' text-white font-black rounded-xl ' + MAIN.bgHover + ' transition">再補給一次</button>'
          +   '</div>'
          + '</div>'
        : '')

    // 6. 學習狀態警示單
    +   '<div id="warning-screen" class="glass-card p-8 hidden animate-pop">'
    +     '<div class="bg-white border-4 border-red-500 rounded-[2rem] p-8 shadow-2xl relative overflow-hidden">'
    +       '<div class="absolute top-0 left-0 w-full h-4 bg-red-500"></div>'
    +       '<div class="text-center mb-6 mt-4"><h2 class="text-4xl font-black text-red-600 tracking-wide">學習狀態警示單</h2></div>'
    +       '<div class="bg-red-50 p-6 rounded-xl border border-red-100 text-center mb-8">'
    +         '<div class="text-6xl mb-4">⚠️</div>'
    +         '<h3 class="text-2xl font-black text-slate-800 mb-3">累積答錯已達 ' + MAX_WRONG + ' 題！</h3>'
    +         '<p class="text-slate-600 font-bold leading-relaxed text-lg">看來學習遇到了一點小瓶頸呢。<br>請先暫停測驗，<span class="text-red-600 underline">重新閱讀課本</span>或<span class="text-red-600 underline">仔細查看重點整理</span>後，準備好再來挑戰吧！</p>'
    +       '</div>'
    +       '<button id="warn-back-btn" class="w-full bg-red-600 text-white py-5 rounded-2xl font-black text-xl shadow-xl hover:bg-red-700 transition transform active:scale-95">返回閱讀重點</button>'
    +     '</div>'
    +   '</div>'
    + '</div>'

    // 提示框
    + '<div id="modal" class="fixed inset-0 bg-black/60 hidden items-center justify-center p-4 z-50 backdrop-blur-sm">'
    +   '<div class="bg-white rounded-2xl p-8 max-w-sm w-full shadow-2xl border-4 ' + MAIN.border + '">'
    +     '<h3 id="modal-title" class="text-2xl font-black mb-4 ' + MAIN.text + '">提示</h3>'
    +     '<p id="modal-msg" class="text-slate-600 font-bold mb-8 text-lg"></p>'
    +     '<div class="flex justify-end"><button id="modal-ok" class="w-full py-3 ' + MAIN.bg + ' text-white rounded-xl font-black ' + MAIN.bgHover + ' transition">我知道了</button></div>'
    +   '</div>'
    + '</div>'

    // 闖關紀錄
    + '<div id="action-modal" class="fixed inset-0 bg-black/60 hidden items-center justify-center p-4 z-50 backdrop-blur-sm">'
    +   '<div class="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl border-4 border-emerald-500">'
    +     '<h3 id="hist-title" class="text-2xl font-black mb-2 text-emerald-600">過關紀錄查詢</h3>'
    +     '<p id="hist-desc" class="text-slate-600 font-bold mb-6 text-sm">你已經通過這個章節了，這是你的輝煌紀錄！</p>'
    +     '<div id="history-list" class="space-y-3 mb-8 max-h-[40vh] overflow-y-auto pr-2"></div>'
    +     '<div class="flex space-x-3">'
    +       '<button id="hist-close" class="flex-1 py-3 bg-slate-200 text-slate-700 rounded-xl font-black hover:bg-slate-300 transition shadow-sm">返回目錄</button>'
    +       '<button id="hist-again" class="flex-1 py-3 bg-emerald-600 text-white rounded-xl font-black hover:bg-emerald-700 transition shadow-sm">再次闖關</button>'
    +     '</div>'
    +   '</div>'
    + '</div>';

    // ⚠️ 用「附加容器」而不是覆寫 body.innerHTML：
    //    覆寫會把後面還沒執行的 <script type="module"> 一起清掉，資料庫就接不上了。
    var root = document.createElement('div');
    root.id = 'qz-root';
    root.innerHTML = html;
    document.body.appendChild(root);

    if (window.self !== window.top) {
      var b = document.getElementById('back-to-hub'); if (b) b.style.display = 'none';
    }
  }

  /* ===================================================================
     4. 狀態
     =================================================================== */
  var user = { cls:'', no:'', name:'' };
  var currentId = '';
  var pool = [], current = null, streak = 0, score = 0, wrong = 0, picked = -1;
  /* 這一次挑戰的逐題紀錄 { 題id: {n, ok} }。挑戰結束才寫出去，見 saveStat()。 */
  var runStat = {};
  /* 'quiz'＝正式挑戰（計分、回報）；'practice'＝記憶補給站（不計分、不回報、不進題目統計） */
  var mode = 'quiz', prac = null;
  /* 段落閱讀模式這一次挑戰的狀態（null ＝ 舊的連對模式）：
     { id, sec, p: 第幾段, got: 這段答對幾題, pool: 這段還沒出的題, started, reread } */
  var rd = null;
  function curPara() { return rd.sec.paras[rd.p]; }
  function paraHTML(p) {
    return (p.text || []).map(function (t) { return '<p>' + t + '</p>'; }).join('');
  }
  var timer = null, seconds = 0;
  // 闖關紀錄直接讀 progress 文件的 history（原本另開 quiz_records 集合，已廢除）
  /* ★ 三星鎖定（老師 2026-11-06：「答題三星之後不再開放，只能到練習區練習」，選「現在就生效」）
       拿到 3★ 的章節（含整章挑戰）不能再挑戰，改引導到記憶補給站（從已通關 ≥1★ 的章節出題，不計分）。
       ⚠️ 星數一律以資料庫的 units（最佳成績）為準；paintBadges 讀到的也記在 unitStars，
          兩者取大——舊資料要靠 paintBadges 的 backfill 才補得回 units。
       ⚠️ 讀不到進度（沒有 REPORT）就不鎖：寧可多給一次，也不要把學生擋在門外。 */
  var unitStars = {};        // 章節 id → 最佳星數（paintBadges 填）
  var locked = false;        // 目前開啟的章節是否已滿星
  function bestStar(mod, id) {
    var u = mod && mod.units && mod.units[id];
    return Math.max(Number(u && u.star) || 0, unitStars[id] || 0);
  }
  /** 紀錄視窗切換成「已滿星」或一般模式 */
  function paintLock(full) {
    locked = !!full;
    $('hist-title').textContent = full ? '⭐⭐⭐ 這個章節已經滿星' : '過關紀錄查詢';
    $('hist-desc').textContent = full
      ? '你已經拿到三星，這個章節不再開放挑戰。想複習的話，到章節選單最下面的「' + (PRACTICE ? PRACTICE.label : '記憶補給站') + '」練習（從你通關過的章節出題，不計分）。'
      : '你已經通過這個章節了，這是你的輝煌紀錄！';
    $('hist-again').classList.toggle('hidden', !!full);
    /* ⚠️ 不在這個視窗另開補給站按鈕：老師 10-05 定案「入口只有一個（章節選單最下面）」。
          已滿星時按「返回目錄」，直接捲到補給站那張卡、閃一下提示。 */
    $('hist-close').textContent = full && PRACTICE ? '返回目錄，前往補給站' : '返回目錄';
  }
  var recent = [];           // 目前章節最近幾次的紀錄，由新到舊
  var identified = false;

  var $ = function (id) { return document.getElementById(id); };
  var show = function (id) { $(id).classList.remove('hidden'); };
  var hide = function (id) { $(id).classList.add('hidden'); };

  function showModal(title, msg) {
    $('modal-title').textContent = title; $('modal-msg').textContent = msg;
    $('modal').classList.remove('hidden'); $('modal').classList.add('flex');
  }

  /* ===================================================================
     5. 畫面流程
     =================================================================== */
  function enterChapters() {
    hide('login-screen'); show('chapter-screen');
    $('welcome-info').textContent = user.cls + '班 ' + user.no + '號 ' + user.name + '，歡迎登入';
    setTimeout(paintBadges, 300);
  }

  /* ── 從闖關基地的地圖直接打開某一節：social.html?sec=6-1 ──
     （老師 2026-12-28：「為什麼點了"閱讀6-1"會跳出全部選單?」）
     ⚠️ 由 quiz-firebase.js 在「登入好、進度讀完」之後才叫：太早開會讀不到過關紀錄，滿星的章節就擋不住。
     ⚠️ 一樣走 openChapter ⇒ 還沒開放的小節照樣擋、講還差什麼；只開一次，重新整理不會再跳進去。 */
  var linked = (function () {
    var m = /[?&]sec=([\w-]+)/.exec(window.location.search || '');
    return m && Object.prototype.hasOwnProperty.call(NODES, m[1]) ? m[1] : null;
  })();
  /* 選單先收著、寫「正在打開…」；最多 8 秒，網路太慢就把選單還給學生自己點 */
  function coverMenu() {
    var scr = $('chapter-screen');
    if (!linked || !scr) return;
    scr.setAttribute('data-opening', '📖 正在打開「' + NODES[linked].title + '」…');
    scr.classList.add('qz-opening');
    setTimeout(function () { if (linked) { linked = null; uncoverMenu(); } }, 8000);
  }
  function uncoverMenu() { var scr = $('chapter-screen'); if (scr) scr.classList.remove('qz-opening'); }
  function openLinked() {
    var id = linked, scr = $('chapter-screen'); linked = null;
    if (!id) return;
    try { window.history.replaceState(null, '', window.location.pathname); } catch (e) { /* 改不了網址就算了 */ }
    if (!scr || scr.classList.contains('hidden') || !$('action-modal').classList.contains('hidden')) { uncoverMenu(); return; }   // 學生已經在別的畫面了
    Promise.resolve(openChapter(id)).then(uncoverMenu, uncoverMenu);      // 打開了、或擋下來了，選單才露出來
  }

  /* ── 闖關路線（11502，老師 2026-11-18；判斷在 shared/route.js）──
     閱讀小節、整章挑戰依程式進度開放。沒有 ROUTE 的學期（11501）RTQ 一直是 null ＝ 全部開放。
     ⚠️ 有 ROUTE 的學期：路線還沒算出來之前先擋（避免進度讀到一半就點進還沒開放的小節）；
        讀取失敗則放行 —— 和闖關基地「讀不到課表＝放行」一致，不要因為連線問題整節課卡住。 */
  // 算得出路線的條件：學期有 ROUTE、載了 route.js、進度模組有 doc() —— 缺一個就當作沒有路線（不擋）
  var routeAble = !!(window.CONFIG && window.CONFIG.ROUTE && window.ROUTE && window.ROUTE.forDoc && window.REPORT && window.REPORT.doc);
  var RTQ = null, routeReady = !routeAble;
  function routeOpen(id) { return routeReady && (!RTQ || !!RTQ.sections[id]); }
  function loadRoute() {
    if (!routeAble) return Promise.resolve(null);
    return Promise.all([window.REPORT.doc(),
                        window.REPORT.roster ? Promise.resolve(window.REPORT.roster()).catch(function () { return null; }) : null])
      .then(function (r) { RTQ = ROUTE.forDoc(r[0] || {}, r[1], window.CONFIG); routeReady = true; return RTQ; })
      .catch(function (e) { console.error('闖關路線讀取失敗', e); RTQ = null; routeReady = true; return null; });
  }
  function paintRoute() {
    var note = $('route-note');
    var anyLocked = false;
    document.querySelectorAll('.qz-open').forEach(function (btn) {
      var id = btn.getAttribute('data-ch'), lock = !routeOpen(id);
      if (lock) anyLocked = true;
      btn.classList.toggle('opacity-40', lock);
      btn.classList.toggle('cursor-not-allowed', lock);
      btn.querySelectorAll('.route-lock').forEach(function (el) { el.remove(); });
      if (lock) {
        var k = document.createElement('span');
        k.className = 'route-lock mr-1'; k.textContent = '🔒';
        btn.insertBefore(k, btn.firstChild);
        btn.title = '還沒開放：' + (window.ROUTE.lockText(RTQ) || '依闖關路線開放');
      } else if (btn.title && btn.title.indexOf('還沒開放') === 0) btn.title = '';
    });
    if (note) {
      note.classList.toggle('hidden', !(RTQ && anyLocked && RTQ.next));
      note.textContent = (RTQ && anyLocked && RTQ.next) ? window.ROUTE.lockText(RTQ) : '';
    }
  }

  function openChapter(id) {
    // 闖關路線還沒開放的小節／整章挑戰：不進去，把「還差什麼」講清楚
    if (!routeOpen(id)) {
      var note = $('route-note');
      if (note) {
        note.classList.remove('hidden');
        note.textContent = !routeReady ? '讀取進度中，請稍候再點一次…'
          : ((window.ROUTE && window.ROUTE.lockText(RTQ)) || '這一節還沒開放，請先完成闖關基地上的路線。');
        note.scrollIntoView && note.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    currentId = id;

    // 沒接上進度模組（或讀不到）就直接進閱讀頁，不擋學生
    if (!window.REPORT) { proceedToStudy(id); return; }

    var getMod = window.REPORT.get
      ? Promise.resolve(window.REPORT.get(C.moduleId)).catch(function () { return null; })
      : Promise.resolve(null);
    return Promise.all([window.REPORT.history(C.moduleId, id), getMod]).then(function (r) {
      var list = r[0], full = bestStar(r[1], id) >= 3;
      recent = (list || []).slice(0, KEEP);
      if (!recent.length && !full) { proceedToStudy(id); return; }
      paintLock(full);

      $('history-list').innerHTML = recent.map(function (h, i) {
        var d = new Date(h.at).toLocaleString('zh-TW', { month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' });
        return '<div class="bg-emerald-50 p-4 rounded-xl border border-emerald-100 mb-3 shadow-sm flex justify-between items-center gap-2">'
             +   '<div><div class="text-xs text-slate-400 font-black mb-1 tracking-wider uppercase">History ' + (i+1) + ' &bull; ' + d + '</div>'
             +   '<div class="flex items-center gap-3 mt-1"><span class="text-emerald-700 font-black text-sm md:text-lg">正確率: ' + (h.score || 0) + '%</span>'
             +   '<span class="text-orange-500 font-bold bg-white px-2 py-1 rounded-md text-xs md:text-sm border border-orange-100">耗時: ' + (h.duration || '—') + '</span></div></div>'
             +   '<button data-rec="' + i + '" class="qz-cert shrink-0 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs md:text-sm font-bold rounded-lg transition shadow-sm">檢視證書</button>'
             + '</div>';
      }).join('') || '<p class="text-sm text-slate-400 font-bold">（舊版留下的紀錄，查不到明細）</p>';
      $('action-modal').classList.remove('hidden'); $('action-modal').classList.add('flex');
    }).catch(function (e) {
      console.error('讀取闖關紀錄失敗', e);
      proceedToStudy(id);
    });
  }

  function proceedToStudy(id) {
    if (readBroken()) {
      rd = null;
      $('study-title').textContent = '題庫沒有載入完整';
      $('study-content').innerHTML = '<p class="font-bold">網路剛才斷了一下，這一節的課文和題目沒有載到。按下面的按鈕重新載入就可以了，已經存好的進度不會不見。</p>';
      $('start-quiz-btn').textContent = '🔄 重新載入';
      hide('chapter-screen'); show('study-screen');
      return;
    }
    if (readOn(id || currentId)) {
      rd = { id: id || currentId, sec: READ.sections[id || currentId], p: 0, got: 0, pool: [], started: false, reread: false };
      showReadPara();
      return;
    }
    rd = null;
    $('start-quiz-btn').textContent = '開始測驗挑戰';
    var n = NODES[id || currentId];
    $('study-title').textContent = n ? n.title : '建置中';
    $('study-content').innerHTML = n && n.notes ? n.notes : '內容尚未建置';
    hide('chapter-screen'); show('study-screen');
  }

  /** 段落閱讀模式：顯示目前這一段課文（第一次、下一段、題目考完要重讀，都走這裡） */
  function showReadPara() {
    stopCountdown();                 // 讀課文時不倒數
    var n = NODES[rd.id], P = curPara(), N = rd.sec.paras.length;
    $('study-title').textContent = (n ? n.title : '') + '｜第 ' + (rd.p + 1) + ' 段／共 ' + N + ' 段';
    $('study-content').innerHTML =
        (rd.passed ? '<div class="mb-4 p-4 rounded-xl bg-emerald-50 border-2 border-emerald-200 text-emerald-800 font-bold text-base">'
                     + '✅ 第 ' + rd.passed + ' 段過關！接著讀第 ' + (rd.p + 1) + ' 段。</div>' : '')
      + (rd.reread ? '<div class="mb-4 p-4 rounded-xl bg-rose-50 border-2 border-rose-200 text-rose-700 font-bold text-base">'
                     + '這一段的題目都考過了，先把課文再讀一次，再換一組題目。</div>' : '')
      + (P.title ? '<h4>' + P.title + '</h4>' : '')
      + paraHTML(P)
      + (rd.sec.src ? '<p class="text-xs text-slate-400 mt-4">— ' + rd.sec.src + '</p>' : '');
    $('start-quiz-btn').textContent = '讀完了，開始作答（這段要連續答對 ' + readNeed(rd.p) + ' 題）';
    ['chapter-screen', 'quiz-screen', 'warning-screen', 'result-screen'].forEach(function (x) { if ($(x)) hide(x); });
    show('study-screen');
    rd.passed = 0;
    var box = $('study-content'); if (box) box.scrollTop = 0;
  }

  function closeActionModal() {
    $('action-modal').classList.remove('flex'); $('action-modal').classList.add('hidden');
  }

  function viewCertificate(idx) {
    var h = recent[idx];
    if (!h) return;
    closeActionModal(); hide('chapter-screen');
    // 班級／座號／姓名不必存進每一筆紀錄：這份 progress 文件本來就是這位學生的
    $('res-class').textContent = user.cls; $('res-no').textContent = user.no; $('res-name').textContent = user.name;
    var d = new Date(h.at);
    $('res-date').textContent = d.getFullYear() + '/' + String(d.getMonth()+1).padStart(2,'0') + '/' + String(d.getDate()).padStart(2,'0');
    $('res-chapter').textContent = (NODES[h.unit] && NODES[h.unit].title) || h.unit;
    $('res-duration').textContent = h.duration || '—';
    $('res-rate').textContent = (h.score || 0) + '%'; paintStars(h.score || 0);
    $('res-correct').textContent = (h.correct === undefined ? '—' : h.correct);
    $('res-total').textContent = (h.total === undefined ? '—' : h.total);
    $('pass-msg').textContent = praise(h.correct !== undefined && h.correct === h.total, h.score || 0);
    $('cert-return-btn').textContent = '返回目錄';
    show('result-screen');
  }

  /** 通關卡上的星星（門檻只問 GRADING，這裡不寫第二份） */
  function paintStars(rate) {
    var el = $('res-stars'), note = $('res-starnote'), G = window.GRADING;
    if (!el || !G || !G.ethicsStar) return;
    var n = G.ethicsStar(rate), need = 0;
    for (var r = rate + 1; r <= 100 && !need; r++) if (G.ethicsStar(r) > n) need = r;
    el.innerHTML = '<span class="text-amber-400">' + '★'.repeat(n) + '</span><span class="text-slate-200">' + '★'.repeat(Math.max(0, 3 - n)) + '</span>';
    note.textContent = '這次拿到 ' + n + ' 顆星' + (need ? '；正確率 ' + need + '% 以上就有 ' + G.ethicsStar(need) + ' 顆（可以再挑戰，只留最好的一次）' : '，滿星！');
  }
  function praise(perfect, rate) {
    if (perfect) return '零失誤，完美通關！';
    if (rate >= 80) return '表現出色，順利完成挑戰！';
    return '雖然有波折，還是成功達成連對目標！';
  }

  /* ── 測驗 ────────────────────────────────────────────── */
  /* ── 作答過程的紀錄（老師 2026-08-17 要的）───────────────
     ⚠️⚠️ 這幾個數字**不是作弊判定**，是給老師看的參考。
        · 切出視窗可能只是通知跳出來、切輸入法
        · 秒數快可能是他真的會
        ⇒ 系統**不封鎖、不扣分、不跳警告**，只把它記下來。
          任何「自動抓作弊」的做法都會冤枉到人，而被冤枉一次
          比讓一個人抄到還糟。
     ★ 真正有訊號的是**對照**：整份都 3 秒、只有難題 40 秒，那才值得問一句。 */
  var behav = { t: [], copy: 0, away: 0, swap: 0, timeout: 0 };
  var qStart = 0;

  /* ── 離開就換題（2026-09-30，老師：「11502 將可疑情況時，更換題目可行嗎？」）──
     ★ 只在 config.js 設了 QUIZ_SWAP_ON_LEAVE: true 的學期生效（目前只有 11502）。
       11501 不設 ＝ 行為和以前一模一樣。
     ★ 做法：作答中焦點一離開（切分頁、切 App、點網址列的 AI 模式、開 Gemini 側邊欄、
       擷取工具跳出來）⇒ **題目文字立刻從網頁裡拿掉**；回來 ⇒ **換一題**。
       ‧ 拿掉而不只是蓋住：Chrome 的 Gemini「詢問這個網頁」讀的是網頁內容，
         遮罩蓋得住畫面、蓋不住文字。
       ‧ 回來換題：離開時查到的答案（或截下來的圖）對新的這一題沒有用。
     ⚠️ 不扣分、不歸零連對、不算答錯 —— 誤判（跳通知、切輸入法）的代價只是換一題。
        「自動抓作弊」會冤枉人（見上面 behav 那一段），這裡只讓偷查變得沒有用。
     ⚠️ 換掉的那一題放回題庫最後面，不算作答、不進逐題統計。 */
  /* ⚠️ 用的當下才讀 CONFIG（不是載入時）—— 頁面的 script 順序不一定是 config.js 在前。 */
  function swapOn() { return !!(window.CONFIG && window.CONFIG.QUIZ_SWAP_ON_LEAVE === true); }
  var swapPending = false;
  /* 離開之後，回來會不會換題（遮罩上的說明和真的收題目看同一份） */
  function willSwap() {
    return !explain && !!current && (swapOn() || mode === 'practice' || !!(rd && mode === 'quiz'))
        && !(mode === 'practice' && prac && prac.answered);
  }
  function pullQuestion() {
    /* 解釋畫面不收、不換題：那不是題目，而且換題會把解釋直接跳掉。
       離開時由 readhold 暫停倒數、遮罩蓋住畫面（見 showExplain）。 */
    if (explain) return;
    /* 記憶補給站不看 CONFIG，一律「離開就換題」（老師 10-05：一樣採用失焦機制）。
       已經公布正解的那一題不必收（答案都看到了，收起來也沒意義）。 */
    /* 段落閱讀模式也一律「離開就換題」（換同一段的另一題）：題目旁邊就有課文可以對照，
       不換的話，離開去查到的答案回來照樣能用。 */
    if (!isQuizOn() || swapPending || !willSwap()) return;
    swapPending = true;
    behav.swap++;
    var box = document.getElementById('question-container');
    if (box) box.innerHTML = '<p class="text-lg font-bold text-slate-400 py-10 text-center">'
      + '題目先收起來了。回到這個畫面，會換一題新的給你。</p>';
  }
  function swapIfPulled() {
    if (!swapPending) return;
    swapPending = false;
    if (!isQuizOn() || !current) return;
    var old = current;
    if (mode === 'practice') {
      /* 補給站：換成**這一輪沒有的**題目（從備用題拿），一輪還是十題；
         備用題用完了才把原題放回最後面。 */
      if (prac.spare.length) pool.unshift(prac.spare.shift()); else pool.push(old);
      loadQuestion();
      return;
    }
    if (rd) {                                        // 段落閱讀模式：換同一段的另一題
      rd.pool.push(old);
      if (rd.pool.length === 1) {
        rd.pool = shuffle(curPara().qs.filter(function (q) { return q !== old; })).concat([old]);
      }
      loadQuestion();
      return;
    }
    pool.push(old);                                  // 放回最後面
    if (pool.length === 1) {                         // 題庫只剩它 ⇒ 先出別題
      pool = shuffle(NODES[currentId].questions.filter(function (q) { return q !== old; }))
        .concat([old]);
    }
    loadQuestion();
  }
  /** 回到頁面：收遮罩＋（有需要時）換題 */
  function comeBack() { veil(false); swapIfPulled(); }

  /** 段落閱讀模式：讀完一段，開始考這一段 */
  function readStart() {
    var n = NODES[rd.id];
    if (!rd.started) {               // 這一次挑戰的第一段：和舊模式的 startQuiz 一樣歸零
      rd.started = true;
      mode = 'quiz'; prac = null; practiceChrome(false);
      streak = 0; score = 0; wrong = 0; seconds = 0; runStat = {};
      behav = { t: [], copy: 0, away: 0, swap: 0, timeout: 0 };
      swapPending = false; timeouts = 0;
      endExplain();
      startTimer();
      $('current-chapter-title').textContent = n ? n.title : '';
    }
    if (!rd.reread) rd.got = 0;      // 重讀同一段：讀課文不算中斷，連對留著
    rd.reread = false;
    rd.pool = shuffle(curPara().qs.slice());
    $('target-counter').textContent = '目標連對: ' + readTotal();
    paintMark();
    hide('study-screen'); show('quiz-screen');
    loadQuestion();
  }
  /** 下一題；這一段的題目出完了就回去重讀 */
  function readNextQ() {
    if (!rd.pool.length) { rd.reread = true; showReadPara(); return; }
    loadQuestion();
  }
  /** 段落閱讀模式的判分後續（判對錯、逐題統計、作答秒數都已經在 checkAnswer 做完了） */
  function readAfter(right, isTimeout) {
    if (right) {
      score++; rd.got++;
      if (rd.got >= readNeed(rd.p)) {
        if (rd.p + 1 >= rd.sec.paras.length) { showResult(); return; }
        rd.p++; rd.got = 0; rd.reread = false; rd.passed = rd.p;      // 剛過了第幾段（下一段課文上面講一聲）
        showReadPara();
        return;
      }
      readNextQ();
      sayYes('✅ 答對了！這一段再 ' + (readNeed(rd.p) - rd.got) + ' 題');
      return;
    }
    wrong++;
    rd.got = 0;                      // 答錯：這一段的連對歸零（前面已經過的段落保留）
    if (wrong >= MAX_WRONG) {        // 和舊模式同一條：累積答錯 20 題 → 學習警示單
      saveStat();
      clearInterval(timer); stopCountdown(); hide('quiz-screen'); show('warning-screen'); return;
    }
    showReadExplain(current, picked, isTimeout);
  }
  /** 答錯：公布正解＋理由（說明是用正解加密的，這裡才打開） */
  function showReadExplain(item, mine, isTimeout) {
    var ans = -1;
    item.shuffled.forEach(function (o, i) { if (ans < 0 && isRight(item, i)) ans = i; });
    var why = (ans >= 0 && window.ANSKEY && window.ANSKEY.open)
      ? window.ANSKEY.open(item.q, item.shuffled[ans].text, item.x) : '';
    endExplain(); stopCountdown(); dropYes();
    explain = { hold: null, read: true };
    $('score-counter').textContent = readCounter();
    $('wrong-counter').textContent = '容錯: ' + (MAX_WRONG - wrong) + ' 題';
    paintSteps();
    $('question-container').innerHTML =
        '<div id="qz-explain" class="animate-pop">'
      +   '<p class="text-lg font-black text-rose-600 mb-3">' + (isTimeout ? '⏰ 時間到，這題算答錯（連續兩題沒作答會從頭開始）' : '❌ 答錯了，看看為什麼') + '</p>'
      +   '<h3 class="text-lg md:text-xl font-black mb-4 text-slate-800 leading-relaxed">' + item.q + '</h3>'
      +   '<div class="space-y-2 mb-4">' + item.shuffled.map(function (o, i) {
            var c = i === ans ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                  : (i === mine ? 'bg-rose-50 border-rose-400 text-rose-700 line-through' : 'border-slate-200 text-slate-500');
            return '<div class="p-3 border-2 rounded-xl font-bold ' + c + '">' + (i === ans ? '✅ ' : '') + o.text + '</div>';
          }).join('') + '</div>'
      +   '<div class="rounded-2xl border-2 border-amber-300 bg-amber-50 p-5">'
      +     '<div class="text-amber-700 font-black mb-2">💡 為什麼</div>'
      +     '<p id="qz-ex-hint" class="text-lg font-bold text-slate-700 leading-relaxed">' + (why || '（說明讀不到，請回頭看課文）') + '</p>'
      +   '</div>'
      +   '<p id="qz-ex-time" class="mt-4 text-sm font-bold text-slate-500"></p>'
      + '</div>';
    startExplainHold();
  }

  function startQuiz() {
    if (readBroken()) { location.reload(); return; }
    if (rd) { readStart(); return; }
    var n = NODES[currentId];
    if (!n || !n.questions.length) { showModal('題庫建置中', '本小節題庫尚未建置完成，敬請期待！'); return; }
    pool = shuffle(n.questions.slice());
    mode = 'quiz'; prac = null; practiceChrome(false);
    streak = 0; score = 0; wrong = 0; seconds = 0; runStat = {};
    behav = { t: [], copy: 0, away: 0, swap: 0, timeout: 0 };
    swapPending = false; timeouts = 0;
    endExplain();                // 上一輪停在解釋畫面就離開的話，計時器要收掉
    paintMark();                 // 浮水印：班級座號＋時間
    hide('study-screen'); show('quiz-screen');
    $('current-chapter-title').textContent = n.title;
    startTimer(); loadQuestion();
  }

  function shuffle(a) { return a.sort(function () { return 0.5 - Math.random(); }); }

  /* ── 題目不給複製 ─────────────────────────────────────
     ★ 老師 2026-08-17：「不能複製呢？」
     ⚠️ 刻意**不用** user-select:none —— 那會讓螢幕朗讀器、翻譯工具、
        放大鏡一起失效，而這一章正好在教「資訊近用權」與「數位包容」。
        ⇒ 改成攔 copy 事件：選取照常（輔具正常），但剪貼簿裡放的是一句話。
     ⚠️ 這擋不掉截圖 —— 現在的 AI 讀得懂截圖，按 Win+Shift+S 只要兩秒。
        它擋的是「最省事的那一條」，不是全部。 */
  function isQuizOn() {
    var el = document.getElementById('quiz-screen');
    return !!el && !el.classList.contains('hidden');
  }
  var CLIP_MSG = '（題目請自己讀 😉 這一份要看的是你想得到什麼）';

  /* ★ 為什麼攔的是 copy 而不是右鍵（老師 2026-08-17 問的）
     copy 是**出口**：不管走 Ctrl+C、右鍵選單的「複製」、還是編輯選單，
     最後都會經過這個事件。攔它一個，那幾條路一起擋掉。
     ⚠️ 反過來說，攔 contextmenu（右鍵選單）幾乎沒有多擋到什麼 ——
        複製那條路已經擋了，而右鍵選單裡還有「朗讀所選文字」「翻譯」，
        手機的長按選字也是同一個事件。關掉它是把輔具的入口一起關掉。
     ⇒ 不攔右鍵。 */
  document.addEventListener('copy', function (e) {
    if (!isQuizOn()) return;
    behav.copy++;
    try {
      (e.clipboardData || window.clipboardData).setData('text/plain', CLIP_MSG);
      e.preventDefault();
    } catch (err) { /* 瀏覽器不給改剪貼簿就算了，至少數字記到了 */ }
  });
  /* 剪下：題目區沒有可編輯的欄位，理論上不會發生 —— 但成本是一行。 */
  document.addEventListener('cut', function (e) {
    if (!isQuizOn()) return;
    behav.copy++;
    try {
      (e.clipboardData || window.clipboardData).setData('text/plain', CLIP_MSG);
      e.preventDefault();
    } catch (err) {}
  });
  /* ⚠️⚠️ 這一條是老師問「那滑鼠右鍵呢」的時候才想到的漏洞：
     選取文字之後**直接用滑鼠拖進另一個視窗**（例如 AI 的輸入框），
     那是 dragstart，**不會觸發 copy** —— 前面那兩道都攔不到。
     ★ 只擋題目區的文字拖曳；拼圖那邊的積木拖曳在別的頁面，不受影響。 */
  document.addEventListener('dragstart', function (e) {
    if (!isQuizOn()) return;
    var box = document.getElementById('question-container');
    if (box && box.contains(e.target)) { behav.copy++; e.preventDefault(); }
  });
  /* 切出視窗（換分頁、切到別的 App）。同樣只記次數，不做任何處置。 */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && isQuizOn()) { behav.away++; veil(true); pullQuestion(); }
    else if (!document.hidden) comeBack();
  });

  /* ── 失焦遮罩 ─────────────────────────────────────────
     ⚠️⚠️ 它**擋不住瞬間截圖**（見上面 CSS 那一段的說明）。
        擋到的是「一邊開著題目、一邊在旁邊的視窗跟 AI 打字」——
        切走題目就被蓋住，要切回來重看。
     ⚠️ 誤判是刻意容忍的：點到工作列、跳出通知、切輸入法都會遮起來。
        代價只有「點回來」一個動作，而反過來（漏掉）就完全沒有效果。
     ★ 遮罩**不擋作答**：它只蓋住畫面，不會清掉選的答案、不會停計時、
       更不會判定作弊。學生點回來就繼續。 */
  function veil(on) {
    var host = document.getElementById('quiz-screen');
    if (!host || host.classList.contains('hidden')) return;
    var el = document.getElementById('qz-veil');
    if (on) {
      if (el) return;
      el = document.createElement('div');
      el.id = 'qz-veil';
      el.className = 'qz-veil';
      el.innerHTML = '<b>👀 題目先蓋起來了</b>' +
        '<span>你切到別的視窗去了。<br>' +
        '點一下這裡就繼續 —— ' + (willSwap() ? '會<b>換一題新的</b>給你，不算答錯。' : '<b>答案和計時都留著</b>。') + '</span>';
      /* 點遮罩本身也能收起來（有些情況 focus 事件不會來，例如點到別的分頁再回來） */
      el.addEventListener('click', comeBack);
      host.appendChild(el);
    } else if (el) {
      el.remove();
    }
  }
  window.addEventListener('blur', function () { if (isQuizOn()) { behav.away++; veil(true); pullQuestion(); } });
  window.addEventListener('focus', comeBack);

  /* ── 浮水印 ───────────────────────────────────────────
     截圖會連它一起拍進去。它不阻止任何事 —— 作用是「這張圖上有我的座號」。
     ⚠️ pointer-events:none 寫在 CSS 裡，這裡不要再加任何會吃掉點擊的東西。 */
  function paintMark() {
    var el = document.getElementById('qz-mark');
    if (!el) return;
    var t = new Date();
    var stamp = String(t.getMonth() + 1) + '/' + t.getDate() + ' ' +
                String(t.getHours()).padStart(2, '0') + ':' +
                String(t.getMinutes()).padStart(2, '0');
    el.textContent = (user.cls || '') + '班 ' + (user.no || '') + '號　' + stamp;
  }

  /** 把每題的秒數濃縮成幾個數字 —— 不存整個陣列（history 有長度上限）

     ⛔⛔ 2026-09-11 加上 max，原因是實際遇到的事：
        某位學生 24 次挑戰全部「中位 1 秒／最快 0 秒／正確率 100%」，
        後來查出是用瀏覽器外掛自動作答。
     ★ 光有 med 和 min 分不出人和腳本 —— 真的很熟的學生也可能很快。
       **分得出來的是最慢那一題**：
         人　 一定有長尾（某題卡住、回頭重看）→ max 常常十幾二十秒
         腳本 每題都一樣快　　　　　　　　　 → max 和 min 幾乎相同
     ⇒ 「連最慢的一題都在 1 秒內」才是那個訊號，不是「平均很快」。
     ⚠️ 這只是記錄，引擎不會因為它擋任何人 ——
        擋不擋、怎麼處理，是老師看了教師端之後的決定。
     ⚠️ 要裝得像人，腳本得刻意做出隨機長尾；那已經不是
        「隨手裝個外掛」的層次了。這一層擋不死，但拉高了門檻。 */
  function pace() {
    var a = behav.t.slice().sort(function (x, y) { return x - y; });
    if (!a.length) return null;
    return { med: a[Math.floor(a.length / 2)], min: a[0],
             max: a[a.length - 1], n: a.length };
  }

  function startTimer() {
    clearInterval(timer); paintTimer();
    timer = setInterval(function () { seconds++; paintTimer(); }, 1000);
  }
  function paintTimer() {
    $('timer').textContent = String(Math.floor(seconds/60)).padStart(2,'0') + ':' + String(seconds%60).padStart(2,'0');
  }

  /* ── 每題倒數 ── */
  var qLeft = 0, qTick = null, timeouts = 0;   // timeouts：連續幾題時間到
  function paintCountdown() {
    var el = $('q-countdown'); if (!el) return;
    el.textContent = '⏳ 這題剩 ' + qLeft + ' 秒';
    var hot = qLeft <= 10;
    el.classList.toggle('bg-sky-100', !hot); el.classList.toggle('text-sky-700', !hot);
    el.classList.toggle('bg-rose-500', hot); el.classList.toggle('text-white', hot);
  }
  function stopCountdown() {
    clearInterval(qTick); qTick = null;
    var el = $('q-countdown'); if (el) el.classList.add('hidden');
  }
  function startCountdown() {
    stopCountdown();
    if (mode !== 'quiz') return;                 // 記憶補給站不限時
    qLeft = Q_LIMIT;
    var el = $('q-countdown'); if (el) el.classList.remove('hidden');
    paintCountdown();
    qTick = setInterval(function () {
      if (swapPending) return;                   // 題目被收走（離開就換題）時不算
      qLeft--; paintCountdown();
      if (qLeft <= 0) onTimeout();
    }, 1000);
  }
  /** 時間到：算答錯；連續第二次 ⇒ 這次挑戰作廢 */
  function onTimeout() {
    stopCountdown();
    if (mode !== 'quiz' || !current || explain) return;
    timeouts++;
    behav.timeout = (behav.timeout || 0) + 1;
    behav.t.push(Q_LIMIT);
    if (timeouts >= 2) { abortChallenge(); return; }
    picked = -1;
    if (rd) { readAfter(false, true); return; }
    wrong++; streak = 0;
    pool = shuffle(NODES[currentId].questions.slice());
    if (wrong >= MAX_WRONG) {
      saveStat();
      clearInterval(timer); stopCountdown(); hide('quiz-screen'); show('warning-screen'); return;
    }
    var hint = hintFor(current);
    if (hint) { showExplain(current, '', hint, true); return; }
    showModal('⏰ 時間到', '這題超過 ' + Q_LIMIT + ' 秒沒有作答，算答錯。連續兩題沒作答，這次挑戰就要從頭開始！');
    loadQuestion();
  }
  /** 連續兩題時間到：這次挑戰作廢，回到起點（和學習警示單一樣不記成績） */
  function abortChallenge() {
    saveStat();                                  // 已經真的作答過的題目照樣進逐題統計
    clearInterval(timer); stopCountdown(); endExplain();
    swapPending = false; timeouts = 0;
    hide('quiz-screen');
    if (rd) { rd.p = 0; rd.got = 0; rd.started = false; rd.reread = false; showReadPara(); }
    else show('study-screen');
    showModal('⏰ 連續兩題沒有作答', '連續兩題超過 ' + Q_LIMIT + ' 秒沒有作答，這次挑戰作廢，請從頭開始。準備好再按開始！');
  }

  /** 進度格：直接讀計數器那行字（連對: 3 / 10、第 2 / 10 題），不另外算一份 */
  function paintSteps() {
    var box = $('qz-steps'), m = String(($('score-counter') || {}).textContent || '').match(/(\d+)\s*\/\s*(\d+)/);
    if (!box || !m) return;
    var on = Number(m[1]) - (mode === 'practice' ? 1 : 0), n = Math.min(30, Number(m[2])), h = '';
    for (var i = 0; i < n; i++) h += '<i' + (i < on ? ' class="on"' : '') + '></i>';
    box.innerHTML = h;
  }
  /** 答對：上面閃一下（不擋作答）。原本答對就直接換題，學生不確定剛才那題到底對不對。 */
  function sayYes(text) {
    var host = $('quiz-screen'), old = document.querySelector('.qz-yes');
    if (old) old.remove();
    if (!host || host.classList.contains('hidden')) return;
    var el = document.createElement('div');
    el.className = 'qz-yes'; el.setAttribute('role', 'status'); el.textContent = text;
    host.appendChild(el);
    setTimeout(function () { el.remove(); }, 1400);
  }

  function loadQuestion() {
    picked = -1;
    if (rd && mode === 'quiz') {     // 段落閱讀模式：從這一段的題目出
      $('score-counter').textContent = readCounter();
      $('wrong-counter').textContent = '容錯: ' + (MAX_WRONG - wrong) + ' 題';
      if (!rd.pool.length) rd.pool = shuffle(curPara().qs.slice());
      current = rd.pool.shift();
    } else if (mode === 'practice') {
      $('score-counter').textContent = '第 ' + (prac.done + 1) + ' / ' + prac.total + ' 題';
      $('wrong-counter').textContent = '答對: ' + prac.right;
      $('next-btn').textContent = '送出答案';
    } else {
      $('score-counter').textContent = '連對: ' + streak + ' / ' + TARGET;
      $('wrong-counter').textContent = '容錯: ' + (MAX_WRONG - wrong) + ' 題';
    }
    if (!(rd && mode === 'quiz')) {
      if (!pool.length) pool = (mode === 'practice')
        ? (prac.spare.length ? [prac.spare.shift()] : [current])
        : shuffle(NODES[currentId].questions.slice());
      current = pool.shift();
    }

    var opts = current.options.map(function (t, i) { return { text:t, orig:i }; });
    current.shuffled = shuffle(opts);
    paintSteps();

    var html = '<h3 class="text-xl md:text-2xl font-black mb-6 text-slate-800 leading-relaxed">' + current.q + '</h3><div class="space-y-3">';
    current.shuffled.forEach(function (o, i) {
      html += '<div data-opt="' + i + '" id="opt-' + i + '" class="qz-opt p-4 border-2 border-slate-200 rounded-xl cursor-pointer '
           +  MAIN.optHover + ' transition text-lg font-bold text-slate-700 select-none">' + o.text + '</div>';
    });
    /* 段落閱讀模式：可以回頭看這一段課文（老師 11-06：「有課本對照」）。
       ★ 放在題目區裡面：離開畫面時整個題目區被拿掉，課文也一起收掉；攔複製、攔拖曳也照樣涵蓋。 */
    if (rd && mode === 'quiz') {
      html += '</div><details class="qz-peek mt-6 rounded-xl border-2 border-amber-200 bg-amber-50/60">'
           +  '<summary class="cursor-pointer select-none px-4 py-3 font-bold text-amber-800">📖 回頭看課文（第 ' + (rd.p + 1) + ' 段）</summary>'
           +  '<div class="study-note-box px-5 pb-4 text-slate-700 leading-relaxed space-y-3 text-base">' + paraHTML(curPara()) + '</div>'
           +  '</details><div>';
    }
    $('question-container').innerHTML = html + '</div>';
    qStart = Date.now();          // ★ 這一題從現在開始計時
    startCountdown();             // 每題倒數（只在正式挑戰）
    paintMark();                  // 時間會變，每題重畫一次
  }

  function selectOption(i) {
    if (mode === 'practice' && prac && prac.answered) return;   // 已經公布正解
    picked = i;
    document.querySelectorAll('.qz-opt').forEach(function (el, idx) {
      MAIN.optSel.forEach(function (c) { el.classList.remove(c); });
      if (idx === i) MAIN.optSel.forEach(function (c) { el.classList.add(c); });
    });
  }

  /**
   * 這一題答對了沒。
   * ★ 2026-08-17 起，題庫裡**沒有明碼答案** —— 只有一段雜湊（a）。
   *   判分改成「對學生選的那個選項算一次雜湊，和 a 比」。
   *   為什麼：這個 repo 是公開的，原本 `correct: 2` 按 F12 就看得到，
   *   學生根本不必問 AI。詳見 shared/anskey.js 開頭。
   * ⚠️ 舊題庫（還沒跑 hash-answers.js 的）仍然吃 correct ——
   *    不然忘了轉換就整份題庫判錯，那比洩題還糟。
   *    anskey.test.js 會盯著「內容檔裡不可以還有明碼答案」。
   */
  function isRight(item, picked) {
    if (window.ANSKEY && item.a) {
      return window.ANSKEY.check(item.q, item.shuffled[picked].text, item.a);
    }
    return item.shuffled[picked].orig === item.correct;
  }

  /* ── 答錯時的解釋（老師 2026-10-08）──────────────────────
     「答錯時會顯示答案解釋，但不是直接說答案內容，給 10 秒閱讀，
       不可失焦，5 秒後可略過」
     ★ 只說「該想到哪個觀念」，不標出正確選項：答錯就重新洗牌，
       這一題之後還會再遇到 —— 要讓他那時候是「想得出來」，不是「記得哪個」。
     ★ 倒數用 shared/readhold.js（和流程圖閱讀倒數同一套）：
       離開畫面就暫停、離開太久從頭算、有保險絲（報不出焦點的環境不會卡死）。
     ★ 2026-10-12 老師：「答錯暫停 3 秒有點久，改成 2 秒就好」⇒ 可略過的時間 5 秒 → **2 秒**。
       10 秒閱讀倒數照舊（讀滿 10 秒只是文字變「讀完了」，不會自動跳題）。
     ★ 「2 秒後可略過」算的是**看著畫面**的秒數：離開期間不算。
     ★ 記憶補給站也一樣（老師 10-08 第二次）：正解照常公布，提示附在下面，同樣 10 秒、2 秒後可按下一題。
     ⚠️ 沒寫提示的題目照舊直接下一題（兩學期目前每一題都有）。
     ⚠️ 沒載到 readhold.js 就不等 —— 少讀 10 秒，好過卡在一個不會動的按鈕。 */
  var EXPLAIN_SEC = 10, EXPLAIN_SKIP = 2;
  var explain = null;      // { hold, practice }
  function paintExplain(v) {
    var b = $('next-btn'), t = $('qz-ex-time');
    if (!explain) return;
    var left = v ? v.left : 0;
    var read = EXPLAIN_SEC - left;
    var canSkip = read >= EXPLAIN_SKIP;
    var pr = explain.practice;
    var last = pr && prac && prac.done + 1 >= prac.total;
    if (t) t.textContent =
      !v || left <= 0 ? (pr ? '✅ 讀完了，可以按下一題' : '✅ 讀完了，可以繼續作答') :
      v.state === 'reset' ? '⏸ 離開太久，從頭算（還要 ' + left + ' 秒）' :
      v.state === 'pause' ? '⏸ 已暫停：回到這個畫面才會繼續（還要 ' + left + ' 秒）' :
                            '請先讀一讀這段提示（' + left + ' 秒）';
    if (b) {
      b.disabled = !canSkip;
      b.classList.toggle('opacity-40', !canSkip);
      b.classList.toggle('cursor-not-allowed', !canSkip);
      /* 補給站沿用原本的「下一題／看結果」字樣（正解已經公布，這裡沒有「略過」的意思）。 */
      var go = pr ? (last ? '看結果' : '下一題 →') : (left <= 0 ? '繼續作答 →' : '略過 →');
      var wait = pr ? (last ? '看結果' : '下一題') : '略過';
      if (explain.read) { go = '換一題 →'; wait = '換一題'; }   // 段落閱讀模式：換同一段的另一題
      b.textContent = canSkip ? go : wait + '（' + (left - (EXPLAIN_SEC - EXPLAIN_SKIP)) + '）';
    }
  }
  function dropYes() { var y = document.querySelector('.qz-yes'); if (y) y.remove(); }
  function showExplain(item, mineText, hint, isTimeout) {
    dropYes();
    endExplain(); stopCountdown();
    explain = { hold: null };
    /* 計分要當下就更新（平常是 loadQuestion 才更新，而解釋畫面還沒載下一題）—— 
       不然學生會看到「連對 7」停在那裡，以為答錯不算。 */
    $('score-counter').textContent = '連對: ' + streak + ' / ' + TARGET;
    $('wrong-counter').textContent = '容錯: ' + (MAX_WRONG - wrong) + ' 題';
    paintSteps();
    $('question-container').innerHTML =
        '<div id="qz-explain" class="animate-pop">'
      +   '<p class="text-lg font-black text-rose-600 mb-3">' + (isTimeout ? '⏰ 時間到，這題算答錯（連續兩題沒作答會從頭開始）' : '❌ 這題答錯了，先別急著下一題') + '</p>'
      +   '<h3 class="text-lg md:text-xl font-black mb-3 text-slate-800 leading-relaxed">' + item.q + '</h3>'
      +   (isTimeout ? '' : '<p class="text-sm text-slate-500 mb-4">你選的是：<span class="font-bold text-rose-600 line-through">' + mineText + '</span></p>')
      +   '<div class="rounded-2xl border-2 border-amber-300 bg-amber-50 p-5">'
      +     '<div class="text-amber-700 font-black mb-2">💡 想一想</div>'
      +     '<p id="qz-ex-hint" class="text-lg font-bold text-slate-700 leading-relaxed">' + hint + '</p>'
      +   '</div>'
      +   '<p id="qz-ex-time" class="mt-4 text-sm font-bold text-slate-500"></p>'
      + '</div>';
    startExplainHold();
  }
  /** 10 秒倒數（章節測驗和記憶補給站共用）。 */
  function startExplainHold() {
    if (!window.READHOLD) { paintExplain(null); return; }
    explain.hold = window.READHOLD.start({
      sec: EXPLAIN_SEC,
      onTick: function (v) { paintExplain(v); },
      onDone: function () { paintExplain(null); }
    });
  }
  function endExplain() {
    if (explain && explain.hold) explain.hold.stop();
    explain = null;
    var b = $('next-btn');
    if (b) {
      b.disabled = false;
      b.classList.remove('opacity-40', 'cursor-not-allowed');
      b.textContent = '送出答案';
    }
  }
  /** 解釋畫面上按「略過／繼續」。還沒讀滿 EXPLAIN_SKIP（2 秒）就不理（按鈕本來也是灰的）。 */
  function explainNext() {
    var left = explain && explain.hold ? explain.hold.left() : 0;
    if (EXPLAIN_SEC - left < EXPLAIN_SKIP && left > 0) return;
    var pr = explain && explain.practice;
    var rdx = explain && explain.read;
    endExplain();
    if (pr) { practiceStep(); return; }    // 補給站：正解已公布 ⇒ 下一題／看結果
    if (rdx) { readNextQ(); return; }      // 段落閱讀模式：換同一段的另一題
    loadQuestion();
  }

  function checkAnswer() {
    if (explain) { explainNext(); return; }
    if (mode === 'practice') { practiceStep(); return; }
    if (picked === -1) { showModal('尚未作答', '請先選擇一個選項再送出！'); return; }
    stopCountdown(); timeouts = 0;    // 有送出答案 ⇒ 「連續時間到」歸零
    /* 這一題想了幾秒（上限 600 —— 中間去上廁所不必記成兩小時） */
    if (qStart) behav.t.push(Math.min(600, Math.round((Date.now() - qStart) / 1000)));
    var right = isRight(current, picked);

    /* ★ 逐題記一筆（2026-08-11）——「這一節下次該重講什麼」只有這個答得出來。
       ⚠️ 只累加在記憶體裡，**不是每答一題就寫 Firestore**。
          一次挑戰要連對 10 題、容錯 20 題，實際上可能作答幾十次；
          每次都寫的話，一堂課三十個人就是上千次寫入，
          而寫入額度是整個專案共用的。挑戰結束才寫一次。
       ⚠️ 沒載到 qstat.js 就跳過，不要讓它擋住答題。 */
    /* ⚠️ 一定要 window. 前綴。
       這一支的外殼是 `(function () {…})()` —— **沒有 global 參數**，
       而我第一版照著 combo.js／qstat.js 的樣子寫成 global.QSTAT，
       於是每按一次「送出答案」就丟 ReferenceError：
       global is not defined。
       症狀是「送出答案沒有反應」，而題目照樣停在畫面上。 */
    if (window.QSTAT) window.QSTAT.bump(runStat, current.q, right);

    if (rd && mode === 'quiz') { readAfter(right); return; }

    if (right) {
      score++; streak++;
      if (streak >= TARGET) { showResult(); return; }
      loadQuestion();
      sayYes('✅ 答對了！連對 ' + streak + ' 題');
      return;
    } else {
      wrong++; streak = 0;
      pool = shuffle(NODES[currentId].questions.slice());   // 答錯就重新洗牌，避免背題序
      if (wrong >= MAX_WRONG) {
        /* ⚠️ 這一條路（累積答錯太多 → 學習警示）以前直接離開，
           什麼都沒存。而**答錯 20 題的人，正是最需要知道他錯在哪的那一個** ——
           統計裡少掉的偏偏是最該看到的資料。 */
        saveStat();
        clearInterval(timer); stopCountdown(); hide('quiz-screen'); show('warning-screen'); return;
      }
      var hint = hintFor(current);
      if (hint) { showExplain(current, current.shuffled[picked].text, hint); return; }
    }
    loadQuestion();
  }

  /* ===================================================================
     記憶補給站（通關後的重複練習，老師 2026-10-05）
     ★ 每次 PRACTICE.size 題（10）：先出「他自己在這一章答錯過」的題目
       （答對率最低的先），不夠再隨機補滿。資料來源是本來就有的逐題紀錄
       modules.{模組}.qstat —— 不新增任何資料。
     ★ 每題送出後**當場公布正解**，結束列出答錯的題目。
     ⚠️ 不計分、不寫闖關紀錄、不進題目統計（runStat 不累加）——
        重複練習會把答對率灌高，教師端「題目分析」（還有 arena 每天的難度分級）都讀那一份。
     ★ 一律「離開就換題」（見 pullQuestion），換成這一輪沒有的題目。
     =================================================================== */
  /** 挑題（老師 10-05 第二版）：答錯過的**隨機**挑最多 maxWeak 題，其餘從答對過／沒做過的任選；
      沒有錯題就全部任選。回傳 { pick, spare, weak }。
      ⚠️ 錯題是「隨機挑」不是「答對率最低的固定那幾題」：補給站不記錄，
         錯題清單不會因為練習而改變 —— 固定挑的話每一輪都是同樣那 5 題。
      ★ spare（備用題）給「離開就換題」用：先拿非錯題，再拿剩下的錯題。 */
  function pickPractice(qs, mine, size, maxWeak) {
    var weak = [], rest = [], seen = {};
    shuffle(qs.slice()).forEach(function (q) {
      if (!q || !q.q || seen[q.q]) return;          // 整章挑戰合併了小節，題目會重複
      seen[q.q] = 1;
      var e = (mine || {})[window.QSTAT ? window.QSTAT.id(q.q) : ''];
      var n = e ? Number(e.n) || 0 : 0, ok = e ? Number(e.ok) || 0 : 0;
      (n > ok ? weak : rest).push(q);
    });
    var w = weak.slice(0, maxWeak);
    var pick = w.concat(rest.slice(0, size - w.length));
    if (pick.length < size) pick = pick.concat(weak.slice(w.length, w.length + size - pick.length));
    var used = {}; pick.forEach(function (q) { used[q.q] = 1; });
    var spare = rest.concat(weak).filter(function (q) { return !used[q.q]; });
    return { pick: shuffle(pick), spare: spare, weak: w.length };
  }

  /** 已通關章節的題目（去重） */
  function passedQuestions() {
    var out = [];
    passedIds.forEach(function (id) {
      if (readOn(id)) out = out.concat(readQuestions(id));          // 段落閱讀模式上線後，補給站出新題庫
      else if (NODES[id]) out = out.concat(NODES[id].questions);
    });
    return out;
  }

  /** 章節選單底下那張卡：有通關的章節才開 */
  function paintPractice() {
    var b = $('qz-practice-go'); if (!b) return;
    if (passedIds.length) {
      b.disabled = false;
      b.textContent = '開始補給（從已通關的 ' + passedIds.length + ' 個章節出題）';
    } else {
      b.disabled = true;
      b.textContent = '🔒 通關任一章節後開放';
    }
  }

  /** 公布正解的時候按鈕外觀不一樣；正式挑戰要換回來 */
  function practiceChrome(on) {
    ['target-counter', 'timer', 'q-countdown'].forEach(function (id) {
      var el = $(id); if (el) el.classList.toggle('hidden', !!on);
    });
    var b = $('next-btn'); if (b) b.textContent = '送出答案';
  }

  function startPractice() {
    endExplain(); stopCountdown();
    var qs = passedQuestions();
    if (!PRACTICE || !qs.length) return;
    var go = function (mine) {
      var p = pickPractice(qs, mine, PRACTICE.size, PRACTICE.weak);
      mode = 'practice';
      prac = { total: p.pick.length, done: 0, right: 0, wrongs: [], spare: p.spare,
               weak: p.weak, answered: false };
      pool = p.pick;
      behav = { t: [], copy: 0, away: 0, swap: 0, timeout: 0 };
      swapPending = false;
      practiceChrome(true);
      ['chapter-screen', 'study-screen', 'result-screen', 'warning-screen', 'practice-screen']
        .forEach(function (id) { if ($(id)) hide(id); });
      show('quiz-screen');
      $('current-chapter-title').textContent = PRACTICE.label + '｜已通關的 ' + passedIds.length + ' 個章節';
      paintMark();
      loadQuestion();
    };
    /* 讀他自己的逐題紀錄；讀不到就全章隨機（不擋練習） */
    if (window.REPORT && window.REPORT.get) {
      window.REPORT.get(C.moduleId).then(function (m) { go((m && m.qstat) || {}); })
        .catch(function () { go({}); });
    } else go({});
  }

  function practiceStep() {
    if (prac.answered) {                       // 已公布正解 ⇒ 下一題／看結果
      prac.answered = false;
      prac.done++;
      if (prac.done >= prac.total) { practiceEnd(); return; }
      loadQuestion();
      return;
    }
    if (picked === -1) { showModal('尚未作答', '請先選擇一個選項再送出！'); return; }
    var right = isRight(current, picked);
    var ans = -1;
    current.shuffled.forEach(function (o, i) { if (ans < 0 && isRight(current, i)) ans = i; });
    prac.answered = true;
    if (right) prac.right++;
    else prac.wrongs.push({ q: current.q, mine: current.shuffled[picked].text,
                            ans: ans >= 0 ? current.shuffled[ans].text : '' });
    document.querySelectorAll('.qz-opt').forEach(function (el, i) {
      MAIN.optSel.forEach(function (c) { el.classList.remove(c); });
      el.classList.add('cursor-default');
      if (i === ans) el.classList.add('bg-emerald-100', 'border-emerald-500', 'text-emerald-800');
      else if (i === picked) el.classList.add('bg-rose-100', 'border-rose-500', 'text-rose-800');
    });
    var fb = document.createElement('p');
    fb.id = 'prac-fb';
    fb.className = 'mt-5 text-lg font-black ' + (right ? 'text-emerald-600' : 'text-rose-600');
    fb.innerHTML = right ? '✅ 答對了！'
      : '❌ 正確答案是：<span class="text-emerald-700">' + (ans >= 0 ? current.shuffled[ans].text : '—') + '</span>';
    $('question-container').appendChild(fb);
    $('wrong-counter').textContent = '答對: ' + prac.right;
    $('next-btn').textContent = (prac.done + 1 >= prac.total) ? '看結果' : '下一題';
    /* 補給站：答錯時把「想一想」也附上。
       ⛔ 老師 2026-10-08：「練習測驗時應該也要有相同提示」——和章節測驗一樣
          10 秒閱讀、離開就暫停、2 秒後才能按下一題（10-12 由 5 秒改 2 秒）（原本 10-08 第一版是不限時）。 */
    var ph = right ? '' : ((current.x && ans >= 0 && window.ANSKEY && window.ANSKEY.open)
      ? window.ANSKEY.open(current.q, current.shuffled[ans].text, current.x)      // 段落題庫：答錯說明
      : hintFor(current));
    if (ph) {
      var hp = document.createElement('p');
      hp.id = 'prac-hint';
      hp.className = 'mt-3 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-base font-bold text-slate-700 leading-relaxed';
      hp.innerHTML = '💡 ' + ph;
      $('question-container').appendChild(hp);
      var tm = document.createElement('p');
      tm.id = 'qz-ex-time';
      tm.className = 'mt-3 text-sm font-bold text-slate-500';
      $('question-container').appendChild(tm);
      endExplain();
      explain = { hold: null, practice: true };
      startExplainHold();
    }
  }

  function practiceEnd() {
    hide('quiz-screen');
    practiceChrome(false);
    $('prac-chapter').textContent = '從已通關的 ' + passedIds.length + ' 個章節出題'
      + (prac.weak ? '（其中 ' + prac.weak + ' 題是你之前答錯過的）' : '（你在這些章節沒有答錯過的題目，全部隨機）');
    $('prac-score').textContent = prac.right + ' / ' + prac.total;
    $('prac-msg').textContent = prac.right === prac.total ? '全部答對！記憶補給完成 💪'
      : (prac.right * 2 >= prac.total ? '不錯！下面這幾題再看一次就更穩了。'
                                       : '這一章值得再讀一次重點，下面是答錯的題目。');
    $('prac-review').innerHTML = prac.wrongs.map(function (w) {
      return '<div class="bg-rose-50 border border-rose-100 rounded-xl p-4">'
           +   '<div class="font-bold text-slate-800 mb-2">' + w.q + '</div>'
           +   '<div class="text-sm text-rose-600">你選的：' + w.mine + '</div>'
           +   '<div class="text-sm text-emerald-700 font-bold">正確答案：' + w.ans + '</div>'
           + '</div>';
    }).join('');
    mode = 'quiz';
    show('practice-screen');
  }

  /** 把這一次挑戰累積的逐題紀錄寫進進度文件（只寫一次） */
  function saveStat() {
    if (!window.QSTAT || !window.REPORT || !Object.keys(runStat).length) return;
    var m = runStat;
    runStat = {};                       // 先清掉，避免重複送出同一批
    window.REPORT.qstat(C.moduleId, m).catch(function (e) {
      /* 統計存不進去不可以影響闖關 —— 它是給老師看的，不是學生的成績。 */
      console.warn('[qstat] 題目統計沒存成功（不影響闖關）', e);
    });
  }

  function showResult() {
    clearInterval(timer); stopCountdown();
    hide('quiz-screen'); show('result-screen');

    $('res-class').textContent = user.cls; $('res-no').textContent = user.no; $('res-name').textContent = user.name;
    var t = new Date();
    $('res-date').textContent = t.getFullYear() + '/' + String(t.getMonth()+1).padStart(2,'0') + '/' + String(t.getDate()).padStart(2,'0');
    $('res-chapter').textContent = NODES[currentId].title;

    var dur = String(Math.floor(seconds/60)).padStart(2,'0') + ':' + String(seconds%60).padStart(2,'0');
    var total = score + wrong;
    var rate = Math.round((score / total) * 100);

    $('res-duration').textContent = dur;
    $('res-rate').textContent = rate + '%'; paintStars(rate);
    $('res-correct').textContent = score; $('res-total').textContent = total;
    $('pass-msg').textContent = rd
      ? (wrong === 0 ? '全部 ' + rd.sec.paras.length + ' 段課文零失誤！' : '讀完全部 ' + rd.sec.paras.length + ' 段課文，完成挑戰！')
      : praise(wrong === 0, rate);
    $('cert-return-btn').textContent = '完成挑戰';

    saveStat();          // ★ 逐題統計：一次挑戰只寫這一次

    // 回報到統一進度（hub 才會亮燈）；星等一律走 GRADING，不在這裡寫死門檻。
    // extra 的欄位只寫進 history，供事後檢視證書用（原本是另一個 quiz_records 集合）。
    if (window.REPORT && window.GRADING) {
      var star = window.GRADING.ethicsStar(rate);
      /* ★ pace／copy／away 是給老師看的參考，不影響星等，也不影響過關。 */
      var extra = { duration: dur, correct: score, total: total,
                    pace: pace(), copy: behav.copy, away: behav.away };
      /* ⚠️ 不可以寫成 swap: undefined —— Firestore 遇到 undefined 會整筆拒收，
            11501 的成績就記不進去了。只有開了換題的學期才加這一格。 */
      if (swapOn() || rd) extra.swap = behav.swap;
      extra.timeout = behav.timeout || 0;         // 每題倒數：時間到幾題（老師 11-06）
      if (rd) { extra.mode = 'read'; extra.paras = rd.sec.paras.length; }   // 段落閱讀模式的紀錄（給老師分辨新舊）
      window.REPORT.unit(C.moduleId, currentId, {
        star: star, score: rate,
        extra: extra
      }).then(paintBadges)
        .catch(function (e) { console.error('回報進度失敗', e); });
    }
    rd = null;
  }

  /* ── 通關標記 ────────────────────────────────────────── */
  function paintBadges() {
    if (!window.REPORT) return Promise.resolve();
    return loadRoute().then(function () { paintRoute(); return window.REPORT.get(C.moduleId); }).then(function (mod) {
      /* ★ 2026-08-19 老師回報：「小卡顯示三星，點進去卻沒看到那一個單元獲得？」
         2026-08-11 以前的舊章節測驗頁只寫 stars，沒有寫 units
         （「哪一章過了」存在另一個集合，用班級座號姓名比對）。
         hub 讀 stars 有三顆、這裡讀 units 是空的，兩邊各說各話。
         ⇒ 先試著從 history 把 units 補回來（見 report.js 的 backfillUnits）。 */
      var u0 = (mod && mod.units) || {};
      if (Object.keys(u0).length || !mod || !(mod.stars > 0)) return mod;
      if (!window.REPORT.backfillUnits || !window.GRADING) return mod;
      return window.REPORT.backfillUnits(C.moduleId, window.GRADING.ethicsStar)
        .then(function (fixed) { return fixed || mod; })
        .catch(function (e) { console.error('補回章節明細失敗', e); return mod; });
    }).then(function (mod) {
      var units = (mod && mod.units) || {}, done = 0;
      passedIds = ORDER.filter(function (id) { return units[id] && (units[id].star || 0) > 0; });
      unitStars = {};
      Object.keys(units).forEach(function (id) { unitStars[id] = Number(units[id] && units[id].star) || 0; });
      paintPractice();
      document.querySelectorAll('.qz-open').forEach(function (btn) {
        var id = btn.getAttribute('data-ch');
        btn.querySelectorAll('.pass-badge').forEach(function (el) { el.remove(); });
        btn.classList.remove('ring-2','ring-emerald-400');
        var u = units[id];
        if (u && (u.star || 0) > 0) {
          done++;
          var badge = document.createElement('span');
          badge.className = 'pass-badge ml-1 whitespace-nowrap text-amber-500 font-black';
          badge.textContent = '✅' + '★'.repeat(u.star);
          btn.appendChild(badge);
          // 通關的小節按鈕加綠框；章節大標題不加（文字外面多一圈方框，看起來像選取錯誤）
          if (!btn.classList.contains('text-left')) btn.classList.add('ring-2','ring-emerald-400');
        }
      });
      var info = $('chapter-progress');
      if (info) {
        /* ★ 2026-11-10：和闖關基地同一套（GRADING.moduleStars：有各章紀錄就以各章為準）。
             以前讀匯總欄位 stars，記少了就會和闖關基地對不起來。 */
        var st = (mod && mod.stars) || 0;
        if (window.GRADING && window.GRADING.moduleStars && mod) {
          var one = {}; one[C.moduleId] = mod;
          if ((window.GRADING.STAR_MODULES || []).indexOf(C.moduleId) >= 0) st = window.GRADING.moduleStars(one, C.moduleId);
        }
        /* ⚠️ 有星星卻一個章節都對不上 —— 連 history 都救不回來的舊資料。
           這時候**不可以**說「還沒有通關的章節」：那和小卡上的星數互相打臉，
           學生會以為成績不見了。照實說：星數還在，明細找不到。 */
        info.innerHTML = done
          ? '已通關 <span class="hl-b">' + done + '</span> / ' + ORDER.length + ' 個章節，累積 <span class="text-amber-500 font-black">⭐ ' + st + '</span>'
          : (st > 0
             ? '你已經有 <span class="text-amber-500 font-black">⭐ ' + st + '</span>，'
               + '但這些是<b>舊版</b>留下的紀錄，查不到是哪幾章 —— '
               + '<span class="hl">星數不會消失</span>，重做任何一章就會重新標記。'
             : '還沒有通關的章節，挑一個開始吧！');
      }
    }).catch(function (e) { console.error('讀取進度失敗', e); });
  }

  /* ===================================================================
     6. 事件（全部用委派，不在 HTML 裡寫 onclick）
     =================================================================== */
  function bind() {
    document.addEventListener('click', function (e) {
      var t = e.target.closest('.qz-open');   if (t) { openChapter(t.getAttribute('data-ch')); return; }
      var c = e.target.closest('.qz-cert');   if (c) { viewCertificate(c.getAttribute('data-rec')); return; }
      var o = e.target.closest('.qz-opt');    if (o) { selectOption(+o.getAttribute('data-opt')); return; }
    });
    $('start-quiz-btn').addEventListener('click', startQuiz);
    $('next-btn').addEventListener('click', checkAnswer);
    $('back-chapters-btn').addEventListener('click', function () {
      if (rd) { clearInterval(timer); endExplain(); rd = null; }   // 段落挑戰中途離開：這一次作廢（和舊模式一樣不記錄）
      stopCountdown();
      hide('study-screen'); show('chapter-screen');
    });
    $('warn-back-btn').addEventListener('click', function () {
      hide('warning-screen');
      if (rd) { rd.p = 0; rd.got = 0; rd.started = false; rd.reread = false; showReadPara(); return; }   // 從第一段重讀
      show('study-screen');
    });
    $('cert-return-btn').addEventListener('click', function () { hide('result-screen'); show('chapter-screen'); });
    $('modal-ok').addEventListener('click', function () {
      $('modal').classList.remove('flex'); $('modal').classList.add('hidden');
    });
    $('hist-close').addEventListener('click', function () {
      closeActionModal();
      var card = locked && $('qz-practice');
      if (card) {
        if (card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.add('ring-4', 'ring-amber-400');
        setTimeout(function () { card.classList.remove('ring-4', 'ring-amber-400'); }, 2000);
      }
    });
    $('hist-again').addEventListener('click', function () {
      if (locked) return;                      // 已滿星：按鈕藏起來了，保險再擋一次
      proceedToStudy(); closeActionModal();
    });

    if (PRACTICE) {
      $('qz-practice-go').addEventListener('click', startPractice);
      $('prac-again').addEventListener('click', startPractice);
      $('prac-back').addEventListener('click', function () { hide('practice-screen'); show('chapter-screen'); });
    }
  }

  /* ===================================================================
     7. 對外介面：給 quiz-firebase.js 用
     =================================================================== */
  window.QUIZ = {
    /* ⚠️ 這裡**刻意不再暴露 content 與 nodes**。
       原本寫著 content: C, nodes: NODES —— 那等於把剛才 delete 掉的
       題庫又從另一個名字端出去（Console 打 QUIZ.content 一樣整批帶走）。
       ★ 沒有任何呼叫端在用它們（quiz-firebase 只檢查 window.QUIZ 在不在）。
         真的有人要用，請傳「要用的那一小塊」，不要整份。 */
    moduleId: C.moduleId,
    // 身分確定後呼叫（快取或名冊都走這裡）
    setUser: function (me) {
      if (!me) return;
      user.cls = me.cls; user.no = me.no; user.name = me.name;
      identified = true;
      enterChapters();
    },
    isIdentified: function () { return identified; },
    failIdentity: function (msg) {
      var el = $('sso-msg'); if (el) el.textContent = msg || '無法確認身分，請回闖關基地重新登入。';
    },
    refreshBadges: paintBadges,
    openLinked: openLinked
  };

  /* ===================================================================
     8. 啟動
     =================================================================== */
  render();
  bind();
  coverMenu();

  // 快速通道：闖關基地已快取身分時直接進章節頁，不讓學生看到「正在確認身分…」
  var cached = (window.SSO && window.SSO.me) ? window.SSO.me() : null;
  if (cached) window.QUIZ.setUser(cached);

})();
