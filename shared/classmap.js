/* =====================================================================
   全班冒險地圖（老師 2026-12-10）—— 計算＋畫面，教師端與闖關基地共用
   ---------------------------------------------------------------------
   ★ 全班一起推進一個故事（晨星勇者 第二部，內容在 {學期}/content/classmap.js）：
       全班完成的任務數 ÷ 全班任務總數 到了某一章的 at，就解鎖那一章。
       任務 ＝ ROUTE.taskCount（程式每一關、運算思維每一題、閱讀每一節、整章挑戰），
       「完成」和闖關路線同一個定義。
   ★ 資料流：
       教師端讀得到全班進度 → 每次載入時算出各班的加總，寫進 {學期}-classmap/{班級}
       闖關基地（學生）只讀自己那一班的那一份 —— 學生讀不到同學的進度，所以一定要經過這份加總。
       ⚠️ 加總裡**只有數字**（完成數、總數、人數、更新時間），沒有任何個人資料。
       ⚠️ 老師沒開教師端，這份就不會更新（學生端會顯示更新時間）。
   ★ 各班只看自己班（老師的決定）：合作為主，不排名、不列個人貢獻。
   ===================================================================== */
(function (global) {
  'use strict';

  /** 一位學生完成幾個任務（doc 是 {學期}-progress 的文件；和闖關路線同一份判斷） */
  function studentTasks(doc, roster, cfg) {
    cfg = cfg || global.CONFIG || {};
    var R = global.ROUTE;
    if (!R || !R.taskCount || !cfg.ROUTE) return { done: 0, total: 0 };
    return R.taskCount(cfg.ROUTE, R.fromProgress(doc || {}, roster || null, cfg));
  }

  /** 全班加總：list ＝ [{done,total}, …] */
  function summarize(list) {
    var out = { done: 0, total: 0, students: 0 };
    (list || []).forEach(function (t) {
      if (!t) return;
      out.done += Number(t.done) || 0;
      out.total += Number(t.total) || 0;
      out.students++;
    });
    return out;
  }

  /** 目前在第幾章、下一章還差多少 */
  function progress(story, snap) {
    var ch = (story && story.chapters) || [];
    var done = Number((snap || {}).done) || 0, total = Number((snap || {}).total) || 0;
    var n = Number((snap || {}).students) || 0;
    var frac = total > 0 ? Math.min(1, done / total) : 0;
    var cur = 0;
    for (var i = 0; i < ch.length; i++) if (frac >= (ch[i].at || 0)) cur = i;
    var next = ch[cur + 1] || null;
    var need = next ? Math.max(0, Math.ceil(next.at * total) - done) : 0;
    return { done: done, total: total, students: n, frac: frac, cur: cur, chapter: ch[cur] || null,
             next: next, need: need, perHead: next && n ? Math.ceil(need / n * 10) / 10 : 0,
             last: ch.length - 1 };
  }
  /** 某一章要多少任務才解鎖 */
  function needFor(story, snap, i) {
    var c = ((story && story.chapters) || [])[i];
    var total = Number((snap || {}).total) || 0, done = Number((snap || {}).done) || 0;
    return c ? Math.max(0, Math.ceil(c.at * total) - done) : 0;
  }

  // 背景：從夜晚（深藍）隨著全班進度慢慢變成清晨（橘金）
  function mix(a, b, t) {
    var h = function (x) { return [1, 3, 5].map(function (i) { return parseInt(x.slice(i, i + 2), 16); }); };
    var A = h(a), B = h(b);
    return 'rgb(' + A.map(function (v, i) { return Math.round(v + (B[i] - v) * t); }).join(',') + ')';
  }
  function sky(frac) {
    var t = Math.max(0, Math.min(1, frac || 0));
    return 'background:linear-gradient(160deg,' + mix('#1e1b4b', '#f59e0b', t) + ' 0%,' + mix('#0f172a', '#7c3aed', t * 0.6) + ' 100%)';
  }
  function fmtTime(ms) {
    ms = Number(ms) || 0;
    if (!ms) return '';
    var d = new Date(ms), p = function (x) { return (x < 10 ? '0' : '') + x; };
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  /** 進度條＋每一章的位置標記 */
  function bar(story, p, big) {
    var ch = (story && story.chapters) || [];
    var marks = ch.map(function (c, i) {
      var got = i <= p.cur, left = Math.round((c.at || 0) * 1000) / 10;
      return '<div class="absolute -translate-x-1/2 flex flex-col items-center" style="left:' + left + '%;top:0">' +
        '<div class="' + (big ? 'w-1 h-6' : 'w-0.5 h-4') + ' ' + (got ? 'bg-amber-200' : 'bg-white/40') + '"></div>' +
        '<div class="' + (big ? 'text-3xl mt-1' : 'text-sm mt-0.5') + ' ' + (got ? '' : 'grayscale opacity-40') + '" title="' + c.title + '">' + (got ? c.icon : '🔒') + '</div></div>';
    }).join('');
    return '<div class="relative ' + (big ? 'mt-4 mb-14' : 'mt-3 mb-7') + '">' +
      '<div class="w-full ' + (big ? 'h-6' : 'h-4') + ' rounded-full bg-white/20 overflow-hidden border border-white/30">' +
      '<div class="h-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-200" style="width:' + (Math.round(p.frac * 1000) / 10) + '%"></div></div>' +
      '<div class="absolute inset-x-0 top-0">' + marks + '</div></div>';
  }

  function nextLine(p) {
    if (!p.next) return '🎉 全部章節都解鎖了！';
    return '下一章「' + p.next.title.replace(/^.*?　/, '') + '」還差 <b>' + p.need + '</b> 個任務' +
      (p.students ? '（平均每人 ' + p.perHead + ' 個）' : '');
  }

  /** 闖關基地的小卡（點「讀故事」打開全部章節） */
  function card(story, snap, opt) {
    opt = opt || {};
    var p = progress(story, snap), c = p.chapter || {};
    return '<section class="mb-8 rounded-2xl p-4 sm:p-5 text-white shadow-md pop" style="' + sky(p.frac) + '">' +
      '<div class="flex items-center justify-between flex-wrap gap-2">' +
        '<div class="text-sm font-black">🌟 ' + (story.team || '勇者隊') + ' · ' + (opt.cls || '') + ' 班 <span class="ml-1 text-[11px] font-bold bg-white/20 rounded-full px-2 py-0.5">全班冒險</span></div>' +
        (opt.isNew ? '<span class="text-xs font-black bg-amber-300 text-amber-900 rounded-full px-2.5 py-1 animate-pulse">🎉 新章節解鎖！</span>' : '') +
      '</div>' +
      '<div class="flex items-center gap-3 mt-3">' +
        '<div class="text-5xl flex-shrink-0">' + (c.icon || '🌟') + '</div>' +
        '<div class="min-w-0"><div class="text-[11px] font-bold opacity-80">' + (story.title || '') + ' · ' + (c.place || '') + '</div>' +
        '<div class="text-xl font-black leading-tight">' + (c.title || '') + '</div></div>' +
        '<button data-classmap-open class="ml-auto flex-shrink-0 bg-white/20 hover:bg-white/30 border border-white/40 rounded-xl px-3 py-2 text-sm font-black transition">📖 讀故事</button>' +
      '</div>' +
      bar(story, p, false) +
      '<div class="text-sm font-bold">全班完成 ' + p.done + ' / ' + p.total + ' 個任務　·　' + nextLine(p) + '</div>' +
      '<div class="text-[11px] opacity-75 mt-1">你完成的每一關、每一題、每一節閱讀都算一份。' +
        (snap && snap.updated_at ? '　更新：' + fmtTime(snap.updated_at) + '（老師開教師端時更新）' : '') + '</div>' +
    '</section>';
  }

  /** 全部章節（解鎖的看得到內容，還沒解鎖的只看得到還差多少） */
  function storyList(story, snap) {
    var p = progress(story, snap);
    return (story.chapters || []).map(function (c, i) {
      if (i <= p.cur) {
        return '<div class="rounded-xl border-2 ' + (i === p.cur ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white') + ' p-4">' +
          '<div class="flex items-center gap-2"><span class="text-3xl">' + c.icon + '</span><div>' +
          '<div class="text-[11px] font-bold text-slate-500">' + c.place + (i === p.cur ? '　· 目前在這裡' : '') + '</div>' +
          '<div class="font-black text-slate-800">' + c.title + '</div></div></div>' +
          '<p class="mt-2 text-sm leading-relaxed text-slate-700">' + c.text + '</p></div>';
      }
      return '<div class="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-4 flex items-center gap-2 text-slate-400">' +
        '<span class="text-3xl grayscale opacity-50">🔒</span><div><div class="font-black">？？？</div>' +
        '<div class="text-xs font-bold">全班再完成 ' + needFor(story, snap, i) + ' 個任務就會解鎖</div></div></div>';
    }).join('');
  }

  /** 教師端投影的大畫面；view ＝ 要看第幾章（只能看已解鎖的，預設目前這一章） */
  function stage(story, snap, opt) {
    opt = opt || {};
    var p = progress(story, snap), ch = story.chapters || [];
    var v = (opt.view == null) ? p.cur : Math.max(0, Math.min(p.cur, opt.view));
    var c = ch[v] || {};
    var navBtn = function (dir, ok, label) {
      return '<button data-classmap-nav="' + dir + '" ' + (ok ? '' : 'disabled') +
        ' class="px-5 py-3 rounded-2xl text-lg font-black border-2 transition ' +
        (ok ? 'bg-white/15 border-white/40 hover:bg-white/25' : 'bg-white/5 border-white/10 opacity-40 cursor-not-allowed') + '">' + label + '</button>';
    };
    var nextLabel = v < p.cur ? '下一章 ▶' : (p.next ? '🔒 還差 ' + p.need + ' 個任務' : '已經是最後一章');
    return '<div class="w-full h-full overflow-y-auto text-white flex flex-col" style="' + sky(p.frac) + '">' +
      '<div class="flex items-center justify-between px-6 sm:px-10 pt-6 gap-3 flex-wrap">' +
        '<div class="text-2xl font-black">🌟 ' + (story.team || '') + ' · ' + (opt.cls || '') + ' 班</div>' +
        '<div class="flex items-center gap-2">' +
          '<span class="text-sm font-bold opacity-80">' + (story.title || '') + '</span>' +
          '<button data-classmap-close class="ml-3 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/40 font-black">✕ 關閉</button>' +
        '</div></div>' +
      '<div class="flex-1 flex flex-col items-center justify-center px-6 sm:px-10 py-6 text-center">' +
        '<div class="text-8xl drop-shadow-lg">' + (c.icon || '') + '</div>' +
        '<div class="mt-3 text-lg font-bold opacity-85">' + (c.place || '') + (v === p.cur ? '　· 全班目前在這裡' : '') + '</div>' +
        '<h2 class="mt-1 text-4xl sm:text-5xl font-black tracking-wide">' + (c.title || '') + '</h2>' +
        '<p class="mt-6 max-w-4xl text-xl sm:text-2xl leading-relaxed bg-black/30 rounded-3xl px-8 py-6 text-left">' + (c.text || '') + '</p>' +
        '<div class="mt-6 flex items-center gap-4 flex-wrap justify-center">' +
          navBtn(-1, v > 0, '◀ 上一章') +
          '<span class="text-lg font-black opacity-85">第 ' + (v + 1) + ' / ' + ch.length + ' 章</span>' +
          navBtn(1, v < p.cur, nextLabel) +
        '</div>' +
      '</div>' +
      '<div class="px-6 sm:px-14 pb-8">' +
        bar(story, p, true) +
        '<div class="text-xl font-black text-center">全班完成 ' + p.done + ' / ' + p.total + ' 個任務（' + p.students + ' 人）　·　' + nextLine(p) + '</div>' +
      '</div>' +
    '</div>';
  }

  global.CLASSMAP = { studentTasks: studentTasks, summarize: summarize, progress: progress, needFor: needFor,
                      card: card, storyList: storyList, stage: stage, sky: sky, fmtTime: fmtTime };
})(typeof window !== 'undefined' ? window : globalThis);
