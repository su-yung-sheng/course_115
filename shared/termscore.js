/* =====================================================================
   學期結算：每週評分平均 ＋ 總星數 → 學期成績（老師 2026-12-16）
   ---------------------------------------------------------------------
   老師：「想要來結算上學期成績，除了每週評分外，總星星數也要列入」
         「只能一個班一個班下載？沒有一鍵計算全部結算功能？」
   ⇒ 教師端「🧮 學期結算」一次算全部班級；規則只放在這一支（教師端只負責讀資料、畫表）。

   算法
     每週分數   ：和「📅 每週評分」**同一支** SCHEDULE.weekScore（60 ＋ 星數×4，上限 100；
                  0 星有登入 60、0 星沒登入 0）。
     停課週     ：那一週這個班一節課都沒有 ⇒ **不列入**（不是 0 分，也不是 60 分）。
     結算日     ：結算日之後的星星不算；結算日所在那一週，只看結算日（含）以前的上課日 ——
                  那一週的課全在結算日之後 ⇒ 當成還沒上，不列入。
     每週評分平均：有上課的週數平均（可選擇去掉最低的幾週）。
     總星數     ：開學到結算日新增的星星，**每一科不超過學生現在實際有的星數**（見下面 12-17）。
     星數分數   ：底分 ＋ (100 − 底分) × 總星數 ÷ 目標星數，最高 100。
                  ★ 目標星數是**固定門檻**，不是全班排名（老師：不排行、只跟自己比）。
     學期成績   ：每週評分平均 × 比重 ＋ 星數分數 × (1 − 比重)，四捨五入到整數。

   ★ 為什麼總星數不直接「÷ 滿分 × 100」：滿分裡有結算日前還沒開放的關卡，
     直接除會讓認真的學生也只有五、六十分，和每週評分的尺度對不上。
   ★ 示範帳號（學號 00 結尾，各班一個；老師 2026-12-14）不列入結算。

   ⛔ 2026-12-17 老師：「學期結算的星星數為什麼會超過 120？」
      第一版的總星數是把 history（每週評分用的「增減紀錄」）加起來。history 是**流水帳**，不是總數：
        • 每科的上限（倫理 30、運算思維 20、流程圖 20＋10、程式 30＋10）只管總數，流水帳沒有上限；
        • 加分（交圖、錄影）只有「那一關有原始星數」才算進總數，流水帳每給一次都 +1；
        • 運算思維同一題只算一次，流水帳每記一次 +2；老師取消通關不會寫一筆負的。
      而老師「重算星星」改的是總數（modules），流水帳不會跟著變 ⇒ 重算完再讀，結算的星數也不會動。
   ⇒ 每一科：min(流水帳到結算日的合計, 學生現在實際有的星數)。
      • 不會超過 120（每科都被現在的實際星數壓住，實際星數本身有上限）；
      • 結算日之後才拿到的星星不會算進來（流水帳只加到結算日）；
      • 老師重算／調整星星之後重新讀取，結算會跟著變。
      流水帳比實際多的學生，畫面上標 ⚠️ 並列出是哪一科（current 沒給時退回舊算法，只加流水帳）。
   ===================================================================== */
(function (global) {
  'use strict';

  var DAY = 86400000, WEEK = 7 * DAY;

  var DEFAULTS = {
    base: 60,        // 每週評分：基本分
    per: 4,          // 每週評分：每顆星加分
    weekly: 70,      // 每週評分平均的比重（%）；其餘給星數分數
    target: 100,     // 目標星數（拿到這麼多顆 ⇒ 星數分數 100）
    starBase: 60,    // 星數分數的底分（0 顆星的星數分數）
    dropLowest: 0    // 平均時去掉最低的幾週
  };

  function num(v, d) { var n = Number(v); return isFinite(n) ? n : d; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round1(v) { return Math.round(v * 10) / 10; }

  /** 參數整理（教師端輸入框的值直接丟進來） */
  function opts(o) {
    o = o || {};
    return {
      base: clamp(num(o.base, DEFAULTS.base), 0, 100),
      per: clamp(num(o.per, DEFAULTS.per), 1, 40),
      weekly: clamp(num(o.weekly, DEFAULTS.weekly), 0, 100),
      target: Math.max(1, num(o.target, DEFAULTS.target)),
      starBase: clamp(num(o.starBase, DEFAULTS.starBase), 0, 100),
      dropLowest: clamp(Math.floor(num(o.dropLowest, 0)), 0, 10)
    };
  }

  /** 'YYYY-MM-DD' → 那天 00:00（本地時間） */
  function dayStart(s) { return new Date(String(s) + 'T00:00:00').getTime(); }

  /** 開學日到結算日共有幾週（結算日所在那一週算進去） */
  function weekCount(startStr, endStr) {
    var s = dayStart(startStr), e = dayStart(endStr);
    if (!isFinite(s) || !isFinite(e) || e < s) return 0;
    return Math.floor((e - s) / WEEK) + 1;
  }

  /** 示範帳號：學號 00 結尾（和 shared/labpass.html 同一個判斷） */
  function isDemo(studentId) { return /^\d{5}00$/.test(String(studentId || '')); }

  /**
   * 一位學生的學期結算。
   * @param a.hist        GRADING.statHistory(progress) 的結果
   * @param a.attendance  progress.attendance（{ 'YYYY-MM-DD': 時間戳 }）
   * @param a.sched       課表（{ base, off, move, extra }）
   * @param a.cls         班級
   * @param a.start/end   開學日、結算日（'YYYY-MM-DD'）
   * @param a.evStars     一筆歷程值幾顆星（教師端 _evStars，和每週評分同一支）
   * @param a.opts        參數（見 DEFAULTS）
   * @param a.S           SCHEDULE（測試時傳進來；預設用 window.SCHEDULE）
   */
  function student(a) {
    var S = a.S || global.SCHEDULE;
    var o = opts(a.opts);
    var n = weekCount(a.start, a.end);
    var start = dayStart(a.start);
    var endMs = dayStart(a.end) + DAY - 1;          // 結算日當天 23:59:59 也算
    var att = a.attendance || {};
    var evStars = a.evStars || function (ev) { return Number(ev.stars) || 0; };

    var stars = []; for (var i = 0; i < n; i++) stars.push(0);
    var byMod = {};                                   // 每一科：流水帳到結算日的合計
    (a.hist || []).forEach(function (ev) {
      var at = Number(ev && ev.at);
      if (!at || at > endMs) return;
      var idx = Math.floor((at - start) / WEEK);
      if (idx >= 0 && idx < n) {
        var v = Number(evStars(ev)) || 0;
        stars[idx] += v;
        var m = String((ev && ev.module) || '?');
        byMod[m] = (byMod[m] || 0) + v;
      }
    });

    var weeks = stars.map(function (st, i) {
      var days = S.classDatesOfWeek(a.sched, a.cls, new Date(start + i * WEEK))
        .filter(function (d) { return d <= a.end; });
      if (!days.length) return { stars: st, held: false, here: false, score: null, date: null, days: [] };
      var here = days.some(function (d) { return !!att[d]; });
      return { stars: st, held: true, here: here, date: days[0], days: days,
               score: S.weekScore(st, here, o.base, o.per) };
    });

    var scores = weeks.filter(function (w) { return w.held; }).map(function (w) { return w.score; });
    var dropped = [];
    if (o.dropLowest && scores.length > o.dropLowest) {
      var sorted = scores.slice().sort(function (x, y) { return x - y; });
      dropped = sorted.slice(0, o.dropLowest);
      scores = sorted.slice(o.dropLowest);
    }
    var weeklyAvg = scores.length ? round1(scores.reduce(function (x, y) { return x + y; }, 0) / scores.length) : null;
    var histStars = stars.reduce(function (x, y) { return x + y; }, 0);
    /* 每一科壓在「現在實際有的星數」以下（a.current：{ ethics: 27, thinking: 20, … }，教師端用 GRADING.moduleStars 算） */
    var totalStars = histStars, over = {};
    if (a.current) {
      totalStars = 0;
      Object.keys(byMod).concat(Object.keys(a.current)).forEach(function (m, i, arr) {
        if (arr.indexOf(m) !== i) return;
        var h = Math.max(0, byMod[m] || 0);
        var c = Math.max(0, Number(a.current[m]) || 0);
        if (h > c) over[m] = { hist: h, now: c };
        totalStars += Math.min(h, c);
      });
    }
    var starScore = round1(Math.min(100, o.starBase + (100 - o.starBase) * totalStars / o.target));
    var final = weeklyAvg == null ? null
      : Math.round(weeklyAvg * o.weekly / 100 + starScore * (100 - o.weekly) / 100);

    return {
      weeks: weeks,
      held: weeks.filter(function (w) { return w.held; }).length,
      absent: weeks.filter(function (w) { return w.held && !w.here && !w.stars; }).length,
      dropped: dropped,
      weeklyAvg: weeklyAvg,
      totalStars: totalStars,
      histStars: histStars,
      over: over,
      starScore: starScore,
      final: final
    };
  }

  /** 總星數分布（給老師定目標星數用）：每 step 顆一格 */
  function distribution(rows, step) {
    step = step || 10;
    var out = {};
    rows.forEach(function (r) {
      var k = Math.floor((Number(r.totalStars) || 0) / step) * step;
      out[k] = (out[k] || 0) + 1;
    });
    return Object.keys(out).map(Number).sort(function (x, y) { return x - y; })
      .map(function (k) { return { from: k, to: k + step - 1, count: out[k] }; });
  }

  /** 平均（略過 null） */
  function avg(list) {
    var v = list.filter(function (x) { return x != null && isFinite(x); });
    return v.length ? round1(v.reduce(function (x, y) { return x + y; }, 0) / v.length) : null;
  }

  /** CSV 一格：有逗號、引號、換行就包起來 */
  function cell(v) {
    var s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  /** 學期成績 CSV（全部班級一份） */
  function summaryCsv(rows) {
    var lines = [['班級', '座號', '姓名', '學號', '上課週數', '缺席週數', '每週評分平均', '總星數', '星數分數', '學期成績', '備註'].join(',')];
    rows.forEach(function (r) {
      lines.push([r.cls, r.no, r.name, r.id, r.res.held, r.res.absent,
        r.res.weeklyAvg == null ? '' : r.res.weeklyAvg, r.res.totalStars, r.res.starScore,
        r.res.final == null ? '' : r.res.final, overNote(r.res.over)].map(cell).join(','));
    });
    return lines.join('\n');
  }

  var MOD_NAME = { ethics: '資訊倫理', thinking: '運算思維', flowchart: '流程圖', scratch: '程式設計' };
  /** 「流水帳比實際多」的說明：資訊倫理 歷程 33→實際 30 */
  function overNote(over) {
    var ks = Object.keys(over || {});
    return ks.length ? '歷程多記，以實際星數為準：' + ks.map(function (k) {
      return (MOD_NAME[k] || k) + ' ' + over[k].hist + '→' + over[k].now;
    }).join('、') : '';
  }

  /** '2026-09-03' → '9/3' */
  function md(d) { var p = String(d).split('-'); return Number(p[1]) + '/' + Number(p[2]); }
  /** 第 i 週的日期範圍（週一～週日）：'8/31–9/6' */
  function weekRange(startStr, i) {
    var a = new Date(dayStart(startStr) + i * WEEK), b = new Date(a.getTime() + 6 * DAY);
    return (a.getMonth() + 1) + '/' + a.getDate() + '–' + (b.getMonth() + 1) + '/' + b.getDate();
  }

  /** 每週明細 CSV（全部班級一份；停課週留空，和「📅 每週評分」的 CSV 同一個樣子）
      ★ 2026-12-17 老師：「輸出的檔案除了週次，能對應上課日期？」
        ⇒ 標題寫週次＋那一週的日期範圍；每一班前面多一列「上課日」，寫這一班那一週實際上課的日期
          （有補課就兩個日期；停課寫「停課」）。各班上課的星期不同，所以日期放在各班自己那一列。 */
  function weeklyCsv(rows, n, startStr) {
    var head = ['班級', '座號', '姓名'];
    for (var i = 0; i < n; i++) head.push('第' + (i + 1) + '週' + (startStr ? '（' + weekRange(startStr, i) + '）' : ''));
    head.push('總星數');
    var lines = [head.join(',')], lastCls = null;
    rows.forEach(function (r) {
      if (r.cls !== lastCls) {
        lastCls = r.cls;
        lines.push([r.cls, '', '上課日'].concat(r.res.weeks.map(function (w) {
          return w.held ? w.days.map(md).join('、') : '停課';
        })).concat(['']).map(cell).join(','));
      }
      lines.push([r.cls, r.no, r.name].concat(r.res.weeks.map(function (w) { return w.held ? w.score : ''; }))
        .concat([r.res.totalStars]).map(cell).join(','));
    });
    return lines.join('\n');
  }

  global.TERMSCORE = Object.freeze({
    DEFAULTS: DEFAULTS, opts: opts, weekCount: weekCount, isDemo: isDemo,
    student: student, distribution: distribution, avg: avg, overNote: overNote, weekRange: weekRange,
    summaryCsv: summaryCsv, weeklyCsv: weeklyCsv
  });
})(typeof window !== 'undefined' ? window : this);
