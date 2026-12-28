/* =====================================================================
   拖邊界：二元搜尋（第 9 關 6-3-2）
   ---------------------------------------------------------------------
   ★ 老師 2026-12-18：「加強 6-3-1～6-3-3」（參考 5016B：一定要手動才能完成的操作，不要全是選擇題）。
     方案：「讓學生拖動左、右兩條邊界，自己算中間位置、決定砍掉哪一半，被砍掉的那一半變淡」。
   ⇒ 三支箭頭就是這一關程式的三個變數，全部要親手**拖**：
       🔵 位置 ＝ 無條件捨去((開始位置 ＋ 結束位置) ÷ 2)
       🟢 開始位置：答案比第(位置)項大 ⇒ 搬到 位置 ＋ 1
       🟣 結束位置：答案比第(位置)項小 ⇒ 搬到 位置 − 1
     停下來要自己按「🛑 停下來」：找到了，或**開始位置 > 結束位置**（範圍空了）。
     兩輪：一輪找得到、一輪找不到。

   ★ 這一段要學生撞到的事（概念檢測第 3～5 題）：
     · 10.5 怎麼辦 —— 無條件捨去
     · 新的範圍**不包含**剛比過的那一格（＋1／−1，不是搬到位置本身）
     · 什麼時候可以斷定「根本不在」—— 開始位置跑到結束位置的右邊
     ⇒ 為了能拖到「位置＋1」「位置−1」，列的兩端各多一格（第 0 格、第 n＋1 格）。

   ★ 和搜尋實驗室（searchlab.js 的 binary）的分工：那一個點中間那一格、按「取前／後半部」；
     這一個要把**邊界本身**拖過去，＋1／−1 和「範圍空了」都要自己做出來。

   ⚠️ 體驗不算星、不影響通關；badge（1～3，看做錯幾次）只存給老師看。

   用法：
     BINLAB.mount(host, { n: 13, big: true, onPass: fn })
   ===================================================================== */
(function (global) {
  'use strict';

  var VERSION = '2026-12-18-binlab';

  /* ── 規則（純函式）──────────────────────────────── */
  function midOf(lo, hi) { return Math.floor((lo + hi) / 2); }
  /** 這一組要比幾次才停（找到或範圍空了） */
  function stepsOf(a, t) {
    var lo = 1, hi = a.length, c = 0;
    while (lo <= hi) {
      var m = midOf(lo, hi); c++;
      if (a[m - 1] === t) return { c: c, hit: true, at: m };
      if (t > a[m - 1]) lo = m + 1; else hi = m - 1;
    }
    return { c: c, hit: false };
  }
  /** 一輪的題目：已排序、不重複；hit＝找得到。兩種都要至少比 3 次（太快找到就沒東西可練） */
  function makeRound(n, hit, rnd) {
    rnd = rnd || Math.random;
    for (var t0 = 0; t0 < 500; t0++) {
      var pool = [], a = [];
      for (var v = 1; v <= 99; v++) pool.push(v);
      for (var i = 0; i < n; i++) a.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
      a.sort(function (x, y) { return x - y; });
      var target = hit ? a[Math.floor(rnd() * n)] : pool[Math.floor(rnd() * pool.length)];
      if (!hit && (target < a[0] || target > a[n - 1])) continue;   // 夾在中間才找得到「範圍空了」那一刻
      if (stepsOf(a, target).c >= 3) return { data: a, target: target };
    }
    return hit ? { data: [3, 9, 15, 22, 28, 33, 41, 48, 56, 62, 67, 75, 88].slice(0, n), target: 67 }
               : { data: [3, 9, 15, 22, 28, 33, 41, 48, 56, 62, 67, 75, 88].slice(0, n), target: 50 };
  }
  function badgeOf(wrong) { return wrong === 0 ? 3 : (wrong <= 2 ? 2 : 1); }

  /* ── 畫面 ─────────────────────────────────────── */
  var CSS = [
    '.bn{font-size:13.5px;line-height:1.8;color:#1e293b}',
    /* ★ 2026-12-21 配色統一（整體檢查第 7 項）：親手操作的任務框一律橘色（#fff7ed／#fdba74，粗框），
       規則說明框一律靛色（#eef2ff／#c7d2fe，細框）—— 同一關兩個實驗室不會再各是一種顏色。 */
    '.bn-tip{background:#fff7ed;border:2px solid #fdba74;border-radius:12px;padding:11px 14px;margin-bottom:11px;min-height:96px}',
    '.bn-tip .ph{font-size:15px;font-weight:900;color:#9a3412}',
    '.bn-want{display:inline-block;background:#fef3c7;border:2px solid #f59e0b;border-radius:10px;padding:3px 12px;font-weight:900;font-size:16px;margin:4px 0}',
    '.bn-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}',
    '.bn-tok{touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;font-weight:900;font-size:13.5px;',
    '  border-radius:10px;padding:5px 11px;border:3px solid;background:#fff}',
    '.bn-tok.pos{border-color:#2563eb;color:#1e3a8a}.bn-tok.lo{border-color:#16a34a;color:#166534}.bn-tok.hi{border-color:#9333ea;color:#6b21a8}',
    '.bn-tok.held{outline:4px solid #f97316;outline-offset:3px}',
    '.bn-tok.off{opacity:.35}',
    '.bn-stop{background:#dc2626;color:#fff;border:0;border-radius:10px;padding:7px 14px;font-size:14px;font-weight:900;cursor:pointer;font-family:inherit}',
    '.bn-ghost{position:fixed;z-index:9999;pointer-events:none;font-weight:900;font-size:13.5px;border-radius:10px;padding:5px 11px;border:3px solid #64748b;background:#fff;opacity:.9}',
    '.bn-row{display:flex;gap:3px;flex-wrap:nowrap;margin:6px 0 4px}',
    '.bn-cell{flex:1 1 0;min-width:0;text-align:center;cursor:pointer}',
    '.bn-num{display:block;border:2px solid #cbd5e1;border-radius:9px;background:#fff;font-size:17px;font-weight:900;padding:9px 0}',
    '.bn-cell.cut .bn-num{opacity:.28;background:#f1f5f9}',
    '.bn-cell.edge .bn-num{border-style:dashed;color:#cbd5e1;font-size:11px;padding:12px 0}',
    '.bn-cell.pos .bn-num{border-color:#2563eb;background:#eff6ff;opacity:1}',
    '.bn-cell.hit .bn-num{border-color:#16a34a;background:#dcfce7}',
    '.bn-cell.hot .bn-num{box-shadow:0 0 0 3px #f97316}',
    '.bn-mk{display:block;font-size:11px;font-weight:900;min-height:32px;line-height:1.3}',
    '.bn-idx{display:block;font-size:10.5px;color:#64748b;font-weight:700}',
    '.bn-vars{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}',
    '.bn-vars span{background:#f8fafc;border:2px solid #e2e8f0;border-radius:10px;padding:4px 10px;font-weight:700}',
    '.bn-vars b{font-size:17px}',
    '.bn-msg{font-size:13.5px;line-height:1.85;padding:9px 12px;border-radius:9px;margin-top:10px}',
    '.bn-msg.good{background:#dcfce7;color:#166534}.bn-msg.bad{background:#fee2e2;color:#991b1b}.bn-msg.info{background:#eff6ff;color:#1e3a8a}',
    '.bn-need span{display:inline-block;margin-right:12px;font-weight:700;color:#64748b}',
    '.bn-need span.ok{color:#15803d}',
    '.bn-sum{margin-top:12px;background:#f5f3ff;border:2px solid #c4b5fd;border-radius:12px;padding:11px 14px}',
    '.bn-next{background:#7c3aed;color:#fff;border:0;border-radius:10px;padding:9px 18px;font-size:14.5px;font-weight:800;cursor:pointer;font-family:inherit;margin-top:8px}',
    '.bn-big .bn-tip{font-size:14.5px;padding:14px 17px}',
    '.bn-big .bn-num{font-size:20px}',
    '.bn-big .bn-msg{font-size:15px;padding:12px 15px}',
    '@media (max-width:480px){.bn-num,.bn-big .bn-num{font-size:13px;padding:8px 0}.bn-idx{font-size:9px}.bn-mk{font-size:9px}}'
  ].join('');
  function ensureStyle() {
    if (document.getElementById('bn-style')) return;
    var s = document.createElement('style');
    s.id = 'bn-style'; s.textContent = CSS;
    document.head.appendChild(s);
  }
  var NAME = { pos: '🔵 正中間', lo: '🟢 左界', hi: '🟣 右界' };

  function mount(host, opts) {
    ensureStyle();
    opts = opts || {};
    var n = opts.n || 13;
    var rounds = opts.rounds ? opts.rounds.slice() : [makeRound(n, true), makeRound(n, false)];
    var ri = 0, R, lo, hi, pos, phase, cmps, midTry;
    var wrong = 0, held = null, passed = false, finished = false, results = [], msg = null;
    start(0);
    host.className = 'bn' + (opts.big ? ' bn-big' : '');
    render();

    function start(i) {
      R = rounds[i]; lo = 1; hi = R.data.length; pos = 0; phase = 'mid'; cmps = 0; midTry = 0;
      msg = { t: '左界 ＝ 1、右界 ＝ ' + R.data.length + '（整列都還在範圍裡）。先算<b>中間</b>：把 🔵 正中間拖到 (左界＋右界) ÷ 2 那一格（有小數就捨去）。', c: 'info' };
    }
    function L() { return R.data.length; }
    function render() {
      var cells = '';
      for (var k = 0; k <= L() + 1; k++) {
        var edge = k === 0 || k === L() + 1;
        var cls = 'bn-cell' + (edge ? ' edge' : '') + (!edge && (k < lo || k > hi) ? ' cut' : '') +
                  (k === pos && phase !== 'mid' ? ' pos' : '') + (phase === 'hit' && k === pos ? ' hit' : '');
        var mk = (k === lo ? '🟢' : '') + (k === hi ? '🟣' : '') + (k === pos && pos > 0 && phase !== 'mid' ? '🔵' : '');
        cells += '<div class="' + cls + '" data-cell="' + k + '"><span class="bn-mk">' + mk + '</span>' +
          /* 兩端那一格只寫編號（手機上寫「第 0 格（範圍外）」會擠成直的一排） */
          '<span class="bn-num">' + (edge ? '–' : R.data[k - 1]) + '</span>' +
          '<span class="bn-idx">' + k + (edge ? '<br>外' : '') + '</span></div>';
      }
      var ended = phase === 'hit' || phase === 'miss';
      var tip = finished
        ? '<div class="ph">✅ 兩輪都跑完了</div>每比一次就把範圍砍掉一半；找不到的時候，左界會跑到右界的右邊。'
        : '<div class="ph">✂️ 拖邊界：第 ' + (ri + 1) + ' 輪（共 2 輪）</div>' +
          '要找的數字：<span class="bn-want">' + R.target + '</span>　資料已經由小排到大。<br>' +
          '三支箭頭都要<b>拖</b>到格子上（拖不順：先點箭頭、再點格子）。找到了，或範圍空了，就按「🛑 停下來」。';
      var tokOn = { pos: phase === 'mid', lo: phase === 'cmp', hi: phase === 'cmp' };
      host.innerHTML =
        '<div class="bn-tip">' + tip + '</div>' +
        (finished ? '' : '<div class="bn-bar">' + ['pos', 'lo', 'hi'].map(function (t) {
          return '<span class="bn-tok ' + t + (held === t ? ' held' : '') + (tokOn[t] ? '' : ' off') + '" data-tok="' + t + '" role="button" tabindex="0">' + NAME[t] + '</span>';
        }).join('') + (ended ? '<button class="bn-stop" id="bn-go">下一輪 →</button>' : '<button class="bn-stop" id="bn-stop">🛑 停下來</button>') + '</div>') +
        '<div class="bn-row">' + cells + '</div>' +
        '<div class="bn-vars"><span>左界 <b>' + lo + '</b></span><span>右界 <b>' + hi + '</b></span>' +
          '<span>正中間 <b>' + (phase === 'mid' ? '？' : pos) + '</b></span><span>比了 <b>' + cmps + '</b> 次</span></div>' +
        (phase === 'cmp' ? '<div class="bn-msg info" style="margin-top:4px">比一次：要找的 <b>' + R.target + '</b> 和第 ' + pos + ' 項（<b>' + R.data[pos - 1] + '</b>）—— ' +
          '一樣就停；要找的比較大 ⇒ 把 🟢 左界拖到 🔵 的右邊一格；比較小 ⇒ 把 🟣 右界拖到 🔵 的左邊一格。</div>' : '') +
        '<div class="bn-need"><span class="' + (results.indexOf('hit') >= 0 ? 'ok' : '') + '">' + (results.indexOf('hit') >= 0 ? '✅' : '⬜') + ' 找得到 ⇒ 停</span>' +
          '<span class="' + (results.indexOf('miss') >= 0 ? 'ok' : '') + '">' + (results.indexOf('miss') >= 0 ? '✅' : '⬜') + ' 找不到 ⇒ 範圍空了才停</span></div>' +
        (msg ? '<div class="bn-msg ' + msg.c + '" id="bn-msg">' + msg.t + '</div>' : '') +
        (finished ? '<div class="bn-sum">★ 每比一次就<b>砍掉一半</b>：新的範圍<b>不包含</b>剛比過的那一格（從它的隔壁開始），' +
          '中間算出小數就<b>小數去掉</b>。<br>找不到的時候不用一格一格看完 —— <b>左界跑到右界右邊</b>（範圍空了）就可以斷定根本不在。' +
          '<br>做錯 ' + wrong + ' 次。<div><button class="bn-next" id="bn-next">看懂了，下一步 →</button></div></div>' : '');
      bind();
    }
    function say(t, c) { msg = { t: t, c: c || 'info' }; if (c === 'bad' && opts.onMiss) opts.onMiss(); }

    function put(tok, k) {
      if (finished || passed || phase === 'hit' || phase === 'miss') return;
      if (tok === 'pos') {
        if (phase !== 'mid') {
          wrong++;
          return say(phase === 'empty'
            ? '✋ 左界 ' + lo + ' 已經跑到右界 ' + hi + ' 的右邊 —— <b>範圍空了</b>，不用再算中間，按「🛑 停下來」。'
            : '✋ 這一格已經比過了 —— 先決定要搬哪一條邊界（或找到了就停）。', 'bad'), render();
        }
        var m = midOf(lo, hi);
        if (k === m) {
          pos = m; phase = 'cmp'; cmps++;
          say('正中間 ＝ (' + lo + ' ＋ ' + hi + ') ÷ 2，小數捨去 ＝ ' + m + ' ⇒ 拿它和第 ' + m + ' 項（' + R.data[m - 1] + '）比。', 'info');
        } else {
          wrong++; midTry++;
          var x = (lo + hi) / 2;
          say('✋ 不是第 ' + k + ' 格。中間要用算的：（左界 ' + lo + ' ＋ 右界 ' + hi + '）÷ 2 ＝ ' +
              (midTry >= 2 ? x + (x % 1 ? '，小數<b>小數去掉</b> ⇒ ' + m : '') : '？' + ((lo + hi) % 2 ? '（算出小數的話，<b>小數去掉</b>）' : '')) + '。', 'bad');
        }
        return render();
      }
      /* 搬邊界 */
      if (phase !== 'cmp') {
        wrong++;
        return say(phase === 'empty' ? '✋ 範圍已經空了，按「🛑 停下來」。' : '✋ 先算中間：把 🔵 正中間拖到中間那一格。', 'bad'), render();
      }
      var v = R.data[pos - 1], t = R.target;
      if (v === t) { wrong++; return say('✋ 第 ' + pos + ' 項就是 ' + t + ' —— 找到了，按「🛑 停下來」，不用再搬邊界。', 'bad'), render(); }
      var want = t > v ? 'lo' : 'hi';
      if (tok !== want) {
        wrong++;
        return say('✋ 要找的 ' + t + (t > v ? ' 比 ' + v + ' <b>大</b> ⇒ 只可能在<b>右半邊</b> ⇒ 要搬的是 🟢 <b>左界</b>（左邊那一半整個不要了）。'
                                           : ' 比 ' + v + ' <b>小</b> ⇒ 只可能在<b>左半邊</b> ⇒ 要搬的是 🟣 <b>右界</b>（右邊那一半整個不要了）。'), 'bad'), render();
      }
      var to = tok === 'lo' ? pos + 1 : pos - 1;
      if (k !== to) {
        wrong++;
        return say(k === pos
          ? '✋ 第 ' + pos + ' 項<b>已經比過了</b>，它不是要找的 —— 新的範圍<b>不包含</b>它：' + (tok === 'lo' ? '左界要放在 🔵 的右邊一格' : '右界要放在 🔵 的左邊一格') + '。'
          : '✋ ' + NAME[tok] + '要搬到 ' + (tok === 'lo' ? '🔵 的右邊一格' : '🔵 的左邊一格') + '（緊鄰剛比過的那一格）—— 搬太遠會把答案一起砍掉。', 'bad'), render();
      }
      if (tok === 'lo') lo = to; else hi = to;
      if (lo > hi) {
        phase = 'empty';
        say('左界 ' + lo + ' ＞ 右界 ' + hi + ' —— 範圍裡<b>一格都不剩</b>了。現在該怎麼做？', 'info');
      } else {
        phase = 'mid';
        say('砍掉一半，剩第 ' + lo + '～' + hi + ' 項（' + (hi - lo + 1) + ' 格）。再算一次中間。', 'info');
      }
      render();
    }
    function stop() {
      if (finished || passed || phase === 'hit' || phase === 'miss') return;
      if (phase === 'cmp' && R.data[pos - 1] === R.target) {
        phase = 'hit'; results.push('hit');
        var seqN = R.data.indexOf(R.target) + 1;
        say('✅ 就是它 ⇒ 停！找到了，在第 ' + pos + ' 項。只比了 <b>' + cmps + '</b> 次（一個一個找要比 ' + seqN + ' 次）。', 'good');
        return render();
      }
      if (phase === 'empty') {
        phase = 'miss'; results.push('miss');
        say('✅ 左界跑到右界右邊了 ⇒ 停！範圍空了 ⇒ 沒有符合的數字。只比了 <b>' + cmps + '</b> 次就能斷定（一個一個找要把 ' + L() + ' 項全部比完）。', 'good');
        return render();
      }
      wrong++;
      say('✋ 還不能停：' + (phase === 'mid' ? '這一回合還沒比（先算中間）' : '第 ' + pos + ' 項是 ' + R.data[pos - 1] + '，不是 ' + R.target) +
          '，範圍也還沒空（左界 ' + lo + '、右界 ' + hi + '）。', 'bad');
      render();
    }
    function nextRound() {
      if (phase !== 'hit' && phase !== 'miss') return;
      ri++;
      if (ri >= rounds.length) {
        if (results.indexOf('hit') < 0) rounds.push(makeRound(n, true));
        else if (results.indexOf('miss') < 0) rounds.push(makeRound(n, false));
        else { finished = true; msg = null; return render(); }
      }
      if (opts.onStage) opts.onStage();
      start(ri);
      render();
    }

    /* ── 拖曳（純幾何）或點一下 ── */
    var drag = null;
    function cellAt(x, y) {
      var hit = null;
      [].forEach.call(host.querySelectorAll('[data-cell]'), function (c) {
        var b = c.getBoundingClientRect();
        if (b.width && x >= b.left - 1 && x <= b.right + 1 && y >= b.top - 10 && y <= b.bottom + 10) hit = c;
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
        drag.ghost.className = 'bn-ghost'; drag.ghost.textContent = NAME[drag.t];
        document.body.appendChild(drag.ghost);
      }
      drag.ghost.style.left = (e.clientX - 40) + 'px'; drag.ghost.style.top = (e.clientY - 16) + 'px';
      var c = cellAt(e.clientX, e.clientY);
      [].forEach.call(host.querySelectorAll('.bn-cell.hot'), function (x) { if (x !== c) x.classList.remove('hot'); });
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
      else render();
    }

    function bind() {
      [].forEach.call(host.querySelectorAll('[data-tok]'), function (t) { t.addEventListener('pointerdown', tokDown); });
      [].forEach.call(host.querySelectorAll('[data-cell]'), function (c) {
        c.addEventListener('click', function () { if (!held) return; var t = held; held = null; put(t, Number(c.getAttribute('data-cell'))); });
      });
      var s = host.querySelector('#bn-stop'); if (s) s.addEventListener('click', stop);
      var g = host.querySelector('#bn-go'); if (g) g.addEventListener('click', nextRound);
      var nx = host.querySelector('#bn-next');
      if (nx) nx.addEventListener('click', function () {
        if (passed || !finished) return;
        passed = true;
        if (opts.onPass) opts.onPass(badgeOf(wrong));
      });
    }

    return {
      destroy: function () { host.innerHTML = ''; },
      /* 愛心用完、離開回來：只換這一輪 */
      again: function () { if (finished || phase === 'hit' || phase === 'miss') return false; rounds[ri] = makeRound(n, results.indexOf('hit') < 0 && (results.indexOf('miss') >= 0 || R.data.indexOf(R.target) >= 0)); held = null; start(ri); render(); return true; },
      _put: put, _stop: stop, _next: nextRound,
      _state: function () { return { ri: ri, lo: lo, hi: hi, pos: pos, phase: phase, cmps: cmps, wrong: wrong, results: results.slice(), finished: finished, passed: passed, R: R, msg: msg && msg.t }; }
    };
  }

  var RULE = '二元搜尋每次比中間那一格（無條件捨去），新的範圍不包含比過的那一格（位置＋1／位置−1）；開始位置大於結束位置就代表找不到。';

  function goal() {
    return {
      why: '自己算中間、自己決定砍哪一半 —— 這一步把<b>邊界本身</b>拖過去，連「範圍空了」都要你親手做出來。',
      pass: '親手拖 🔵 正中間、🟢 左界、🟣 右界，在對的時候按「🛑 停下來」—— 跑完 <b>2 輪</b>：一輪找得到、一輪找不到。'
    };
  }

  global.BINLAB = {
    STAY: true, vary: function () { return { n: 11 + Math.floor(Math.random() * 5), seed: Math.random() }; },
    goal: goal,
    VERSION: VERSION,
    RULE: RULE,
    INFO: { bin: { icon: '✂️', name: '拖邊界', rule: RULE } },
    mount: mount,
    _midOf: midOf,
    _stepsOf: stepsOf,
    _makeRound: makeRound,
    _badgeOf: badgeOf
  };
})(typeof window !== 'undefined' ? window : this);
