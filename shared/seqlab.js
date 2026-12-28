/* =====================================================================
   當一次電腦：循序搜尋（第 8 關 6-3-1）
   ---------------------------------------------------------------------
   ★ 老師 2026-12-18：「加強 6-3-1～6-3-3」（參考 5016B：一定要手動才能完成的操作，不要全是選擇題）。
   ⇒ 學生自己**當電腦**跑這一關的程式：
       位置 設為 1
       重複直到 〈位置 > 原始資料的長度〉 或 〈答案 = 第(位置)項〉
           位置 改變 1
     · 🔵 位置 箭頭要親手**拖**：每一步往下 1 格（不能跳、不能回頭）
     · 停下來要自己按「🛑 停下來」—— 兩個停止條件**哪一個成立了**才可以停
     · 兩輪：一輪**找得到**（停在那一格）、一輪**找不到**（走到超過長度那一格才停）
       —— 這一關的任務就是「找得到要停，找不到也要停」。

   ★ 和搜尋實驗室（searchlab.js 的 sequential）的分工：
     那一個是「一格一格點」用眼睛找；這一個是照**程式**跑 —— 箭頭就是變數「位置」，
     而且要看懂程式**為什麼會停**（兩個條件、「或」），連「超過長度」那一格都畫出來。

   ★ 答案不外露：每一輪的資料、要找的數字都是隨機的。

   ⚠️ 體驗不算星、不影響通關；badge（1～3，看做錯幾次）只存給老師看。

   用法：
     SEQLAB.mount(host, { n: 8, big: true, onPass: fn })
   ===================================================================== */
(function (global) {
  'use strict';

  var VERSION = '2026-12-18-seqlab';
  var CODE = [
    '📋 做事的順序',
    '　先問要找哪個數字',
    '　🔵 手指放在第 1 項',
    '　一直往下看，直到「就是它」或者「走出去了」：',
    '　　看看這一項是多少',
    '　　🔵 往下一格',
    '　走出去了 → 說「沒有」',
    '　就是它 → 說它在第幾項'
  ];

  /* ── 規則（純函式）──────────────────────────────── */
  /** 一輪的題目：hit＝找得到（目標在第 3 項以後、不在最後一項），miss＝找不到 */
  function makeRound(n, hit, rnd) {
    rnd = rnd || Math.random;
    var pool = [], a = [];
    for (var v = 1; v <= 99; v++) pool.push(v);
    for (var i = 0; i < n; i++) a.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
    var target;
    if (hit) target = a[3 + Math.floor(rnd() * (n - 4))];
    else target = pool[Math.floor(rnd() * pool.length)];
    return { data: a, target: target };
  }
  /** 在位置 p（1 起算）時：哪一個停止條件成立 */
  function stopOf(a, target, p) {
    if (p > a.length) return 'end';
    if (a[p - 1] === target) return 'hit';
    return '';
  }
  function badgeOf(wrong) { return wrong === 0 ? 3 : (wrong <= 2 ? 2 : 1); }

  /* ── 畫面 ─────────────────────────────────────── */
  var CSS = [
    '.sq{font-size:13.5px;line-height:1.8;color:#1e293b}',
    /* ★ 2026-12-21 配色統一（整體檢查第 7 項）：親手操作的任務框一律橘色（#fff7ed／#fdba74，粗框），
       規則說明框一律靛色（#eef2ff／#c7d2fe，細框）—— 同一關兩個實驗室不會再各是一種顏色。 */
    '.sq-tip{background:#fff7ed;border:2px solid #fdba74;border-radius:12px;padding:11px 14px;margin-bottom:11px;min-height:96px}',
    '.sq-tip .ph{font-size:15px;font-weight:900;color:#9a3412}',
    '.sq-want{display:inline-block;background:#fef3c7;border:2px solid #f59e0b;border-radius:10px;padding:3px 12px;font-weight:900;font-size:16px;margin:4px 0}',
    '.sq-bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px}',
    '.sq-tok{touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;font-weight:900;font-size:14px;',
    '  border-radius:10px;padding:5px 12px;border:3px solid #2563eb;color:#1e3a8a;background:#fff}',
    '.sq-tok.held{outline:4px solid #22c55e;outline-offset:3px}',
    '.sq-stop{background:#dc2626;color:#fff;border:0;border-radius:10px;padding:7px 14px;font-size:14px;font-weight:900;cursor:pointer;font-family:inherit}',
    '.sq-ghost{position:fixed;z-index:9999;pointer-events:none;font-weight:900;font-size:14px;border-radius:10px;padding:5px 12px;border:3px solid #2563eb;background:#fff;opacity:.9}',
    '.sq-row{display:flex;gap:6px;flex-wrap:nowrap;margin:6px 0 4px}',
    '.sq-cell{flex:1 1 0;min-width:0;max-width:64px;text-align:center;cursor:pointer}',
    '.sq-num{display:block;border:3px solid #cbd5e1;border-radius:12px;background:#fff;font-size:22px;font-weight:900;padding:11px 0}',
    '.sq-cell.past .sq-num{color:#94a3b8;background:#f8fafc}',
    '.sq-cell.at .sq-num{border-color:#2563eb;background:#eff6ff}',
    '.sq-cell.hit .sq-num{border-color:#16a34a;background:#dcfce7}',
    '.sq-cell.end .sq-num{border-style:dashed;color:#94a3b8;font-size:13px;padding:16px 0}',
    '.sq-cell.at.end .sq-num{border-color:#2563eb;color:#1e3a8a}',
    '.sq-cell.hot .sq-num{box-shadow:0 0 0 4px #22c55e}',
    '.sq-mk{display:block;font-size:12px;font-weight:900;min-height:18px}',
    '.sq-idx{display:block;font-size:11px;color:#64748b;font-weight:700}',
    '.sq-vars{display:flex;gap:10px;flex-wrap:wrap;margin:8px 0}',
    '.sq-vars span{background:#f8fafc;border:2px solid #e2e8f0;border-radius:10px;padding:4px 11px;font-weight:700}',
    '.sq-vars b{font-size:18px}',
    '.sq-code{background:#0f172a;color:#e2e8f0;border-radius:10px;padding:9px 13px;font-size:13.5px;line-height:1.9;margin-top:10px}',
    '.sq-code div.now{background:#854d0e;border-radius:5px;color:#fff}',
    '.sq-msg{font-size:13.5px;line-height:1.85;padding:9px 12px;border-radius:9px;margin-top:10px}',
    '.sq-msg.good{background:#dcfce7;color:#166534}.sq-msg.bad{background:#fee2e2;color:#991b1b}.sq-msg.info{background:#eff6ff;color:#1e3a8a}',
    '.sq-need span{display:inline-block;margin-right:12px;font-weight:700;color:#64748b}',
    '.sq-need span.ok{color:#15803d}',
    '.sq-sum{margin-top:12px;background:#f5f3ff;border:2px solid #c4b5fd;border-radius:12px;padding:11px 14px}',
    '.sq-next{background:#7c3aed;color:#fff;border:0;border-radius:10px;padding:9px 18px;font-size:14.5px;font-weight:800;cursor:pointer;font-family:inherit;margin-top:8px}',
    '.sq-big .sq-tip{font-size:14.5px;padding:14px 17px}',
    '.sq-big .sq-num{font-size:25px}',
    '.sq-big .sq-code{font-size:15px}',
    '.sq-big .sq-msg{font-size:15px;padding:12px 15px}',
    '@media (max-width:480px){.sq-num,.sq-big .sq-num{font-size:18px;padding:9px 0}.sq-row{gap:4px}}'
  ].join('');
  function ensureStyle() {
    if (document.getElementById('sq-style')) return;
    var s = document.createElement('style');
    s.id = 'sq-style'; s.textContent = CSS;
    document.head.appendChild(s);
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function mount(host, opts) {
    ensureStyle();
    opts = opts || {};
    var n = opts.n || 8;
    /* 兩輪：先找得到、再找不到（測試可以直接給 rounds） */
    var rounds = opts.rounds ? opts.rounds.slice() : [makeRound(n, true), makeRound(n, false)];
    var ri = 0, R = rounds[0], pos = 1, cmps = 0, wrong = 0, held = false, passed = false;
    var finished = false, roundEnd = null, results = [];
    var msg = { t: '🔵 <b>手指</b>先放在第 1 項，從這裡開始看。', c: 'info' };

    host.className = 'sq' + (opts.big ? ' sq-big' : '');
    render();

    function len() { return R.data.length; }
    function line() { return roundEnd ? (roundEnd === 'end' ? 6 : 7) : 3; }
    function render() {
      var L = len();
      var cells = R.data.map(function (v, i) {
        var k = i + 1;
        var cls = 'sq-cell' + (k < pos ? ' past' : '') + (k === pos ? ' at' : '') + (roundEnd === 'hit' && k === pos ? ' hit' : '');
        return '<div class="' + cls + '" data-cell="' + k + '"><span class="sq-mk">' + (k === pos ? '🔵' : '') + '</span>' +
          '<span class="sq-num">' + v + '</span><span class="sq-idx">第 ' + k + ' 項</span></div>';
      }).join('') +
        '<div class="sq-cell end' + (pos === L + 1 ? ' at' : '') + '" data-cell="' + (L + 1) + '"><span class="sq-mk">' + (pos === L + 1 ? '🔵' : '') + '</span>' +
        '<span class="sq-num">走出<br>去了</span><span class="sq-idx">第 ' + (L + 1) + ' 格</span></div>';
      var tip = finished
        ? '<div class="ph">✅ 兩輪都跑完了</div>找得到 —— 停在那一格；找不到 —— 一路走到<b>最後面的外面</b>才停。'
        : '<div class="ph">🤖 換你當電腦：第 ' + (ri + 1) + ' 輪（共 2 輪）</div>' +
          '要找的數字（答案）：<span class="sq-want">' + R.target + '</span><br>' +
          '把 🔵 <b>手指</b>一格一格<b>拖</b>下去（不能跳）。<b>找到了</b>，或者<b>走出去了</b>，就按「🛑 停下來」。（拖不順：先點 🔵、再點那一格）';
      host.innerHTML =
        '<div class="sq-tip">' + tip + '</div>' +
        (finished ? '' : '<div class="sq-bar"><span class="sq-tok' + (held ? ' held' : '') + '" id="sq-tok" role="button" tabindex="0">🔵 手指</span>' +
          (roundEnd ? '<button class="sq-stop" id="sq-go">下一輪 →</button>' : '<button class="sq-stop" id="sq-stop">🛑 停下來</button>') + '</div>') +
        '<div class="sq-row">' + cells + '</div>' +
        '<div class="sq-vars"><span>手指在第 <b>' + pos + '</b> 格</span><span>一共 <b>' + L + '</b> 項</span><span>比了 <b>' + cmps + '</b> 次</span></div>' +
        '<div class="sq-need"><span class="' + (results.indexOf('hit') >= 0 ? 'ok' : '') + '">' + (results.indexOf('hit') >= 0 ? '✅' : '⬜') + ' 找得到 ⇒ 停</span>' +
          '<span class="' + (results.indexOf('end') >= 0 ? 'ok' : '') + '">' + (results.indexOf('end') >= 0 ? '✅' : '⬜') + ' 找不到 ⇒ 走出去才停</span></div>' +
        (msg ? '<div class="sq-msg ' + msg.c + '" id="sq-msg">' + msg.t + '</div>' : '') +
        '<div class="sq-code">' + CODE.map(function (t, i) { return '<div' + (i === line() ? ' class="now"' : '') + '>' + esc(t) + '</div>'; }).join('') + '</div>' +
        (finished ? '<div class="sq-sum">★ 停下來的原因有<b>兩種</b>：<b>找到了</b>，或者<b>走出去了</b>（全部看完都沒有）。' +
          '少了後面那一個，找不到的時候會一直往下、永遠停不下來。<br>' +
          '這一輪 ' + len() + ' 筆資料：最少比 1 次（第 1 項就是），最多比 ' + len() + ' 次（找不到，或在最後一項）。做錯 ' + wrong + ' 次。' +
          '<div><button class="sq-next" id="sq-next">看懂了，下一步 →</button></div></div>' : '');
      bind();
    }
    function say(t, c) { msg = { t: t, c: c || 'info' }; if (c === 'bad' && opts.onMiss) opts.onMiss(); }

    function move(k) {
      if (finished || passed || roundEnd) return;
      var s = stopOf(R.data, R.target, pos);
      if (s === 'hit') { wrong++; say('✋ 第 ' + pos + ' 項就是 ' + R.target + ' —— <b>就是它</b>，要<b>停下來</b>。再往下走就是白比。', 'bad'); return render(); }
      if (s === 'end') { wrong++; say('✋ 手指已經<b>走出去</b>了（只有 ' + len() + ' 項）—— 後面沒有了，要<b>停下來</b>。', 'bad'); return render(); }
      if (k === pos + 1) {
        cmps++; pos = k;
        say('第 ' + (pos - 1) + ' 項不是 ' + R.target + ' ⇒ 往下一格，現在看' + (pos > len() ? '「走出去了」那一格' : '第 ' + pos + ' 項') + '。', 'info');
      } else if (k === pos) {
        wrong++; say('✋ 手指還停在第 ' + pos + ' 項 —— 不是它，就要<b>往下一格</b>。', 'bad');
      } else if (k > pos + 1) {
        wrong++; say('✋ <b>不能跳</b>：一次只能往下 1 格。跳過的那一項沒比到 —— 萬一要找的就在那裡呢？', 'bad');
      } else {
        wrong++; say('✋ 循序搜尋<b>不會回頭</b>，比過的就不用再比。', 'bad');
      }
      render();
    }
    function stop() {
      if (finished || passed || roundEnd) return;
      var s = stopOf(R.data, R.target, pos);
      if (!s) {
        wrong++;
        say('✋ 還不能停：第 ' + pos + ' 項是 ' + R.data[pos - 1] + '，不是 ' + R.target + '；手指也還沒走出去（一共 ' + len() + ' 項）—— 兩種原因都沒有，要繼續往下。', 'bad');
        return render();
      }
      if (s === 'hit') cmps++;                     // 停在這一格之前，它和答案比過一次
      roundEnd = s; results.push(s);
      say(s === 'hit'
        ? '✅ 就是它 ⇒ 停！找到了，在第 ' + pos + ' 項。比了 ' + cmps + ' 次 —— 後面的不用再看。'
        : '✅ 走出去了 ⇒ 停！' + len() + ' 項全部比過都沒有 ⇒「沒有符合的數字」。比了 ' + cmps + ' 次。', 'good');
      render();
    }
    function nextRound() {
      if (!roundEnd) return;
      ri++;
      if (ri >= rounds.length) {
        /* 兩種停法都要遇過（給的題目剛好兩輪都同一種的話，補一輪另一種） */
        if (results.indexOf('hit') < 0) rounds.push(makeRound(n, true));
        else if (results.indexOf('end') < 0) rounds.push(makeRound(n, false));
        else { finished = true; msg = null; return render(); }
      }
      if (opts.onStage) opts.onStage();
      R = rounds[ri]; pos = 1; cmps = 0; roundEnd = null;
      say('第 ' + (ri + 1) + ' 輪：換一組資料、換一個要找的數字。手指又從第 1 項開始。', 'info');
      render();
    }

    /* ── 拖曳（純幾何）或點一下 ── */
    var drag = null;
    function cellAt(x, y) {
      var hit = null;
      [].forEach.call(host.querySelectorAll('[data-cell]'), function (c) {
        var b = c.getBoundingClientRect();
        if (b.width && x >= b.left - 4 && x <= b.right + 4 && y >= b.top - 8 && y <= b.bottom + 8) hit = c;
      });
      return hit;
    }
    function tokDown(e) {
      drag = { x: e.clientX, y: e.clientY, moved: false, ghost: null };
      document.addEventListener('pointermove', tokMove);
      document.addEventListener('pointerup', tokUp);
      document.addEventListener('pointercancel', tokUp);
    }
    function tokMove(e) {
      if (!drag) return;
      if (!drag.moved && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 6) return;
      if (!drag.moved) {
        drag.moved = true;
        drag.ghost = document.createElement('div');
        drag.ghost.className = 'sq-ghost'; drag.ghost.textContent = '🔵 手指';
        document.body.appendChild(drag.ghost);
      }
      drag.ghost.style.left = (e.clientX - 34) + 'px'; drag.ghost.style.top = (e.clientY - 16) + 'px';
      var c = cellAt(e.clientX, e.clientY);
      [].forEach.call(host.querySelectorAll('.sq-cell.hot'), function (x) { if (x !== c) x.classList.remove('hot'); });
      if (c) c.classList.add('hot');
    }
    function tokUp(e) {
      document.removeEventListener('pointermove', tokMove);
      document.removeEventListener('pointerup', tokUp);
      document.removeEventListener('pointercancel', tokUp);
      var d = drag; drag = null;
      if (!d) return;
      if (d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
      if (!d.moved) { held = !held; return render(); }
      held = false;
      var c = e.type === 'pointercancel' ? null : cellAt(e.clientX, e.clientY);
      if (c) move(Number(c.getAttribute('data-cell')));
      else render();
    }

    function bind() {
      var t = host.querySelector('#sq-tok');
      if (t) {
        t.addEventListener('pointerdown', tokDown);
        t.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { held = !held; render(); } });
      }
      [].forEach.call(host.querySelectorAll('[data-cell]'), function (c) {
        c.addEventListener('click', function () { if (!held) return; held = false; move(Number(c.getAttribute('data-cell'))); });
      });
      var s = host.querySelector('#sq-stop'); if (s) s.addEventListener('click', stop);
      var g = host.querySelector('#sq-go'); if (g) g.addEventListener('click', nextRound);
      var nx = host.querySelector('#sq-next');
      if (nx) nx.addEventListener('click', function () {
        if (passed || !finished) return;
        passed = true;
        if (opts.onPass) opts.onPass(badgeOf(wrong));
      });
    }

    return {
      destroy: function () { host.innerHTML = ''; },
      /* 愛心用完、離開回來：只換這一輪，做完的那一輪留著 */
      again: function () { if (finished || roundEnd) return false; R = rounds[ri] = makeRound(n, results.indexOf('hit') < 0 && (results.indexOf('end') >= 0 || rounds[ri].data.indexOf(rounds[ri].target) >= 0)); pos = 1; cmps = 0; held = false; say('換了一組新的，手指從第 1 項開始。', 'info'); render(); return true; },
      _move: move, _stop: stop, _next: nextRound,
      _state: function () { return { ri: ri, pos: pos, cmps: cmps, wrong: wrong, roundEnd: roundEnd, results: results.slice(), finished: finished, passed: passed, R: R, msg: msg && msg.t }; }
    };
  }

  var RULE = '循序搜尋從第 1 項一格一格往下比，停止條件有兩個（用「或」接）：找到了，或位置超過長度（全部比完都沒有）。';

  function goal() {
    return {
      why: '這一關的任務是「找得到要停，找不到也要停」。這一步<b>換你當電腦</b>：一格一格看，看懂<b>為什麼會停</b>。',
      pass: '親手拖 🔵 <b>手指</b>（每次往下 1 格），在對的時候按「🛑 停下來」—— 跑完 <b>2 輪</b>：一輪找得到、一輪找不到。'
    };
  }

  global.SEQLAB = {
    STAY: true, vary: function () { return { n: 7 + Math.floor(Math.random() * 3), seed: Math.random() }; },
    goal: goal,
    VERSION: VERSION,
    RULE: RULE,
    CODE: CODE,
    INFO: { seq: { icon: '🤖', name: '當一次電腦（循序搜尋）', rule: RULE } },
    mount: mount,
    _makeRound: makeRound,
    _stopOf: stopOf,
    _badgeOf: badgeOf
  };
})(typeof window !== 'undefined' ? window : this);
