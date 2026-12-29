/* =====================================================================
   下學期「動手試一次」的共用外框（2026-12-25）
   ---------------------------------------------------------------------
   老師：「要達到任選一課來測試,就能評斷整個系統都是相同標準的要求與設計」→ 選「保留內容,統一規則和外觀」
   ⇒ 十關的互動內容各自不同，規則和外觀只寫在這裡，和上學期（conceptlab2.js 的 game()）同一套：
     ① 一次一題，上面寫「第 k／n 題」，操作的地方有橘色粗框和「👇 在這裡操作」
     ② 愛心：做錯少一顆；用完先看說明，等 5／10／15 秒，再換一題新的
     ③ 每次打開題目都不一樣；離開畫面回來換一題，愛心不補滿
     ④ 玩的時候不講程式用語；全部玩完才把剛才做的事翻成積木（SUM）
   LABSHELL.mount(host, 題目清單, { from, fast, onPass(第幾題, 徽章, kind), onAll(), endText })
     題目清單：[{ mod, cfg, title }]　mod＝那個互動的模組
     模組的約定（opts）：
       onMiss()   做錯一次　　onStage()  這一題的下一小段（愛心補滿）　　onPass(徽章)
     模組可以有：
       mod.vary(cfg)  → 換一組數字的設定　　mod.LIVES  幾顆愛心（預設 3；二選一的 2）
       api.again()    → 只換這一小段的題目，前面做好的留著（沒有就整題重來）
       mod.STAY       → 自己有「看懂了，下一步」的按鈕，按了就換下一題
   ⚠️ 玩的時候的文字有沒有程式用語，standard.test.js 會逐關檢查（PLAIN 是那條規則）。
   ===================================================================== */
(function (global) {
  'use strict';
  /* 玩的時候不可以出現的字（和 conceptlab.test.js 的 JARGON 同一條，再加下學期才有的） */
  var PLAIN = /變數|清單|陣列|迴圈|積木|分身|設為|重複|索引|項目|副程式|參數|函式|條件/;
  var CAT = { my: '#ff6680', pen: '#0fbd8c', motion: '#4c97ff', control: '#ffab19', data: '#ff8c1a', list: '#ff661a', looks: '#9966ff', sense: '#5cb1d6', op: '#59c059' };
  /* 玩完才出現：剛才做的事 → 積木怎麼說 */
  var SUM = {
    '4-2-1': [['把做法寫成一張卡，叫它的名字就會照做', 'my', '定義 (畫正方形)'], ['照著卡片做一次', 'my', '畫正方形'], ['同一件事做好幾次', 'control', '重複 (6) 次'],
      '寫成<b>副程式</b>以後，要改的地方只有<b>一個</b>；抄很多份的話，每一份都要改，很容易漏掉。'],
    '4-2-2': [['卡片上空一格，用的時候才填數字', 'my', '定義 畫正方形 (邊長)'], ['填 120 進去', 'my', '畫正方形 (120)'], ['照填的數字走', 'motion', '移動 (邊長) 點'],
      '空的那一格叫<b>參數</b>：同一個副程式，填的數字不同，做出來的大小就不同。'],
    '4-2-3': [['走一條邊', 'motion', '移動 (70) 點'], ['轉旋鈕決定的角度', 'motion', '右轉 ↻ (360 / 邊數) 度'], ['有幾條邊就做幾次', 'control', '重複 (邊數) 次'],
      '繞一圈回到原來的方向，一共轉 <b>360 度</b>，所以每次轉 <b>360 ÷ 邊數</b>。'],
    '4-3-1': [['嘴巴有沒有碰到蟲', 'sense', '碰到顏色 (橘) ？'], ['滑鼠有沒有按著', 'sense', '滑鼠鍵被按下？'], ['兩件事都要做到', 'op', '( ) 且 ( )'], ['其中一件做到就可以', 'op', '( ) 或 ( )'],
      '「且」「或」「不成立」放在<b>如果</b>的格子裡，決定要不要做下面的事 —— 這就是<b>條件判斷</b>。'],
    '6-1-1': [['把目前最矮的放進 🧠', 'data', '變數 (最矮) 設為 (這一個)'], ['拿下一個人來比', 'op', '(這一個) < (最矮)'], ['比較矮才換', 'control', '如果 < > 那麼'],
      '比完就忘的東西，要放進<b>變數</b>才留得住。每個人都比過一次，留下來的就是最矮的。'],
    '6-2-1': [['🔵 往下一格', 'data', '變數 (資料位置) 改變 (1)'], ['比較小，就把 🟠 搬過來', 'data', '變數 (最小值位置) 設為 (資料位置)'], ['每一格都看過', 'control', '重複 (清單的長度) 次'],
      '記的是<b>第幾項</b>，不是那個數字 —— 等一下要把它搬走，得知道它在哪裡。'],
    '6-2-2': [['從左邊開始，一張一張往右看', 'data', '變數 (插入位置) 改變 (1)'], ['遇到比較大的，或看到底了，就停', 'control', '重複直到 < > 或 < >'], ['插進那個縫', 'list', '插入 (新牌) 到 (已排序資料) 的第 (插入位置) 項'],
      '停下來的原因有<b>兩種</b>，用「<b>或</b>」接起來，少一種就會插錯，或停不下來。'],
    '6-3-1': [['手指從第 1 項開始', 'data', '變數 (位置) 設為 (1)'], ['不是就往下一格', 'data', '變數 (位置) 改變 (1)'], ['找到了，或走出去了，就停', 'control', '重複直到 < > 或 < >'],
      '停下來的原因有<b>兩種</b>：找到了，或全部看完都沒有。'],
    '6-3-2': [['算出正中間', 'data', '變數 (位置) 設為 ((開始 + 結束) / 2)'], ['要找的比較大，左邊全部不要', 'data', '變數 (開始位置) 設為 (位置 + 1)'], ['要找的比較小，右邊全部不要', 'data', '變數 (結束位置) 設為 (位置 - 1)'],
      '資料要<b>先排好</b>才能這樣找。範圍空了，就代表沒有。'],
    '6-3-3': [['兩種排法各排一次', 'control', '選擇排序：不管資料長怎樣，次數都一樣'], ['已經差不多排好的資料', 'control', '插入排序（從最後一張往前比）：比的次數變得很少'], ['每比一次砍掉一半', 'control', '二元搜尋：資料多 1000 倍，只多比 10 次'],
      '方法沒有絕對的好壞：看<b>資料多不多</b>、<b>有沒有排好</b>、<b>要查幾次</b>。']
  };
  var CSS = '.ls{font-family:"Noto Sans TC",system-ui,sans-serif;color:#1e293b}.ls-ti{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:18px;font-weight:900;color:#9a3412;margin-bottom:8px}.ls-ti span{font-size:14px;color:#64748b}.ls-hp{font-style:normal;margin-right:12px;letter-spacing:1px}' +
    '.ls-m{margin:0 0 10px;border-radius:10px;padding:9px 13px;font-size:15px;font-weight:700;line-height:1.6;background:#eff6ff;color:#1e3a8a}.ls-m:empty{display:none}.ls-m.bad{background:#fee2e2;color:#991b1b}.ls-m.good{background:#dcfce7;color:#166534}' +
    '.ls-st{position:relative;border:3px solid #fb923c;border-radius:14px;background:#fff;padding:34px 14px 14px;box-shadow:0 4px 14px rgba(234,88,12,.14)}.ls-st::before{content:"👇 在這裡操作";position:absolute;left:0;top:0;background:#fb923c;color:#fff;font-size:12.5px;font-weight:900;padding:2px 13px 3px;border-radius:0 0 11px 0;z-index:1}.ls-st.off>div{pointer-events:none;opacity:.55}' +
    '.ls-b{margin-top:11px}.ls-b:empty{display:none}.ls-btn{border:0;border-radius:11px;background:#16a34a;color:#fff;font:inherit;font-size:16px;font-weight:900;padding:10px 19px;cursor:pointer}.ls-btn:disabled{background:#cbd5e1;cursor:not-allowed}' +
    '.ls-sum{background:#eef2ff;border:1px solid #c7d2fe;border-radius:14px;padding:13px 16px}.ls-sum h4{margin:0 0 8px;font-size:16px;font-weight:900;color:#3730a3}.ls-pair{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:7px;font-size:15px;font-weight:800;color:#334155}.ls-pair span{background:#fff;border:1.5px solid #c7d2fe;border-radius:9px;padding:6px 11px}.ls-pair em{font-style:normal;color:#fff;border-radius:7px;padding:7px 12px;box-shadow:inset 0 -2px 0 rgba(0,0,0,.14)}.ls-pair i{font-style:normal;background:#fff;color:#334155;border-radius:999px;padding:1px 9px;margin:0 2px}';
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function blk(t) { var s = esc(t), was; do { was = s; s = s.replace(/\(([^()]*)\)/g, '<i>$1</i>'); } while (s !== was); return s; }

  function mount(host, list, o) {
    o = o || {}; var d = global.document;
    if (!d.getElementById('ls-style')) { var s = d.createElement('style'); s.id = 'ls-style'; s.textContent = CSS; d.head.appendChild(s); }
    host.innerHTML = '<div class="ls"><div class="ls-ti"></div><div class="ls-m" aria-live="polite"></div><div class="ls-st"><div></div></div><div class="ls-b"></div></div>';
    var ti = host.querySelector('.ls-ti'), m = host.querySelector('.ls-m'), st = host.querySelector('.ls-st'), b = host.querySelector('.ls-b');
    var k = Math.max(0, Math.min(list.length, Number(o.from) || 0)), hp = 0, full = 3, api = null, over = false, fails = 0, tick = null, last = '', ended = false;
    function msg(c, t) { m.className = 'ls-m ' + c; m.innerHTML = t; }
    function head() { ti.innerHTML = esc(list[k].title) + '<span><i class="ls-hp">' + '❤️'.repeat(hp) + '🤍'.repeat(full - hp) + '</i>第 ' + (k + 1) + '／' + list.length + ' 題</span>'; }
    function btn(t, f, off) { b.innerHTML = '<button type="button" class="ls-btn"' + (off ? ' disabled' : '') + '>' + t + '</button>'; b.firstChild.onclick = f; }
    function open(keep) {
      var L = list[k], cfg = L.cfg, n = 0; over = false; clearInterval(tick); b.innerHTML = ''; st.className = 'ls-st'; full = L.mod.LIVES || 3; hp = keep ? Math.min(keep, full) : full;
      if (L.mod.vary) { do { cfg = Object.assign({}, L.cfg, L.mod.vary(L.cfg)); } while (JSON.stringify(cfg) === last && ++n < 20); last = JSON.stringify(cfg); }
      head(); var box = d.createElement('div'); st.replaceChild(box, st.firstChild);
      if (api && api.destroy) { try { api.destroy(); } catch (e) {} }
      api = L.mod.mount(box, Object.assign({}, cfg, { big: true, shell: true, onMiss: miss, onStage: function () { if (!over) { hp = full; head(); } }, onPass: function (badge) { pass(badge); } }));
    }
    function miss() {
      if (over) return; hp--; head(); if (hp > 0) return;
      over = true; fails++; st.className = 'ls-st off'; var n = Math.min(15, fails * 5);
      msg('bad', '❌ <b>愛心用完了</b>。先看下面的說明，想一想剛才錯在哪裡，等一下換一題新的。');
      function show() { btn(n > 0 ? '先看說明……' + n + ' 秒' : '換一題，再試一次 →', function () { m.innerHTML = ''; anew(); }, n > 0); }
      show(); tick = setInterval(function () { if (host.isConnected === false) { clearInterval(tick); return; } n--; show(); if (n <= 0) clearInterval(tick); }, o.fast ? 20 : 1000);
      if (m.scrollIntoView && m.getBoundingClientRect().top < 0) m.scrollIntoView({ block: 'center' });
    }
    /** 換一題：模組有 again() 就只換這一小段，前面做好的留著 */
    function anew(keep) {
      if (api && api.again) { over = false; clearInterval(tick); b.innerHTML = ''; st.className = 'ls-st'; if (api.again()) { hp = keep ? Math.min(keep, full) : full; head(); return; } }
      open(keep);
    }
    function pass(badge) {
      if (over) return; over = true; clearInterval(tick); if (o.onPass) o.onPass(k, badge, list[k].cfg.kind);
      if (list[k].mod.STAY) { next(); return; }
      msg('good', '✅ 這一題完成了。看完下面的說明，再往下。'); btn(k + 1 < list.length ? '下一題 →' : '看看程式怎麼說 →', next);
      var r = b.getBoundingClientRect(); if ((r.bottom > global.innerHeight || r.top < 0) && b.scrollIntoView) b.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
    function next() { k++; m.innerHTML = ''; if (k < list.length) { open(); if (host.scrollIntoView) host.scrollIntoView({ block: 'start' }); } else finish(); }
    function finish() {
      ended = true; if (api && api.destroy) { try { api.destroy(); } catch (e) {} } api = null;
      var S = SUM[o.unit] || [], rule = S[S.length - 1];
      host.innerHTML = '<div class="ls"><div class="ls-ti">🕹️ 動手試一次</div><div class="ls-sum"><h4>你剛才做的事，程式這樣說</h4>' +
        S.slice(0, -1).map(function (x) { return '<div class="ls-pair"><span>' + x[0] + '</span>→<em style="background:' + CAT[x[1]] + '">' + blk(x[2]) + '</em></div>'; }).join('') +
        '<div style="font-size:15px;line-height:1.85;margin-top:9px">📋 ' + (rule || '') + '</div></div><div class="ls-b"><button type="button" class="ls-btn" data-next="1">' + (o.endText || '下一步 →') + '</button></div></div>';
      var go = host.querySelector('[data-next]'); go.onclick = function () { go.disabled = true; if (o.onAll) o.onAll(); };
      if (host.scrollIntoView) host.scrollIntoView({ block: 'start' });
    }
    if (k < list.length) open(); else finish();
    return { away: function () { if (ended || over) return; anew(Math.max(1, hp)); msg('', '你剛剛離開了這個畫面，換一題新的。'); },
      stop: function () { clearInterval(tick); }, _state: function () { return { k: k, hp: hp, full: full, over: over, fails: fails, ended: ended, api: api }; } };
  }
  global.LABSHELL = { mount: mount, SUM: SUM, PLAIN: PLAIN };
})(typeof window !== 'undefined' ? window : this);
