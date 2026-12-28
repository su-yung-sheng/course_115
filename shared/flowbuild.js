/* =====================================================================
   拼流程圖：流程圖先畫好、格子是空的，把卡片拖進去，拼好再檢查（2026-12-24）
   ---------------------------------------------------------------------
   老師：「應該把這兩個部份整合,除了問答再加入互動」「類似積木的托拉擺放?然後檢查」
         「本來是到外部生成流程圖,改為先畫好,讓學生拼裝,完成後顯示正確流程圖」
   老師：「可以在接下來的程式積木中使用,依據流程圖與操作說明來產生程式」
     ⇒ 格子就是積木拼圖基本題的 guide（puzzle-levels1.js），同一份資料、同一支畫圖（flowguide.js）：
       這裡拼好的那一張，下一步就照著它拼積木，兩邊不會講得不一樣。
   FLOWBUILD.mount(host, {
     parts   [{ name, steps }]（那一關基本題的 guide）
     traps   陷阱　any 哪幾格的先後可以互換（寫卡片的字或第幾格）　batches 卡片分幾批　give 一開始給幾批（0＝還沒有卡片）
     onBack() （選填）離開過畫面、回來的時候（還沒拼好才叫）：頁面在這裡換一個版本重新 mount
     tries   已經錯過幾次（換版本時接著算，不會因為離開就重來）　note 一開始顯示的一句話
     hints   （選填）每一格一句提示，和 nodes(parts) 同順序；給關卡代號 unit 的話用 flowhint.js 產生
     max     可以檢查錯幾次　onOk() 全部拼對　onOut() 次數用完
   }) → { give(n), check, stop, state }
   FLOWBUILD.picture(parts) → 畫好的完整流程圖（HTML 字串）
   ★ 提示（2026-12-25，老師：「流程圖拼圖有提示嗎?」）：錯了才出現，不扣分、不影響星數。
     錯第 1 次起：前 3 個紅色格子編號，旁邊各給一句問題；修好幾格也不會消失，到下次檢查才換。
     錯第 3 次起（只給 3 次的關卡是第 2 次）：可以一張一張拿掉用不到的卡片。
   ⚠️ 拖曳：空格位置固定，不會因為拖曳而移動。
   ===================================================================== */
(function (global) {
  'use strict';
  var HINT = global.FLOWHINT || null; if (HINT) { try { delete global.FLOWHINT; } catch (e) {} }      // 提示對得到格子 ⇒ 不留在 window
  var SHOW = 3;                                                                 // 一次最多給幾格的提示
  var CSS = [
    '.fb{font-family:"Noto Sans TC",system-ui,sans-serif;color:#1e293b}.fb *{box-sizing:border-box}',
    '.fb-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(300px,390px);gap:12px;align-items:start}@media(max-width:620px){.fb-g{grid-template-columns:minmax(0,1fr)}}',
    '@media(min-width:561px){.fb-g>div:first-child{position:sticky;top:10px}}',
    '.fb-h{font-size:14px;font-weight:900;color:#6d28d9;margin-bottom:7px}',
    '.fb-p{border:2px dashed #cbd5e1;border-radius:12px;padding:9px;min-height:120px;background:#f8fafc}.fb-c{border:3px solid #a78bfa;border-radius:12px;padding:12px 10px;background:#faf5ff;box-shadow:0 4px 14px rgba(124,58,237,.13)}',
    '.fb-k{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;background:#fff;border:2px solid #a78bfa;border-radius:9px;box-shadow:0 2px 0 #ddd6fe;font-size:14px;font-weight:800;line-height:1.45;padding:7px 11px;margin-bottom:8px}.fb-k small{display:block;font-size:11.5px;font-weight:600;color:#64748b;line-height:1.4;margin-top:2px}.fb-k.held{outline:4px solid #facc15}',
    '.fb-gh{position:fixed!important;z-index:9999;pointer-events:none;opacity:.94;margin:0!important;width:230px}',
    '.fb-n{text-align:center;font-size:14px;font-weight:900;color:#6d28d9;margin:4px 0}.fb-1+.fb-1{margin-top:10px;border-top:2px dashed #ddd6fe;padding-top:8px}.fb-pic{display:flex;flex-wrap:wrap;gap:14px;justify-content:center;align-items:flex-start}.fb-pic .fb-1{flex:1;min-width:230px;border:0;margin:0;padding:0}',
    '.fgn.q rect,.fgn.q polygon{stroke-dasharray:5 4;fill:#fff}.fgn.q text{fill:#94a3b8}.fgn.full{cursor:grab}.fb .fgn{touch-action:none;user-select:none;-webkit-user-select:none}',
    '.fgn.full rect,.fgn.full polygon{fill:#ede9fe;stroke:#7c3aed}.fgn.hot rect,.fgn.hot polygon{fill:#ddd6fe;stroke:#7c3aed;stroke-width:4;stroke-dasharray:none}.fgn.bad rect,.fgn.bad polygon{fill:#fee2e2;stroke:#dc2626;stroke-width:2.6}.fgn.ok rect,.fgn.ok polygon{fill:#dcfce7;stroke:#16a34a}',
    '.fb-b{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin-top:10px}.fb-b button{border:0;border-radius:10px;background:#7c3aed;color:#fff;font:inherit;font-size:15px;font-weight:900;padding:9px 18px;cursor:pointer}.fb-b button:disabled{background:#cbd5e1;cursor:not-allowed}.fb-b span{font-size:12.5px;font-weight:700;color:#64748b}',
    '.fb-m{margin-top:9px;border-radius:10px;padding:8px 12px;font-size:14px;font-weight:700;line-height:1.7;background:#eff6ff;color:#1e3a8a}.fb-m.good{background:#dcfce7;color:#166534}.fb-m.bad{background:#fee2e2;color:#991b1b}',
    '.fb-t{margin-top:9px;border:2px solid #fcd34d;background:#fffbeb;border-radius:10px;padding:9px 12px;font-size:14px;font-weight:700;line-height:1.65;color:#78350f}.fb-t p{display:flex;gap:8px;margin:0 0 7px}.fb-t p:last-of-type{margin-bottom:0}.fb-t i{flex:none;width:21px;height:21px;margin-top:1px;border-radius:50%;background:#b45309;color:#fff;font-style:normal;font-size:13px;line-height:21px;text-align:center}.fb-t small{display:block;font-size:12.5px;font-weight:600;color:#92400e;margin-top:6px}.fb .fb-x{margin-top:9px;border:2px solid #f59e0b;border-radius:10px;background:#fff;color:#92400e;font:inherit;font-size:14px;font-weight:900;padding:7px 13px;cursor:pointer}'
  ].join('');
  function style() { var d = global.document; if (!d || d.getElementById('fb-style')) return; var s = d.createElement('style'); s.id = 'fb-style'; s.textContent = CSS; d.head.appendChild(s); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function flat(t) { return esc(String(t).replace(/\n/g, '')); }
  function mix(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /** 每一格要填什麼：把每一張圖（主程式、分身…）接起來編號 */
  function nodes(parts) { return parts.reduce(function (a, p, k) { return a.concat(global.FLOWGUIDE.nodes(p.steps).map(function (n) { return { t: n.t, k: n.k, part: k }; })); }, []); }
  /** 畫出來。cell(第幾格)→{ t, c, a }，不給＝完整的正確流程圖 */
  function draw(parts, cell, max) {
    var from = 0;
    return parts.map(function (p) {
      var h = (parts.length > 1 ? '<div class="fb-n">' + esc(p.name) + '</div>' : '') + global.FLOWGUIDE.flow(p.steps, p.name, { cell: cell, from: from, max: max || 1.5 });
      from += global.FLOWGUIDE.nodes(p.steps).length; return '<div class="fb-1">' + h + '</div>';
    }).join('');
  }
  function picture(parts) { style(); return '<div class="fb-pic">' + draw(parts) + '</div>'; }

  /** put[格]＝那一格放的字（null＝空的）→ { ok, empty, bad:[哪幾格不對] }；any＝這幾格的先後可以互換 */
  function judge(N, put, any) {
    var empty = 0, bad = [];
    N.forEach(function (n, i) {
      if (put[i] == null) { empty++; return; }
      var g = groups(N, any).filter(function (a) { return a.indexOf(i) >= 0; })[0] || [i];
      if (!g.some(function (j) { return N[j].t === put[i]; })) bad.push(i);
    });
    return { ok: !empty && !bad.length, empty: empty, bad: bad };
  }
  /** any 可以寫卡片的字 → 換成第幾格 */
  function groups(N, any) { return (any || []).map(function (g) { return g.map(function (x) { return typeof x === 'number' ? x : N.map(function (n) { return n.t; }).indexOf(x); }).filter(function (i) { return i >= 0; }); }); }
  /** 卡片：每一格的字＋陷阱，照順序分成幾批（每批都混一點陷阱），批裡面打散 */
  function deck(N, traps, batches) {
    var out = [], b; for (b = 0; b < batches; b++) out.push([]);
    N.forEach(function (n, i) { out[Math.min(batches - 1, Math.floor(i * batches / N.length))].push({ t: n.t, own: 1 }); });
    (traps || []).forEach(function (t, i) { out[i % batches].push({ t: t, own: 0 }); });
    return out.map(mix);
  }

  function mount(host, o) {
    style();
    var d = global.document, root = d.createElement('div'); root.className = 'fb'; host.innerHTML = ''; host.appendChild(root);
    var N = nodes(o.parts), B = deck(N, o.traps, o.batches || 1), cards = [], pool = [], put = N.map(function () { return null; }), given = 0, tries = o.tries || 0, done = false, msg = null, bad = [], drag = null, held = null, max = o.max || 5, tips = o.hints || (HINT && o.unit ? HINT.list(o.unit, N) : null), tip = [], more = false, dropAt = max <= 3 ? 2 : 3;
    B.forEach(function (b, k) { b.forEach(function (c) { c.id = cards.length; c.b = k; cards.push(c); }); });
    function left() { return cards.filter(function (c) { return c.b >= given; }).length; }
    /* 還在場上、這一關用不到的卡片（先拿已經放進格子裡的） */
    function spare() { return put.concat(pool).filter(function (id) { return id != null && !cards[id].own; }); }
    function drop() {
      var id = spare()[0]; if (id == null || done) return; var s = put.indexOf(id); if (s >= 0) { put[s] = null; bad = bad.filter(function (i) { return i !== s; }); } else pool.splice(pool.indexOf(id), 1);
      held = null; msg = ['', '拿掉了「' + flat(cards[id].t) + '」。' + (spare().length ? '' : '<b>剩下的卡片都用得到。</b>')]; paint();
    }
    function help() {
      if (done) return '';
      return (tip.length ? '<div class="fb-t">' + tip.map(function (i, k) { return '<p><i>' + (k + 1) + '</i><span>' + tips[i] + '</span></p>'; }).join('') + (more ? '<small>先想這幾格，其他紅色的下次檢查再說。</small>' : '') + '</div>' : '') +
        (tries >= dropAt && !left() && spare().length ? '<button type="button" class="fb-x">💡 拿掉一張用不到的卡片</button>' : '');
    }
    function paint() {
      root.innerHTML = '<div class="fb-g"><div><div class="fb-h">🃏 卡片</div><div class="fb-p">' + pool.map(function (id) { return '<div class="fb-k' + (held === id ? ' held' : '') + '" data-c="' + id + '">' + flat(cards[id].t) + '</div>'; }).join('') +
        (left() ? '<div style="font-size:13px;font-weight:700;color:#64748b;padding:6px">🎁 每玩過一題互動，就會拿到新的卡片（還有 ' + left() + ' 張）</div>' : '') + (done ? '<div style="font-size:13px;font-weight:700;color:#64748b;padding:6px">剩下的卡片，這一關用不到。</div>' : '') + '</div>' +
        (done ? '' : '<div class="fb-b"><button type="button"' + (left() ? ' disabled' : '') + '>✓ 檢查流程圖</button><span>' + (left() ? '卡片拿齊了才能檢查' : '還可以錯 ' + (max - tries) + ' 次') + '</span></div>') + (msg ? '<div class="fb-m ' + msg[0] + '">' + msg[1] + '</div>' : '') + help() + '</div>' +
        '<div><div class="fb-h">🧩 ' + (done ? '正確的流程圖' : '流程圖（把卡片拖進空格）') + '</div><div class="fb-c">' + draw(o.parts, done ? null : function (i) { var id = put[i]; return id == null ? { n: tip.indexOf(i) + 1, c: 'q', a: ' data-s="' + i + '"' } : { n: tip.indexOf(i) + 1, t: cards[id].t, c: 'full' + (bad.indexOf(i) >= 0 ? ' bad' : '') + (held === id ? ' hot' : ''), a: ' data-s="' + i + '" data-c="' + id + '"' }; }, N.length > 5 ? 1.2 : 1.45) + '</div></div></div>';
      var b = root.querySelector('.fb-b button'); if (b) b.onclick = check; var x = root.querySelector('.fb-x'); if (x) x.onclick = drop;
    }
    function place(id, s) {                                                       // 放進第 s 格；格子裡原本有卡片就對調（或回到左邊）
      var was = put.indexOf(id), old = s == null ? null : put[s]; if (was >= 0) put[was] = null; else pool.splice(pool.indexOf(id), 1);
      if (s == null) pool.push(id); else { put[s] = id; if (old != null && old !== id) { if (was >= 0) put[was] = old; else pool.push(old); } }
      bad = bad.filter(function (i) { return i !== s && i !== was; }); msg = null; held = null; paint();        // 還沒動到的紅色格子繼續標著
    }
    function over(x, y) { var h = null; [].forEach.call(root.querySelectorAll('.fgn[data-s]'), function (e) { var r = e.getBoundingClientRect(), v = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (v < 22 && (!h || v < h.v)) h = { v: v, e: e }; }); return h && h.e; }
    function down(e) {
      if (done || drag || (e.button && e.pointerType === 'mouse')) return;
      var k = e.target.closest('[data-c]'), s = e.target.closest('[data-s]');
      if (held != null && s && !(k && Number(k.dataset.c) === held)) { e.preventDefault(); place(held, Number(s.dataset.s)); return; }          // 點卡片、再點格子
      if (!k) return; e.preventDefault(); var r = k.getBoundingClientRect();
      drag = { id: Number(k.dataset.c), x: e.clientX, y: e.clientY, pid: e.pointerId, el: k };
      d.addEventListener('pointermove', move); d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up);
    }
    function move(e) {
      if (!drag || e.pointerId !== drag.pid) return;
      if (!drag.g) { if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 6) return; drag.g = d.createElement('div'); drag.g.className = 'fb-k fb-gh'; drag.g.textContent = cards[drag.id].t.replace(/\n/g, ''); root.appendChild(drag.g); drag.el.style.opacity = 0.35; }
      drag.g.style.left = (e.clientX - 115) + 'px'; drag.g.style.top = (e.clientY - 20) + 'px';
      drag.at = [e.clientX, e.clientY]; if (!drag.t) drag.t = setInterval(edge, 30);
      aim();
    }
    /* 拖到畫面上下邊緣停住，就會自己捲（格子多的流程圖一個畫面放不下） */
    function edge() { if (!drag || !drag.at) return; var y = drag.at[1], v = y > global.innerHeight - 45 ? 11 : y < 45 ? -11 : 0; if (v) { global.scrollBy(0, v); aim(); } }
    function aim() {
      var h = over(drag.at[0], drag.at[1]); if (h !== drag.h) { if (drag.h) drag.h.classList.remove('hot'); drag.h = h; if (h) h.classList.add('hot'); }
    }
    function up(e) {
      if (!drag || e.pointerId !== drag.pid) return; var g = drag; drag = null; clearInterval(g.t);
      d.removeEventListener('pointermove', move); d.removeEventListener('pointerup', up); d.removeEventListener('pointercancel', up);
      if (!g.g) { held = e.type === 'pointerup' && held !== g.id ? g.id : null; paint(); return; }
      g.g.remove(); var h = e.type === 'pointerup' ? over(e.clientX, e.clientY) : null;
      if (h) place(g.id, Number(h.dataset.s)); else if (e.type === 'pointerup' && put.indexOf(g.id) >= 0) place(g.id, null); else paint();
    }
    function check() {
      if (left() || done) return; var r = judge(N, put.map(function (id) { return id == null ? null : cards[id].t; }), o.any);
      if (r.ok) { done = true; bad = []; tip = []; msg = ['good', '✅ 拼對了！' + (o.okText || '這就是正確的流程圖，等一下照著它拼積木。')]; paint(); if (o.onOk) o.onOk(); return; }
      if (r.empty) { msg = ['', '還有 <b>' + r.empty + '</b> 格是空的，全部放好再檢查。']; paint(); return; }              // 沒放滿不算錯
      tries++; bad = r.bad; var tr = bad.filter(function (p) { return !cards[put[p]].own; }).length;
      msg = ['bad', '❌ 紅色的 <b>' + bad.length + '</b> 格不對。' + (tr ? '其中 ' + tr + ' 張<b>這一關用不到</b>。' : '想一想：前一件事做完，接下來要做什麼？')]; if (tips) { tip = bad.slice(0, SHOW); more = bad.length > SHOW; } paint();
      if (tries >= max && o.onOut) o.onOut();
    }
    function give(n) { n = Math.min(B.length, n); if (n <= given) return; var add = cards.filter(function (c) { return c.b >= given && c.b < n; }); given = n; pool = pool.concat(add.map(function (c) { return c.id; })); msg = ['', '🎁 拿到 <b>' + add.length + '</b> 張卡片，把用得到的拖進流程圖。']; paint(); }
    root.addEventListener('pointerdown', down);
    var guard = global.AWAYGUARD ? global.AWAYGUARD.watch(root, { when: function () { return !done; }, back: function () { if (!done && o.onBack) o.onBack({ tries: tries, given: given }); } }) : null;
    paint(); if (o.give) give(o.give); if (o.note) { msg = ['', o.note]; paint(); }
    return { give: give, check: check, stop: function () { if (guard) guard.stop(); }, get state() { return { put: put, pool: pool, given: given, tries: tries, done: done, cards: cards }; } };
  }
  global.FLOWBUILD = { mount: mount, judge: judge, deck: deck, nodes: nodes, picture: picture, hints: HINT && HINT.list };
})(typeof window !== 'undefined' ? window : this);
