/* =====================================================================
   改需求大挑戰（第 1 關 4-2-1 副程式）
   ---------------------------------------------------------------------
   ★ 老師 2026-12-17：「參考 5016B，把該單元程式的重要概念設計為互動體驗」、
     「不要全部都是選擇題」、「5016B 使用了拉動、旋轉等**一定要手動才能完成**的操作」。
   ⇒ 這一段沒有任何選項可以點、沒有任何格子可以打字：
     學生要把「40」貼紙**親手拖到**程式裡要改的數字上。

   ★ 為什麼是「改需求」
     副程式的好處，光講「比較短、比較清楚」學生點頭就過去了。
     真正痛的時刻是**需求改了**：老師說「正方形全部改成邊長 40」——
       · 沒有副程式（同一段複製 6 份）⇒ 要找到 6 個地方，漏一個就有一個沒變
       · 有副程式 ⇒ 改 1 個地方，6 個一起變
     兩邊都親手改過一次，差別就不用講了。

   ★ 照 5016B 的四條原則
     ① 一定要親手做：拖貼紙（或先點貼紙、再點數字 —— 平板、拖不順的時候的退路）。
     ② 看過程：先改左邊、按「▶ 執行」確認六個都變大，右邊才開；
        左邊漏改會在舞台上**看得到**（那一個正方形還是小的）。
     ③ 答案不外露：程式裡的 30 有 7 個（6 個邊長＋右邊 1 個），還混著 60、90、4、6、起點座標，
        拖錯會講「那個數字是什麼」，但不會直接標出要改哪裡。
     ④ 錯誤訊息講「那是什麼、要改的在哪一類積木裡」，不只說「錯了」。

   ⚠️ 體驗不算星、不影響通關；onPass 帶回的 badge（1～3）只存給老師看（同其他實驗室）。

   用法：
     EDITLAB.mount(host, { from: 30, to: 40, copies: 6, gap: 60, big: true, onPass: fn })
   ===================================================================== */
(function (global) {
  'use strict';

  var VERSION = '2026-12-17-editlab';
  var FLAG = '<svg class="ed-flag" viewBox="0 0 16 16" width="14" height="14" aria-label="綠旗">' +
             '<path d="M3 1v14" stroke="#45993d" stroke-width="2"/>' +
             '<path d="M4 2c3-1.5 5 1.5 9 0v7c-4 1.5-6-1.5-9 0z" fill="#4cbf56"/></svg>';

  /* ── 規則（純函式，沒有畫面，可以單獨測）───────────── */

  /* 數字格的種類。拖錯的時候講「那個數字是什麼」——
     ⚠️ 不直接說「要改的是第幾行」：找到它就是這一段要練的事。 */
  var KIND = {
    side:  '邊長',
    gap:   '<b>%v</b> 是畫完一個正方形、<b>往旁邊移動</b>的距離（正方形之間的間隔），不是邊長。' +
           '邊長是「做 4 次」<b>裡面</b>那個「走」。',
    turn:  '<b>%v</b> 是轉角 —— 改了正方形就合不起來。邊長是「做 4 次」裡面的<b>「走」</b>。',
    times4:'<b>%v</b> 是正方形有 4 條邊（走 4 次、轉 4 次），不是邊長。',
    times6:'<b>%v</b> 是要畫<b>幾個</b>正方形，不是邊長。',
    pos:   '這是第一個正方形的<b>起點位置</b>，不用動。'
  };

  /* 左邊：沒有副程式，同一段複製了 copies 份。
     每一行 { t: 文字（%f＝數字格）, f: [{k: 種類, v: 值, i: 第幾份}], ind: 縮排, c: 分類 } */
  function leftProgram(cfg) {
    var L = [];
    L.push({ c: 'events', ind: 0, hat: true, t: FLAG + ' 開始' });
    L.push({ c: 'motion', ind: 0, t: '站到起點 (%f, %f)', f: [{ k: 'pos', v: -140 }, { k: 'pos', v: -20 }] });
    for (var i = 0; i < cfg.copies; i++) {
      L.push({ c: 'pen', ind: 0, t: '把筆放下' });
      L.push({ c: 'control', ind: 0, t: '做 %f 次', f: [{ k: 'times4', v: 4 }] });
      L.push({ c: 'motion', ind: 1, t: '走 %f 步', f: [{ k: 'side', v: cfg.from, i: i }] });
      L.push({ c: 'motion', ind: 1, t: '向右轉 %f 度', f: [{ k: 'turn', v: 90 }] });
      L.push({ c: 'control', ind: 0, end: true, t: '' });
      L.push({ c: 'pen', ind: 0, t: '把筆收起來' });
      L.push({ c: 'motion', ind: 0, t: '走 %f 步', f: [{ k: 'gap', v: cfg.gap }] });
    }
    return L;
  }
  /* 右邊：有副程式。邊長只在「定義」裡出現一次。 */
  function rightProgram(cfg) {
    return [
      { c: 'my', ind: 0, hat: true, t: '📖 卡片：<b>畫正方形</b>' },
      { c: 'pen', ind: 0, t: '把筆放下' },
      { c: 'control', ind: 0, t: '做 %f 次', f: [{ k: 'times4', v: 4 }] },
      { c: 'motion', ind: 1, t: '走 %f 步', f: [{ k: 'side', v: cfg.from, i: 0 }] },
      { c: 'motion', ind: 1, t: '向右轉 %f 度', f: [{ k: 'turn', v: 90 }] },
      { c: 'control', ind: 0, end: true, t: '' },
      { c: 'pen', ind: 0, t: '把筆收起來' },
      { gap: true },
      { c: 'events', ind: 0, hat: true, t: FLAG + ' 開始' },
      { c: 'motion', ind: 0, t: '站到起點 (%f, %f)', f: [{ k: 'pos', v: -140 }, { k: 'pos', v: -20 }] },
      { c: 'control', ind: 0, t: '做 %f 次', f: [{ k: 'times6', v: cfg.copies }] },
      { c: 'my', ind: 1, t: '照卡片「畫正方形」做' },
      { c: 'motion', ind: 1, t: '走 %f 步', f: [{ k: 'gap', v: cfg.gap }] },
      { c: 'control', ind: 0, end: true, t: '' }
    ];
  }
  /** 執行之後六個正方形各是多大。左邊各自看自己那一份；右邊全部看同一個。 */
  function sizesOf(panel, vals, cfg) {
    var out = [];
    for (var i = 0; i < cfg.copies; i++) out.push(panel === 'R' ? vals[0] : vals[i]);
    return out;
  }
  /** 還是舊值的那幾個（第幾個正方形，從 1 算） */
  function missOf(sizes, to) {
    var m = [];
    sizes.forEach(function (s, i) { if (s !== to) m.push(i + 1); });
    return m;
  }
  /** 徽章：沒拖錯、沒漏改 3；合計錯 1～2 次 2；更多 1。只給老師看。 */
  function badgeOf(wrong, missed) {
    var e = wrong + missed;
    return e === 0 ? 3 : (e <= 2 ? 2 : 1);
  }
  function wrongMsg(kind, v) {
    return (KIND[kind] || '這個數字不是邊長。').replace(/%v/g, String(v).replace(/^-/, '−'));
  }

  /* ── 畫面 ─────────────────────────────────────── */
  var CSS = [
    '.ed{font-size:13.5px;line-height:1.8;color:#1e293b}',
    '.ed-tip{background:#fff7ed;border:2px solid #fdba74;border-radius:12px;padding:11px 14px;margin-bottom:11px}',
    '.ed-tip .req{font-size:15px;font-weight:900;color:#9a3412}',
    '.ed-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:11px;',
    '  position:sticky;top:6px;z-index:5;background:#ffffffee;border-radius:12px;padding:6px 8px}',
    '.ed-stk{touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;',
    '  background:#facc15;border:3px solid #ca8a04;color:#713f12;font-weight:900;font-size:20px;',
    '  border-radius:999px;padding:4px 20px;box-shadow:0 3px 0 #a16207}',
    '.ed-stk.held{outline:4px solid #f97316;outline-offset:3px}',
    '.ed-ghost{position:fixed;z-index:9999;pointer-events:none;background:#facc15;border:3px solid #ca8a04;',
    '  color:#713f12;font-weight:900;font-size:20px;border-radius:999px;padding:4px 20px;opacity:.9}',
    '.ed-cols{display:grid;grid-template-columns:1fr 1fr;gap:12px}',
    '@media (max-width:720px){.ed-cols{grid-template-columns:1fr}}',
    '.ed-pan{border:2px solid #e2e8f0;border-radius:14px;padding:10px;background:#f8fafc;position:relative}',
    '.ed-pan h3{font-size:14.5px;font-weight:900;margin:0 0 6px}',
    '.ed-pan.lock .ed-code,.ed-pan.lock .ed-stage{opacity:.35;filter:grayscale(.6)}',
    '.ed-lockmsg{position:absolute;left:10px;right:10px;top:44px;z-index:2;background:#fff;border:2px dashed #94a3b8;',
    '  border-radius:10px;padding:8px 10px;font-weight:700;color:#475569;text-align:center}',
    '.ed-code{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:8px;overflow:auto}',
    '.ed-code.tall{max-height:300px}',
    /* ★ 2026-12-21 積木外形統一（整體檢查第 8 項）：照程式拼圖（shared/blocks.js）的 Scratch 外形 ——
       上凹下凸的榫頭、帽子是圓頂、重複是 C 型（左邊一條臂把裡面的積木包起來）。
       原本是扁平圓角條，同一關「動手試一次」和「程式拼圖」的積木長得不一樣。
       ⚠️ editlab／paramlab／anglelab 三支用同一組外形（clip-path 數字和 blocks.js 的 .bk 相同；
          review1221.test.js 會比對三支一模一樣）。 */
    '.ed-ln{display:block;width:max-content;min-width:44px;box-sizing:border-box;color:#fff;font-weight:600;font-size:13px;line-height:1.25;',
    '  white-space:nowrap;padding:8px 12px 12px;margin:0;border-radius:0;',
    '  font-family:"Helvetica Neue",Helvetica,"Noto Sans TC","Microsoft JhengHei",sans-serif;',
    '  clip-path:polygon(0 3px,3px 0,9px 0,15px 6px,30px 6px,36px 0,calc(100% - 3px) 0,100% 3px,100% calc(100% - 9px),calc(100% - 3px) calc(100% - 6px),36px calc(100% - 6px),30px 100%,15px 100%,9px calc(100% - 6px),3px calc(100% - 6px),0 calc(100% - 9px))}',
    '.ed-ln + .ed-ln,.ed-ln + .ed-cb,.ed-cb + .ed-ln,.ed-cb + .ed-cb{margin-top:-6px}',
    '.ed-ln.hat{padding-top:20px;clip-path:polygon(0 14px,6px 6px,16px 1px,30px 0,44px 1px,54px 6px,60px 14px,calc(100% - 3px) 14px,100% 17px,100% calc(100% - 9px),calc(100% - 3px) calc(100% - 6px),36px calc(100% - 6px),30px 100%,15px 100%,9px calc(100% - 6px),3px calc(100% - 6px),0 calc(100% - 9px))}',
    '.ed-cb{display:flex;flex-direction:column;width:max-content}',
    '.ed-cb > .ed-ln{width:auto}',
    '.ed-ln.ctop{padding-bottom:8px;clip-path:polygon(0 3px,3px 0,9px 0,15px 6px,30px 6px,36px 0,calc(100% - 3px) 0,100% 3px,100% 100%,0 100%)}',
    '.ed-mouth{border-left:16px solid var(--c);min-height:22px}',
    '.ed-ln.cfoot{height:16px;padding:0;clip-path:polygon(0 0,100% 0,100% calc(100% - 9px),calc(100% - 3px) calc(100% - 6px),36px calc(100% - 6px),30px 100%,15px 100%,9px calc(100% - 6px),3px calc(100% - 6px),0 calc(100% - 9px))}',
    '.ed-sp{height:12px}',
    '.ed-f{display:inline-block;min-width:26px;text-align:center;background:#fff;color:#334155;',
    '  border-radius:999px;padding:2px 7px;margin:0 3px;cursor:pointer;font-weight:700}',
    '.ed-f.ok{background:#bbf7d0;color:#14532d;box-shadow:0 0 0 2px #16a34a}',
    '.ed-f.no{animation:edShake .35s;box-shadow:0 0 0 2px #dc2626}',
    '.ed-f.hot{box-shadow:0 0 0 3px #f97316}',
    '@keyframes edShake{25%{transform:translateX(-3px)}75%{transform:translateX(3px)}}',
    /* ⚠️ display 一定要寫：關卡頁有 tailwind，它的預設樣式把 svg 設成 block，
       「當 🏴 被點擊」會斷成三行（單獨測模組時沒有 tailwind，看不出來；2026-12-21 整體檢查抓到）。 */
    '.ed-flag{display:inline-block;vertical-align:-2px}',
    '.ed-stage{margin-top:8px;background:#fff;border:1px solid #e2e8f0;border-radius:10px}',
    '.ed-stage svg{display:block;width:100%;height:auto}',
    '.ed-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px}',
    '.ed-btn{background:#16a34a;color:#fff;border:0;border-radius:9px;padding:7px 15px;',
    '  font-size:13.5px;font-weight:800;cursor:pointer;font-family:inherit}',
    '.ed-btn:disabled{background:#94a3b8;cursor:default}',
    '.ed-cnt{font-weight:800;color:#475569}',
    '.ed-msg{font-size:13.5px;line-height:1.85;padding:9px 12px;border-radius:9px;margin-top:10px}',
    '.ed-msg.good{background:#dcfce7;color:#166534}',
    '.ed-msg.bad{background:#fee2e2;color:#991b1b}',
    '.ed-msg.info{background:#eff6ff;color:#1e3a8a}',
    '.ed-sum{margin-top:12px;background:#f5f3ff;border:2px solid #c4b5fd;border-radius:12px;padding:11px 14px}',
    '.ed-sum table{border-collapse:collapse;margin:6px 0}',
    '.ed-sum td{padding:4px 12px;border-bottom:1px solid #ddd6fe}',
    '.ed-sum .big{font-size:22px;font-weight:900;color:#6d28d9}',
    '.ed-next{background:#7c3aed;color:#fff;border:0;border-radius:10px;padding:9px 18px;',
    '  font-size:14.5px;font-weight:800;cursor:pointer;font-family:inherit;margin-top:6px}',
    /* ── 放大版（關卡頁的「動手試一次」那一步）───────── */
    '.ed-big .ed-tip{font-size:14.5px;padding:14px 17px}',
    '.ed-big .ed-tip .req{font-size:17px}',
    '.ed-big .ed-ln{font-size:14.5px}',
    '.ed-big .ed-code.tall{max-height:340px}',
    '.ed-big .ed-msg{font-size:15px;padding:12px 15px}',
    '.ed-big .ed-btn{padding:9px 18px;font-size:15px}'
  ].join('');

  function ensureStyle() {
    if (document.getElementById('ed-style')) return;
    var s = document.createElement('style');
    s.id = 'ed-style'; s.textContent = CSS;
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
    var cfg = { from: opts.from || 30, to: opts.to || 40, copies: opts.copies || 6, gap: opts.gap || 60 };
    var P = { L: leftProgram(cfg), R: rightProgram(cfg) };
    var vals = { L: [], R: [cfg.from] };
    for (var i = 0; i < cfg.copies; i++) vals.L.push(cfg.from);
    var drops = { L: 0, R: 0 }, wrong = { L: 0, R: 0 }, missed = 0;
    var ran = { L: null, R: null };          // 最後一次執行時的大小（看得到哪一個沒變）
    var ok = { L: false, R: false }, held = false, passed = false;
    var msg = null, timer = null;

    host.className = 'ed' + (opts.big ? ' ed-big' : '');
    render();

    function fieldHtml(p, f, n) {
      var v = f.k === 'side' ? vals[p][f.i] : f.v;
      var done = f.k === 'side' && v === cfg.to;
      return '<span class="ed-f' + (done ? ' ok' : '') + '" data-p="' + p + '" data-n="' + n +
             '" data-k="' + f.k + '"' + (f.k === 'side' ? ' data-i="' + f.i + '"' : '') + '>' +
             String(v).replace(/^-/, '−') + '</span>';
    }
    function codeHtml(p) {
      var n = 0;
      return stackHtml(P[p].map(function (ln) {
        if (ln.gap) return { gap: true };
        var fi = 0, t = ln.t.replace(/%f/g, function () { return fieldHtml(p, ln.f[fi++], n++); });
        return { c: COLOR[ln.c], ind: ln.ind, hat: ln.hat, end: ln.end, t: t };
      }), 'ed');
    }
    /* 舞台：照 Scratch 座標畫（x 往右、y 往上）。起點 (−140, −20)，面向右、右轉 ⇒ 正方形畫在起點右下方。 */
    function stageHtml(p) {
      var sz = ran[p], body = '';
      if (sz) {
        sz.forEach(function (s, k) {
          var x = -140 + k * cfg.gap, bad = s !== cfg.to;
          body += '<rect x="' + x + '" y="' + 20 + '" width="' + s + '" height="' + s + '" fill="none" stroke="' +
                  (bad ? '#dc2626' : '#2563eb') + '" stroke-width="' + (bad ? 3 : 2.5) + '"' +
                  (bad ? ' stroke-dasharray="5 3"' : '') + '/>' +
                  (bad ? '<text x="' + (x + s / 2) + '" y="' + (20 + s + 16) + '" font-size="13" text-anchor="middle" fill="#dc2626" font-weight="700">還是 ' + s + '</text>' : '');
        });
      } else {
        body = '<text x="40" y="50" font-size="14" text-anchor="middle" fill="#94a3b8">改好之後按「▶ 執行」</text>';
      }
      return '<svg viewBox="-160 0 400 90" role="img" aria-label="舞台">' + body + '</svg>';
    }
    function panelHtml(p) {
      var lock = p === 'R' && !ok.L;
      var title = p === 'L'
        ? '① 同一段做法<b>抄了 ' + cfg.copies + ' 份</b>'
        : '② 做法寫成<b>一張卡片</b>，要畫的時候照著做';
      return '<div class="ed-pan' + (lock ? ' lock' : '') + '" data-pan="' + p + '">' +
        '<h3>' + title + '</h3>' +
        (lock ? '<div class="ed-lockmsg">🔒 先把左邊改完、按「▶ 執行」確認全部變大</div>' : '') +
        '<div class="ed-code' + (p === 'L' ? ' tall' : '') + '">' + codeHtml(p) + '</div>' +
        '<div class="ed-stage">' + stageHtml(p) + '</div>' +
        '<div class="ed-row"><button class="ed-btn" data-run="' + p + '"' + (lock || ok[p] ? ' disabled' : '') + '>▶ 執行</button>' +
        '<span class="ed-cnt">改了 <b>' + countDone(p) + '</b> 處' + (ok[p] ? '　✅' : '') + '</span>' +
        (ok[p] ? '' : '<span class="ed-cnt" style="color:#94a3b8">（拖錯 ' + wrong[p] + ' 次）</span>') + '</div>' +
        (msg && msg.p === p ? msgHtml() : '') +
        '</div>';
    }
    function countDone(p) { return vals[p].filter(function (v) { return v === cfg.to; }).length; }

    function summaryHtml() {
      return '<div class="ed-sum"><div style="font-weight:900">📊 同一個要求，兩種做法要改幾個地方</div>' +
        '<table><tr><td>① 抄了好幾份</td><td class="big">' + cfg.copies + ' 處</td><td>拖錯 ' + wrong.L + ' 次、漏改 ' + missed + ' 次</td></tr>' +
        '<tr><td>② 寫成一張卡片</td><td class="big">1 處</td><td>拖錯 ' + wrong.R + ' 次</td></tr></table>' +
        '★ 卡片把「怎麼畫正方形」收在<b>一個地方</b>，每一個正方形都是照著它做 —— ' +
        '要求改了只要改那一個地方，<b>不會漏</b>。抄了 ' + cfg.copies + ' 份的話，每一份都要記得改。' +
        '<div><button class="ed-next" id="ed-next">看懂了，下一步 →</button></div></div>';
    }

    /* ★ 訊息畫在**那一邊**的面板裡（手機上兩邊是上下排的，畫在最下面學生根本看不到）。
       沒有指定哪一邊的（例如貼紙放到空白處）畫在貼紙列下面。 */
    function msgHtml() { return '<div class="ed-msg ' + msg.c + '" id="ed-msg">' + msg.t + '</div>'; }
    function render() {
      host.innerHTML =
        '<div class="ed-tip"><div class="req">📝 需求改了！老師說：「正方形太小看不清楚，<u>邊長全部改成 ' + cfg.to + '</u>。」</div>' +
        '把下面的 <b>' + cfg.to + '</b> 貼紙<b>拖到</b>下面要改的數字上（拖不順的話：先點貼紙、再點那個數字）。' +
        '<br>左右兩種做法畫出來的東西一模一樣 —— 先改左邊，再改右邊，比比看哪一邊比較好改。</div>' +
        '<div class="ed-bar"><span class="ed-stk' + (held ? ' held' : '') + '" id="ed-stk" role="button" tabindex="0" aria-label="貼紙 ' + cfg.to + '">' + cfg.to + '</span>' +
        '<span style="font-weight:700;color:#64748b">' + (held ? '👉 現在點一下要改的數字' : '← 拖我（或點我）') + '</span></div>' +
        (msg && !msg.p ? msgHtml() : '') +
        '<div class="ed-cols">' + panelHtml('L') + panelHtml('R') + '</div>' +
        (ok.L && ok.R ? summaryHtml() : '');
      bind();
    }

    function say(t, c, p) { msg = { t: t, c: c || 'bad', p: p || '' }; if (msg.c === 'bad' && opts.onMiss) opts.onMiss(); }

    /* 放到某一格上 */
    function dropOn(el) {
      if (!el || passed) return;
      var p = el.getAttribute('data-p'), k = el.getAttribute('data-k');
      if (p === 'R' && !ok.L) { say('🔒 先把<b>左邊</b>改完、按「▶ 執行」確認全部變大，再來改右邊。', 'info', p); return render(); }
      if (ok[p]) { say('這一邊已經改好了。', 'info', p); return render(); }
      if (k !== 'side') {
        wrong[p]++;
        say('✋ ' + wrongMsg(k, el.textContent.replace('−', '-')), 'bad', p);
        render();
        var again = host.querySelector('.ed-f[data-p="' + p + '"][data-n="' + el.getAttribute('data-n') + '"]');
        if (again) again.classList.add('no');
        return;
      }
      var i = Number(el.getAttribute('data-i'));
      if (vals[p][i] === cfg.to) { say('這一格已經是 ' + cfg.to + ' 了，找找<b>別的</b>邊長。', 'info', p); return render(); }
      vals[p][i] = cfg.to; drops[p]++;
      say(p === 'L'
        ? '👍 改了一處。左邊已經改了 <b>' + countDone('L') + '</b> 處 —— 覺得改完了就按「▶ 執行」看看。'
        : '👍 改好了 —— 按「▶ 執行」看看。', 'info', p);
      render();
    }

    function run(p) {
      if (passed || ok[p] || (p === 'R' && !ok.L)) return;
      if (!countDone(p)) { say('還沒改 —— 先把 <b>' + cfg.to + '</b> 貼紙拖到要改的數字上。', 'info', p); return render(); }
      var sz = sizesOf(p, vals[p], cfg), miss = missOf(sz, cfg.to);
      ran[p] = sz;
      if (miss.length) {
        missed++;
        say('❌ 第 <b>' + miss.join('、') + '</b> 個正方形還是 ' + cfg.from + ' —— <b>漏改了</b>（舞台上紅色虛線那' +
            (miss.length > 1 ? '幾' : '一') + '個）。<br>抄了 ' + cfg.copies + ' 份，就要找到 ' + cfg.copies +
            ' 個地方；那一格可以<b>往下捲</b>，一份一份找。', 'bad', p);
        return render();
      }
      ok[p] = true; if (p === 'L' && opts.onStage) opts.onStage();
      if (p === 'L') {
        say('✅ 全部都變成 ' + cfg.to + ' 了。你在左邊改了 <b>' + cfg.copies + ' 處</b>' +
            (wrong.L || missed ? '（拖錯 ' + wrong.L + ' 次、漏改 ' + missed + ' 次）' : '') +
            '。<br>現在換<b>右邊</b>：同樣的要求，寫成卡片的做法要改幾處？', 'good', p);
      } else {
        say('✅ 右邊只改了 <b>1 處</b>，就全部變大了 —— 因為每一個正方形都是照<b>同一張卡片</b>做的。', 'good', p);
      }
      render();
    }

    /* ── 拖曳：純幾何找目標（見 blocks.js：elementFromPoint 會被疊在上面的東西擋住）── */
    var drag = null;
    function fieldAt(x, y) {
      var best = null, bestD = Infinity;
      [].forEach.call(host.querySelectorAll('.ed-f'), function (f) {
        var b = f.getBoundingClientRect();
        if (!b.width) return;
        var pad = 10;
        if (x < b.left - pad || x > b.right + pad || y < b.top - pad || y > b.bottom + pad) return;
        var d = Math.abs(x - (b.left + b.right) / 2) + Math.abs(y - (b.top + b.bottom) / 2);
        if (d < bestD) { bestD = d; best = f; }
      });
      return best;
    }
    function hot(el) {
      [].forEach.call(host.querySelectorAll('.ed-f.hot'), function (f) { if (f !== el) f.classList.remove('hot'); });
      if (el) el.classList.add('hot');
    }
    function onDown(e) {
      if (passed || (e.button != null && e.button !== 0)) return;
      drag = { x: e.clientX, y: e.clientY, moved: false, ghost: null };
      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onUp);
      document.addEventListener('pointercancel', onUp);
    }
    function onMove(e) {
      if (!drag) return;
      if (!drag.moved && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 6) return;
      if (!drag.moved) {
        drag.moved = true;
        drag.ghost = document.createElement('div');
        drag.ghost.className = 'ed-ghost'; drag.ghost.textContent = String(cfg.to);
        document.body.appendChild(drag.ghost);
      }
      drag.ghost.style.left = (e.clientX - 28) + 'px';
      drag.ghost.style.top = (e.clientY - 20) + 'px';
      hot(fieldAt(e.clientX, e.clientY));
      if (e.preventDefault) e.preventDefault();
    }
    function onUp(e) {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
      var d = drag; drag = null;
      if (!d) return;
      if (d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
      if (!d.moved) { held = !held; msg = null; return render(); }   // 沒拖動 ＝ 點一下：拿起／放下貼紙
      held = false;
      var f = e.type === 'pointercancel' ? null : fieldAt(e.clientX, e.clientY);
      hot(null);
      if (f) dropOn(f);
      else { say('貼紙要放在<b>數字</b>上（白色橢圓那一格）。', 'info'); render(); }
    }

    function bind() {
      var stk = host.querySelector('#ed-stk');
      if (stk) {
        stk.addEventListener('pointerdown', onDown);
        stk.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { held = !held; msg = null; render(); }
        });
      }
      [].forEach.call(host.querySelectorAll('.ed-f'), function (f) {
        f.addEventListener('click', function () {
          if (!held) { say('先點上面的 <b>' + cfg.to + '</b> 貼紙（或直接把它拖過來），再點這個數字。', 'info', f.getAttribute('data-p')); return render(); }
          held = false;
          dropOn(f);
        });
      });
      [].forEach.call(host.querySelectorAll('[data-run]'), function (b) {
        b.addEventListener('click', function () { run(b.getAttribute('data-run')); });
      });
      var nx = host.querySelector('#ed-next');
      if (nx) nx.addEventListener('click', function () {
        if (passed) return;
        passed = true;
        if (opts.onPass) opts.onPass(badgeOf(wrong.L + wrong.R, missed));
      });
    }

    return {
      destroy: function () { if (timer) clearTimeout(timer); host.innerHTML = ''; },
      _state: function () {
        return { vals: { L: vals.L.slice(), R: vals.R.slice() }, ok: { L: ok.L, R: ok.R },
                 wrong: { L: wrong.L, R: wrong.R }, missed: missed, held: held, passed: passed,
                 msg: msg && msg.t };
      }
    };
  }

  /** 這一步的目標與過關標準（說明見 searchlab.js 的同名函式）。 */
  function goal(lab) {
    var to = (lab && lab.to) || 40, n = (lab && lab.copies) || 6;
    return {
      why: '等一下要把「畫正方形」包成副程式。先體驗一次<b>需求改了</b>的時候，' +
           '沒有副程式（複製 ' + n + ' 份）和有副程式，要改的地方差多少 —— 這就是副程式存在的理由。',
      pass: '把 <b>' + to + '</b> 貼紙<b>親手拖到</b>要改的地方：左邊找到全部 <b>' + n + ' 處</b>、右邊 <b>1 處</b>，' +
            '兩邊按「▶ 執行」<b>' + n + ' 個正方形都變大</b>。'
    };
  }

  function vary() { var a = 20 + 5 * Math.floor(Math.random() * 3); return { from: a, to: a + 10 + 5 * Math.floor(Math.random() * 3), copies: 4 + Math.floor(Math.random() * 3) }; }
  global.EDITLAB = {
    vary: vary, STAY: true,
    goal: goal,
    VERSION: VERSION,
    KIND: KIND,
    mount: mount,
    _leftProgram: leftProgram,
    _rightProgram: rightProgram,
    _sizesOf: sizesOf,
    _missOf: missOf,
    _badgeOf: badgeOf,
    _wrongMsg: wrongMsg
  };
})(typeof window !== 'undefined' ? window : this);
