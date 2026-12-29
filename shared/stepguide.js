/* =====================================================================
   新手引導「一步一步」（2026-12-24 新制試做）
   ---------------------------------------------------------------------
   老師：「6-9 程式有點多，這些提示會不會太少了？」「對於新手來說似乎少了引導」
   ⇒ 基本題拆成幾個小步驟，放在程式區上面（捲動時固定在最上面，頁面負責），一次只看一步：
       · 做到了自己打勾，跳到下一步（也可以自己點編號看別步）
       · 💡 第一層：這一步用得到的積木，在左邊亮起來
       · 💡 第二層：說明放在哪裡、為什麼
   ★ 提示講「放哪裡、想什麼」，不講要自己算的數字，也不會把程式拼給他看。
   ★ 打勾只看「有沒有放上去」，寫法不一樣也可以過關 —— 判定一律以「檢查答案」為準。
   一步：{ t:'要做什麼', use:['用到的積木 id'], tip:'放在哪裡', ok:function(H){…} }　H＝查詢工具（下面）
   ===================================================================== */
(function (global) {
  'use strict';
  var CSS = [
    '.sg{background:#fff7ed;border:2px solid #fb923c;border-radius:14px;padding:9px 13px;margin-bottom:12px;box-shadow:0 4px 14px rgba(154,52,18,.12)}',
    '.sg-top{display:flex;gap:7px;align-items:center;flex-wrap:wrap}',
    '.sg-h{font-weight:900;color:#9a3412;font-size:14.5px;margin-right:3px}',
    '.sg-n{width:29px;height:29px;border-radius:50%;border:2px solid #fdba74;background:#fff;color:#9a3412;font-weight:900;font-size:13.5px;cursor:pointer;font-family:inherit;padding:0}',
    '.sg-flag{font-size:15px;margin:0 1px;opacity:.45}.sg-flag.got{opacity:1}.sg-half{background:#fef3c7;border:2px solid #f59e0b;border-radius:10px;padding:5px 12px;margin:7px 0 2px;font-size:15px;font-weight:800;color:#92400e}',
    '.sg-n.ok{background:#10b981;border-color:#10b981;color:#fff}.sg-n.on{box-shadow:0 0 0 3px #fb923c}',
    '.sg-t{font-size:16px;font-weight:800;color:#1e293b;line-height:1.75;margin:6px 0 0}.sg-t b{color:#c2410c}',
    '.sg-b{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}',
    '.sg-b button{border:2px solid #f59e0b;background:#fffbeb;color:#92400e;border-radius:9px;padding:5px 12px;font:inherit;font-size:13.5px;font-weight:800;cursor:pointer}',
    '.sg-b button.on{background:#f59e0b;color:#fff}',
    '.sg-tip{font-size:14px;line-height:1.8;color:#7c2d12;background:#ffedd5;border-radius:9px;padding:7px 11px;margin-top:7px}',
    '@keyframes sg-glow{50%{filter:drop-shadow(0 0 7px #f59e0b) drop-shadow(0 0 3px #f59e0b)}}'
  ].join('');

  /** 查詢工具：programs＝每個角色一份程式（plain） */
  function tools(programs) {
    function walk(list, f) { (list || []).forEach(function (n) { if (!n || typeof n !== 'object') return; f(n); walk(n.args, f); walk(n.children, f); walk(n.children2, f); }); }
    function all(where, id) { var o = []; walk(Array.isArray(where) ? where : [where], function (n) { if (n.id === id) o.push(n); }); return o; }
    var H = {
      all: all,
      /** 這裡面有沒有這些積木（每一種都要） */
      has: function (where) { return !!where && [].slice.call(arguments, 1).every(function (id) { return all(where, id).length > 0; }); },
      prog: function (i) { return programs[i || 0] || []; },
      /** 第 i 個角色的定義、主程式（不含定義） */
      def: function (i) { return H.prog(i).filter(function (n) { return /^my\.define/.test(n.id); })[0]; },
      main: function (i) { return H.prog(i).filter(function (n) { return !/^my\.define/.test(n.id); }); },
      /** 有沒有一塊 id，裡面（容器）包著這些 */
      wraps: function (where, id) { var ids = [].slice.call(arguments, 2); return !!where && all(where, id).some(function (n) { return ids.every(function (k) { return all((n.children || []).concat(n.children2 || []), k).length > 0; }); }); },
      /** 有沒有一塊 id，它的格子裡放著這些 */
      holds: function (where, id) { var ids = [].slice.call(arguments, 2); return !!where && all(where, id).some(function (n) { return ids.every(function (k) { return all(n.args || [], k).length > 0; }); }); }
    };
    return H;
  }

  function mount(host, steps, opt) {
    opt = opt || {};
    var d = global.document;
    if (!d.getElementById('sg-style')) { var s = d.createElement('style'); s.id = 'sg-style'; s.textContent = CSS; d.head.appendChild(s); }
    var glow = d.getElementById('sg-glow'); if (!glow) { glow = d.createElement('style'); glow.id = 'sg-glow'; d.head.appendChild(glow); }
    var cur = 0, picked = false, hint = {}, ok = steps.map(function () { return false; }), el = d.createElement('div');
    el.className = 'sg'; host.innerHTML = ''; host.appendChild(el);
    function lamp() {
      var t = steps[cur], on = t && hint[cur] && !ok[cur];
      glow.textContent = on ? t.use.map(function (id) { return '.bk-palbox [data-id="' + id + '"]'; }).join(',') + '{animation:sg-glow 1.1s ease-in-out infinite}' : '';
      if (!on) return;
      var box = d.querySelector('.bk-palbox'), first = null;
      t.use.forEach(function (id) { var e = box && box.querySelector('[data-id="' + id + '"]'); if (e && (!first || e.offsetTop < first.offsetTop)) first = e; });
      if (opt.onLamp) opt.onLamp();
      if (first) box.scrollTop = Math.max(0, first.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 60);
    }
    /* opt.half { at, done(), ready(programs) }：基本題的前半段到第 at 步（puzzleui.js）；現在檢查真的拿得到、還沒檢查過 ⇒ 提醒先檢查。
       ⚠️ 不可以只看打勾：重複的次數還是預設的 10，打勾一樣會亮，叫學生去檢查卻是 ❌（2026-12-29 線上走到） */
    var can = false;
    function reached() { return can && !opt.half.done() && !ok.every(Boolean); }
    function draw() {
      var end = ok.every(Boolean), t = steps[cur];
      el.innerHTML = '<div class="sg-top"><span class="sg-h">👣 一步一步做</span>' + steps.map(function (x, i) { return '<button class="sg-n' + (ok[i] ? ' ok' : '') + (i === cur && !end ? ' on' : '') + '" data-i="' + i + '" aria-label="第 ' + (i + 1) + ' 步">' + (ok[i] ? '✓' : i + 1) + '</button>' + (opt.half && i === opt.half.at - 1 ? '<span class="sg-flag' + (opt.half.done() ? ' got' : '') + '" title="前半段到這裡，先拿 1⭐">🚩</span>' : ''); }).join('') + '</div>' +
        (reached() ? '<div class="sg-half">🚩 前半段做好了！先按 <b>✓ 檢查答案</b>，拿 1⭐，再繼續。</div>' : '') +
        (end && !picked ? '<div class="sg-t">積木都放好了！按 <b>▶ 執行</b>看看結果對不對，再按 <b>✓ 檢查答案</b>。</div>'
          : '<div class="sg-t">第 ' + (cur + 1) + ' 步　' + t.t + '</div><div class="sg-b"><button data-h="1"' + (hint[cur] ? ' class="on"' : '') + '>💡 用哪些積木</button><button data-h="2"' + (hint[cur] === 2 ? ' class="on"' : '') + '>💡 放在哪裡</button></div>' +
            (hint[cur] === 2 ? '<div class="sg-tip">' + t.tip + '</div>' : hint[cur] ? '<div class="sg-tip">左邊<b>發亮</b>的就是這一步用得到的積木。</div>' : ''));
      [].forEach.call(el.querySelectorAll('[data-i]'), function (b) { b.onclick = function () { cur = Number(b.dataset.i); picked = true; draw(); lamp(); }; });
      [].forEach.call(el.querySelectorAll('[data-h]'), function (b) { b.onclick = function () { var h = Number(b.dataset.h); hint[cur] = hint[cur] === h ? 0 : h; if (opt.onHint) opt.onHint(cur, h); draw(); lamp(); }; });
      if (opt.onSize) opt.onSize(el.offsetHeight);
    }
    function update(programs) {
      var H = tools(programs), was = ok.join() + can;
      ok = steps.map(function (t) { try { return !!t.ok(H); } catch (e) { return false; } });
      can = !!opt.half && !opt.half.done() && ok.slice(0, opt.half.at).every(Boolean) && !!opt.half.ready(programs);
      if (ok.join() + can === was) return;
      if (was.indexOf(ok.join()) === 0) { draw(); return; }                  // 只有提醒變了 ⇒ 正在看的那一步不動
      picked = false;
      for (var i = 0; i < ok.length; i++) if (!ok[i]) break;
      cur = Math.min(i, ok.length - 1);
      draw(); lamp();
    }
    draw();
    return { update: update, draw: draw, stop: function () { glow.textContent = ''; host.innerHTML = ''; if (opt.onSize) opt.onSize(0); }, _state: function () { return { cur: cur, ok: ok.slice(), hint: hint }; } };
  }
  global.STEPGUIDE = { mount: mount, tools: tools };
})(typeof window !== 'undefined' ? window : this);
