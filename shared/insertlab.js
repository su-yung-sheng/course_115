/* =====================================================================
   拖牌插入（第 8 關 6-2-2 插入排序）
   ---------------------------------------------------------------------
   ★ 老師 2026-12-17：參考 5016B，用「一定要手動才能完成」的操作教概念，不要全是選擇題；
     6-2-2 做「拖牌插入」。
   ⇒ 課本的理牌方法二：每一輪從原始資料拿第 1 張（橘框的新牌），**拖進**手上已排好的牌裡該去的縫。
     · 拖錯會講為什麼：「X 比它小，還要往右」／「X 已經比它大了，應該插在 X 前面」。
     · 放對了，照這一關的程式講它是怎麼停下來的 ——
         重複直到 〈第(插入位置)項 > 新牌〉 或 〈插入位置 > 長度〉
       ⇒ 停下來的條件有**兩種**（概念檢測第 4 題問的就是這個），兩種都要遇過才算走完。
     · 插進去之後，比它大的那幾張往後讓一格（亮一下）—— 不用把整手牌重排。

   ★ 和排序實驗室（sortlab.js 的 insertion）的分工：那一個是點選、用眼睛插；
     這一個要把牌**拖**進縫裡，而且每一次都對照程式的兩個停止條件。

   ★ 答案不外露：每次的牌都是隨機的（不重複；保證兩種停止條件都會出現、至少一次插在中間）。

   ⚠️ 體驗不算星、不影響通關；badge（1～3，看拖錯幾次）只存給老師看。

   用法：
     INSERTLAB.mount(host, { n: 5, big: true, onPass: fn })
   ===================================================================== */
(function (global) {
  'use strict';

  var VERSION = '2026-12-17-insertlab';

  /* ── 規則（純函式）──────────────────────────────── */
  /** 照這一關的程式：插入位置從 1 開始，往右找到第一張比新牌大的；都沒有 ⇒ 長度＋1。回傳 0 起算的縫。 */
  function slotOf(hand, x) {
    for (var i = 0; i < hand.length; i++) if (hand[i] > x) return i;
    return hand.length;
  }
  /** 每一輪：縫、比了幾次、停下來的是哪一個條件（big：遇到比自己大的；end：超過長度） */
  function roundsOf(deck) {
    var hand = [], out = [];
    deck.forEach(function (x) {
      var s = slotOf(hand, x);
      out.push({ x: x, slot: s, len: hand.length, why: s < hand.length ? 'big' : 'end', cmps: s < hand.length ? s + 1 : hand.length });
      hand.splice(s, 0, x);
    });
    return out;
  }
  /** 隨機牌：1～20 不重複；第 2 輪以後兩種停止條件都要有、至少一次插在中間（不是最前也不是最後） */
  function makeDeck(n, rnd) {
    rnd = rnd || Math.random;
    for (var t = 0; t < 500; t++) {
      var pool = [], d = [];
      for (var v = 1; v <= 20; v++) pool.push(v);
      for (var i = 0; i < n; i++) d.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
      var r = roundsOf(d).slice(1);
      var big = r.some(function (x) { return x.why === 'big'; }), end = r.some(function (x) { return x.why === 'end'; });
      var mid = r.some(function (x) { return x.slot > 0 && x.slot < x.len; });
      if (big && end && mid) return d;
    }
    return [7, 3, 9, 5, 12].slice(0, n);
  }
  /** 放錯的時候講為什麼 */
  function wrongMsg(hand, x, g) {
    var c = slotOf(hand, x);
    if (g > c) return '第 ' + (c + 1) + ' 張（<b>' + hand[c] + '</b>）已經比 ' + x + ' 大了 —— 從左往右找，' +
                      '<b>遇到比自己大的就停</b>，插在它前面。你放得太右邊了。';
    return '第 ' + (g + 1) + ' 張（<b>' + hand[g] + '</b>）比 ' + x + ' 小 —— 還沒遇到比自己大的，要<b>再往右</b>找。';
  }
  /** 同一批牌、兩種找位置的方向，每一輪各比幾次（2026-12-29，老師：「保留數字，把方向講清楚」）
        front：從第一張往後，遇到比自己大的就停（課本、這一關的程式）
        back ：從最後一張往前，遇到不比自己大的就停（排序實驗室、第 10 關算次數用的） */
  function cmpsOf(deck, dir) {
    var hand = [];
    return deck.map(function (x) {
      var s = slotOf(hand, x), n = hand.length;
      var c = dir === 'back' ? (n === 0 ? 0 : (s > 0 ? n - s + 1 : n)) : (s < n ? s + 1 : n);
      hand.splice(s, 0, x);
      return c;
    }).slice(1);                                   // 第一張手上沒牌，不用比
  }
  function sum(a) { return a.reduce(function (p, q) { return p + q; }, 0); }
  function badgeOf(wrong) { return wrong === 0 ? 3 : (wrong <= 2 ? 2 : 1); }

  /* ── 畫面 ─────────────────────────────────────── */
  var CSS = [
    '.in{font-size:13.5px;line-height:1.8;color:#1e293b}',
    '.in-tip{background:#fff7ed;border:2px solid #fdba74;border-radius:12px;padding:11px 14px;margin-bottom:11px;min-height:96px}',
    '.in-tip .ph{font-size:15px;font-weight:900;color:#9a3412}',
    '.in-lab{font-size:12.5px;font-weight:900;color:#64748b;margin:6px 0 4px}',
    '.in-row{display:flex;align-items:stretch;flex-wrap:wrap;gap:4px;min-height:84px;background:#f8fafc;border:2px solid #e2e8f0;border-radius:12px;padding:8px}',
    '.in-card{width:52px;height:70px;border-radius:10px;border:3px solid #cbd5e1;background:#fff;display:flex;align-items:center;',
    '  justify-content:center;font-size:24px;font-weight:900;color:#334155;user-select:none;-webkit-user-select:none}',
    '.in-card.new{border-color:#f97316;background:#fff7ed;color:#9a3412;cursor:grab;touch-action:none;box-shadow:0 3px 0 #fdba74}',
    '.in-card.new.held{outline:4px solid #22c55e;outline-offset:3px}',
    '.in-card.wait{color:#94a3b8;border-style:dashed}',
    '.in-card.moved{background:#ecfdf5;border-color:#34d399;animation:inSlide .5s}',
    '.in-card.just{border-color:#f97316;background:#fff7ed}',
    '@keyframes inSlide{from{transform:translateX(-14px)}to{transform:none}}',
    '.in-gap{width:14px;border-radius:7px;cursor:pointer;transition:.12s}',
    '.in-row.drop .in-gap{width:26px;background:#e0f2fe;border:2px dashed #7dd3fc}',
    '.in-gap.hot{background:#bbf7d0 !important;border-color:#22c55e !important;width:34px}',
    '.in-gap.no{background:#fecaca !important;border-color:#ef4444 !important}',
    '.in-ghost{position:fixed;z-index:9999;pointer-events:none;width:52px;height:70px;border-radius:10px;border:3px solid #f97316;',
    '  background:#fff7ed;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:900;color:#9a3412;opacity:.92}',
    '.in-cond{background:#0f172a;color:#e2e8f0;border-radius:11px;padding:9px 13px;font-size:13.5px;margin-top:10px}',
    '.in-cond .y{color:#86efac;font-weight:900}.in-cond .n{color:#94a3b8}',
    '.in-need span{display:inline-block;margin-right:12px;font-weight:700;color:#64748b}',
    '.in-need span.ok{color:#15803d}',
    '.in-msg{font-size:13.5px;line-height:1.85;padding:9px 12px;border-radius:9px;margin-top:10px}',
    '.in-msg.good{background:#dcfce7;color:#166534}.in-msg.bad{background:#fee2e2;color:#991b1b}.in-msg.info{background:#eff6ff;color:#1e3a8a}',
    '.in-sum{margin-top:12px;background:#f5f3ff;border:2px solid #c4b5fd;border-radius:12px;padding:11px 14px}',
    '.in-dir{margin-top:12px;background:#fff7ed;border:2px solid #fdba74;border-radius:12px;padding:11px 14px}',
    '.in-dir .q{font-weight:900;color:#9a3412;font-size:15px;margin-bottom:6px}',
    '.in-dir table{border-collapse:collapse;margin:8px 0;background:#fff}',
    '.in-dir td,.in-dir th{border:1px solid #fed7aa;padding:4px 10px;text-align:center;font-size:14px}',
    '.in-dir th{background:#ffedd5;color:#7c2d12}.in-dir td.t{font-weight:900;font-size:16px}.in-dir td.w{background:#dcfce7;color:#166534}',
    '.in-dir .cards{display:flex;gap:4px;flex-wrap:wrap;margin:6px 0}.in-dir .cards i{font-style:normal;font-weight:900;border:2px solid #cbd5e1;border-radius:7px;background:#fff;padding:3px 9px}',
    '.in-pick{background:#fff;color:#9a3412;border:2px solid #fb923c;border-radius:10px;padding:8px 14px;font:inherit;font-weight:800;cursor:pointer;margin:4px 6px 0 0}',
    '.in-pick:hover{background:#ffedd5}',
    '.in-next[disabled]{background:#cbd5e1;cursor:not-allowed}',
    '.in-next{background:#7c3aed;color:#fff;border:0;border-radius:10px;padding:9px 18px;font-size:14.5px;font-weight:800;cursor:pointer;font-family:inherit;margin-top:8px}',
    '.in-big .in-tip{font-size:14.5px;padding:14px 17px}',
    '.in-big .in-tip .ph{font-size:16.5px}',
    '.in-big .in-card{width:58px;height:78px;font-size:27px}',
    '.in-big .in-msg{font-size:15px;padding:12px 15px}',
    '@media (max-width:480px){.in-card,.in-big .in-card{width:44px;height:62px;font-size:21px}}'
  ].join('');
  function ensureStyle() {
    if (document.getElementById('in-style')) return;
    var s = document.createElement('style');
    s.id = 'in-style'; s.textContent = CSS;
    document.head.appendChild(s);
  }

  function mount(host, opts) {
    ensureStyle();
    opts = opts || {};
    var deck = opts.deck ? opts.deck.slice() : makeDeck(opts.n || 5);
    var hand = [], wrong = 0, seen = { big: false, end: false }, last = null;
    var held = false, passed = false, msg = { t: '拿原始資料的第 1 張（橘框）—— 手上還沒有牌，直接放進去。', c: 'info' };
    var done = function () { return !deck.length; };
    var UP = [2, 4, 6, 8, 10, 12], DOWN = UP.slice().reverse(), guess = null;

    host.className = 'in' + (opts.big ? ' in-big' : '');
    render();

    function condHtml() {
      if (!last) return '';
      var yn = function (v) { return v ? '<span class="y">✔ 就是它</span>' : '<span class="n">✘</span>'; };
      return '<div class="in-cond">上一張（' + last.x + '）從左邊開始往右找，停下來的原因：' +
        '遇到比 ' + last.x + ' 大的 ' + yn(last.why === 'big') + '　<b>或者</b>　看到底了都沒有 ' + yn(last.why === 'end') +
        '<br>⇒ 停在第 ' + (last.slot + 1) + ' 格，比了 ' + last.cmps + ' 次。</div>';
    }
    function needHtml() {
      return '<div class="in-need" style="margin-top:8px">' +
        '<span class="' + (seen.big ? 'ok' : '') + '">' + (seen.big ? '✅' : '⬜') + ' 停下來的原因①：遇到比自己大的</span>' +
        '<span class="' + (seen.end ? 'ok' : '') + '">' + (seen.end ? '✅' : '⬜') + ' 停下來的原因②：一路都沒有比自己大的（插在最後）</span></div>';
    }
    function render() {
      var gaps = function (k) { return '<div class="in-gap" data-gap="' + k + '"></div>'; };
      var handHtml = '';
      for (var i = 0; i <= hand.length; i++) {
        handHtml += gaps(i);
        if (i < hand.length) {
          var cls = 'in-card' + (last && i === last.slot ? ' just' : '') + (last && i > last.slot ? ' moved' : '');
          handHtml += '<div class="' + cls + '">' + hand[i] + '</div>';
        }
      }
      host.innerHTML =
        '<div class="in-tip">' + (done()
          ? '<div class="ph">✅ 牌拿完了，排好了！</div>每一張都是「拿一張、插進去」—— 已經排好的那幾張從來沒有重排過。'
          : '<div class="ph">🃏 拖牌插入：把橘框的新牌<b>拖進</b>手上的牌裡該去的縫</div>' +
            '規則：<b>從左往右</b>找，<b>遇到比自己大的就插在它前面</b>；一路都沒有，就插在<b>最後面</b>。' +
            '（拖不順：先點新牌、再點那一條縫）') + '</div>' +
        '<div class="in-lab">原始資料（還沒排的）</div>' +
        '<div class="in-row" id="in-deck">' + (deck.length ? deck.map(function (v, k) {
          return '<div class="in-card' + (k === 0 ? ' new' + (held ? ' held' : '') : ' wait') + '"' + (k === 0 ? ' id="in-new" role="button" tabindex="0"' : '') + '>' + v + '</div>';
        }).join('') : '<span style="color:#94a3b8;font-weight:700;align-self:center">（空了）</span>') + '</div>' +
        '<div class="in-lab">已排序資料（手上的牌）</div>' +
        '<div class="in-row' + (held ? ' drop' : '') + '" id="in-hand">' + handHtml + '</div>' +
        condHtml() + needHtml() +
        (msg ? '<div class="in-msg ' + msg.c + '" id="in-msg">' + msg.t + '</div>' : '') +
        (done() ? '<div class="in-sum">★ 插入排序每一輪只做一件事：<b>拿一張、找到位置、插進去</b>。' +
          '找位置的時候停下來有<b>兩種</b>情況 —— 遇到比自己大的，或一路找到底都沒有。' +
          '少想到其中一種，就會放錯地方，或一直找個不停。<br>拖錯 ' + wrong + ' 次。' +
          '</div>' + dirHtml() + '<div><button class="in-next" id="in-next"' + (guess == null ? ' disabled' : '') + '>' + (guess == null ? '先猜猜看上面那一題' : '看懂了，下一步 →') + '</button></div>' : '');
      bind();
    }
    /* 🔁 換個方向比比看：先猜，再把每一輪比幾次攤開 */
    function dirTable(cards) {
      var f = cmpsOf(cards, 'front'), b = cmpsOf(cards, 'back'), F = sum(f), K = sum(b);
      var row = function (t, a, s, win) { return '<tr><th>' + t + '</th>' + a.map(function (v) { return '<td>' + v + '</td>'; }).join('') + '<td class="t' + (win ? ' w' : '') + '">' + s + ' 次</td></tr>'; };
      return '<div class="cards">' + cards.map(function (v) { return '<i>' + v + '</i>'; }).join('') + '</div>' +
        '<div style="overflow-x:auto"><table><tr><th>拿到的新牌</th>' + cards.slice(1).map(function (v) { return '<th>' + v + '</th>'; }).join('') + '<th>一共</th></tr>' +
        row('從第一張往後比', f, F, F < K) + row('從最後一張往前比', b, K, K < F) + '</table></div>';
    }
    function dirHtml() {
      var q = '<div class="in-dir"><div class="q">🔁 換個方向比，次數會一樣嗎？</div>';
      if (guess == null) return q + '剛才找位置是<b>從第一張往後</b>比（課本的程式也是）。其實也可以<b>從最後一張往前</b>比，排出來一模一樣。' +
        '<div class="cards">' + UP.map(function (v) { return '<i>' + v + '</i>'; }).join('') + '</div>' +
        '這 6 張牌<b>本來就排好了</b>，照順序一張一張插。先猜：哪一種比的次數比較少？<br>' +
        '<button class="in-pick" data-dir="front">從第一張往後比</button><button class="in-pick" data-dir="back">從最後一張往前比</button>' +
        '<button class="in-pick" data-dir="same">一樣多</button></div>';
      return q + (guess === 'back' ? '✅ 猜對了！' : '👀 看看每一張新牌各比了幾次：') +
        '<div style="margin-top:6px"><b>① 本來就排好的牌</b></div>' + dirTable(UP) +
        '新牌都比手上的大：從最後一張比，<b>一次就知道放最後面</b>；從第一張比，要<b>一路比到底</b>。' +
        '<div style="margin-top:10px"><b>② 完全相反的牌</b></div>' + dirTable(DOWN) + '剛好顛倒過來。' +
        '<div style="margin-top:8px">★ 兩種都是插入排序，結果一樣，<b>次數要看從哪邊比</b>。等一下拼積木照課本，<b>從第一張往後</b>比；' +
        '排序實驗室和第 10 關算次數，用的是<b>從最後一張往前</b>，所以資料接近排好的時候特別快。</div></div>';
    }
    function say(t, c) { msg = { t: t, c: c || 'info' }; if (c === 'bad' && opts.onMiss) opts.onMiss(); }

    function drop(g) {
      if (passed || done() || g == null) return;
      var x = deck[0], c = slotOf(hand, x);
      if (g !== c) {
        wrong++;
        say('✋ ' + wrongMsg(hand, x, g), 'bad');
        render();
        var el = host.querySelector('[data-gap="' + g + '"]'); if (el) el.classList.add('no');
        return;
      }
      var r = { x: x, slot: c, len: hand.length, why: c < hand.length ? 'big' : 'end', cmps: c < hand.length ? c + 1 : hand.length };
      hand.splice(c, 0, x); deck.shift();
      if (r.len > 0) seen[r.why] = true;           // 第一張（手上沒牌）不算任何一種
      last = r;
      say(r.len === 0 ? '✅ 第一張直接放進去。接著拿下一張。'
        : r.why === 'big'
          ? '✅ 第 ' + (c + 1) + ' 張（' + hand[c + 1] + '）比 ' + x + ' 大 —— 停下來，插在它前面；它和後面的牌<b>往後讓一格</b>（綠色的）。'
          : '✅ 一路都沒有比 ' + x + ' 大的 —— 看到底了，<b>插在最後面</b>。', 'good');
      if (done() && !(seen.big && seen.end)) say(msg.t + '<br>⚠️ 兩種停下來的原因還沒都遇到 —— 再來一副牌。', 'info');
      if (done() && !(seen.big && seen.end)) { deck = makeDeck(opts.n || 5); hand = []; last = null; }
      render();
      var sm = done() && host.querySelector('.in-sum');      // 最後一題在下面，排完就帶過去
      if (sm && sm.scrollIntoView) { try { sm.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} }
    }

    /* ── 拖曳（純幾何：找最近的縫）或點一下 ── */
    var drag = null;
    function gapAt(x, y) {
      var best = null, bestD = Infinity;
      var hb = host.querySelector('#in-hand'), b = hb && hb.getBoundingClientRect();
      if (!b || !b.width || y < b.top - 30 || y > b.bottom + 30) return null;
      [].forEach.call(host.querySelectorAll('[data-gap]'), function (gEl) {
        var r = gEl.getBoundingClientRect(); if (!r.width && !r.height) return;
        var d = Math.abs(x - (r.left + r.right) / 2) + Math.abs(y - (r.top + r.bottom) / 2) * 0.3;
        if (d < bestD) { bestD = d; best = gEl; }
      });
      return best;
    }
    function hot(el) {
      [].forEach.call(host.querySelectorAll('.in-gap.hot'), function (x) { if (x !== el) x.classList.remove('hot'); });
      if (el) el.classList.add('hot');
    }
    function onDown(e) {
      if (passed || done()) return;
      drag = { x: e.clientX, y: e.clientY, moved: false, ghost: null };
      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onUp);
      document.addEventListener('pointercancel', onUp);
    }
    function onMove(e) {
      if (!drag) return;
      if (!drag.moved && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 6) return;
      if (!drag.moved) {
        drag.moved = true;
        var hb = host.querySelector('#in-hand'); if (hb) hb.classList.add('drop');   // 縫變寬，好放
        drag.ghost = document.createElement('div');
        drag.ghost.className = 'in-ghost'; drag.ghost.textContent = String(deck[0]);
        document.body.appendChild(drag.ghost);
      }
      drag.ghost.style.left = (e.clientX - 26) + 'px'; drag.ghost.style.top = (e.clientY - 35) + 'px';
      hot(gapAt(e.clientX, e.clientY));
    }
    function onUp(e) {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
      var d = drag; drag = null;
      if (!d) return;
      if (d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
      if (!d.moved) { held = !held; return render(); }
      held = false;
      var g = e.type === 'pointercancel' ? null : gapAt(e.clientX, e.clientY);
      if (g) drop(Number(g.getAttribute('data-gap')));
      else { say('新牌要放進<b>手上的牌</b>那一排的縫裡。', 'info'); render(); }
    }

    function bind() {
      var nw = host.querySelector('#in-new');
      if (nw) {
        nw.addEventListener('pointerdown', onDown);
        nw.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { held = !held; render(); } });
      }
      [].forEach.call(host.querySelectorAll('[data-gap]'), function (gEl) {
        gEl.addEventListener('click', function () {
          if (!held) { say('先點橘框的新牌（或直接把它拖過來），再點要插的那一條縫。', 'info'); return render(); }
          held = false;
          drop(Number(gEl.getAttribute('data-gap')));
        });
      });
      [].forEach.call(host.querySelectorAll('[data-dir]'), function (b) {
        b.addEventListener('click', function () {
          guess = b.getAttribute('data-dir'); render();
          var d = host.querySelector('.in-dir');
          if (d && d.scrollIntoView) { try { d.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} }
        });
      });
      var nx = host.querySelector('#in-next');
      if (nx) nx.addEventListener('click', function () {
        if (passed || !done() || guess == null) return;
        passed = true;
        if (opts.onPass) opts.onPass(badgeOf(wrong));
      });
    }

    return {
      destroy: function () { host.innerHTML = ''; },
      _drop: drop,
      _state: function () { return { deck: deck.slice(), hand: hand.slice(), wrong: wrong, seen: Object.assign({}, seen), done: done(), passed: passed, msg: msg && msg.t }; }
    };
  }

  var RULE = '插入排序找位置：從左往右，遇到比自己大的就插在它前面；一路都沒有就插在最後 —— 停下來的條件有兩種。';

  function goal(lab) {
    var n = (lab && lab.n) || 5;
    return {
      why: '課本的理牌方法二：拿一張新牌，<b>直接插進</b>已經排好的牌裡。這一步親手插，' +
           '而且每一張都想一想：它是<b>為什麼</b>停下來的。',
      pass: '把 <b>' + n + ' 張</b>牌一張一張<b>拖進</b>對的縫，排好；而且兩種停下來的原因（遇到比自己大的、插在最後）<b>都要遇過</b>。最後猜一題：換個方向比，次數會不會一樣。'
    };
  }

  global.INSERTLAB = {
    STAY: true, vary: function () { return { n: 5 + Math.floor(Math.random() * 2), seed: Math.random() }; },
    goal: goal,
    VERSION: VERSION,
    RULE: RULE,
    INFO: { insert: { icon: '🃏', name: '拖牌插入', rule: RULE } },
    mount: mount,
    _slotOf: slotOf,
    _roundsOf: roundsOf,
    _makeDeck: makeDeck,
    _wrongMsg: wrongMsg,
    _badgeOf: badgeOf,
    _cmpsOf: cmpsOf
  };
})(typeof window !== 'undefined' ? window : this);
