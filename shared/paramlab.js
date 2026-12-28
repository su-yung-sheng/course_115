/* =====================================================================
   參數調音台（第 2 關 4-2-2 副程式的參數）
   ---------------------------------------------------------------------
   ★ 老師 2026-12-17：參考 5016B，用「一定要手動才能完成」的操作教概念，不要全是選擇題。
   ⇒ 兩段，全部要親手做：
     ① 先預測、再執行：畫面上已經有「畫正方形 (50)」。
        把虛線框的角**拖到**你覺得「畫正方形 (120)」會有的大小，再按「▶ 執行」對答案。
        —— 參數 120 就是「走 120 點」；猜錯的那一刻就是在學「參數管的是什麼」。
     ② 拉滑桿改參數：同一個副程式，參數換一個數字就換一個大小。
        · 最小、最大都要拉到（5016B 的「兩端都要到」）
        · 讓藍色正方形和灰色的一樣大 —— 灰色的邊長**不寫出來**，要靠拉滑桿找（答案不外露）

   ★ 和這一關的程式一致：起點 (−120, 80)、面向右、右轉 90 ⇒ 正方形畫在起點的右下方，
     「畫正方形 (50)、(100)…」都從同一個角開始畫。

   ⚠️ 體驗不算星、不影響通關；badge（1～3，看預測差多少）只存給老師看。

   用法：
     PARAMLAB.mount(host, { ask: 120, ref: 50, target: 160, min: 10, max: 200, big: true, onPass: fn })
   ===================================================================== */
(function (global) {
  'use strict';

  var VERSION = '2026-12-17-paramlab';

  /* ── 規則（純函式）──────────────────────────────── */
  /* 舞台（SVG 座標＝Scratch 座標，但 y 往下）：起點 (−120, 80) ⇒ 畫面上的 (−120, −80) */
  var X0 = -120, Y0 = -80, VB = '-150 -110 300 250', STEP = 5;
  function cfgOf(o) {
    o = o || {};
    return { ask: o.ask || 120, ref: o.ref || 50, target: o.target || 160,
             min: o.min || 10, max: o.max || 200 };
  }
  /** 拖曳點 → 預測的邊長（取右下角離起點較遠的那個方向，夾在範圍內、取 5 的倍數） */
  function sideFromPoint(x, y, c) {
    var s = Math.max(x - X0, y - Y0);
    s = Math.round(s / STEP) * STEP;
    return Math.max(c.min, Math.min(c.max + 20, s));
  }
  /** 預測差多少 ⇒ 徽章（只給老師看） */
  function badgeOf(err) { return err <= 10 ? 3 : (err <= 30 ? 2 : 1); }
  function feelOf(pred, real) {
    var d = Math.abs(pred - real);
    if (d <= 10) return '幾乎一樣 —— 你已經知道填的數字管的是「走幾步」了。';
    return (pred < real ? '猜<b>小</b>了' : '猜<b>大</b>了') + ' ' + d + ' 點。';
  }

  /* ── 畫面 ─────────────────────────────────────── */
  var CSS = [
    '.pm{font-size:13.5px;line-height:1.8;color:#1e293b}',
    /* ★ 2026-12-21 配色統一（整體檢查第 7 項）：親手操作的任務框一律橘色（#fff7ed／#fdba74，粗框），
       規則說明框一律靛色（#eef2ff／#c7d2fe，細框）—— 同一關兩個實驗室不會再各是一種顏色。 */
    '.pm-tip{background:#fff7ed;border:2px solid #fdba74;border-radius:12px;padding:11px 14px;margin-bottom:11px;min-height:96px}',
    '.pm-tip .ph{font-size:15px;font-weight:900;color:#9a3412}',
    '.pm-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:12px;align-items:start}',
    '@media (max-width:680px){.pm-cols{grid-template-columns:1fr}}',
    '.pm-code{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:8px}',
    /* ★ 2026-12-21 積木外形統一（整體檢查第 8 項）：照程式拼圖（shared/blocks.js）的 Scratch 外形 ——
       上凹下凸的榫頭、帽子是圓頂、重複是 C 型（左邊一條臂把裡面的積木包起來）。
       原本是扁平圓角條，同一關「動手試一次」和「程式拼圖」的積木長得不一樣。
       ⚠️ editlab／paramlab／anglelab 三支用同一組外形（clip-path 數字和 blocks.js 的 .bk 相同；
          review1221.test.js 會比對三支一模一樣）。 */
    '.pm-ln{display:block;width:max-content;min-width:44px;box-sizing:border-box;color:#fff;font-weight:600;font-size:13px;line-height:1.25;',
    '  white-space:nowrap;padding:8px 12px 12px;margin:0;border-radius:0;',
    '  font-family:"Helvetica Neue",Helvetica,"Noto Sans TC","Microsoft JhengHei",sans-serif;',
    '  clip-path:polygon(0 3px,3px 0,9px 0,15px 6px,30px 6px,36px 0,calc(100% - 3px) 0,100% 3px,100% calc(100% - 9px),calc(100% - 3px) calc(100% - 6px),36px calc(100% - 6px),30px 100%,15px 100%,9px calc(100% - 6px),3px calc(100% - 6px),0 calc(100% - 9px))}',
    '.pm-ln + .pm-ln,.pm-ln + .pm-cb,.pm-cb + .pm-ln,.pm-cb + .pm-cb{margin-top:-6px}',
    '.pm-ln.hat{padding-top:20px;clip-path:polygon(0 14px,6px 6px,16px 1px,30px 0,44px 1px,54px 6px,60px 14px,calc(100% - 3px) 14px,100% 17px,100% calc(100% - 9px),calc(100% - 3px) calc(100% - 6px),36px calc(100% - 6px),30px 100%,15px 100%,9px calc(100% - 6px),3px calc(100% - 6px),0 calc(100% - 9px))}',
    '.pm-cb{display:flex;flex-direction:column;width:max-content}',
    '.pm-cb > .pm-ln{width:auto}',
    '.pm-ln.ctop{padding-bottom:8px;clip-path:polygon(0 3px,3px 0,9px 0,15px 6px,30px 6px,36px 0,calc(100% - 3px) 0,100% 3px,100% 100%,0 100%)}',
    '.pm-mouth{border-left:16px solid var(--c);min-height:22px}',
    '.pm-ln.cfoot{height:16px;padding:0;clip-path:polygon(0 0,100% 0,100% calc(100% - 9px),calc(100% - 3px) calc(100% - 6px),36px calc(100% - 6px),30px 100%,15px 100%,9px calc(100% - 6px),3px calc(100% - 6px),0 calc(100% - 9px))}',
    '.pm-sp{height:12px}',
    '.pm-v{display:inline-block;min-width:26px;text-align:center;background:#fff;color:#334155;border-radius:999px;',
    '  padding:2px 7px;margin:0 3px;font-weight:800}',
    '.pm-v.par{background:#ffd1dc;color:#9f1239}',
    '.pm-v.now{box-shadow:0 0 0 3px #f97316}',
    '.pm-stage{background:#fff;border:2px solid #cbd5e1;border-radius:12px;touch-action:none;user-select:none;-webkit-user-select:none}',
    '.pm-stage svg{display:block;width:100%;height:auto}',
    '.pm-h{cursor:grab}',
    '.pm-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px}',
    '.pm-btn{background:#16a34a;color:#fff;border:0;border-radius:9px;padding:7px 15px;font-size:13.5px;font-weight:800;',
    '  cursor:pointer;font-family:inherit}',
    '.pm-btn.ghost{background:#fff;color:#334155;border:2px solid #cbd5e1;padding:5px 11px}',
    '.pm-btn:disabled{background:#94a3b8;cursor:default}',
    '.pm-sl{width:100%;accent-color:#ff6680;height:28px}',
    '.pm-need span{display:inline-block;margin-right:12px;font-weight:700;color:#64748b}',
    '.pm-need span.ok{color:#15803d}',
    '.pm-msg{font-size:13.5px;line-height:1.85;padding:9px 12px;border-radius:9px;margin-top:10px}',
    '.pm-msg.good{background:#dcfce7;color:#166534}.pm-msg.bad{background:#fee2e2;color:#991b1b}.pm-msg.info{background:#eff6ff;color:#1e3a8a}',
    '.pm-sum{margin-top:12px;background:#f5f3ff;border:2px solid #c4b5fd;border-radius:12px;padding:11px 14px}',
    '.pm-next{background:#7c3aed;color:#fff;border:0;border-radius:10px;padding:9px 18px;font-size:14.5px;font-weight:800;',
    '  cursor:pointer;font-family:inherit;margin-top:8px}',
    '.pm-big .pm-tip{font-size:14.5px;padding:14px 17px}',
    '.pm-big .pm-tip .ph{font-size:16.5px}',
    '.pm-big .pm-ln{font-size:14.5px}',
    '.pm-big .pm-msg{font-size:15px;padding:12px 15px}'
  ].join('');
  function ensureStyle() {
    if (document.getElementById('pm-style')) return;
    var s = document.createElement('style');
    s.id = 'pm-style'; s.textContent = CSS;
    document.head.appendChild(s);
  }
  var COLOR = { events: '#ffbf00', control: '#ffab19', motion: '#4c97ff', pen: '#0fbd8c', my: '#ff6680' };
  /* 一串積木（{ c: 顏色, ind: 縮排, hat, end, gap, t: 內容 }）→ Scratch 外形的 HTML。
     「重複」後面縮排的那幾行包進 C 型的嘴巴裡，遇到同一層的 end 就收口。
     ⚠️ editlab／paramlab／anglelab 三支各有一份同樣的這一支（各自的 class 字首不同）。 */
  function stackHtml(L, P) {
    var i = 0;
    function nextOf(k) { for (var j = k + 1; j < L.length; j++) if (!L[j].gap) return L[j]; return null; }
    function block(level) {
      var h = '';
      while (i < L.length) {
        var ln = L[i];
        if (ln.gap) { h += '<div class="' + P + '-sp"></div>'; i++; continue; }
        if (ln.ind < level) return h;
        if (ln.end) { i++; continue; }
        var nx = nextOf(i);
        if (nx && !nx.end && nx.ind > ln.ind) {
          i++;
          var inner = block(ln.ind + 1);
          if (i < L.length && L[i].end && L[i].ind === ln.ind) i++;
          h += '<div class="' + P + '-cb" style="--c:' + ln.c + '">' +
               '<span class="' + P + '-ln ctop" style="background:' + ln.c + '">' + ln.t + '</span>' +
               '<div class="' + P + '-mouth">' + inner + '</div>' +
               '<span class="' + P + '-ln cfoot" style="background:' + ln.c + '"></span></div>';
        } else {
          h += '<span class="' + P + '-ln' + (ln.hat ? ' hat' : '') + '" style="background:' + ln.c + '">' + (ln.t || '&nbsp;') + '</span>';
          i++;
        }
      }
      return h;
    }
    return block(0);
  }

  function mount(host, opts) {
    ensureStyle();
    opts = opts || {};
    var c = cfgOf(opts);
    var pred = null, ran = false, err = null;          // ①
    var val = c.ref, touched = { lo: false, hi: false }, matched = false;   // ②
    var passed = false, msg = null;
    var phase = function () { return !ran ? 1 : 2; };

    host.className = 'pm' + (opts.big ? ' pm-big' : '');
    render();

    function ln(cat, ind, t, cls) {
      return { c: COLOR[cat], ind: ind, t: t, hat: cls === 'hat', end: cls === 'end' };
    }
    function codeHtml() {
      var call = phase() === 1 ? c.ask : val;
      return '<div class="pm-code">' + stackHtml([
        ln('my', 0, '📖 卡片：<b>畫正方形</b> <span class="pm-v par">？</span>', 'hat'),
        ln('pen', 0, '把筆放下'),
        ln('control', 0, '做 <span class="pm-v">4</span> 次'),
        ln('motion', 1, '走 <span class="pm-v par">？</span> 步'),
        ln('motion', 1, '向右轉 <span class="pm-v">90</span> 度'),
        ln('control', 0, '&nbsp;', 'end'),
        ln('pen', 0, '把筆收起來'),
        { gap: true },
        ln('my', 0, '畫正方形 <span class="pm-v">' + c.ref + '</span>'),
        ln('my', 0, '畫正方形 <span class="pm-v now" id="pm-call">' + call + '</span>')
      ], 'pm') + '</div>';
    }
    function sq(s, stroke, extra) {
      return '<rect x="' + X0 + '" y="' + Y0 + '" width="' + s + '" height="' + s + '" fill="none" stroke="' + stroke + '" ' + (extra || '') + '/>';
    }
    function stageSvg() {
      var ph = phase(), body = '';
      /* 格線（每 50 點一條）—— 讓學生有東西可以比 */
      for (var g = -150; g <= 150; g += 50) body += '<line x1="' + g + '" y1="-110" x2="' + g + '" y2="140" stroke="#f1f5f9"/>';
      for (var h = -100; h <= 140; h += 50) body += '<line x1="-150" y1="' + h + '" x2="150" y2="' + h + '" stroke="#f1f5f9"/>';
      if (ph === 2) body += '<rect x="' + X0 + '" y="' + Y0 + '" width="' + c.target + '" height="' + c.target + '" fill="#e2e8f0" stroke="#94a3b8" stroke-dasharray="4 3"/>';
      body += sq(c.ref, '#64748b', 'stroke-width="2.5"') +
        '<text x="' + (X0 + c.ref / 2) + '" y="' + (Y0 + c.ref / 2 + 5) + '" font-size="12" text-anchor="middle" fill="#64748b">' + c.ref + '</text>';
      if (ph === 1) {
        var p = pred == null ? 80 : pred;
        body += sq(p, '#f97316', 'stroke-width="2.5" stroke-dasharray="6 4"') +
          '<circle class="pm-h" id="pm-h" cx="' + (X0 + p) + '" cy="' + (Y0 + p) + '" r="9" fill="#f97316" stroke="#fff" stroke-width="2"/>' +
          (pred == null ? '<text x="' + (X0 + p + 12) + '" y="' + (Y0 + p + 22) + '" font-size="12" fill="#c2410c" font-weight="700">拖我</text>' : '');
      } else {
        body += sq(c.ask, '#f97316', 'stroke-width="2" stroke-dasharray="6 4" opacity=".55"') +
          sq(val, '#2563eb', 'stroke-width="3"');
      }
      body += '<text x="' + X0 + '" y="' + (Y0 - 8) + '" font-size="18">🤖</text>';
      return '<svg viewBox="' + VB + '" id="pm-svg" role="img" aria-label="舞台">' + body + '</svg>';
    }
    function needHtml() {
      var it = [['拉到最小（' + c.min + '）', touched.lo], ['拉到最大（' + c.max + '）', touched.hi], ['和灰色的一樣大', matched]];
      return '<div class="pm-need">' + it.map(function (x) { return '<span class="' + (x[1] ? 'ok' : '') + '">' + (x[1] ? '✅ ' : '⬜ ') + x[0] + '</span>'; }).join('') + '</div>';
    }
    function render() {
      var ph = phase();
      var tip = ph === 1
        ? '<div class="ph">① 先預測：「畫正方形 (' + c.ask + ')」會畫多大？</div>' +
          '灰色的是已經畫好的「畫正方形 (' + c.ref + ')」。把橘色虛線框右下角的 ● <b>拖到</b>你覺得的大小，再按「▶ 執行」對答案。' +
          '（拖不順可以用 −／＋ 按鈕）'
        : '<div class="ph">② 同一張卡片，填不同的數字</div>' +
          '拉滑桿改「畫正方形 ( )」裡面填的數字：<b>最小、最大都拉到</b>看看，再讓<b>藍色</b>正方形和<b>灰色</b>的一樣大 —— 灰色的邊長是多少，要你自己找。';
      host.innerHTML = '<div class="pm-tip">' + tip + '</div>' +
        '<div class="pm-cols">' + codeHtml() +
          '<div><div class="pm-stage" id="pm-stage">' + stageSvg() + '</div>' +
          (ph === 1
            ? '<div class="pm-row"><button class="pm-btn ghost" data-nudge="-10">−10</button><button class="pm-btn ghost" data-nudge="10">＋10</button>' +
              '<span style="font-weight:700;color:#c2410c">' + (pred == null ? '還沒預測' : '我預測：邊長約 ' + pred) + '</span>' +
              '<button class="pm-btn" id="pm-run">▶ 執行</button></div>'
            : '<div class="pm-row" style="display:block"><input type="range" class="pm-sl" id="pm-sl" min="' + c.min + '" max="' + c.max + '" step="10" value="' + val + '" aria-label="填的數字">' +
              '<div style="font-weight:800;color:#9f1239">填的數字 ＝ <span id="pm-val">' + val + '</span></div>' + (opts.shell && !matched ? '<button class="pm-btn" id="pm-same">✔ 藍色和灰色一樣大了</button>' : '') + '</div>' + needHtml()) +
          '</div></div>' +
        '<div id="pm-msgbox">' + msgHtml() + '</div><div id="pm-sumbox">' + sumHtml() + '</div>';
      bind();
    }
    function say(t, k) { msg = { t: t, c: k || 'info' }; }
    function msgHtml() { return msg ? '<div class="pm-msg ' + msg.c + '" id="pm-msg">' + msg.t + '</div>' : ''; }
    function sumHtml() {
      if (!(phase() === 2 && touched.lo && touched.hi && matched)) return '';
      return '<div class="pm-sum">★ 卡片上空了一格<b>「？」</b>：做法只寫一次，' +
        '用的時候填多少，它就走多少。<br>沒有這一格的話，50、100、150、200 就要寫<b>四張</b>卡片；' +
        '空一格，<b>一張</b>就夠了。<div><button class="pm-next" id="pm-next">看懂了，下一步 →</button></div></div>';
    }

    function setPred(s) {
      pred = Math.max(c.min, Math.min(c.max + 20, s));
      var svg = host.querySelector('#pm-stage');
      if (svg) svg.innerHTML = stageSvg();
      var lbl = host.querySelector('.pm-row span');
      if (lbl) lbl.textContent = '我預測：邊長約 ' + pred;
      bindHandle();
    }
    function run() {
      if (ran || passed) return;
      if (pred == null) { say('先把橘色虛線框<b>拖到</b>你預測的大小，再按「▶ 執行」。', 'info'); return render(); }
      ran = true; err = Math.abs(pred - c.ask); if (opts.onStage) opts.onStage(); if (err > 30 && opts.onMiss) opts.onMiss();
      say('▶ 實際畫出來是 <b>' + c.ask + '</b>（橘色虛線）—— 你預測 ' + pred + '，' + feelOf(pred, c.ask) +
          '<br>★ 填 ' + c.ask + ' 就是走 ' + c.ask + ' 步：邊長從 ' + c.ref + ' 變 ' + c.ask + '，正方形就大了 ' +
          (Math.round(c.ask / c.ref * 10) / 10) + ' 倍。', err <= 10 ? 'good' : 'info');
      render();
    }
    /* final：放開滑桿（change）才算數 —— 拖過去的途中剛好經過 160 不算「找到」 */
    function setVal(v, final) {
      val = Number(v);
      if (val <= c.min) touched.lo = true;
      if (val >= c.max) touched.hi = true;
      if (final && !opts.shell && val === c.target && !matched) { matched = true; say('✅ 一樣大了 —— 灰色的就是「畫正方形 (' + c.target + ')」。', 'good'); }
      /* ⚠️ 拖滑桿的時候**絕對不整頁重畫** —— 滑桿元素被換掉，手指底下的拖曳就斷了
         （Playwright 實際拖過：拖過 160 那一格時整頁重畫，滑桿停在 160，拉不到最大）。
         ⇒ 只換舞台、數字、打勾、訊息、總結。 */
      var st = host.querySelector('#pm-stage'); if (st) st.innerHTML = stageSvg();
      var cl = host.querySelector('#pm-call'); if (cl) cl.textContent = val;
      var vv = host.querySelector('#pm-val'); if (vv) vv.textContent = val;
      var nd = host.querySelector('.pm-need'); if (nd) nd.outerHTML = needHtml();
      var mb = host.querySelector('#pm-msgbox'); if (mb) mb.innerHTML = msgHtml();
      var sb = host.querySelector('#pm-sumbox');
      if (sb && !sb.innerHTML && sumHtml()) { sb.innerHTML = sumHtml(); bindNext(); }
    }

    /* ── 拖曳預測框（純幾何：量 SVG 的位置換成舞台座標）── */
    /* 關卡頁裡：要自己按「一樣大了」才算，拉過去剛好經過不算；按錯少一顆愛心 */
    function same() {
      if (matched || passed) return;
      if (val === c.target) { matched = true; say('✅ 一樣大了 —— 灰色的就是「畫正方形 (' + c.target + ')」。', 'good'); }
      else { say('還沒一樣大：藍色比灰色<b>' + (val > c.target ? '大' : '小') + '</b>了一點，再拉拉看。', 'bad'); if (opts.onMiss) opts.onMiss(); }
      render();
    }
    var drag = false;
    function svgPoint(e) {
      var s = host.querySelector('#pm-svg'), b = s && s.getBoundingClientRect();
      if (!b || !b.width) return null;
      return { x: -150 + (e.clientX - b.left) / b.width * 300, y: -110 + (e.clientY - b.top) / b.height * 250 };
    }
    function onDown(e) { if (phase() !== 1) return; drag = true; onMove(e); if (e.preventDefault) e.preventDefault(); }
    function onMove(e) {
      if (!drag) return;
      var p = svgPoint(e); if (p) setPred(sideFromPoint(p.x, p.y, c));
    }
    function onUp() { drag = false; }
    function bindHandle() {}

    function bind() {
      bindHandle();
      var st = host.querySelector('#pm-stage');
      /* ⚠️ 整個舞台都按得下去（不只那個小圓點）—— 平板上手指點不準那麼小的點 */
      if (st) { st.addEventListener('pointerdown', onDown); st.addEventListener('pointermove', onMove); st.addEventListener('pointerup', onUp); st.addEventListener('pointerleave', onUp); st.addEventListener('pointercancel', onUp); }
      [].forEach.call(host.querySelectorAll('[data-nudge]'), function (b) {
        b.addEventListener('click', function () { setPred((pred == null ? 80 : pred) + Number(b.getAttribute('data-nudge'))); });
      });
      var r = host.querySelector('#pm-run'); if (r) r.addEventListener('click', run);
      var eq = host.querySelector('#pm-same'); if (eq) eq.addEventListener('click', same);
      var sl = host.querySelector('#pm-sl');
      if (sl) { sl.addEventListener('input', function () { setVal(sl.value); }); sl.addEventListener('change', function () { setVal(sl.value, true); }); }
      bindNext();
    }
    function bindNext() {
      var nx = host.querySelector('#pm-next');
      if (nx) nx.addEventListener('click', function () {
        if (passed) return;
        passed = true;
        if (opts.onPass) opts.onPass(badgeOf(err == null ? 999 : err));
      });
    }

    return {
      destroy: function () { host.innerHTML = ''; },
      /* 測試用：jsdom 量不到版面 */
      _pred: setPred, _val: function (v) { setVal(v); setVal(v, true); },
      _state: function () { return { pred: pred, ran: ran, err: err, val: val, touched: Object.assign({}, touched), matched: matched, passed: passed, msg: msg && msg.t }; }
    };
  }

  var RULE = '參數是副程式上多開的一格：副程式只寫一次「移動 (邊長) 點」，呼叫時填多少就走多少 —— 一個副程式畫得出任何大小。';

  function goal(lab) {
    var c = cfgOf(lab);
    return {
      why: '上一關的副程式只會畫一種大小。這一步親手試：<b>參數</b>填不同的數字，同一個副程式就畫出不同大小。',
      pass: '① 把虛線框<b>拖到</b>你預測的「畫正方形 (' + c.ask + ')」大小，再執行對答案 ' +
            '② 拉滑桿：最小（' + c.min + '）、最大（' + c.max + '）都拉到，並讓藍色正方形和灰色的一樣大。'
    };
  }

  function vary(l) { var r = 40 + 10 * Math.floor(Math.random() * 3), a, t; do { a = 80 + 10 * Math.floor(Math.random() * 8); t = 80 + 10 * Math.floor(Math.random() * 11); } while (a === t || t === (l || {}).max); return { ref: r, ask: a, target: t }; }
  global.PARAMLAB = {
    vary: vary, STAY: true,
    goal: goal,
    VERSION: VERSION,
    RULE: RULE,
    INFO: { param: { icon: '🎚️', name: '參數調音台', rule: RULE } },
    mount: mount,
    _sideFromPoint: sideFromPoint,
    _badgeOf: badgeOf,
    _feelOf: feelOf,
    _cfgOf: cfgOf
  };
})(typeof window !== 'undefined' ? window : this);
