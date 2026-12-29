/* =====================================================================
   中控面板：暖身＋三個檢核（11502 5016B 第四節：搖桿 × LED 矩陣）
   ---------------------------------------------------------------------
   ★ 老師 2026-12-17：下學期四節＝兩個輸入 × 兩個輸出；這是第四個組合。
     接第二節（矩陣座標從 0 開始）＋第三節（推著才動、走到盡頭停住）—— 從一維變成二維。
   ★★ 骨架同上學期：**先講你認為會怎樣 → 再執行 → 說對了才算**（引擎 shared/labkit.js）。
   ★ 畫面上的搖桿用 camlab.js 的 JOYPAD（要先載入 camlab.js）。

   矩陣當成家裡的平面圖：左上 客廳、右上 廚房、左下 臥室、右下 浴室（各 4×4）。

   暖身（PANELWARM）：
     ① 兩個方向　親手斜著推（左右、上下兩個判斷同時亮）→ 斜推時幾個「如果」成立？
     ② y 往下才變大　游標在 (a, b)，往某個方向推一圈 → 點出新位置（連對兩題）
     ③ 走到邊邊　游標在邊上，再往外推一圈會怎樣？（連對兩題）

   檢核（PANELLAB）：
     A 能預測　從 (a, b) 出發，照一串推法跑完 → 游標在哪（會撞到邊）
     B 能解釋　「而且 x < 8」⇒ 游標跑到 x＝8，矩陣上看不到（消失）
     C 能調整　只能在某一個房間裡移動：自己填四個邊界
   ===================================================================== */
(function (global) {
  'use strict';

  var LEFT = 300, RIGHT = 700, START = 3;
  var ROOMS = [
    { key: 'living', name: '客廳', x0: 0, x1: 3, y0: 0, y1: 3, tint: '#1e3a8a' },
    { key: 'kitchen', name: '廚房', x0: 4, x1: 7, y0: 0, y1: 3, tint: '#14532d' },
    { key: 'bed', name: '臥室', x0: 0, x1: 3, y0: 4, y1: 7, tint: '#581c87' },
    { key: 'bath', name: '浴室', x0: 4, x1: 7, y0: 4, y1: 7, tint: '#134e4a' }
  ];
  var DIRS = {
    left: { n: '往左', dx: -1, dy: 0, X: 100, Y: 512 }, right: { n: '往右', dx: 1, dy: 0, X: 900, Y: 512 },
    up: { n: '往上', dx: 0, dy: -1, X: 512, Y: 100 }, down: { n: '往下', dx: 0, dy: 1, X: 512, Y: 900 },
    ul: { n: '往左上（斜）', dx: -1, dy: -1, X: 100, Y: 100 }, ur: { n: '往右上（斜）', dx: 1, dy: -1, X: 900, Y: 100 },
    dl: { n: '往左下（斜）', dx: -1, dy: 1, X: 100, Y: 900 }, dr: { n: '往右下（斜）', dx: 1, dy: 1, X: 900, Y: 900 }
  };

  function LK() {
    if (!global.LABKIT) throw new Error('panellab 需要 shared/labkit.js（請先載入它）');
    return global.LABKIT;
  }
  function rngFrom(seed) { return global.ULTRALAB && global.ULTRALAB.rngFrom ? global.ULTRALAB.rngFrom(seed) : Math.random; }
  function ri(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }
  function shuffle(list, rng) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /** 程式跑一圈。b：四個邊界 { x0, x1, y0, y1 }（預設 0～7；B 的錯誤寫法給 x1: 8 之類）。 */
  function step(cx, cy, X, Y, b) {
    b = b || {};
    var x0 = b.x0 == null ? 0 : b.x0, x1 = b.x1 == null ? 7 : b.x1, y0 = b.y0 == null ? 0 : b.y0, y1 = b.y1 == null ? 7 : b.y1;
    if (X < LEFT && cx > x0) cx -= 1;
    if (X > RIGHT && cx < x1) cx += 1;
    if (Y < LEFT && cy > y0) cy -= 1;
    if (Y > RIGHT && cy < y1) cy += 1;
    return { x: cx, y: cy };
  }
  function roomOf(x, y) {
    if (x < 0 || x > 7 || y < 0 || y > 7) return '（矩陣外面）';
    for (var i = 0; i < ROOMS.length; i++) { var r = ROOMS[i]; if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return r.name; }
    return '';
  }

  var CSS = '' +
  '.pn-wrap{display:flex;justify-content:center;margin:10px 0}' +
  '.pn-mx{display:inline-grid;grid-template-columns:auto repeat(8,24px);gap:3px;padding:8px;background:#111;border-radius:10px;border:2px solid #334155}' +
  '.pn-cell{width:24px;height:24px;border-radius:50%;border:none;padding:0;display:block}' +
  '.pn-cell.on{background:#ef4444 !important;box-shadow:0 0 9px rgba(239,68,68,.95)}' +
  '.pn-cell.ghost{outline:2px dashed #fde047;outline-offset:1px}' +
  'button.pn-cell{cursor:pointer}button.pn-cell:hover{outline:2px solid #fca5a5}' +
  '.pn-lab{font-size:11px;font-weight:900;color:#94a3b8;text-align:center;align-self:center}' +
  '.pn-rooms{display:grid;grid-template-columns:1fr 1fr;font-size:12px;font-weight:900;color:#64748b;text-align:center;margin-top:4px}' +
  '.pn-in{font-size:20px;font-weight:900;width:70px;padding:8px 10px;border:2px solid #cbd5e1;border-radius:12px;text-align:center}' +
  '.pn-judge{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:6px 0}' +
  '.pn-judge span{padding:6px 12px;border-radius:999px;border:2px solid #e2e8f0;font-weight:900;font-size:13px;color:#94a3b8}' +
  '.pn-judge span.on{border-color:#16a34a;background:#dcfce7;color:#166534}';
  function ensureCss() {
    LK().ensureCss();
    if (global.JOYPAD && global.JOYPAD.ensureCss) global.JOYPAD.ensureCss();
    if (document.getElementById('panellab-css')) return;
    var st = document.createElement('style');
    st.id = 'panellab-css'; st.textContent = CSS;
    document.head.appendChild(st);
  }
  /** 平面圖矩陣：四個房間不同底色；游標亮紅。o: { click, ghost:[x,y], labels（預設有） } */
  function panelHtml(cx, cy, o) {
    o = o || {};
    var out = '<span></span>';
    for (var i = 0; i < 8; i++) out += '<span class="pn-lab">' + i + '</span>';
    for (var y = 0; y < 8; y++) {
      out += '<span class="pn-lab" style="padding-right:4px">' + y + '</span>';
      for (var x = 0; x < 8; x++) {
        var room = ROOMS.filter(function (r) { return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1; })[0];
        var cls = 'pn-cell' + (x === cx && y === cy ? ' on' : '') + (o.ghost && o.ghost[0] === x && o.ghost[1] === y ? ' ghost' : '');
        var style = 'background:' + room.tint;
        out += o.click
          ? '<button class="' + cls + '" style="' + style + '" data-x="' + x + '" data-y="' + y + '" aria-label="(' + x + ', ' + y + ')"></button>'
          : '<span class="' + cls + '" style="' + style + '"></span>';
      }
    }
    return '<div class="pn-wrap"><div><div class="pn-mx">' + out + '</div>' +
      '<div class="pn-rooms"><span>客廳 ↖</span><span>↗ 廚房</span><span>臥室 ↙</span><span>↘ 浴室</span></div></div></div>';
  }

  /* ═══ 暖身 ═══════════════════════════════════════════ */
  function caseMove(rng, prev) {
    var keys = ['left', 'right', 'up', 'down', 'up', 'down', 'ul', 'dr'];
    for (var g = 0; g < 40; g++) {
      var d = keys[ri(rng, 0, keys.length - 1)], x = ri(rng, 1, 6), y = ri(rng, 1, 6);
      var c = { x: x, y: y, d: d, to: step(x, y, DIRS[d].X, DIRS[d].Y) };
      if (!prev || prev.x !== x || prev.y !== y || prev.d !== d) return c;
    }
    return { x: 2, y: 5, d: 'up', to: { x: 2, y: 4 } };
  }
  function caseEdge(rng, prev) {
    for (var g = 0; g < 40; g++) {
      var d = ['left', 'right', 'up', 'down'][ri(rng, 0, 3)], D = DIRS[d], x = ri(rng, 0, 7), y = ri(rng, 0, 7);
      if (rng() < 0.75) { if (D.dx) x = D.dx > 0 ? 7 : 0; if (D.dy) y = D.dy > 0 ? 7 : 0; }
      var to = step(x, y, D.X, D.Y), c = { x: x, y: y, d: d, to: to, stay: to.x === x && to.y === y };
      if (!prev || prev.x !== x || prev.y !== y || prev.d !== d) return c;
    }
    return { x: 7, y: 3, d: 'right', to: { x: 7, y: 3 }, stay: true };
  }

  function warmMount(el, opts) {
    opts = opts || {};
    ensureCss();
    var md = LK().md, esc = LK().esc;
    var rng = rngFrom(opts.seed);
    var node = 1, tries = { 1: 0, 2: 0, 3: 0 }, diag = false, mv = caseMove(rng, null), edge = caseEdge(rng, null), streak = 0, joy = null;
    var Q1 = { q: '往**右下**斜著推，程式裡管左右、管上下的「如果」，有幾個成立？',
               opts: shuffle([{ k: 'two', t: '兩個都成立：x 加 1，y 也加 1', ok: true }, { k: 'one', t: '只有一個（程式一次只能做一件事）' }, { k: 'none', t: '一個都不成立（斜的不算推）' }], rng) };
    function steps() { return LK().tabsHtml([1, 2, 3], { 1: '① 兩個方向', 2: '② y 往下才變大', 3: '③ 走到邊邊' }, node, { 1: node > 1, 2: node > 2, 3: false }); }
    function judgeHtml(v) {
      var lr = v.x < LEFT ? '往左' : (v.x > RIGHT ? '往右' : ''), ud = v.y < LEFT ? '往上' : (v.y > RIGHT ? '往下' : '');
      return '<div class="pn-judge" id="pn-judge"><span class="' + (lr ? 'on' : '') + '">左右判斷：' + (lr || '沒推') + '</span>' +
             '<span class="' + (ud ? 'on' : '') + '">上下判斷：' + (ud || '沒推') + '</span></div>';
    }
    function draw(msg, cls) {
      var body;
      if (node === 1) {
        body = '<div class="dl-ask">🕹️ 這一次搖桿兩個方向都要用：<b>左右（X 軸）管 x、上下（Y 軸）管 y</b>，程式<b>分開判斷</b>。' +
          '<br><span class="dl-note">親手試：<b>斜著推</b>，讓下面兩個判斷<b>同時亮起來</b>。</span></div>' +
          '<div id="pn-joy"></div>' + judgeHtml({ x: 512, y: 512 }) +
          (diag ? '<div class="dl-ask">' + md(Q1.q) + '</div>' + Q1.opts.map(function (o) { return '<button class="dl-opt" data-q1="' + o.k + '">' + esc(o.t) + '</button>'; }).join('')
                : '<div class="dl-note">兩個判斷同時亮過之後，題目才會出現。（方向鈕也有斜的）</div>');
      } else if (node === 2) {
        body = '<div class="dl-ask">游標在 <b>(' + mv.x + ', ' + mv.y + ')</b>。搖桿' + DIRS[mv.d].n + '推，程式跑<b>一圈</b>。' +
          '<br>⚠️ 先講：游標會到哪一格？<b>點那一格</b>。<span class="dl-note">（y 從最上面的 0 往下數；連對兩題 —— 現在 ' + streak + ' 題）</span></div>' +
          panelHtml(mv.x, mv.y, { click: true });
      } else {
        var opts3 = shuffle([
          { k: 'stay', t: '停在原地 (' + edge.x + ', ' + edge.y + ')' },
          { k: 'move', t: '走一格到 (' + (edge.x + DIRS[edge.d].dx) + ', ' + (edge.y + DIRS[edge.d].dy) + ')' }
        ], rng);
        body = '<div class="dl-ask">程式寫的是「<span style="font-family:monospace">而且 x &lt; 7</span>」「<span style="font-family:monospace">而且 x &gt; 0</span>」（y 也一樣）。' +
          '<br>游標在 <b>(' + edge.x + ', ' + edge.y + ')</b>，搖桿' + DIRS[edge.d].n + '推，跑一圈。⚠️ 先講：游標會？' +
          '<span class="dl-note">（連對兩題 —— 現在 ' + streak + ' 題）</span></div>' + panelHtml(edge.x, edge.y) +
          opts3.map(function (o) { return '<button class="dl-opt" data-q3="' + o.k + '">' + esc(o.t) + '</button>'; }).join('');
      }
      el.innerHTML = '<div class="dl-wrap">' + steps() + body + (msg ? '<div class="dl-msg ' + (cls || 'bad') + '">' + md(msg) + '</div>' : '') + '</div>';
      var h = el.querySelector('#pn-joy');
      if (h && global.JOYPAD) {
        joy = global.JOYPAD.mount(h, { axes: 'xy', button: false, rng: rng, onChange: function (v) {
          var j = el.querySelector('#pn-judge'); if (j) j.outerHTML = judgeHtml(v);
          if (!diag && (v.x < LEFT || v.x > RIGHT) && (v.y < LEFT || v.y > RIGHT)) { diag = true; setTimeout(function () { draw('👍 兩個判斷同時成立了 —— 這就是斜著走。', 'good'); }, 0); }
        } });
      }
      bind();
    }
    function doQ1(k) {
      tries[1]++;
      var o = Q1.opts.filter(function (x) { return x.k === k; })[0];
      if (o && o.ok) { streak = 0; node = 2; return draw('✅ 管左右的、管上下的是**兩組分開的「如果」**，同一圈都成立 ⇒ x、y 各動一格，游標走斜線。', 'good'); }
      Q1.opts = shuffle(Q1.opts, rng);
      draw('不對。剛才斜著推的時候，下面兩個判斷是不是**同時亮**？每一個亮著的判斷，都代表它那一行「如果」成立。再選一次。', 'bad');
    }
    function tap(x, y) {
      if (node !== 2) return;
      tries[2]++;
      var old = mv; mv = caseMove(rng, mv);
      if (x === old.to.x && y === old.to.y) {
        streak++;
        if (streak >= 2) { streak = 0; node = 3; return draw('✅ 對了：(' + old.to.x + ', ' + old.to.y + ')。', 'good'); }
        return draw('✅ 對了：(' + old.to.x + ', ' + old.to.y + ')。再一題。', 'good');
      }
      streak = 0;
      var D = DIRS[old.d];
      var why = (D.dy && y === old.y - D.dy && x === old.to.x) ? '⚠️ 上下**反了**：y 從最上面 0 開始往下數，往上走 y 要**變小**。' : '';
      draw('不對：從 (' + old.x + ', ' + old.y + ') ' + D.n + '一格是 **(' + old.to.x + ', ' + old.to.y + ')**。' + why + '　**換一題**（連對要重新算）。', 'bad');
    }
    function doQ3(k) {
      tries[3]++;
      var old = edge; edge = caseEdge(rng, edge);
      if ((k === 'stay') === old.stay) {
        streak++;
        if (streak >= 2) {
          el.innerHTML = '<div class="dl-wrap">' + LK().tabsHtml([1, 2, 3], { 1: '① 兩個方向', 2: '② y 往下才變大', 3: '③ 走到邊邊' }, 0, { 1: true, 2: true, 3: true }) +
            '<div class="dl-msg good">' + md('🎉 暖身完成：左右、上下分開判斷（斜推兩個都成立）、y 往下才變大、走到 0 或 7 就停住。') + '</div></div>';
          if (typeof opts.onDone === 'function') opts.onDone({ tries: tries });
          return;
        }
        return draw('✅ 對了。再一題。', 'good');
      }
      streak = 0;
      draw('不對：' + (old.stay ? '游標已經在邊上，「而且」那一半不成立 ⇒ **停在原地**。' : '還沒到邊，可以再走一格 ⇒ (' + old.to.x + ', ' + old.to.y + ')。') + '　**換一題**（連對要重新算）。', 'bad');
    }
    function bind() {
      el.querySelectorAll('[data-q1]').forEach(function (b) { b.addEventListener('click', function () { doQ1(b.getAttribute('data-q1')); }); });
      el.querySelectorAll('button.pn-cell').forEach(function (b) { b.addEventListener('click', function () { tap(Number(b.getAttribute('data-x')), Number(b.getAttribute('data-y'))); }); });
      el.querySelectorAll('[data-q3]').forEach(function (b) { b.addEventListener('click', function () { doQ3(b.getAttribute('data-q3')); }); });
    }
    draw('', '');
    return { node: function () { return node; }, tries: function () { return tries; }, joy: function () { return joy; },
             mv: function () { return mv; }, edge: function () { return edge; }, tap: tap };
  }

  /* ═══ 檢核 ═══════════════════════════════════════════ */
  /* ── A：從 (a, b) 出發，照一串推法跑完 → 在哪？ ★ 一定會撞到邊 */
  function caseA(rng, prev) {
    var keys = Object.keys(DIRS);
    for (var g = 0; g < 40; g++) {
      var x = ri(rng, 0, 7), y = ri(rng, 0, 7), seq = [], cx = x, cy = y, hit = false;
      for (var k = 0; k < 2; k++) {
        var d = keys[ri(rng, 0, keys.length - 1)], n = ri(rng, 2, 5);
        seq.push({ d: d, n: n });
        for (var i = 0; i < n; i++) {
          var p = step(cx, cy, DIRS[d].X, DIRS[d].Y);
          if (p.x === cx + DIRS[d].dx && p.y === cy + DIRS[d].dy) { /* 走成了 */ } else hit = true;
          cx = p.x; cy = p.y;
        }
      }
      if (!hit && rng() < 0.7) continue;                          // ★ 大部分的題目要撞到邊
      var c = { x: x, y: y, seq: seq, to: { x: cx, y: cy } };
      if (!prev || prev.x !== x || prev.y !== y) return c;
    }
    return { x: 6, y: 1, seq: [{ d: 'ur', n: 3 }, { d: 'down', n: 2 }], to: { x: 7, y: 2 } };
  }
  function seqText(c) { return c.seq.map(function (s) { return DIRS[s.d].n + '推 ' + s.n + ' 圈'; }).join('，再'); }

  /* ── B：「而且 x < 8」── */
  var CASES_B = [
    { key: 'panel', thing: '中控面板',
      code: '如果 左右 &gt; 700 而且 x &lt; <b>8</b> 則 x 改變 1',
      symptom: '游標往右推到最右邊之後，再推一下 —— **游標整個不見了**，要往左推一下才又出現。',
      fixes: [
        { key: 'seven', good: true, text: '把「x < 8」改成「x < 7」',
          after: '推到 x＝7（最右邊那一格）就停住，再怎麼推都看得到游標。' },
        { key: 'clear', good: false, text: '拿掉「LED 矩陣 全部清除」',
          after: '游標走過的地方全部留著亮，畫面亂成一片 —— 而且推到最右邊還是一樣會不見。' },
        { key: 'big', good: false, text: '換一片 16×16 的矩陣',
          after: '游標看得到了，可是它走進平面圖外面「沒有房間」的地方 —— 問題在條件裡那個 8，不在矩陣大小。' }
      ] },
    { key: 'menu', thing: '販賣機選單',
      code: '如果 上下 &gt; 700 而且 y &lt; <b>8</b> 則 y 改變 1',
      symptom: '選單只有 8 格（y＝0～7）。往下一直推，選擇框**跑到第 9 格（看不到）**，按下去還買到一個不存在的飲料。',
      fixes: [
        { key: 'seven', good: true, text: '把「y < 8」改成「y < 7」',
          after: '選到最下面那一格（y＝7）就停住，不會跑出選單。' },
        { key: 'eight', good: false, text: '在販賣機裡多放一種飲料',
          after: '第 9 格有東西了，可是選擇框照樣停在選單外面看不到的地方 —— 問題在條件裡那個 8，不在飲料。' },
        { key: 'wait', good: false, text: '把等待改長一點，讓人來得及放手',
          after: '只是比較不容易推過頭；有人多推一下就一樣跑出去。' }
      ] },
    { key: 'game', thing: '小遊戲的角色',
      code: '如果 上下 &lt; 300 而且 y &gt; <b>−1</b> 則 y 改變 −1',
      symptom: '角色往上走到最上面那一排之後再推一下，**角色消失了**（y 變成 −1）。',
      fixes: [
        { key: 'seven', good: true, text: '把「y > −1」改成「y > 0」',
          after: '走到最上面那一排（y＝0）就停住，角色一直看得到。' },
        { key: 'abs', good: false, text: '把角色畫大一點',
          after: '畫得再大，y＝−1 那一排還是在矩陣外面 —— 看不到就是看不到。' },
        { key: 'up', good: false, text: '把「改變 −1」改成「改變 1」',
          after: '⚠️ 往上推角色反而往下走 —— 方向整個反過來，而且推到最下面又會出去。' }
      ] }
  ];
  function caseB(rng, prev) { return LK().pick(rng, CASES_B, prev); }
  var SAY = {
    need: [
      { name: '最邊邊那一格是 7（或 0），矩陣只有 0～7',
        any: ['7', '七', '0', '最右', '最後一格', '最大', '最上', '最邊', '只有'] },
      { name: '寫成 < 8 會跑到 8（矩陣外面），看不到',
        any: ['8', '八', '超出', '外面', '不見', '消失', '看不到', '沒有第', '跑出', '−1', '-1'] }
    ],
    min: 8, full: 1,
    /* ⚠️ 提示不可以含上面任何一個關鍵字（測試會擋） */
    hints: [
      '回想剛才的執行結果：游標已經走到不能再往前的那一格時，再推一下，它跑去哪裡了？',
      '句型：「矩陣右邊盡頭那一格是 x 等於＿＿＿。寫成 x 小於＿＿＿的話，游標在那一格時條件還是成立，就會＿＿＿＿。」',
      '想想號碼牌：從零號開始發，一共發了 N 張，排在尾巴的那一張是幾號？「小於」後面那個數字，代表「還能再走一格」還是「不能再走」？'
    ]
  };
  function saySpec(c) {
    c = c || CASES_B[0];
    var good = c.fixes.filter(function (f) { return f.good; })[0] || {};
    return { need: SAY.need, full: SAY.full, min: SAY.min, hints: SAY.hints,
             q: '為什麼要寫「x < 7」，不能寫「x < 8」？',
             src: ['為什麼要寫「x < 7」，不能寫「x < 8」', good.text || '', good.after || '', c.symptom] };
  }
  function judgeSay(text, c) { return LK().judgeSay(text, saySpec(c)); }
  function reviewSay(text, res, opts, c) {
    var spec = saySpec(c);
    return LK().reviewSay(text, res, { student: opts && opts.student, unit: '5016b2-u4-B', q: spec.q, spec: spec });
  }

  /* ── C：游標只能在一個房間裡走 ── */
  var GOALS = ROOMS.map(function (r) {
    return { key: r.key, room: r.name, want: [r.x0, r.x1, r.y0, r.y1],
             text: '這一台面板只管**' + r.name + '**：游標只能在' + r.name + '那 4×4 格裡移動（x ' + r.x0 + '～' + r.x1 + '、y ' + r.y0 + '～' + r.y1 + '）' };
  });
  function caseC(rng, prev) { return LK().pick(rng, GOALS, prev); }
  function judgeC(vals, c) {
    var v = vals.map(function (x) { return String(x == null ? '' : x).trim(); });
    if (v.some(function (x) { return x === '' || !isFinite(Number(x)); })) return { ok: false, how: 'bad' };
    var n = v.map(Number), w = c.want;
    if (n.every(function (x, i) { return x === w[i]; })) return { ok: true, how: 'fit' };
    if (n[1] === w[1] + 1 || n[3] === w[3] + 1 || n[0] === w[0] - 1 || n[2] === w[2] - 1) return { ok: false, how: 'off' };
    if (n[0] === w[1] && n[1] === w[0]) return { ok: false, how: 'swapx' };
    if (n[2] === w[3] && n[3] === w[2]) return { ok: false, how: 'swapy' };
    if (n[0] === w[2] && n[1] === w[3] && n[2] === w[0] && n[3] === w[1]) return { ok: false, how: 'xy' };
    return { ok: false, how: 'num' };
  }
  function sayC(r, c) {
    if (r.how === 'fit') return '✅ 對了 —— 游標只會在' + c.room + '裡走。';
    if (r.how === 'off') return '⛔ 差一格。「而且 x < ' + c.want[1] + '」的意思是：x 還**小於** ' + c.want[1] + ' 才往右走 —— 走到剛好 ' + c.want[1] + ' 就停。直接填邊邊那一格的號碼就好。';
    if (r.how === 'swapx') return '⛔ x 的兩格**對調**了：往左那一行擋的是「最左」（小的數字）。';
    if (r.how === 'swapy') return '⛔ y 的兩格**對調**了：往上那一行擋的是「最上」（小的數字，y 從上面的 0 開始）。';
    if (r.how === 'xy') return '⛔ x 和 y **搞反**了：x 管左右、y 管上下。';
    return '⛔ 數字和' + c.room + '的範圍不一樣。先在平面圖上找' + c.room + '：最左、最右是 x 幾？最上、最下是 y 幾？';
  }

  function chkMount(el, opts) {
    opts = opts || {};
    ensureCss();
    var esc = LK().esc, md = LK().md;
    var rng = rngFrom(opts.seed);
    var st = 'A', done = { A: false, B: false, C: false }, tries = { A: 0, B: 0, C: 0 };
    var aCase = caseA(rng, null), bCase = caseB(rng, null), cCase = caseC(rng, null);
    var bPicked = false, bFix = null, sayText = '', sayBusy = false, sayFails = 0;
    function tabs() { return LK().tabsHtml(['A', 'B', 'C'], { A: 'A 游標走到哪', B: 'B 為什麼是 < 7', C: 'C 只在一個房間' }, st, done); }
    function view(inner, msg, cls) {
      el.innerHTML = '<div class="dl-wrap">' + tabs() + inner + (msg ? '<div class="dl-msg ' + (cls || 'bad') + '">' + md(msg) + '</div>' : '') + '</div>';
      bind();
    }
    function viewA(msg, cls, old) {
      view('<div class="dl-ask">游標在 <b>(' + aCase.x + ', ' + aCase.y + ')</b>。搖桿' + esc(seqText(aCase)) + '。<br>' +
        '<span class="dl-note">每一圈：左右、上下各自判斷，走一格；x、y 都只能在 0～7。</span><br>⚠️ 先講：游標最後在哪？</div>' +
        panelHtml(old ? old.to.x : aCase.x, old ? old.to.y : aCase.y) +
        (old ? '<div class="dl-note" style="text-align:center">📌 圖上是剛才那一題的結果：(' + old.to.x + ', ' + old.to.y + ')</div>' : '') +
        '<div class="dl-row" style="font-weight:900;font-size:18px">( <input class="pn-in" id="pn-x" inputmode="numeric" placeholder="x"> , ' +
        '<input class="pn-in" id="pn-y" inputmode="numeric" placeholder="y"> ) <button class="dl-go" id="pn-runA">送出並執行</button></div>', msg, cls);
    }
    function doA() {
      tries.A++;
      var x = String((el.querySelector('#pn-x') || {}).value || '').trim(), y = String((el.querySelector('#pn-y') || {}).value || '').trim();
      if (x !== '' && y !== '' && Number(x) === aCase.to.x && Number(y) === aCase.to.y) {
        done.A = true; st = 'B'; return viewB('✅ A 完成：游標停在 (' + aCase.to.x + ', ' + aCase.to.y + ')。', 'good');
      }
      var old = aCase; aCase = caseA(rng, old);
      var out = (Number(x) > 7 || Number(y) > 7 || Number(x) < 0 || Number(y) < 0) ? '⚠️ 游標**走不出 0～7** —— 走到邊邊，「而且」那一半就不成立了。' : '一圈一圈走：斜著推的時候 x、y 同時動；走到邊邊那一個方向就停住，另一個方向照走。';
      viewA('執行結果：**(' + old.to.x + ', ' + old.to.y + ')**。' + out + '　**換一題**再試一次。', 'bad', old);
    }
    function goodFix() { return bCase.fixes.filter(function (f) { return f.good; })[0]; }
    function viewB(msg, cls) {
      var head = '<div class="dl-ask">下面這個<b>' + esc(bCase.thing) + '</b>的邊界寫錯了：<br>' +
        '<span style="font-family:monospace;font-size:14px">' + bCase.code + '</span><br>' + md(bCase.symptom) + '　你會怎麼修？</div>';
      if (bFix) {
        return view(head + '<div class="dl-note">你選的是：<b>' + esc(bFix.text) + '</b></div>' +
          '<div class="dl-ask" style="margin-top:14px">⚠️ 先講：<b>改完之後會看到什麼？</b></div>' +
          shuffle(bCase.fixes, rng).map(function (f) { return '<button class="dl-opt" data-pred="' + f.key + '">' + esc(f.after) + '</button>'; }).join(''), msg, cls);
      }
      view(head + (bPicked
        ? '<div class="dl-note">✅ 你選的是：<b>' + esc(goodFix().text) + '</b></div>' +
          LK().sayHtml({ q: saySpec(bCase).q, text: sayText, busy: sayBusy, hints: saySpec(bCase).hints, fails: sayFails })
        : shuffle(bCase.fixes, rng).map(function (f) { return '<button class="dl-opt" data-fix="' + f.key + '">' + esc(f.text) + '</button>'; }).join('')), msg, cls);
    }
    function doB(key) { tries.B++; bFix = bCase.fixes.filter(function (x) { return x.key === key; })[0] || null; viewB('', ''); }
    function doPred(key) {
      var f = bFix, predOk = key === f.key;
      bFix = null;
      if (f.good && predOk) { bPicked = true; return viewB('✅ 你不但修對了，也**說得出**會發生什麼。　**最後一步**：說說看為什麼。', 'good'); }
      var msg = '執行結果：' + f.after + (predOk ? '' : '　⚠️ 你猜的不是這個 —— **先想清楚再按**。');
      bCase = caseB(rng, bCase);
      viewB(msg + '　**換一個東西**試試看。', 'bad');
    }
    function doSay() {
      var box = el.querySelector('#dl-say');
      sayText = box ? box.value : '';
      var res = judgeSay(sayText, bCase);
      if (res.level !== 'none') return passB(res);
      sayBusy = true; viewB('', 'bad');
      reviewSay(sayText, res, opts, bCase).then(function (r2) {
        sayBusy = false;
        if (r2.level !== 'none') return passB(r2);
        sayFails++;
        viewB('⚠️ ' + (res.why || '') + '　再想一次：游標已經在最邊邊那一格時，條件還成立嗎？成立的話它會去哪裡？', 'bad');
      });
    }
    function passB(res) {
      done.B = true; st = 'C';
      if (typeof opts.onSay === 'function') opts.onSay(sayText, res);
      viewC('✅ B 完成：' + (res.why || '你說得出邊界為什麼要寫對。'), 'good');
    }
    function viewC(msg, cls) {
      var row = function (dir, v, op, id, ph, d) {
        return '<div class="dl-row" style="font-family:monospace;font-weight:900">如果 ' + dir + ' 而且 ' + v + ' ' + op + ' <input class="pn-in" id="' + id + '" placeholder="' + ph + '"> 則 ' + v + ' 改變 ' + d + '</div>';
      };
      view('<div class="dl-ask">🎚️ 目標：' + md(cCase.text) + '<br><span class="dl-note">四格都要自己填（填邊邊那一格的號碼）。</span></div>' +
        panelHtml(-1, -1) +
        row('左右 &lt; 300', 'x', '&gt;', 'pn-x0', '最左', '−1') + row('左右 &gt; 700', 'x', '&lt;', 'pn-x1', '最右', '1') +
        row('上下 &lt; 300', 'y', '&gt;', 'pn-y0', '最上', '−1') + row('上下 &gt; 700', 'y', '&lt;', 'pn-y1', '最下', '1') +
        '<div class="dl-row"><button class="dl-go" id="pn-runC">送出並執行</button></div>', msg, cls);
    }
    function doC() {
      tries.C++;
      var q = function (id) { return (el.querySelector(id) || {}).value; };
      var r = judgeC([q('#pn-x0'), q('#pn-x1'), q('#pn-y0'), q('#pn-y1')], cCase);
      if (!r.ok) return LK().keep(el, function () { viewC(sayC(r, cCase), 'bad'); });
      done.C = true;
      el.innerHTML = '<div class="dl-wrap">' + tabs() + '<div class="dl-msg good">' + md(
        '🎉 三個檢核都完成了！\n你證明了三件事：**算得出**游標推幾圈會走到哪（包括斜推、撞到邊）、' +
        '**說得出**邊界為什麼是 < 7、**自己設得出**只在一個房間裡走的四個邊界。').replace(/\n/g, '<br>') + '</div></div>';
      if (typeof opts.onDone === 'function') opts.onDone({ tries: tries });
    }
    function bind() {
      var a = el.querySelector('#pn-runA'); if (a) a.addEventListener('click', doA);
      var c = el.querySelector('#pn-runC'); if (c) c.addEventListener('click', doC);
      var s = el.querySelector('#dl-runB'); if (s) s.addEventListener('click', doSay);
      var t = el.querySelector('#dl-say'); if (t) t.addEventListener('input', function () { sayText = t.value; });
      el.querySelectorAll('[data-fix]').forEach(function (b) { b.addEventListener('click', function () { doB(b.getAttribute('data-fix')); }); });
      el.querySelectorAll('[data-pred]').forEach(function (b) { b.addEventListener('click', function () { doPred(b.getAttribute('data-pred')); }); });
    }
    viewA('', '');
    return { step: function () { return st; }, tries: function () { return tries; }, say: function () { return sayText; },
             aCase: function () { return aCase; }, bCase: function () { return bCase; }, cCase: function () { return cCase; }, bFix: function () { return bFix; } };
  }

  var common = { LEFT: LEFT, RIGHT: RIGHT, START: START, ROOMS: ROOMS, DIRS: DIRS, step: step, roomOf: roomOf, panelHtml: panelHtml, ensureCss: ensureCss };
  global.PANELWARM = Object.assign({ caseMove: caseMove, caseEdge: caseEdge, mount: warmMount }, common);
  global.PANELLAB = Object.assign({ CASES_B: CASES_B, GOALS: GOALS, SAY: SAY,
    caseA: caseA, seqText: seqText, caseB: caseB, saySpec: saySpec, judgeSay: judgeSay, reviewSay: reviewSay,
    caseC: caseC, judgeC: judgeC, sayC: sayC, mount: chkMount }, common);
})(typeof window !== 'undefined' ? window : globalThis);
