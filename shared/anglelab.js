/* =====================================================================
   小貓繞一圈（第 3 關 4-2-3 正多邊形）
   ---------------------------------------------------------------------
   ★ 老師 2026-12-17：參考 5016B，用「一定要手動才能完成」的操作教概念，不要全是選擇題；
     5016B 用的是「旋轉」—— 這一關就用**轉旋鈕**決定每次右轉幾度。
   ⇒ 小貓要畫**正五邊形**：走一條邊、轉一個角，重複 5 次。
     · 角度只能用**轉的**（或 −／＋ 按鈕，轉不順的退路），不能打字。
     · 按「▶ 走一圈」：圖形沒合起來 ⇒ 舞台上看得到缺口，訊息講「5 × 你轉的 = 多少度，比 360 多／少多少」。
     · 合起來才過。
     · 加碼（不強制）：轉到某個角度會畫出**星形** —— 5 次 × 144 = 720，繞了兩圈也合得起來。
       （概念檢測第 4 題「六條邊轉 120 度看起來也閉合」問的就是這件事。）

   ★ 答案不外露：推導那一步用的是六邊形、十邊形，拼圖是四、六、十邊形；
     這裡的五邊形是新的，72 度要他自己轉出來（推導學到的 360 ÷ N 這時候派上用場）。

   ★ 舞台照 Scratch：面向右、右轉 ⇒ 圖形往下長。

   ⚠️ 體驗不算星、不影響通關；badge（1～3，看走了幾圈才合起來）只存給老師看。

   用法：
     ANGLELAB.mount(host, { n: 5, side: 70, start: 90, big: true, onPass: fn })
   ===================================================================== */
(function (global) {
  'use strict';

  var VERSION = '2026-12-17-anglelab';
  var MIN = 0, MAX = 180;

  /* ── 規則（純函式）──────────────────────────────── */
  /** 從 (x0, y0)、面向右，走 n 次：移動 side、右轉 a 度。回傳每一個轉角的座標（畫面座標，y 往下）。 */
  function walk(n, side, a, x0, y0) {
    var pts = [{ x: x0, y: y0 }], h = 0, x = x0, y = y0;
    for (var i = 0; i < n; i++) {
      x += side * Math.cos(h * Math.PI / 180);
      y += side * Math.sin(h * Math.PI / 180);
      pts.push({ x: x, y: y });
      h += a;                                    // 畫面座標 y 往下 ⇒ 右轉＝角度變大
    }
    return pts;
  }
  function gapOf(pts) {
    var a = pts[0], b = pts[pts.length - 1];
    return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
  }
  /** 這一次走完的判定 */
  function verdictOf(n, side, a) {
    var total = n * a, gap = gapOf(walk(n, side, a, 0, 0));
    var closed = gap < 0.5 && a > 0;
    return {
      total: total, gap: gap, closed: closed,
      poly: closed && total === 360,             // 繞一圈：正多邊形
      star: closed && total > 360,               // 繞好幾圈：星形（或重複描）
      turns: total / 360
    };
  }
  /** 拖旋鈕：游標相對圓心的角度（從正上方順時針，0～360）→ 夾在 0～180，轉到底就卡住（不會從 180 跳回 0） */
  function dialNext(last, raw) {
    raw = ((raw % 360) + 360) % 360;
    if (raw <= MAX) {
      /* 從卡住的那一端繞過下半圈、直接跳到另一端 ⇒ 不算（真的旋鈕不會穿過去） */
      if (Math.abs(raw - last) > 120) return last;
      return Math.round(raw);
    }
    return last > (MAX / 2) ? MAX : MIN;
  }
  function badgeOf(runs) { return runs <= 2 ? 3 : (runs <= 4 ? 2 : 1); }

  /* ── 畫面 ─────────────────────────────────────── */
  var CSS = [
    '.ag{font-size:13.5px;line-height:1.8;color:#1e293b}',
    /* ★ 2026-12-21 配色統一（整體檢查第 7 項）：親手操作的任務框一律橘色（#fff7ed／#fdba74，粗框），
       規則說明框一律靛色（#eef2ff／#c7d2fe，細框）—— 同一關兩個實驗室不會再各是一種顏色。 */
    '.ag-tip{background:#fff7ed;border:2px solid #fdba74;border-radius:12px;padding:11px 14px;margin-bottom:11px;min-height:96px}',
    '.ag-tip .ph{font-size:15px;font-weight:900;color:#9a3412}',
    '.ag-cols{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.3fr);gap:12px;align-items:start}',
    '@media (max-width:680px){.ag-cols{grid-template-columns:1fr}}',
    '.ag-code{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:8px;margin-bottom:8px}',
    /* ★ 2026-12-21 積木外形統一（整體檢查第 8 項）：照程式拼圖（shared/blocks.js）的 Scratch 外形 ——
       上凹下凸的榫頭、帽子是圓頂、重複是 C 型（左邊一條臂把裡面的積木包起來）。
       原本是扁平圓角條，同一關「動手試一次」和「程式拼圖」的積木長得不一樣。
       ⚠️ editlab／paramlab／anglelab 三支用同一組外形（clip-path 數字和 blocks.js 的 .bk 相同；
          review1221.test.js 會比對三支一模一樣）。 */
    '.ag-ln{display:block;width:max-content;min-width:44px;box-sizing:border-box;color:#fff;font-weight:600;font-size:13px;line-height:1.25;',
    '  white-space:nowrap;padding:8px 12px 12px;margin:0;border-radius:0;',
    '  font-family:"Helvetica Neue",Helvetica,"Noto Sans TC","Microsoft JhengHei",sans-serif;',
    '  clip-path:polygon(0 3px,3px 0,9px 0,15px 6px,30px 6px,36px 0,calc(100% - 3px) 0,100% 3px,100% calc(100% - 9px),calc(100% - 3px) calc(100% - 6px),36px calc(100% - 6px),30px 100%,15px 100%,9px calc(100% - 6px),3px calc(100% - 6px),0 calc(100% - 9px))}',
    '.ag-ln + .ag-ln,.ag-ln + .ag-cb,.ag-cb + .ag-ln,.ag-cb + .ag-cb{margin-top:-6px}',
    '.ag-ln.hat{padding-top:20px;clip-path:polygon(0 14px,6px 6px,16px 1px,30px 0,44px 1px,54px 6px,60px 14px,calc(100% - 3px) 14px,100% 17px,100% calc(100% - 9px),calc(100% - 3px) calc(100% - 6px),36px calc(100% - 6px),30px 100%,15px 100%,9px calc(100% - 6px),3px calc(100% - 6px),0 calc(100% - 9px))}',
    '.ag-cb{display:flex;flex-direction:column;width:max-content}',
    '.ag-cb > .ag-ln{width:auto}',
    '.ag-ln.ctop{padding-bottom:8px;clip-path:polygon(0 3px,3px 0,9px 0,15px 6px,30px 6px,36px 0,calc(100% - 3px) 0,100% 3px,100% 100%,0 100%)}',
    '.ag-mouth{border-left:16px solid var(--c);min-height:22px}',
    '.ag-ln.cfoot{height:16px;padding:0;clip-path:polygon(0 0,100% 0,100% calc(100% - 9px),calc(100% - 3px) calc(100% - 6px),36px calc(100% - 6px),30px 100%,15px 100%,9px calc(100% - 6px),3px calc(100% - 6px),0 calc(100% - 9px))}',
    '.ag-sp{height:12px}',
    '.ag-v{display:inline-block;min-width:26px;text-align:center;background:#fff;color:#334155;border-radius:999px;padding:2px 7px;margin:0 3px;font-weight:800}',
    '.ag-v.now{box-shadow:0 0 0 3px #f97316}',
    '.ag-dial{width:170px;max-width:100%;display:block;margin:0 auto;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}',
    '.ag-read{text-align:center;font-weight:900;font-size:18px;color:#c2410c}',
    '.ag-row{display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap;margin-top:6px}',
    '.ag-btn{background:#16a34a;color:#fff;border:0;border-radius:9px;padding:7px 15px;font-size:13.5px;font-weight:800;cursor:pointer;font-family:inherit}',
    '.ag-btn.ghost{background:#fff;color:#334155;border:2px solid #cbd5e1;padding:4px 10px}',
    '.ag-stage{background:#fff;border:2px solid #cbd5e1;border-radius:12px}',
    '.ag-stage svg{display:block;width:100%;height:auto}',
    '.ag-msg{font-size:13.5px;line-height:1.85;padding:9px 12px;border-radius:9px;margin-top:10px}',
    '.ag-msg.good{background:#dcfce7;color:#166534}.ag-msg.bad{background:#fee2e2;color:#991b1b}.ag-msg.info{background:#eff6ff;color:#1e3a8a}',
    '.ag-sum{margin-top:12px;background:#f5f3ff;border:2px solid #c4b5fd;border-radius:12px;padding:11px 14px}',
    '.ag-star{margin-top:10px;background:#fffbeb;border:2px dashed #fcd34d;border-radius:12px;padding:9px 13px;font-weight:700}',
    '.ag-next{background:#7c3aed;color:#fff;border:0;border-radius:10px;padding:9px 18px;font-size:14.5px;font-weight:800;cursor:pointer;font-family:inherit;margin-top:8px}',
    '.ag-big .ag-tip{font-size:14.5px;padding:14px 17px}',
    '.ag-big .ag-tip .ph{font-size:16.5px}',
    '.ag-big .ag-ln{font-size:14.5px}',
    '.ag-big .ag-read{font-size:21px}',
    '.ag-big .ag-msg{font-size:15px;padding:12px 15px}'
  ].join('');
  function ensureStyle() {
    if (document.getElementById('ag-style')) return;
    var s = document.createElement('style');
    s.id = 'ag-style'; s.textContent = CSS;
    document.head.appendChild(s);
  }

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
    var n = opts.n || 5, side = opts.side || 70;
    var ang = opts.start == null ? 90 : opts.start;
    var X0 = -side / 2, Y0 = -70;
    var runs = 0, lastRun = null, poly = false, star = false, passed = false, msg = null;

    host.className = 'ag' + (opts.big ? ' ag-big' : '');
    render();

    function codeHtml() {
      return '<div class="ag-code">' + stackHtml([
        { c: '#0fbd8c', ind: 0, t: '把筆放下' },
        { c: '#ffab19', ind: 0, t: '做 <span class="ag-v">' + n + '</span> 次' },
        { c: '#4c97ff', ind: 1, t: '走 <span class="ag-v">' + side + '</span> 步' },
        { c: '#4c97ff', ind: 1, t: '向右轉 <span class="ag-v now" id="ag-code-a">' + ang + '</span> 度' },
        { c: '#ffab19', ind: 0, end: true },
        { c: '#0fbd8c', ind: 0, t: '把筆收起來' }
      ], 'ag') + '</div>';
    }
    /* 旋鈕：從正上方順時針量；扇形＝轉了多少 */
    function dialSvg() {
      var r = 62, cx = 80, cy = 80, a = ang * Math.PI / 180;
      var ex = cx + r * Math.sin(a), ey = cy - r * Math.cos(a);
      var wedge = ang > 0 ? '<path d="M' + cx + ' ' + cy + ' L' + cx + ' ' + (cy - r) + ' A' + r + ' ' + r + ' 0 ' + (ang > 180 ? 1 : 0) +
        ' 1 ' + ex.toFixed(2) + ' ' + ey.toFixed(2) + ' Z" fill="#fed7aa" opacity=".8"/>' : '';
      var ticks = '';
      for (var t = 0; t <= 180; t += 30) {
        var ta = t * Math.PI / 180;
        ticks += '<line x1="' + (cx + 66 * Math.sin(ta)).toFixed(1) + '" y1="' + (cy - 66 * Math.cos(ta)).toFixed(1) +
                 '" x2="' + (cx + 74 * Math.sin(ta)).toFixed(1) + '" y2="' + (cy - 74 * Math.cos(ta)).toFixed(1) + '" stroke="#94a3b8" stroke-width="2"/>';
      }
      return '<svg class="ag-dial" id="ag-dial" viewBox="0 0 160 160" role="slider" aria-label="右轉幾度" aria-valuemin="0" aria-valuemax="180" aria-valuenow="' + ang + '" tabindex="0">' +
        '<circle cx="80" cy="80" r="66" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>' + ticks + wedge +
        '<line x1="80" y1="80" x2="' + ex.toFixed(2) + '" y2="' + ey.toFixed(2) + '" stroke="#ea580c" stroke-width="7" stroke-linecap="round"/>' +
        '<circle cx="80" cy="80" r="10" fill="#475569"/>' +
        '<circle cx="' + ex.toFixed(2) + '" cy="' + ey.toFixed(2) + '" r="9" fill="#ea580c" stroke="#fff" stroke-width="2"/></svg>';
    }
    function stageSvg() {
      var body = '<line x1="-200" y1="' + Y0 + '" x2="200" y2="' + Y0 + '" stroke="#f1f5f9"/>';
      if (lastRun) {
        var pts = walk(n, side, lastRun.a, X0, Y0), v = lastRun.v;
        body += '<polyline points="' + pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ') +
          '" fill="none" stroke="' + (v.closed ? (v.poly ? '#2563eb' : '#a855f7') : '#2563eb') + '" stroke-width="3" stroke-linejoin="round"/>';
        if (!v.closed) {
          var e = pts[pts.length - 1];
          body += '<line x1="' + e.x.toFixed(1) + '" y1="' + e.y.toFixed(1) + '" x2="' + X0 + '" y2="' + Y0 +
            '" stroke="#dc2626" stroke-width="2.5" stroke-dasharray="5 4"/>' +
            '<text x="' + ((e.x + X0) / 2).toFixed(1) + '" y="' + ((e.y + Y0) / 2 - 6).toFixed(1) + '" font-size="12" fill="#dc2626" font-weight="700" text-anchor="middle">沒接上</text>';
        }
      } else {
        body += '<text x="0" y="40" font-size="14" fill="#94a3b8" text-anchor="middle">轉好旋鈕，按「▶ 走一圈」</text>';
      }
      body += '<circle cx="' + X0 + '" cy="' + Y0 + '" r="4" fill="#16a34a"/>' +
        '<text x="' + (X0 - 30) + '" y="' + (Y0 - 6) + '" font-size="18">🤖</text>';
      return '<svg viewBox="-180 -110 360 260" role="img" aria-label="舞台">' + body + '</svg>';
    }
    function render() {
      host.innerHTML =
        '<div class="ag-tip"><div class="ph">機器人要畫<b>正' + '五六七八九十'.charAt(n - 5) + '邊形</b>：走一條邊、轉一個角，一共做 ' + n + ' 次</div>' +
          '<b>轉旋鈕</b>（拖橘色的點）決定每次右轉幾度，按「▶ 走一圈」看看圖形有沒有<b>剛好合起來</b>。轉不順可以用 −／＋ 按鈕。</div>' +
        '<div class="ag-cols"><div>' + codeHtml() +
          dialSvg() + '<div class="ag-read">右轉 <span id="ag-read">' + ang + '</span> 度</div>' +
          '<div class="ag-row"><button class="ag-btn ghost" data-step="-10">−10</button><button class="ag-btn ghost" data-step="-1">−1</button>' +
          '<button class="ag-btn ghost" data-step="1">＋1</button><button class="ag-btn ghost" data-step="10">＋10</button></div>' +
          '<div class="ag-row"><button class="ag-btn" id="ag-run">▶ 走一圈</button></div></div>' +
          '<div class="ag-stage" id="ag-stage">' + stageSvg() + '</div></div>' +
        (msg ? '<div class="ag-msg ' + msg.c + '" id="ag-msg">' + msg.t + '</div>' : '') +
        (poly ? '<div class="ag-sum">★ 繞一圈回到原來的方向，一共轉了 <b>360 度</b>；分成 ' + n + ' 個角，每個角就是 <b>360 ÷ ' + n + '</b>。' +
           '<br>正方形 90、六邊形 60、十邊形 36 —— 都是同一條：<b>每次轉的角度 × 邊數 ＝ 360</b>。' +
           '<div><button class="ag-next" id="ag-next">看懂了，下一步 →</button></div></div>' +
           '<div class="ag-star">' + (star
             ? '🌟 加碼也完成了：轉 ' + starAng + ' 度畫出星形 —— ' + n + ' × ' + starAng + ' ＝ ' + (n * starAng) + ' 度，<b>繞了兩圈</b>才回到原來的方向，所以也合得起來。'
             : '🌟 加碼（不做也可以）：同樣的走法，轉到某個<b>更大</b>的角度，會畫出一顆<b>星星</b> —— 找找看是幾度？') + '</div>' : '');
      bind();
    }
    var starAng = 0;
    function say(t, c) { msg = { t: t, c: c || 'info' }; if (c === 'bad' && opts.onMiss) opts.onMiss(); }
    function setAng(a) {
      ang = Math.max(MIN, Math.min(MAX, Math.round(a)));
      /* ⚠️ 轉的時候不整頁重畫（旋鈕元素被換掉的話，拖曳就斷了）—— 只換數字和指針 */
      var d = host.querySelector('#ag-dial');
      if (d) { var tmp = document.createElement('div'); tmp.innerHTML = dialSvg(); d.innerHTML = tmp.firstChild.innerHTML; d.setAttribute('aria-valuenow', ang); }
      var r = host.querySelector('#ag-read'); if (r) r.textContent = ang;
      var cd = host.querySelector('#ag-code-a'); if (cd) cd.textContent = ang;
    }
    function run() {
      if (passed) return;
      if (!poly) runs++;                        // 合起來之後的加碼不算進「走了幾圈才合起來」
      var v = verdictOf(n, side, ang);
      lastRun = { a: ang, v: v };
      if (v.poly) {
        poly = true;
        say('✅ 合起來了！' + n + ' 次 × ' + ang + ' 度 ＝ <b>360 度</b> —— 剛好轉一整圈，回到原來的方向。', 'good');
      } else if (v.star) {
        if (poly) { star = true; starAng = ang; say('🌟 星星！' + n + ' × ' + ang + ' ＝ ' + v.total + ' 度 —— 繞了 ' + v.turns + ' 圈。', 'good'); }
        else say('合起來了，但畫出來是<b>星形</b>：' + n + ' × ' + ang + ' ＝ ' + v.total + ' 度，繞了 <b>' + v.turns + ' 圈</b>。' +
                 '正' + '五六七八九十'.charAt(n - 5) + '邊形只能繞<b>一圈</b>（360 度）—— 每次要轉<b>小一點</b>。', 'info');
      } else if (ang === 0) {
        say('轉 0 度 ⇒ 機器人一直往前走，一條直線。先把旋鈕轉起來。', 'bad');
      } else {
        var d = v.total - 360;
        say('❌ 沒合起來：' + n + ' 次 × ' + ang + ' 度 ＝ ' + v.total + ' 度，比一整圈 360 ' +
            (d < 0 ? '<b>少了 ' + (-d) + ' 度</b> —— 每次要轉<b>多一點</b>。' : '<b>多了 ' + d + ' 度</b> —— 每次要轉<b>少一點</b>。') +
            '<br>（機器人要回到起點、也面向原來的方向，總共要轉幾度？）', 'bad');
      }
      render();
    }

    /* ── 拖旋鈕：純幾何（量旋鈕的位置算角度）── */
    var drag = false;
    function rawOf(e) {
      var d = host.querySelector('#ag-dial'), b = d && d.getBoundingClientRect();
      if (!b || !b.width) return null;
      var dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2);
      return Math.atan2(dx, -dy) * 180 / Math.PI;      // 正上方 0、順時針為正
    }
    function onDown(e) { drag = true; onMove(e); if (e.preventDefault) e.preventDefault(); }
    function onMove(e) {
      if (!drag) return;
      var r = rawOf(e); if (r == null) return;
      setAng(dialNext(ang, r));
    }
    function onUp() { drag = false; }

    function bind() {
      var d = host.querySelector('#ag-dial');
      if (d) {
        d.addEventListener('pointerdown', onDown);
        d.addEventListener('pointermove', onMove);
        d.addEventListener('pointerup', onUp); d.addEventListener('pointerleave', onUp); d.addEventListener('pointercancel', onUp);
        d.addEventListener('keydown', function (e) {
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { setAng(ang + 1); e.preventDefault(); }
          if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { setAng(ang - 1); e.preventDefault(); }
        });
      }
      [].forEach.call(host.querySelectorAll('[data-step]'), function (b) {
        b.addEventListener('click', function () { setAng(ang + Number(b.getAttribute('data-step'))); });
      });
      var r = host.querySelector('#ag-run'); if (r) r.addEventListener('click', run);
      var nx = host.querySelector('#ag-next');
      if (nx) nx.addEventListener('click', function () {
        if (passed || !poly) return;
        passed = true;
        if (opts.onPass) opts.onPass(badgeOf(runs));
      });
    }

    return {
      destroy: function () { host.innerHTML = ''; },
      _set: setAng, _run: run,
      _state: function () { return { ang: ang, runs: runs, poly: poly, star: star, passed: passed, msg: msg && msg.t }; }
    };
  }

  var RULE = '機器人繞一圈回到原來的方向，一共轉 360 度；正 N 邊形分成 N 個角，每次轉 360 ÷ N 度。';

  function goal(lab) {
    var n = (lab && lab.n) || 5;
    return {
      why: '推導算出了「360 ÷ 邊數」，這一步親手轉一次：角度差一點，圖形就合不起來 —— 而且誤差會一路累積。',
      pass: '<b>轉旋鈕</b>決定每次右轉幾度，讓機器人畫的<b>正' + '五六七八九十'.charAt(n - 5) + '邊形</b>（' + n + ' 條邊）<b>剛好合起來</b>。' +
            '（加碼：找出畫星星的角度，不做也可以。）'
    };
  }

  function vary(l) { var n = [5, 8, 9, 10][Math.floor(Math.random() * 4)]; return { n: n, side: { 5: 70, 8: 50, 9: 44, 10: 40 }[n], start: [60, 90, 100, 120][Math.floor(Math.random() * 4)] }; }
  global.ANGLELAB = {
    vary: vary, STAY: true,
    goal: goal,
    VERSION: VERSION,
    RULE: RULE,
    INFO: { angle: { icon: '🔄', name: '機器人繞一圈', rule: RULE } },
    mount: mount,
    _walk: walk,
    _gapOf: gapOf,
    _verdictOf: verdictOf,
    _dialNext: dialNext,
    _badgeOf: badgeOf
  };
})(typeof window !== 'undefined' ? window : this);
