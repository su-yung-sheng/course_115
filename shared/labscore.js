/* =====================================================================
   5016B 智慧家居機電專題：成績與開放規則（老師 2026-11-24）
   ---------------------------------------------------------------------
   ★ 這是**另一個成績**，不跟星星合計（作品星、概念星、每週評分都不受影響）。
     百分制，滿分 100（老師 2026-11-24 第二版：每一節都有 Classroom 作業、都要實作驗收）：
       第 1～4 節  各 15 分 ＝ 暖身 3 ＋ 動手檢核 6 ＋ 老師實作驗收 6
       第 5 節     40 分   ＝ 設計單 10 ＋ 成果卡 15 ＋ 老師聽發表 15
         （★ 老師 2026-12-02：第五節不接教具、改成模擬測試＋設計日誌 ⇒ 第 5 節的通關是「聽學生發表」）
   ★ 實作驗收在「5016B 繳交審核」頁（shared/labreview.html）看 Classroom 繳交後打勾、或退件；
     教師端「🔧 5016B 專題」進度表也可以直接打勾。兩邊寫的是同一格。
   ★ 依序開放：前一節**老師通關**（實作驗收打勾）才開下一節。
     ⚠️ 2026-11-25 老師改：原本是「暖身＋檢核都過就開」，教師端會看到「第 1 節待檢查、第 2 節已經開了」——
        老師要的是：檢查過學生的程式和裝置、按了通關，下一節才開。
     老師可以手動放行到第 n 節（卡住、斷網沒寫進去的時候）。
   ★ 規則只有這一份：5016b.html（學生頁）、hub.html（專題卡）、teacher.html（進度表）都呼叫這裡。

   資料在哪裡
     · 學生做到哪：{學期}-progress/{學號}.modules.arduino.{u1…u5}.{warm|checks|say|plan|work}
       （5016b.html 的 LABSAVE 寫的，學生自己寫得動 —— 和其他模組一樣是前端判定）
     · 老師的放行、實作驗收、退件：roster/{學號}.arduino_json ＝
         '{"open":3,"ok":{"u1":{"at":…,"by":…}},"rej":{"u2":{"reason":…,"at":…}}}'
       ⚠️ 放在名冊：名冊只有老師寫得動，學生改不了驗收和放行。
   ⚠️ 不寫 stars、不寫 status —— 專題卡的 maxStars 是 0，寫了星星總進度會超過 100%。

   ★ 2026-11-30 老師：「存檔、成績、通關一起規劃」⇒ 下學期（11502 Arduino 智慧專題，PBL）也用這一份。
     規則寫成「規格」：LABSCORE ＝ 上學期（和以前一模一樣，所有呼叫端不必改）；
     LABSCORE.forTerm('11502') ＝ 下學期那一份（同樣的函式、不同的配分與名稱）。
       下學期 100 分（老師選「重作品」）：
         第 1～3 節  各 10 ＝ 學生完成 10（老師通關 0 分，但要通關才開下一節）
         第 4 節     30   ＝ 模擬測試 10 ＋ 老師驗收原型 20
         第 5 節     40   ＝ 作品卡 10 ＋ 老師驗收發表 30
       每一節都要老師通關才開下一節（老師選「每節都要老師通關」）。
       學生的決定存在 {學期}-progress 的 modules.arduino.work；每節完成記在 modules.arduino.uN.done。
       老師的通關寫在名冊 **arduino_11502_json**（名冊兩學期共用，不可以和上學期的 arduino_json 混在一起）。
   ===================================================================== */
(function (global) {
  'use strict';

  var LESSONS = ['u1', 'u2', 'u3', 'u4', 'u5'];

  /* ── 上學期（11501）的規格：和 2026-11-30 以前寫死的數字一模一樣 ── */
  var SPEC_11501 = {
    TERM: '11501', NAME: '5016B 智慧家居機電專題', FIELD: 'arduino_json',
    POINTS: {
      u1: { warm: 3, checks: 6, verify: 6 },
      u2: { warm: 3, checks: 6, verify: 6 },
      u3: { warm: 3, checks: 6, verify: 6 },
      u4: { warm: 3, checks: 6, verify: 6 },
      u5: { warm: 10, checks: 15, verify: 15 }
    },
    /* 每一節的名稱（＝5016b.html 卡片標題，測試會比對）與 Classroom 作業名稱裡的「專題一～五」。
       老師的作業名稱長這樣：「2026/11/27 專題一：感應大門：超音波與馬達」 */
    TITLES: {
      u1: '感應大門：超音波與馬達', u2: '迎賓走廊：超音波與燈條', u3: '無段風扇：可變電阻與馬達',
      u4: '情境照明：可變電阻與燈條', u5: '自己的專案：從想法到成果'
    },
    PART_NAME: { warm: '暖身', checks: '動手檢核', verify: '老師實作驗收' },
    U5_NAME: { warm: '設計單', checks: '成果卡', verify: '老師聽發表' },
    DONE_PARTS: ['warm', 'checks'],                       // 這一節「完成」要哪幾格
    ANY_PARTS: ['warm', 'checks', 'say', 'plan', 'work'],  // 有任何一格 ⇒ 進行中
    DONE_TXT: '暖身＋動手檢核',
    WAIT_TXT: '等老師檢查實作',
    /* ⏱️ 成績表的計時：哪幾塊、簡稱 */
    TIME_PARTS: { u1: ['warm', 'sim', 'checks'], u2: ['warm', 'sim', 'checks'], u3: ['warm', 'sim', 'checks'],
                  u4: ['warm', 'sim', 'checks'], u5: ['warm', 'checks'] },
    SHORT: { warm: '暖', sim: '模', checks: '檢' }, SHORT5: { warm: '設計單', checks: '成果卡' },
    SUSPECT: { warm: 20000, sim: 15000, checks: 45000 }
  };

  /* ── 下學期（11502）Arduino 智慧專題（PBL）：老師 2026-11-30 ── */
  var SPEC_11502 = {
    TERM: '11502', NAME: '5016B Arduino 智慧專題', FIELD: 'arduino_11502_json',
    POINTS: {
      u1: { done: 10, verify: 0 },
      u2: { done: 10, verify: 0 },
      u3: { done: 10, verify: 0 },
      u4: { done: 10, verify: 20 },
      u5: { done: 10, verify: 30 }
    },
    /* ＝11502/5016b.html 的卡片標題（測試會比對） */
    TITLES: {
      u1: '找問題：什麼東西該自己動', u2: '拆解：感測 → 判斷 → 驅動', u3: '選元件：感官與手腳',
      u4: '做原型：門檻要設多少', u5: '發表：做出專屬於你的作品'
    },
    LESSON_PART: {                                         // 每一節「學生完成」那一格叫什麼
      u1: { done: '選好題目', verify: '老師通關' },
      u2: { done: '拆解三步', verify: '老師通關' },
      u3: { done: '挑好元件', verify: '老師通關' },
      u4: { done: '模擬測試', verify: '老師驗收原型' },
      u5: { done: '作品卡', verify: '老師驗收發表' }
    },
    DONE_PARTS: ['done'],
    ANY_PARTS: ['done'],
    DONE_TXT: '這一節的任務',
    WAIT_TXT: '等老師通關',
    TIME_PARTS: { u1: ['done'], u2: ['done'], u3: ['done'], u4: ['done'], u5: ['done'] },
    SHORT: { done: '用時' }, SHORT5: { done: '用時' },
    SUSPECT: {}                                            // PBL 不看「快得不合理」（想題目沒有標準用時）
  };

  var NUM_ZH = { u1: '一', u2: '二', u3: '三', u4: '四', u5: '五' };
  var TIMER_FROM = Date.parse('2026-11-26T00:00:00+08:00');       // 這天以後的紀錄一定有計時

  function build(S) {
  var POINTS = S.POINTS, TITLES = S.TITLES, SUSPECT = S.SUSPECT;
  var MAX = 0;
  LESSONS.forEach(function (u) { Object.keys(POINTS[u]).forEach(function (k) { MAX += POINTS[u][k]; }); });
  /** 名冊那一筆 → { open: 老師放行到第幾節（0＝沒放行）, ok: { u1: {at,by} }, rej: { u2: {reason,at} } } */
  function fromRoster(roster) {
    var raw = roster && roster[S.FIELD], o = {};
    if (raw) { try { o = JSON.parse(raw) || {}; } catch (e) { o = {}; } }
    var open = Math.max(0, Math.min(LESSONS.length, Math.floor(Number(o.open) || 0)));
    var ok = (o.ok && typeof o.ok === 'object') ? o.ok : {};
    var rej = (o.rej && typeof o.rej === 'object') ? o.rej : {};
    return { open: open, ok: ok, rej: rej };
  }
  /** Classroom 作業名稱裡找這一節用的字：先比整個標題，再比「專題一」 */
  function workIds(u) { return [TITLES[u], '專題' + NUM_ZH[u]].filter(Boolean); }

  /** 這一節完成了沒（上學期：暖身＋檢核都過；下學期：done）。第 5 節不需要老師驗收也算「完成」—— 驗收只影響分數。 */
  function lessonDone(arduino, u) {
    var r = (arduino || {})[u] || {};
    return S.DONE_PARTS.every(function (k) { return !!r[k]; });
  }

  /** 分數。arduino ＝ modules.arduino；info ＝ fromRoster(名冊) */
  function score(arduino, info) {
    arduino = arduino || {};
    info = info || { open: 0, ok: {} };
    var parts = {}, total = 0, done = 0;
    LESSONS.forEach(function (u) {
      var r = arduino[u] || {}, pts = POINTS[u], got = 0, max = 0, row = {};
      Object.keys(pts).forEach(function (k) {
        var has = k === 'verify' ? !!(info.ok && info.ok[u]) : !!r[k];
        row[k] = has;
        max += pts[k];
        if (has) got += pts[k];
      });
      row.pts = got; row.max = max; row.done = lessonDone(arduino, u);
      if (row.done) done++;
      parts[u] = row;
      total += got;
    });
    return { total: total, max: MAX, done: done, parts: parts };
  }

  /** 這一節老師通關了沒（＝實作驗收打勾，名冊 arduino_json.ok.uN） */
  function passed(info, u) { return !!(info && info.ok && info.ok[u]); }

  /** 學生可以進到第幾節（1～5）：第 1 節一定開；前一節**老師通關**才開下一節；老師放行取較大；備課模式全開。
      ★ 2026-11-25 老師：「要老師通關才開下一節」（原本是暖身＋檢核過了就開）。 */
  function openUpTo(arduino, info, openAll) {
    if (openAll) return LESSONS.length;
    var n = 1;
    for (var i = 0; i < LESSONS.length - 1; i++) {
      if (passed(info, LESSONS[i])) n = i + 2; else break;
    }
    return Math.max(n, Math.min(LESSONS.length, (info && info.open) || 0));
  }

  /** 專題卡、闖關基地用的狀態：todo／in-progress／pass（滿分才算 pass） */
  function status(arduino, info) {
    var s = score(arduino, info);
    if (s.total >= s.max) return 'pass';
    var any = LESSONS.some(function (u) { var r = (arduino || {})[u] || {}; return S.ANY_PARTS.some(function (k) { return !!r[k]; }); });
    return any || s.total > 0 ? 'in-progress' : 'todo';
  }

  /** 鎖住的原因。有給 arduino 的話分兩種：前一節還沒做完／做完了在等老師通關。 */
  function lockText(no, arduino) {
    var prev = LESSONS[no - 2];
    if (arduino && prev && lessonDone(arduino, prev))
      return '⏳ 第 ' + (no - 1) + ' 節' + S.WAIT_TXT + ' —— 老師按「通關」後才會開放第 ' + no + ' 節';
    return '🔒 第 ' + (no - 1) + ' 節要先完成（' + S.DONE_TXT + '＋老師通關）才會開放第 ' + no + ' 節';
  }

  function partName(u, k) {
    if (S.LESSON_PART) return (S.LESSON_PART[u] || {})[k] || k;
    return (u === 'u5' ? S.U5_NAME : S.PART_NAME)[k] || k;
  }

  /* ⏱️ 完成時間／用了多久（老師 2026-11-25：成績表要看得出「5 秒就全過」這種異常）
     · 新紀錄：學生頁存 { at, startAt, ms }（從那一塊打開到完成）
     · 舊紀錄（11-25 以前）沒有 ms：檢核用「檢核完成 − 模擬／暖身完成」估（2 小時內才估，標 ≈）
     · 11-26 起的紀錄卻沒有 ms ⇒ 不是從頁面正常做完的（例如主控台直接寫）⇒ 標 ⚠️
     ★ 只是提示，不擋、不扣分 —— 通關還是老師現場看裝置決定。 */
  /* SUSPECT 在規格裡（比這個快就標 ⚠️，毫秒）；TIMER_FROM 在外面（兩學期同一天） */
  function timeOf(lesson, part) {
    var r = (lesson || {})[part];
    if (!r || !r.at) return null;
    var o = { at: r.at, ms: null, guess: false, flag: '' };
    if (typeof r.ms === 'number' && r.ms >= 0) o.ms = r.ms;
    else if (part === 'checks') {
      var prev = Math.max((lesson.sim && lesson.sim.at) || 0, (lesson.warm && lesson.warm.at) || 0);
      var d = r.at - prev;
      if (prev && d > 0 && d < 2 * 3600 * 1000) { o.ms = d; o.guess = true; }
    }
    if (o.ms != null && !o.guess && SUSPECT[part] && o.ms < SUSPECT[part]) o.flag = 'fast';
    else if (o.ms == null && r.at >= TIMER_FROM && SUSPECT[part]) o.flag = 'notimer';
    return o;
  }
  /** 1:05、12:30、1 小時以上 */
  function fmtMs(ms) {
    if (ms == null) return '—';
    if (ms >= 3600000) return '1 小時以上';
    var s = Math.round(ms / 1000);
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }

  var api = { TERM: S.TERM, NAME: S.NAME, FIELD: S.FIELD, DONE_TXT: S.DONE_TXT,
              TIME_PARTS: S.TIME_PARTS, SHORT: S.SHORT, SHORT5: S.SHORT5,
              LESSONS: LESSONS, POINTS: POINTS, TITLES: TITLES, NUM_ZH: NUM_ZH, workIds: workIds,
              fromRoster: fromRoster, lessonDone: lessonDone, passed: passed,
              SUSPECT: SUSPECT, timeOf: timeOf, fmtMs: fmtMs,
              score: score, openUpTo: openUpTo, status: status, lockText: lockText, partName: partName };
  return api;
  }

  /* 凍住：規格、配分、名稱都不可以在頁面上被改掉（主控台改配分 ⇒ 分數就變了） */
  function deepFreeze(o) {
    try {
      Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') deepFreeze(o[k]); });
      Object.freeze(o);
    } catch (e) {}
    return o;
  }
  deepFreeze(SPEC_11501); deepFreeze(SPEC_11502); Object.freeze(LESSONS); Object.freeze(NUM_ZH);
  var API_11502 = deepFreeze(build(SPEC_11502));
  var api = build(SPEC_11501);
  /** 依學期拿規則：'11502' ⇒ 下學期 Arduino 智慧專題；其他一律上學期（舊的呼叫端都沒有帶學期）。 */
  api.forTerm = function (term) { return String(term) === '11502' ? API_11502 : api; };
  deepFreeze(api);
  global.LABSCORE = api;
})(typeof window !== 'undefined' ? window : globalThis);
