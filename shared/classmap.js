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
   ★ 全班合力打怪（老師 2026-12-10）：每一章前面有一隻守門怪（故事內容的 monster），終章前面是魔王。
       血量 ＝ 從目前這一章到下一章要完成的任務數；全班每完成一個任務 ＝ 打掉 1 點。
       教師端打開投影時先播「上次投影之後全班打出多少傷害」（battle／play），
       上次的數字記在同一份加總的 seen_done／seen_at（教師端寫）。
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
    // 守門怪：擋在下一章前面的那一隻；血量上限 ＝ 這一段要完成的任務數，剩下的血 ＝ 還差幾個
    var base = Math.ceil(((ch[cur] || {}).at || 0) * total);
    var hpMax = next ? Math.max(1, Math.ceil(next.at * total) - base) : 0;
    return { done: done, total: total, students: n, frac: frac, cur: cur, chapter: ch[cur] || null,
             next: next, need: need, perHead: next && n ? Math.ceil(need / n * 10) / 10 : 0,
             monster: next ? (next.monster || null) : null, hp: need, hpMax: hpMax,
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
    return '<div class="relative ' + (big ? 'mt-3 mb-12' : 'mt-3 mb-7') + '">' +
      '<div class="w-full ' + (big ? 'h-6' : 'h-4') + ' rounded-full bg-white/20 overflow-hidden border border-white/30">' +
      '<div class="h-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-200" style="width:' + (Math.round(p.frac * 1000) / 10) + '%"></div></div>' +
      '<div class="absolute inset-x-0 top-0">' + marks + '</div></div>';
  }

  function nextLine(p) {
    if (!p.next) return '🎉 全部章節都解鎖了！';
    if (p.monster) return '打倒「' + p.monster.name + '」還差 <b>' + p.need + '</b> 點' +
      (p.students ? '（平均每人再完成 ' + p.perHead + ' 個任務）' : '') + '，就能進入下一章';
    return '下一章「' + p.next.title.replace(/^.*?　/, '') + '」還差 <b>' + p.need + '</b> 個任務' +
      (p.students ? '（平均每人 ' + p.perHead + ' 個）' : '');
  }
  function hpPct(hp, max) { return max > 0 ? Math.round(Math.max(0, Math.min(1, hp / max)) * 1000) / 10 : 0; }
  /** 守門怪的血條（big ＝ 投影用） */
  function monsterBox(p, big) {
    var m = p.monster;
    if (!m) return '';
    var tag = m.boss ? '👑 魔王' : '⚔️ 守門怪';
    return '<div class="' + (big ? 'mb-2 max-w-4xl mx-auto bg-black/25 rounded-3xl px-6 py-3' : 'mt-3 bg-black/20 rounded-xl px-3 py-2') + ' flex items-center gap-3">' +
      '<span class="' + (big ? 'text-5xl' : 'text-3xl') + ' flex-shrink-0">' + m.icon + '</span>' +
      '<div class="flex-1 min-w-0 text-left">' +
        '<div class="' + (big ? 'text-2xl' : 'text-sm') + ' font-black">' + tag + '　' + m.name +
          '<span class="ml-2 font-bold opacity-85">HP ' + p.hp + ' / ' + p.hpMax + '</span></div>' +
        '<div class="' + (big ? 'h-5 mt-2' : 'h-2.5 mt-1') + ' bg-white/20 rounded-full overflow-hidden border border-white/30">' +
          '<div class="h-full rounded-full bg-gradient-to-r from-rose-600 to-red-400" style="width:' + hpPct(p.hp, p.hpMax) + '%"></div></div>' +
        (big ? '<div class="mt-2 text-lg font-bold opacity-90">「' + m.line + '」</div>'
             : '<div class="mt-1 text-[11px] font-bold opacity-80">全班每完成一個任務，就打掉牠 1 點血</div>') +
      '</div></div>';
  }

  /** 傷害統計（闖關基地）：全班總傷害＋自己的傷害（老師 2026-12-10）
      ★ 自己的只給自己看（學生端本來就讀得到自己的進度）；不顯示別人的、不排名、不算佔全班幾 %。
      mine ＝ 自己完成的任務數；mineNew ＝ 上次登入之後新增的。 */
  function damageRow(p, opt) {
    if (opt.mine == null) return '';
    var nw = Number(opt.mineNew) || 0;
    var tile = function (label, val, sub) {
      return '<div class="flex-1 min-w-[140px] bg-black/20 rounded-xl px-3 py-2">' +
        '<div class="text-[11px] font-bold opacity-80">' + label + '</div>' +
        '<div class="text-2xl font-black leading-tight">' + val + '<span class="text-sm font-bold ml-1">點</span></div>' +
        (sub ? '<div class="text-[11px] font-bold opacity-85">' + sub + '</div>' : '') + '</div>';
    };
    return '<div class="mt-2 flex gap-2 flex-wrap">' +
      tile('⚔️ 全班總傷害', p.done, p.students ? '全班 ' + p.students + ' 位勇者一起打的' : '') +
      tile('🗡️ 你打出的傷害', Number(opt.mine) || 0,
           nw > 0 ? '<span class="text-amber-200">上次登入之後 +' + nw + ' 🔥</span>' : '每完成一個任務 ＝ 1 點') +
    '</div>';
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
      monsterBox(p, false) +
      damageRow(p, opt) +
      '<div class="text-sm font-bold mt-2">全班完成 ' + p.done + ' / ' + p.total + ' 個任務　·　' + nextLine(p) + '</div>' +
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
      var gate = (i === p.cur + 1 && c.monster)
        ? '<div class="text-xs font-bold text-rose-600 mt-0.5">' + (c.monster.boss ? '👑 魔王' : '⚔️ 守門怪') + '：' + c.monster.icon + ' ' + c.monster.name + '（HP ' + p.hp + ' / ' + p.hpMax + '）</div>' : '';
      return '<div class="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-4 flex items-center gap-2 text-slate-400">' +
        '<span class="text-3xl grayscale opacity-50">🔒</span><div><div class="font-black">？？？</div>' +
        '<div class="text-xs font-bold">全班再完成 ' + needFor(story, snap, i) + ' 個任務就會解鎖</div>' + gate + '</div></div>';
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
    var nextLabel = v < p.cur ? '下一章 ▶' : (p.monster ? '⚔️ 先打倒' + p.monster.name : (p.next ? '🔒 還差 ' + p.need + ' 個任務' : '已經是最後一章'));
    return '<div class="w-full h-full overflow-y-auto text-white flex flex-col" style="' + sky(p.frac) + '">' +
      '<div class="flex items-center justify-between px-6 sm:px-10 pt-6 gap-3 flex-wrap">' +
        '<div class="text-2xl font-black">🌟 ' + (story.team || '') + ' · ' + (opt.cls || '') + ' 班</div>' +
        '<div class="flex items-center gap-2">' +
          '<span class="text-sm font-bold opacity-80">' + (story.title || '') + '</span>' +
          (opt.replay ? '<button data-classmap-replay class="ml-3 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/40 font-black">⚔️ 重播傷害</button>' : '') +
          '<button data-classmap-close class="ml-3 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/40 font-black">✕ 關閉</button>' +
        '</div></div>' +
      '<div class="flex-1 flex flex-col items-center justify-center px-6 sm:px-10 py-3 text-center">' +
        '<div class="text-7xl drop-shadow-lg">' + (c.icon || '') + '</div>' +
        '<div class="mt-3 text-lg font-bold opacity-85">' + (c.place || '') + (v === p.cur ? '　· 全班目前在這裡' : '') + '</div>' +
        '<h2 class="mt-1 text-4xl sm:text-5xl font-black tracking-wide">' + (c.title || '') + '</h2>' +
        '<p class="mt-4 max-w-4xl text-xl sm:text-2xl leading-relaxed bg-black/30 rounded-3xl px-8 py-5 text-left">' + (c.text || '') + '</p>' +
        '<div class="mt-4 flex items-center gap-4 flex-wrap justify-center">' +
          navBtn(-1, v > 0, '◀ 上一章') +
          '<span class="text-lg font-black opacity-85">第 ' + (v + 1) + ' / ' + ch.length + ' 章</span>' +
          navBtn(1, v < p.cur, nextLabel) +
        '</div>' +
      '</div>' +
      '<div class="px-6 sm:px-14 pb-5">' +
        (v === p.cur ? monsterBox(p, true) : '') +
        bar(story, p, true) +
        '<div class="text-xl font-black text-center">全班完成 ' + p.done + ' / ' + p.total + ' 個任務（' + p.students + ' 人）　·　' + nextLine(p) + '</div>' +
      '</div>' +
    '</div>';
  }

  /** 傷害動畫（教師端打開投影時先播）：prev ＝ 上次投影時的全班加總（seen_done），now ＝ 現在
      ⇒ 沒有新傷害回 ''（直接看故事）。打倒的怪物依序列出；最後一隻倒下就顯示新出現的敵人。 */
  function battle(story, prev, now, opt) {
    opt = opt || {};
    var ch = (story && story.chapters) || [];
    var a = progress(story, prev), b = progress(story, now);
    var dmg = Math.max(0, b.done - a.done);
    if (!dmg || !a.monster) return '';
    var killed = [];
    for (var i = a.cur + 1; i <= b.cur; i++) if (ch[i] && ch[i].monster) killed.push(ch[i].monster);
    var m = a.monster, after = killed.length ? 0 : b.hp;
    var tag = m.boss ? '👑 魔王' : '⚔️ 守門怪';
    var afterHtml = killed.length
      ? '<div class="text-4xl font-black text-amber-300">💥 ' + m.name + ' 被打倒了！</div>' +
        '<div class="mt-2 text-xl font-bold opacity-90">「' + m.down + '」</div>' +
        (killed.length > 1 ? '<div class="mt-3 text-lg font-bold">這段時間全班一共打倒 ' + killed.length + ' 隻：' +
           killed.map(function (k) { return k.icon + ' ' + k.name; }).join('、') + '</div>' : '') +
        (b.monster ? '<div class="mt-4 text-xl font-black">下一個敵人出現了：' + b.monster.icon + ' ' + b.monster.name + '（HP ' + b.hp + '）</div>'
                   : (killed[killed.length - 1].boss ? '<div class="mt-4 text-2xl font-black">🌟 魔王倒下了！晨星燈塔的門打開了……</div>' : ''))
      : '<div class="text-2xl font-black">' + m.name + '還剩 ' + after + ' 點血！再加把勁！</div>' +
        (b.students ? '<div class="mt-1 text-lg font-bold opacity-85">平均每人再完成 ' + b.perHead + ' 個任務就能打倒牠</div>' : '');
    var since = prev && prev.seen_at ? '（上次投影：' + fmtTime(prev.seen_at) + '）' : '';
    return '<style>@keyframes cmShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-14px) rotate(-6deg)}40%{transform:translateX(12px) rotate(5deg)}60%{transform:translateX(-8px)}80%{transform:translateX(6px)}}' +
      '@keyframes cmPop{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.25);opacity:1}100%{transform:scale(1)}}' +
      '.cm-shake{animation:cmShake .5s ease-in-out 3}.cm-pop{animation:cmPop .7s ease-out both}' +
      '.cm-down{transition:all .8s ease-in;filter:grayscale(1);transform:rotate(90deg) scale(.7);opacity:.35}</style>' +
      '<div class="w-full h-full overflow-y-auto text-white flex flex-col items-center justify-center text-center px-6 py-8" style="' + sky(b.frac) + '">' +
        '<div class="text-3xl font-black">⚔️ ' + (opt.cls || '') + ' 班　全班出擊！</div>' +
        '<div class="text-lg font-bold opacity-80 mt-1">上次投影之後，全班完成了 ' + dmg + ' 個任務' + since + '</div>' +
        '<div class="mt-4 text-8xl font-black text-amber-300 drop-shadow-lg cm-pop">-' + dmg + '</div>' +
        '<div data-cm-monster class="mt-6 text-9xl cm-shake inline-block">' + m.icon + '</div>' +
        '<div class="text-3xl font-black mt-3">' + tag + '　' + m.name + '</div>' +
        '<div class="w-full max-w-3xl mt-4 h-8 bg-white/20 rounded-full overflow-hidden border-2 border-white/40">' +
          '<div data-cm-hp data-to="' + hpPct(after, a.hpMax) + '" class="h-full bg-gradient-to-r from-rose-600 to-red-400" style="width:' + hpPct(a.hp, a.hpMax) + '%;transition:width 1.8s ease-out"></div></div>' +
        '<div class="mt-2 text-2xl font-black">HP ' + a.hp + ' → ' + after + ' / ' + a.hpMax + '</div>' +
        '<div data-cm-after data-killed="' + (killed.length ? 1 : 0) + '" class="mt-6 opacity-0 transition-opacity duration-700">' + afterHtml + '</div>' +
        '<button data-classmap-continue class="mt-8 px-8 py-4 rounded-2xl bg-white/20 hover:bg-white/30 border-2 border-white/50 text-2xl font-black">繼續看故事 ▶</button>' +
      '</div>';
  }
  /** 讓 battle() 的畫面動起來：血條往下掉 → 結果淡入（打倒的話怪物倒下） */
  function play(root) {
    if (!root || !root.querySelector) return;
    var hp = root.querySelector('[data-cm-hp]'), after = root.querySelector('[data-cm-after]');
    var mon = root.querySelector('[data-cm-monster]');
    setTimeout(function () { if (hp) hp.style.width = hp.getAttribute('data-to') + '%'; }, 900);
    setTimeout(function () {
      if (after) after.classList.remove('opacity-0');
      if (mon && after && after.getAttribute('data-killed') === '1') { mon.classList.remove('cm-shake'); mon.classList.add('cm-down'); }
    }, 2900);
  }

  global.CLASSMAP = { studentTasks: studentTasks, summarize: summarize, progress: progress, needFor: needFor,
                      card: card, storyList: storyList, stage: stage, battle: battle, play: play, sky: sky, fmtTime: fmtTime };
})(typeof window !== 'undefined' ? window : globalThis);
