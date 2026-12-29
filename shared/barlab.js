/* =====================================================================
   光照儀表板：暖身＋三個檢核（11502 5016B 第二節：光照度 × LED 矩陣）
   ---------------------------------------------------------------------
   ★ 老師 2026-12-17：下學期四節＝兩個輸入 × 兩個輸出；這是第二個組合。
   ★★ 骨架同上學期：**先講你認為會怎樣 → 再執行 → 說對了才算**（引擎 shared/labkit.js）。

   暖身（BARWARM）：8×8 LED 矩陣的座標 —— 都要親手點
     ① 點亮 (x, y)　　有刻度：x 往右、y 往下，**都從 0 開始**
     ② 讀出座標　　　沒有刻度：一顆亮著，它是 (幾, 幾)？
     ③ 畫直線　　　　照一小段程式（x 從 a 開始、重複 n 次）點出會亮的那幾條

   檢核（BARLAB）：
     A 能預測　光照讀值 → 格數＝對應(光照, 0→1023, 0→8)，**小數捨去**
     B 能解釋　x 從 1 開始 ⇒ 最左邊那條永遠不亮、滿格時第 8 條畫到外面
     C 能調整　自己填「對應」後面兩個數字（亮滿幾條、要不要反過來）

   ⚠️ 換算照 Arduino map()（整數、小數捨去）—— 和 runanim.js 的 b2、頁面模擬器同一條。
   ⚠️ 光照先當成類比讀值 0～1023（同 blindlab.js 的說明）。
   ===================================================================== */
(function (global) {
  'use strict';

  var LUX_MAX = 1023, BARS = 8, DARK = 150;

  function LK() {
    if (!global.LABKIT) throw new Error('barlab 需要 shared/labkit.js（請先載入它）');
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
  /** Arduino map()：整數運算、小數捨去 */
  function amap(x, a, b, c, d) { return Math.trunc((x - a) * (d - c) / (b - a)) + c; }
  function blankMx() { var a = []; for (var y = 0; y < 8; y++) a.push([0, 0, 0, 0, 0, 0, 0, 0]); return a; }
  var BULB = ['..####..', '.#....#.', '#......#', '#......#', '.#....#.', '..#..#..', '..####..', '..####..'];

  /** 程式跑一圈之後矩陣的樣子。start／hi 給 B 的「x 從 1 開始」與 C 的「對應」用。 */
  function meter(lux, o) {
    o = o || {};
    var lo = o.lo == null ? 0 : o.lo, hi = o.hi == null ? BARS : o.hi, start = o.start == null ? 0 : o.start;
    var mx = blankMx(), icon = lux < DARK && !o.noIcon, bars = amap(lux, 0, LUX_MAX, lo, hi), lost = 0;
    if (icon) {
      for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) mx[y][x] = BULB[y].charAt(x) === '#' ? 1 : 0;
    } else {
      for (var k = 0, cx = start; k < bars; k++, cx++) {
        if (cx < 0 || cx > 7) { lost++; continue; }                   // ⚠️ 畫到矩陣外面：看不到
        for (var yy = 0; yy < 8; yy++) mx[yy][cx] = 1;
      }
    }
    return { bars: bars, icon: icon, mx: mx, lost: lost };
  }

  /* ═══ 畫面 ═══════════════════════════════════════════ */
  var CSS = '' +
  '.ba-mx{display:inline-grid;gap:4px;padding:8px;background:#111;border-radius:10px;border:2px solid #334155}' +
  '.ba-cell{border-radius:50%;background:#3f0d0d;border:none;padding:0}' +
  '.ba-cell.on{background:#ef4444;box-shadow:0 0 8px rgba(239,68,68,.9)}' +
  '.ba-cell.hit{outline:3px solid #facc15;outline-offset:1px}' +
  '.ba-cell.pick{background:#7f1d1d;outline:2px dashed #fca5a5}' +
  'button.ba-cell{cursor:pointer}button.ba-cell:hover{outline:2px solid #fca5a5}' +
  '.ba-lab{font-size:11px;font-weight:900;color:#94a3b8;text-align:center;align-self:center}' +
  '.ba-wrap{display:flex;justify-content:center;margin:12px 0}' +
  '.ba-in{font-size:20px;font-weight:900;width:80px;padding:8px 10px;border:2px solid #cbd5e1;border-radius:12px;text-align:center}';
  function ensureCss() {
    LK().ensureCss();
    if (document.getElementById('barlab-css')) return;
    var st = document.createElement('style');
    st.id = 'barlab-css'; st.textContent = CSS;
    document.head.appendChild(st);
  }
  /** 8×8 矩陣。o: { size, labels, click（變成按鈕）, hit:[x,y] 黃框, cols:{x:true} 選了哪幾條（虛線） } */
  function matrixHtml(mx, o) {
    o = o || {};
    var sz = o.size || 22, lab = !!o.labels, out = '';
    var cols = (lab ? 'auto ' : '') + 'repeat(8,' + sz + 'px)';
    if (lab) { out += '<span></span>'; for (var i = 0; i < 8; i++) out += '<span class="ba-lab">' + i + '</span>'; }
    for (var y = 0; y < 8; y++) {
      if (lab) out += '<span class="ba-lab" style="padding-right:4px">' + y + '</span>';
      for (var x = 0; x < 8; x++) {
        var on = mx && mx[y] && mx[y][x];
        var cls = 'ba-cell' + (on ? ' on' : '') + (o.hit && o.hit[0] === x && o.hit[1] === y ? ' hit' : '') +
                  (o.cols && o.cols[x] && !on ? ' pick' : '');
        out += o.click
          ? '<button class="' + cls + '" data-x="' + x + '" data-y="' + y + '" style="width:' + sz + 'px;height:' + sz + 'px" aria-label="(' + x + ', ' + y + ')"></button>'
          : '<span class="' + cls + '" style="width:' + sz + 'px;height:' + sz + 'px;display:block"></span>';
      }
    }
    return '<div class="ba-wrap"><div><div class="ba-mx" style="grid-template-columns:' + cols + '">' + out + '</div>' +
      (lab ? '<div class="ba-lab" style="margin-top:4px">x 往右 →　　y 往下 ↓</div>' : '') + '</div></div>';
  }
  function oneDot(x, y) { var m = blankMx(); m[y][x] = 1; return m; }

  /* ═══ 暖身 ═══════════════════════════════════════════ */
  function pt(rng, prev) {
    for (var g = 0; g < 30; g++) {
      var p = { x: ri(rng, 0, 7), y: ri(rng, 0, 7) };
      if (p.x === p.y) continue;                              // ⚠️ x、y 一樣的話看不出有沒有搞反
      if (!prev || prev.x !== p.x || prev.y !== p.y) return p;
    }
    return { x: 5, y: 2 };
  }
  function caseLine(rng, prev) {
    for (var g = 0; g < 30; g++) {
      var c = { start: ri(rng, 0, 3), n: ri(rng, 2, 4) };
      if (c.start + c.n > 8) continue;
      if (!prev || prev.start !== c.start || prev.n !== c.n) return c;
    }
    return { start: 0, n: 3 };
  }

  function warmMount(el, opts) {
    opts = opts || {};
    ensureCss();
    var md = LK().md;
    var rng = rngFrom(opts.seed);
    var node = 1, tries = { 1: 0, 2: 0, 3: 0 };
    var p1 = pt(rng, null), p2 = pt(rng, p1), line = caseLine(rng, null), cols = {};
    var shown = null;

    function steps() {
      return LK().tabsHtml([1, 2, 3], { 1: '① 點亮 (x, y)', 2: '② 讀出座標', 3: '③ 畫直線' }, node,
                           { 1: node > 1, 2: node > 2, 3: false });
    }
    function draw(msg, cls) {
      var body;
      if (node === 1) {
        body = '<div class="dl-ask">🟥 LED 矩陣有 8×8＝64 顆燈。程式用 <b>(x, y)</b> 叫出其中一顆：' +
          '<b>x 往右數、y 往下數，都從 0 開始</b>。<br>點一下 <b>(' + p1.x + ', ' + p1.y + ')</b> 那一顆。</div>' +
          matrixHtml(shown ? oneDot(shown[0], shown[1]) : blankMx(), { labels: true, click: true, size: 28 });
      } else if (node === 2) {
        body = '<div class="dl-ask">這一次<b>沒有刻度</b>。亮著的那一顆是 (幾, 幾)？</div>' +
          matrixHtml(oneDot(p2.x, p2.y), { size: 28 }) +
          '<div class="dl-row" style="justify-content:center;font-weight:900;font-size:18px">( <input class="ba-in" id="ba-x" inputmode="numeric" placeholder="x"> , ' +
          '<input class="ba-in" id="ba-y" inputmode="numeric" placeholder="y"> ) <button class="dl-go" id="ba-go2">送出</button></div>';
      } else {
        body = '<div class="dl-ask">一小段程式：<br><span style="font-family:monospace;font-size:14px">變數 x 設為 ' + line.start +
          '｜重複 ' + line.n + ' 次｛ LED 矩陣 點亮直線 x、變數 x 改變 1 ｝</span><br>' +
          '「點亮直線 x」＝第 x 條<b>直的</b>整條亮起來。⚠️ 先講：會亮哪幾條？<b>點一下那幾條</b>（點任何一格都算那一條），再按「執行」。</div>' +
          matrixHtml(blankMx(), { labels: true, click: true, size: 26, cols: cols }) +
          '<div class="dl-row" style="justify-content:center"><span class="dl-note">你選了：' +
          (Object.keys(cols).length ? Object.keys(cols).sort().map(function (k) { return 'x＝' + k; }).join('、') : '（還沒選）') +
          '</span><button class="dl-go" id="ba-go3">▶ 執行</button></div>';
      }
      el.innerHTML = '<div class="dl-wrap">' + steps() + body +
        (msg ? '<div class="dl-msg ' + (cls || 'bad') + '">' + md(msg) + '</div>' : '') + '</div>';
      bind();
    }
    function tap(x, y) {
      if (node === 1) {
        tries[1]++;
        shown = [x, y];
        if (x === p1.x && y === p1.y) { node = 2; shown = null; return draw('✅ 對了：(' + x + ', ' + y + ') ＝ 往右數第 ' + (x + 1) + ' 格、往下數第 ' + (y + 1) + ' 格（因為從 0 開始數）。', 'good'); }
        var why = (x === p1.y && y === p1.x) ? '你把 **x 和 y 搞反了**：x 是左右（往右數）、y 是上下（往下數）。'
                : (x === p1.x - 1 || y === p1.y - 1 || x === p1.x + 1 || y === p1.y + 1) ? '差一格 —— 記得**從 0 開始數**：最左邊那一格是 x＝0。'
                : '';
        var old = p1; p1 = pt(rng, p1);
        return draw('你點的是 **(' + x + ', ' + y + ')**，不是 (' + old.x + ', ' + old.y + ')。' + why + '　**換一顆**：點 (' + p1.x + ', ' + p1.y + ')。', 'bad');
      }
      if (node === 3) {
        if (cols[x]) delete cols[x]; else cols[x] = true;
        draw('', '');
      }
    }
    function go2() {
      tries[2]++;
      var gx = String((el.querySelector('#ba-x') || {}).value || '').trim(), gy = String((el.querySelector('#ba-y') || {}).value || '').trim();
      if (gx === '' || gy === '') return draw('兩格都要填。', 'bad');
      if (Number(gx) === p2.x && Number(gy) === p2.y) { node = 3; return draw('✅ 對了：(' + p2.x + ', ' + p2.y + ')。', 'good'); }
      var swap = Number(gx) === p2.y && Number(gy) === p2.x;
      var old = p2; p2 = pt(rng, p2);
      draw('不對，剛才那一顆是 **(' + old.x + ', ' + old.y + ')**。' + (swap ? '你把 x 和 y 搞反了 —— 先寫左右（x），再寫上下（y）。' : '從最左上角 (0, 0) 開始數。') + '　**換一顆**。', 'bad');
    }
    function go3() {
      tries[3]++;
      var want = [], i;
      for (i = 0; i < line.n; i++) want.push(line.start + i);
      var got = Object.keys(cols).map(Number).sort(function (a, b) { return a - b; });
      if (got.join() === want.join()) {
        el.innerHTML = '<div class="dl-wrap">' + LK().tabsHtml([1, 2, 3], { 1: '① 點亮 (x, y)', 2: '② 讀出座標', 3: '③ 畫直線' }, 0, { 1: true, 2: true, 3: true }) +
          matrixHtml(meter(1023, { hi: line.n, start: line.start, noIcon: true }).mx, { labels: true, size: 22 }) +
          '<div class="dl-msg good">' + md('✅ 亮的是 ' + want.map(function (v) { return 'x＝' + v; }).join('、') + '：x 從 ' + line.start + ' 開始，每畫一條就加 1。\n🎉 暖身完成：(x, y) 都從 0 開始、x 往右 y 往下、一條一條畫的時候 x 會跟著加。').replace(/\n/g, '<br>') + '</div></div>';
        if (typeof opts.onDone === 'function') opts.onDone({ tries: tries });
        return;
      }
      var old = line;
      line = caseLine(rng, line); cols = {};
      draw('執行結果：亮的是 **' + want.map(function (v) { return 'x＝' + v; }).join('、') + '**（從 x＝' + old.start + ' 開始，畫 ' + old.n + ' 條，每次加 1）。　**換一題**。', 'bad');
    }
    function bind() {
      el.querySelectorAll('button.ba-cell').forEach(function (b) {
        b.addEventListener('click', function () { tap(Number(b.getAttribute('data-x')), Number(b.getAttribute('data-y'))); });
      });
      var g2 = el.querySelector('#ba-go2'); if (g2) g2.addEventListener('click', go2);
      var g3 = el.querySelector('#ba-go3'); if (g3) g3.addEventListener('click', go3);
    }
    draw('', '');
    return { node: function () { return node; }, tries: function () { return tries; },
             p1: function () { return p1; }, p2: function () { return p2; }, line: function () { return line; }, tap: tap };
  }

  /* ═══ 檢核 ═══════════════════════════════════════════ */
  /* ── A：光照 → 格數 ──
     ★ 一定會抽到「差一點點就進位」的讀值（例如 1022 → 7、384 → 3）—— 小數捨去是這一題的重點。 */
  function caseA(rng, prev) {
    for (var g = 0; g < 40; g++) {
      var lux;
      if (rng() < 0.4) {                                          // 剛好在某一條的前一點點
        var k = ri(rng, 2, 8);
        lux = Math.ceil(k * LUX_MAX / BARS) - ri(rng, 1, 3);
      } else lux = ri(rng, DARK + 10, LUX_MAX);
      if (rng() < 0.12) lux = LUX_MAX;
      var c = { lux: lux, answer: amap(lux, 0, LUX_MAX, 0, BARS) };
      if (!prev || prev.lux !== c.lux) return c;
    }
    return { lux: 1022, answer: 7 };
  }
  function sayA(pred, c) {
    var n = Number(String(pred).trim()), exact = c.lux * BARS / LUX_MAX;
    if (isFinite(n) && n === Math.round(exact) && n !== c.answer)
      return '⚠️ 你是**四捨五入**的。算出來是 ' + exact.toFixed(2) + '，「對應」會把小數**捨去** —— 所以是 ' + c.answer + '。';
    return c.lux + ' × 8 ÷ 1023 ＝ ' + exact.toFixed(2) + '，小數捨去 ⇒ ' + c.answer + ' 條。';
  }

  /* ── B：x 從 1 開始 ── 三組不同的東西，壞的是同一個原因 */
  var CASES_B = [
    { key: 'light', thing: '光照儀表板',
      code: '變數 x 設為 <b>1</b>｜重複 格數 次｛ 點亮直線 x、x 改變 1 ｝',
      symptom: '矩陣**最左邊那一條永遠不亮**；光照最亮的時候，長條也只看得到 7 條。',
      fixes: [
        { key: 'zero', good: true, text: '把「變數 x 設為 1」改成「設為 0」',
          after: '長條從最左邊開始長；最亮的時候 8 條全部亮滿。' },
        { key: 'plus', good: false, text: '把格數加 1：重複 (格數 ＋ 1) 次',
          after: '多畫一條，但還是從第二條開始 —— 最左邊仍然是空的，最亮的時候還有兩條畫到矩陣外面。' },
        { key: 'map', good: false, text: '把「對應」改成 0 → 7',
          after: '變成最多 7 條，最左邊照樣是空的 —— 問題沒有解決，只是讓長條更短。' }
      ] },
    { key: 'vol', thing: '音量表',
      code: '變數 x 設為 <b>1</b>｜重複 音量格數 次｛ 點亮直線 x、x 改變 1 ｝',
      symptom: '音樂很小聲的時候（只該亮 1 條），**矩陣一條都看不到**，好像沒有聲音。',
      fixes: [
        { key: 'zero', good: true, text: '把「變數 x 設為 1」改成「設為 0」',
          after: '小聲的時候最左邊那一條會亮；聲音越大，長條往右長。' },
        { key: 'louder', good: false, text: '把喇叭開大聲一點',
          after: '聲音大的時候看得到了，但小聲那一條還是不見 —— 程式沒改。' },
        { key: 'right', good: false, text: '改成從右邊開始畫：x 設為 7、每次改變 −1',
          after: '⚠️ 也能動，但長條從右邊往左長，和其他表不一樣；而且這不是原來的問題（原來的問題是少畫了最左邊那一條）。' }
      ] },
    { key: 'batt', thing: '電量格',
      code: '變數 x 設為 <b>1</b>｜重複 電量格數 次｛ 點亮直線 x、x 改變 1 ｝',
      symptom: '充飽電的時候應該 8 格全亮，可是**最左邊空一格**，看起來像沒充飽。',
      fixes: [
        { key: 'zero', good: true, text: '把「變數 x 設為 1」改成「設為 0」',
          after: '充飽時 8 格全亮，最左邊那一格也亮了。' },
        { key: 'clear', good: false, text: '拿掉「LED 矩陣 全部清除」',
          after: '電量變少的時候，舊的長條會留著不會變短 —— 而且最左邊還是空的。' },
        { key: 'eight', good: false, text: '再多接一個矩陣',
          after: '多出來的燈用不到；最左邊那一格照樣是空的 —— 問題在起點，不在燈不夠。' }
      ] }
  ];
  function caseB(rng, prev) { return LK().pick(rng, CASES_B, prev); }
  var SAY = {
    need: [
      { name: '矩陣的座標從 0 開始（最左邊那一條是 0）',
        any: ['0', '零', '第一條', '最左', '左邊', '開頭', '起點'] },
      { name: '從 1 開始會少一條、多的畫到外面',
        any: ['少', '沒亮', '不亮', '外面', '超出', '看不到', '空', '漏', '跑出', '不見'] }
    ],
    min: 8, full: 1,
    /* ⚠️ 提示不可以含上面任何一個關鍵字（測試會擋） */
    hints: [
      '回想暖身：你點 (x, y) 的時候，矩陣上最前面那一條直的，x 是幾？',
      '句型：「矩陣最＿＿＿那一條是 x 等於＿＿＿，如果從 1 開始畫，那一條就會＿＿＿＿。」',
      '想想排隊報數：如果班長規定第一個人喊「一」，可是點名簿上第一個人的號碼是另一個數字，那個人會怎樣？'
    ]
  };
  function saySpec(c) {
    c = c || CASES_B[0];
    var good = c.fixes.filter(function (f) { return f.good; })[0] || {};
    return { need: SAY.need, full: SAY.full, min: SAY.min, hints: SAY.hints,
             q: '為什麼 x 要從 0 開始，不能從 1 開始？',
             src: ['為什麼 x 要從 0 開始，不能從 1 開始', good.text || '', good.after || '', c.symptom] };
  }
  function judgeSay(text, c) { return LK().judgeSay(text, saySpec(c)); }
  function reviewSay(text, res, opts, c) {
    var spec = saySpec(c);
    return LK().reviewSay(text, res, { student: opts && opts.student, unit: '5016b2-u2-B', q: spec.q, spec: spec });
  }

  /* ── C：自己填「對應」後面兩個數字 ── */
  var GOALS = [
    { key: 'full', want: [0, 8], text: '越亮亮越多條，最亮的時候 **8 條全亮**' },
    { key: 'half', want: [0, 4], text: '矩陣右半邊要留給別的顯示：越亮亮越多條，最亮的時候**只亮左邊 4 條**' },
    { key: 'rev', want: [8, 0], text: '夜燈電量表：**越暗亮越多條**，全暗的時候 8 條全亮、最亮的時候一條都不亮' },
    { key: 'rev4', want: [4, 0], text: '**越暗亮越多條**，但最多只用左邊 4 條：全暗的時候 4 條、最亮的時候 0 條' }
  ];
  function caseC(rng, prev) { return LK().pick(rng, GOALS, prev); }
  function judgeC(a, b, c) {
    var s1 = String(a == null ? '' : a).trim(), s2 = String(b == null ? '' : b).trim();
    if (s1 === '' || s2 === '' || !isFinite(Number(s1)) || !isFinite(Number(s2))) return { ok: false, how: 'bad' };
    var n1 = Number(s1), n2 = Number(s2);
    if (n1 === c.want[0] && n2 === c.want[1]) return { ok: true, how: 'fit' };
    if (n1 === c.want[1] && n2 === c.want[0]) return { ok: false, how: 'swap' };
    if (Math.max(n1, n2) > 8) return { ok: false, how: 'over' };
    if ((n1 < n2) === (c.want[0] < c.want[1])) return { ok: false, how: 'size' };
    return { ok: false, how: 'dir' };
  }
  function sayC(r, c) {
    if (r.how === 'fit') return '✅ 對了 —— ' + c.text.replace(/\*\*/g, '');
    if (r.how === 'swap') return '⛔ 兩個數字**對調**了：長條會動，但方向整個反過來（變亮反而變短）。第一格＝光照 0（全暗）的時候亮幾條，第二格＝光照 1023（最亮）的時候亮幾條。';
    if (r.how === 'over') return '⛔ 矩陣只有 **8 條**直線，超過 8 的那幾條會畫到矩陣外面，看不到。';
    if (r.how === 'size') return '⛔ 方向對了，但**最多亮幾條**不對 —— 再看一次目標。';
    if (r.how === 'dir') return '⛔ 方向不對。先想：**全暗**（光照 0）的時候要亮幾條？**最亮**（1023）的時候呢？照這個順序填。';
    return '兩格都要填數字。';
  }

  function chkMount(el, opts) {
    opts = opts || {};
    ensureCss();
    var esc = LK().esc, md = LK().md;
    var rng = rngFrom(opts.seed);
    var step = 'A', done = { A: false, B: false, C: false }, tries = { A: 0, B: 0, C: 0 };
    var aCase = caseA(rng, null), bCase = caseB(rng, null), cCase = caseC(rng, null);
    var bPicked = false, bFix = null, sayText = '', sayBusy = false, sayFails = 0;

    function tabs() { return LK().tabsHtml(['A', 'B', 'C'], { A: 'A 會亮幾條', B: 'B 為什麼從 0 開始', C: 'C 自己調換算' }, step, done); }
    function view(inner, msg, cls) {
      el.innerHTML = '<div class="dl-wrap">' + tabs() + inner +
        (msg ? '<div class="dl-msg ' + (cls || 'bad') + '">' + md(msg) + '</div>' : '') + '</div>';
      bind();
    }
    function viewA(msg, cls, old) {
      view('<div class="dl-ask">程式寫的是：<br><span style="font-family:monospace;font-size:14px">格數 ← 對應 (光照, 0 → 1023, 0 → 8)</span><br>' +
        '<span class="dl-note">讀法：光照 0 對到 0 條、1023 對到 8 條，中間照比例；算出來有小數的話<b>捨去</b>。</span><br>' +
        '現在讀到的光照是 <b>' + aCase.lux + '</b>。⚠️ 先講：<b>格數</b>是多少？</div>' +
        (old ? '<div class="dl-note" style="text-align:center">📌 剛才那一題的結果：光照 ' + old.lux + ' → ' + old.answer + ' 條</div>' + matrixHtml(meter(old.lux).mx, { size: 18 }) : '') +
        '<div class="dl-row">格數 <input class="dl-num" id="ba-pred" inputmode="numeric" placeholder="?"> <button class="dl-go" id="ba-runA">送出並執行</button></div>', msg, cls);
    }
    function doA() {
      tries.A++;
      var v = String((el.querySelector('#ba-pred') || {}).value || '').trim();
      if (v !== '' && Number(v) === aCase.answer) {
        done.A = true; step = 'B';
        return viewB('✅ A 完成：光照 ' + aCase.lux + ' → ' + aCase.answer + ' 條。', 'good');
      }
      var old = aCase, msg = '不對：' + sayA(v, old);
      aCase = caseA(rng, old);
      viewA(msg + '　**換一題**再試一次。', 'bad', old);
    }
    function goodFix() { return bCase.fixes.filter(function (f) { return f.good; })[0]; }
    function viewB(msg, cls) {
      var head = '<div class="dl-ask">下面這個<b>' + esc(bCase.thing) + '</b>的程式<b>從 x＝1 開始畫</b>：<br>' +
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
        viewB('⚠️ ' + (res.why || '') + '　再想一次：矩陣上最前面那一條直的，x 是幾？從 1 開始畫的話，它會怎樣？', 'bad');
      });
    }
    function passB(res) {
      done.B = true; step = 'C';
      if (typeof opts.onSay === 'function') opts.onSay(sayText, res);
      viewC('✅ B 完成：' + (res.why || '你說得出為什麼 x 要從 0 開始。'), 'good');
    }
    function viewC(msg, cls) {
      view('<div class="dl-ask">🎚️ 目標：' + md(cCase.text) + '<br>' +
        '<span class="dl-note"><b>第一格</b>＝光照 0（全暗）的時候亮幾條；<b>第二格</b>＝光照 1023（最亮）的時候亮幾條。矩陣最多 8 條。</span></div>' +
        '<div class="dl-row" style="font-family:monospace;font-weight:900">格數 ← 對應 (光照, 0 → 1023, ' +
        '<input class="ba-in" id="ba-lo" placeholder="暗"> → <input class="ba-in" id="ba-hi" placeholder="亮">)</div>' +
        '<div class="dl-row"><button class="dl-go" id="ba-runC">送出並執行</button></div>', msg, cls);
    }
    function doC() {
      tries.C++;
      var r = judgeC((el.querySelector('#ba-lo') || {}).value, (el.querySelector('#ba-hi') || {}).value, cCase);
      if (!r.ok) return LK().keep(el, function () { viewC(sayC(r, cCase), 'bad'); });
      done.C = true;
      el.innerHTML = '<div class="dl-wrap">' + tabs() + '<div class="dl-msg good">' + md(
        '🎉 三個檢核都完成了！\n你證明了三件事：**算得出**光照換成幾條（小數捨去）、' +
        '**說得出**為什麼 x 要從 0 開始、**自己調得出**「對應」的範圍與方向。').replace(/\n/g, '<br>') + '</div></div>';
      if (typeof opts.onDone === 'function') opts.onDone({ tries: tries });
    }
    function bind() {
      var a = el.querySelector('#ba-runA'); if (a) a.addEventListener('click', doA);
      var c = el.querySelector('#ba-runC'); if (c) c.addEventListener('click', doC);
      var s = el.querySelector('#dl-runB'); if (s) s.addEventListener('click', doSay);
      var t = el.querySelector('#dl-say'); if (t) t.addEventListener('input', function () { sayText = t.value; });
      el.querySelectorAll('[data-fix]').forEach(function (b) { b.addEventListener('click', function () { doB(b.getAttribute('data-fix')); }); });
      el.querySelectorAll('[data-pred]').forEach(function (b) { b.addEventListener('click', function () { doPred(b.getAttribute('data-pred')); }); });
    }
    viewA('', '');
    return { step: function () { return step; }, tries: function () { return tries; }, say: function () { return sayText; },
             aCase: function () { return aCase; }, bCase: function () { return bCase; }, cCase: function () { return cCase; },
             bFix: function () { return bFix; } };
  }

  var common = { LUX_MAX: LUX_MAX, BARS: BARS, DARK: DARK, BULB: BULB, amap: amap, meter: meter,
                 blankMx: blankMx, matrixHtml: matrixHtml, ensureCss: ensureCss };
  global.BARWARM = Object.assign({ pt: pt, caseLine: caseLine, mount: warmMount }, common);
  global.BARLAB = Object.assign({ CASES_B: CASES_B, GOALS: GOALS, SAY: SAY,
    caseA: caseA, sayA: sayA, caseB: caseB, saySpec: saySpec, judgeSay: judgeSay, reviewSay: reviewSay,
    caseC: caseC, judgeC: judgeC, sayC: sayC, mount: chkMount }, common);
})(typeof window !== 'undefined' ? window : globalThis);
