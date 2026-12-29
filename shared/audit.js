/* =====================================================================
   可疑紀錄偵測（教師端「🔍 可疑紀錄」用）—— 純邏輯，不碰畫面、不碰資料庫
   ---------------------------------------------------------------------
   ★ 為什麼有這一支（老師 2026-09-27：「如何防止類似 Tampermonkey 的攻擊？」）
     在瀏覽器裡**擋不住**使用者腳本：送到學生瀏覽器的東西都讀得到，
     瀏覽器送出去的東西也都能偽造。擋不住的東西至少要**看得到**。
     這一支只做「比對」，不擋任何人、不改任何資料。

   ★ 兩種比對，各自對應一條真的存在的偽造路徑：

     ① Scratch 星星 ↔ 後端的批改紀錄
        星星是**學生的瀏覽器**寫進 {學期}-progress 的（grader.html 的
        reportScratch）。在主控台打一行
            reportScratch(學號, '2-1-3', 100)
        就有 3⭐，而且寫出來的形狀和真的一模一樣。
        但批改紀錄 {學期}-scratch-submissions 是**後端用服務帳戶**寫的，
        學生寫不進去（規則：只有老師）。
        ⇒ 每一顆星都應該找得到一筆「分數夠」的批改紀錄。找不到就標出來。

     ② 章節測驗的作答過程
        quiz-engine.js 通關時**一定**會把耗時（duration）和每題秒數（pace）
        一起寫進 history。直接呼叫 REPORT.unit(…) 寫進去的那一筆不會有。
        ⇒ 沒有作答過程的通關紀錄，就不是從測驗畫面來的。
        另外沿用教師端原本的判斷：連最慢的一題都在 1 秒內 ＝ 像腳本。

   ⚠️⚠️ 這些都是「提醒你去看」，**不是判定**。
     · 後端當時寫紀錄失敗（Firestore 忙線）也會變成「找不到紀錄」
     · 老師在教師端手動改的星星也可能對不上
     ⇒ 畫面上一律寫成「值得看一下」，不要寫成「作弊」。

   用法（瀏覽器與 node 都能跑）：
     AUDIT.scratch(progressById, submissions, GRADING) → [發現…]
     AUDIT.quiz(progressById)                          → [發現…]
     AUDIT.isRobotPace(pace)                           → true／false
   ===================================================================== */
(function (global) {
  'use strict';

  var VERSION = '2026-12-22-audit';

  /* 測驗引擎開始一定寫 duration 的日子之後，才用「沒有作答過程」判斷。
     更早的舊版頁面（2026-08-11 以前）寫的是 chapter 格式，本來就沒有這些欄位 ——
     拿它們來判會冤枉人。 */
  var TRACE_SINCE = Date.UTC(2026, 7, 18);   // 2026-08-18（月份從 0 起算）

  /** 批改紀錄是哪一關。
      2026-09-16 以前的紀錄沒有 unit 欄位，關卡代號塞在 theme 的開頭「[2-1-1B] …」。 */
  function unitOfSubmission(s) {
    if (!s) return '';
    var u = String(s.unit || '').trim();
    if (u) return u;
    var m = String(s.theme || '').match(/^\s*\[([^\]]+)\]/);
    return m ? m[1].trim() : '';
  }

  /** 每位學生、每一關，後端批改過的最高分。 */
  function bestGraded(submissions) {
    var best = {};
    (submissions || []).forEach(function (s) {
      if (!s) return;
      /* ⛔ 老師取消過的不算（2026-10-15，後端 revoke_scratch_unit）——
            和後端「重建星星」同一個規則：取消的分數不可以替星星背書。 */
      if (s.revoked) return;
      var sid = String(s.student_id || '').trim();
      var unit = unitOfSubmission(s);
      var sc = Number(s.score);
      if (!sid || !unit || s.score == null || !isFinite(sc)) return;
      var b = (best[sid] = best[sid] || {});
      b[unit] = b[unit] == null ? sc : Math.max(b[unit], sc);
    });
    return best;
  }

  /**
   * ① Scratch：每一顆星都要找得到分數夠的批改紀錄。
   * @param {Object} progressById  學號 → {學期}-progress 文件
   * @param {Array}  submissions   {學期}-scratch-submissions 的每一筆
   * @param {Object} grading       shared/grading.js 的 GRADING（星等規則只有那一份）
   */
  function scratch(progressById, submissions, grading) {
    var out = [];
    if (!grading || typeof grading.scratchStar !== 'function') return out;
    var best = bestGraded(submissions);
    Object.keys(progressById || {}).forEach(function (sid) {
      var doc = progressById[sid] || {};
      var m = ((doc.modules || {}).scratch) || {};
      var stars = m.unitStars || {};
      var scores = m.unitScores || {};
      Object.keys(stars).forEach(function (unit) {
        var star = Number(stars[unit]) || 0;
        if (star <= 0) return;                       // 沒有星星就沒有要對的
        var claimed = scores[unit] != null ? Number(scores[unit]) : null;
        var g = best[sid] && best[sid][unit] != null ? best[sid][unit] : null;
        var kind = null;
        if (g == null) kind = 'no-record';
        else if (grading.scratchStar(g) < star) kind = 'star-exceeds';
        else if (claimed != null && claimed > g) kind = 'score-exceeds';
        if (!kind) return;
        out.push({ sid: sid, unit: unit, star: star, score: claimed,
                   graded: g, kind: kind });
      });
    });
    return out;
  }

  /** 連最慢的一題都在 1 秒內（而且題數夠多）—— 和教師端學生面板用同一條。
      ⚠️ 真的很熟的學生也可能很快，所以不看平均、看最慢那一題：
         人一定有長尾，腳本每題都一樣快。 */
  function isRobotPace(p) {
    return !!(p && p.max != null && Number(p.max) <= 1 && (Number(p.n) || 0) >= 5);
  }

  /** 這一筆 history 是不是章節測驗的通關紀錄。 */
  function isQuizEntry(h) {
    return !!(h && h.module === 'ethics');
  }

  /**
   * ② 章節測驗：沒有作答過程的通關紀錄、像腳本的作答速度。
   * @param {Object} progressById  學號 → {學期}-progress 文件
   */
  function quiz(progressById) {
    var out = [];
    Object.keys(progressById || {}).forEach(function (sid) {
      var hist = (progressById[sid] || {}).history || [];
      hist.forEach(function (h) {
        if (!isQuizEntry(h)) return;
        var unit = h.unit || h.chapter || '';
        var at = Number(h.at) || 0;
        if (isRobotPace(h.pace)) {
          out.push({ sid: sid, unit: unit, at: at, kind: 'robot', pace: h.pace,
                     score: h.score });
          return;
        }
        var oldFormat = !!h.chapter;                 // 舊版頁面寫的，本來就沒有過程
        var traced = h.duration != null || h.pace != null;
        if (!traced && !oldFormat && at >= TRACE_SINCE) {
          out.push({ sid: sid, unit: unit, at: at, kind: 'no-trace',
                     score: h.score, got: h.got });
        }
      });
    });
    return out;
  }

  /**
   * ③ 四步切換的第 ②步：後端星星（scratchVerified）和前端星星（modules.scratch）核對。
   *
   * ★ 後端是從「上線那一刻」才開始記，前端從開學就在記 ——
   *   所以**後端 ≤ 前端是正常的**（舊的星星後端沒看過）。
   *   要看的是反過來：後端記到的星星比前端多，代表**前端那一次沒寫進去**
   *   （網路斷、規則擋、或 11502 那種寫錯集合的 bug）。
   * 回傳 { students, units, gradings, behind: [{sid, unit, front, back}] }
   */
  function verified(progressById) {
    var out = { students: 0, units: 0, gradings: 0, behind: [] };
    Object.keys(progressById || {}).forEach(function (sid) {
      var doc = progressById[sid] || {};
      var v = doc.scratchVerified;
      if (!v || !v.unitStars) return;
      out.students++;
      out.gradings += (v.gains || []).length;
      var front = (((doc.modules || {}).scratch) || {}).unitStars || {};
      Object.keys(v.unitStars).forEach(function (unit) {
        out.units++;
        var b = Number(v.unitStars[unit]) || 0, f = Number(front[unit]) || 0;
        if (b > f) out.behind.push({ sid: sid, unit: unit, front: f, back: b });
      });
    });
    return out;
  }

  /**
   * ④ 程式錄影已加分、但這一關程式**現在**還不到 3⭐（老師 2026-10-01：
   *    「有沒有之前不小心程式二星加到分的」）。
   *
   * ★ 10-01 起審核頁不到 3⭐ 就不給加分；這一支找的是**之前**給出去的。
   * ★ 看的是「現在」的星數：當時 2⭐、之後重交拿到 3⭐ 的，已經符合規則，不列。
   * ⚠️ 只列出來給老師看；要不要收回加分由老師決定（審核頁點「已加分」可以取消）。
   * 回傳 [{ sid, unit, stars, at, by }]
   */
  function vidShort(progressById, G) {
    var need = (G && G.VID_NEED_STARS) || 3, out = [];
    Object.keys(progressById || {}).forEach(function (sid) {
      var scr = (((progressById[sid] || {}).modules) || {}).scratch || {};
      var vid = scr.vidUnits || {}, stars = scr.unitStars || {};
      Object.keys(vid).forEach(function (unit) {
        if (!vid[unit]) return;
        var s = Number(stars[unit]) || 0;
        if (s < need) out.push({ sid: sid, unit: unit, stars: s,
                                 at: Number(vid[unit].at) || 0, by: String(vid[unit].by || '') });
      });
    });
    return out;
  }

  /**
   * ⑥ 模擬器通關的過程很不尋常（下學期，老師 2026-11-18）
   * ★ 模擬器拼對＝通關，後端會重新判定、也確認是本人 —— 但擋不住「照著虛擬碼自己組請求送出答案」。
   *   後端記下了拼對時的過程（檢查幾次、執行幾次、花幾秒），這裡列出不像人在拼的：
   *     · 一次都沒按過「執行」就拼對（正常的學生會先執行看看角色怎麼動）
   *     · 從打開到拼對不到 SIM_FAST_SECS 秒
   * ⚠️ 只列出來給老師看，不自動扣分：手很快、或在別台電腦先拼過一次的學生也可能出現在這裡。
   * 回傳 [{ sid, unit, at, tries, runs, secs, away, why }]
   */
  var SIM_FAST_SECS = 20;
  function simOdd(progressById) {
    var out = [];
    Object.keys(progressById || {}).forEach(function (sid) {
      var sim = (((progressById[sid] || {}).scratchVerified) || {}).sim || {};
      /* 積木拼圖（2026-12-25 起）：每一關三題（第 6～9 關多一個前半段），各記各的過程；多記一個「離開視窗幾次」（只顯示，不當成理由） */
      var pz = (((progressById[sid] || {}).scratchVerified) || {}).puzzle || {}, all = [];
      Object.keys(sim).forEach(function (unit) { all.push([unit, sim[unit], '']); });
      Object.keys(pz).forEach(function (unit) {
        var flow = unit === '6-1-1' || unit === '6-3-3';                              // 只拼流程圖的關卡：沒有「執行」可以按
        (flow ? ['流程圖', '實作體驗'] : ['基本題', '變化題①', '變化題②', '基本題前半段']).forEach(function (name, i) { if ((pz[unit] || {})['p' + i]) all.push([unit, pz[unit]['p' + i], name, flow]); });
      });
      all.forEach(function (x) {
        var unit = x[0], r = x[1] || {}, why = [];
        var runs = Number(r.runs) || 0, secs = Number(r.secs) || 0, tries = Number(r.tries) || 0;
        if (!runs && !x[3]) why.push('一次都沒按「執行」就拼對');
        if (secs < SIM_FAST_SECS) why.push('從打開到' + (x[2] === '實作體驗' ? '做完' : '拼對') + '只花 ' + secs + ' 秒');
        if (why.length) out.push({ sid: sid, unit: unit, at: Number(r.at) || 0, tries: tries, runs: runs, secs: secs, away: Number(r.away) || 0, why: (x[2] ? x[2] + '：' : '') + why.join('、') });
      });
    });
    return out;
  }

  /**
   * ⑦ 每週得星的歷程和實際星數對不起來（兩學期；老師 2026-12-22）
   *
   * ⛔ 每週分數 ＝ 60 ＋ 這週 history 的星數×4。history 是學生瀏覽器寫的，
   *    主控台塞一筆 {module:'ethics', stars:10, at:三週前} 就能把那一週變成 100 分。
   * ★ 歷程的 stars 是「這一次比之前多拿幾顆」，所以同一關加起來要等於這一關現在的星數。
   *    kind：
   *      too-many  單筆就超過這一科一次能拿的上限
   *      unknown   系統裡沒有這一科或這一關
   *      over      同一關加起來比實際星數多
   *      backdated 後寫進去、時間卻比前面的紀錄早超過 36 小時（陣列照寫入先後排 ⇒ 倒填）
   *      future    時間在未來
   *      no-pass   運算思維：後端沒有這一題的通過紀錄（passed 有給才查；PASS_SINCE 以前後端還沒開始記）
   * ⚠️ 只列出來，不改任何分數。也可能是正常原因：老師取消過通關（歷程不會寫負的）、
   *    同一題兩個分頁同時送出、學生電腦的日期不對、運算思維的補記（backfill，用證書上的日期）。
   * @param o.G       GRADING
   * @param o.units   { ethics:[代號], thinking:[…], flowchart:[…], scratch:[…] }
   * @param o.passed  { 學號: [過的題號] } 或 null（沒讀到就不查 no-pass）
   * @param o.now     現在（測試用）
   * 回傳 [{ sid, unit, module, at, stars, extra, kind }]；extra＝可能多算的星數
   */
  var PASS_SINCE = Date.parse('2026-09-04T00:00:00+08:00');
  var BACK_MS = 36 * 3600 * 1000;
  function histOdd(progressById, o) {
    o = o || {};
    var G = o.G || {}, known = o.units || {}, now = o.now || Date.now(), out = [];
    var B = G.BONUS || { img: 1, vid: 1 };
    Object.keys(progressById || {}).forEach(function (sid) {
      if (/^\d{5}00$/.test(sid)) return;                    // 示範帳號（00 結尾）老師自己在測，不列
      var doc = progressById[sid] || {}, mods = doc.modules || {};
      var S = mods.scratch || {}, F = mods.flowchart || {}, sum = {}, latest = 0;
      (Array.isArray(doc.history) ? doc.history : []).forEach(function (h) {
        if (!h || typeof h !== 'object') return;
        var m = String(h.module || ''), kind = h.kind || '', at = Number(h.at) || 0;
        var unit = String(h.unit != null ? h.unit : (h.challenge != null ? h.challenge : (h.chapter || '')));
        var stars = Number(h.stars) || 0, prev = latest;
        if (at <= now + BACK_MS) latest = Math.max(latest, at);
        /* 作品星每週評分用的是後端的紀錄，歷程裡這幾筆本來就不算 */
        if (m === 'scratch' && !kind) return;
        if (stars <= 0) return;                              // 沒加星的（重考沒進步、老師收回加分）不影響分數
        var hit = function (k, extra) {
          out.push({ sid: sid, module: m, unit: unit, at: at, stars: stars, extra: extra, kind: k });
        };
        var each = kind === 'bonus' ? 1 : ({ ethics: 3, thinking: 2, flowchart: 2, scratch: 3 }[m]);
        var list = known[m];
        if (!each || (list && list.map(String).indexOf(unit) < 0)) return hit('unknown', stars);
        if (stars > each) return hit('too-many', stars - each);
        if (at > now + BACK_MS) return hit('future', stars);
        if (prev && at < prev - BACK_MS && !(m === 'thinking' && h.backfill)) return hit('backdated', stars);

        var have;
        if (kind === 'bonus') have = ((m === 'flowchart' ? F.imgUnits : S.vidUnits) || {})[unit] ? (m === 'flowchart' ? B.img : B.vid) : 0;
        else if (m === 'ethics') have = Number((((mods.ethics || {}).units || {})[unit] || {}).star) || 0;
        else if (m === 'flowchart') have = (Array.isArray(F.units) ? F.units.map(String) : []).indexOf(unit) >= 0 ? 2 : 0;
        else if (m === 'scratch') have = G.quizStars ? G.quizStars(S.quiz, unit) : 3;
        else have = 2;                                       // 運算思維一題固定 2 顆，有沒有過看後端
        if (m === 'thinking' && o.passed && at >= PASS_SINCE
            && (o.passed[sid] || []).map(String).indexOf(unit) < 0) return hit('no-pass', stars);

        var k = m + '|' + kind + '|' + unit;
        /* 老師收回加分會寫一筆負的，上面略過了 ⇒ 加分只看「現在有沒有」，不累計 */
        var over = kind === 'bonus' ? (have ? 0 : stars) : (sum[k] || 0) + stars - have;
        if (kind !== 'bonus') sum[k] = Math.min(have, (sum[k] || 0) + stars);
        if (over > 0) hit('over', Math.min(stars, over));
      });
    });
    return out;
  }

  global.AUDIT = {
    histOdd: histOdd,
    PASS_SINCE: PASS_SINCE,
    VERSION: VERSION,
    simOdd: simOdd,
    SIM_FAST_SECS: SIM_FAST_SECS,
    vidShort: vidShort,
    TRACE_SINCE: TRACE_SINCE,
    unitOfSubmission: unitOfSubmission,
    bestGraded: bestGraded,
    scratch: scratch,
    quiz: quiz,
    isRobotPace: isRobotPace,
    verified: verified
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.AUDIT;
})(typeof window !== 'undefined' ? window : this);
