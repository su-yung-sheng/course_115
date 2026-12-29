/* =====================================================================
   積木拼圖的畫面（2026-12-24）：試用頁和上學期正式關卡頁共用同一份
   ---------------------------------------------------------------------
   老師：「上學期的程式也是使用下學期的程式積木平台」
   PUZZLEUI.mount(host, {
     level   一關的題目（puzzle-levels.js／puzzle-levels1.js 的一筆）
     sid     學號（變化題的數字由學號算出來）
     state   { done:[是,否,否], saved:[草稿,草稿,草稿] }（可以不給）
     onSave(i, 草稿)                       拼到一半（1.2 秒沒動就叫一次）
     ver     基本題的版本（拼流程圖時離開過就會換；見 puzzle-levels1.js）
     onPass(i, programs, { tries, runs, secs, away })   第 i 題第一次過關（away＝這一題離開過畫面幾次）
     next    { text, go, always }          三題都完成之後的按鈕（always＝過了基本題就出現；可以不給）
     guideTitle  基本題的流程圖上面那一句（正式頁：你剛才拼好的流程圖）
     stars   false＝不寫星數（正式頁：星數還沒定案、後端還沒接）
     weights [2,1,1]＝三題各幾顆星（不給就問 PUZZLEJUDGE；再沒有就 2＋1＋1）
     half    基本題的前半段已經做到了嗎（題目有寫 half 才有用，見 puzzle-levels.js）
     onHalf(programs, 過程)                  第一次做到前半段（做到就先拿 1⭐；不給就沒有分段）
     start   從第幾題開始（不給＝第一個還沒完成的）
   }) → { stop, show(i), state }
   ⚠️ 要先載入 blocks、drawjudge、algojudge、flowguide、stepguide、puzzle-levels（上學期再加 algojudge1、puzzle-levels1）。
   ★ 離開畫面就先蓋起來（awayguard.js）：拼到一半的留著，回來接著拼。
   ⚠️ 這裡只管畫面，不登入、不寫資料庫 —— 存檔由頁面自己做。
   ===================================================================== */
(function (global) {
  'use strict';
  var TAB = ['基本題', '變化題 ①', '變化題 ②'], NUM = ['①', '②', '③'];
  var CSS = [
    '.pz{font-family:"Noto Sans TC",system-ui,sans-serif;color:#1e293b;text-align:left}.pz *{box-sizing:border-box}',
    '.pz-mark{display:flex;flex-wrap:wrap;gap:6px 9px;align-items:center;font-size:13px;font-weight:700;color:#475569;margin-bottom:9px}.pz-mark button{border:1.5px solid #cbd5e1;background:#fff;color:#334155;border-radius:9px;font:inherit;padding:4px 10px;cursor:pointer}.pz-mark button.me{border-color:#f59e0b;color:#92400e}.pz-cloud{color:#0f766e;margin-right:auto}',
    /* 存檔狀態的字有長有短：和按鈕擠同一列時，視窗窄就會一下一列、一下兩列，整個程式區跟著跳，學生正要拿的積木就拿錯
       （2026-12-29 線上 866px 走到）⇒ 自己一列，而且固定一行高 */
    '.pz-cloud{flex:1 0 100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}@media(min-width:1200px){.pz-cloud{flex:1 1 0}}',
    '.pz-half{font-size:15px;font-weight:700;line-height:1.7;margin:9px 0 0;padding:7px 13px;border-radius:11px;background:#fffbeb;border:1.5px solid #fcd34d;color:#78350f}.pz-half:empty{display:none}.pz-half.got{background:#ecfdf5;border-color:#6ee7b7;color:#065f46}',
    '.pz-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}',
    '.pz-tab{border:2px solid #cbd5e1;background:#fff;border-radius:12px;padding:8px 15px;font-weight:800;font-size:14.5px;cursor:pointer;color:#475569;font-family:inherit}',
    '.pz-tab.on{background:#4f46e5;border-color:#4f46e5;color:#fff}.pz-tab:disabled{opacity:.55;cursor:not-allowed}.pz-tab.done:not(.on){border-color:#34d399;color:#047857}',
    '.pz-card{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:16px 18px;margin-bottom:12px}',
    '.pz-q{font-size:17px;font-weight:900;line-height:1.7;margin:0 0 10px}',
    '.pz-spec{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}',
    '.pz-spec span{background:#eef2ff;border:1px solid #c7d2fe;border-radius:10px;padding:6px 12px;font-size:14px;font-weight:700}.pz-spec b{color:#4338ca;font-size:16px}',
    '.pz-rule{font-size:13.5px;line-height:1.9;color:#475569;margin:0}.pz-rule b{color:#1e293b}',
    '.pz-win{display:none;position:sticky;bottom:10px;z-index:40;box-shadow:0 8px 24px rgba(0,0,0,.18);background:#ecfdf5;border:2px solid #34d399;border-radius:14px;padding:11px 16px;margin-bottom:12px;font-weight:800;color:#065f46;line-height:1.8}',
    '.pz-win button{margin-left:10px;border:0;background:#059669;color:#fff;border-radius:10px;padding:8px 16px;font:inherit;cursor:pointer}',
    '.pz-steps{position:sticky;top:0;z-index:35}',
    '.def-only .bk-defarea{min-height:300px}.def-only .bk-defarea + div,.def-only .bk-defarea + div + div,.def-only .bk-script:not(.bk-defarea){display:none!important}',
    '@media(min-width:1100px){.pz .bk-main{grid-template-columns:240px minmax(0,1fr) 244px!important}',
    '.pz .bk-main>:first-child,.pz .bk-main>.bk-right{position:sticky;top:calc(10px + var(--sg,0px));align-self:start}',
    '.pz .bk-right{max-height:calc(100vh - 20px - var(--sg,0px));overflow-y:auto;scrollbar-width:thin}',
    '.pz .bk-palbox{max-height:calc(100vh - 60px - var(--sg,0px))!important}}'
  ].join('');
  /** 先給的半成品 → 積木工作區的存檔格式 */
  function starter(t) {
    var isDef = function (n) { return /^my\.define/.test(n.id); };
    return t.starter ? t.starter.map(function (l) { return { d: l.filter(isDef), p: l.filter(function (n) { return !isDef(n); }) }; }) : null;
  }

  function mount(host, o) {
    var d = global.document;
    if (!d.getElementById('pz-style')) { var s = d.createElement('style'); s.id = 'pz-style'; s.textContent = CSS; d.head.appendChild(s); }
    var L = o.level, T = L.tasks(o.sid, o.ver), st0 = o.state || {};
    var M = { done: [0, 1, 2].map(function (i) { return !!(st0.done || [])[i]; }), saved: [0, 1, 2].map(function (i) { return (st0.saved || [])[i] || null; }), marks: [0, 1, 2].map(function (i) { return ((st0.marks || [])[i] || []).slice(); }), half: !!st0.half }, cloud = '', slow = null;
    var W = o.weights || (global.PUZZLEJUDGE && global.PUZZLEJUDGE.weights ? global.PUZZLEJUDGE.weights(L.unit) : [2, 1, 1]);
    function halfOf(i) { return i === 0 && o.onHalf && T[0].half || null; }
    /* 「定義」是先給的、不在積木盒裡 ⇒ 函式區要不要出現，看先給的程式（2026-12-25 用滑鼠走的時候抓到） */
    var withDef = T.some(function (t) { return t.defOnly || (t.starter || []).some(function (l) { return l.some(function (n) { return /^my\.define/.test(n.id); }); }); });
    var cur = -1, api = null, guide = null, poll = null, lazy = null, root = d.createElement('div');
    root.className = 'pz';
    root.innerHTML = '<div class="pz-tabs"></div><div class="pz-card"><p class="pz-q"></p><div class="pz-spec"></div><p class="pz-half"></p><p class="pz-rule"></p></div><div class="pz-steps"></div>' +
      '<div class="pz-card"><div class="pz-mark"></div><div class="pz-sim"></div></div><div class="pz-win"></div>';
    host.innerHTML = ''; host.appendChild(root);
    function $(c) { return root.querySelector('.pz-' + c); }
    function size(h) { d.documentElement.style.setProperty('--sg', global.innerWidth >= 1100 ? h + 'px' : '0px'); }
    function dropGuide() { if (guide) { guide.stop(); guide = null; } }
    /* ── 存檔點（2026-12-25，老師：「能設定分段?增加容錯」）
         「一步一步做」每做好一步就自動記一個；學生也可以自己按「記住現在的樣子」。改壞了點一下就回去，按「復原」拿得回來。
         note(ok)：頁面存好雲端時告訴這裡（true／false），學生看得到「已自動存檔」。 */
    function clock() { var t = new Date(); return t.getHours() + ':' + ('0' + t.getMinutes()).slice(-2); }
    function name(m) { return m.n ? '第 ' + m.n + ' 步做好時' : '我記的 ' + (m.at || ''); }
    function bar() {
      var el = $('mark'); if (!el) return; el.innerHTML = ''; el.style.display = M.done[cur] ? 'none' : ''; if (M.done[cur]) return;
      var c = d.createElement('span'); c.className = 'pz-cloud'; c.textContent = cloud; if (o.onSave) el.appendChild(c);
      function b(text, tip, f, cls) { var x = d.createElement('button'); x.type = 'button'; x.textContent = text; x.title = tip; if (cls) x.className = cls; x.onclick = f; el.appendChild(x); }
      b('🚩 記住現在的樣子', '要大改之前先記起來，改壞了可以回來', function () { var i = cur; keep(i, { at: clock(), s: api.state }); }, 'me');
      if (M.marks[cur].length) { var h = d.createElement('span'); h.textContent = '改壞了？回到'; el.appendChild(h); }
      M.marks[cur].forEach(function (m) { b('↩ ' + name(m), '回到那時候的程式（按「復原」可以拿回現在的）', function () { api.rewind(m.s, '↩ 回到「' + name(m) + '」的程式。按「復原」可以拿回剛剛的。'); }); });
    }
    /** 每一步只留最新的一個；自己記的只留一個；最多 3 個 */
    function keep(i, m) {
      M.marks[i] = M.marks[i].filter(function (x) { return m.n ? !(x.n >= m.n) : x.n; }).concat([JSON.parse(JSON.stringify(m))]).slice(-3);
      if (i === cur) bar(); if (o.onSave) o.onSave(i, api.state, M.marks[i]);
    }
    function note(ok) { clearTimeout(slow); cloud = ok ? '☁️ ' + clock() + ' 已自動存檔' : '⚠️ 還沒存進雲端，先留在這台電腦，等一下自動再試'; var c = $('cloud'); if (c) c.textContent = cloud; }
    function pending() { cloud = '⏳ 存檔中…'; var c = $('cloud'); if (c) c.textContent = cloud; clearTimeout(slow); slow = setTimeout(function () { note(false); }, 20000); }
    function flush() { if (!lazy) return; clearTimeout(lazy.t); var f = lazy.f; lazy = null; f(); }
    function leave() { flush(); clearInterval(poll); dropGuide(); if (api) { M.saved[cur] = api.state; api.stop(); api = null; } $('sim').innerHTML = ''; }
    function tabs() {
      $('tabs').innerHTML = TAB.map(function (x, k) {
        var lock = k && !M.done[k - 1];
        return '<button type="button" class="pz-tab' + (k === cur ? ' on' : '') + (M.done[k] ? ' done' : '') + '" data-i="' + k + '"' + (lock ? ' disabled title="先完成前一題"' : '') + '>' + (M.done[k] ? '✅ ' : lock ? '🔒 ' : '') + x + (o.stars === false ? '' : '　' + (k ? '+' : '') + W[k] + '⭐') + '</button>';
      }).join('');
      [].forEach.call($('tabs').children, function (b) { b.onclick = function () { show(Number(b.dataset.i)); }; });
    }
    function win() {
      var w = $('win'), b = d.createElement('button'); b.type = 'button';
      w.style.display = M.done[cur] ? 'block' : 'none'; w.innerHTML = '';
      if (!M.done[cur]) return;
      w.appendChild(d.createTextNode(cur < 2 ? '✅ 過關！' + (o.stars === false ? '' : '目前 ' + W.reduce(function (a, x, k) { return a + (M.done[k] ? x : 0); }, 0) + '⭐。') : '🎉 三題都完成' + (o.stars === false ? '！' : '，這一關拿到 ' + (W[0] + W[1] + W[2]) + '⭐。')));
      if (cur < 2) { b.textContent = '下一題 →'; b.onclick = function () { show(cur + 1); top(); }; w.appendChild(b); }
      if (o.next && (cur === 2 || o.next.always)) { var n = d.createElement('button'); n.type = 'button'; n.textContent = o.next.text; n.onclick = o.next.go; w.appendChild(n); }
    }
    /* 基本題分兩段（老師 2026-12-28：「能不能在某些程式設定分段,多給星星數?」）：前半段 1⭐＋做完 1⭐ */
    function segs() {
      var h = halfOf(cur), el = $('half'), got = M.half || M.done[0]; el.className = 'pz-half' + (h && got ? ' got' : '');
      el.innerHTML = !h ? '' : '🚩 <b>這一題分兩段拿星</b>　' + (got ? '✅ ' : '') + '<b>前半段 1⭐</b>：' + h.t + '。　' + (M.done[0] ? '✅ ' : '') + '<b>全部做完再 1⭐</b>：下面三個條件都做到。';
    }
    /** 整題還沒過、但前半段做到了 ⇒ 記下來，先給 1⭐ */
    function judge(i, t) {
      var h = halfOf(i); if (!h) return function (ps) { return t.judge(ps); };
      return function (ps, log) {
        var r = t.judge(ps), x = null; if (r.ok || M.done[i] || M.half) return r;
        try { x = h.judge(ps); } catch (e) { x = null; } if (!x || !x.ok) return r;
        M.half = true; segs(); if (guide) guide.draw();
        o.onHalf(ps, Object.assign({}, log, { away: gone[i] }));
        if (r.code === 'hole') return r;                                          // 其實都對了，只剩一格空著：直接講那一格
        return { ok: false, half: true, code: 'half', msg: '前半段做對了，先拿 1⭐！接著把後半段做完，再拿 1⭐ 就過關。' };
      };
    }
    function top() { var y = root.getBoundingClientRect().top + (global.scrollY || 0) - 70; global.scrollTo(0, Math.max(0, y)); }
    /* 這一題一開始的程式：先給的那一段，或前一題做好的（變化題接著改） */
    function origin(t) { return (t.from != null ? M.saved[t.from] : null) || starter(t); }
    function show(i) {
      leave(); cur = i;
      var t = T[i];
      tabs();
      $('q').innerHTML = t.q;
      $('spec').innerHTML = t.spec.map(function (x) { return '<span>' + x[0] + '　<b>' + x[1] + '</b></span>'; }).join('');
      $('rule').innerHTML = '<b>三個條件都做到就過關：</b>' + (t.rules || L.rules).map(function (r, k) { return NUM[k] + ' ' + r; }).join('　') + '。<br>' +
        (t.how || L.how || '每次按綠旗，機器人都會回到起點、舊的線也會擦掉。') + ' 寫法不只一種，做到就算對。檢查幾次都可以，不扣分。';
      segs(); win();
      cloud = !M.done[i] && M.saved[i] ? '👋 上次做到一半的還在，接著做就好' : '☁️ 會自動存檔，做到一半下課也不會不見'; bar();
      $('sim').className = 'pz-sim' + (t.defOnly ? ' def-only' : '');
      api = global.BLOCKS.mount($('sim'), {
        palette: t.palette, goal: [], sprites: t.sprites || (withDef ? [{ name: '', goal: [], hasDefine: true }] : null), menus: t.menus, stage: t.stage, vars: t.vars,
        target: t.target, start: t.start, robot: true,
        party: { per: t.per, group: t.group, text: ['過關！', '改對了！', '全部完成！'][i] },
        guide: t.guide ? global.FLOWGUIDE.render(t.guide, i === 0 ? o.guideTitle : '') : d.createElement('div'),
        judge: judge(i, t),
        origin: function () { return origin(t); }, initial: M.saved[i] || origin(t),
        onPass: function (all, programs, log) {
          var first = !M.done[i];
          M.done[i] = true; M.saved[i] = api.state;
          M.marks[i] = []; tabs(); segs(); win(); bar(); clearInterval(poll); dropGuide(); watch(i);
          if (first && o.onPass) o.onPass(i, programs, Object.assign({}, log, { away: gone[i] }));
        }
      });
      /* 老師：「依據流程圖與操作說明來產生程式」⇒ 剛拼好的流程圖緊接在舞台下面，不要排在一堆清單後面 */
      if (i === 0 && o.guideTitle) { var fg = $('sim').querySelector('.fg'), co = $('sim').querySelector('.bk-coord'); if (fg && co) co.parentNode.insertBefore(fg, co.nextSibling); }
      if (t.steps && !M.done[i]) {
        guide = global.STEPGUIDE.mount($('steps'), t.steps, { half: halfOf(i) ? { at: t.half.at, done: function () { return M.half; }, ready: function (ps) { try { return t.half.judge(ps).ok; } catch (e) { return false; } } } : null, onSize: size, onLamp: function () { var y = $('sim').getBoundingClientRect().top - $('steps').offsetHeight - 26; if (Math.abs(y) > 40) global.scrollBy(0, y); } });
      }
      watch(i);
    }
    /* ⚠️ 手上正拖著積木時不更新「一步一步」（2026-12-24 模擬學生操作抓到）：
          剛放好一塊、馬上拿下一塊，這時提示換成下一步、字數不同 ⇒ 整個程式區上下移動，
          而積木的接縫位置是拿起來那一刻量的 ⇒ 看起來對準了卻接不上。等放開再更新。 */
    var busy = false, look = null;
    function press() { busy = true; } function free() { busy = false; }
    d.addEventListener('pointerdown', press, true); d.addEventListener('pointerup', free, true); d.addEventListener('pointercancel', free, true);
    /* 每 0.4 秒看一次程式有沒有變（拖積木的途中不會變）：更新「一步一步」，停手 1.2 秒就存草稿 */
    function watch(i) {
      var last = null, first = true, step = 0;
      function tick() {
        if (!api || busy) return;
        var a = api.state, k = JSON.stringify(a);
        if (k === last) return;
        last = k;
        if (guide) guide.update(a.map(function (x) { return x.d.concat(x.p.filter(function (n) { return BLOCKS.DEFS[n.id] && BLOCKS.DEFS[n.id].shape !== 'reporter'; })); }));   // 還單獨放著的條件不算放好
        var was = step; if (guide) { var k0 = guide._state().ok; for (step = 0; step < k0.length && k0[step]; step++); }
        if (first) { first = false; return; }
        if (guide && step > was) keep(i, { n: step, s: a });
        if (!o.onSave) return;
        if (!M.done[i]) pending();
        if (lazy) clearTimeout(lazy.t);
        var f = function () { M.saved[i] = a; o.onSave(i, a, M.marks[i]); };
        lazy = { f: f, t: setTimeout(function () { lazy = null; f(); }, 1200) };
      }
      clearInterval(poll); tick(); poll = setInterval(tick, 400); look = tick;
    }
    /* 關分頁、切視窗：最後 1 秒的改動也要存到（搶在頁面自己的存檔之前，所以用 capture） */
    function hurry() { if (d.hidden || (this === 1)) { busy = false; if (look && api) look(); flush(); } }
    var bye = function () { hurry.call(1); };
    global.addEventListener('visibilitychange', hurry, true); global.addEventListener('pagehide', bye, true);
    var gone = [0, 0, 0], guard = global.AWAYGUARD ? global.AWAYGUARD.watch(root, { text: '點一下這裡回來。拼到一半的程式還在', when: function () { return !M.done[cur]; }, away: function () { gone[cur]++; if (look && !busy) look(); flush(); } }) : null;
    var go = o.start != null ? o.start : M.done.indexOf(false); show(go < 0 ? 0 : go);
    return { note: note, stop: function () { if (guard) guard.stop(); leave(); clearTimeout(slow); global.removeEventListener('visibilitychange', hurry, true); global.removeEventListener('pagehide', bye, true); d.removeEventListener('pointerdown', press, true); d.removeEventListener('pointerup', free, true); d.removeEventListener('pointercancel', free, true); host.innerHTML = ''; size(0); }, show: show, get state() { if (api) M.saved[cur] = api.state; return M; }, get api() { return api; } };
  }
  global.PUZZLEUI = { mount: mount };
})(typeof window !== 'undefined' ? window : this);
