/* =====================================================================
   5016B「硬體行為模擬」的三個任務（老師 2026-11-25）
   ---------------------------------------------------------------------
   ★ 老師：「模擬互動目前沒有強制，加入讓學生互動到特定數值的操作流程，
          設計三個（數字可在範圍內隨機）」
     ⇒ 第 1～4 節的模擬器上方各掛三個任務，**依序**完成；三個都完成才打開動手檢核。
        流程：暖身 → 模擬任務 → 動手檢核 → 程式碼＋實作。
   ★ 任務的數字每個人不同（?seed= 時全班同題），「再玩一次」會換一組。
   ★ 判定一律要**停住**一下（hold）—— 滑桿一路刷過去碰到目標不算，
     要真的停在那裡、看到結果才算。

   怎麼接：
     · 模擬器每次變化呼叫 SIMTASK.report('u1', 狀態) —— 只回報，不管任務。
     · 頁面呼叫 SIMTASK.mount(box, { unit, seed, onDone }) 掛任務面板。
       沒掛（第 5 節、或已經完成）的時候 report 什麼都不做。
   各節回報的狀態：
     u1 { dist, open, moving }          距離（公分）、門開著沒、馬達正在轉沒
     u2 { mode, dist, bright, led, keep, lit }  模式 1／2、距離、亮度、燈號、拿掉最後一行沒、亮著的燈
     u3 { pot, speed, motor }           A7 讀到 0～1023、轉速 −250～250、設定馬達的值（中間停止區裡是 0）
     u4 { mode, pot, led | hue, rgb }   模式 1／2、A7、燈號 1～8｜顏色 0～359 與紅綠藍
   ⚠️ 不計分、不給星：完成只寫 modules.arduino.uN.sim（頁面的 LABSAVE 寫）。
   ===================================================================== */
(function (global) {
  'use strict';

  function ri(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var B = function (t) { return '<b class="text-indigo-700">' + t + '</b>'; };
  /* Arduino map()：整數運算、小數捨去 —— 和 5016b.html 第二節模擬器同一條（測試會比對） */
  function amap(x, a, b, c, d) { return Math.trunc((x - a) * (d - c) / (b - a)) + c; }
  function brightAt(d) { return amap(d, 60, 1, 1, 150); }

  /* 第四節用的顏色：照程式的 sin 公式，這幾個角度剛好是純色（2026-11-25 改；原本是一般色相 60／120／…） */
  var COLORS = [
    { name: '黃色', hue: 30, css: '#ca8a04' }, { name: '紅色', hue: 90, css: '#ef4444' },
    { name: '洋紅色', hue: 150, css: '#c026d3' }, { name: '藍色', hue: 210, css: '#3b82f6' },
    { name: '青色', hue: 270, css: '#0891b2' }, { name: '綠色', hue: 330, css: '#16a34a' }
  ];


  /* ── 各節的三個任務 ─────────────────────────────────────
     make(rng) → 這一次的數字；text(p, mem) → 題目；ok(s, p, mem) → 現在算不算達成。
     ⚠️ 範圍都要在模擬器拉得到的地方，而且要**拉得到剛好**（測試逐一驗證）。 */
  var TASKS = {
    /* 第一節：感應大門（模擬器 距離 5～60 公分；10 公分內開門、30 公分外關門、馬達轉 2 秒）
       ★ 三個任務連起來就是「遲滯」：開門 → 中間地帶不動 → 走遠才關。 */
    u1: [
      { key: 'open', make: function (rng) { return { x: ri(rng, 5, 9) }; },
        text: function (p) { return '人走過來：把距離調到 ' + B(p.x + ' 公分') + '，讓門打開（等馬達轉完）。'; },
        ok: function (s, p) { return s.dist === p.x && s.open && !s.moving; } },
      { key: 'middle', hold: 1500, make: function (rng) { return { x: ri(rng, 12, 28) }; },
        text: function (p) { return '門開著的時候，退到 ' + B(p.x + ' 公分') + ' 停住 —— 看看門會不會關？'; },
        ok: function (s, p) { return s.dist === p.x && s.open && !s.moving; } },
      { key: 'close', make: function (rng) { return { x: ri(rng, 32, 55) }; },
        text: function (p) { return '人走遠了：退到 ' + B(p.x + ' 公分') + '，讓門關上（等馬達轉完）。'; },
        ok: function (s, p) { return s.dist === p.x && !s.open && !s.moving; } }
    ],
    /* 第二節：迎賓走廊（模擬器照程式跑：距離 1～60 公分；按 1 亮度＝對應(距離,60→1,1→150)、
       按 2 位置＝對應(距離,60→1,1→8)；★ 老師 2026-12-05：亮度最大 200 → 150、距離最大 55 → 60；模式二可以拿掉最後一行，走過的燈會留著）
       ★ 老師 2026-11-25「讓兩邊一致」：舊版是「10～100 公分 → 亮幾顆」，和程式對不起來。 */
    u2: [
      { key: 'bright', make: function (rng) { return { n: brightAt(ri(rng, 5, 50)) }; },
        text: function (p) { return '<b>按 1</b> 切到亮度模式，讓亮度剛好是 ' + B(p.n) + '。'; },
        ok: function (s, p) { return s.mode === 1 && s.bright === p.n; } },
      { key: 'led', make: function (rng) { return { n: ri(rng, 2, 7) }; },
        text: function (p) { return '<b>按 2</b> 切到位置模式，讓' + B('第 ' + p.n + ' 顆') + '燈亮。'; },
        ok: function (s, p) { return s.mode === 2 && s.led === p.n; } },
      { key: 'trail', make: function (rng) { return { n: ri(rng, 4, 8) }; },
        text: function (p) {
          return '勾選「<b>拿掉程式最後一行</b>」，從遠處慢慢走近，讓' + B('第 1～' + p.n + ' 顆') + '都亮著、停在第 ' + p.n + ' 顆。' +
                 '<span class="text-xs text-slate-500">（一開始站太近、或走過頭的話：先退到最遠，按「🔄 清掉燈條」再走一次）</span>';
        },
        ok: function (s, p) {
          if (!(s.mode === 2 && s.keep && s.led === p.n && s.lit && s.lit.length === p.n)) return false;
          for (var i = 1; i <= p.n; i++) if (s.lit.indexOf(i) < 0) return false;
          return true;
        } }
    ],
    /* 第三節：無段風扇（模擬器照程式跑：A7 0～1023；轉速＝類比對應(A7,−250,250)，中間停、兩邊正反轉；
       ）。★ 老師 2026-11-25「讓兩邊一致」：舊版是 PWM 0～255、只會正轉。
       ★★ 老師 2026-12-08：程式只控制轉速（拿掉指針）⇒ 任務 2 從「指針面向幾度」改成「轉起來再停下來」。
       ★★ 同一天加「中間停止區」（轉速 −30～30 ⇒ 馬達 0）⇒ 任務 2 看的是**馬達**停了沒，不必轉到剛好 0。 */
    u3: [
      { key: 'speed', make: function (rng) { var n = ri(rng, 40, 200); return { n: rng() < 0.5 ? -n : n }; },
        text: function (p) {
          return '轉旋鈕，讓轉速剛好是 ' + B(p.n) + '（' + (p.n < 0 ? '◀ 反轉' : '正轉 ▶') + '）。' +
                 '<span class="text-xs text-slate-500">（拉不準的話，點一下滑桿再按鍵盤的 ← →）</span>';
        },
        ok: function (s, p) { return s.speed === p.n; } },
      /* ★ 一開始旋鈕就在正中間（轉速 0）⇒ 要先轉起來，才算「轉回中間停住」 */
      { key: 'stop', make: function () { return {}; },
        text: function (p, mem) {
          return '先讓風扇<b>轉起來</b>（正轉、反轉都可以）' + (mem.min ? ' <span class="text-emerald-600">✓</span>' : '') +
                 '，再把旋鈕轉回<b>正中間附近</b>，讓馬達' + B('停下來') + '。' +
                 '<span class="text-xs text-slate-500">（不必剛好 0：轉速在 −30～30 之間，程式就會讓馬達停 —— 這就是「中間停止區」）</span>';
        },
        ok: function (s, p, mem) { if (s.motor !== 0) mem.min = true; return !!mem.min && s.motor === 0; } },
      { key: 'flip', make: function (rng) { return { n: ri(rng, 60, 200) }; },
        text: function (p, mem) {
          return '先讓風扇<b>反轉到最快</b>（轉速 −250）' + (mem.min ? ' <span class="text-emerald-600">✓</span>' : '') +
                 '，再轉到<b>正轉</b>、轉速剛好 ' + B(p.n) + '。';
        },
        ok: function (s, p, mem) { if (s.speed === -250) mem.min = true; return !!mem.min && s.speed === p.n; } }
    ],
    /* 第四節：情境照明（模擬器照程式跑：按 1 燈號＝類比對應(A7,1,8)；按 2 顏色＝類比對應(A7,0,359)，
       紅綠藍用程式那三行 sin 算 —— 30 黃、90 紅、150 洋紅、210 藍、270 青、330 綠）。
       ★ 老師 2026-11-25「讓兩邊一致」：舊版用一般色相（0 紅、120 綠），和實機顏色不一樣。 */
    u4: [
      { key: 'led', make: function (rng) { return { n: ri(rng, 2, 7) }; },
        text: function (p) { return '<b>按 1</b>（燈號移動），讓' + B('第 ' + p.n + ' 顆') + '亮。'; },
        ok: function (s, p) { return s.mode === 1 && s.led === p.n; } },
      { key: 'color', make: function (rng) { var c = COLORS[ri(rng, 0, COLORS.length - 1)]; return { name: c.name, hue: c.hue, css: c.css }; },
        text: function (p) { return '<b>按 2</b>（混色），把燈條調成「<b style="color:' + p.css + '">' + p.name + '</b>」—— 顏色是多少要自己找（差 6 以內都算）。'; },
        ok: function (s, p) { return s.mode === 2 && Math.abs(s.hue - p.hue) <= 6; } },
      { key: 'full', make: function (rng) { var k = ri(rng, 0, 2); return { k: k, name: ['紅', '綠', '藍'][k] }; },
        text: function (p) {
          return '<b>按 2</b>，讓三盞小燈裡的「<b>' + p.name + '</b>」開到<b>最亮（255）</b> —— 看下面的紅綠藍數字找。';
        },
        ok: function (s, p) { return s.mode === 2 && s.rgb && s.rgb[p.k] === 255; } }
    ],

    /* ═══ 下學期（11502）5016B（老師 2026-12-17：光照度、搖桿 × 伺服馬達、LED 矩陣）═══
       ⚠️ 鍵名用 b1～b4（不是 u1～u4）：存檔照樣寫 modules.arduino.u1…（頁面的 labCfg.unit），
          這裡只是「哪一組任務」—— 兩學期的任務放在同一支，不可以撞名。
       各節回報的狀態：
         b1 { lux, angle, moving }        光照 0～1023、伺服馬達現在要去的角度、葉片還在轉沒
         b2 { lux, bars, icon }           光照、亮幾條直線（格數）、有沒有在顯示「燈泡」
         b3 { x, sw, cam }                搖桿 X、按鍵按著沒、鏡頭角度（變數「鏡頭」）
         b4 { x, y, cx, cy }              搖桿 X／Y、游標 (x, y)
       ⚠️ 光照拉桿 0～1023 很難剛好停在某一個數字 ⇒ 光照的任務「差 5 以內都算」（模擬器另有 ±1 微調鈕）。 */
    /* 第一節：自動百葉窗（超過 700 轉到 90 度、低於 400 轉回 0 度、中間不動）
       ★ 三個任務連起來就是「兩條線中間不動作」—— 和上學期第一節的三個任務同一個形狀。 */
    b1: [
      { key: 'shut', make: function (rng) { return { x: ri(rng, 720, 1000) }; },
        text: function (p) { return '太陽出來了：把光照調到 ' + B(p.x) + '（差 5 以內都算），讓百葉窗遮起來（等葉片轉完）。'; },
        ok: function (s, p) { return Math.abs(s.lux - p.x) <= 5 && s.angle === 90 && !s.moving; } },
      { key: 'middle', hold: 1500, make: function (rng) { return { x: ri(rng, 430, 670) }; },
        text: function (p) { return '遮著的時候，把光照降到 ' + B(p.x) + ' 停住 —— 看看葉片會不會打開？'; },
        ok: function (s, p) { return Math.abs(s.lux - p.x) <= 5 && s.angle === 90 && !s.moving; } },
      { key: 'open', make: function (rng) { return { x: ri(rng, 60, 380) }; },
        text: function (p) { return '天色暗了：把光照降到 ' + B(p.x) + '，讓葉片打開（等它轉完）。'; },
        ok: function (s, p) { return Math.abs(s.lux - p.x) <= 5 && s.angle === 0 && !s.moving; } }
    ],
    /* 第二節：光照儀表板（格數＝對應(光照, 0→1023, 0→8)；光照 < 150 改顯示「燈泡」） */
    b2: [
      { key: 'bars', make: function (rng) { return { n: ri(rng, 2, 7) }; },
        text: function (p) { return '讓儀表板剛好亮 ' + B(p.n + ' 條') + '直線。'; },
        ok: function (s, p) { return !s.icon && s.bars === p.n; } },
      { key: 'full', make: function () { return {}; },
        text: function () { return '讓 ' + B('8 條直線全部亮起來') + '。<span class="text-xs text-slate-500">（調到 1022 試試看 —— 亮幾條？）</span>'; },
        ok: function (s) { return !s.icon && s.bars === 8; } },
      { key: 'icon', make: function (rng) { return { x: ri(rng, 20, 140) }; },
        text: function (p) { return '天快黑了：把光照調到 ' + B(p.x) + '（差 5 以內都算），讓矩陣改成顯示「燈泡」提醒開燈。'; },
        ok: function (s, p) { return Math.abs(s.lux - p.x) <= 5 && s.icon; } }
    ],
    /* 第三節：門口監視器（推左 −5、推右 ＋5，0～180 度為止；按搖桿按鍵回到 90 度） */
    b3: [
      { key: 'angle', make: function (rng) { var a = 90; while (a === 90) a = ri(rng, 3, 33) * 5; return { a: a }; },
        text: function (p) { return '用搖桿把鏡頭轉到剛好 ' + B(p.a + ' 度') + '，然後放開搖桿。'; },
        ok: function (s, p) { return s.cam === p.a; } },
      { key: 'edge', hold: 1500, make: function (rng) { return rng() < 0.5 ? { side: '右', a: 180 } : { side: '左', a: 0 }; },
        text: function (p) { return '把搖桿往' + p.side + '推到底，讓鏡頭轉到 ' + B(p.a + ' 度') + '，然後<b>繼續推住不放</b> —— 看看它會不會再轉過頭？'; },
        ok: function (s, p) { return s.cam === p.a && (p.a === 180 ? s.x > 700 : s.x < 300); } },
      { key: 'home', make: function () { return {}; },
        text: function (p, mem) {
          return '先讓鏡頭<b>離開 90 度</b>' + (mem.min ? ' <span class="text-emerald-600">✓</span>' : '') +
                 '，再按一下' + B('搖桿按鍵') + '，讓它回到正中間（90 度）。';
        },
        ok: function (s, p, mem) { if (s.cam !== 90) mem.min = true; if (mem.min && s.sw) mem.sw = true; return !!mem.sw && s.cam === 90; } }
    ],
    /* 第四節：中控面板（游標 x、y 都是 0～7；推左／上 −1、推右／下 ＋1） */
    b4: [
      { key: 'goto', make: function (rng) { var a = 3, b = 3; while (a === 3 && b === 3) { a = ri(rng, 0, 7); b = ri(rng, 0, 7); } return { a: a, b: b }; },
        text: function (p) { return '把游標移到 ' + B('(' + p.a + ', ' + p.b + ')') + '。<span class="text-xs text-slate-500">（x 往右數、y 往下數，都從 0 開始）</span>'; },
        ok: function (s, p) { return s.cx === p.a && s.cy === p.b; } },
      { key: 'corner', hold: 1500, make: function (rng) {
          var c = [{ n: '右下角', a: 7, b: 7 }, { n: '左上角', a: 0, b: 0 }, { n: '右上角', a: 7, b: 0 }, { n: '左下角', a: 0, b: 7 }][ri(rng, 0, 3)];
          return c; },
        text: function (p) { return '把游標移到' + p.n + ' ' + B('(' + p.a + ', ' + p.b + ')') + '，然後<b>繼續往' + p.n.slice(0, 2) + '推住不放</b> —— 看它會不會跑出矩陣？'; },
        ok: function (s, p) {
          return s.cx === p.a && s.cy === p.b && (p.a === 7 ? s.x > 700 : s.x < 300) && (p.b === 7 ? s.y > 700 : s.y < 300);
        } },
      { key: 'diag', make: function (rng) { return { n: ri(rng, 3, 6) }; },
        text: function (p, mem) {
          return '先回到左上角 (0, 0)' + (mem.start ? ' <span class="text-emerald-600">✓</span>' : '') +
                 '，再<b>斜著推</b>（往右下），一路走到 ' + B('(' + p.n + ', ' + p.n + ')') +
                 '<span class="text-xs text-slate-500">（途中 x 和 y 要一直一樣；歪掉了就回 (0, 0) 重來）</span>';
        },
        ok: function (s, p, mem) {
          if (s.cx === 0 && s.cy === 0) mem.start = true;
          else if (s.cx !== s.cy) mem.start = false;
          return !!mem.start && s.cx === p.n && s.cy === p.n;
        } }
    ]
  };
  var HOLD = 800;      // 停住多久才算（毫秒）

  var cur = null;      // 現在掛著的那一組（一次只有一個單元）

  function rngFor(seed, unit) {
    var U = global.ULTRALAB;
    return U && U.rngFrom ? U.rngFrom(seed == null || seed === '' ? null : (seed + '-sim-' + unit)) : Math.random;
  }

  /** 出一組題目（三個任務的數字） */
  function makeSet(unit, rng) {
    return (TASKS[unit] || []).map(function (t) { return { t: t, p: t.make(rng), mem: {} }; });
  }

  /** 掛任務面板。opts: { unit, seed, onDone() }。回傳 { report, step, set } */
  function mount(box, opts) {
    opts = opts || {};
    var unit = opts.unit, list = TASKS[unit];
    if (!box || !list) return null;
    var me = { unit: unit, set: makeSet(unit, rngFor(opts.seed, unit)), i: 0, since: 0, timer: null, last: null, done: false };
    cur = me;

    function paint(holding) {
      var rows = me.set.map(function (x, k) {
        var st = k < me.i ? 'done' : (k === me.i && !me.done ? 'now' : (me.done ? 'done' : 'todo'));
        var cls = st === 'done' ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : st === 'now' ? 'bg-amber-50 border-amber-400 text-slate-800 shadow'
                : 'bg-slate-50 border-slate-200 text-slate-400';
        var icon = st === 'done' ? '✅' : (st === 'now' ? '👉' : '🔒');
        var body = st === 'todo' ? '完成上一個任務才會出現' : x.t.text(x.p, x.mem);
        /* ⚠️ 這一行一直佔著位置（只是看不見）：出現時才加的話，下面的模擬器會往下跳，學生按著的按鈕就跑掉了 */
        var tip = st === 'now' ? '<div class="text-xs font-black text-amber-700 mt-1' + (holding ? ' animate-pulse' : '') + '" style="visibility:' + (holding ? 'visible' : 'hidden') + '">✋ 對了！停住別動…</div>' : '';
        return '<li class="flex gap-2 items-start border-2 rounded-xl ' + (st === 'now' ? 'p-3 ' : 'px-3 py-1 ') + cls + '" data-task="' + k + '" data-st="' + st + '">' +
               '<span class="text-lg leading-none">' + icon + '</span>' +
               '<div class="flex-1 text-sm leading-relaxed"><b>任務 ' + (k + 1) + '</b>　' + body + tip + '</div></li>';
      }).join('');
      box.innerHTML =
        '<div class="flex items-center justify-between flex-wrap gap-2 mb-2">' +
          '<div class="font-black text-slate-800">🎮 模擬任務 <span class="text-sm text-slate-500 font-bold">' + Math.min(me.i, 3) + '／3</span></div>' +
          '<div class="text-xs text-slate-500">三個任務都完成，下面的<b>動手檢核</b>才會打開</div>' +
        '</div><ol class="space-y-2">' + rows + '</ol>';
    }

    function finishStep() {
      me.since = 0; me.timer = null;
      me.i++;
      if (me.i >= me.set.length) {
        me.done = true; paint(false);
        if (cur === me) cur = null;
        if (opts.onDone) opts.onDone({ unit: unit });
        return;
      }
      paint(false);
      if (me.last) judge(me.last);     // 下一個任務：用現在的狀態再判一次（不必再動一下才算）
    }

    function judge(s) {
      if (me.done) return;
      me.last = s;
      var x = me.set[me.i], hit = !!x.t.ok(s, x.p, x.mem);
      if (!hit) {
        if (me.timer) { clearTimeout(me.timer); me.timer = null; }
        if (me.since) { me.since = 0; paint(false); }
        else if (x.mem.min) paint(false);   // 前半段完成的 ✓ 要畫出來
        return;
      }
      if (me.since) return;            // 已經在等了
      me.since = Date.now();
      paint(true);
      var hold = x.t.hold || HOLD, token = me;
      me.timer = setTimeout(function () {
        if (cur !== token || token.done) return;          // 換單元、重來了 ⇒ 這個計時作廢
        var y = token.set[token.i];
        if (y === x && token.last && x.t.ok(token.last, x.p, x.mem)) finishStep();
        else { token.since = 0; paint(false); }
      }, hold);
    }

    me.report = judge;
    paint(false);
    return { report: judge, step: function () { return me.i; }, set: me.set };
  }

  /** 模擬器呼叫：回報現在的狀態。沒有掛任務、或不是這一節的 ⇒ 不做事。 */
  function report(unit, s) {
    if (cur && cur.unit === unit && cur.report) cur.report(s);
  }
  /** 離開單元時呼叫：計時器作廢 */
  function stop() { if (cur && cur.timer) clearTimeout(cur.timer); cur = null; }

  var api = { TASKS: TASKS, amap: amap, HOLD: HOLD, COLORS: COLORS, makeSet: makeSet, mount: mount, report: report, stop: stop, esc: esc };
  try { Object.freeze(api); } catch (e) {}
  global.SIMTASK = api;
})(typeof window !== 'undefined' ? window : globalThis);
