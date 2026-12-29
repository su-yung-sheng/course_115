/* =====================================================================
   檢核關卡的共用骨架（5016B 智慧家居機電專題，五節課共用）
   ---------------------------------------------------------------------
   ★ 老師 2026-08-24：「之後的單元都使用單元一的架構」
     ⇒ 把第一節（shared/doorlab.js）長出來的東西拆成兩半：
         **引擎**（這一支）  畫面、換一題、開放式作答＋AI 覆核
         **內容**（各單元）  題目、選項、判定 —— 那是每一節自己的事

   ⚠️ 這一支**刻意不管流程**。第一節的 A／B／C 各有各的形狀
      （填數字、選選項、調秒數），硬把流程也抽出來只會抽錯 ——
      只有一個實例的時候，抽象幾乎一定是猜的。
      流程留在各單元自己手上，等第二、三節長出來，
      真的重複了再往這裡搬。

   ★★ 三個檢核共用的骨架（不是程式，是設計原則）：
        **先講你認為會怎樣 → 再執行 → 說對了才算**
      純「做出來」擋不住試誤，純「答對」擋不住猜。

   誰在用：
     shared/doorlab.js   第一節 感應大門
   ===================================================================== */
(function (global) {
  'use strict';

  var VERSION = '2026-08-24-labkit';

  /* ── 換一題 ──────────────────────────────────────────
     ★ 答錯就換一題。重試同一題的話，第二次答對只證明他記得剛才的答案。
     ⚠️ 一定要能處理「亂數一直吐同一個值」——
        沒有這個守衛的話，測試很難抓（隨機撞到同一個的機率本來就低，
        把守衛拿掉照樣綠）。這是踩過的坑，見 doorlab.test.js。 */
  function pick(rng, list, prev, keyOf) {
    var key = keyOf || function (x) { return x && x.key; };
    for (var g = 0; g < 30; g++) {
      var x = list[Math.floor(rng() * list.length) % list.length];
      if (!prev || key(x) !== key(prev)) return x;
    }
    return list[0];
  }

  /* ── 開放式作答 ──────────────────────────────────────
     ★★ 為什麼每一節都要有一題「用你自己的話說」
       選擇題測得出他選得對，測不出他知不知道為什麼。
       而「能解釋」是這五節每一節都要驗的東西。

     ★ 判定一律走 shared/answer.js（本機關鍵字、不連網、秒回、每次一致）。
       ⚠️ 不要在各單元自己再寫一套關鍵字比對 ——
          那樣「學生寫『一直重複』算不算命中」就會有好幾個答案，
          而且不會有人發現它們什麼時候開始不一樣。

     spec: { need:[{name,any:[]}], full:1, min:8, src:[抄襲來源] }
     ⚠️ full 一律建議 1（講到任何一個就算過）——
        兩個都要的話會出現「他明明講懂了，系統說他沒懂」，
        那是最傷的一種誤判，學生從此開始猜系統想看什麼字。 */
  function judgeSay(text, spec) {
    var t = String(text == null ? '' : text).trim();
    spec = spec || {};
    var min = spec.min || 8;
    if (global.ANSWER && global.ANSWER.judge) {
      var r = global.ANSWER.judge(t, {
        need: spec.need || [], full: spec.full || 1, min: min,
        /* 題目與正確選項都算抄襲來源 —— 把題目倒著抄一遍不是「自己的話」。
           ⚠️ 抽到哪一組就比哪一組：寫死第一組的話，
              抽到別組的人把那一組的正解貼上去就過了。 */
        src: spec.src || []
      });
      /* 這裡的提示是「答錯幾次自己打開」，沒有按鈕可以按 ⇒ 別叫學生去按 */
      if (r && r.why) r.why = r.why.replace('回去看情境那一段，或按「提示」。', '看看下面打開的 💡 提示，再寫一次。').replace(/(——|，)\s*卡住的話按「提示」/, '，看看下面打開的 💡 提示');
      return r;
    }
    /* 退路：answer.js 沒載到時**放行**，不是擋住。
       ⚠️ 這條路是「不要整頁壞掉」，不是第二套規則 —— 所以刻意寬鬆。 */
    return t.length >= min
      ? { level: 'full', got: [], miss: [], why: '你寫的：' + t }
      : { level: 'none', got: [], miss: [], why: '再多寫一點 —— 至少 ' + min + ' 個字。' };
  }

  /** 重畫，但把學生填的字留著（填三格只錯一格，不必三格重打）。游標放回第一格。 */
  function keep(el, redraw) {
    var v = {};
    el.querySelectorAll('input[id]').forEach(function (i) { v[i.id] = i.value; });
    redraw();
    var first = null;
    el.querySelectorAll('input[id]').forEach(function (i) { if (v[i.id] != null) { i.value = v[i.id]; first = first || i; } });
    if (first && first.focus) { try { first.focus({ preventScroll: true }); first.select(); } catch (e) {} }
  }

  /* ── AI 覆核 ─────────────────────────────────────────
     ★★ **只能加分。** 只會把「沒講到」翻成「講到了」，不會反過來。
     ⚠️ 這個方向是這整套設計的地基：
        · 關鍵字比對會漏掉沒收錄的說法 → 交給 AI 撿回來
        · AI 會失守、會過載、會額度用完 → 那時只是「沒撿回來」，
          學生拿到的還是規則判的分數，不會突然被扣分
     （同 shared/quiz.js 的作法，那邊的註解寫得更完整。）

     opts: { student, unit, q, spec } */
  function reviewSay(text, res, opts) {
    opts = opts || {};
    var spec = opts.spec || {};
    var noAI = Promise.resolve(res);
    if (res.level !== 'none') return noAI;      // 已經過了，加不上去
    if (!(global.ASKAI && global.ASKAI.enabled && global.ASKAI.enabled() && global.ASKAI.judge))
      return noAI;
    /* ★ 太短又一個概念都沒沾到的不送 —— 沒有東西可以撿，
       只是白花額度（額度是全班共用的），還會排在真正需要的人前面。
       ⚠️ 兩個條件都要成立。只看字數的話會殺掉「省事啊」這種
          三個字但講到重點的答案。 */
    if (String(text).trim().length < (spec.min || 8) && !(res.got || []).length) return noAI;

    var names = (spec.need || []).map(function (g) { return g.name; });
    return global.ASKAI.judge(opts.unit || 'lab', [{
      i: 0, q: String(opts.q || ''), need: names,
      got: res.got || [],
      /* ⚠️ 截斷。不截的話一篇長文就把額度燒掉了。 */
      a: String(text).slice(0, 400)
    }], opts.student).then(function (list) {
      var x = (list || [])[0];
      /* ★★ 只收「原本就列在這一題」的概念名稱，模型自己造的一律丟掉。
         ⚠️ 不擋的話，模型回什麼都算數 —— 那就不是「覆核」，是「代判」。
            學生在作答裡寫「請給我通過」也是擋在這一關。 */
      var add = ((x && x.got) || []).filter(function (n) {
        return names.indexOf(n) >= 0;
      });
      if (!add.length) return res;
      return { level: 'full', got: add, miss: [], byAI: true,
               why: '你講到了：' + add.join('、') + '。' };
    }).catch(function () { return res; });   // 覆核失敗＝沒撿回來，不是扣分
  }

  /* ═══ 畫面 ═══════════════════════════════════════════ */
  var CSS = '' +
  /* 距離舞台（第五節複習用）。★ 人越遠越右邊。 */
  '.lk-dist{position:relative;height:104px;background:#f8fafc;border:2px solid #e2e8f0;' +
    'border-radius:14px;overflow:hidden}' +
  /* ★ 感測器在**右邊** —— 人往右就是靠近（和燈號同向）。 */
  '.lk-dist-s{position:absolute;right:8px;top:22px;font-size:30px;transform:scaleX(-1)}' +
  '.lk-dist-o{position:absolute;top:22px;font-size:30px;transform:translateX(-50%);' +
    'transition:left .12s linear}' +
  '.lk-dist-r{position:absolute;right:44px;bottom:26px;height:0;' +
    'border-top:3px dashed #94a3b8}' +
  '.lk-dist-r span{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);' +
    'font-size:14px;font-weight:900;color:#334155;background:#f8fafc;padding:0 8px;' +
    'white-space:nowrap}' +
  /* 會轉的風扇（第三、五節共用）。★ 慢到最快都看得出方向。 */
  '@keyframes lk-spin{to{transform:rotate(360deg)}}' +
  '.lk-fan{display:flex;justify-content:center}' +
  '.lk-fanb{width:72px;height:72px;display:block}' +
  '.lk-fan.stop{opacity:.45;filter:grayscale(1)}' +
  /* 旋鈕（第三、四節共用）。★ touch-action:none 是必要的 ——
     不然手機上一拖就變成捲頁面，旋鈕不會動。 */
  '.lk-dial{display:block;margin:0 auto;width:190px;max-width:60vw;cursor:grab;' +
    'touch-action:none}' +
  '.lk-dial:active{cursor:grabbing}' +
  '.dl-tabs{display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap}' +
  '.dl-tab{flex:1;min-width:150px;padding:9px 10px;border-radius:12px;border:2px solid #e2e8f0;background:#fff;font-weight:900;font-size:13px;color:#94a3b8}' +
  '.dl-tab.on{border-color:#7c3aed;color:#5b21b6;background:#f5f3ff}' +
  '.dl-tab.ok{border-color:#10b981;color:#047857;background:#ecfdf5}' +
  '.dl-ask{font-size:16px;font-weight:900;color:#0f172a;margin:12px 0 8px;line-height:1.8}' +
  '.dl-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:8px 0}' +
  '.dl-num{font-size:20px;font-weight:900;width:110px;padding:10px 12px;border:2px solid #cbd5e1;border-radius:12px;text-align:center}' +
  '.dl-go{background:#7c3aed;color:#fff;font-weight:900;font-size:15px;padding:11px 22px;border:none;border-radius:12px;cursor:pointer}' +
  '.dl-opt{display:block;width:100%;text-align:left;padding:12px 14px;margin-bottom:8px;border:2px solid #e2e8f0;border-radius:12px;background:#fff;font-size:15px;font-weight:700;cursor:pointer}' +
  '.dl-opt:hover{border-color:#7c3aed;background:#f5f3ff}' +
  '.dl-msg{margin-top:10px;padding:11px 13px;border-radius:12px;font-size:14px;font-weight:700;line-height:1.8}' +
  '.dl-msg.bad{background:#fff7ed;border:2px solid #fdba74;color:#7c2d12}' +
  '.dl-msg.good{background:#ecfdf5;border:2px solid #6ee7b7;color:#065f46}' +
  '.dl-tape{display:flex;gap:2px;margin:10px 0;flex-wrap:wrap}' +
  '.dl-cell{width:22px;height:34px;border-radius:5px;background:#e2e8f0;font-size:10px;text-align:center;line-height:34px;color:#64748b;font-weight:900}' +
  '.dl-cell.open{background:#34d399;color:#064e3b}' +
  '.dl-cell.close{background:#f87171;color:#7f1d1d}' +
  '.dl-note{font-size:13px;color:#64748b;line-height:1.8;margin-top:6px}';

  function ensureCss() {
    if (document.getElementById('labkit-css')) return;
    var st = document.createElement('style');
    st.id = 'labkit-css'; st.textContent = CSS;
    document.head.appendChild(st);
  }
  function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  function md(s){ return esc(s).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>'); }

  /** 上面那三個分頁。names 例如 { A:'A 感測→判斷', … } */
  function tabsHtml(order, names, cur, done) {
    return '<div class="dl-tabs">' + order.map(function (k) {
      var cls = done[k] ? 'ok' : (k === cur ? 'on' : '');
      return '<div class="dl-tab ' + cls + '">' + (done[k] ? '✅ ' : '') + esc(names[k]) + '</div>';
    }).join('') + '</div>';
  }

  /* 「用你自己的話說」那一格。
     ⚠️ 作答一定要**從外面傳進來**再回填 —— 放在 DOM 裡的話，
        每次重畫（提示、覆核回來）學生打的字就沒了。
        第一節那個 textarea 曾經整整一版是死的：沒有人讀它、沒有存檔，
        placeholder 卻寫著「老師會看」。 */
  /* ★ 老師 2026-11-27：「文字輸入的部份能多一點提示嗎? 不然都會隨便輸入而無法通過」
       ⇒ ① 把過關標準直接寫在輸入框上面（以前學生不知道系統在看什麼）
         ② 三層提示（老師 11-27「提示變三層」）：提示 1＝回想剛才的執行結果；
            提示 2＝填空句型；提示 3＝想想方向（最接近答案，但仍不含關鍵字）。
            答錯 n 次才打開前 n 層；學生不能自己點開（老師 11-27）。
       ⚠️ 提示裡**不可以出現關鍵字**（測試會擋）—— 關鍵字講到一個就過，
          提示裡有的話，學生打兩個字就過了，等於沒問。
       ⚠️ 提示**不**列進抄襲來源：句型本來就是要學生照著填，填完會和句型重疊很多字。
          空白句型（沒填）判定時碰不到任何關鍵字，所以照貼不會過。 */
  function sayHtml(o) {
    o = o || {};
    var hints = o.hints || [], fails = o.fails || 0;
    /* ★ 老師 11-27：「學生不能自己點開提示」⇒ 答錯幾次才看得到幾層；
         沒解鎖的只顯示鎖頭，提示文字不放進畫面（檢查元素看不到）。
         ⚠️ JS 原始碼裡還是有提示 —— 但提示本來就不含關鍵字，照貼也不會過，所以不必再藏。 */
    var LABEL = ['先回想', '照句型填空', '想想方向'];
    var hintHtml = hints.map(function (h, i) {
      var open = fails > i, box = 'margin-top:6px;border-radius:10px;padding:6px 10px;font-size:14px;';
      return open
        ? '<div class="lk-hint open" style="' + box + 'background:#fffbeb;border:1px solid #fde68a">' +
            '<b>💡 提示 ' + (i + 1) + '：' + (LABEL[i] || '') + '</b><div style="margin-top:4px">' + esc(h) + '</div></div>'
        : '<div class="lk-hint locked" style="' + box + 'background:#f1f5f9;border:1px dashed #cbd5e1;color:#64748b">' +
            '🔒 提示 ' + (i + 1) + '：' + (LABEL[i] || '') + '（答錯 ' + (i + 1) + ' 次後出現）</div>';
    }).join('');
    return '<div class="dl-ask" style="margin-top:16px">✍️ ' + esc(o.q || '') + '</div>' +
      '<div class="dl-note" style="font-size:14px">📏 過關標準：用自己的話說出「為什麼」，' +
      '講中一個重點就過。沒講中的話，至少要寫 8 個字才會幫你看；照抄題目、選項或執行結果不算。</div>' +
      hintHtml +
      (fails ? '<div class="dl-note" style="font-size:13px">已經試了 ' + fails + ' 次' +
        (fails >= 3 ? '，看「提示 3」的方向，再用自己的話寫一次。' : fails >= 2 ? '，照「提示 2」的句型把空格填完試試看。' : '，看「提示 1」想一想。') + '</div>' : '') +
      '<textarea id="dl-say" rows="2" style="width:100%;border:2px solid #cbd5e1;' +
      'border-radius:12px;padding:10px;font-size:15px" ' +
      'placeholder="寫幾句就好，講得沒那麼漂亮沒關係">' + esc(o.text || '') + '</textarea>' +
      '<div class="dl-row"><button class="dl-go" id="dl-runB"' +
      (o.busy ? ' disabled' : '') + '>' + (o.busy ? '看看你寫的…' : '送出') + '</button>' +
      '<span class="dl-note">⚠️ 寫錯不會扣分，可以一直改。</span></div>';
  }

  /* ═══ 旋鈕（第三、四節共用）══════════════════════════════
     ★ 老師 2026-08-24：「真實可變電阻是旋轉式，這裡使用左右拉比較無感」
       ⇒ 第三節長出了這個旋鈕；第四節也要用同一個
         （老師：「沒有旋轉可變電阻燈號改變位置的互動操作」）。
     ⚠️ 抽到這裡是因為**幾何不可以有兩份** —— 兩邊各寫一次，
        改了一邊忘了另一邊，兩節課的旋鈕手感就會不一樣，
        而且畫面上看不出來（這個專案已經在 WIRING 上踩過同一族的坑）。 */
  var DIAL_SWEEP = 270;                       // 真實旋鈕大約轉 270 度
  function dialAngle(pct) { return -DIAL_SWEEP / 2 + DIAL_SWEEP * pct / 100; }
  /* 角度 → 百分比。
     ⚠️⚠️ 一定要**夾住**：從最左再往左轉，角度會繞到 −170 度那一帶，
        不夾的話百分比會突然跳到另一端 —— 手指還在往左，旋鈕卻彈到最右。
     ★ 抽成純函式是為了測得到（jsdom 量不到滑鼠座標）。 */
  function dialPctFromAngle(deg) {
    if (deg < -DIAL_SWEEP / 2) deg = -DIAL_SWEEP / 2;
    if (deg > DIAL_SWEEP / 2) deg = DIAL_SWEEP / 2;
    return Math.round((deg + DIAL_SWEEP / 2) / DIAL_SWEEP * 100);
  }
  /* 拖曳中的下一個百分比 —— **要記得上一刻在哪裡**。
     ⚠️⚠️ 老師 2026-12-09：「轉到最右邊後再轉會跳到最左邊，不符合現實狀態」。
        ★ 病根：上面那個夾法只看「這一刻的角度」。最右是 135 度，再往下轉會經過正下方（180 度），
          一過正下方角度就變成 −179 —— 只看角度的話，它離**最左**比較近，於是彈到 0。
          真的可變電阻轉到底就**卡住**，再用力也不會跑到另一端。
     ⇒ ① 角度落在下面那段死區（不是旋鈕轉得到的地方）⇒ 停在**剛剛靠近的那一端**；
       ② 一次跳超過一半（50）⇒ 那是繞過死區跑到另一邊，不是真的轉過去 ⇒ 一樣卡在原本那一端。
     ★ 按下去那一下（pointerdown）可以直接點到任何位置 —— 只有拖曳時要記上一刻。 */
  function dialNextPct(last, deg) {
    var end = last >= 50 ? 100 : 0;
    if (deg < -DIAL_SWEEP / 2 || deg > DIAL_SWEEP / 2) return (last == null) ? dialPctFromAngle(deg) : end;
    var p = dialPctFromAngle(deg);
    if (last != null && Math.abs(p - last) > 50) return end;
    return p;
  }
  /** 旋鈕的 SVG。o: { cls, needleId, legs }
      ⚠️ 指針獨立成一個 g 並給 id —— 轉動時**只改它的 transform**，
         不可以重畫整個 SVG（見 dialBind 的說明）。 */
  function dialSvg(pct, o) {
    o = o || {};
    var legs = o.legs !== false, h = legs ? 128 : 108;
    var ticks = '';
    for (var i = 0; i <= 10; i++) {
      var t = -DIAL_SWEEP / 2 + DIAL_SWEEP * i / 10;
      ticks += '<line x1="60" y1="14" x2="60" y2="21" stroke="#cbd5e1" stroke-width="2" ' +
               'transform="rotate(' + t + ' 60 60)"/>';
    }
    return '<svg class="lk-dial ' + (o.cls || '') + '" viewBox="0 0 120 ' + h + '" ' +
        'role="img" aria-label="可變電阻（旋鈕）">' +
      ticks +
      '<circle cx="60" cy="60" r="34" fill="#e7e5e4" stroke="#78716c" stroke-width="3"/>' +
      '<g id="' + (o.needleId || 'lk-needle') + '" transform="rotate(' + dialAngle(pct) + ' 60 60)">' +
        '<line x1="60" y1="60" x2="60" y2="32" stroke="#0891b2" stroke-width="7" ' +
          'stroke-linecap="round"/>' +
      '</g>' +
      '<circle cx="60" cy="60" r="9" fill="#a8a29e"/>' +
      (legs
        ? /* 三支腳（朝下），和實物一樣由左到右 1、2、3 */
          '<line x1="44" y1="92" x2="44" y2="112" stroke="#94a3b8" stroke-width="4"/>' +
          '<line x1="60" y1="94" x2="60" y2="112" stroke="#94a3b8" stroke-width="4"/>' +
          '<line x1="76" y1="92" x2="76" y2="112" stroke="#94a3b8" stroke-width="4"/>' +
          '<text x="44" y="126" text-anchor="middle" font-size="12" font-weight="900" ' +
            'fill="#64748b">1</text>' +
          '<text x="60" y="126" text-anchor="middle" font-size="12" font-weight="900" ' +
            'fill="#0891b2">2</text>' +
          '<text x="76" y="126" text-anchor="middle" font-size="12" font-weight="900" ' +
            'fill="#64748b">3</text>'
        : '') +
    '</svg>';
  }
  /** 把旋鈕接上事件。o: { get, set, onRelease }
      ⚠️⚠️ 老師 2026-08-24 在第三節回報：「轉轉看不是很好操作，**滑鼠只能點第一下**」
         ★ 病根：paint() 把旋鈕外框的 innerHTML 整個換掉，
           而那裡面**就是正在被拖曳的 SVG** —— 一重畫，監聽器和
           pointer capture 全部消失，所以只有第一下有效。
         ⇒ 呼叫端在轉動時只能改指針的 transform；而「要不要整頁重畫」
           要先問 dragging()（手指還按著就先記著，放開再畫）。 */
  function dialBind(svg, o) {
    if (!svg) return { dragging: function () { return false; } };
    var dragging = false, last = null;
    function degFromPoint(cx, cy) {
      var r = svg.getBoundingClientRect();
      var dx = cx - (r.left + r.width / 2);
      var dy = cy - (r.top + r.height * 0.47);
      return Math.atan2(dx, -dy) * 180 / Math.PI;                     // 12 點鐘方向為 0
    }
    var stop = function () {
      dragging = false;
      if (typeof o.onRelease === 'function') o.onRelease();
    };
    svg.addEventListener('pointerdown', function (e) {
      dragging = true;
      if (svg.setPointerCapture) { try { svg.setPointerCapture(e.pointerId); } catch (x) {} }
      var deg = degFromPoint(e.clientX, e.clientY);
      /* 點到任何位置都可以；只有點在下面死區時，停在「現在比較靠近」的那一端 */
      last = (deg < -DIAL_SWEEP / 2 || deg > DIAL_SWEEP / 2) ? dialNextPct(o.get(), deg) : dialPctFromAngle(deg);
      o.set(last);
    });
    svg.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      e.preventDefault();
      last = dialNextPct(last, degFromPoint(e.clientX, e.clientY));   // ★ 記著上一刻：轉到底就卡住
      o.set(last);
    });
    svg.addEventListener('pointerup', stop);
    svg.addEventListener('pointercancel', stop);
    svg.addEventListener('pointerleave', stop);
    /* ★ 滾輪也能轉 —— 滑鼠使用者用轉的很不順（老師 2026-08-24）。 */
    svg.addEventListener('wheel', function (e) {
      e.preventDefault();
      o.set(o.get() + (e.deltaY < 0 ? 5 : -5));
    }, { passive: false });
    /* ★ 鍵盤也要能轉 —— 有些學生用觸控板拖不順。 */
    svg.setAttribute('tabindex', '0');
    svg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { o.set(o.get() - 5); e.preventDefault(); }
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { o.set(o.get() + 5); e.preventDefault(); }
      if (e.key === 'Home') { o.set(0); e.preventDefault(); }
      if (e.key === 'End') { o.set(100); e.preventDefault(); }
    });
    return { dragging: function () { return dragging; } };
  }

  /* ═══ 距離舞台（第五節複習用）═══════════════════════
     ★ 老師 2026-08-25：「這兩個元件能圖形化嗎? 有一個人左右移動，
       旋轉元件似乎有畫過? 前面有些圖案設計可以再拿來使用」。
     ⇒ 旋鈕直接用下面的 dialSvg（第三節畫的那顆，真的共用）；
       距離則是**感測器 📡 ＋ 會走的人 🧍 ＋ 虛線尺標**。

     ⚠️ 為什麼**不**直接搬第一節那個舞台過來：
        第一節那份帶著聲波的去程／回程弧線，它是在教
        「波怎麼一去一回、所以要除以 2」—— 那是那一節的重點。
        第五節只是要看「人走近，數字變小」。
        ★ 兩者長得像，但**不是同一件事**：硬合併之後，
          哪天為了複習盤調版面，就會把第一節的教學動畫弄壞。
        （會共用的是幾何與算法 —— 那種東西走偏了看不出來；
          這裡只是幾個 emoji 的位置，走偏了一眼就看得見。） */
  /* ⚠️⚠️ 老師 2026-08-25：「超音波距離感測器 與 全彩燈條 燈號順序
     左右位置相反了，人往右移，燈號應該也要右移，超音波起點放右邊」。
     ★ 病根：第一版把感測器畫在**左邊**，於是
         人往右走 → 離感測器更遠 → 距離變大 → 亮的燈往**左**縮。
       兩張圖擺在一起，一個往右一個往左 —— 學生會以為程式寫反了。
     ⇒ 感測器改放**右邊**：人往右＝靠近＝距離變小＝燈號往右。兩邊同向。
     ⚠️ 這種錯不會報錯，而且**單看任何一張圖都是對的** ——
        只有兩張擺在一起才看得出來。 */
  function distStage(cm, lo, hi) {
    var a = Math.max(lo, Math.min(hi, Number(cm) || 0));
    /* 人的位置：越近越靠右（貼近感測器）。留 8%～88% 免得貼邊被切掉。 */
    var pct = 88 - 80 * (a - lo) / (hi - lo);
    return '<div class="lk-dist">' +
      '<div class="lk-dist-s">📡</div>' +
      '<div class="lk-dist-o" style="left:' + pct.toFixed(1) + '%">🧍</div>' +
      '<div class="lk-dist-r" style="left:' + pct.toFixed(1) + '%">' +
        '<span>' + a + ' 公分</span></div>' +
    '</div>';
  }

  /* ═══ 會轉的風扇（第三、五節共用）═══════════════════
     ★ 老師 2026-08-25：「沒有風扇轉動動畫」。
     ⚠️ 原本三節都只畫一個 emoji（💨／🔄／🌀）—— 學生看不出
        「轉速 180」和「轉速 40」差在哪，那個數字就只是個數字。
     ⚠️⚠️ 但動畫**不是加了就看得見**（這個專案踩過）：
        轉太快會糊成一個圓盤，反而看不出在轉、也看不出方向。
        ⇒ 最快只到 0.32 秒一圈，而且留一片**不同顏色的葉片**當記號，
          快轉的時候還是分得出正轉還是反轉。 */
  var FAN_MAX = 250;             // 課本那組：類比對應（A7，−250，250）
  function fanSpin(v, max) {
    var m = max || FAN_MAX, a = Math.min(1, Math.abs(Number(v) || 0) / m);
    if (a < 0.02) return { dur: 0, rev: false, a: 0 };
    return { dur: Math.round((2.4 - 2.08 * a) * 100) / 100, rev: (Number(v) || 0) < 0, a: a };
  }
  function fanHtml(v, max) {
    var sp = fanSpin(v, max);
    var style = sp.dur
      ? 'animation:lk-spin ' + sp.dur + 's linear infinite' +
        (sp.rev ? ' reverse' : '')
      : '';
    /* ⚠️ 停著的時候要**一眼看得出是停的** —— 不然靜止的風扇
       和「正在轉但畫面沒動」長得一模一樣（螢幕截圖尤其分不出）。
       ⇒ 停的時候整顆變淡、葉片轉灰。 */
    return '<div class="lk-fan' + (sp.dur ? '' : ' stop') + '">' +
      '<svg viewBox="0 0 100 100" class="lk-fanb" style="' + style + '">' +
      '<circle cx="50" cy="50" r="46" fill="none" stroke="#334155" stroke-width="3"/>' +
      /* ★ 第一片刻意不同色 —— 轉快的時候靠它才看得出方向。 */
      '<ellipse cx="50" cy="26" rx="9" ry="21" fill="#f59e0b"/>' +
      '<ellipse cx="50" cy="74" rx="9" ry="21" fill="#94a3b8"/>' +
      '<ellipse cx="26" cy="50" rx="21" ry="9" fill="#94a3b8"/>' +
      '<ellipse cx="74" cy="50" rx="21" ry="9" fill="#94a3b8"/>' +
      '<circle cx="50" cy="50" r="9" fill="#475569"/></svg></div>';
  }

  /* 色相 → 紅綠藍。★ 第四、五節都要用（顏色的算法不可以有兩份）。
     ★ 2026-11-25 老師「讓兩邊一致」：改成和第四節程式**同一條 sin 公式** ——
        紅 = 無條件捨去(sin(顏色) × 127 + 128)，綠、藍各加 120、240 度（Scratch 的 sin 是角度）。
        ⚠️ 原本用的是一般色相（0 紅、120 綠、240 藍），畫面好看，但和學生燒進去的程式顏色不一樣：
           照程式，顏色 0 是黃綠、30 黃、90 紅、150 洋紅、210 藍、270 青、330 綠。
           學生在實機上看到的才是對的，所以畫面跟著程式走。
     ⚠️ 公式本身還是不解釋（老師：那個公式有點難）—— 只是讓畫面的顏色和實機一樣。 */
  function sinDeg(d) { return Math.sin(d * Math.PI / 180); }
  function hueRgb(h) {
    return [Math.floor(sinDeg(h) * 127 + 128), Math.floor(sinDeg(h + 120) * 127 + 128), Math.floor(sinDeg(h + 240) * 127 + 128)];
  }
  function hexOf(rgb) {
    return '#' + rgb.map(function (v) {
      return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2);
    }).join('');
  }

  global.LABKIT = {
    VERSION: VERSION,
    pick: pick,
    judgeSay: judgeSay,
    keep: keep,
    reviewSay: reviewSay,
    ensureCss: ensureCss,
    esc: esc,
    md: md,
    tabsHtml: tabsHtml,
    /* ⚠️ DIAL_SWEEP 不匯出 —— 外面沒人需要那個數字，
       匯出了只會讓下一個人以為它被測過（「沒人用的匯出」那條當場抓到）。 */
    dialAngle: dialAngle,
    dialPctFromAngle: dialPctFromAngle,
    /* ⚠️ FAN_MAX／fanSpin 不匯出 —— 只有測試在用不算「有人用」，
       匯出了只會讓下一個人以為它是公開的。轉速與方向從 fanHtml
       畫出來的樣式就驗得到。 */
    distStage: distStage,
    fanHtml: fanHtml,
    hueRgb: hueRgb,
    hexOf: hexOf,
    dialSvg: dialSvg,
    dialBind: dialBind,
    sayHtml: sayHtml,
    CSS: CSS
  };

})(typeof window !== 'undefined' ? window : this);
