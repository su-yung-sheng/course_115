/* =====================================================================
   解題引導：同一份「想法」畫成流程圖，也能印成虛擬碼（2026-12-24 新制試做）
   ---------------------------------------------------------------------
   老師：「取消解答，只給特定積木，用流程圖或 pseudo code」
   ★ 引導只寫「要做什麼事」，不寫積木名稱、不寫要自己想的數字（❓）——
     把想法換成積木，就是學生要做的那一步。
   ★ 流程圖和虛擬碼從同一份資料產生，不會兩邊講的不一樣。
   資料：[ '做一件事', { sub: '叫副程式' }, { loop: '❓', body: [ … ], done:'流程圖菱形裡的字'（可以不寫） },
           { until: '什麼時候停', body: [ … ] }, { forever: 1, body: [ … ] },
           { if: '問什麼', yes: [ … ], no: [ … ]（可以不寫） } ]　文字裡的 \n＝流程圖換行
   ===================================================================== */
(function (global) {
  'use strict';
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function flat(t) { return esc(String(t).replace(/\n/g, '')); }

  function ask1(t) { return flat(String(t).replace(/？/g, '').replace(/ /g, '')); }     // 「如果 …」「直到 …」裡不用問號

  /* ── 虛擬碼 ── */
  function lines(list, dep, out) {
    var pad = new Array(dep + 1).join('　　');
    list.forEach(function (n) {
      if (typeof n === 'string') out.push(pad + flat(n));
      else if (n.sub) out.push(pad + '<b>' + flat(n.sub) + '</b>');
      else if (n.until) { out.push(pad + '重複，直到 <b>' + ask1(n.until) + '</b>：'); lines(n.body, dep + 1, out); }
      else if (n.forever) { out.push(pad + '一直重複：'); lines(n.body, dep + 1, out); }
      else if (n.if) {
        out.push(pad + '如果 <b>' + ask1(n.if) + '</b>：'); lines(n.yes, dep + 1, out);
        if (n.no) { out.push(pad + '不然：'); lines(n.no, dep + 1, out); }
      }
      else { out.push(pad + '重複 <b>' + flat(n.loop) + '</b> 次：'); lines(n.body, dep + 1, out); }
    });
    return out;
  }
  function pseudo(list) { return lines(list, 0, []).join('\n'); }

  /* ── 流程圖（SVG）──
     圓角＝開始／結束，方框＝做一件事，雙邊框＝叫副程式，菱形＝問問題。
     迴圈從左邊繞回來、從右邊離開；「如果」的「不是」走右邊。外圈的線一定在內圈外面，才不會交叉。 */
  function nest(list) {
    var d = 0;
    (list || []).forEach(function (n) {
      if (typeof n !== 'object' || n.sub) return;
      d = Math.max(d, 1 + Math.max(nest(n.body), nest(n.yes), nest(n.no)));
    });
    return d;
  }
  /** o.cell(第幾格, 原本的字, 'act'|'ask') → { t:要寫的字（null＝空格）, c:class, n:提示的編號（選填） }；o.from＝從第幾格數起、o.max＝放大幾倍
      （拼流程圖用，見 flowbuild.js；不給 o 就是完整的流程圖） */
  function flow(list, title, o0) {
    var cell = o0 && o0.cell, no = (o0 && o0.from) || 0;
    var BW = 136, GAP = 15, out = [], y = 4, CX = BW / 2 + 12 + 14 * nest(list);
    function text(x, yy, t, o) {
      o = o || {};
      out.push('<text x="' + x + '" y="' + yy + '" text-anchor="' + (o.a || 'middle') + '" font-size="' + (o.s || 12) + '" font-weight="700" fill="' + (o.c || '#1e293b') + '">' + esc(t) + '</text>');
    }
    function many(x, mid, t, size) {
      var L = String(t).split('\n'), h = size + 3;
      L.forEach(function (s, i) { text(x, mid + size * 0.36 + (i - (L.length - 1) / 2) * h, s, { s: size }); });
    }
    function arrow(x1, y1, x2, y2) { out.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#64748b" stroke-width="1.6" marker-end="url(#fg-a)"/>'); }
    function path(d, end) { out.push('<path d="' + d + '" fill="none" stroke="#64748b" stroke-width="1.6"' + (end ? ' marker-end="url(#fg-a)"' : '') + '/>'); }
    /* 提示的編號（拼流程圖檢查錯的格子，對到旁邊的問題） */
    function badge(c, x, yy) { if (c && c.n) out.push('<circle cx="' + x + '" cy="' + yy + '" r="9" fill="#b45309" stroke="#fff" stroke-width="1.6"/>'), text(x, yy + 4, c.n, { s: 12, c: '#fff' }); }
    function box(t, kind) {
      var fill = kind === 'end' ? '#e0e7ff' : kind === 'sub' ? '#ffe4e9' : '#fff', st = kind === 'end' ? '#6366f1' : kind === 'sub' ? '#ff4d6a' : '#94a3b8';
      var c = cell && kind !== 'end' ? cell(no++, t, 'act') : null;
      if (c) { t = c.t == null ? '？' : c.t; out.push('<g class="fgn ' + (c.c || '') + '"' + (c.a || '') + '>'); }
      var BH = c ? 41 : 11 + 15 * String(t).split('\n').length;
      out.push('<rect x="' + (CX - BW / 2) + '" y="' + y + '" width="' + BW + '" height="' + BH + '" rx="' + (kind === 'end' ? 13 : 4) + '" fill="' + fill + '" stroke="' + st + '" stroke-width="1.6"/>');
      if (kind === 'sub') [5, BW - 5].forEach(function (d) { out.push('<line x1="' + (CX - BW / 2 + d) + '" y1="' + y + '" x2="' + (CX - BW / 2 + d) + '" y2="' + (y + BH) + '" stroke="' + st + '" stroke-width="1.6"/>'); });
      many(CX, y + BH / 2, t, c && c.t == null ? 17 : 12); badge(c, CX - BW / 2 + 1, y + 2);
      if (c) out.push('</g>');
      y += BH;
    }
    function ask(t, fixed) {
      var c = cell && !fixed ? cell(no++, t, 'ask') : null;
      if (c) { t = c.t == null ? '？' : c.t; out.push('<g class="fgn ' + (c.c || '') + '"' + (c.a || '') + '>'); }
      var n = String(t).split('\n').length, hw = 67, hh = n > 1 || c ? 29 : 21, m = y + hh;
      out.push('<polygon points="' + [CX, y, CX + hw, m, CX, y + 2 * hh, CX - hw, m].join(' ') + '" fill="#fff7ed" stroke="#f59e0b" stroke-width="1.6"/>');
      many(CX, m, t, c && c.t == null ? 17 : 11); badge(c, CX - hw + 15, m - 15);
      if (c) out.push('</g>');
      y += 2 * hh;
      return m;
    }
    function down() { arrow(CX, y, CX, y + GAP - 1); y += GAP; }
    function walk(items) {
      items.forEach(function (n) {
        down();
        if (typeof n === 'string') return box(n);
        if (n.sub) return box(n.sub, 'sub');
        var side = BW / 2 - 6 + 14 * nest([n]), hw = 67, m;
        if (n.if) {
          m = ask(n.if);
          text(CX + 6, y + 11, '是', { s: 10.5, a: 'start', c: '#15803d' });
          walk(n.yes);
          text(CX + hw + 2, m - 5, '不是', { s: 10.5, a: 'start', c: '#b45309' });
          if (!n.no) { y += 13; path('M' + CX + ' ' + (y - 13) + ' V' + y, false); path('M' + (CX + hw) + ' ' + m + ' H' + (CX + side) + ' V' + y + ' H' + CX, false); return; }
          var ye = y; y += 16;
          path('M' + (CX + hw) + ' ' + m + ' H' + (CX + side) + ' V' + y + ' H' + CX, false);
          walk(n.no);
          y += 13;
          path('M' + CX + ' ' + ye + ' v8 H' + (CX - side) + ' V' + y + ' H' + CX, false);
          path('M' + CX + ' ' + (y - 13) + ' V' + y, false);
          return;
        }
        if (n.forever) {                                     // 一直重複：沒有出口
          var t0 = y - GAP / 2; walk0(n.body);
          path('M' + CX + ' ' + y + ' v8 H' + (CX - side) + ' V' + t0 + ' H' + (CX - 1), true);
          y += 12; return;
        }
        m = ask(n.until || n.done || '做完 ' + n.loop + ' 次了？', true);
        text(CX + 6, y + 11, '還沒', { s: 10.5, a: 'start', c: '#b45309' });
        walk(n.body);
        path('M' + CX + ' ' + y + ' v7 H' + (CX - side) + ' V' + m + ' H' + (CX - hw - 1), true);
        y += 16;
        text(CX + hw + 2, m - 5, n.until ? '是' : '做完了', { s: 10.5, a: 'start', c: '#15803d' });
        path('M' + (CX + hw) + ' ' + m + ' H' + (CX + side) + ' V' + y + ' H' + CX, false);
      });
    }
    function walk0(items) {                                  // 第一個不用再畫一次箭頭（上面已經畫了）
      y -= GAP; walk(items);
    }
    box('開始', 'end'); walk(list);
    var last = list[list.length - 1];
    if (!(last && last.forever)) { down(); box('結束', 'end'); }
    var h = y + 4, w = CX * 2 + 14;
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(title || '') + '流程圖" style="display:block;width:100%;max-width:' + Math.round(w * ((o0 && o0.max) || 1.07)) + 'px;margin:0 auto;font-family:\'Noto Sans TC\',system-ui,sans-serif">' +
      '<defs><marker id="fg-a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="#64748b"/></marker></defs>' + out.join('') + '</svg>';
  }

  /** 流程圖裡要填的每一格（順序和 flow 的 cell 一樣；迴圈的「做完幾次了？」固定畫好，不算） */
  function nodes(list) {
    var o = [];
    (function go(a) { a.forEach(function (n) { if (typeof n === 'string') o.push({ t: n, k: 'act' }); else if (n.sub) o.push({ t: n.sub, k: 'act' }); else if (n.if) { o.push({ t: n.if, k: 'ask' }); go(n.yes); if (n.no) go(n.no); } else go(n.body); }); })(list);
    return o;
  }

  var CSS = '.fg{background:#fff;border:2px solid #c7d2fe;border-radius:12px;padding:9px 10px;margin-top:10px}' +
    '.fg-h{font-size:13px;font-weight:900;color:#4338ca;margin-bottom:6px}' +
    '.fg-t{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:7px}' +
    '.fg-t button{flex:1 1 40%;border:1.5px solid #c7d2fe;background:#fff;color:#4338ca;border-radius:8px;padding:5px 4px;font-size:12.5px;font-weight:800;cursor:pointer;font-family:inherit}' +
    '.fg-t button.on{background:#4f46e5;border-color:#4f46e5;color:#fff}' +
    '.fg-t.k button{color:#475569;border-color:#cbd5e1}.fg-t.k button.on{background:#475569;border-color:#475569;color:#fff}' +
    '.fg pre{margin:0;font-family:"Noto Sans TC",system-ui,sans-serif;font-size:13.5px;line-height:2;color:#1e293b;white-space:pre-wrap}' +
    '.fg pre b{color:#be123c}.fg-n{font-size:12px;color:#64748b;line-height:1.7;margin-top:6px}';

  /** parts：[{ name:'副程式', steps:[…] }, { name:'主程式', steps:[…] }] */
  function render(parts, title) {
    var d = global.document;
    if (!d.getElementById('fg-style')) { var s = d.createElement('style'); s.id = 'fg-style'; s.textContent = CSS; d.head.appendChild(s); }
    var root = d.createElement('div'), part = 0, kind = 'flow';
    root.className = 'fg';
    function draw() {
      root.innerHTML = '<div class="fg-h">' + (title || '🧭 先想清楚要做什麼，再換成積木') + '</div>' +
        '<div class="fg-t k"><button data-k="flow">流程圖</button><button data-k="pseudo">虛擬碼</button></div>' +
        (parts.length < 2 ? '' : '<div class="fg-t">' + parts.map(function (p, i) { return '<button data-p="' + i + '">' + esc(p.name) + '</button>'; }).join('') + '</div>') +
        (kind === 'flow' ? flow(parts[part].steps, parts[part].name) : '<pre>' + pseudo(parts[part].steps) + '</pre>') +
        (JSON.stringify(parts[part].steps).indexOf('❓') >= 0 ? '<div class="fg-n">❓ 是要你自己想出來的數字。</div>' : '');
      [].forEach.call(root.querySelectorAll('button'), function (b) {
        if (b.dataset.k === kind || b.dataset.p === String(part)) b.classList.add('on');
        b.onclick = function () { if (b.dataset.k) kind = b.dataset.k; else part = Number(b.dataset.p); draw(); };
      });
    }
    draw();
    return root;
  }
  global.FLOWGUIDE = { render: render, pseudo: pseudo, flow: flow, nodes: nodes };
})(typeof window !== 'undefined' ? window : this);
