/* =====================================================================
   全站共用計分規則（單一來源 Single Source of Truth）
   ---------------------------------------------------------------------
   ★ 只要修改這個檔案，「學生端」與「教師端一鍵重算星星」都會自動套用。
   ★ 學生端(cyberethics.html / thinking.html) 與
     教師端(teacher.html) 都以 <script src="grading.js"></script>
     載入，並呼叫 window.GRADING 內的函式，不要在各頁自行寫死門檻。
   ===================================================================== */
window.GRADING = {
  // 資訊倫理：依「單一章節最佳正確率(%)」給星（各章累加）
  //   三星 ≥ 90%、二星 ≥ 75%、一星 < 75%（完成即至少 1 星）
  ethicsStar: function (rate) {
    rate = Number(rate) || 0;
    if (rate >= 90) return 3;
    if (rate >= 75) return 2;
    return 1;
  },

  /* 積木拼圖（2026-12-25，上下學期同一套，後端 puzzle_star 同一條規則）：
     基本題 2⭐（＝通關）、變化題① +1⭐、變化題② +1⭐ ⇒ 一關最多 4⭐
     ★ 老師 2026-12-28「A B 綜合」：下學期第 3、4、6～9 關的變化題依難度加重（PUZZLE_WEIGHTS，沒寫的照舊）；
       第 6～9 關的基本題分「前半段 1⭐＋做完 1⭐」，合計還是 2⭐ ⇒ 下學期程式 50、總分 100。上學期不變。
     ⚠️ 和 shared/puzzlejudge.js 的 WEIGHTS、後端的 PUZZLE_WEIGHTS 是同一張表（puzzlestar.test.js 比對） */
  PUZZLE_STARS: [2, 1, 1],
  PUZZLE_MAX: 4,
  PUZZLE_WEIGHTS: { '4-2-3': [2, 1, 2], '4-3-1': [2, 1, 2], '6-2-1': [2, 2, 2], '6-2-2': [2, 2, 2], '6-3-1': [2, 2, 2], '6-3-2': [2, 2, 2] },
  /** 這一關三題各幾顆星、最多幾顆（第 5、10 關＝流程圖 2＋體驗 2，也是 4） */
  puzzleWeights: function (unitId) { return this.PUZZLE_WEIGHTS[unitId] || this.PUZZLE_STARS; },
  unitMax: function (unitId) { return this.puzzleWeights(unitId).reduce(function (a, b) { return a + b; }, 0); },

  // 運算思維：每完成一小關 +2 星（10 關滿 20 星）
  thinkingStars: function (completedCount) {
    return (Number(completedCount) || 0) * 2;
  },

  // 流程圖：每排完一關 +2 星（10 關滿 20 星）
  FLOWCHART_PER_UNIT: 2,
  flowchartStars: function (completedCount) {
    return (Number(completedCount) || 0) * this.FLOWCHART_PER_UNIT;
  },

  /* ===================================================================
     繳交加分（老師人工審核後給）
     -------------------------------------------------------------------
     學生把流程圖轉成的圖片、以及程式執行過程的錄影，上傳到 Google
     Classroom；老師看過確認無誤，才給這一分。

     · 流程圖圖片  每關 +1★（排對 2★ ＋ 交圖 1★ ＝ 單關最高 3★）
     · 程式錄影    每關 +1★（AI 批改 2～3★ ＋ 交影片 1★ ＝ 單關最高 4★）

     ★ 為什麼另外存一個欄位，而不是直接把星數加上去：
       學生端每完成一關就會用 merge 寫入 modules.flowchart.stars，
       那是「自動算出來的」。若把老師給的加分也寫進同一格，
       學生下次通關時整格會被自己的自動值覆蓋掉 —— 加分默默消失，
       而且沒有任何人會發現。所以加分存在**學生寫不到的欄位**，
       顯示時才把兩者相加。
       安全規則上，這些欄位只有老師寫得動（學生連自己的都不能改）。

     資料長這樣（存在 {學期}-progress/{學號}）：
       modules.flowchart.imgUnits = { '2-1-1A': { at: 1690000000000, by: '老師email' } }
       modules.scratch.vidUnits   = { '2-1-1':  { at: …, by: … } }
     用物件而不是陣列：同一關重複審核不會變成兩筆，也記得住時間與是誰給的。
     =================================================================== */
  /* 一關交了各值幾顆星。改這裡就好，教師端的星數上限也是從這裡算出來的。

     ★ 為什麼影片是 1 不是 2（2026-08-06 決定）：
       AI 批改給 2～3★。影片若給 2★，「程式 75 分＋交影片」＝4★ 會贏過
       「程式 95 分沒交影片」＝3★ —— 等於告訴學生「與其把程式改好，
       不如去錄一段影片」。給 1★ 時兩者打平，錄影仍然有價值，
       但不會蓋過程式本身的品質。
       錄影確實比截圖費工，它換到的是「證明程式真的跑得起來」——
       那是 AI 讀靜態程式碼看不出來的事，值得給分，
       不值得給到比寫好程式更划算。 */
  BONUS: {
    img: 1,        // 流程圖圖片（單關上限 2＋1 ＝ 3★）
    vid: 1         // 程式執行錄影（單關上限 3＋1 ＝ 4★）
  },

  /* ── 錄影加分的門檻（老師 2026-10-01）──────────────────
     「程式設計如果因為輸出被扣分，那是不是達不到三星，這樣就不達加分原則了」
     ⇒ 程式錄影要**這一關拿到 3⭐（90 分以上）之後**才算數。
       沒有 3⭐ 就交了錄影：審核頁不提供加分，而且自動退件，
       退件原因會出現在學生的闖關頁（＝提醒他「先拿到 3⭐ 再錄影」）。
     ★ 為什麼要整段重錄、不是補交：錄影是要證明「這一份 3⭐ 的程式真的跑得起來」，
       3⭐ 之前錄的是還有錯的那一版。
     ⚠️ 只管**新的審核**：已經給出去的加分不會因為這條規則自動收回（要收回請老師手動取消）。 */
  VID_NEED_STARS: 3,
  /** 這一關的程式星數夠不夠交錄影加分 → { ok, stars, need } */
  vidEligible: function (progress, unitId) {
    var m = ((progress || {}).modules || {}).scratch || {};
    var stars = Number((m.unitStars || {})[unitId]) || 0;
    return { ok: stars >= this.VID_NEED_STARS, stars: stars, need: this.VID_NEED_STARS };
  },
  /** 自動退件給學生看的那一句（學生端會照字顯示） */
  vidShortReason: function (stars) {
    return '這一關程式目前 ' + (Number(stars) || 0) + '⭐，錄影加分要先拿到 ' + this.VID_NEED_STARS
      + '⭐。先把程式改到 90 分以上（3⭐），再重新錄影上傳到 Classroom。';
  },

  /** 這個模組拿到幾顆加分星（單元數 × 該項的加分） */
  bonusStars: function (unitsMap, kind) {
    var per = this.BONUS[kind || 'img'];
    if (per == null) per = 1;
    var n = 0;
    for (var k in (unitsMap || {})) {
      if (Object.prototype.hasOwnProperty.call(unitsMap, k) && unitsMap[k]) n++;
    }
    return n * per;
  },

  /** 各模組的星數上限（教師端顯示 x / y 用；關卡數 × 每關上限） */
  /**
   * 各模組的星數上限（進度條的分母）。
   *
   * @param units    關卡數（預設 10）
   * @param unitIds  ⚠️ 選填。給了的話會把「不必上傳」的關卡**扣掉** ——
   *                 那幾關沒有作品可以批改，星星永遠拿不到，
   *                 算進分母的話學生會卡在 36/40 永遠到不了 100%。
   *                 不給就照 units 算（11501 十關都要交作品，不受影響）。
   */
  moduleMax: function (units, unitIds) {
    units = units || 10;
    var scratchUnits = units;
    /* 2026-12-28 老師：「第 5、10 關 加星星,因為也是有體驗活動的過程」
       ⇒ 每一關都有星（第 5、10 關＝流程圖 2＋實作體驗 2），不再扣掉不寫程式的那兩關。
       同一天「A B 綜合」⇒ 難的關卡多給，逐關問 unitMax（11502＝50、11501＝40）。 */
    var self = this, perUnit = (unitIds && unitIds.length) ? unitIds.reduce(function (a, id) { return a + self.unitMax(id); }, 0) : 0;
    return {
      flowchart: units * (this.FLOWCHART_PER_UNIT + this.BONUS.img),
      scratch:   perUnit || scratchUnits * (3 + this.BONUS.vid)   // 沒給關卡代號：一關 4（舊制 AI 批改 3＋錄影 1）
    };
  },

  /** 流程圖模組的總星數：排對的自動星 ＋ 老師給的交圖加分 */
  flowchartTotalWithBonus: function (completedCount, imgUnits) {
    return this.flowchartStars(completedCount) + this.bonusStars(imgUnits, 'img');
  },

  /**
   * 從一份 progress 文件算出「顯示用」的各模組星數（含加分）。
   * 教師端與學生端都該用這一支，不要各自把加分再加一次或漏加。
   */
  starsWithBonus: function (progress) {
    var m = (progress || {}).modules || {};
    var flow = m.flowchart || {}, scr = m.scratch || {};
    var flowBonus = this.bonusStars(flow.imgUnits, 'img');
    var scrBonus  = this.bonusStars(scr.vidUnits, 'vid');
    return {
      flowchart: (Number(flow.stars) || 0) + flowBonus,
      scratch:   (Number(scr.stars) || 0) + scrBonus,
      bonus:     flowBonus + scrBonus,
      flowchartBonus: flowBonus,
      scratchBonus:   scrBonus
    };
  },

  /* ===================================================================
     學生總共幾顆星（單一來源，2026-11-09）
     -------------------------------------------------------------------
     ⛔ 老師：「教師端的『即時看板』中的星星數比登錄系統檢視狀態的星星數少？」
        原因：闖關基地是「各科星數＋繳交加分」，即時看板只把 modules.{科}.stars 相加，
        漏了加分（流程圖交圖片、程式交錄影各 +1⭐）。
     ⇒ 闖關基地、即時看板都改用這兩個函式，以後加分規則再變，兩邊一起變。
     ★ 程式設計：有各關星數（unitStars）就以各關加總為準，沒有才退回匯總欄位 stars
       （和闖關基地 2026-09-06 的修法一樣：`{}` 是 truthy，算出 0 時沿用匯總值；
        也不可以取 max —— 老師扣掉一關的星要生效得了）。
     =================================================================== */
  STAR_MODULES: ['ethics', 'thinking', 'flowchart', 'scratch'],

  /** 某一科的星數（含繳交加分）。mods＝progress.modules；history＝progress.history（可省略）
      ⛔ 2026-11-10 老師：「學生端全部完成，但總計只顯示 114？」（某位學生：教師端各科關卡進度
         30/30、20/20、30/30、40/40 加起來 120，總計卻是 114/120）
         原因：「各科關卡進度」是逐關算的（教師端 unitStarOf），總計卻讀各科的匯總欄位 stars；
         匯總欄位是頁面「當下」算好寫進去的（例如流程圖用這台電腦記得的完成數 × 2），
         換電腦、開兩個分頁、舊版留下的資料都可能比實際少。
      ⇒ 一律「有逐關資料就以逐關為準」，和各科關卡進度用同一套：
           資訊倫理  units 各章最佳星數加總
           運算思維  完成題數（level 或 history 裡不同的題目，取多的）× 2
           流程圖    units（完成的關卡清單）數量 × 2
           程式設計  unitStars 各關加總
         沒有逐關資料才退回匯總欄位；每科不超過上限（不含加分）。 */
  moduleStars: function (mods, key, history) {
    mods = mods || {};
    var d = mods[key] || {};
    var own = Object.prototype.hasOwnProperty;
    var st = Number(d.stars) || 0, k, v, sum, n, more = 0;
    if (key === 'ethics' && d.units && typeof d.units === 'object') {
      sum = 0; n = 0;
      for (k in d.units) {
        if (!own.call(d.units, k)) continue;
        v = Math.min(3, Number(d.units[k] && d.units[k].star) || 0);
        if (v > 0) { sum += v; n++; }
      }
      if (n) st = sum;
    } else if (key === 'thinking') {
      /* 兩學期寫法不同（2026-11-13 查 11502 時發現）：
         11501 thinking.html 寫 history {challenge}；11502 走 REPORT.unit，寫 history {unit} ＋ modules.thinking.units。
         ⇒ 三種都認，同一題只算一次。 */
      var seen = {}, cnt = 0;
      var mark = function (id) { if (id != null && !seen[String(id)]) { seen[String(id)] = 1; cnt++; } };
      (Array.isArray(history) ? history : []).forEach(function (h) {
        if (h && h.module === 'thinking') mark(h.challenge != null ? h.challenge : h.unit);
      });
      if (d.units && typeof d.units === 'object' && !Array.isArray(d.units)) {
        for (k in d.units) if (own.call(d.units, k) && (Number(d.units[k] && d.units[k].star) || 0) > 0) mark(k);
      }
      cnt = Math.max(cnt, Number(d.level) || 0);
      if (cnt) st = this.thinkingStars(cnt);
    } else if (key === 'flowchart' && Array.isArray(d.units) && d.units.length) {
      var u = {};
      d.units.forEach(function (x) { u[String(x)] = 1; });
      st = this.flowchartStars(Object.keys(u).length);
    } else if (key === 'scratch' && d.unitStars && typeof d.unitStars === 'object') {
      sum = 0; n = 0;
      for (k in d.unitStars) {
        if (!own.call(d.unitStars, k)) continue;
        v = Math.min(this.unitMax(k), Number(d.unitStars[k]) || 0); more += this.PUZZLE_WEIGHTS[k] ? this.unitMax(k) - this.PUZZLE_MAX : 0;
        if (v > 0) { sum += v; n++; }
      }
      if (n) st = sum;
    }
    /* 2026-12-25：程式設計一關最多 4⭐（積木拼圖 2＋1＋1；舊制是 AI 批改 3＋錄影 1）⇒ 逐關加總的上限 40（下學期難的關卡另外加上去，more）。
       沒有逐關資料、只有匯總欄位的舊紀錄照舊夾在 30。 */
    var cap = { ethics: 30, thinking: 20, flowchart: 20, scratch: n ? 40 + more : 30 }[key];
    if (cap != null) st = Math.min(st, cap);
    /* 加分：有逐關資料時，只算「這關有原始星數」的加分 —— 和 unitStar（教師端各科關卡進度）同一條規則：
       加分不會自己長出星星（交錯關、還沒排對、還沒批改到的那關，交了也不算）。
       2026-11-10 以前這裡用 starsWithBonus，會把這種加分也算進總計，教師端逐關表卻不算，兩邊差 1。
       沒有逐關資料（很舊的紀錄）才退回 starsWithBonus。 */
    var b = this.starsWithBonus({ modules: mods }), self = this;
    if (key === 'flowchart') {
      if (Array.isArray(d.units) && d.units.length) {
        var fu = d.units.map(String);
        st += Object.keys(d.imgUnits || {}).filter(function (id) { return d.imgUnits[id] && fu.indexOf(String(id)) >= 0; }).length * self.BONUS.img;
      } else st += b.flowchartBonus || 0;
    }
    if (key === 'scratch') {
      if (d.unitStars && typeof d.unitStars === 'object' && Object.keys(d.unitStars).length) {
        /* 錄影加分（舊制）：一關含加分最多 4⭐，整科最多 40（＋more） */
        st = Math.min(40 + more, st + Object.keys(d.vidUnits || {}).reduce(function (a, id) { var raw = Number(d.unitStars[id]) || 0; return a + (d.vidUnits[id] && raw > 0 ? Math.max(0, Math.min(self.unitMax(id), raw + self.BONUS.vid) - raw) : 0); }, 0));
      } else st += b.scratchBonus || 0;
    }
    return st;
  },

  /** 這一關算不算「通關」（2026-11-12 老師：全部通關也要註明，只是比滿星低調）。
      ⚠️ 看逐關紀錄，不看 modules.{科}.status —— 那是匯總欄位，和 stars 一樣可能記錯。
      - 資訊倫理：這一節／整章挑戰拿到 ≥1★（＝連對過關）
      - 運算思維、流程圖：完成就算
      - 程式設計：程式 ≥ GATE.PASS_STARS（和「能不能進下一關」同一條線）；
        沒有作品要交的關（GATE.NO_UPLOAD）看「實作體驗」做完沒（modules.scratch.play）。
        老師手動開放（unlocks）是通行證不是成就，不算。 */
  unitCleared: function (mods, key, unitId, history) {
    if (key === 'scratch') {
      var m = (mods || {}).scratch || {};
      if (!this.GATE.needsUpload(unitId)) return this.GATE.played(unitId, m.play, m.unitStars);
      return (Number((m.unitStars || {})[unitId]) || 0) >= this.GATE.PASS_STARS;
    }
    return this.unitStar(mods, key, unitId, history) > 0;
  },

  /** 某一科某一關拿了幾顆（含該關的繳交加分）。教師端「各科關卡進度」用（2026-11-10 搬進來，
      和 moduleStars 放在一起，規則只寫一份）。history＝progress.history（運算思維要用）。 */
  unitStar: function (mods, key, unitId, history) {
    var m = (mods || {})[key] || {};
    if (key === 'ethics') {
      var u = (m.units || {})[unitId];
      return Math.min(3, Number(u && u.star) || 0);
    }
    if (key === 'thinking') {
      /* 運算思維沒有 units，只有 history 裡的 challenge；每完成一題固定 2 顆 */
      /* 11501 寫 history.challenge；11502（REPORT.unit）寫 history.unit ＋ modules.thinking.units —— 都認 */
      var hit = (Array.isArray(history) ? history : []).some(function (h) {
        return h && h.module === 'thinking' && String(h.challenge != null ? h.challenge : h.unit) === String(unitId);
      }) || (!Array.isArray(m.units) && (Number(((m.units || {})[unitId] || {}).star) || 0) > 0);
      return hit ? this.thinkingStars(1) : 0;
    }
    if (key === 'flowchart') {
      var done = (Array.isArray(m.units) ? m.units : []).map(String).indexOf(String(unitId)) >= 0;
      var fb = (m.imgUnits || {})[unitId] ? this.BONUS.img : 0;
      return done ? this.FLOWCHART_PER_UNIT + fb : 0;
    }
    if (key === 'scratch') {
      var st = Number((m.unitStars || {})[unitId]) || 0;
      /* 加分是附加在原始星數上的：這關 0 星（沒批改到／交錯關）就不算加分（matrix.test 守） */
      var vb = (m.vidUnits || {})[unitId] ? this.BONUS.vid : 0;
      return Math.min(this.unitMax(unitId), st + (st > 0 ? vb : 0));
    }
    return 0;
  },

  /** 學生總星數（含繳交加分）。doc＝整份 progress（有 modules 的那一層）。
      keys：要算哪幾科（預設四科）。⚠️ 11502 沒有流程圖卡 —— 舊資料裡留著的 modules.flowchart
      闖關基地不算，教師端也要傳 ['ethics','thinking','scratch']，兩邊才對得起來。 */
  totalStars: function (doc, keys) {
    var mods = (doc && doc.modules) || {}, self = this, hist = (doc && doc.history) || [];
    return (keys || this.STAR_MODULES).reduce(function (a, k) { return a + self.moduleStars(mods, k, hist); }, 0);
  },

  /* ===================================================================
     加分的合理性檢查
     -------------------------------------------------------------------
     ★ 這件事的前提：學生要先把流程圖排對，才生得出 Mermaid 圖片；
       要先把程式寫到會動，才錄得出執行過程。所以
         「沒有原始分數，卻有附件」
         「附件的時間比完成時間還早」
       兩者都代表哪裡不對 —— 可能是交錯關卡、交了舊檔、或根本不是自己做的。

     ★ 為什麼只警告、不硬擋（2026-08-06 決定）
       流程圖那一邊，硬擋大致沒問題（圖片只有完成畫面生得出來）。
       但程式那一邊不行：AI 批改可能因為 Colab 沒開而根本沒跑，
       學生的程式明明會動、影片也錄了，老師卻給不了分 ——
       那是把後端的故障轉嫁到學生身上。
       這個專案已經因為「不留手動解鎖後門」吃過一次苦頭。

       所以做成：把可疑的地方講清楚，讓老師按之前先看到，
       但最後決定權還是在老師手上。整個功能本來就是人工審核。
     =================================================================== */

  /** 這一關的「原始分數」狀態：拿到了沒、什麼時候拿到的 */
  baseFor: function (progress, kind, unitId) {
    var p = progress || {}, m = p.modules || {};
    var hist = p.history || [];
    function timeOf(module) {
      var t = 0;
      hist.forEach(function (h) {
        if (h && h.module === module && h.unit === unitId) t = Math.max(t, Number(h.at) || 0);
      });
      return t;
    }
    if (kind === 'img') {
      var units = (m.flowchart || {}).units || [];
      var done = units.indexOf(unitId) >= 0;
      return { done: done, stars: done ? this.FLOWCHART_PER_UNIT : 0,
               label: done ? '流程圖已排對' : '流程圖還沒排對',
               at: timeOf('flowchart') };
    }
    var stars = Number(((m.scratch || {}).unitStars || {})[unitId]) || 0;
    var ok = stars >= this.GATE.PASS_STARS;
    return { done: ok, stars: stars,
             label: ok ? ('程式 ' + stars + '⭐')
                       : (stars ? ('程式只有 ' + stars + '⭐') : '程式還沒通過'),
             at: timeOf('scratch') };
  },

  /**
   * 給這一分之前，有什麼值得先看一眼的？
   * 回空字串＝沒問題。有字＝畫面上要顯示，而且按下去前要再確認一次。
   *
   * submittedAt 是 Classroom 的繳交時間（毫秒；沒有就傳 0）。
   */
  bonusWarning: function (base, submittedAt) {
    base = base || {};
    if (!base.done) return '這一關的原始分數還沒拿到（' + (base.label || '') + '）';
    var sub = Number(submittedAt) || 0;
    if (base.at && sub && sub < base.at) {
      return '附件的時間比完成時間還早 —— 交的可能是別關或舊的檔案';
    }
    return '';
  },

  /** 這一關的圖片／影片加分給過了嗎（教師端用來顯示勾勾） */
  hasBonus: function (unitsMap, unitId) {
    return !!((unitsMap || {})[unitId]);
  },

  // 程式設計（Scratch）：依 AI 批改分數給星（每單元 2–3 星，10 單元滿 30 星）
  //   三星 ≥ 90 分、二星 ≥ 75 分；未滿 75 分不給星，代表這一關還沒通關，要修改後重傳
  scratchStar: function (score) {
    score = Number(score) || 0;
    if (score >= 90) return 3;
    if (score >= 75) return 2;
    return 0;                    // 0 星＝未通關
  },

  /**
   * 還差幾分可以多拿一顆星。回 { star, next, need }；已經三星回 next:null。
   *
   * ⛔ 老師 2026-09-17：「二星應該要有機會挑戰三星」——
   *    機會一直都在（結果卡有「🔄 修改後再測一次」，而且星數取最佳、
   *    重測永遠不會變低），**但畫面從來沒告訴學生這件事**：
   *    拿到 2 星看到的是「⭐ 已記錄 2 星！」，讀起來就是「我好了」。
   *    ⇒ 要講的不是「你可以再試」，是**「再幾分就有三星」** ——
   *      差 8 分和差 40 分，學生的決定完全不一樣。
   *
   * ⚠️ 這裡**故意不寫死 90／75**，而是拿 scratchStar 自己往上試。
   *    抄第二份門檻遲早會和第一份走鐘，而走鐘的那一份不會有人發現
   *    （這個 repo 已經因為「同一張表抄兩份」吃過虧）。
   */
  scratchNextStar: function (score) {
    var s = Number(score) || 0;
    var cur = this.scratchStar(s);
    if (cur >= 3) return { star: cur, next: null, need: 0 };
    for (var t = Math.max(0, Math.ceil(s)); t <= 100; t++) {
      if (this.scratchStar(t) > cur) {
        return { star: cur, next: this.scratchStar(t), need: Math.round((t - s) * 10) / 10 };
      }
    }
    return { star: cur, next: null, need: 0 };
  },

  // 由「各單元最佳星數」的物件算出總星數與已通關單元數（0 星不算通關）
/* ── 概念檢測：自己一組星星 ──────────────────────
     ★ 兩組星星，各自算各自的
         🧩 作品星（unitStars）—— Scratch 作品的批改給，Colab 寫入
         🧠 概念星（由 quiz 的分數算出來）—— 五題開放式作答

       這和 11501 的「流程圖星星 ＋ Scratch 星星」是同一個做法：
       兩件不同的能力，就給兩個看得見的成果。

     ⚠️ **依序開放只看作品星**，不看概念星。
        概念檢測可以一直重寫到過為止 —— 拿它當開關的鑰匙等於沒有鎖。
        所以概念星是「成就」，不是「通行證」。

     ⚠️ 概念星不寫進 unitStars。
        unitStars 只有一個寫入者（批改），這條規則沒有例外 ——
        兩個地方都能改星數的話，之後沒有人說得出這一顆星是誰給的。
        概念星是**每次讀進度時從 quiz 的分數現算的**，
        沒有第二份資料，也就沒有兩份會不一致的問題。 */
  QUIZ_PASS: 3,          // 五題講到幾題才能往下走
  QUIZ_FULL: 4,          // 講到幾題才拿得到第 2 顆概念星

  /** 這一關的概念星（0～3）。沒考過就是 0 —— 那不是懲罰，是還沒做。 */
  quizStars: function (quiz, unitId) {
    var q = (quiz || {})[unitId];
    var n = q && typeof q.score === 'number' ? q.score : -1;
    if (n < 0) return 0;
    if (n >= 5) return 3;                 // 五題全講到
    if (n >= this.QUIZ_FULL) return 2;    // 4 題
    if (n >= this.QUIZ_PASS) return 1;    // 3 題（剛好過門檻）
    return 0;                             // 沒過門檻，本來也走不下去
  },

  /** 概念星的總數與已完成關數 */
  quizTotal: function (quiz) {
    var total = 0, done = 0, self = this;
    Object.keys(quiz || {}).forEach(function (k) {
      var s = self.quizStars(quiz, k);
      if (s > 0) { total += s; done++; }
    });
    return { stars: total, done: done };
  },

  /* ── Scratch 星星由誰寫（2026-09-28，Scratch 星星切換第 ③步）────────────
     ★ config.js 的 SCRATCH_TRUST_BACKEND 是**唯一的開關**：
         false（預設）：跟以前一樣，學生頁面自己把星星寫進 modules.scratch
         true         ：後端批改完順便寫（學生改不到的那一份為準），學生頁面不再寫
     ⚠️ 讀的時候在呼叫當下才看 CONFIG（不是載入時）—— grading.js 有時比 config.js 先載。 */
  trustBackendScratch: function () {
    var c = (typeof window !== 'undefined' && window.CONFIG) || {};
    return c.SCRATCH_TRUST_BACKEND === true;
  },

  /**
   * 拿來「算星數成長」的歷程（每週評分、成長曲線、即時看板、hub 本週星數都用這一份）。
   *
   * ⛔ 為什麼不能直接用 history：它是學生瀏覽器寫得進去的清單。
   *    在主控台 arrayUnion 一筆 {module:'scratch', stars:3}，每週分數就多 12 分。
   * ★ 開關打開後：Scratch 的得星改用後端記的 scratchVerified.gains
   *   （學生改不到），history 裡學生頁面寫的 Scratch 那幾筆一律不算。
   *   其他模組照舊用 history。
   * ⚠️ 開關沒開時原封不動回傳 history —— 還沒切換之前，行為一點都不能變。
   */
  statHistory: function (doc) {
    doc = doc || {};
    var hist = Array.isArray(doc.history) ? doc.history : [];
    if (!this.trustBackendScratch()) return hist;
    var sv = doc.scratchVerified || {};
    var gains = Array.isArray(sv.gains) ? sv.gains : [];
    var CF = (typeof window !== 'undefined' && window.CONFIG) || {};
    if (CF.HISTORY_CAP_TO_STARS === true) hist = this.capHistory(doc, CF);
    /* ⚠️ 後端還沒重建過（沒有 rebuiltAt）⇒ 它只看過上線之後的批改，
       開學那幾週的 Scratch 得星只在 history 裡。整批丟掉會讓前幾週的
       每週分數**憑空變少**。⇒ 學生頁面寫的留著，後端只補「更晚」的那幾筆。
       ★ 重建過 ⇒ 後端從開學算起都有，學生頁面寫的一筆都不用。 */
    /* ⛔⛔ 2026-09-29 修：只換掉「作品星」那幾筆（grader.html 寫的，沒有 kind）。
       history 裡 module 是 scratch 的還有兩種，**都不是後端管的**，一筆都不能丟：
         kind:'bonus' —— 老師在 review.html 審核通過的繳交加分
         kind:'quiz'  —— 11502 level.html 的概念星
       第一版把 module==='scratch' 整批丟掉，開關打開那天起這兩種就從每週分數消失了
       （這一份是現算的、沒有存，修好就全部回來）。 */
    var isWork = function (h) { return !!h && h.module === 'scratch' && !h.kind; };
    var others, cut = 0;
    if (sv.rebuiltAt || CF.HISTORY_CAP_TO_STARS === true) {   // 下學期從第一天就是後端記，不必等重建
      others = hist.filter(function (h) { return !isWork(h); });
    } else {
      others = hist.slice();
      hist.forEach(function (h) {
        if (isWork(h) && Number(h.at) > cut) cut = Number(h.at);
      });
      gains = gains.filter(function (g) { return (Number(g && g.at) || 0) > cut; });
    }
    return others.concat(gains.map(function (g) {
      return { module: 'scratch', unit: g.unit, score: g.score, at: Number(g.at) || 0,
               stars: Number(g.stars) || 0, got: g.star, by: 'backend' };
    }));
  },

  /**
   * 歷程夾上限（下學期，config.js 的 HISTORY_CAP_TO_STARS；2026-12-22）。
   * ⛔ 每週分數 ＝ 60 ＋ 這週歷程星數×4，而歷程是學生瀏覽器寫得進去的。
   * ★ 歷程的 stars 本來就是「這一次比之前多拿幾顆」⇒ 同一關全部加起來，
   *   **一定等於**這一關現在的星數。多出來的就不是真的，一律不算（先到先算）。
   * ⚠️ 不刪任何一筆，只把多出來的星數改成 0 —— 教師端的明細照樣看得到那幾筆。
   */
  capHistory: function (doc, cfg) {
    var self = this, mods = (doc && doc.modules) || {}, R = (cfg && cfg.ROUTE) || {};
    var eth = {}, scr = {}, left = {};
    (R.stages || []).forEach(function (s) {
      (s.sections || []).concat(s.extraSections || []).forEach(function (x) { eth[x] = 1; });
    });
    (((R.final || {}).challenges) || []).forEach(function (x) { eth[x] = 1; });
    ((cfg && cfg.UNITS) || []).forEach(function (u) { scr[u[0]] = 1; });
    var star = function (m, u) { return Number((((mods[m] || {}).units || {})[u] || {}).star) || 0; };
    var limit = function (h, u) {
      if (h.kind === 'bonus') return (((mods.scratch || {}).vidUnits) || {})[u] ? self.BONUS.vid : 0;
      if (h.module === 'ethics') return eth[u] ? Math.min(3, star('ethics', u)) : 0;
      if (h.module === 'thinking') return (/^([1-9]|10)$/.test(u) && star('thinking', u) > 0) ? self.thinkingStars(1) : 0;
      if (h.module === 'scratch' && h.kind === 'quiz') return scr[u] ? self.quizStars((mods.scratch || {}).quiz, u) : 0;
      return 0;
    };
    return (Array.isArray(doc && doc.history) ? doc.history : [])
      .map(function (h, i) { return { h: h, i: i }; })
      .sort(function (a, b) { return ((Number(a.h && a.h.at) || 0) - (Number(b.h && b.h.at) || 0)) || (a.i - b.i); })
      .map(function (x) {
        var h = x.h;
        if (!h || typeof h !== 'object') return null;
        var u = String(h.unit != null ? h.unit : (h.challenge != null ? h.challenge : (h.chapter || '')));
        var k = h.module + '|' + (h.kind || '') + '|' + u;
        if (left[k] == null) left[k] = limit(h, u);
        var want = Math.max(0, Number(h.stars) || 0), give = Math.min(want, left[k]);
        left[k] -= give;
        return give === h.stars ? h : Object.assign({}, h, { stars: give });
      })
      .filter(Boolean);
  },

  scratchTotal: function (unitStars) {
    var total = 0, done = 0;
    for (var k in (unitStars || {})) {
      var s = Number(unitStars[k]) || 0;
      if (s > 0) { total += s; done++; }
    }
    return { stars: total, done: done };
  },

  /* ===================================================================
     依序開放（闖關順序）
     -------------------------------------------------------------------
     規則：
       ① 前導教材「Scratch 清單學習機」沒過 → 一關都不能進。
          因為第 1～6 關全是清單題，沒有清單概念硬做只會亂猜。
       ② 第 N 關要「流程圖排對 ＋ 程式拿到 2⭐ 以上」兩件都完成，
          才會開第 N+1 關。不能跳著學。

     ⚠️ 刻意沒有留「老師手動解鎖」的後門（2026-08-03 決定）。
        代價是：若 AI 批改後端沒開，學生卡在「程式未達 2⭐」就前進不了。
        真的要救，只能到 Firebase Console 直接改該生的
        modules.scratch.unitStars。上課前先確認 Colab 有跑起來。

     為什麼放在 shared/：這是課程規則不是版面，兩學期同一套，
     只該有一份。各頁只呼叫，不要自己寫死門檻。
     =================================================================== */
  /* ── 備課模式：暫時把「依序開放」整個關掉 ────────────
     ★ 為什麼需要
       關卡內容還在寫。要調第 7 關卻得先把前六關全部通關一次
       （每一關都要上傳作品讓 Colab 批改到 2⭐）——
       那不是謹慎，是讓人乾脆不改。

     ★ 為什麼要有到期日（OPEN_ALL_UNTIL）
       「記得開學前關掉」不是一個機制，是一個願望。
       這個開關忘了關的代價是：學生第一天就能跳到最後一關，
       而依序開放是這幾個模組唯一的節奏控制。
       ⇒ 過了那一天它**自己失效**。忘記的成本從「整學期沒有鎖」
         降成「某一天開始學生要照順序走」——後者頂多被問一句。
       ⇒ shared/tests/openall.test.js 會在過期後變紅，提醒你把設定清掉。

     ⚠️ 開著的時候，每一個受影響的頁面都要掛橘色橫幅。
        安靜地生效，就等於哪天忘了關也不會有人發現。 */
  openAll: function (cfg, today) {
    cfg = cfg || {};
    if (cfg.OPEN_ALL_UNITS !== true) return false;
    var until = cfg.OPEN_ALL_UNTIL;
    if (!until) return true;                 // 沒寫到期日就一直開著（不建議）
    var end = new Date(String(until) + 'T23:59:59');
    if (isNaN(end.getTime())) return true;   // 日期寫壞了不要反而把人鎖住
    return (today ? new Date(today) : new Date()) <= end;
  },

  GATE: {
    // 程式作品要幾顆星才算通過這一關
    //   （scratchStar 未滿 75 分回 0 星，所以 2 顆＝有拿到星）
    PASS_STARS: 2,

    /**
     * 沒有自己的程式作品、因此**不必上傳**的關卡。
     *
     * ⚠️⚠️ 2026-08-17 老師發現的死路：
     *    第 5 關（6-1-1 排隊比高矮）是**觀念導入**，課本 6-1 不寫程式
     *    （情境自己就寫著「這一關不寫程式，用點的就好」，也沒有程式拼圖）。
     *    但依序開放只看作品星，作品星只有上傳批改才拿得到 ——
     *    於是學生走到最後一步，畫面叫他「在 Scratch 做出來並上傳」，
     *    而這一關**根本沒有指定要做什麼程式**。
     *    ⇒ 不處理的話，全班會卡在第 5 關進不到第 6 關。
     *
     * ★ 為什麼是「跳過」而不是「改看別的條件」
     *   概念檢測、實驗室徽章都是**學生端自己寫的**，按 F12 就能偽造；
     *   拿它們當鑰匙等於沒有鎖。作品星只有 Colab 批改寫得動，
     *   那條規則不能為了一關破例。
     *   ⇒ 沒有作品可以批改的關卡，就**不當關卡**用 —— 直接視為完成。
     *
     * ⚠️ 代價要講清楚：第 5 關因此**不會擋住**第 6 關。
     *    學生可以不做第 5 關就進第 6 關。
     *    這是可以接受的 —— 第 5 關的程式本來就是第 6、7 關，
     *    真正的檢核點在那兩關。
     *
     * ⚠️ 這份清單是**唯一的一份**。關卡頁靠它決定要不要畫「實作測試」那一步，
     *    不可以自己再寫一份 —— 兩份會慢慢長得不一樣，
     *    而症狀是「畫面叫他上傳，但系統不等他上傳」（或反過來，更糟）。
     */
    /* ⚠️ 2026-08-17 再加第 10 關（6-3-3 資料大爆炸）：
       它比的是第 8、9 關寫過的那兩支程式的效能，自己不該再寫一支
       —— 原本那支「兩個停止條件」的完整版循序搜尋已搬到第 8 關。
       ★ 2026-12-28 起這兩關也有星：拼流程圖 2⭐＋實作體驗 2⭐（後端寫入），十關滿分 40。
          這份清單現在只決定「不寫程式、看實作體驗做完了沒」，和星數無關。 */
    NO_UPLOAD: ['6-1-1', '6-3-3'],
    PLAY_FULL: 4,

    /** 不寫程式的關卡完成了沒：實作體驗做完（學生頁面記的），或後端已經給滿 4⭐ */
    played: function (unitId, playDone, unitStars) {
      return !!(playDone || {})[unitId] || (Number((unitStars || {})[unitId]) || 0) >= this.PLAY_FULL;
    },

    /** 這一關要不要上傳程式作品 */
    needsUpload: function (unitId) {
      return this.NO_UPLOAD.indexOf(String(unitId)) < 0;
    },

    /**
     * 這一關完成了嗎？
     *
     * flowDone 傳 null＝這個學期沒有「逐關流程圖」這件事，只看程式星數。
     *   （下學期的 flowchart.html 是一份綜合測驗，不是逐關排流程圖，
     *     沒有 per-unit 的完成紀錄可以查。）
     */
    cleared: function (unitId, flowDone, unitStars, playDone, unlocked) {
      /* ⛔ 老師手動開放的關卡（老師 2026-09-09：「要通關才能進下一關，
         卡住會造成學生困擾」）。
         ★★ 這是**通行證，不是成就**：只讓下一關打得開，
            星星完全不動（星數是 scratchTotal(unitStars) 另外算的）。
            那位學生的這一關仍然是 0 星，補到 75 分才會有。
            —— 這一頁自己的註解早就寫過同一個道理：
               「概念星是成就，不是通行證」，這裡是反過來用。
         ⚠️ 存在 roster/{學號} 的 unlocks_json，而 roster 的安全規則是
            **只有老師能寫、學生只能單筆讀** ⇒ 學生偽造不了。
            （不可以放進 {學期}-progress —— 那個學生自己寫得動。） */
      if ((unlocked || {})[unitId]) return true;
      /* 沒有作品要交的關卡（第 5 關）：看「實作體驗」做完了沒。
         ⚠️⚠️ 老實說清楚：這個紀錄是**學生端自己寫的**，按 F12 就能偽造。
            系統裡真正防得住的鎖只有作品星（Colab 批改寫入）——
            而這一關**沒有作品可以批改**，所以只有這個選項。
         ★ 為什麼還是可以接受
           偽造的代價只是「跳過一段體驗」，不會多拿到任何星數；
           而第 6、7 關的程式作品照樣要交、照樣要批改。
           ⇒ 這是一道**軟鎖**：擋得住順手亂點的，擋不住存心繞過的。
              老師 2026-08-17 知情並選擇要擋。
         ⚠️ 沒有傳 playDone 進來就當作沒做（回 false）——
            寧可多擋，也不要「以為擋著其實沒擋」。 */
      if (!this.needsUpload(unitId)) return this.played(unitId, playDone, unitStars);
      var flow = (flowDone === null) ? true : !!(flowDone || {})[unitId];
      var stars = Number((unitStars || {})[unitId]) || 0;
      return flow && stars >= this.PASS_STARS;
    },

    /**
     * 目前最多可以進到第幾關（1 起算；0＝一關都不能進）
     *
     * @param units      依序的單元陣列，每項要有 id
     * @param leadDone   前導教材是否完成
     * @param flowDone   { 單元id: true } 流程圖已排對的
     * @param unitStars  { 單元id: 星數 } AI 批改給的程式星數
     *
     * 回傳「第一個還沒完成的關卡編號」——那一關可以進，再下一關不行。
     * 全部完成就回傳總關數（都可以回去重看）。
     */
    openUpTo: function (units, leadDone, flowDone, unitStars, playDone, unlocked) {
      if (!leadDone) return 0;
      units = units || [];
      for (var i = 0; i < units.length; i++) {
        if (!this.cleared(units[i].id, flowDone, unitStars, playDone, unlocked)) return i + 1;
      }
      return units.length;
    },

    /** 第 no 關現在能不能進去（no 從 1 起算） */
    isOpen: function (no, units, leadDone, flowDone, unitStars, playDone, unlocked) {
      return Number(no) <= this.openUpTo(units, leadDone, flowDone, unitStars, playDone, unlocked);
    },

    /**
     * 進不去的原因（給學生看的白話說明）。可以進去就回空字串。
     * 訊息要講「還缺什麼」，不是只說「被鎖住」——
     * 學生看到「被鎖住」只會來問老師，看到「還差程式作品」就知道要做什麼。
     */
    reason: function (no, units, leadDone, flowDone, unitStars, playDone, unlocked) {
      if (!leadDone) return '要先完成上面的前導教材「Scratch 清單學習機」，才能開始闖關。';
      no = Number(no);
      if (this.isOpen(no, units, leadDone, flowDone, unitStars, playDone, unlocked)) return '';
      var open = this.openUpTo(units, leadDone, flowDone, unitStars, playDone, unlocked);
      var u = units[open - 1] || {};
      var flow = (flowDone === null) ? true : !!(flowDone || {})[u.id];
      var stars = Number((unitStars || {})[u.id]) || 0;
      /* ⚠️ 沒有作品要交的關卡，缺的不是星星而是「實作體驗」——
         照原本那句寫的話，學生會去找一個根本不存在的上傳按鈕。 */
      var lack = !this.needsUpload(u.id)
        ? (u.id === '6-3-3' ? '把最後的「實作體驗」做完，期末檢核答對 6 題以上' : '把最後一步的「實作體驗」做完')
        : (!flow
            ? '排出正確的流程圖'
            : '上傳程式作品並拿到 ' + this.PASS_STARS + '⭐ 以上（目前 ' + stars + '⭐）');
      return '關卡要照順序闖。請先完成第 ' + open + ' 關「' + (u.title || '') + '」：' + lack + '。';
    }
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
  __lockGlobal(window, 'GRADING', window.GRADING);
})();
