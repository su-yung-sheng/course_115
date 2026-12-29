/* =====================================================================
   門口監視器：搖桿＋暖身＋三個檢核（11502 5016B 第三節：搖桿 × 伺服馬達）
   ---------------------------------------------------------------------
   ★ 老師 2026-12-17：下學期四節＝兩個輸入 × 兩個輸出；這是第三個組合。
   ★★ 骨架同上學期：**先講你認為會怎樣 → 再執行 → 說對了才算**（引擎 shared/labkit.js）。

   這一支另外提供 JOYPAD（畫面上的搖桿），第三、四節的模擬器、暖身、第四節的檢核都用同一顆：
     · 拖曳中間的圓頭（手機手指也可以）
     · 按住方向鈕（手不方便、或想推得剛好在最邊邊的時候）
     · 放開就彈回中間 —— ⚠️ 讀值**不會剛好是 512**（每次放開差幾個），這正是要留「中間不算推」的原因。
     X：往左小、往右大；Y：往上小、往下大（和第四節矩陣的 y 同方向）。

   暖身（JOYWARM）：
     ① 兩顆可變電阻　四個方向都推到底才出題：放開時讀到多少？
     ② 放開不是剛好 512　放開三次看讀值 → 「X < 512 就往左轉」會怎樣？
     ③ 推多少才算推　300～700 中間不算（連對兩題）

   檢核（CAMLAB）：
     A 能預測　鏡頭現在幾度、搖桿推著跑了幾圈 → 最後幾度（會碰到 0／180 的上限）
     B 能解釋　少了「而且 鏡頭 < 180」⇒ 推過頭，變數一直加，往回推要等很久才動
     C 能調整　自己填左右兩邊的上限（左右有牆，鏡頭只能轉一段）

   ⚠️ 數字只有一份（LEFT／RIGHT／STEP／HOME）：模擬器、程式（runanim.js b3）、模擬任務都要一樣。
   ===================================================================== */
(function (global) {
  'use strict';

  var LEFT = 300, RIGHT = 700, STEP = 5, HOME = 90, MIN = 0, MAX = 180;

  function LK() {
    if (!global.LABKIT) throw new Error('camlab 需要 shared/labkit.js（請先載入它）');
    return global.LABKIT;
  }
  function rngFrom(seed) {
    return global.ULTRALAB && global.ULTRALAB.rngFrom ? global.ULTRALAB.rngFrom(seed) : Math.random;
  }
  function ri(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }
  function shuffle(list, rng) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /** 程式跑一圈。lo／hi 是兩邊的上限（預設 0／180）；noLimit 給 B 的「少了而且」。 */
  function step(cam, x, sw, o) {
    o = o || {};
    var lo = o.lo == null ? MIN : o.lo, hi = o.hi == null ? MAX : o.hi;
    if (x < LEFT && (o.noLimit || cam > lo)) cam -= STEP;
    if (x > RIGHT && (o.noLimit || cam < hi)) cam += STEP;
    if (sw) cam = HOME;
    return cam;
  }

  /* ═══ 畫面上的搖桿（JOYPAD）════════════════════════════ */
  var CSS = '' +
  '.jp{display:flex;gap:14px;align-items:center;flex-wrap:wrap;justify-content:center}' +
  '.jp-pad{width:136px;height:136px;border-radius:50%;background:radial-gradient(#334155,#1e293b);border:3px solid #475569;position:relative;touch-action:none;cursor:grab;user-select:none}' +
  '.jp-pad.x{height:70px;border-radius:35px}' +
  '.jp-knob{position:absolute;width:50px;height:50px;border-radius:50%;background:#64748b;border:3px solid #cbd5e1;box-shadow:0 4px 10px rgba(0,0,0,.4);pointer-events:none}' +
  '.jp-knob.sw{background:#f59e0b}' +
  '.jp-btns{display:grid;grid-template-columns:repeat(3,38px);gap:4px}' +
  '.jp-btns button,.jp-sw{border:2px solid #cbd5e1;background:#fff;border-radius:10px;font-weight:900;font-size:16px;height:38px;cursor:pointer;user-select:none;touch-action:none}' +
  '.jp-btns button:active,.jp-sw:active,.jp-btns button.on,.jp-sw.on{background:#fef3c7;border-color:#f59e0b}' +
  '.jp-sw{padding:0 12px;font-size:14px}' +
  '.jp-val{font-family:ui-monospace,monospace;font-size:13px;font-weight:900;color:#475569;text-align:center;margin-top:4px}' +
  /* 監視器上視圖 */
  '.cl-cam{display:block;width:200px;height:116px}' +
  '.cl-in{font-size:20px;font-weight:900;width:90px;padding:8px 10px;border:2px solid #cbd5e1;border-radius:12px;text-align:center}' +
  '.cl-dir{display:flex;gap:8px;flex-wrap:wrap}';
  function ensureCss() {
    LK().ensureCss();
    if (document.getElementById('camlab-css')) return;
    var st = document.createElement('style');
    st.id = 'camlab-css'; st.textContent = CSS;
    document.head.appendChild(st);
  }

  var TAP = 120;      // 毫秒：點一下至少算推這麼久
  /** opts: { axes: 'x'|'xy', button: true（預設有）, onChange(v), rng } → { read, set, press, el } */
  function joyMount(el, opts) {
    opts = opts || {};
    ensureCss();
    var xy = opts.axes === 'xy', hasBtn = opts.button !== false;
    var rng = opts.rng || Math.random;
    var off = { x: 0, y: 0 }, jit = { x: 0, y: 0 }, sw = false, dragging = false;
    var dirs = xy
      ? [['↖', -1, -1], ['↑', 0, -1], ['↗', 1, -1], ['←', -1, 0], ['', 0, 0], ['→', 1, 0], ['↙', -1, 1], ['↓', 0, 1], ['↘', 1, 1]]
      : [['←', -1, 0], ['', 0, 0], ['→', 1, 0]];
    el.innerHTML = '<div class="jp"><div><div class="jp-pad' + (xy ? '' : ' x') + '" tabindex="0" aria-label="搖桿（可以用方向鍵）"><div class="jp-knob"></div></div>' +
      '<div class="jp-val"></div></div>' +
      '<div><div class="jp-btns" style="' + (xy ? '' : 'grid-template-columns:repeat(3,38px)') + '">' +
      dirs.map(function (d) {
        return d[0] ? '<button type="button" data-dx="' + d[1] + '" data-dy="' + d[2] + '" aria-label="往' + d[0] + '推">' + d[0] + '</button>' : '<span></span>';
      }).join('') + '</div>' +
      (hasBtn ? '<div style="text-align:center;margin-top:6px"><button type="button" class="jp-sw">⏺ 按鍵（按住）</button></div>' : '') + '</div></div>';
    var pad = el.querySelector('.jp-pad'), knob = el.querySelector('.jp-knob'), val = el.querySelector('.jp-val');
    function value(o, j) { return Math.max(0, Math.min(1023, Math.round(512 + o * 511 + j))); }
    function read() { return { x: value(off.x, off.x ? 0 : jit.x), y: xy ? value(off.y, off.y ? 0 : jit.y) : 512, sw: sw }; }
    function paint() {
      var w = pad.clientWidth || 136, h = pad.clientHeight || (xy ? 136 : 70), r = (w - 50) / 2;
      knob.style.left = (w / 2 - 25 + off.x * r) + 'px';
      knob.style.top = (h / 2 - 25 + (xy ? off.y * ((h - 50) / 2) : 0)) + 'px';
      knob.classList.toggle('sw', sw);
      var v = read();
      val.textContent = 'X ' + v.x + (xy ? '　Y ' + v.y : '') + (hasBtn ? '　' + (sw ? '按下' : '沒按') : '');
    }
    function changed() { paint(); if (typeof opts.onChange === 'function') opts.onChange(read()); }
    function release() {
      off = { x: 0, y: 0 };
      /* ★ 放開時彈回中間附近，但不會剛好 512（真的搖桿也是） */
      jit = { x: Math.round((rng() - 0.5) * 16), y: Math.round((rng() - 0.5) * 16) };
      changed();
    }
    function fromPointer(e) {
      var r = pad.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var rx = (r.width - 50) / 2 || 1, ry = xy ? ((r.height - 50) / 2 || 1) : 1;
      var dx = (e.clientX - cx) / rx, dy = xy ? (e.clientY - cy) / ry : 0, len = Math.sqrt(dx * dx + dy * dy);
      if (len > 1 && xy) { dx /= len; dy /= len; }
      off = { x: Math.max(-1, Math.min(1, dx)), y: Math.max(-1, Math.min(1, dy)) };
      changed();
    }
    pad.addEventListener('pointerdown', function (e) {
      dragging = true; try { pad.setPointerCapture(e.pointerId); } catch (er) {}
      fromPointer(e); e.preventDefault();
    });
    pad.addEventListener('pointermove', function (e) { if (dragging) fromPointer(e); });
    function up() { if (dragging) { dragging = false; release(); } }
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    /* 鍵盤：方向鍵按住＝推到底，放開＝回中間 */
    var keyMap = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, held = {};
    pad.addEventListener('keydown', function (e) {
      var k = keyMap[e.key]; if (!k || (!xy && k[1])) return;
      e.preventDefault(); held[e.key] = k;
      var sx = 0, sy = 0; Object.keys(held).forEach(function (h) { sx += held[h][0]; sy += held[h][1]; });
      off = { x: Math.max(-1, Math.min(1, sx)), y: Math.max(-1, Math.min(1, sy)) }; changed();
    });
    pad.addEventListener('keyup', function (e) { if (held[e.key]) { delete held[e.key]; if (!Object.keys(held).length) release(); } });
    el.querySelectorAll('[data-dx]').forEach(function (b) {
      /* ⚠️ 2026-12-29：按住時要抓住指標（setPointerCapture）。「✋ 對了！停住別動…」一出現，版面往下推 20px，
         滑鼠底下就不是這顆按鈕了 ⇒ 觸發 pointerleave ＝ 被當成放開 ⇒「推住不放」的任務永遠過不了。 */
      function down(e) { if (e && e.pointerId != null) { try { b.setPointerCapture(e.pointerId); } catch (er) {} } off = { x: Number(b.getAttribute('data-dx')), y: Number(b.getAttribute('data-dy')) }; b.classList.add('on'); clearTimeout(bt); at = Date.now(); changed(); if (e) e.preventDefault(); }
      /* 點很快（不到 0.12 秒）也要算推到一次：模擬的程式每 0.1 秒才看一次搖桿，太早放開它就沒看到 */
      var at = 0, bt = 0;
      function rel() {
        if (!b.classList.contains('on')) return;
        var off2 = function () { if (b.classList.contains('on')) { b.classList.remove('on'); release(); } }, left = TAP - (Date.now() - at);
        if (left > 0) { clearTimeout(bt); bt = setTimeout(off2, left); } else off2();
      }
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('lostpointercapture', rel);
      b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') down(e); });
      b.addEventListener('keyup', function (e) { if (e.key === 'Enter' || e.key === ' ') rel(); });
    });
    var sb = el.querySelector('.jp-sw');
    if (sb) {
      var swOn = function (e) { if (e && e.pointerId != null) { try { sb.setPointerCapture(e.pointerId); } catch (er) {} } sw = true; clearTimeout(st); sAt = Date.now(); sb.classList.add('on'); changed(); if (e) e.preventDefault(); };
      var sAt = 0, st = 0;
      var swOff = function () {
        if (!sw) return;
        var go = function () { if (sw) { sw = false; sb.classList.remove('on'); changed(); } }, left = TAP - (Date.now() - sAt);
        if (left > 0) { clearTimeout(st); st = setTimeout(go, left); } else go();
      };
      sb.addEventListener('pointerdown', swOn);
      sb.addEventListener('pointerup', swOff); sb.addEventListener('pointercancel', swOff); sb.addEventListener('lostpointercapture', swOff);
      sb.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') swOn(e); });
      sb.addEventListener('keyup', function (e) { if (e.key === 'Enter' || e.key === ' ') swOff(); });
    }
    /* ⚠️ 一開始只畫、不通知：呼叫端（模擬器）這時還拿不到回傳值，通知過去會讀到還沒宣告的變數 */
    jit = { x: Math.round((rng() - 0.5) * 16), y: Math.round((rng() - 0.5) * 16) };
    paint();
    return {
      read: read, el: el,
      /** 測試用：直接推到 (ox, oy)（−1～1）；不給就放開 */
      set: function (ox, oy) { if (ox == null) return release(); off = { x: ox, y: oy || 0 }; changed(); },
      press: function (on) { sw = !!on; changed(); }
    };
  }

  /** 監視器上視圖：0 度朝左、90 度朝前、180 度朝右。o.walls：[左牆角度, 右牆角度]（C 用） */
  function camSvg(angle, o) {
    o = o || {};
    var a = (180 - Math.max(-60, Math.min(240, angle))) * Math.PI / 180, w = 16 * Math.PI / 180, r = 84;
    var p = function (t) { return (100 + r * Math.cos(t)).toFixed(1) + ' ' + (104 - r * Math.sin(t)).toFixed(1); };
    var walls = '';
    if (o.walls) o.walls.forEach(function (deg) {
      var t = (180 - deg) * Math.PI / 180;
      walls += '<line x1="100" y1="104" x2="' + (100 + 96 * Math.cos(t)).toFixed(1) + '" y2="' + (104 - 96 * Math.sin(t)).toFixed(1) + '" stroke="#f97316" stroke-width="3" stroke-dasharray="6 4"/>';
    });
    return '<svg class="cl-cam" viewBox="0 0 200 116" aria-label="監視器朝 ' + Math.round(angle) + ' 度">' +
      '<rect x="0" y="0" width="200" height="116" rx="8" fill="#0f172a"/>' +
      '<text x="6" y="110" font-size="10" fill="#64748b">0° 左</text><text x="160" y="110" font-size="10" fill="#64748b">右 180°</text>' +
      '<text x="86" y="14" font-size="10" fill="#64748b">90° 前</text>' + walls +
      '<path d="M100 104 L' + p(a - w) + ' L' + p(a + w) + ' Z" fill="rgba(56,189,248,.28)" stroke="#38bdf8"/>' +
      '<rect x="90" y="96" width="20" height="14" rx="3" fill="#e2e8f0"/>' +
      '<text x="100" y="60" font-size="16" font-weight="900" fill="#e0f2fe" text-anchor="middle">' + Math.round(angle) + '°</text></svg>';
  }

  /* ═══ 暖身 ═══════════════════════════════════════════ */
  function caseQ3(rng, prev) {
    var picks = [ri(rng, 20, 280), ri(rng, 320, 680), ri(rng, 720, 1000), LEFT, RIGHT, ri(rng, 480, 540), ri(rng, 600, 699)];
    for (var g = 0; g < 20; g++) {
      var x = picks[ri(rng, 0, picks.length - 1)];
      if (!prev || prev.x !== x) return { x: x, dir: x < LEFT ? 'left' : (x > RIGHT ? 'right' : 'none') };
    }
    return { x: 650, dir: 'none' };
  }
  var DIRNAME = { left: '往左推', none: '沒推（中間）', right: '往右推' };

  function warmMount(el, opts) {
    opts = opts || {};
    ensureCss();
    var md = LK().md, esc = LK().esc;
    var rng = rngFrom(opts.seed);
    var node = 1, tries = { 1: 0, 2: 0, 3: 0 };
    var seen = { l: false, r: false, u: false, d: false }, rel = [], asked = false, q3 = caseQ3(rng, null), streak = 0;
    var Q1 = { q: '放開搖桿（不推），X 軸讀到的數字大約是？',
               opts: shuffle([{ k: 'mid', t: '大約 512（中間），但不一定剛好', ok: true }, { k: 'zero', t: '0（沒推就是 0）' }, { k: 'max', t: '1023' }], rng) };
    var Q2 = { q: '如果程式寫「如果 左右 < 512 則 鏡頭往左轉」，搖桿放開的時候會怎樣？',
               opts: shuffle([{ k: 'drift', t: '有時候會自己慢慢往左轉（放開讀到 505 就算「小於 512」）', ok: true },
                              { k: 'still', t: '完全不會動，因為沒有人在推' }, { k: 'right', t: '一定往右轉' }], rng) };
    var joy = null, holder = null;

    function steps() { return LK().tabsHtml([1, 2, 3], { 1: '① 兩顆可變電阻', 2: '② 放開不是剛好 512', 3: '③ 推多少才算推' }, node, { 1: node > 1, 2: node > 2, 3: false }); }
    function draw(msg, cls) {
      var body = '';
      if (node === 1) {
        var all = seen.l && seen.r && seen.u && seen.d;
        body = '<div class="dl-ask">🕹️ 搖桿裡面是<b>兩顆可變電阻</b>：一顆管左右（X 軸）、一顆管上下（Y 軸），各讀到 <b>0～1023</b>。' +
          '<br><span class="dl-note">先親手試：把搖桿往<b>左、右、上、下</b>都推到底，看讀值怎麼變。</span></div>' +
          '<div id="cw-joy"></div><div class="dl-note" style="text-align:center">左 ' + mark(seen.l) + '　右 ' + mark(seen.r) + '　上 ' + mark(seen.u) + '　下 ' + mark(seen.d) + '</div>' +
          (all ? '<div class="dl-ask">' + md(Q1.q) + '</div>' + Q1.opts.map(function (o) { return '<button class="dl-opt" data-q1="' + o.k + '">' + esc(o.t) + '</button>'; }).join('')
               : '<div class="dl-note">四個方向都推到底之後，題目才會出現。</div>');
      } else if (node === 2) {
        body = '<div class="dl-ask">真的搖桿放開時會彈回中間，可是<b>不會每次剛好 512</b>。' +
          '<br><span class="dl-note">親手試：推一下再<b>放開</b>，做 3 次，看放開時讀到多少。</span></div>' +
          '<div id="cw-joy"></div><div class="dl-note" style="text-align:center">放開時讀到：' +
          (rel.length ? rel.map(function (v) { return '<b>' + v + '</b>'; }).join('、') : '（還沒放開過）') + '</div>' +
          (rel.length >= 3 ? '<div class="dl-ask">' + md(Q2.q) + '</div>' + Q2.opts.map(function (o) { return '<button class="dl-opt" data-q2="' + o.k + '">' + esc(o.t) + '</button>'; }).join('')
                           : '<div class="dl-note">放開 3 次之後，題目才會出現。</div>');
      } else {
        body = '<div class="dl-ask">所以程式這樣判斷：<b>小於 ' + LEFT + '</b> 才算往左推、<b>大於 ' + RIGHT + '</b> 才算往右推，中間都算沒推。' +
          '<br>X 讀到 <b>' + q3.x + '</b>，算哪一個？<span class="dl-note">（連對兩題 —— 現在 ' + streak + ' 題）</span></div>' +
          '<div class="cl-dir">' + ['left', 'none', 'right'].map(function (k) { return '<button class="dl-opt" style="flex:1;min-width:120px" data-q3="' + k + '">' + DIRNAME[k] + '</button>'; }).join('') + '</div>';
      }
      el.innerHTML = '<div class="dl-wrap">' + steps() + body + (msg ? '<div class="dl-msg ' + (cls || 'bad') + '">' + md(msg) + '</div>' : '') + '</div>';
      holder = el.querySelector('#cw-joy');
      if (holder) {
        var before = null;
        joy = joyMount(holder, { axes: 'xy', button: false, rng: rng, onChange: function (v) {
          if (node === 1) {
            var ch = false;
            if (v.x < 60 && !seen.l) { seen.l = ch = true; } if (v.x > 963 && !seen.r) { seen.r = ch = true; }
            if (v.y < 60 && !seen.u) { seen.u = ch = true; } if (v.y > 963 && !seen.d) { seen.d = ch = true; }
            if (ch) setTimeout(function () { draw('', ''); }, 0);
          } else if (node === 2) {
            var away = Math.abs(v.x - 512) > 40 || Math.abs(v.y - 512) > 40;
            if (before && !away && before.away) { rel.push(v.x); setTimeout(function () { draw('', ''); }, 0); }
            before = { away: away };
          }
        } });
      }
      bind();
    }
    function mark(b) { return b ? '<span style="color:#047857;font-weight:900">✅</span>' : '⬜'; }
    function doQ1(k) {
      tries[1]++;
      var o = Q1.opts.filter(function (x) { return x.k === k; })[0];
      if (o && o.ok) { node = 2; return draw('✅ 放開時在中間附近 —— 0 是推到最左（或最上），1023 是推到最右（或最下）。', 'good'); }
      Q1.opts = shuffle(Q1.opts, rng);
      draw('不對。回頭看剛才放開的時候，X 讀到多少？' + '　再選一次。', 'bad');
    }
    function doQ2(k) {
      tries[2]++;
      var o = Q2.opts.filter(function (x) { return x.k === k; })[0];
      if (o && o.ok) { node = 3; return draw('✅ 放開時可能讀到 505 —— 程式會以為你在往左推。所以**中間要留一段「不算推」**。', 'good'); }
      rel = []; Q2.opts = shuffle(Q2.opts, rng);
      draw('不對。看看你剛才放開時讀到的數字：有沒有比 512 小的？再試 3 次。', 'bad');
    }
    function doQ3(k) {
      tries[3]++;
      var old = q3; q3 = caseQ3(rng, q3);
      if (k === old.dir) {
        streak++;
        if (streak >= 2) {
          el.innerHTML = '<div class="dl-wrap">' + LK().tabsHtml([1, 2, 3], { 1: '① 兩顆可變電阻', 2: '② 放開不是剛好 512', 3: '③ 推多少才算推' }, 0, { 1: true, 2: true, 3: true }) +
            '<div class="dl-msg good">' + md('✅ ' + old.x + ' → ' + DIRNAME[old.dir] + '。\n🎉 暖身完成：搖桿是兩顆可變電阻、放開時在 512 附近（不剛好）、所以 ' + LEFT + '～' + RIGHT + ' 中間都算沒推。').replace(/\n/g, '<br>') + '</div></div>';
          if (typeof opts.onDone === 'function') opts.onDone({ tries: tries });
          return;
        }
        return draw('✅ ' + old.x + ' → ' + DIRNAME[old.dir] + '。再一題。', 'good');
      }
      streak = 0;
      draw('不對：' + old.x + (old.x === LEFT || old.x === RIGHT ? ' **剛好等於**門檻，「小於」「大於」都不包含等於 —— 算沒推。' : ' → ' + DIRNAME[old.dir] + '。') + '　**換一題**（連對要重新算）。', 'bad');
    }
    function bind() {
      el.querySelectorAll('[data-q1]').forEach(function (b) { b.addEventListener('click', function () { doQ1(b.getAttribute('data-q1')); }); });
      el.querySelectorAll('[data-q2]').forEach(function (b) { b.addEventListener('click', function () { doQ2(b.getAttribute('data-q2')); }); });
      el.querySelectorAll('[data-q3]').forEach(function (b) { b.addEventListener('click', function () { doQ3(b.getAttribute('data-q3')); }); });
    }
    draw('', '');
    return { node: function () { return node; }, tries: function () { return tries; }, joy: function () { return joy; },
             seen: function () { return seen; }, rel: function () { return rel; }, q3: function () { return q3; } };
  }

  /* ═══ 檢核 ═══════════════════════════════════════════ */
  /* ── A：鏡頭現在幾度、推著跑了幾圈 → 最後幾度
     ★ 有一半會撞到 0／180 的邊 —— 「而且 鏡頭 < 180」這一行就是這一題的重點。 */
  function caseA(rng, prev) {
    for (var g = 0; g < 40; g++) {
      var kind = rng(), from, x, n = ri(rng, 2, 6), dir;
      if (kind < 0.45) { dir = rng() < 0.5 ? 'right' : 'left'; from = dir === 'right' ? 180 - STEP * ri(rng, 0, 3) : STEP * ri(rng, 0, 3); }
      else if (kind < 0.8) { dir = rng() < 0.5 ? 'right' : 'left'; from = STEP * ri(rng, 6, 30); }
      else { dir = 'none'; from = STEP * ri(rng, 4, 32); }
      x = dir === 'right' ? ri(rng, 760, 1023) : dir === 'left' ? ri(rng, 0, 240) : ri(rng, 420, 600);
      var cam = from; for (var i = 0; i < n; i++) cam = step(cam, x, false);
      var c = { from: from, x: x, n: n, dir: dir, answer: cam };
      if (!prev || prev.from !== c.from || prev.n !== c.n || prev.dir !== c.dir) return c;
    }
    return { from: 170, x: 900, n: 4, dir: 'right', answer: 180 };
  }
  function sayA(pred, c) {
    var n = Number(String(pred).trim()), free = c.from + (c.dir === 'right' ? 1 : c.dir === 'left' ? -1 : 0) * STEP * c.n;
    if (c.dir === 'none') return 'X 讀到 ' + c.x + '，在 ' + LEFT + '～' + RIGHT + ' 中間 —— 兩個「如果」都不成立，鏡頭**一直停在 ' + c.from + ' 度**。';
    if (isFinite(n) && n === free && free !== c.answer)
      return '⚠️ 你一直加（減）下去了。看那一行的「**而且 鏡頭 ' + (c.dir === 'right' ? '< 180' : '> 0') + '**」：到了 ' + c.answer + ' 度，條件就不成立，鏡頭停住。';
    return '從 ' + c.from + ' 度開始，每一圈' + (c.dir === 'right' ? '＋' : '−') + STEP + '，跑 ' + c.n + ' 圈' + (free !== c.answer ? '，但到 ' + c.answer + ' 度就停住了' : '') + ' ⇒ ' + c.answer + ' 度。';
  }

  /* ── B：少了「而且 鏡頭 < 180」── */
  var CASES_B = [
    { key: 'cam', thing: '門口監視器',
      code: '如果 左右 &gt; 700 則 鏡頭 改變 5　<span style="color:#e11d48">（少了「而且 鏡頭 &lt; 180」）</span>',
      symptom: '小明把搖桿往右推住不放好幾秒，鏡頭轉到底之後他才放開。接著往左推 —— **鏡頭過了快 2 秒才開始動**，好像當機。',
      fixes: [
        { key: 'and', good: true, text: '加回「而且 鏡頭 < 180」',
          after: '推到 180 度之後，變數就停在 180 不再加；往左一推，鏡頭馬上開始轉。' },
        { key: 'slow', good: false, text: '把「改變 5」改成「改變 1」',
          after: '轉得比較慢，但推住不放還是會一直加 —— 只是要推比較久才會「當機」。' },
        { key: 'wait', good: false, text: '把「等待 0.1 秒」改成「等待 1 秒」',
          after: '整台變得很遲鈍；推過頭以後，往回推要等更久才動。' }
      ] },
    { key: 'sun', thing: '太陽能板追日',
      code: '如果 左右 &lt; 300 則 角度 改變 −5　<span style="color:#e11d48">（少了「而且 角度 &gt; 0」）</span>',
      symptom: '調整太陽能板時往左推太久，板子早就轉到底了，可是**變數「角度」變成 −60**；往右推時板子要等一陣子才開始轉。',
      fixes: [
        { key: 'and', good: true, text: '加回「而且 角度 > 0」',
          after: '推到 0 度以後變數停在 0，往右一推板子馬上轉。' },
        { key: 'abs', good: false, text: '換一顆可以轉 360 度的馬達',
          after: '⚠️ 板子會轉到背面朝天空 —— 而且變數照樣一直往下減，問題沒解決。' },
        { key: 'reset', good: false, text: '每次用完把教具重開',
          after: '重開以後變數回到一開始的值，但下一次推過頭又一樣 —— 只是把問題藏起來。' }
      ] },
    { key: 'claw', thing: '夾娃娃機的爪子',
      code: '如果 上下 &gt; 700 則 夾子 改變 5　<span style="color:#e11d48">（少了「而且 夾子 &lt; 90」）</span>',
      symptom: '夾子最多只能張開到 90 度。玩家一直推著，夾子早就張到底，**伺服馬達卡著嗡嗡叫**，放開後要往回推很久夾子才開始合起來。',
      fixes: [
        { key: 'and', good: true, text: '加回「而且 夾子 < 90」',
          after: '張到 90 度就停，不會卡著；往回推夾子馬上合起來。' },
        { key: 'louder', good: false, text: '換一顆力氣比較大的伺服馬達',
          after: '還是會卡著、而且推得更用力；放開後一樣要等很久才合起來。' },
        { key: 'short', good: false, text: '叫玩家不要推那麼久',
          after: '有人忘記還是一樣 —— 程式應該自己擋住，不是靠人記得。' }
      ] }
  ];
  function caseB(rng, prev) { return LK().pick(rng, CASES_B, prev); }
  var SAY = {
    need: [
      { name: '伺服馬達轉到底就轉不過去了（有上限）',
        any: ['180', '最多', '轉不', '極限', '到底', '盡頭', '上限', '邊', '超過', '最大'] },
      { name: '不擋的話變數會一直加，往回要先退回來才會動',
        any: ['一直加', '變大', '加上去', '繼續加', '很久', '退', '卡', '當機', '反應', '慢', '等'] }
    ],
    min: 8, full: 1,
    /* ⚠️ 提示不可以含上面任何一個關鍵字（測試會擋） */
    hints: [
      '回想剛才的執行結果：搖桿推住不放的時候，螢幕上「鏡頭」那個數字變成多少？伺服馬達跟得上嗎？',
      '句型：「伺服馬達只能轉到＿＿＿度。少了這一行的話，推住不放時變數會＿＿＿＿＿，往左推的時候要＿＿＿＿＿才會動。」',
      '想想手機的音量鍵：音量已經滿格，你再按 10 下，然後按一下減小 —— 如果手機有偷偷記那 10 下，會發生什麼事？'
    ]
  };
  function saySpec(c) {
    c = c || CASES_B[0];
    var good = c.fixes.filter(function (f) { return f.good; })[0] || {};
    return { need: SAY.need, full: SAY.full, min: SAY.min, hints: SAY.hints,
             q: '為什麼「如果」後面還要加「而且 鏡頭 < 180」？',
             src: ['為什麼「如果」後面還要加「而且 鏡頭 < 180」', good.text || '', good.after || '', c.symptom] };
  }
  function judgeSay(text, c) { return LK().judgeSay(text, saySpec(c)); }
  function reviewSay(text, res, opts, c) {
    var spec = saySpec(c);
    return LK().reviewSay(text, res, { student: opts && opts.student, unit: '5016b2-u3-B', q: spec.q, spec: spec });
  }

  /* ── C：左右有牆，自己填兩邊的上限 ── */
  var GOALS = [
    { key: 'hall', lo: 30, hi: 150, text: '門口兩邊有牆：鏡頭**最左只能到 30 度、最右只能到 150 度**' },
    { key: 'left', lo: 0, hi: 120, text: '右邊是鄰居家，不能拍：鏡頭可以轉到最左（0 度），但**最右只能到 120 度**' },
    { key: 'right', lo: 45, hi: 180, text: '左邊是柱子：鏡頭**最左只能到 45 度**，往右可以轉到底（180 度）' },
    { key: 'narrow', lo: 60, hi: 135, text: '走廊很窄：鏡頭只能在 **60～135 度**之間轉' }
  ];
  function caseC(rng, prev) { return LK().pick(rng, GOALS, prev); }
  function judgeC(lo, hi, c) {
    var a = String(lo == null ? '' : lo).trim(), b = String(hi == null ? '' : hi).trim();
    if (a === '' || b === '' || !isFinite(Number(a)) || !isFinite(Number(b))) return { ok: false, how: 'bad' };
    var n1 = Number(a), n2 = Number(b);
    if (n1 === c.lo && n2 === c.hi) return { ok: true, how: 'fit' };
    if (n1 === c.hi && n2 === c.lo) return { ok: false, how: 'swap' };
    if (n1 === c.lo - STEP || n2 === c.hi + STEP) return { ok: false, how: 'off' };
    if (n1 < 0 || n2 > 180) return { ok: false, how: 'range' };
    return { ok: false, how: 'num' };
  }
  function sayC(r, c) {
    if (r.how === 'fit') return '✅ 對了 —— ' + c.text.replace(/\*\*/g, '');
    if (r.how === 'swap') return '⛔ 兩格**對調**了：往左推那一行管的是「最左可以到幾度」（小的那個數字）。';
    if (r.how === 'off') return '⛔ 差一格。「而且 鏡頭 > ' + c.lo + '」的意思是：鏡頭還**大於** ' + c.lo + ' 才往左轉 —— 轉到剛好 ' + c.lo + ' 就停。所以直接填牆的角度就好。';
    if (r.how === 'range') return '⛔ 伺服馬達只能轉 0～180 度。';
    return '⛔ 數字和目標不一樣：第一格＝最左可以到幾度，第二格＝最右可以到幾度。';
  }

  function chkMount(el, opts) {
    opts = opts || {};
    ensureCss();
    var esc = LK().esc, md = LK().md;
    var rng = rngFrom(opts.seed);
    var st = 'A', done = { A: false, B: false, C: false }, tries = { A: 0, B: 0, C: 0 };
    var aCase = caseA(rng, null), bCase = caseB(rng, null), cCase = caseC(rng, null);
    var bPicked = false, bFix = null, sayText = '', sayBusy = false, sayFails = 0;
    function tabs() { return LK().tabsHtml(['A', 'B', 'C'], { A: 'A 最後轉到幾度', B: 'B 為什麼要擋住', C: 'C 自己設上限' }, st, done); }
    function view(inner, msg, cls) {
      el.innerHTML = '<div class="dl-wrap">' + tabs() + inner + (msg ? '<div class="dl-msg ' + (cls || 'bad') + '">' + md(msg) + '</div>' : '') + '</div>';
      bind();
    }
    function viewA(msg, cls, old) {
      view('<div class="dl-ask">程式（每 0.1 秒跑一圈）：<br><span style="font-family:monospace;font-size:14px">如果 左右 &lt; 300 而且 鏡頭 &gt; 0 則 鏡頭 改變 −5<br>如果 左右 &gt; 700 而且 鏡頭 &lt; 180 則 鏡頭 改變 5</span><br>' +
        '鏡頭現在在 <b>' + aCase.from + ' 度</b>。搖桿' + (aCase.dir === 'none' ? '放著沒推' : '一直推著') + '，X 讀到 <b>' + aCase.x + '</b>，程式跑了 <b>' + aCase.n + ' 圈</b>。<br>' +
        '⚠️ 先講：鏡頭最後在<b>幾度</b>？</div>' +
        (old ? '<div style="text-align:center">' + camSvg(old.answer) + '<div class="dl-note">📌 剛才那一題的結果：' + old.from + ' 度 → ' + old.answer + ' 度</div></div>' : '') +
        '<div class="dl-row">鏡頭 <input class="dl-num" id="cl-pred" inputmode="numeric" placeholder="?"> 度 <button class="dl-go" id="cl-runA">送出並執行</button></div>', msg, cls);
    }
    function doA() {
      tries.A++;
      var v = String((el.querySelector('#cl-pred') || {}).value || '').trim();
      if (v !== '' && Number(v) === aCase.answer) { done.A = true; st = 'B'; return viewB('✅ A 完成：' + sayA(v, aCase), 'good'); }
      var old = aCase, msg = sayA(v, old);
      aCase = caseA(rng, old);
      viewA('執行結果：**' + old.answer + ' 度**。' + msg + '　**換一題**再試一次。', 'bad', old);
    }
    function goodFix() { return bCase.fixes.filter(function (f) { return f.good; })[0]; }
    function viewB(msg, cls) {
      var head = '<div class="dl-ask">下面這個<b>' + esc(bCase.thing) + '</b>的程式少了一個條件：<br>' +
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
        viewB('⚠️ ' + (res.why || '') + '　再想一次：推住不放的時候，變數「鏡頭」會變成多少？伺服馬達跟得上嗎？', 'bad');
      });
    }
    function passB(res) {
      done.B = true; st = 'C';
      if (typeof opts.onSay === 'function') opts.onSay(sayText, res);
      viewC('✅ B 完成：' + (res.why || '你說得出為什麼要擋住上限。'), 'good');
    }
    function viewC(msg, cls) {
      view('<div class="dl-ask">🎚️ 目標：' + md(cCase.text) + '<br><span class="dl-note">兩格都要自己填。鏡頭從 90 度出發，每次轉 5 度。</span></div>' +
        '<div style="text-align:center">' + camSvg(90, { walls: [cCase.lo, cCase.hi] }) + '</div>' +
        '<div class="dl-row" style="font-family:monospace;font-weight:900">如果 左右 &lt; 300 而且 鏡頭 &gt; <input class="cl-in" id="cl-lo" placeholder="左"> 則 鏡頭 改變 −5</div>' +
        '<div class="dl-row" style="font-family:monospace;font-weight:900">如果 左右 &gt; 700 而且 鏡頭 &lt; <input class="cl-in" id="cl-hi" placeholder="右"> 則 鏡頭 改變 5</div>' +
        '<div class="dl-row"><button class="dl-go" id="cl-runC">送出並執行</button></div>', msg, cls);
    }
    function doC() {
      tries.C++;
      var r = judgeC((el.querySelector('#cl-lo') || {}).value, (el.querySelector('#cl-hi') || {}).value, cCase);
      if (!r.ok) return LK().keep(el, function () { viewC(sayC(r, cCase), 'bad'); });
      done.C = true;
      el.innerHTML = '<div class="dl-wrap">' + tabs() + '<div class="dl-msg good">' + md(
        '🎉 三個檢核都完成了！\n你證明了三件事：**算得出**推著跑幾圈會轉到幾度（包括撞到底停住）、' +
        '**說得出**為什麼要加「而且 鏡頭 < 180」、**自己調得出**左右兩邊的上限。').replace(/\n/g, '<br>') + '</div></div>';
      if (typeof opts.onDone === 'function') opts.onDone({ tries: tries });
    }
    function bind() {
      var a = el.querySelector('#cl-runA'); if (a) a.addEventListener('click', doA);
      var c = el.querySelector('#cl-runC'); if (c) c.addEventListener('click', doC);
      var s = el.querySelector('#dl-runB'); if (s) s.addEventListener('click', doSay);
      var t = el.querySelector('#dl-say'); if (t) t.addEventListener('input', function () { sayText = t.value; });
      el.querySelectorAll('[data-fix]').forEach(function (b) { b.addEventListener('click', function () { doB(b.getAttribute('data-fix')); }); });
      el.querySelectorAll('[data-pred]').forEach(function (b) { b.addEventListener('click', function () { doPred(b.getAttribute('data-pred')); }); });
    }
    viewA('', '');
    return { step: function () { return st; }, tries: function () { return tries; }, say: function () { return sayText; },
             aCase: function () { return aCase; }, bCase: function () { return bCase; }, cCase: function () { return cCase; }, bFix: function () { return bFix; } };
  }

  var common = { LEFT: LEFT, RIGHT: RIGHT, STEP: STEP, HOME: HOME, MIN: MIN, MAX: MAX, step: step, camSvg: camSvg, ensureCss: ensureCss };
  global.JOYPAD = { mount: joyMount, ensureCss: ensureCss };
  global.JOYWARM = Object.assign({ caseQ3: caseQ3, mount: warmMount }, common);
  global.CAMLAB = Object.assign({ CASES_B: CASES_B, GOALS: GOALS, SAY: SAY,
    caseA: caseA, sayA: sayA, caseB: caseB, saySpec: saySpec, judgeSay: judgeSay, reviewSay: reviewSay,
    caseC: caseC, judgeC: judgeC, sayC: sayC, mount: chkMount }, common);
})(typeof window !== 'undefined' ? window : globalThis);
