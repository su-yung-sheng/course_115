/* =====================================================================
   上學期（11501）概念互動：四個「一定要親手拖」的體驗（2026-12-21）
   ---------------------------------------------------------------------
   老師：「6-8 改動，10-12 也一起調整」→ 第 12 項挑了四個：
     locker  第 1 關 班級置物櫃   清單的第幾項：添加、插入、取代、刪除 —— 後面的項目怎麼移
     sum     第 4 關 計算成績     迴圈走訪清單：總分先歸零、一項一項加、除以長度、判斷及格
     scope   第 7 關 動物點點名   全域變數 vs 角色變數：大家共用一個、每隻各有一個
     clone   第 9 關 分身小貓     分身在「建立的那一刻」複製編號，之後各自獨立

   ★ 和下學期的實驗室同一套原則（見〈下學期程式設計互動體驗紀錄〉）：
     ① 親手拖才過　② 看得到過程　③ 答案不能從畫面直接讀出來　④ 拖不順有退路（點一下、再點目標）
   ★ 上學期正在上課 ⇒ 預設關著：11501/config.js 的 CONCEPT_LABS 改成 true 才會出現
     （flowchart.html：讀完資料 → 動手試一次 → 挑元件排流程圖）。
   ⚠️ 拖曳的放置目標一律用幾何量（getBoundingClientRect），不用 elementFromPoint —— blocks.js 的教訓。
   ⚠️ 拖的途中不整段重畫（換掉元素會讓拖曳中斷）；放開之後才重畫。
   ===================================================================== */
(function (global) {
  'use strict';

  var CSS = [
    '.cl{font-family:"Noto Sans TC",system-ui,sans-serif;color:#1e293b}',
    '.cl-tip{background:#fff7ed;border:2px solid #fdba74;border-radius:12px;padding:11px 14px;margin-bottom:11px}',
    '.cl-tip .ph{font-size:15px;font-weight:900;color:#9a3412}',
    '.cl-tip .sub{font-size:13px;color:#7c2d12;line-height:1.8;margin-top:3px}',
    '.cl-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
    '.cl-tok{display:inline-flex;align-items:center;gap:4px;background:#fff;border:2px solid #fb923c;color:#9a3412;',
    '  border-radius:10px;padding:6px 11px;font-weight:800;font-size:14px;cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none}',
    '.cl-tok.held{box-shadow:0 0 0 3px #f97316;background:#ffedd5}',
    '.cl-tok.off{opacity:.35;cursor:default}',
    '.cl-ghost{position:fixed;z-index:9999;pointer-events:none;transform:translate(-50%,-50%) rotate(-3deg);',
    '  box-shadow:0 8px 18px rgba(0,0,0,.25)}',
    '.cl-tgt.over{outline:3px dashed #f97316;outline-offset:2px}',
    '.cl-msg{font-size:13.5px;line-height:1.85;padding:9px 12px;border-radius:9px;margin-top:10px;min-height:20px}',
    '.cl-msg.good{background:#dcfce7;color:#166534}.cl-msg.bad{background:#fee2e2;color:#991b1b}.cl-msg.info{background:#eff6ff;color:#1e3a8a}',
    '.cl-sum{margin-top:12px;background:#eef2ff;border:1px solid #c7d2fe;border-radius:12px;padding:11px 14px;font-size:14px;line-height:1.9}',
    '.cl-next{background:#7c3aed;color:#fff;border:0;border-radius:10px;padding:9px 18px;font-size:14.5px;font-weight:800;cursor:pointer;font-family:inherit;margin-top:8px}',
    '.cl-btn{background:#16a34a;color:#fff;border:0;border-radius:9px;padding:7px 15px;font-size:13.5px;font-weight:800;cursor:pointer;font-family:inherit}',
    '.cl-btn.ghost{background:#fff;color:#334155;border:2px solid #cbd5e1}',
    '.cl-steps{font-size:12.5px;color:#64748b;margin:0 0 8px}',
    '.cl-steps b{color:#c2410c}',
    /* 置物櫃 */
    '.cl-lockers{display:flex;align-items:stretch;flex-wrap:wrap;gap:0;margin:8px 0}',
    '.cl-gap{width:14px;min-height:74px;border-radius:6px}',
    '.cl-gap.cl-tgt{background:repeating-linear-gradient(180deg,#fed7aa 0 6px,transparent 6px 12px)}',
    '.cl-box{width:78px;min-height:74px;border:2px solid #94a3b8;border-radius:10px;background:#f8fafc;display:flex;flex-direction:column;',
    '  align-items:center;justify-content:center;gap:2px;text-align:center}',
    '.cl-box .n{font-size:11.5px;font-weight:800;color:#64748b}',
    '.cl-box .v{font-size:15px;font-weight:900}',
    '.cl-box.empty{border-style:dashed;background:#fff}',
    '.cl-box.moved{background:#fef9c3;border-color:#eab308}',
    '.cl-box.new{background:#dcfce7;border-color:#16a34a}',
    '.cl-trash{width:86px;min-height:74px;border:2px dashed #ef4444;border-radius:10px;color:#b91c1c;font-weight:900;',
    '  display:flex;align-items:center;justify-content:center;margin-left:12px}',
    /* 計算成績 */
    '.cl-list{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}',
    '.cl-cell{position:relative;width:66px;text-align:center}',
    '.cl-cell .c{border:2px solid #cbd5e1;border-radius:10px;padding:10px 0;font-size:19px;font-weight:900;background:#fff}',
    '.cl-cell .c.done{background:#f1f5f9;color:#94a3b8}',
    '.cl-cell .c.now{border-color:#2563eb;box-shadow:0 0 0 3px #bfdbfe}',
    '.cl-cell .i{font-size:11.5px;color:#64748b}',
    '.cl-ptr{position:absolute;top:-22px;left:50%;transform:translateX(-50%);font-size:18px}',
    '.cl-vars{display:flex;gap:10px;flex-wrap:wrap;margin:8px 0}',
    '.cl-var{border:2px solid #f59e0b;background:#fffbeb;border-radius:12px;padding:8px 14px;min-width:120px;text-align:center}',
    '.cl-var .k{font-size:12px;font-weight:800;color:#92400e}',
    '.cl-var .x{font-size:22px;font-weight:900;color:#b45309}',
    /* 點點名 */
    '.cl-zones{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}',
    '@media (max-width:620px){.cl-zones{grid-template-columns:1fr}}',
    '.cl-zone{border:2px dashed #94a3b8;border-radius:12px;padding:10px;min-height:78px}',
    '.cl-zone .h{font-size:13px;font-weight:900;color:#334155;margin-bottom:6px}',
    '.cl-pets{display:flex;gap:12px;flex-wrap:wrap;margin:10px 0}',
    '.cl-pet{border:2px solid #cbd5e1;border-radius:14px;background:#fff;padding:8px 12px;text-align:center;cursor:pointer;min-width:92px;font-family:inherit}',
    '.cl-pet .e{font-size:34px;line-height:1.1}',
    '.cl-pet .b{font-size:12.5px;font-weight:800;color:#475569;margin-top:4px}',
    '.cl-pet:disabled{cursor:default;opacity:.6}',
    /* 分身 */
    '.cl-code{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;font-size:13.5px;font-weight:700;line-height:2}',
    '.cl-code .ln{display:block}',
    '.cl-code .in{margin-left:22px}',
    '.cl-slot{display:inline-block;min-width:150px;border:2px dashed #fb923c;border-radius:8px;padding:1px 8px;color:#9a3412;background:#fff7ed}',
    '.cl-slot.full{border-style:solid;background:#ffedd5}',
    '.cl-stage{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;min-height:96px;background:#f8fafc;border:2px solid #cbd5e1;',
    '  border-radius:12px;padding:10px;margin-top:10px}',
    '.cl-cat{text-align:center;min-width:70px;border-radius:12px;padding:4px}',
    '.cl-cat .e{font-size:34px}',
    '.cl-cat .t{display:inline-block;background:#fef3c7;border:2px solid #f59e0b;border-radius:8px;padding:0 8px;font-weight:900;color:#92400e}',
    '.cl-cat.me{opacity:.55}',
    '.cl-big .cl-tip{font-size:14.5px;padding:14px 17px}',
    '.cl-big .cl-tip .ph{font-size:16.5px}',
    '.cl-big .cl-msg{font-size:15px;padding:12px 15px}'
  ].join('');

  function ensureStyle() {
    if (typeof document === 'undefined' || document.getElementById('cl-style')) return;
    var s = document.createElement('style');
    s.id = 'cl-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

  /* ── 共用的拖曳：按住 [data-tok] 拖到 [data-tgt] 放開；或點一下、再點目標 ──
     事件掛在 host 上（委派），畫面重畫之後照樣有效。 */
  function dragify(host, api) {
    var held = null, drag = null, pend = null;
    function tgtAt(x, y) {
      var list = host.querySelectorAll('[data-tgt]');
      for (var i = 0; i < list.length; i++) {
        var r = list[i].getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return list[i];
      }
      return null;
    }
    function clearOver() { [].forEach.call(host.querySelectorAll('.cl-tgt.over'), function (e) { e.classList.remove('over'); }); }
    host.addEventListener('pointerdown', function (e) {
      var t = e.target.closest('[data-tok]');
      if (t && !t.classList.contains('off')) {
        drag = { tok: t.dataset.tok, x: e.clientX, y: e.clientY, el: t, ghost: null };
        try { host.setPointerCapture(e.pointerId); } catch (er) {}
        e.preventDefault();
        return;
      }
      /* 手上拿著一張（點一下拿起來的），這一下點在目標上 ⇒ 放開時放下去 */
      var g = held && e.target.closest('[data-tgt]');
      pend = g ? g.dataset.tgt : null;
    });
    host.addEventListener('pointermove', function (e) {
      if (!drag) return;
      if (!drag.ghost && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 5) {
        drag.ghost = drag.el.cloneNode(true);
        drag.ghost.classList.add('cl-ghost');
        document.body.appendChild(drag.ghost);
      }
      if (drag.ghost) {
        drag.ghost.style.left = e.clientX + 'px';
        drag.ghost.style.top = e.clientY + 'px';
        clearOver();
        var g = tgtAt(e.clientX, e.clientY);
        if (g) g.classList.add('over');
      }
    });
    /* ⚠️ 點一下的退路不用 click 事件：拿起來的那一下會重畫畫面（卡片換成「拿著」的樣子），
          被換掉的元素不一定還收得到 click —— 放下也就跟著失靈。全部在 pointerup 判。 */
    host.addEventListener('pointerup', function (e) {
      if (drag) {
        var d = drag; drag = null;
        clearOver();
        if (d.ghost) {
          d.ghost.remove();
          var g = tgtAt(e.clientX, e.clientY);
          if (g) { held = null; api.drop(d.tok, g.dataset.tgt); }
          return;
        }
        held = (held === d.tok) ? null : d.tok;     // 沒移動＝點一下：拿起來／再點一次放回
        api.hold(held);
        return;
      }
      if (pend && held) { var h = held, t = pend; held = null; pend = null; api.drop(h, t); }
      pend = null;
    });
    host.addEventListener('pointercancel', function () { if (drag && drag.ghost) drag.ghost.remove(); drag = null; pend = null; clearOver(); });
    return { held: function () { return held; }, clear: function () { held = null; } };
  }

  /* ═════════════ ① 班級置物櫃：清單的第幾項 ═════════════ */
  var LOCKER_START = ['書包', '水壺', '外套'];
  var LOCKER_TASKS = [
    { op: 'add', item: '球拍', say: '用「<b>添加</b>」把 <b>球拍</b> 放進清單。' },
    { op: 'insert', item: '便當', at: 2, say: '用「<b>插入</b>」把 <b>便當</b> 放到<b>第 2 項</b>。' },
    { op: 'replace', item: '雨傘', at: 4, say: '用「<b>取代</b>」把<b>第 4 項</b>換成 <b>雨傘</b>。' },
    { op: 'delete', at: 1, say: '用「<b>刪除</b>」把<b>第 1 項</b>清掉（拖進 🗑）。' }
  ];
  function lockerLab(host, opts, ui) {
    var list = LOCKER_START.slice(), step = 0, wrong = 0, passed = false, msg = null, marks = {};
    function render() {
      var T = LOCKER_TASKS[step];
      var html = '<div class="cl-tip"><div class="ph">🗄️ 班級置物櫃：清單的「第幾項」</div>' +
        '<div class="sub">清單是一整排置物櫃，<b>第幾項</b>是格子編號。把物品卡<b>拖</b>到格子、格子中間的縫、或 🗑（拖不順：先點卡片、再點位置）。</div></div>';
      if (step < LOCKER_TASKS.length) {
        html += '<div class="cl-steps">任務 <b>' + (step + 1) + '／' + LOCKER_TASKS.length + '</b>：' + T.say + '</div>';
        html += '<div class="cl-row">' + (T.item
          ? '<span class="cl-tok' + (ui.held() === 'item' ? ' held' : '') + '" data-tok="item">📦 ' + esc(T.item) + '</span>'
          : '<span style="font-size:13px;color:#64748b">（把要刪的那一格裡的物品拖到 🗑）</span>') + '</div>';
      }
      html += '<div class="cl-lockers">';
      for (var i = 0; i <= list.length; i++) {
        html += '<div class="cl-gap' + (step < LOCKER_TASKS.length && LOCKER_TASKS[step].op === 'insert' ? ' cl-tgt' : '') +
                '" data-tgt="gap' + (i + 1) + '" title="插在這裡"></div>';
        if (i < list.length) {
          var del = step < LOCKER_TASKS.length && LOCKER_TASKS[step].op === 'delete';
          html += '<div class="cl-box cl-tgt' + (marks[i] ? ' ' + marks[i] : '') + '" data-tgt="box' + (i + 1) + '">' +
                  '<span class="n">第 ' + (i + 1) + ' 項</span>' +
                  (del ? '<span class="cl-tok v" data-tok="box' + (i + 1) + '">' + esc(list[i]) + '</span>'
                       : '<span class="v">' + esc(list[i]) + '</span>') + '</div>';
        }
      }
      html += '<div class="cl-box empty cl-tgt" data-tgt="end"><span class="n">（空的）</span><span class="v">＋</span></div>' +
              '<div class="cl-trash cl-tgt" data-tgt="trash">🗑 刪除</div></div>' +
              '<div class="cl-steps">清單長度：<b>' + list.length + '</b></div>';
      if (msg) html += '<div class="cl-msg ' + msg.k + '">' + msg.t + '</div>';
      if (step >= LOCKER_TASKS.length) {
        html += '<div class="cl-sum">📋 四個積木，四種「後面的人怎麼動」：<br>' +
          '・<b>添加</b>：放到最後面，前面的都不動。<br>' +
          '・<b>插入</b>到第 k 項：原本第 k 項以後的<b>全部往後一格</b>（編號都加 1），長度多 1。<br>' +
          '・<b>取代</b>第 k 項：只換那一格的東西，其他不動，長度不變。<br>' +
          '・<b>刪除</b>第 k 項：後面的<b>全部往前一格</b>（編號都減 1），長度少 1。' +
          '<br><button class="cl-next" data-next="1">看懂了，下一步 →</button></div>';
      }
      host.querySelector('.cl-body').innerHTML = html;
      var nb = host.querySelector('[data-next]');
      if (nb) nb.onclick = function () { if (!passed) { passed = true; if (opts.onPass) opts.onPass(badge()); } };
    }
    function badge() { return wrong === 0 ? 3 : wrong <= 2 ? 2 : 1; }
    function say(k, t) { msg = { k: k, t: t }; }
    function drop(tok, tgt) {
      var T = LOCKER_TASKS[step];
      if (!T) return;
      marks = {};
      if (T.op === 'delete') {
        var k = Number(String(tok).replace('box', ''));
        if (tgt !== 'trash') { say('info', '要刪除的話，把那一格的物品拖進 🗑。'); render(); return; }
        if (k !== T.at) {
          wrong++;
          say('bad', '這是<b>第 ' + k + ' 項</b>（' + esc(list[k - 1]) + '）。任務要刪的是<b>第 ' + T.at + ' 項</b> —— 看格子上面的編號，不是看東西。');
          render(); return;
        }
        var gone = list.splice(k - 1, 1)[0];
        for (var j = k - 1; j < list.length; j++) marks[j] = 'moved';
        say('good', '刪掉了 ' + esc(gone) + '。黃色的格子<b>全部往前一格</b>：原本第 2 項的 ' + esc(list[0]) + ' 變成第 1 項，長度變成 ' + list.length + '。');
        step++; render(); return;
      }
      if (tok !== 'item') return;
      if (T.op === 'add') {
        if (tgt === 'end') {
          list.push(T.item); marks[list.length - 1] = 'new';
          say('good', '添加＝放到<b>最後面</b>（第 ' + list.length + ' 項）。前面的都不動。');
          step++;
        } else if (/^gap/.test(tgt)) { wrong++; say('bad', '縫是給「插入」用的 —— 插進中間，後面的會被推開。「添加」只會放在最後面那個空格。'); }
        else if (/^box/.test(tgt)) { wrong++; say('bad', '那一格已經有東西了，放上去就變成「取代」。「添加」是放在<b>最後面</b>的空格。'); }
        render(); return;
      }
      if (T.op === 'insert') {
        if (tgt === 'gap' + T.at) {
          list.splice(T.at - 1, 0, T.item);
          marks[T.at - 1] = 'new';
          for (var m = T.at; m < list.length; m++) marks[m] = 'moved';
          say('good', '插入第 ' + T.at + ' 項：' + esc(T.item) + ' 站進第 ' + T.at + ' 格，黃色的格子<b>全部往後一格</b>（編號都加 1），長度變成 ' + list.length + '。');
          step++;
        } else if (/^gap/.test(tgt)) {
          wrong++;
          var g = Number(tgt.replace('gap', ''));
          say('bad', '插在這個縫，' + esc(T.item) + ' 會變成<b>第 ' + g + ' 項</b>。任務要它變成第 ' + T.at + ' 項 —— 插在原本第 ' + T.at + ' 項的<b>前面</b>。');
        } else if (/^box/.test(tgt)) { wrong++; say('bad', '放在格子上就是「取代」（把裡面的換掉）。插入要放在兩格中間的<b>縫</b>，後面的人才會被推開。'); }
        else if (tgt === 'end') { wrong++; say('bad', '最後面那格是「添加」。插入要指定第幾項。'); }
        render(); return;
      }
      if (T.op === 'replace') {
        if (tgt === 'box' + T.at) {
          var old = list[T.at - 1];
          list[T.at - 1] = T.item; marks[T.at - 1] = 'new';
          say('good', '取代：第 ' + T.at + ' 格的 ' + esc(old) + ' 換成 ' + esc(T.item) + '。其他格子都沒動，長度還是 ' + list.length + '。');
          step++;
        } else if (/^box/.test(tgt)) { wrong++; say('bad', '這是<b>第 ' + tgt.replace('box', '') + ' 項</b>。要換的是第 ' + T.at + ' 項 —— 數格子上的編號。'); }
        else if (/^gap/.test(tgt)) { wrong++; say('bad', '放在縫裡是「插入」，長度會多 1。取代是直接放在<b>那一格上面</b>。'); }
        else { wrong++; say('bad', '取代要指定第幾項的格子，不是放到最後面。'); }
        render(); return;
      }
    }
    host.querySelector('.cl-body') || (host.innerHTML = '<div class="cl-body"></div>');
    render();
    return {
      render: render, drop: drop,
      _state: function () { return { list: list.slice(), step: step, wrong: wrong, passed: passed, msg: msg && msg.t }; }
    };
  }

  /* ═════════════ ② 計算成績：迴圈走訪清單 ═════════════ */
  function makeScores() {
    var a = [];
    for (var i = 0; i < 5; i++) a.push(rnd(42, 98));
    return a;
  }
  function sumLab(host, opts, ui) {
    var scores = (opts.scores || makeScores()).slice();
    var total = opts.leftover == null ? 245 : opts.leftover;   // 上一次留下來的總分 —— 要先歸零
    var reset = false, i = 1, added = {}, avg = null, judged = null, wrong = 0, passed = false, msg = null;
    var sum = scores.reduce(function (a, b) { return a + b; }, 0);
    function phase() {
      if (!reset) return 'reset';
      if (Object.keys(added).length < scores.length) return 'loop';
      if (avg == null) return 'avg';
      if (judged == null) return 'judge';
      return 'done';
    }
    function render() {
      var ph = phase();
      var html = '<div class="cl-tip"><div class="ph">🧮 計算成績：一項一項加起來</div>' +
        '<div class="sub">照程式跑一次：<b>總分 設為 0</b> → 重複（清單長度）次：<b>總分 ＝ 總分 ＋ 第 i 項</b>、i 往下一格 → <b>平均 ＝ 總分 ÷ 長度</b> → 判斷及格。' +
        '每一步都要<b>拖</b>（拖不順：先點、再點目標）。</div></div>';
      html += '<div class="cl-steps">現在要做：<b>' + ({ reset: '先把「0」拖進總分（歸零）', loop: '把第 ' + i + ' 項的成績拖進總分，再把 🔵 拖到下一項',
                                                        avg: '把總分拖進「÷ 長度」', judge: '把及格／不及格印章拖到平均上', done: '完成' })[ph] + '</b></div>';
      html += '<div class="cl-list">' + scores.map(function (v, k) {
        var n = k + 1, now = (ph === 'loop' && n === i);
        return '<div class="cl-cell cl-tgt" data-tgt="cell' + n + '">' + (n === i && ph === 'loop' ? '<span class="cl-ptr">🔵</span>' : '') +
          '<div class="c' + (added[n] ? ' done' : '') + (now ? ' now' : '') + '">' +
          (ph === 'loop' && !added[n] ? '<span class="cl-tok" style="padding:0 6px;border:0" data-tok="score' + n + '">' + v + '</span>' : v) +
          '</div><div class="i">第 ' + n + ' 項</div></div>';
      }).join('') + '</div>';
      html += '<div class="cl-row">' +
        (ph === 'reset' ? '<span class="cl-tok" data-tok="zero">0</span>' : '') +
        (ph === 'loop' ? '<span class="cl-tok" data-tok="ptr">🔵 i</span><span style="font-size:12.5px;color:#64748b">← 加完這一項再拖到下一項</span>' : '') +
        (ph === 'avg' ? '<span class="cl-tok" data-tok="total">總分 ' + total + '</span>' : '') +
        (ph === 'judge' ? '<span class="cl-tok" data-tok="pass">✅ 及格</span><span class="cl-tok" data-tok="fail">❌ 不及格</span>' : '') +
        '</div>';
      html += '<div class="cl-vars">' +
        '<div class="cl-var cl-tgt" data-tgt="total"><div class="k">總分</div><div class="x">' + total + '</div></div>' +
        '<div class="cl-var"><div class="k">i（第幾項）</div><div class="x">' + Math.min(i, scores.length) + '</div></div>' +
        '<div class="cl-var cl-tgt" data-tgt="div"><div class="k">÷ 清單長度（' + scores.length + '）</div><div class="x">' + (avg == null ? '？' : fmt(avg)) + '</div></div>' +
        (avg != null ? '<div class="cl-var cl-tgt" data-tgt="avg"><div class="k">平均</div><div class="x">' + fmt(avg) + (judged ? '　' + (judged === 'pass' ? '✅' : '❌') : '') + '</div></div>' : '') +
        '</div>';
      if (msg) html += '<div class="cl-msg ' + msg.k + '">' + msg.t + '</div>';
      if (ph === 'done') {
        html += '<div class="cl-sum">📋 你剛剛就是電腦：<br>・總分要<b>先歸零</b>，不然會加到上一次留下來的數字。<br>' +
          '・i 從 1 開始，每加完一項<b>往下一格</b> —— 重複的次數就是清單長度。<br>' +
          '・全部加完才除以長度（' + sum + ' ÷ ' + scores.length + '），平均 ' + fmt(avg) + (avg >= 60 ? ' ≥ 60 ⇒ 及格。' : ' ＜ 60 ⇒ 不及格。') +
          '<br><button class="cl-next" data-next="1">看懂了，下一步 →</button></div>';
      }
      host.querySelector('.cl-body').innerHTML = html;
      var nb = host.querySelector('[data-next]');
      if (nb) nb.onclick = function () { if (!passed) { passed = true; if (opts.onPass) opts.onPass(wrong === 0 ? 3 : wrong <= 2 ? 2 : 1); } };
    }
    function fmt(x) { return Math.round(x * 10) / 10; }
    function say(k, t) { msg = { k: k, t: t }; }
    function drop(tok, tgt) {
      var ph = phase();
      if (ph === 'reset') {
        if (tok === 'zero' && tgt === 'total') { total = 0; reset = true; say('good', '總分歸零了。<b>不歸零的話</b>，第一個成績會加到上一次留下來的 ' + (opts.leftover == null ? 245 : opts.leftover) + ' 上面。'); }
        else if (/^score/.test(tok) || tok === 'ptr') { wrong++; say('bad', '先別急著加 —— 總分裡還留著上一次的 <b>' + total + '</b>，要先<b>設為 0</b>。'); }
        render(); return;
      }
      if (ph === 'loop') {
        if (/^score/.test(tok)) {
          var n = Number(tok.replace('score', ''));
          if (tgt !== 'total') { say('info', '成績要拖進「總分」。'); render(); return; }
          if (n !== i) { wrong++; say('bad', '現在 i 是 <b>' + i + '</b>，要加的是<b>第 ' + i + ' 項</b>。電腦一次只看 i 指著的那一項，不能跳著加。'); render(); return; }
          if (added[n]) { wrong++; say('bad', '第 ' + n + ' 項已經加過了 —— 加兩次總分就錯了。先把 🔵 拖到下一項。'); render(); return; }
          added[n] = true; total += scores[n - 1];
          say('good', '總分 ＝ ' + (total - scores[n - 1]) + ' ＋ ' + scores[n - 1] + ' ＝ <b>' + total + '</b>。' + (n < scores.length ? '把 🔵 拖到第 ' + (n + 1) + ' 項。' : '五項都加完了。'));
          if (n === scores.length) i = n + 1;
          render(); return;
        }
        if (tok === 'ptr') {
          var to = Number(String(tgt).replace('cell', ''));
          if (!/^cell/.test(tgt)) return;
          if (!added[i]) { wrong++; say('bad', '第 ' + i + ' 項還沒加進總分就往下走，這一項就漏掉了。'); render(); return; }
          if (to !== i + 1) { wrong++; say('bad', to > i + 1 ? 'i 一次只能<b>改變 1</b> —— 跳過的那幾項沒加到。' : 'i 只會往下走，不會往回。'); render(); return; }
          i = to; say('good', 'i 改變 1 ⇒ 現在看第 ' + i + ' 項。'); render(); return;
        }
        render(); return;
      }
      if (ph === 'avg') {
        if (tok === 'total' && tgt === 'div') { avg = total / scores.length; say('good', '平均 ＝ ' + total + ' ÷ ' + scores.length + ' ＝ <b>' + fmt(avg) + '</b>。現在判斷及格了沒（60 分）。'); }
        else { say('info', '把總分拖進「÷ 清單長度」。'); }
        render(); return;
      }
      if (ph === 'judge') {
        if (tgt !== 'avg') { say('info', '把印章拖到「平均」上。'); render(); return; }
        var ok = (tok === 'pass') === (avg >= 60);
        if (!ok) { wrong++; say('bad', '平均是 ' + fmt(avg) + '，' + (avg >= 60 ? '≥ 60' : '＜ 60') + ' —— 再看一次判斷的條件。'); render(); return; }
        judged = tok; say('good', '判斷：平均 ' + fmt(avg) + (avg >= 60 ? ' ≥ 60 ⇒ 及格。' : ' ＜ 60 ⇒ 不及格。')); render(); return;
      }
    }
    host.querySelector('.cl-body') || (host.innerHTML = '<div class="cl-body"></div>');
    render();
    return {
      render: render, drop: drop,
      _state: function () { return { scores: scores.slice(), total: total, i: i, avg: avg, judged: judged, phase: phase(), wrong: wrong, passed: passed, msg: msg && msg.t }; }
    };
  }

  /* ═════════════ ③ 動物點點名：全域變數 vs 角色變數 ═════════════ */
  var PETS = [{ k: 'dog', e: '🐶', n: '小狗' }, { k: 'cat', e: '🐱', n: '小貓' }, { k: 'rab', e: '🐰', n: '小兔' }];
  var PLAN = { dog: 2, cat: 1, rab: 0 };
  function scopeLab(host, opts, ui) {
    var where = { total: null, mine: null };     // 'all' 全域 ／ 'one' 角色
    var g = { total: 0, mine: 0 }, own = { dog: { total: 0, mine: 0 }, cat: { total: 0, mine: 0 }, rab: { total: 0, mine: 0 } };
    var clicks = { dog: 0, cat: 0, rab: 0 }, runs = 0, wrong = 0, passed = false, msg = null, good = false;
    var NAME = { total: '總數（全班一共被點幾次）', mine: '我的次數（這一隻被點幾次）' };
    function val(v, pet) { return where[v] === 'all' ? g[v] : own[pet][v]; }
    function render() {
      var html = '<div class="cl-tip"><div class="ph">🐾 動物點點名：變數要「大家共用」還是「每隻各一個」？</div>' +
        '<div class="sub">① 把兩張變數卡<b>拖</b>到下面兩個框裡（Scratch 建立變數時要選的那一格）。② 照任務點動物，看數字怎麼變。放錯了可以拖回去重放。</div></div>';
      var card = function (v) {
        return where[v] ? '' : '<span class="cl-tok" data-tok="' + v + '">🏷️ ' + NAME[v] + '</span>';
      };
      html += '<div class="cl-row">' + card('total') + card('mine') + '</div>';
      html += '<div class="cl-zones">' +
        zone('all', '🌐 適用於所有角色（大家共用一個）') + zone('one', '🐾 僅適用當前角色（每隻各有一個）') + '</div>';
      var ready = where.total && where.mine;
      html += '<div class="cl-steps">任務：' + (ready ? '點 <b>🐶 兩下、🐱 一下、🐰 不點</b>，看總數和每隻的「我的次數」。' : '先把兩張卡都放好。') + '</div>';
      html += '<div class="cl-pets">' + PETS.map(function (p) {
        return '<button class="cl-pet" data-pet="' + p.k + '"' + (ready ? '' : ' disabled') + '><div class="e">' + p.e + '</div>' +
          '<div class="b">被點 ' + clicks[p.k] + ' 下</div>' +
          (ready ? '<div class="b">我的次數：' + val('mine', p.k) + '</div>' + (where.total === 'one' ? '<div class="b">總數：' + val('total', p.k) + '</div>' : '') : '') + '</button>';
      }).join('') + '</div>';
      if (ready) html += '<div class="cl-vars">' + (where.total === 'all' ? '<div class="cl-var"><div class="k">🌐 總數</div><div class="x">' + g.total + '</div></div>' : '') +
        (where.mine === 'all' ? '<div class="cl-var"><div class="k">🌐 我的次數</div><div class="x">' + g.mine + '</div></div>' : '') +
        '<button class="cl-btn ghost" data-reset="1">↺ 全部歸零重點</button></div>';
      if (msg) html += '<div class="cl-msg ' + msg.k + '">' + msg.t + '</div>';
      if (good) html += '<div class="cl-sum">📋 <b>全域變數</b>（適用於所有角色）只有一個，誰點都加在同一個上 —— 適合「總分」「總數」。<br>' +
        '<b>角色變數</b>（僅適用當前角色）每隻各有一個，互不干擾 —— 適合「我的血量」「我被點幾次」。' +
        '<br><button class="cl-next" data-next="1">看懂了，下一步 →</button></div>';
      host.querySelector('.cl-body').innerHTML = html;
      [].forEach.call(host.querySelectorAll('[data-pet]'), function (b) { b.onclick = function () { tap(b.dataset.pet); }; });
      var rb = host.querySelector('[data-reset]'); if (rb) rb.onclick = resetCounts;
      var nb = host.querySelector('[data-next]');
      if (nb) nb.onclick = function () { if (!passed) { passed = true; if (opts.onPass) opts.onPass(wrong === 0 ? 3 : wrong <= 1 ? 2 : 1); } };
    }
    function zone(z, label) {
      return '<div class="cl-zone cl-tgt" data-tgt="' + z + '"><div class="h">' + label + '</div><div class="cl-row">' +
        ['total', 'mine'].filter(function (v) { return where[v] === z; }).map(function (v) {
          return '<span class="cl-tok" data-tok="' + v + '">🏷️ ' + NAME[v] + '</span>';
        }).join('') + '</div></div>';
    }
    function resetCounts() {
      g = { total: 0, mine: 0 };
      PETS.forEach(function (p) { own[p.k] = { total: 0, mine: 0 }; clicks[p.k] = 0; });
      msg = null; render();
    }
    function say(k, t) { msg = { k: k, t: t }; }
    function drop(tok, tgt) {
      if ((tok !== 'total' && tok !== 'mine') || (tgt !== 'all' && tgt !== 'one')) return;
      where[tok] = tgt; resetCounts();
      say('info', '「' + NAME[tok].replace(/（.*/, '') + '」放在' + (tgt === 'all' ? '🌐 大家共用' : '🐾 每隻各一個') + '。' +
          (where.total && where.mine ? '現在照任務點點看。' : ''));
      render();
    }
    function tap(pet) {
      if (!(where.total && where.mine)) return;
      clicks[pet]++;
      ['total', 'mine'].forEach(function (v) { if (where[v] === 'all') g[v]++; else own[pet][v]++; });
      var plan = PETS.every(function (p) { return clicks[p.k] === PLAN[p.k]; });
      var over = PETS.some(function (p) { return clicks[p.k] > PLAN[p.k]; });
      if (over) { say('info', '點超過任務了 —— 按「↺ 全部歸零重點」再來一次。'); render(); return; }
      if (!plan) { msg = null; render(); return; }
      runs++;
      var mineOk = where.mine === 'one', totalOk = where.total === 'all';
      if (mineOk && totalOk) {
        good = true;
        say('good', '總數 <b>3</b>（誰點都算進同一個）；我的次數 🐶 <b>2</b>、🐱 <b>1</b>、🐰 <b>0</b>（各記各的）。兩個變數各放對地方了。');
      } else {
        wrong++;
        var t = [];
        if (!mineOk) t.push('三隻的「我的次數」都顯示 <b>3</b> —— 因為它是<b>大家共用的一個</b>，誰點都加在同一個上，分不出是誰被點。');
        if (!totalOk) t.push('「總數」每隻各記各的（🐶 2、🐱 1、🐰 0）—— 沒有一個地方記得<b>全部加起來</b>是 3。');
        say('bad', t.join('<br>') + '<br>把卡片拖到另一個框，再點一次。');
      }
      render();
    }
    host.querySelector('.cl-body') || (host.innerHTML = '<div class="cl-body"></div>');
    render();
    return {
      render: render, drop: drop, tap: tap, reset: resetCounts,
      _state: function () { return { where: Object.assign({}, where), clicks: Object.assign({}, clicks), g: Object.assign({}, g), good: good, wrong: wrong, passed: passed, msg: msg && msg.t }; }
    };
  }

  /* ═════════════ ④ 分身小貓：分身複製的是「那一刻」的編號 ═════════════ */
  var CLONE_CARDS = { inc: '編號 改變 1', make: '建立 自己 的分身' };
  function cloneLab(host, opts, ui) {
    var slots = [null, null], clones = [], me = 0, ran = 0, okOrder = false, part2 = { me: false, one: false }, wrong = 0, passed = false, msg = null;
    function render() {
      var html = '<div class="cl-tip"><div class="ph">🐈 分身小貓：每一隻都有自己的編號</div>' +
        '<div class="sub">① 把兩塊積木<b>拖</b>進迴圈裡排好順序，按「▶ 執行」—— 要做出編號 <b>1、2、3</b> 的三隻分身。' +
        '② 再把「編號 設為 100」拖到本尊或某一隻分身身上，看誰的編號會變。</div></div>';
      html += '<div class="cl-row">' + ['inc', 'make'].filter(function (k) { return slots.indexOf(k) < 0; }).map(function (k) {
        return '<span class="cl-tok" data-tok="' + k + '">' + CLONE_CARDS[k] + '</span>';
      }).join('') + '</div>';
      html += '<div class="cl-code" style="margin-top:8px">' +
        '<span class="ln">當 🏴 被點擊</span><span class="ln">隱藏</span><span class="ln">編號 設為 0</span><span class="ln">重複 3 次</span>' +
        [0, 1].map(function (k) {
          return '<span class="ln in"><span class="cl-slot cl-tgt' + (slots[k] ? ' full' : '') + '" data-tgt="slot' + k + '">' +
                 (slots[k] ? '<span class="cl-tok" style="border:0;padding:0;background:none" data-tok="' + slots[k] + '">' + CLONE_CARDS[slots[k]] + '</span>' : '（拖到這裡）') + '</span></span>';
        }).join('') +
        '<span class="ln" style="margin-top:6px">當分身產生</span><span class="ln in">顯示</span><span class="ln in">說出（編號）</span></div>';
      html += '<div class="cl-row" style="margin-top:8px"><button class="cl-btn" data-run="1"' + (slots[0] && slots[1] ? '' : ' disabled') + '>▶ 執行</button>' +
        (okOrder ? '<span class="cl-tok" data-tok="set100">編號 設為 100</span><span style="font-size:12.5px;color:#64748b">← 拖到本尊或一隻分身身上</span>' : '') + '</div>';
      html += '<div class="cl-stage">' +
        '<div class="cl-cat me cl-tgt" data-tgt="me"><div class="e">🐱</div><div class="t">本尊 編號 ' + me + '</div><div style="font-size:11px;color:#64748b">（隱藏中）</div></div>' +
        clones.map(function (c, k) {
          return '<div class="cl-cat cl-tgt" data-tgt="c' + k + '"><div class="e">🐱</div><div class="t">' + c + '</div><div style="font-size:11px;color:#64748b">分身 ' + (k + 1) + '</div></div>';
        }).join('') + '</div>';
      if (msg) html += '<div class="cl-msg ' + msg.k + '">' + msg.t + '</div>';
      if (part2.me && part2.one) html += '<div class="cl-sum">📋 <b>建立分身的那一刻</b>，分身把本尊當時的變數<b>複製</b>一份帶走 —— 所以要「先加 1、再建立」，三隻才會是 1、2、3。<br>' +
        '之後每一隻各管各的：改本尊不會改到分身，改一隻分身也不會改到別隻（用「僅適用當前角色」的變數）。' +
        '<br><button class="cl-next" data-next="1">看懂了，下一步 →</button></div>';
      host.querySelector('.cl-body').innerHTML = html;
      var rb = host.querySelector('[data-run]'); if (rb) rb.onclick = run;
      var nb = host.querySelector('[data-next]');
      if (nb) nb.onclick = function () { if (!passed) { passed = true; if (opts.onPass) opts.onPass(wrong === 0 ? 3 : wrong <= 1 ? 2 : 1); } };
    }
    function say(k, t) { msg = { k: k, t: t }; }
    function drop(tok, tgt) {
      if ((tok === 'inc' || tok === 'make') && /^slot/.test(tgt)) {
        if (okOrder) return;
        var k = Number(tgt.replace('slot', ''));
        var was = slots.indexOf(tok); if (was >= 0) slots[was] = null;
        if (slots[k] && slots[k] !== tok && was >= 0) slots[was] = slots[k];   // 兩格互換
        slots[k] = tok; msg = null; render(); return;
      }
      if (tok === 'set100' && okOrder) {
        if (tgt === 'me') { me = 100; part2.me = true; say('good', '本尊的編號變成 100 —— 三隻分身還是 ' + clones.join('、') + '。分身拿的是<b>建立那一刻的複製品</b>，之後本尊怎麼改都跟它們無關。'); }
        else if (/^c\d/.test(tgt)) {
          var c = Number(tgt.slice(1)); clones[c] = 100; part2.one = true;
          say('good', '只有分身 ' + (c + 1) + ' 變成 100，其他分身、本尊都沒變 —— 每一隻有<b>自己的一份</b>編號。');
        }
        render(); return;
      }
    }
    function run() {
      if (!(slots[0] && slots[1]) || okOrder) return;
      ran++; me = 0; clones = [];
      for (var r = 0; r < 3; r++) {
        slots.forEach(function (s) { if (s === 'inc') me++; else clones.push(me); });
      }
      if (clones.join() === '1,2,3') {
        okOrder = true;
        say('good', '三隻分身說出 <b>1、2、3</b>。每建立一隻，它就把本尊<b>當下</b>的編號複製走。');
      } else {
        wrong++;
        say('bad', '三隻分身說出 <b>' + clones.join('、') + '</b>，第一隻拿到 0 —— 建立分身的時候編號還沒加。分身複製的是<b>那一刻</b>的編號，所以順序很重要。把兩塊積木對調，再執行一次。');
      }
      render();
    }
    host.querySelector('.cl-body') || (host.innerHTML = '<div class="cl-body"></div>');
    render();
    return {
      render: render, drop: drop, run: run,
      _state: function () { return { slots: slots.slice(), clones: clones.slice(), me: me, okOrder: okOrder, part2: Object.assign({}, part2), wrong: wrong, passed: passed, msg: msg && msg.t }; }
    };
  }

  var KINDS = { locker: lockerLab, sum: sumLab, scope: scopeLab, clone: cloneLab };
  var INFO = {
    locker: { icon: '🗄️', name: '班級置物櫃', rule: '清單的「第幾項」是格子編號：插入會讓後面的往後推、刪除會讓後面的往前補。' },
    sum: { icon: '🧮', name: '一項一項加起來', rule: '總分先歸零，i 從 1 開始一格一格往下，每一項加進總分，全部加完才除以長度。' },
    scope: { icon: '🐾', name: '大家共用還是各一個', rule: '全域變數大家共用一個；角色變數每個角色各有一個，互不干擾。' },
    clone: { icon: '🐈', name: '分身的編號', rule: '分身在建立的那一刻複製本尊的變數，之後各自獨立。' }
  };

  function mount(host, opts) {
    opts = opts || {};
    ensureStyle();
    var fn = KINDS[opts.kind];
    if (!host || !fn) return null;
    host.className = 'cl' + (opts.big ? ' cl-big' : '');
    host.innerHTML = '<div class="cl-body"></div>';
    var lab = null;
    var ui = dragify(host, {
      drop: function (tok, tgt) { if (lab) lab.drop(tok, tgt); },
      hold: function () { if (lab) lab.render(); }
    });
    lab = fn(host, opts, ui);
    lab._drop = lab.drop;
    return lab;
  }

  global.CONCEPTLAB = { mount: mount, KINDS: Object.keys(KINDS), INFO: INFO, _LOCKER_TASKS: LOCKER_TASKS };
})(typeof window !== 'undefined' ? window : this);
