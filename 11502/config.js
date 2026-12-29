/* =====================================================================
   全站共用設定（單一來源 Single Source of Truth）
   ---------------------------------------------------------------------
   ★ 換後端網址、換學期、改班級密碼……都只改這一支，其他頁面自動跟著變。
   ★ 每個網頁在其他 <script> 之前先載入：
        <script src="config.js"></script>
   ★ 計分規則另見 shared/grading.js；身分守門見 shared/guard.js
   ---------------------------------------------------------------------
   ⚠️ 這支的內容要與 11501/config.js 保持「結構相同、值不同」，
      不要只改一邊。上學期版本改了什麼，這邊通常也要跟。
   ===================================================================== */
window.CONFIG = {

  // ── 學期 ────────────────────────────────────────────────
  TERM: '11502',

  //   第 1 週的星期一。每週評分與出席週次都以它為準。
  //   ⚠️ 這與 shared/semester.js 的學期界線（2027-02-01）是兩回事：
  //      界線決定「現在算哪個學期」，TERM_START 決定「這是第幾週」。
  TERM_START: '2027-02-08',

  //   闖關基地的檔名：guard.js／sso.js 導回登入時用這個
  //   兩學期都是 hub.html（學期由資料夾表達），保留這個設定是為了讓
  //   shared/ 底下的頁面也能取得正確的入口
  HUB_PAGE: 'hub.html',

  // ── Firebase（上下學期同一個專案）──────────────────────
  //   決定「連到哪個資料庫、用哪組權限」的是 apiKey / authDomain / projectId，
  //   這幾項全站一致，集中在這裡。
  //   appId 與 measurementId 只影響 Google Analytics 的來源歸屬，
  //   各頁在同一個 Firebase 專案下註冊了不同的 Web App，因此由各頁自行覆蓋：
  //     const cfg = Object.assign({}, window.CONFIG.FIREBASE, { appId: '…', measurementId: '…' });
  FIREBASE: {
    apiKey: "AIzaSyC7VHP2O52poMDEprwQyrpglVmbxhoteT0",
    authDomain: "suyungsheng-5f948.firebaseapp.com",
    projectId: "suyungsheng-5f948",
    storageBucket: "suyungsheng-5f948.firebasestorage.app",
    messagingSenderId: "85509938573",
    appId: "1:85509938573:web:25a2f4459ab4b2c06771c4",   // 預設＝闖關基地／教師端
    measurementId: "G-J5Y45Z3XPW"
  },

  // Firestore 集合名稱
  /* Google Classroom（繳交審核頁 shared/review.html 用，可以留空）
     留空的話審核頁仍然能用，只是不會列出繳交狀況，要自己開 Classroom 看。

     GAS_URL 是 shared/classroom.gs 部署出來的網頁應用程式網址（結尾 /exec）。
     部署步驟寫在那支 .gs 的開頭，約五分鐘。

     ⚠️ 通行碼（QUERY_KEY）**不要**寫在這裡 —— 這個 repo 是公開的。
        在審核頁上輸入一次就好，會記在那台瀏覽器裡。 */
  CLASSROOM: {
    GAS_URL: 'https://script.google.com/macros/s/AKfycbzGQQWlGGUKmyBR6gETbbEluFl_jjyE4Rd7W24HgizSfYHP8LJ3thIF9kCtHb4TAYzf7A/exec'        // 例：https://script.google.com/macros/s/AKfy…/exec
  },

  /* AI 引導（「動手之前」那一步的「問問看」，shared/aiguide.gs）
     留空的話整個功能不出現 —— 圈選、先寫再對照、積木拼圖都照常。

     ⚠️ 這裡的 KEY 和 CLASSROOM 那支不一樣，**必須**寫在這裡。
        因為呼叫的人是學生，不可能叫每個學生自己輸入通行碼。
        而這個 repo 是公開的 → 這組通行碼等於是公開的。

     所以它擋不住有心人，真正的防線在 aiguide.gs 那邊：
       · 題目與「不可以說出口的內容」由 GAS 自己抓，前端改不了
       · 每天總量上限 DAILY_CAP ← ★ 這個才是總閘門
       · 每個學生每天上限 PER_SID_CAP

     ⚠️ PER_SID_CAP 擋不住有心人 —— sid 是前端送的，可以偽造。
        它擋的是「同一個學生一直按」，不是攻擊。
        真的被亂用的話：改掉 GAS 的 QUERY_KEY，再改這裡推一次就好。

     ⚠️ GAS 重新部署時要選「管理部署作業 → 編輯 → 版本：新版本」。
        按「新增部署作業」會產生**另一個網址**，這裡就對不上了。 */
  AIGUIDE: {
    GAS_URL: 'https://script.google.com/macros/s/AKfycbzK3CRfHHPgw8YbP5EBOtmxJQ4GbTt1NG5UqxqCsH17q0_gUvbP9kzNfSJc25J9PrrZBw/exec',
    /* ⚠️ 留空 ＝ 學生端的「問問看」**整塊不會出現**。
       askai.js 的 enabled() 要 GAS_URL 和 KEY 兩個都有才啟用 ——
       只填網址不填通行碼，畫面上不會有任何說明，就只是那顆按鈕不見了。
       （狀態檢查頁的第 ⑥ 張卡會把這件事講出來。）

       怎麼填：Apps Script →「專案設定 → 指令碼屬性」新增一列
       QUERY_KEY，值自己想一組，再把同一組字串貼進下面。

       ★ 這組通行碼會出現在 config.js，也就是**學生看得到**。
         它擋的是「別人拿你的部署網址亂用」，不是擋學生 ——
         真正的防線是 GAS 那邊的 DAILY_CAP / PER_SID_CAP / DAILY_TOKEN_CAP。
       ⚠️ Gemini／Claude 的金鑰**絕對不要**寫在這裡。
         那些只放 GAS 的指令碼屬性，這個 repo 是公開的。 */
    KEY: 'scratch'
  },

  // ★ Scratch 星星由誰寫（2026-09-28）—— 這是唯一的開關，改這一行就切換、改回來就還原。
  //   false：學生頁面自己寫星星（以前的做法）
  //   true ：後端批改完順便寫（學生改不到的那一份為準），學生頁面不再寫；
  //          每週評分、成長曲線的 Scratch 得星改用後端的紀錄。
  //   ⚠️ 打開之前：先在「🔍 可疑紀錄」④ 用「套用到學生頁面」重建一次。
  SCRATCH_TRUST_BACKEND: true,

  // ★ 每週得星的歷程要夾上限（2026-12-22，只有下學期開）
  //   history 是學生瀏覽器寫的。打開之後：每一關加總最多只算到「實際拿到的星數」，
  //   不認得的關卡、學生自己寫的作品星與加分一律不算。規則在 shared/grading.js 的 capHistory。
  HISTORY_CAP_TO_STARS: true,
  // ★ 資訊倫理「段落閱讀模式」上線日（老師 2026-11-06：先閱讀課本段落再出題、答錯公布正解和理由）。
  //   這一天以前照舊（連對 10 題）；網址加 ?preview=read 可以先試做。要延後就改日期，要關掉就改成 ''。
  //   ★ 原定 11/25；老師 11/24 課程告一段落，提早一天上線。
  READ_MODE_FROM: '2026-11-24',
  // 作答中離開（切分頁、網址列 AI 模式、Gemini 側邊欄、擷取工具）⇒ 題目文字先拿掉，
  // 回來換一題（shared/quiz-engine.js）。不扣分、不歸零連對。（11501 也在 2026-11-06 開了）
  QUIZ_SWAP_ON_LEAVE: true,

  COLLECTIONS: {
    PROGRESS: '11502-progress',
    // ★ 2026-07-29 名冊已合併為跨學期共用的 roster（見 shared/docs/03）
    //   驗證碼不在這裡，本體在 secret 集合，學生讀不到
    ROSTER:   'roster',
    CONFIG:   '11502-config',
    GRADER:   '11502-grader',
    SUBMISSIONS: '11502-scratch-submissions',
    // 全班冒險地圖（老師 2026-12-10）：每班一份「全班完成幾個任務」，教師端寫、學生端讀
    //   ⚠️ 只有加總，沒有任何個人資料（學生讀得到）
    CLASSMAP: '11502-classmap'
  },

  // 跨學期共用的集合（同一批學生，只需要一份）
  //   ★ 2026-08-04：驗證碼備援整套移除，secret／session／config-auth
  //     都不再使用（Firebase 已停用匿名登入，那套本來就不能用了）。
  SHARED: {
    ROSTER: 'roster'      // 名冊：姓名／班級／座號
  },

  // ── 後端服務 ────────────────────────────────────────────
  //   共用後端 shared/backend.ipynb 啟動後的固定網域。
  //   上下學期共用同一本 notebook、同一個網域，靠請求裡的 term 參數分學期。
  //   ⚠️ 換網域時，這裡與 11501/config.js 都要改。
  SERVER_URL: 'https://flanking-snort-cyclic.ngrok-free.dev',

  /*   運算思維 OCR 專用的後端。留空 = 和上面共用一台。
   *
   *   ⚠️⚠️ 為什麼會有這一項：OCR 會把 Colab 的兩顆 CPU 吃滿，
   *      而 Scratch 批改雖然不搶同一個閘門，卻會被 CPU 爭用拖慢；
   *      更明顯的是 /health 回得慢 → 學生端連三次逾時 → 判離線、
   *      把按鈕鎖住，後端明明還活著。
   *   ⇒ 兩門課同一節要一起上時，把 OCR 拆到第二台 Colab
   *      （第二個 ngrok 帳號有自己的 dev domain），互不影響。
   *
   *   ⚠️ 兩台跑的是**同一本 backend.ipynb**，差別只在裝什麼、設什麼：
   *        這台（OCR）  → 要跑步驟 1b（PaddleOCR）、要設 CLASS_PASSCODE
   *        另一台（Scratch）→ 跳過 1b，要設 ANTHROPIC_API_KEY（2026-12-01 起批改只用付費 Claude）
   *      兩台都要設 NGROK_TOKEN（各自帳號的）與 FIREBASE_SA。
   *   ⚠️ 只開一台時就把這裡留空 —— 留空會自動退回 SERVER_URL，
   *      不會因為「忘了改回來」而連到一台沒開的機器。 */
  OCR_SERVER_URL: 'https://shuffle-unclaimed-jovial.ngrok-free.dev',

  //   班級密碼：需與 Colab Secrets 的 CLASS_PASSCODE2 一致（留空 = 後端不檢查）
  CLASS_PASS: '1502class',

  //   前端需要後端具備的功能（對應 /api/health 回傳的 features）
  //   ⚠️ 只在「前端新寫的功能依賴新的後端端點」時才加一項；
  //      單純改後端內部邏輯不必動這裡，版本號也不必寫進前端。
  BACKEND_FEATURES: ['queue', 'ocr_queue', 'models_from_secrets', 'term_param', 'fs_auth', 'sa_auth'],

  //   作品備份用的 Google Apps Script（shared/filebackup.gs 部署後的網址）
  //   ★ 上下學期共用同一支部署：路徑為 <根>/學期/單元/班級/座號/檔名，
  //     學期由請求帶的 term 決定（腳本內有白名單，亂傳會被擋下）。
  //     兩支 config.js 這一行必須完全相同。
  GAS_UPLOAD_URL: 'https://script.google.com/macros/s/AKfycbw561cen7oZg-OnuWjLTMRRs1IRy0eQI8LL-X3vyz0I_bVxxAhLhisHaokI6kiz3YjxYA/exec',

  //   上傳通行碼：需與 Apps Script「指令碼屬性」的 UPLOAD_KEY 一致。
  //   ⚠️ 這是公開值（學生按 F12 看得到），作用是擋掉不知道網址的外人隨機掃描，
  //      不是拿來擋學生的。兩學期填同一個值。
  GAS_UPLOAD_KEY: 'c115-upload',

  // ── 10 個程式設計單元（模擬器關卡／作品備份／教師端共用）──
  //   [單元代號, 名稱]；順序即關卡編號 01～10
  //
  //   ★ 2026-08-04 定案。難度刻意排成連續的：
  //     1–3 函式積木（自訂積木 → 參數 → 綜合）
  //     4   遊戲（事件、偵測、變數）
  //     5   排序的兩個原子動作先單獨練 —— 沒有這一關，
  //         第 6 關要一次跨過「巢狀迴圈」與「交換」兩個新概念
  //     6–7 兩種排序法
  //     8–9 兩種搜尋法（二元搜尋需要「已排序」的前提，所以排在排序之後）
  //     10  效率比較收尾，對應 108 課綱運算思維的「演算法效率」
  /* ── 積木拼圖新制（2026-12-25，和上學期同一套）──
     拼流程圖 → 積木拼圖三題（基本題 2⭐、變化題①② 依難度各 +1 或 +2⭐，見 GRADING.puzzleWeights），後端重新執行程式才給星；不再上傳 .sb3。
     改成 false ⇒ 回到舊的程式拼圖＋上傳 Scratch 作品加分。
     ⚠️ 後端要有 /api/puzzle/verify（11502/backend.ipynb，2026-12-25 起）：還沒重跑 Colab 時，學生的程式會先存著、之後自動補送。 */
  PUZZLE: true,

  /* ⚠️⚠️ 備課用：把「依序開放」整個關掉，十關全部打開。 ⚠️⚠️
     ---------------------------------------------------------------
     ★ 為什麼有這個開關
       十關的內容還在寫。要調第 7 關，卻得先把前六關全部通關一次
       （每一關都要上傳作品讓 Colab 批改到 2⭐）——
       那不是「謹慎」，是讓人乾脆不改。

     ★ 為什麼敢開
       下學期 2027-02-01 才開始。在那之前，安全規則本來就只讓
       測試帳號寫得進 11502-progress，沒有學生在跑這些頁面。

     ★ OPEN_ALL_UNITS 到這一天為止就自己失效
       「記得開學前關掉」不是一個機制，是一個願望。
       過了 OPEN_ALL_UNITS_UNTIL，GRADING.openAll() 就回 false，
       依序開放自動回來 —— 忘記的成本從「整學期沒有鎖」
       降成「某一天開始學生要照順序走」。
       ⇒ 開著的時候，闖關地圖和關卡頁都會掛一條**橘色橫幅**（含到期日），
         不是安靜地生效 —— 那是設計的一部分，不要拿掉。
       ⇒ 過期之後 shared/tests/openall.test.js 會變紅，提醒你把設定清掉。
     --------------------------------------------------------------- */
  OPEN_ALL_UNITS: true,
  OPEN_ALL_UNTIL: '2027-01-25',      // ← 下學期開學前。請改成你自己的日期

  /* 闖關排行賽：下學期後端要 Google 登入憑證才認得是本人（shared/arena.js；2026-12-28） */
  ARENA_AUTH: true,

  /* ── 闖關路線：依進度解鎖（老師 2026-11-18 定案）─────────────
     一律從程式設計開始；判斷寫在 shared/route.js，闖關基地、程式關卡頁、閱讀測驗、
     運算思維、教師端都看這一份。上面的備課模式（OPEN_ALL_UNITS）開著時全部開放。
       stages[i].units          這個 Stage「再做」的程式關卡（要先完成「先做」才開）
       stages[i].thinking       運算思維最多可以做到幾題（也是開程式關卡的門檻）
       stages[i].sections       這個 Stage「先做」的閱讀小節（≥1⭐ 才開程式關卡）
       stages[i].extraSections  跟著程式關卡一起開的閱讀小節（不擋程式）
       final.challenges         最後一個 Stage 完成、全部小節都 ≥1⭐ 才開的整章挑戰
     ⚠️ 閱讀小節的代號要和 content/social.js 一致；關卡代號要和下面的 UNITS 一致（route.test.js 會比對）。 */
  ROUTE: {
    stages: [
      { name: '程式小畫家', icon: '🎨',
        units: ['4-2-1', '4-2-2', '4-2-3', '4-3-1'] },
      { name: '排序大師', icon: '📊', thinking: 5, sections: ['6-2'],
        units: ['6-1-1', '6-2-1', '6-2-2'] },
      { name: '搜尋偵探', icon: '🔍', thinking: 10, sections: ['6-1', '6-3'],
        units: ['6-3-1', '6-3-2', '6-3-3'],
        extraSections: ['5-1', '5-2', '5-3', '5-4', '5-5'] }
    ],
    final: { name: '總複習', icon: '🏆', challenges: ['5-all', '6-all'] }
  },

  /* 閱讀小節的名稱（老師 2026-12-28：「只寫"閱讀 5-1"似乎不太清楚?」）。
     地圖和「建議下一關」用；要和 content/social.js 的標題一致（route.test.js 會比對）。 */
  SECTION_NAMES: {
    '5-1': '媒體與資訊科技', '5-2': '資訊失序', '5-3': '言論自由', '5-4': '網路霸凌', '5-5': '網路成癮',
    '6-1': '演算法概念與原理', '6-2': '排序的原理與範例', '6-3': '搜尋的原理與範例'
  },

  UNITS: [
    ['4-2-1', '平行的正方形'],
    ['4-2-2', '愈畫愈大的正方形'],
    ['4-2-3', '畫圖形（邊數、邊長）'],
    ['4-3-1', '小鳥吃蟲'],
    ['6-1-1', '排隊比高矮'],
    ['6-2-1', '選擇排序法'],
    ['6-2-2', '插入排序法'],
    ['6-3-1', '循序搜尋法'],
    ['6-3-2', '二元搜尋法'],
    ['6-3-3', '資料大爆炸']
  ],

  // 帶「第 N 關」前綴的顯示名稱（自評站、教師端下拉選單用）
  unitOptions: function () {
    return this.UNITS.map(function (u, i) {
      return [u[0], '第 ' + (i + 1) + ' 關 ' + u[1]];
    });
  },
  // 由單元代號取得關卡編號（1～10）
  unitNo: function (id) {
    var i = this.UNITS.findIndex(function (u) { return u[0] === id; });
    return i >= 0 ? i + 1 : 0;
  }
};

(function () {
  /* 🔒 鎖住（老師 2026-10-05：「先強化前端」）
     ⛔ 起因：判分、計星、設定都是掛在 window 上的物件，網頁是**用的當下**才去讀。
        於是在 Console 打一行「把判對錯的那個函式換成永遠回答『對』」，
        之後每一題都算答對 —— 作答時間、每題秒數照樣是真的，可疑紀錄頁也看不出來。
        （老師 10-05 收到的那段攔截程式用的是同一種手法，只是攔錯了地方。）
     ★ 作法：載入完就**凍結**（裡面的函式、數字一個都改不了），
       而且 window 上這個名字**不能再指向別的東西**。
     ⚠️ 這擋的是「網頁載入之後」才動手的（Console、書籤小工具、大部分 AI 寫的腳本）。
        搶在網頁載入**之前**就動手的（Tampermonkey 設 document-start）照樣擋不住 ——
        前端能做的只到這裡，見 shared/anskey.js 開頭與 05_安全性.md。
     ⚠️ 同一頁載入兩次時保留第一份，不報錯。 */
  function __lockGlobal(g, name, obj) {
    (function freeze(o) {
      if (!o || (typeof o !== 'object' && typeof o !== 'function') || Object.isFrozen(o)) return;
      Object.freeze(o);
      Object.getOwnPropertyNames(o).forEach(function (k) {
        var d = Object.getOwnPropertyDescriptor(o, k);
        if (d && 'value' in d) freeze(d.value);
      });
    })(obj);
    try {
      Object.defineProperty(g, name, { value: obj, writable: false, configurable: false, enumerable: true });
    } catch (e) { /* 已經鎖過：保留第一份 */ }
  }
  __lockGlobal(window, 'CONFIG', window.CONFIG);
})();
