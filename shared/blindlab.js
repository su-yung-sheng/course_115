/* =====================================================================
   自動百葉窗：暖身＋三個檢核（11502 5016B 第一節：光照度 × 伺服馬達）
   ---------------------------------------------------------------------
   ★ 老師 2026-12-17：下學期 5016B 改回上學期的規格（四節實作＋第五節專題文件），
     元件換成 輸入：光照度、搖桿；輸出：MAX7219 8×8 LED 矩陣、伺服馬達。
     兩兩配成四節，這是第一節（光照度 × 伺服馬達）。

   ★★ 骨架和上學期五節一模一樣：**先講你認為會怎樣 → 再執行 → 說對了才算**。
      引擎在 shared/labkit.js（換一題、用自己的話說、AI 只加分），這一支只寫內容。

   暖身（BLINDWARM，三個節點，依序解鎖）：
     ① 光照度感測器　越亮讀值越大（0～1023）—— 兩端都要親手拉到才出題
     ② 伺服馬達　　　「角度設為 90」是**轉到 90 停住**，不是「轉 90 度」；
                       再設一次 90 不會再轉（和上學期直流馬達「轉幾秒」對照）
     ③ 門檻　　　　　「大於 700」不含 700 本身

   檢核（BLINDLAB）：
     A 能預測　百葉窗現在的角度＋光照讀值 → 執行一圈後葉片在幾度（連對兩題）
     B 能解釋　兩條線寫成同一個數字 ⇒ 傍晚雲飄過，百葉窗轉來轉去
     C 能調整　自己填遮光門檻、打開門檻、遮光角度

   ⚠️ 數字只有一份（SHUT／OPEN／ANGLE）：頁面上的模擬器、程式、模擬任務、執行結果動畫
      都要和這裡一樣（blindlab.test.js 會比對）。
   ⚠️ 腳位老師之後補（2026-12-17：「腳位之後再補上」）——程式裡先不寫腳位。
   ⚠️ 光照度先當成類比讀值 0～1023、越亮越大（光敏電阻模組的讀法）。
      如果教具其實是數位光照度感測器（讀 lux），LUX_MAX 與門檻要一起改。
   ===================================================================== */
(function (global) {
  'use strict';

  var LUX_MAX = 1023;
  var SHUT = 700, OPEN = 400;          // 超過 700 遮起來；低於 400 才打開；中間不動
  var ANGLE = 90, FLAT = 0;            // 遮起來＝葉片立起來 90 度；打開＝葉片平放 0 度

  function LK() {
    if (!global.LABKIT) throw new Error('blindlab 需要 shared/labkit.js（請先載入它）');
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

  /** 程式跑一圈之後，伺服馬達的角度。★ 中間那一段兩個「如果」都不成立 ⇒ 維持原本的角度。 */
  function step(angle, lux, shut, open, to) {
    shut = shut == null ? SHUT : shut; open = open == null ? OPEN : open; to = to == null ? ANGLE : to;
    if (lux > shut) return to;
    if (lux < open) return FLAT;
    return angle;
  }

  /* ═══ 畫面元件 ═════════════════════════════════════════ */
  var CSS = '' +
  '.bl-stage{background:#f8fafc;border:2px solid #e2e8f0;border-radius:14px;padding:14px;margin:12px 0}' +
  '.bl-row{display:flex;gap:16px;align-items:center;justify-content:center;flex-wrap:wrap}' +
  '.bl-win{width:150px;height:120px;border:6px solid #94a3b8;border-radius:6px;position:relative;overflow:hidden;background:linear-gradient(#bae6fd,#e0f2fe)}' +
  '.bl-sun{position:absolute;right:10px;top:8px;font-size:26px;transition:opacity .2s}' +
  '.bl-slat{position:absolute;left:4px;right:4px;background:#a16207;border-radius:2px;transition:height .35s,transform .35s}' +
  '.bl-num{text-align:center;font-weight:900}' +
  '.bl-num b{display:block;font-size:28px;font-family:ui-monospace,monospace}' +
  '.bl-cap{font-size:12px;color:#64748b;font-weight:700}' +
  '.bl-range{width:100%;height:34px;accent-color:#eab308;cursor:pointer}' +
  '.bl-ticks{display:flex;justify-content:space-between;font-size:12px;font-weight:900;color:#94a3b8}' +
  '.bl-servo{width:110px;height:110px;display:block}.bl-stage>.bl-servo{margin:0 auto}' +
  '.bl-angs{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:8px}' +
  '.bl-angs button{border:2px solid #cbd5e1;background:#fff;border-radius:10px;padding:6px 10px;font-weight:900;cursor:pointer}' +
  '.bl-angs button.on{border-color:#7c3aed;background:#f5f3ff;color:#5b21b6}' +
  '.bl-ok{color:#047857;font-weight:900}' +
  '.bl-in{font-size:20px;font-weight:900;width:100px;padding:8px 10px;border:2px solid #cbd5e1;border-radius:12px;text-align:center}';

  function ensureCss() {
    LK().ensureCss();
    if (document.getElementById('blindlab-css')) return;
    var st = document.createElement('style');
    st.id = 'blindlab-css'; st.textContent = CSS;
    document.head.appendChild(st);
  }

  /** 百葉窗：角度 0＝葉片平放（光進得來）、90＝葉片立起來（全擋住）。lux 決定窗外多亮。 */
  function blindsHtml(angle, lux) {
    var a = Math.max(0, Math.min(180, angle || 0));
    var cover = Math.sin(a * Math.PI / 180);            // 0～1：擋住多少
    var h = Math.round(3 + 15 * cover), out = '';
    for (var i = 0; i < 6; i++) out += '<div class="bl-slat" style="top:' + (4 + i * 19) + 'px;height:' + h + 'px"></div>';
    var sun = lux == null ? 1 : Math.max(.15, lux / LUX_MAX);
    return '<div class="bl-win" style="filter:brightness(' + (0.55 + 0.45 * sun).toFixed(2) + ')">' +
           '<div class="bl-sun" style="opacity:' + sun.toFixed(2) + '">☀️</div>' + out + '</div>';
  }
  /** 伺服馬達（上視圖）：白色擺臂指向角度。0 度指向右邊、90 度指向上面、180 度指向左邊。 */
  function servoSvg(angle, target) {
    var a = (angle || 0) * Math.PI / 180, x = 55 + 38 * Math.cos(a), y = 62 - 38 * Math.sin(a);
    var tg = '';
    if (target != null) {
      var b = target * Math.PI / 180;
      tg = '<line x1="55" y1="62" x2="' + (55 + 44 * Math.cos(b)).toFixed(1) + '" y2="' + (62 - 44 * Math.sin(b)).toFixed(1) +
           '" stroke="#f59e0b" stroke-width="3" stroke-dasharray="5 4"/>';
    }
    return '<svg class="bl-servo" viewBox="0 0 110 80" aria-label="伺服馬達 ' + Math.round(angle || 0) + ' 度">' +
      '<path d="M15 62 A40 40 0 0 1 95 62" fill="none" stroke="#e2e8f0" stroke-width="10"/>' +
      '<text x="99" y="76" font-size="9" fill="#94a3b8">0°</text><text x="50" y="14" font-size="9" fill="#94a3b8">90°</text>' +
      '<text x="0" y="76" font-size="9" fill="#94a3b8">180°</text>' + tg +
      '<rect x="35" y="52" width="40" height="22" rx="4" fill="#1d4ed8"/>' +
      '<line x1="55" y1="62" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="#f8fafc" stroke-width="8" stroke-linecap="round"/>' +
      '<line x1="55" y1="62" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="#334155" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="55" cy="62" r="5" fill="#f8fafc" stroke="#334155"/></svg>';
  }

  /* ═══ 暖身 ═══════════════════════════════════════════
     ★ 進場券：三個節點都要**親手操作**才出題（下學期程式設計互動體驗同一個原則）。 */
  /* ① 光照度：兩端都拉到之後才出的題目（答錯換一題） */
  var Q1 = [
    { key: 'cover', q: '把手掌**蓋住**感測器，讀值會怎樣？',
      opts: [{ k: 'down', t: '變小（光進不去）', ok: true }, { k: 'up', t: '變大' }, { k: 'same', t: '不變（光照度只看天氣）' }],
      why: '光照度感測器只看**照到它身上的光**。手蓋住，照進去的光變少，讀值就變小 —— 不管外面天氣多好。' },
    { key: 'night', q: '晚上把教室的燈全關掉，讀值最接近哪一個？',
      opts: [{ k: 'low', t: '接近 0', ok: true }, { k: 'high', t: '接近 1023' }, { k: 'mid', t: '固定在 512' }],
      why: '越暗讀值越小。全暗的時候接近 0；正午太陽直射才會接近 1023。' },
    { key: 'lamp', q: '拿手電筒**直接照**感測器，讀值會怎樣？',
      opts: [{ k: 'up', t: '變大', ok: true }, { k: 'down', t: '變小' }, { k: 'same', t: '不變（感測器只量陽光）' }],
      why: '它不分陽光還是燈光，只看照到多少光。越亮讀值越大。' }
  ];
  /* ② 伺服馬達：已經在這個角度，再執行一次「設為同一個角度」 */
  var Q2 = {
    q: '伺服馬達**已經停在 90 度**。程式再執行一次「設定 伺服馬達 角度 90」，擺臂會怎樣？',
    opts: [{ k: 'stay', t: '不動 —— 它已經在 90 度了', ok: true },
           { k: 'more', t: '再轉 90 度，變成 180 度' },
           { k: 'loop', t: '轉一整圈又回到 90 度' }],
    why: '「角度 90」是**位置**，不是「再轉多少」。伺服馬達自己知道擺臂在哪裡，已經在 90 就不動 —— ' +
         '所以它不必像上學期的直流馬達那樣「轉幾秒就停」，也不怕同一行被執行很多次。'
  };
  /* ③ 門檻：「大於」不含等於 */
  function caseQ3(rng, prev) {
    var picks = [SHUT, SHUT + 1, SHUT - 1, SHUT + ri(rng, 20, 200), SHUT - ri(rng, 20, 200)];
    for (var g = 0; g < 20; g++) {
      var v = picks[ri(rng, 0, picks.length - 1)];
      if (!prev || prev.v !== v) return { v: v, yes: v > SHUT };
    }
    return { v: SHUT, yes: false };
  }

  function warmMount(el, opts) {
    opts = opts || {};
    ensureCss();
    var md = LK().md, esc = LK().esc;
    var rng = rngFrom(opts.seed);
    var node = 1, tries = { 1: 0, 2: 0, 3: 0 };
    var lux = 500, seenHi = false, seenLo = false;
    var q1 = LK().pick(rng, Q1, null), q1opts = shuffle(q1.opts, rng);
    var target = [30, 45, 60, 120, 135, 150][ri(rng, 0, 5)], angle = 0, setTo = 0, reached = false;
    var q2opts = shuffle(Q2.opts, rng);
    var q3 = caseQ3(rng, null);

    function steps() {
      return LK().tabsHtml([1, 2, 3], { 1: '① 光照度感測器', 2: '② 伺服馬達', 3: '③ 門檻' }, node,
                           { 1: node > 1, 2: node > 2, 3: false });
    }
    function draw(msg, cls) {
      var body = '';
      if (node === 1) {
        body =
          '<div class="dl-ask">☀️ 光照度感測器把「照到多少光」變成一個數字：<b>0～' + LUX_MAX + '</b>。' +
          '<br><span class="dl-note">先親手試：把下面的天色拉到<b>最亮</b>，也拉到<b>最暗</b>，看讀值怎麼變。</span></div>' +
          '<div class="bl-stage"><div class="bl-row">' + blindsHtml(0, lux) +
          '<div class="bl-num"><span class="bl-cap">讀到的光照度</span><b data-r="lux">' + lux + '</b>' +
          '<span class="bl-cap">最暗 0 ～ 最亮 ' + LUX_MAX + '</span></div></div>' +
          '<input type="range" class="bl-range" id="bl-lux" min="0" max="' + LUX_MAX + '" value="' + lux + '" aria-label="天色">' +
          '<div class="bl-ticks"><span>🌙 暗</span><span>亮 ☀️</span></div>' +
          '<div class="dl-note" style="text-align:center">最亮 ' + (seenHi ? '<span class="bl-ok">✅</span>' : '⬜') +
          '　最暗 ' + (seenLo ? '<span class="bl-ok">✅</span>' : '⬜') + '</div></div>' +
          (seenHi && seenLo
            ? '<div class="dl-ask">' + md(q1.q) + '</div>' + q1opts.map(function (o) {
                return '<button class="dl-opt" data-q1="' + o.k + '">' + esc(o.t) + '</button>';
              }).join('')
            : '<div class="dl-note">兩端都拉到之後，題目才會出現。<span style="font-size:12px">（拉不動的話：點一下拉桿，再按鍵盤的 Home／End）</span></div>');
      } else if (node === 2) {
        body =
          '<div class="dl-ask">⚙️ 伺服馬達的擺臂只能轉 <b>0～180 度</b>。程式寫「角度 60」，它就<b>轉到 60 度那個位置停住</b>。' +
          '<br>先親手試：讓擺臂停在 <b>' + target + ' 度</b>（虛線那裡）。</div>' +
          '<div class="bl-stage" style="text-align:center">' + servoSvg(angle, reached ? null : target) +
          '<div class="bl-cap">擺臂現在在 <b data-r="ang">' + angle + '</b> 度</div>' +
          '<div class="dl-row" style="justify-content:center">設定 伺服馬達 角度 ' +
          '<input class="bl-in" id="bl-set" inputmode="numeric" value="' + setTo + '"> ' +
          '<button class="dl-go" id="bl-run2">▶ 執行這一行</button></div>' +
          '<div class="bl-angs">' + [0, 30, 45, 60, 90, 120, 135, 150, 180].map(function (v) {
            return '<button data-ang="' + v + '">' + v + '</button>';
          }).join('') + '</div></div>' +
          (reached
            ? '<div class="dl-ask">' + md(Q2.q) + '</div>' + q2opts.map(function (o) {
                return '<button class="dl-opt" data-q2="' + o.k + '">' + esc(o.t) + '</button>';
              }).join('')
            : '<div class="dl-note">擺臂停在 ' + target + ' 度之後，題目才會出現。</div>');
      } else {
        body =
          '<div class="dl-ask">🚦 百葉窗的程式寫：<span style="font-family:monospace">如果 光照 &gt; ' + SHUT + ' 則 葉片轉到 90 度（遮起來）</span>' +
          '<br>現在讀到的光照是 <b>' + q3.v + '</b>。⚠️ 先講：這一行<b>會不會</b>讓百葉窗遮起來？</div>' +
          '<button class="dl-opt" data-q3="yes">會遮起來</button>' +
          '<button class="dl-opt" data-q3="no">不會（這一行不成立）</button>';
      }
      el.innerHTML = '<div class="dl-wrap">' + steps() + body +
        (msg ? '<div class="dl-msg ' + (cls || 'bad') + '">' + md(msg) + '</div>' : '') + '</div>';
      bind();
    }
    function setLux(v) {
      lux = Math.max(0, Math.min(LUX_MAX, Math.round(v)));
      var before = seenHi && seenLo;
      if (lux >= LUX_MAX - 23) seenHi = true;
      if (lux <= 23) seenLo = true;
      if (!before && seenHi && seenLo) return draw('👍 兩端都看過了：越亮讀值越大、越暗越小。', 'good');
      var n = el.querySelector('[data-r="lux"]'); if (n) n.textContent = lux;
      var w = el.querySelector('.bl-win'); if (w) w.outerHTML = blindsHtml(0, lux);
      var ticks = el.querySelectorAll('.bl-stage .dl-note .bl-ok, .bl-stage .dl-note');
      if (ticks.length && (seenHi || seenLo)) {
        var nt = el.querySelector('.bl-stage > .dl-note');
        if (nt) nt.innerHTML = '最亮 ' + (seenHi ? '<span class="bl-ok">✅</span>' : '⬜') + '　最暗 ' + (seenLo ? '<span class="bl-ok">✅</span>' : '⬜');
      }
    }
    function runAngle() {
      var t = String((el.querySelector('#bl-set') || {}).value || '').trim(), n = Number(t);
      if (t === '' || !isFinite(n)) return draw('角度要填一個數字（0～180）。', 'bad');
      if (n < 0 || n > 180) return draw('⚠️ 伺服馬達只能轉到 **0～180 度**。' + n + ' 度它轉不到 —— 實機上它會停在最邊邊，或是卡住發出聲音。', 'bad');
      setTo = Math.round(n); angle = setTo;
      if (!reached && angle === target) { reached = true; return draw('✅ 擺臂停在 ' + target + ' 度了 —— 它自己停住，不必告訴它「轉幾秒」。', 'good'); }
      draw(reached ? '' : (angle === target ? '' : '擺臂停在 ' + angle + ' 度。目標是 ' + target + ' 度。'), 'bad');
    }
    function doQ1(k) {
      tries[1]++;
      var o = q1.opts.filter(function (x) { return x.k === k; })[0];
      if (o && o.ok) { node = 2; return draw('✅ ' + q1.why, 'good'); }
      var why = q1.why;
      q1 = LK().pick(rng, Q1, q1); q1opts = shuffle(q1.opts, rng);
      draw('不對。' + why + '　**換一題**再試一次。', 'bad');
    }
    function doQ2(k) {
      tries[2]++;
      var o = Q2.opts.filter(function (x) { return x.k === k; })[0];
      if (o && o.ok) { node = 3; return draw('✅ ' + Q2.why, 'good'); }
      /* 答錯：再親手做一次（換一個角度），親眼看「再設一次」不會動 */
      reached = false; q2opts = shuffle(Q2.opts, rng);
      var old = target;
      while (target === old) target = [30, 45, 60, 120, 135, 150][ri(rng, 0, 5)];
      draw('不對 —— 試試看：擺臂到了目標之後，**再按一次「執行這一行」**，看它有沒有動。換一個角度：讓它停在 ' + target + ' 度。', 'bad');
    }
    function doQ3(k) {
      tries[3]++;
      var said = k === 'yes';
      if (said === q3.yes) {
        var msg = '✅ ' + (q3.v === SHUT ? '剛好等於 ' + SHUT + ' **不算大於**，這一行不成立。' : q3.v + (q3.yes ? ' 比 ' + SHUT + ' 大，成立 —— 遮起來。' : ' 沒有比 ' + SHUT + ' 大，不成立。'));
        el.innerHTML = '<div class="dl-wrap">' + LK().tabsHtml([1, 2, 3], { 1: '① 光照度感測器', 2: '② 伺服馬達', 3: '③ 門檻' }, 0, { 1: true, 2: true, 3: true }) +
          '<div class="dl-msg good">' + md(msg + '\n🎉 暖身完成：越亮讀值越大、伺服馬達「轉到幾度」、門檻的「大於」不含等於。').replace(/\n/g, '<br>') + '</div></div>';
        if (typeof opts.onDone === 'function') opts.onDone({ tries: tries });
        return;
      }
      var old = q3; q3 = caseQ3(rng, q3);
      draw('不對。讀值 ' + old.v + (old.v === SHUT ? ' **剛好等於** ' + SHUT + ' —— 「大於」不包含等於。' : (old.yes ? ' 比 ' + SHUT + ' 大，這一行成立。' : ' 沒有比 ' + SHUT + ' 大，這一行不成立。')) + '　**換一題**。', 'bad');
    }
    function bind() {
      var r = el.querySelector('#bl-lux');
      if (r) r.addEventListener('input', function () { setLux(Number(r.value)); });
      var run = el.querySelector('#bl-run2'); if (run) run.addEventListener('click', runAngle);
      var inp = el.querySelector('#bl-set');
      if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') runAngle(); });
      el.querySelectorAll('[data-ang]').forEach(function (b) {
        b.addEventListener('click', function () { var i = el.querySelector('#bl-set'); if (i) i.value = b.getAttribute('data-ang'); runAngle(); });
      });
      el.querySelectorAll('[data-q1]').forEach(function (b) { b.addEventListener('click', function () { doQ1(b.getAttribute('data-q1')); }); });
      el.querySelectorAll('[data-q2]').forEach(function (b) { b.addEventListener('click', function () { doQ2(b.getAttribute('data-q2')); }); });
      el.querySelectorAll('[data-q3]').forEach(function (b) { b.addEventListener('click', function () { doQ3(b.getAttribute('data-q3')); }); });
    }
    draw('', '');
    return { node: function () { return node; }, tries: function () { return tries; },
             setLux: setLux, lux: function () { return lux; }, target: function () { return target; },
             q1: function () { return q1; }, q3: function () { return q3; } };
  }

  /* ═══ 檢核 ═══════════════════════════════════════════ */
  /* ── A：現在的角度＋光照 → 跑一圈之後幾度？ ──────────────
     ★ 一半的題目落在**中間那一段**（400～700）：兩個「如果」都不成立 ⇒ 維持原本的角度。
       這是這一節最容易想錯的地方（學生會以為「不夠亮就打開」）。
     ⚠️ 只有兩個答案（0／90），要**連對兩題**才算，不然猜也有一半。 */
  function caseA(rng, prev) {
    for (var g = 0; g < 30; g++) {
      var from = rng() < 0.5 ? FLAT : ANGLE, zone = rng(), lux;
      if (zone < 0.5) lux = ri(rng, OPEN, SHUT);                 // 中間（含兩條線本身）
      else if (zone < 0.75) lux = ri(rng, SHUT + 1, 1000);
      else lux = ri(rng, 30, OPEN - 1);
      if (rng() < 0.15) lux = rng() < 0.5 ? SHUT : OPEN;       // 剛好踩在線上
      var c = { from: from, lux: lux, answer: step(from, lux) };
      if (!prev || prev.from !== c.from || prev.lux !== c.lux) return c;
    }
    return { from: ANGLE, lux: 550, answer: ANGLE };
  }
  function sayA(pick, c) {
    if (c.lux >= OPEN && c.lux <= SHUT) {
      if (c.lux === SHUT) return '⚠️ ' + SHUT + ' **剛好等於**門檻 —— 「大於 ' + SHUT + '」不成立；它也沒有小於 ' + OPEN + '。兩個「如果」都不成立，葉片**維持原本的 ' + c.from + ' 度**。';
      if (c.lux === OPEN) return '⚠️ ' + OPEN + ' **剛好等於**門檻 —— 「小於 ' + OPEN + '」不成立。兩個「如果」都不成立，葉片**維持原本的 ' + c.from + ' 度**。';
      return '⚠️ ' + c.lux + ' 落在 ' + OPEN + '～' + SHUT + ' **中間**：沒有大於 ' + SHUT + '、也沒有小於 ' + OPEN + ' —— 兩個「如果」都不成立，程式什麼都不做，葉片**維持原本的 ' + c.from + ' 度**。';
    }
    if (c.lux > SHUT) return c.lux + ' 大於 ' + SHUT + '，第一個「如果」成立 ⇒ 轉到 ' + ANGLE + ' 度（已經在 ' + ANGLE + ' 度的話就不動）。';
    return c.lux + ' 小於 ' + OPEN + '，第二個「如果」成立 ⇒ 轉到 ' + FLAT + ' 度。';
  }

  /* ── B：兩條線寫成同一個數字 ─────────────────────────
     ⚠️ 三組不同的東西，壞的是同一個原因（和上學期每一節的 B 一樣）。 */
  var CASES_B = [
    { key: 'blind', thing: '百葉窗',
      code: '如果 光照 &gt; <b>600</b> 則 角度 90｜如果 光照 &lt; <b>600</b> 則 角度 0',
      symptom: '傍晚雲一直飄過去，光照在 590～610 之間跳來跳去 —— 百葉窗整個下午**轉來轉去**，伺服馬達一直喀喀響。',
      fixes: [
        { key: 'gap', good: true, text: '把兩條線分開：超過 700 才遮、低於 400 才打開',
          after: '光照在 590～610 跳的時候，兩個條件都不成立，葉片停在原本的位置不動了；真的變很亮或很暗才會轉。' },
        { key: 'wait', good: false, text: '把「等待 0.5 秒」改成「等待 5 秒」',
          after: '還是會轉來轉去，只是每 5 秒轉一次；而且太陽真的出來的時候，也要等 5 秒才會遮。' },
        { key: 'motor', good: false, text: '換一顆力氣比較大的伺服馬達',
          after: '轉得更用力了，但還是一樣轉來轉去 —— 問題不在馬達，在那兩個一樣的數字。' }
      ] },
    { key: 'net', thing: '溫室遮陽網',
      code: '如果 光照 &gt; <b>800</b> 則 收網角度 180｜如果 光照 &lt; <b>800</b> 則 收網角度 0',
      symptom: '多雲的中午光照在 780～820 之間跳，遮陽網**一下展開、一下收起來**，植物一下曬一下不曬。',
      fixes: [
        { key: 'gap', good: true, text: '把兩條線分開：超過 850 才展開、低於 600 才收起來',
          after: '雲飄過的那一點點變化不會再讓網子動，只有真的變很亮或變暗才會動。' },
        { key: 'avg', good: false, text: '把 800 改成 900',
          after: '只是把「轉來轉去」搬到 900 附近 —— 光照在 880～920 跳的時候還是一樣。' },
        { key: 'slow', good: false, text: '讓伺服馬達轉慢一點',
          after: '轉得慢，但還是一直轉；網子在半空中來回，反而更糟。' }
      ] },
    { key: 'coop', thing: '雞舍自動門',
      code: '如果 光照 &lt; <b>300</b> 則 門的角度 0（關門）｜如果 光照 &gt; <b>300</b> 則 門的角度 90（開門）',
      symptom: '黃昏天色慢慢變暗的那十幾分鐘，光照在 300 上下跳，雞舍的門**開了又關、關了又開**，雞被夾到。',
      fixes: [
        { key: 'gap', good: true, text: '把兩條線分開：低於 200 才關門、超過 450 才開門',
          after: '黃昏在 300 附近跳的時候，門停在原本的位置；天真的黑了（低於 200）才關一次。' },
        { key: 'once', good: false, text: '把「如果」改成「重複 2 次」',
          after: '只是讓它多轉一次，問題完全沒解決，門還是開開關關。' },
        { key: 'night', good: false, text: '在晚上把教具的電源拔掉',
          after: '門就停在拔電那一刻的樣子，可能是開著的 —— 而且自動門變成要人去顧。' }
      ] }
  ];
  function caseB(rng, prev) { return LK().pick(rng, CASES_B, prev); }

  var SAY = {
    need: [
      { name: '兩條線中間留一段不動作',
        any: ['中間', '一段', '緩衝', '不動', '不會動', '不轉', '範圍', '空間', '間隔', '距離', '分開', '差'] },
      { name: '避免一直開開關關（來回轉）',
        any: ['一直', '來回', '反覆', '跳', '開開關關', '轉來轉去', '抖', '不停', '頻繁', '一下'] }
    ],
    min: 8, full: 1,
    /* ⚠️ 提示不可以含上面任何一個關鍵字（測試會擋） */
    hints: [
      '回想剛才的執行結果：光照在那一個數字附近上上下下的時候，葉片在做什麼？改好之後呢？',
      '句型：「如果兩個數字寫成一樣，光照在那附近時葉片會＿＿＿＿；分成兩個數字之後，光照在兩個數字之間時葉片會＿＿＿＿。」',
      '想想家裡的冷氣：設定 26 度，它是到 26.0 就停、26.1 就開嗎？它為什麼不那樣做？'
    ]
  };
  function saySpec(c) {
    c = c || CASES_B[0];
    var good = c.fixes.filter(function (f) { return f.good; })[0] || {};
    return { need: SAY.need, full: SAY.full, min: SAY.min, hints: SAY.hints,
             q: '為什麼遮起來和打開要用兩個不一樣的數字？',
             src: ['為什麼遮起來和打開要用兩個不一樣的數字', good.text || '', good.after || '', c.symptom] };
  }
  function judgeSay(text, c) { return LK().judgeSay(text, saySpec(c)); }
  function reviewSay(text, res, opts, c) {
    var spec = saySpec(c);
    return LK().reviewSay(text, res, { student: opts && opts.student, unit: '5016b2-u1-B', q: spec.q, spec: spec });
  }

  /* ── C：自己填三個數字 ───────────────────────────────── */
  var GOALS = [
    { key: 'strong', shut: 800, open: 300, angle: 90,
      text: '陽光**很強（超過 800）**才全遮（葉片 90 度）；天色暗到 **300 以下**才打開' },
    { key: 'half', shut: 650, open: 350, angle: 45,
      text: '超過 **650** 就**半遮**（葉片斜 45 度）；低於 **350** 才打開' },
    { key: 'class', shut: 500, open: 200, angle: 90,
      text: '教室要看投影片：超過 **500** 就全遮（葉片 90 度）；低於 **200** 才打開' },
    { key: 'tilt', shut: 750, open: 450, angle: 60,
      text: '超過 **750** 就把葉片斜到 **60 度**；低於 **450** 才打開' }
  ];
  function caseC(rng, prev) { return LK().pick(rng, GOALS, prev); }
  function judgeC(shut, open, angle, c) {
    var v = [shut, open, angle].map(function (x) { return String(x == null ? '' : x).trim(); });
    if (v.some(function (x) { return x === '' || !isFinite(Number(x)); })) return { ok: false, how: 'bad' };
    var s = Number(v[0]), o = Number(v[1]), a = Number(v[2]);
    if (a < 0 || a > 180) return { ok: false, how: 'range' };
    if (s === c.open && o === c.shut) return { ok: false, how: 'swap' };
    if (s <= o) return { ok: false, how: 'overlap' };
    if (s !== c.shut || o !== c.open) return { ok: false, how: 'num' };
    if (a !== c.angle) return { ok: false, how: 'angle' };
    return { ok: true, how: 'fit' };
  }
  function sayC(r, c) {
    if (r.how === 'fit') return '✅ 對了 —— ' + c.text.replace(/\*\*/g, '');
    if (r.how === 'swap') return '⛔ 兩個門檻**對調**了：遮光那一格比打開那一格還小。光照在中間的時候兩個條件**同時成立**，每跑一圈就轉一次 —— 一直開開關關。';
    if (r.how === 'overlap') return '⛔ 遮光門檻要**比打開門檻大**，中間才會留一段「什麼都不做」。現在沒有留，百葉窗會轉來轉去。';
    if (r.how === 'range') return '⛔ 伺服馬達只能轉到 0～180 度。';
    if (r.how === 'angle') return '⛔ 門檻對了，但**葉片的角度**不對 —— 再看一次目標要葉片轉到幾度。';
    if (r.how === 'num') return '⛔ 數字和目標不一樣。第一格＝超過多少才遮、第二格＝低於多少才打開。';
    return '三格都要填數字。';
  }

  function chkMount(el, opts) {
    opts = opts || {};
    ensureCss();
    var esc = LK().esc, md = LK().md;
    var rng = rngFrom(opts.seed);
    var step2 = 'A', done = { A: false, B: false, C: false }, tries = { A: 0, B: 0, C: 0 };
    var aCase = caseA(rng, null), streak = 0;
    var bCase = caseB(rng, null), cCase = caseC(rng, null);
    var bPicked = false, bFix = null, sayText = '', sayBusy = false, sayFails = 0;

    function tabs() {
      return LK().tabsHtml(['A', 'B', 'C'], { A: 'A 會轉到幾度', B: 'B 為什麼要兩條線', C: 'C 自己調門檻' }, step2, done);
    }
    function view(inner, msg, cls) {
      el.innerHTML = '<div class="dl-wrap">' + tabs() + inner +
        (msg ? '<div class="dl-msg ' + (cls || 'bad') + '">' + md(msg) + '</div>' : '') + '</div>';
      bind();
    }

    /* ── A ── */
    function viewA(msg, cls, shown) {
      var show = shown || null;
      view(
        '<div class="dl-ask">程式（每 0.5 秒跑一圈）：<br>' +
        '<span style="font-family:monospace;font-size:14px">如果 光照 &gt; ' + SHUT + ' 則 角度 90｜如果 光照 &lt; ' + OPEN + ' 則 角度 0</span><br>' +
        '葉片現在在 <b>' + aCase.from + ' 度</b>（' + (aCase.from === ANGLE ? '遮著' : '打開') + '），讀到的光照是 <b>' + aCase.lux + '</b>。<br>' +
        '⚠️ 先講：跑完一圈，葉片在<b>幾度</b>？' +
        '<span class="dl-note">（要連對兩題 —— 現在連對 ' + streak + ' 題）</span></div>' +
        '<div class="bl-stage"><div class="bl-row">' +
          (show ? blindsHtml(show.answer, show.lux) + servoSvg(show.answer) : blindsHtml(aCase.from, aCase.lux) + '<div style="font-size:40px">❓</div>') +
        '</div>' + (show ? '<div class="dl-note" style="text-align:center">📌 剛才那一題的結果：' + show.from + ' 度、光照 ' + show.lux + ' → <b>' + show.answer + ' 度</b></div>' : '') + '</div>' +
        '<button class="dl-opt" data-a="' + FLAT + '">0 度（打開）</button>' +
        '<button class="dl-opt" data-a="' + ANGLE + '">90 度（遮起來）</button>', msg, cls);
    }
    function doA(v) {
      tries.A++;
      var old = aCase, ok = Number(v) === old.answer;
      aCase = caseA(rng, old);
      if (ok) {
        streak++;
        if (streak >= 2) {
          done.A = true; step2 = 'B';
          return viewB('✅ A 完成：' + sayA(v, old).replace(/^⚠️ /, ''), 'good');
        }
        return viewA('✅ 對了：' + sayA(v, old).replace(/^⚠️ /, '') + '　再一題。', 'good', old);
      }
      streak = 0;
      viewA('執行結果：**' + old.answer + ' 度**。' + sayA(v, old) + '　**換一題**（連對要重新算）。', 'bad', old);
    }

    /* ── B ── 三階段：選修法 → 先講會看到什麼 → 用自己的話說 */
    function goodFix() { return bCase.fixes.filter(function (f) { return f.good; })[0]; }
    function viewB(msg, cls) {
      var head = '<div class="dl-ask">下面這個<b>' + esc(bCase.thing) + '</b>的兩條線<b>寫成同一個數字</b>：<br>' +
        '<span style="font-family:monospace;font-size:14px">' + bCase.code + '</span><br>' + md(bCase.symptom) + '　你會怎麼修？</div>';
      if (bFix) {
        return view(head + '<div class="dl-note">你選的是：<b>' + esc(bFix.text) + '</b></div>' +
          '<div class="dl-ask" style="margin-top:14px">⚠️ 先講：<b>改完之後會看到什麼？</b></div>' +
          shuffle(bCase.fixes, rng).map(function (f) {
            return '<button class="dl-opt" data-pred="' + f.key + '">' + esc(f.after) + '</button>';
          }).join(''), msg, cls);
      }
      view(head + (bPicked
        ? '<div class="dl-note">✅ 你選的是：<b>' + esc(goodFix().text) + '</b></div>' +
          LK().sayHtml({ q: saySpec(bCase).q, text: sayText, busy: sayBusy, hints: saySpec(bCase).hints, fails: sayFails })
        : shuffle(bCase.fixes, rng).map(function (f) {
            return '<button class="dl-opt" data-fix="' + f.key + '">' + esc(f.text) + '</button>';
          }).join('')), msg, cls);
    }
    function doB(key) {
      tries.B++;
      bFix = bCase.fixes.filter(function (x) { return x.key === key; })[0] || null;
      viewB('', '');
    }
    function doPred(key) {
      var f = bFix, predOk = key === f.key;
      bFix = null;
      if (f.good && predOk) {
        bPicked = true;
        return viewB('✅ 你不但修對了，也**說得出**會發生什麼。　**最後一步**：說說看為什麼。', 'good');
      }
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
        viewB('⚠️ ' + (res.why || '') + '　再想一次：光照在 ' + OPEN + '～' + SHUT + ' 之間的時候，程式會做什麼？', 'bad');
      });
    }
    function passB(res) {
      done.B = true; step2 = 'C';
      if (typeof opts.onSay === 'function') opts.onSay(sayText, res);
      viewC('✅ B 完成：' + (res.why || '你說得出為什麼要用兩個數字。'), 'good');
    }

    /* ── C ── */
    function viewC(msg, cls) {
      view(
        '<div class="dl-ask">🎚️ 目標：' + md(cCase.text) + '<br>' +
        '<span class="dl-note">三格都要自己填。光照 0～' + LUX_MAX + '、伺服馬達 0～180 度。</span></div>' +
        '<div class="dl-row" style="font-family:monospace;font-weight:900">如果 光照 &gt; <input class="bl-in" id="bl-shut" placeholder="遮"> 則 角度 ' +
        '<input class="bl-in" id="bl-ang" placeholder="幾度"></div>' +
        '<div class="dl-row" style="font-family:monospace;font-weight:900">如果 光照 &lt; <input class="bl-in" id="bl-open" placeholder="開"> 則 角度 0</div>' +
        '<div class="dl-row"><button class="dl-go" id="bl-runC">送出並執行</button></div>', msg, cls);
    }
    function doC() {
      tries.C++;
      var q = function (id) { return (el.querySelector(id) || {}).value; };
      var r = judgeC(q('#bl-shut'), q('#bl-open'), q('#bl-ang'), cCase);
      if (!r.ok) return LK().keep(el, function () { viewC(sayC(r, cCase), 'bad'); });
      done.C = true;
      el.innerHTML = '<div class="dl-wrap">' + tabs() + '<div class="dl-msg good">' + md(
        '🎉 三個檢核都完成了！\n你證明了三件事：**算得出**葉片會轉到幾度（包括中間那一段「維持原樣」）、' +
        '**說得出**為什麼要兩條線、**自己調得出**門檻和角度。').replace(/\n/g, '<br>') + '</div></div>';
      if (typeof opts.onDone === 'function') opts.onDone({ tries: tries });
    }

    function bind() {
      el.querySelectorAll('[data-a]').forEach(function (b) { b.addEventListener('click', function () { doA(b.getAttribute('data-a')); }); });
      el.querySelectorAll('[data-fix]').forEach(function (b) { b.addEventListener('click', function () { doB(b.getAttribute('data-fix')); }); });
      el.querySelectorAll('[data-pred]').forEach(function (b) { b.addEventListener('click', function () { doPred(b.getAttribute('data-pred')); }); });
      var s = el.querySelector('#dl-runB'); if (s) s.addEventListener('click', doSay);
      var t = el.querySelector('#dl-say'); if (t) t.addEventListener('input', function () { sayText = t.value; });
      var c = el.querySelector('#bl-runC'); if (c) c.addEventListener('click', doC);
    }

    viewA('', '');
    return { step: function () { return step2; }, tries: function () { return tries; }, say: function () { return sayText; },
             aCase: function () { return aCase; }, bCase: function () { return bCase; }, cCase: function () { return cCase; },
             bFix: function () { return bFix; } };
  }

  var common = { LUX_MAX: LUX_MAX, SHUT: SHUT, OPEN: OPEN, ANGLE: ANGLE, FLAT: FLAT, step: step,
                 blindsHtml: blindsHtml, servoSvg: servoSvg, ensureCss: ensureCss };
  global.BLINDWARM = Object.assign({ Q1: Q1, Q2: Q2, caseQ3: caseQ3, mount: warmMount }, common);
  global.BLINDLAB = Object.assign({ CASES_B: CASES_B, GOALS: GOALS, SAY: SAY,
    caseA: caseA, sayA: sayA, caseB: caseB, saySpec: saySpec, judgeSay: judgeSay, reviewSay: reviewSay,
    caseC: caseC, judgeC: judgeC, sayC: sayC, mount: chkMount }, common);
})(typeof window !== 'undefined' ? window : globalThis);
