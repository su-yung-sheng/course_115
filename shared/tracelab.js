/* =====================================================================
   當一次電腦：逐步追蹤「找出最小值位置」（第 7 關 6-2-1）
   ---------------------------------------------------------------------
   ★ 老師 2026-12-17：參考 5016B，用「一定要手動才能完成」的操作教概念，不要全是選擇題。
     方案第 5 項「6-2-1 逐步追蹤」：一步一步執行，把箭頭拖到對的那一項。
   ⇒ 學生自己**當電腦**，兩支箭頭（就是程式裡的兩個變數）都要親手拖：
       🔵 資料位置：每一步往下 1 格（「資料位置 改變 1」）
       🟠 最小值位置：比一次之後，如果「第(資料位置)項 < 第(最小值位置)項」就搬過來；不然按「不用換」
     拖錯會講為什麼（跳格、忘了往下、不夠小卻換了、比較小卻沒換、換到別的地方）。

   ★ 和排序實驗室裡的「🔬 電腦是怎麼看出最小的」（sortlab.js 的 trace）的分工：
     那一段是**看**電腦一步一步跑（按「下一步」）；這一段是**自己跑**，每一步都要自己決定。
     程式文字和變數名稱照同一份（TRACE_CODE），學生等一下拼的就是這段。

   ★ 答案不外露：每一次的資料都是隨機的（6 個不重複的數字，最小的不在第 1 項、途中至少換兩次）。

   ⚠️ 體驗不算星、不影響通關；badge（1～3，看拖錯幾次）只存給老師看。

   用法：
     TRACELAB.mount(host, { n: 6, big: true, onPass: fn })
   ===================================================================== */
(function (global) {
  'use strict';

  var VERSION = '2026-12-17-tracelab';
  var CODE = [
    '📋 做事的順序',
    '　🔵 放在第 1 格',
    '　🟠 也放在第 1 格（先當作它最小）',
    '　每一格都做一次：',
    '　　🔵 這一格，比 🟠 那一格小嗎？',
    '　　　比較小 → 把 🟠 搬過來',
    '　　🔵 往下一格'
  ];

  /* ── 規則（純函式）──────────────────────────────── */
  /** 隨機資料：不重複、最小的不在第 1 項、途中「換人」至少兩次（不然沒什麼好追的） */
  function makeData(n, rnd) {
    rnd = rnd || Math.random;
    for (var tries = 0; tries < 500; tries++) {
      var pool = [], a = [];
      for (var v = 1; v <= 20; v++) pool.push(v);
      for (var i = 0; i < n; i++) a.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
      if (changesOf(a) >= 2 && a.indexOf(Math.min.apply(null, a)) > 0) return a;
    }
    return [8, 5, 10, 1, 7, 3].slice(0, n);
  }
  function changesOf(a) {
    var mp = 0, c = 0;
    for (var i = 1; i < a.length; i++) if (a[i] < a[mp]) { mp = i; c++; }
    return c;
  }
  /** 這一步該怎麼做：phase 'move'（資料位置往下）或 'decide'（要不要換） */
  function expect(a, dp, mp, phase) {
    if (phase === 'move') return { dp: dp + 1 };
    return { swap: a[dp - 1] < a[mp - 1] };
  }
  function badgeOf(wrong) { return wrong === 0 ? 3 : (wrong <= 2 ? 2 : 1); }

  /* ── 畫面 ─────────────────────────────────────── */
  var CSS = [
    '.tr{font-size:13.5px;line-height:1.8;color:#1e293b}',
    '.tr-tip{background:#fff7ed;border:2px solid #fdba74;border-radius:12px;padding:11px 14px;margin-bottom:11px;min-height:96px}',
    '.tr-tip .ph{font-size:15px;font-weight:900;color:#9a3412}',
    '.tr-toks{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px}',
    '.tr-tok{touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;font-weight:900;font-size:14px;',
    '  border-radius:10px;padding:5px 12px;border:3px solid;background:#fff}',
    '.tr-tok.dp{border-color:#2563eb;color:#1e3a8a}.tr-tok.mp{border-color:#ea580c;color:#9a3412}',
    '.tr-tok.held{outline:4px solid #22c55e;outline-offset:3px}',
    '.tr-tok.off{opacity:.35;cursor:default}',
    '.tr-ghost{position:fixed;z-index:9999;pointer-events:none;font-weight:900;font-size:14px;border-radius:10px;',
    '  padding:5px 12px;border:3px solid #64748b;background:#fff;opacity:.9}',
    '.tr-row{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 4px}',
    '.tr-cell{position:relative;width:58px;text-align:center;cursor:pointer}',
    '.tr-num{display:block;border:3px solid #cbd5e1;border-radius:12px;background:#fff;font-size:24px;font-weight:900;padding:12px 0}',
    '.tr-cell.dp .tr-num{border-color:#2563eb;background:#eff6ff}',
    '.tr-cell.mp .tr-num{border-color:#ea580c;background:#fff7ed}',
    '.tr-cell.dp.mp .tr-num{border-color:#7c3aed;background:#f5f3ff}',
    '.tr-cell.done .tr-num{color:#94a3b8}',
    '.tr-cell.hot .tr-num{box-shadow:0 0 0 4px #22c55e}',
    '.tr-idx{display:block;font-size:12px;color:#64748b;font-weight:700}',
    '.tr-mk{display:block;font-size:12px;font-weight:900;min-height:18px;line-height:1.4}',
    '.tr-vars{display:flex;gap:10px;flex-wrap:wrap;margin:8px 0}',
    '.tr-vars span{background:#f8fafc;border:2px solid #e2e8f0;border-radius:10px;padding:4px 11px;font-weight:700}',
    '.tr-vars b{font-size:18px}',
    '.tr-code{background:#0f172a;color:#e2e8f0;border-radius:10px;padding:9px 13px;font-size:13.5px;line-height:1.9;font-family:inherit}',
    '.tr-code div.now{background:#854d0e;border-radius:5px;color:#fff}',
    '.tr-ask{margin-top:9px;background:#f0f9ff;border:2px solid #7dd3fc;border-radius:12px;padding:9px 13px;font-weight:700}',
    '.tr-btn{background:#fff;color:#334155;border:2px solid #64748b;border-radius:10px;padding:6px 14px;font-size:14px;font-weight:800;cursor:pointer;font-family:inherit}',
    '.tr-msg{font-size:13.5px;line-height:1.85;padding:9px 12px;border-radius:9px;margin-top:10px}',
    '.tr-msg.good{background:#dcfce7;color:#166534}.tr-msg.bad{background:#fee2e2;color:#991b1b}.tr-msg.info{background:#eff6ff;color:#1e3a8a}',
    '.tr-sum{margin-top:12px;background:#f5f3ff;border:2px solid #c4b5fd;border-radius:12px;padding:11px 14px}',
    '.tr-next{background:#7c3aed;color:#fff;border:0;border-radius:10px;padding:9px 18px;font-size:14.5px;font-weight:800;cursor:pointer;font-family:inherit;margin-top:8px}',
    '.tr-big .tr-tip{font-size:14.5px;padding:14px 17px}',
    '.tr-big .tr-tip .ph{font-size:16.5px}',
    '.tr-big .tr-cell{width:66px}',
    '.tr-big .tr-num{font-size:27px}',
    '.tr-big .tr-code{font-size:15px}',
    '.tr-big .tr-msg{font-size:15px;padding:12px 15px}',
    /* 手機：六格要排在同一列（換行的話第 6 項掉到下一列，看起來像另一組資料） */
    '@media (max-width:480px){.tr-row{flex-wrap:nowrap;gap:5px}.tr-cell,.tr-big .tr-cell{flex:1 1 0;width:auto;min-width:0}' +
    '.tr-num,.tr-big .tr-num{font-size:21px;padding:10px 0}.tr-idx{font-size:11px}}'
  ].join('');
  function ensureStyle() {
    if (document.getElementById('tr-style')) return;
    var s = document.createElement('style');
    s.id = 'tr-style'; s.textContent = CSS;
    document.head.appendChild(s);
  }

  function mount(host, opts) {
    ensureStyle();
    opts = opts || {};
    var n = opts.n || 6;
    var a = opts.data ? opts.data.slice() : makeData(n);
    n = a.length;
    var dp = 1, mp = 1, phase = 'move', cmp = 0, wrong = 0, finished = false, passed = false;
    var held = null, msg = { t: '🔵 和 🟠 一開始都在第 1 格（先當作第 1 項最小）。它自己不必和自己比 —— ' +
                              '把 🔵 <b>看到哪裡</b>往下<b>拖一格</b>。', c: 'info' };

    host.className = 'tr' + (opts.big ? ' tr-big' : '');
    render();

    function line() { return finished ? 3 : (phase === 'move' ? 6 : 4); }
    function render() {
      var tip = finished
        ? '<div class="ph">✅ 跑完了！</div>每一項都看過了 —— 最小的在第 <b>' + mp + '</b> 項（' + a[mp - 1] + '）。'
        : '<div class="ph">🤖 換你當電腦：找出最小的在第幾項</div>' +
          '兩支箭頭<b>都要你親手拖</b>（拖不順：先點箭頭、再點那一格）。' +
          '電腦沒有眼睛 —— 它一次只能比兩個，而且要靠箭頭<b>記住</b>。';
      var cells = a.map(function (v, i) {
        var k = i + 1, cls = 'tr-cell' + (k === dp && !finished ? ' dp' : '') + (k === mp ? ' mp' : '') + (k < dp && !finished ? ' done' : '');
        var mk = (k === dp && !finished ? '🔵' : '') + (k === mp ? '🟠' : '');
        return '<div class="' + cls + '" data-cell="' + k + '"><span class="tr-mk">' + mk + '</span>' +
               '<span class="tr-num">' + v + '</span><span class="tr-idx">第 ' + k + ' 項</span></div>';
      }).join('');
      var ask = '';
      if (!finished && phase === 'decide') {
        ask = '<div class="tr-ask">比一次：第 ' + dp + ' 項（<b>' + a[dp - 1] + '</b>）＜ 第 ' + mp + ' 項（<b>' + a[mp - 1] + '</b>）嗎？<br>' +
              '比較小 ⇒ 把 🟠 <b>目前最小</b>拖到第 ' + dp + ' 項；沒有比較小 ⇒ ' +
              '<button class="tr-btn" id="tr-keep">不用換 →</button></div>';
      }
      host.innerHTML =
        '<div class="tr-tip">' + tip + '</div>' +
        (finished ? '' : '<div class="tr-toks">' +
          '<span class="tr-tok dp' + (held === 'dp' ? ' held' : '') + (phase !== 'move' ? ' off' : '') + '" data-tok="dp">🔵 看到哪裡</span>' +
          '<span class="tr-tok mp' + (held === 'mp' ? ' held' : '') + (phase !== 'decide' ? ' off' : '') + '" data-tok="mp">🟠 目前最小</span>' +
          '<span style="color:#64748b;font-weight:700">' + (held ? '👉 現在點一格' : (phase === 'move' ? '← 這一步拖 🔵' : '← 這一步決定 🟠')) + '</span></div>') +
        '<div class="tr-row">' + cells + '</div>' +
        '<div class="tr-vars"><span>看到哪裡 <b>' + (finished ? n + 1 : dp) + '</b></span><span>目前最小 <b>' + mp + '</b></span>' +
          '<span>比了 <b>' + cmp + '</b> 次</span></div>' +
        ask +
        (msg ? '<div class="tr-msg ' + msg.c + '" id="tr-msg">' + msg.t + '</div>' : '') +
        '<div class="tr-code" style="margin-top:10px">' + CODE.map(function (t, i) {
          return '<div' + (i === line() ? ' class="now"' : '') + '>' + t.replace(/</g, '&lt;') + '</div>';
        }).join('') + '</div>' +
        (finished ? '<div class="tr-sum">★ ' + n + ' 個數字，比了 <b>' + cmp + ' 次</b>（第 1 項不必和自己比）。' +
          '🟠 記的是<b>第幾項</b>，不是那個數字 —— 等一下要把它<b>搬走、刪掉</b>，要知道它在哪裡。' +
          '<br>拖錯 ' + wrong + ' 次。' +
          '<div><button class="tr-next" id="tr-next">看懂了，下一步 →</button></div></div>' : '');
      bind();
    }
    function say(t, c) { msg = { t: t, c: c || 'info' }; if (c === 'bad' && opts.onMiss) opts.onMiss(); }

    /* 把某一支箭頭放到第 k 格 */
    function put(tok, k) {
      if (finished || passed || !tok || !k) return;
      if (tok === 'dp') {
        if (phase !== 'move') { say('這一步要決定的是 🟠 <b>目前最小</b>（換不換）—— 看到哪裡等比完再往下。', 'info'); return render(); }
        var want = expect(a, dp, mp, 'move').dp;
        if (k === want) {
          dp = k; phase = 'decide';
          say('往下一格 ⇒ 現在看第 ' + dp + ' 項。', 'info');
        } else if (k === dp) {
          wrong++; say('✋ 看到哪裡還停在第 ' + dp + ' 項 —— <b>忘了往下一格</b>的話，電腦會一直比同一個，永遠停不下來。', 'bad');
        } else if (k > want) {
          wrong++; say('✋ 看到哪裡一次只能往下 <b>1 格</b>—— 跳過的那一項就沒比到了，萬一最小的就在那裡呢？', 'bad');
        } else {
          wrong++; say('✋ 看到哪裡只會<b>往下</b>走，不會回頭 —— 前面比過的不用再比。', 'bad');
        }
        return render();
      }
      /* tok === 'mp' */
      if (phase !== 'decide') { say('這一步要先把 🔵 <b>看到哪裡</b>往下一格。', 'info'); return render(); }
      if (k !== dp) {
        wrong++; say('✋ 目前最小只能換成<b>現在正在看的這一項</b>（第 ' + dp + ' 項，也就是 🔵 停的地方）。', 'bad');
        return render();
      }
      if (expect(a, dp, mp, 'decide').swap) {
        cmp++; mp = dp;
        say('✅ ' + a[dp - 1] + ' 比較小 ⇒ 目前最小換成第 ' + dp + ' 項。', 'good');
        step();
      } else {
        wrong++; say('✋ 第 ' + dp + ' 項是 ' + a[dp - 1] + '，<b>沒有</b>比目前最小的 ' + a[mp - 1] + ' 小 —— 目前最小<b>不用換</b>。', 'bad');
        render();
      }
    }
    function keep() {
      if (finished || passed || phase !== 'decide') return;
      if (expect(a, dp, mp, 'decide').swap) {
        wrong++; say('✋ 第 ' + dp + ' 項是 ' + a[dp - 1] + '，<b>比</b>目前最小的 ' + a[mp - 1] + ' 還小 —— 要把 🟠 目前最小<b>搬過來</b>。' +
                     '<br>（不搬的話，比完了也記不住它。）', 'bad');
        return render();
      }
      cmp++;
      say('對 —— ' + a[dp - 1] + ' 沒有比 ' + a[mp - 1] + ' 小，目前最小維持第 ' + mp + ' 項。', 'good');
      step();
    }
    /* 這一項比完了：還有下一項就回到「往下一格」，不然結束 */
    function step() {
      if (dp >= n) { finished = true; msg = null; }
      else { phase = 'move'; msg.t += '<br>接著把 🔵 看到哪裡往下一格。'; }
      render();
    }

    /* ── 拖曳（純幾何）或點一下 ── */
    var drag = null;
    function cellAt(x, y) {
      var hit = null;
      [].forEach.call(host.querySelectorAll('[data-cell]'), function (c) {
        var b = c.getBoundingClientRect();
        if (b.width && x >= b.left - 6 && x <= b.right + 6 && y >= b.top - 6 && y <= b.bottom + 6) hit = c;
      });
      return hit;
    }
    function tokDown(e) {
      drag = { t: e.currentTarget.getAttribute('data-tok'), x: e.clientX, y: e.clientY, moved: false, ghost: null };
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
        drag.ghost.className = 'tr-ghost';
        drag.ghost.textContent = drag.t === 'dp' ? '🔵 看到哪裡' : '🟠 目前最小';
        document.body.appendChild(drag.ghost);
      }
      drag.ghost.style.left = (e.clientX - 50) + 'px'; drag.ghost.style.top = (e.clientY - 16) + 'px';
      var c = cellAt(e.clientX, e.clientY);
      [].forEach.call(host.querySelectorAll('.tr-cell.hot'), function (x) { if (x !== c) x.classList.remove('hot'); });
      if (c) c.classList.add('hot');
    }
    function tokUp(e) {
      document.removeEventListener('pointermove', tokMove);
      document.removeEventListener('pointerup', tokUp);
      document.removeEventListener('pointercancel', tokUp);
      var d = drag; drag = null;
      if (!d) return;
      if (d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
      if (!d.moved) { held = held === d.t ? null : d.t; return render(); }
      held = null;
      var c = e.type === 'pointercancel' ? null : cellAt(e.clientX, e.clientY);
      if (c) put(d.t, Number(c.getAttribute('data-cell')));
      else { say('箭頭要放在某一<b>格</b>數字上。', 'info'); render(); }
    }

    function bind() {
      [].forEach.call(host.querySelectorAll('[data-tok]'), function (t) { t.addEventListener('pointerdown', tokDown); });
      [].forEach.call(host.querySelectorAll('[data-cell]'), function (c) {
        c.addEventListener('click', function () {
          if (!held) return;
          var t = held; held = null;
          put(t, Number(c.getAttribute('data-cell')));
        });
      });
      var k = host.querySelector('#tr-keep'); if (k) k.addEventListener('click', keep);
      var nx = host.querySelector('#tr-next');
      if (nx) nx.addEventListener('click', function () {
        if (passed || !finished) return;
        passed = true;
        if (opts.onPass) opts.onPass(badgeOf(wrong));
      });
    }

    return {
      destroy: function () { host.innerHTML = ''; },
      _put: put, _keep: keep,
      _state: function () { return { data: a.slice(), dp: dp, mp: mp, phase: phase, cmp: cmp, wrong: wrong, finished: finished, passed: passed, msg: msg && msg.t }; }
    };
  }

  var RULE = '先假設第 1 項最小，再一項一項往下比（資料位置 改變 1）；遇到更小的，就把「最小值位置」換成它 —— 記的是第幾項，不是數字。';

  function goal() {
    return {
      why: '你一眼就看得出誰最小，電腦不行 —— 它一次只能比兩個，要靠兩支箭頭記著。這一步<b>換你當電腦</b>，一步一步跑一次。',
      pass: '親手拖 🔵 <b>資料位置</b>（每次往下 1 格）和 🟠 <b>最小值位置</b>（比較小才換），把一組資料<b>全部比完</b>，找到最小的在第幾項。'
    };
  }

  global.TRACELAB = {
    STAY: true, vary: function () { return { n: 5 + Math.floor(Math.random() * 3), seed: Math.random() }; },
    goal: goal,
    VERSION: VERSION,
    RULE: RULE,
    CODE: CODE,
    INFO: { trace: { icon: '🤖', name: '當一次電腦', rule: RULE } },
    mount: mount,
    _makeData: makeData,
    _changesOf: changesOf,
    _expect: expect,
    _badgeOf: badgeOf
  };
})(typeof window !== 'undefined' ? window : this);
