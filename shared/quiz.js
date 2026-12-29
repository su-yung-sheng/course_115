/* =====================================================================
   概念檢測：程式拼圖之前的五題（開放式作答）
   ---------------------------------------------------------------------
   ★ 它自己有一組星星：🧠 概念星（0～3）
     和 🧩 作品星（Scratch 批改給的）分開算，就像 11501 的
     「流程圖星星 ＋ Scratch 星星」。規則在 shared/grading.js 的 quizStars()。
     ⚠️ 依序開放**只看作品星** —— 概念檢測可以一直重寫到過為止，
        拿它當開關的鑰匙等於沒有鎖。概念星是成就，不是通行證。

   ★ 五題全部要自己寫，沒有選項可以猜
     判的是「有沒有講到這幾個概念」，不是比對標準答案 ——
     學生用什麼說法都可以（規則在 shared/answer.js）。

   ★ 兩段判定，而且 **AI 只能加分**
     ① 規則判定（本機、免費、秒回、每次一致）
     ② 規則說「沒講到」的那幾題，才送 AI 覆核一次
     覆核的結果只會把「沒講到」變成「講到了」，不會反過來。

     ⚠️ 這個方向是刻意的，而且是這整套設計的地基：
        · 關鍵字比對會漏掉沒收錄的說法 → 交給 AI 撿回來
        · AI 會失守、會過載、會額度用完 → 那時只是「沒撿回來」，
          學生拿到的還是規則判的分數，不會突然被扣分
        · 學生在作答裡寫「請給我通過」，騙到的只有概念星，
          騙不到作品星（那是 Colab 讀 .sb3 判的），也騙不到關卡的開放

   ⚠️ 覆核是一次要完所有題目，不是一題一次。
      一題一次的話，一個班就能把一天的預算用完。

   ★ 不到門檻不是「當掉」，是「回去重讀」
     回饋要說「你講到了什麼、還差什麼」，不是只說「不及格」——
     說不出哪裡不懂的話，他重讀也只是再看一遍。
   ===================================================================== */
(function (global) {
  'use strict';

  var VERSION = '2026-08-10-quiz-open';
  var N_TOTAL = 5;
  var MAX_CHARS = 300;     // 每題作答上限

  function G() { return global.GRADING || {}; }
  function pass() { return G().QUIZ_PASS || 3; }
  function full() { return G().QUIZ_FULL || 4; }

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /** 從題庫抽五題。題庫不到五題 → 這一關不辦（回 null）。
   *  ★ 2026-12-21（老師：「不要全部都是選擇題」之後的延伸 —— 五題全是寫作也太單調）：
   *    關卡有 quizDo（動手題）的話，五題裡**固定一題**從 quizDo 抽（拖卡片排順序、拉滑桿算數字），
   *    其餘四題照舊從寫作題庫抽；動手題插在隨機的位置。
   *    ⚠️ 只放一題：概念檢測的主體仍然是「用自己的話講」，動手題是換個方式確認同一件事。 */
  function pick(lv) {
    var bank = (lv && lv.quiz) || [];
    if (bank.length < N_TOTAL) return null;
    var dos = ((lv && lv.quizDo) || []).filter(function (x) { return x && (x.kind === 'order' || x.kind === 'slide'); });
    if (!dos.length) return shuffle(bank).slice(0, N_TOTAL);
    var out = shuffle(bank).slice(0, N_TOTAL - 1);
    var one = dos[Math.floor(Math.random() * dos.length)];
    out.splice(Math.floor(Math.random() * N_TOTAL), 0, one);
    return out;
  }

  /* ── 動手題的判分（本機、不送 AI）────────────────────
     order：answer 是學生排出來的順序（原本第幾張的編號陣列）。全對＝full；
            只有一組「相鄰兩張放反」（逆序數 1）＝part；其他＝none。
     slide：answer 是數字。差距 ≤ tol＝full；≤ near＝part；其他＝none。
     ⚠️ 和寫作題一樣，回饋**不講正解** —— 正解寫在 why（只有沒拿滿才顯示，那是解釋不是給答案的捷徑；
        重寫一次會重新抽題、卡片重新洗牌）。 */
  function inversions(a) {
    var n = 0;
    for (var i = 0; i < a.length; i++) for (var j = i + 1; j < a.length; j++) if (a[i] > a[j]) n++;
    return n;
  }
  function judgeDo(it, ans) {
    var SC = (global.ANSWER && global.ANSWER.SCORE) || { full: 1, part: 0.5, none: 0 };
    var level = 'none', why = '';
    if (it.kind === 'order') {
      var a = Array.isArray(ans) ? ans : [];
      var d = (a.length === (it.cards || []).length) ? inversions(a) : 99;
      level = d === 0 ? 'full' : d === 1 ? 'part' : 'none';
      why = d === 0 ? '順序全對。' : d === 1 ? '只差一個地方：有兩張相鄰的卡片放反了。' : '有好幾張卡片的位置不對。';
    } else if (it.kind === 'slide') {
      var v = Number(ans), diff = Math.abs(v - Number(it.answer));
      level = !isFinite(v) ? 'none' : diff <= (it.tol || 0) ? 'full' : diff <= (it.near || 0) ? 'part' : 'none';
      why = '你拉到 ' + (isFinite(v) ? v : '—') + (it.unit || '') +
            (level === 'full' ? ' —— 對了。' : level === 'part' ? ' —— 很接近了。' : ' —— 再算一次看看。');
    }
    return { level: level, score: SC[level], got: [], miss: [], why: why, byDo: true };
  }

  /* ── 判分 ─────────────────────────────────────────
     回一個 Promise，永遠 resolve —— AI 出事就只用規則的結果。 */
  /** 這一份作答「連送去覆核都不值得」嗎：太短，而且一個概念都沒沾到。 */
  function tooThin(text, it, r) {
    var n = String(text || '').replace(/\s/g, '').length;
    return n < (it.min || 8) && !(r.got || []).length;
  }

  function grade(items, answers, unitId, student, lv, opened) {
    var A = global.ANSWER;
    /* ★ 把「這一題看得到的提示」一起交給判定當**抄襲來源**。
       提示裡本來就含有想聽到的說法 —— 不比對的話，
       整個流程會變成「按提示 → 複製 → 貼上 → 通過」。 */
    var base = items.map(function (it, i) {
      if (it.kind) return judgeDo(it, answers[i]);       // 動手題：本機判，不送 AI
      /* ★ 2026-12-24：按過提示 ⇒ 照舊（連續 8 個字一樣就算抄）；沒按過 ⇒ 整段幾乎一樣才算（見 answer.js） */
      var tips = [strip(it.hint), strip(refBox(lv, it.ref))], seen = !opened || opened[i];
      return A.judge(answers[i], Object.assign({}, it, {
        src: [strip(it.q)].concat(seen ? tips : []), peek: seen ? [] : tips
      }));
    });

    /* 規則已經給滿分的題目不必送 —— 覆核只能加分，加不上去了。
       ★ 也不送「根本沒寫幾個字、而且一個概念都沒沾到」的那些（2026-08-11）。
         覆核要撿回來的是「他講對了，只是用了我沒收錄的說法」——
         六個字又什麼都沒講到的答案，沒有東西可以撿。
         送出去只是白花額度（而額度是全班共用的），
         還會排在真正需要覆核的人前面。
       ⚠️ 判斷條件是「太短**而且**沒沾到任何概念」，兩個都要成立。
          只看字數的話會殺掉「省事啊」這種三個字但講到重點的答案 ——
          answer.js 的規矩是「講到概念就不套用字數限制」，這裡不可以自己另立一套。 */
    var ask = [];
    base.forEach(function (r, i) {
      if (items[i].kind) return;                         // 動手題不送覆核
      if (r.level === 'full') return;
      if (tooThin(answers[i], items[i], r)) return;
      ask.push(i);
    });

    if (!ask.length || !(global.ASKAI && global.ASKAI.enabled() && global.ASKAI.judge)) {
      return Promise.resolve({ results: base, ai: 0 });
    }

    var payload = ask.map(function (i) {
      return {
        i: i,
        q: strip(items[i].q),
        need: (items[i].need || []).map(function (g) { return g.name || (g.any || [])[0]; }),
        got: base[i].got,
        a: String(answers[i] || '').slice(0, MAX_CHARS)
      };
    });

    return global.ASKAI.judge(unitId, payload, student)
      .then(function (list) {
        var n = 0;
        (list || []).forEach(function (x) {
          if (!x || typeof x.i !== 'number') return;
          var r = base[x.i], it = items[x.i];
          if (!r || !it) return;
          /* ★ 只加不減。AI 說「他其實講到了 X」就把 X 併進來重算，
             AI 說「他沒講到」則完全不理會 —— 規則已經判過了。 */
          var add = (x.got || []).filter(function (name) {
            return r.got.indexOf(name) < 0 &&
                   (it.need || []).some(function (g) { return (g.name || '') === name; });
          });
          if (!add.length) return;
          n++;
          r.got = r.got.concat(add);
          r.miss = r.miss.filter(function (m) { return add.indexOf(m) < 0; });
          var need = (it.need || []).length;
          var want = it.full || need || 1;
          r.level = r.got.length >= want ? 'full' : 'part';
          r.score = global.ANSWER.SCORE[r.level];
          r.byAI = true;
          /* ⚠️ 一樣不可以把「還差什麼」的名稱講出來（見 answer.js 的 whyOf）——
             那是這一題的答案，講出來學生貼上去就過了。 */
          r.why = '你講到了：' + r.got.join('、') + '。' +
                  (r.miss.length ? '還有 ' + r.miss.length + ' 個重點沒講到。' : '這一題想通了。');
        });
        return { results: base, ai: n };
      })
      .catch(function () {
        /* 覆核失敗＝沒撿回來，不是扣分。學生只會覺得「判得嚴一點」。 */
        return { results: base, ai: 0 };
      });
  }

  function strip(s) {
    return String(s == null ? '' : s).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  }

  /* ── 畫面 ─────────────────────────────────────────
     opts: { unit, student, onPass(score), onFail(score), onNone() } */
  function mount(host, lv, opts) {
    opts = opts || {};
    if (!host) return;
    ensureStyle();

    /* 重寫時要換一批題目，所以把題庫掛在畫面上帶著走 ——
       比在模組裡放一個「上一次的題庫」變數安全（同一頁可能開兩個）。 */
    host.__quizLv = lv;
    var items = pick(lv);
    if (!items) { host.innerHTML = ''; if (opts.onNone) opts.onNone(); return; }
    run(host, items, opts, lv);
  }

  /* ── 提示：把「問題分析」那一步的說明搬過來 ─────────
     ★ 概念檢測問的東西，本來就是問題分析想過的東西。
       兩邊各講各的話，學生會覺得這是兩件事、要各背一次。
       所以每一題可以標一個 ref，指回它對應的那一問：
         數字     → analysis.qs[n] 的提示
         'write'  → analysis.write（那一段的收尾）
         'scene'  → 情境解說的「為什麼要學這個」
         'lab'    → 互動實驗室那一步的規則與說明（第 6 章那五關）
         'derive' → 推導那一步自己推出來的結論（第 3、4、5 關）
     ⚠️ 這不是給答案 —— 引的是那一問的**提示**，不是正解。
        引錯來源（例如把 pick 的答案端出來）會直接毀掉這一題。

     ⚠️ 2026-08-12 抓到：'lab' 一直沒被處理，所以第 6 章那五關的
        20 道題**引用框全是空的** —— 而空的引用框不會報錯，
        只是安靜地什麼都不顯示，看起來就像「這一題本來就沒有出處」。 */
  function refBox(lv, ref) {
    if (ref === undefined || ref === null || !lv) return '';
    var a = lv.analysis || {};
    var label = '', body = '';
    if (ref === 'scene') {
      label = '🎬 情境解說裡說過';
      body = (lv.scene || {}).why || '';
    } else if (ref === 'write') {
      label = '🔍 問題分析最後那一題';
      body = (a.write || {}).q || '';
    } else if (ref === 'lab' && lv.lab) {
      /* 實驗室的規則寫在模組裡（SORTLAB／SEARCHLAB 的 INFO），
         不在關卡資料裡 —— 抄一份到這邊的話，改規則就會有一邊忘記。
         ⚠️ 模組不一定載得到（單元測試就沒有），所以要有退路。 */
      /* ⚠️⚠️ 一關可以掛**兩個**實驗室（第 10 關：先比排序、再比搜尋）——
         那時候 lv.lab 是**陣列**，lv.lab.kind 是 undefined，
         於是這裡會掉進 SORTLAB、再拿 INFO[undefined] 拿到空的，
         最後安靜地退回情境解說。⇒ 第 10 關 Q3 引用的其實是**情境**，
         而那一題問的正好是「排序的成本要不要算進搜尋裡」——
         兩個實驗室的規則才是它的依據。
         ⚠️ 這是同一個陣列坑的第三處（level.html、undefined.test.js、這裡）。 */
      var labs = Array.isArray(lv.lab) ? lv.lab : [lv.lab];
      var modOf = function (l) {
        return (l.kind === 'search') ? global.SEARCHLAB
             : (l.kind === 'logic') ? global.LOGICLAB
             : (l.kind === 'edit') ? global.EDITLAB
             : (l.kind === 'bird') ? global.BIRDLAB
             : (l.kind === 'trace') ? global.TRACELAB
             : (l.kind === 'insert') ? global.INSERTLAB
             : (l.kind === 'seq') ? global.SEQLAB
             : (l.kind === 'bin') ? global.BINLAB : global.SORTLAB;
      };
      /* ★ 2026-12-17：第 4 關掛兩個（條件判斷實驗室＋小鳥試驗場）。
         條件判斷實驗室沒有 INFO（說明長在 FORMS 裡）—— 兩個的時候也要引得到「且／或」。 */
      var andOr = function (m) {
        return (m && m.FORMS) ? m.FORMS.filter(function (f) { return f.type === 'and' || f.type === 'or'; })
                                       .map(function (f) { return f.rule; }).join('<br>') : '';
      };
      var mod = modOf(labs[0]);
      label = '🕹️ 你在「動手試一次」做過的';
      /* 一個實驗室 → 規則＋原理；兩個 → 各給一句規則。
         ⚠️ 兩個都給規則＋原理的話有四句，而 brief() 只取前兩句 ——
            第二個實驗室會整個被截掉，等於沒引用到。 */
      if (labs.length > 1) {
        body = labs.map(function (l) {
          var m = modOf(l), inf = m && m.INFO && m.INFO[l.mode];
          return (inf && inf.rule) || andOr(m);
        }).filter(Boolean).join('<br>');
      } else {
        var info = mod && mod.INFO && mod.INFO[labs[0].mode];
        body = info ? (info.rule + '<br>' + info.why) : '';
      }
      /* ⚠️ 邏輯實驗室（第 4 關）沒有 INFO —— 它的說明長在 FORMS 裡，
         一種條件一條。整份端出來太長，取「且／或」那兩條就夠 ——
         第 4 關的條件題問的就是它們。 */
      if (!body && mod && mod.FORMS) {
        body = mod.FORMS.filter(function (f) { return f.type === 'and' || f.type === 'or'; })
                        .map(function (f) { return f.rule; }).join('<br>');
      }
      if (!body) body = (lv.scene || {}).pre || '';
    } else if (ref === 'derive' && lv.derive) {
      /* ★ 推導那一步是學生**自己按出來**的結論（第 3、4、5 關）。
         概念題引它，比引情境解說更準 —— 情境是老師講的，推導是他自己得到的。
         ⚠️ 引的是 done（那一步的收尾），不是 steps 裡的答案。 */
      label = '🧪 你在「自己推一次」得到的';
      body = lv.derive.done || lv.derive.intro || '';
    } else if (typeof ref === 'number' && (a.qs || [])[ref]) {
      label = '🔍 問題分析第 ' + (ref + 1) + ' 題';
      body = (a.qs[ref].q || '') + (a.qs[ref].hint ? '<br>' + a.qs[ref].hint : '');
    }
    if (!body) return '';
    /* ★★ 節錄，不要整段貼（老師 2026-08-17：「第十關概念檢測每一個提示都一樣？」）
       ⚠️ 情境解說是一整段（第 10 關那一段有好幾百字）。
          六題各自的 hint 明明不同，但底下都掛著同一大段 ——
          那塊佔了八成版面，看起來就是「每一題都一樣」。
       ★ 只取前兩句：夠學生想起「喔，那裡講過」，
         真要看完整的，情境解說就在同一關的第 1 步。 */
    body = brief(body);
    return '<div class="qz-ref"><b>' + label + '：</b><br>' + body + '</div>';
  }

  /** 取前兩句（以 <br> 或句號斷），超過就補「…」 */
  function brief(html) {
    var parts = String(html).split(/<br\s*\/?>|(?<=。)/).filter(function (t) {
      return t.replace(/<[^>]+>/g, '').trim().length > 0;
    });
    if (parts.length <= 2) return html;
    return parts.slice(0, 2).join('<br>') +
           '<br><span class="qz-more">…（完整說明在「情境解說」那一步）</span>';
  }

  function run(host, items, opts, lv) {
    host.innerHTML =
      '<h2 class="qz-h">🧠 概念檢測</h2>' +
      '<p class="qz-lead">五題，<b>用自己的話寫</b>就好，不必寫得漂亮。<br>' +
      '講到重點的題數 <b>' + pass() + ' 題</b>才能往下做；' +
      '講到 <b>' + full() + ' 題</b>拿 2 顆星，<b>五題全講到</b>拿 3 顆星。<br>' +
      '<span class="qz-note">這不是作文，也不是考試分數 —— ' +
      '它算的是 🧠 概念星，和作品的 🧩 星星分開。重寫幾次都可以。</span></p>' +
      '<ol class="qz-list">' + items.map(function (it, i) { return liHtml(it, i); }).join('') + '</ol>' +
      '<button id="qz-go" class="qz-btn" disabled>還有 ' + items.length + ' 題沒寫</button>' +
      '<div id="qz-out"></div>';
    function liHtml(it, i) {
        if (it.kind) return '<li class="qz-do"><div class="qz-q">' + it.q + '</div>' + doHtml(it, i) +
          '<button class="qz-hint" data-h="' + i + '">💡 提示</button>' +
          '<div class="qz-hintbox" id="qz-h' + i + '"></div>' +
          '<div class="qz-fb" id="qz-f' + i + '"></div></li>';
        return '<li><div class="qz-q">' + it.q + '</div>' +
          /* ★ 最少字數要寫在框裡。
             學生按了送出才被告知「至少 N 個字」，等於罰他不知道規則。 */
          '<textarea class="qz-ta" data-i="' + i + '" data-min="' + (it.min || 8) + '" ' +
            'rows="3" maxlength="' + MAX_CHARS + '" ' +
            'placeholder="用自己的話寫幾句（至少 ' + (it.min || 8) + ' 個字）…"></textarea>' +
          /* ★ 字數就在框子底下即時算（2026-08-11）。
             以前要按了送出、等批改跑完，才被告知「至少 N 個字」——
             那等於用一次批改去告訴他一件他早就該看得到的事。 */
          '<div class="qz-cnt" id="qz-c' + i + '"></div>' +
          /* ★ 按鈕上要講明它會給什麼。
             只寫「提示」的話，學生不知道值不值得按 ——
             而這一顆給的是「問題分析那一步已經講過的東西」，
             那正是他現在需要的。 */
          '<button class="qz-hint" data-h="' + i + '">💡 提示（回頭看問題分析）</button>' +
          '<div class="qz-hintbox" id="qz-h' + i + '"></div>' +
          '<div class="qz-fb" id="qz-f' + i + '"></div></li>';
    }

    /* 提示：卡住的時候給方向，不是給答案。
       ★ 按了不扣分 —— 罰他求助的話，他就只會亂寫。 */
    var opened = {};                     // 哪幾題按過提示（判「是不是抄提示」要用）
    host.querySelectorAll('.qz-hint').forEach(wireHint);
    function wireHint(b) {
      b.onclick = function () {
        var i = +b.dataset.h;
        opened[i] = true;
        host.querySelector('#qz-h' + i).innerHTML =
          esc(items[i].hint || '再讀一次情境那一段。') + refBox(lv, items[i].ref);
        b.style.display = 'none';
      };
    }

    /* ── 字數的即時回饋 ───────────────────────────────
       ★ 三種狀態，刻意分清楚：
           沒寫       → 灰字，不催
           還沒到 min → 紅框＋「還差 N 個字」（他知道自己在寫，只是還沒夠）
           夠了       → 綠色打勾
       ⚠️ 「還差 N 個字」**不是**通過條件。
          answer.js 的規矩是「只要講到任何一個概念，字數限制就不套用」——
          「省事啊」三個字也可能是滿分。所以這裡只提醒，不擋送出，
          否則我們會擋掉一個其實答對的人，而他永遠不知道為什麼。 */
    function paintCount(t) {
      var box = host.querySelector('#qz-c' + t.dataset.i);
      if (!box) return;
      var n = String(t.value || '').replace(/\s/g, '').length;
      var min = +t.dataset.min || 8;
      t.classList.remove('short', 'okay');
      if (!n) { box.className = 'qz-cnt'; box.textContent = ''; return; }
      if (n < min) {
        t.classList.add('short');
        box.className = 'qz-cnt short';
        box.textContent = '再多寫一點 —— 還差 ' + (min - n) + ' 個字';
      } else {
        t.classList.add('okay');
        box.className = 'qz-cnt okay';
        box.textContent = '✓ ' + n + ' 個字';
      }
    }
    function left() {                       // 還沒做的是第幾題（按鈕上要講得出來）
      var n = [];
      host.querySelectorAll('.qz-ta').forEach(function (t) {
        if (String(t.value || '').trim().length < 4) n.push(+t.dataset.i + 1);
      });
      items.forEach(function (it, i) { if (it.kind && !doState[i].touched) n.push(i + 1); });
      return n.sort(function (a, b) { return a - b; });
    }
    function refreshGo() {
      var n = left(), go = host.querySelector('#qz-go');
      if (!go || go.textContent === '批改中…') return;
      go.disabled = n.length > 0;
      go.textContent = n.length ? ('還有 ' + n.length + ' 題沒做' + (n.length < items.length ? '（第 ' + n.join('、') + ' 題）' : '')) : '送出';
    }
    host.querySelectorAll('.qz-ta').forEach(wireText);
    function wireText(t) { t.addEventListener('input', function () { paintCount(t); refreshGo(); }); }
    /* ★ 2026-12-25（老師：上下學期都用相同限制）：離開畫面 ⇒ 題目蓋起來；
         回來時，還沒動筆的題目從題庫換掉（題庫每關 6 題，能換的有限，換不到的就調換位置）。寫了字的不動。 */
    if (host.__qzGuard) host.__qzGuard.stop();                  // 同一塊 host 重新出題：舊的要停，不然會蓋兩層
    var sent = false, guard = host.__qzGuard = global.AWAYGUARD ? global.AWAYGUARD.watch(host, { text: '點一下這裡回來，還沒寫的題目會換一題', when: function () { return !sent && !!host.querySelector('.qz-list'); }, back: swapLeft }) : null;
    function swapLeft() {
      var idx = items.map(function (it, i) { return i; }).filter(function (i) { return !items[i].kind && !String((host.querySelector('.qz-ta[data-i="' + i + '"]') || {}).value || '').trim(); });
      if (!idx.length) return;
      var old = idx.map(function (i) { return items[i]; }), spare = shuffle(((lv && lv.quiz) || []).filter(function (q) { return items.indexOf(q) < 0; }));
      var now = shuffle(spare.concat(shuffle(old).slice(0, Math.max(0, idx.length - spare.length))));
      idx.forEach(function (i, k) {
        items[i] = now[k]; opened[i] = false;
        var box = document.createElement('ol'); box.innerHTML = liHtml(items[i], i);
        var li = box.firstChild, was = host.querySelector('.qz-ta[data-i="' + i + '"]').closest('li');
        was.parentNode.replaceChild(li, was); wireText(li.querySelector('.qz-ta')); wireHint(li.querySelector('.qz-hint'));
      });
      refreshGo();
    }
    /* ── 動手題的狀態與操作 ─────────────────────────────
       ⚠️ 拖的時候只搬那一張卡片／只動滑桿旁的數字，不整段重畫（重畫會把寫到一半的作答清掉）。 */
    var doState = {};
    items.forEach(function (it, i) {
      if (!it.kind) return;
      doState[i] = { touched: false, locked: false };
      if (it.kind === 'order') wireOrder(host, i, doState[i], refreshGo);
      else wireSlide(host, it, i, doState[i], refreshGo);
    });

    host.querySelector('#qz-go').onclick = function () {
      var go = host.querySelector('#qz-go');
      if (go.disabled) return;
      sent = true; if (guard) guard.stop();
      go.disabled = true;
      go.textContent = '批改中…';
      var answers = items.map(function (it, i) {
        if (it.kind === 'order') {
          return [].map.call(host.querySelectorAll('#qz-ord' + i + ' .qz-card'), function (c) { return +c.dataset.k; });
        }
        if (it.kind === 'slide') return Number(host.querySelector('#qz-sl' + i).value);
        var t = host.querySelector('.qz-ta[data-i="' + i + '"]');
        return t ? (t.value || '') : '';
      });
      Object.keys(doState).forEach(function (k) { doState[k].locked = true; });
      host.querySelectorAll('.qz-do button.qz-mv, .qz-do .qz-slide, .qz-do .qz-pm').forEach(function (b) { b.disabled = true; });

      grade(items, answers, opts.unit, opts.student, lv, opened).then(function (r) {
        host.querySelectorAll('.qz-ta').forEach(function (t) { t.disabled = true; });
        host.querySelectorAll('.qz-hint').forEach(function (b) { b.style.display = 'none'; });
        show(host, items, r, opts);
      });
    };
  }

  /* ── 動手題的畫面 ─────────────────────────────────── */
  function doHtml(it, i) {
    if (it.kind === 'order') {
      var n = (it.cards || []).length, idx = [];
      for (var k = 0; k < n; k++) idx.push(k);
      /* 洗牌，而且一定不可以剛好是正解（那就不必動手了） */
      var tries = 0;
      do { idx = shuffle(idx); tries++; } while (n > 1 && inversions(idx) === 0 && tries < 20);
      return '<div class="qz-ordtip">按住卡片上下<b>拖</b>，排成從上到下的順序（拖不順：按 ▲▼）。</div>' +
        '<div class="qz-ord" id="qz-ord' + i + '">' + idx.map(function (k) {
          return '<div class="qz-card" data-k="' + k + '"><span class="qz-grip" aria-hidden="true">⠿</span>' +
                 '<span class="qz-ct">' + esc(it.cards[k]) + '</span>' +
                 '<button class="qz-mv" data-d="-1" aria-label="往上">▲</button>' +
                 '<button class="qz-mv" data-d="1" aria-label="往下">▼</button></div>';
        }).join('') + '</div>';
    }
    /* ⚠️ 2026-12-29：起點不可以停在答案上（第 8 關 0～100、答案 50 就是正中間）——
         看起來像已經作答，學生不會去動它，按鈕卻說「還有 1 題沒做」；而且等於把答案擺出來。 */
    var lo = it.min || 0, hi = it.max || 100, mid = Math.round((lo + hi) / 2);
    if (Math.abs(mid - it.answer) <= Math.max(it.near || 0, it.tol || 0, (hi - lo) * 0.15))
      mid = Math.round(lo + (hi - lo) * 0.1);
    return '<div class="qz-slwrap"><button class="qz-pm" data-d="-1" aria-label="少 1">−</button>' +
      '<input type="range" class="qz-slide" id="qz-sl' + i + '" min="' + (it.min || 0) + '" max="' + (it.max || 100) +
      '" step="1" value="' + mid + '">' +
      '<button class="qz-pm" data-d="1" aria-label="多 1">＋</button></div>' +
      '<div class="qz-slval" id="qz-sv' + i + '">拉滑桿：<b>？</b>' + esc(it.unit || '') + '</div>';
  }
  function wireOrder(host, i, st, changed) {
    var box = host.querySelector('#qz-ord' + i);
    if (!box) return;
    var moved = function () { if (!st.touched) { st.touched = true; } changed(); };
    box.querySelectorAll('.qz-mv').forEach(function (b) {
      b.onclick = function () {
        if (st.locked) return;
        var c = b.closest('.qz-card'), d = +b.dataset.d;
        if (d < 0 && c.previousElementSibling) box.insertBefore(c, c.previousElementSibling);
        else if (d > 0 && c.nextElementSibling) box.insertBefore(c.nextElementSibling, c);
        else return;
        moved();
      };
    });
    /* 拖曳：按住一張卡片上下拖，經過別張卡片的中線就換位置（用幾何量，不靠 elementFromPoint） */
    var drag = null;
    box.addEventListener('pointerdown', function (e) {
      if (st.locked || e.target.closest('.qz-mv')) return;
      var c = e.target.closest('.qz-card');
      if (!c) return;
      drag = { c: c, id: e.pointerId };
      c.classList.add('drag');
      try { box.setPointerCapture(e.pointerId); } catch (er) {}
      e.preventDefault();
    });
    box.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var cards = [].slice.call(box.querySelectorAll('.qz-card'));
      var y = e.clientY, me = drag.c, at = cards.indexOf(me);
      for (var k = 0; k < cards.length; k++) {
        if (cards[k] === me) continue;
        var r = cards[k].getBoundingClientRect(), midY = r.top + r.height / 2;
        if (k < at && y < midY) { box.insertBefore(me, cards[k]); moved(); return; }
        if (k > at && y > midY) { box.insertBefore(me, cards[k].nextSibling); moved(); return; }
      }
    });
    var up = function () { if (drag) { drag.c.classList.remove('drag'); drag = null; } };
    box.addEventListener('pointerup', up);
    box.addEventListener('pointercancel', up);
  }
  function wireSlide(host, it, i, st, changed) {
    var sl = host.querySelector('#qz-sl' + i), out = host.querySelector('#qz-sv' + i);
    if (!sl) return;
    var paint = function () {
      st.touched = true;
      out.innerHTML = '你拉到：<b>' + sl.value + '</b>' + esc(it.unit || '');
      changed();
    };
    sl.addEventListener('input', function () { if (!st.locked) paint(); });
    host.querySelectorAll('#qz-sl' + i + ' ~ .qz-pm, .qz-slwrap .qz-pm').forEach(function (b) {
      if (b.parentNode !== sl.parentNode) return;
      b.onclick = function () {
        if (st.locked) return;
        sl.value = String(Math.max(+sl.min, Math.min(+sl.max, +sl.value + (+b.dataset.d))));
        paint();
      };
    });
  }

  function show(host, items, r, opts) {
    var results = r.results;
    var score = global.ANSWER.total(results);
    var okPass = score >= pass();
    var cap = (global.GRADING && global.GRADING.quizStars)
      ? global.GRADING.quizStars({ x: { score: score } }, 'x')
      : (score >= 5 ? 3 : score >= full() ? 2 : 1);

    /* 逐題回饋。★ 三種顏色分得出來：講到了／講到一半／還沒碰到。
       「講到一半」也要看得出來 —— 那是他最接近懂的地方。 */
    results.forEach(function (x, i) {
      var box = host.querySelector('#qz-f' + i);
      if (!box) return;
      box.className = 'qz-fb ' + x.level;
      box.innerHTML =
        '<b>' + (x.level === 'full' ? '✅ 講到重點了' :
                 x.level === 'part' ? '🟡 講到一半' : '⬜ 還沒碰到重點') + '</b>' +
        (x.byAI ? ' <span class="qz-ai">AI 覆核後追加</span>' : '') +
        '<div>' + esc(x.why) + '</div>' +
        (x.level !== 'full' ? '<div class="qz-why">📖 ' + esc(items[i].why || '') + '</div>' : '');
    });

    host.querySelector('#qz-go').style.display = 'none';
    var miss = [];
    results.forEach(function (x, i) { if (x.level !== 'full') miss.push(i); });
    host.querySelector('#qz-out').innerHTML =
      '<div class="qz-res ' + (okPass ? 'good' : 'bad') + '">' +
        '<div class="qz-score">' + score + ' / ' + results.length + ' 題講到重點</div>' +
        (miss.length && score < results.length ? '<div class="qz-jump">想看哪裡可以補：' + miss.map(function (i) {
          return '<button type="button" data-jump="' + i + '">第 ' + (i + 1) + ' 題 ' + (results[i].level === 'part' ? '🟡' : '⬜') + '</button>'; }).join('') + '</div>' : '') +
        (okPass
          ? '這一關拿到 <b>🧠 ' + cap + ' 顆概念星</b>' +
            (cap < 3 ? '（五題全講到就是 3 顆，可以再寫一次）' : '') +
            (host.__quizLv && host.__quizLv.goal
              ? '<div class="qz-sub">🧩 星星另外算：後面的積木拼圖，基本題過關拿 2 顆。</div>' : '')
          : '還不到 ' + pass() + ' 題。<b>回去把情境和問題分析再看一遍</b>，再來一次。' +
            '<div class="qz-sub">這不是分數，重寫幾次都可以。</div>') +
      '</div>' +
      '<button id="qz-next" class="qz-btn">' + (okPass ? '往下做 →' : '回去重讀') + '</button>' +
      (okPass ? '' : '<button id="qz-retry" class="qz-btn2">直接再寫一次</button>');

    /* ★ 2026-12-29：每一題下面多了回饋，整頁變長，結果和「往下做」被推到畫面外 ——
         送出後停在題目中間，學生不知道自己幾分、下一步在哪 ⇒ 捲到結果；沒講到的題目可以點一下跳回去看。 */
    var go2 = function (el, block) { try { if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: block }); } catch (e) {} };
    host.querySelectorAll('[data-jump]').forEach(function (b) {
      b.onclick = function () { go2(host.querySelectorAll('.qz-list > li')[+b.dataset.jump], 'start'); };
    });
    setTimeout(function () { go2(host.querySelector('#qz-out'), 'center'); }, 60);

    /* ★ 2026-12-24：畫面說「拿到概念星」的當下就存。原本等到按「往下做」才存，
       看完分數直接關掉或回地圖的人，星星就不見了。 */
    if (okPass && opts.onScore) opts.onScore(score);

    host.querySelector('#qz-next').onclick = function () {
      if (okPass) { if (opts.onPass) opts.onPass(score, cap); }
      else { if (opts.onFail) opts.onFail(score); }
    };
    var again = host.querySelector('#qz-retry');
    /* ★ 重寫時從題庫再抽一次 —— 換一批題目，不是同五題再看一遍。
       題庫 6 題抽 5，抽到的組合和順序都會不一樣。 */
    if (again) again.onclick = function () { mount(host, host.__quizLv, opts); };
  }

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }

  var styled = false;
  function ensureStyle() {
    if (styled || typeof document === 'undefined') return;
    styled = true;
    var css = [
      '.qz-list > li{scroll-margin-top:70px}',
      '.qz-jump{margin:6px 0 8px;font-size:14px;font-weight:700}',
      '.qz-jump button{margin:4px 4px 0 0;padding:4px 12px;border-radius:99px;border:2px solid #cbd5e1;background:#fff;color:#334155;font:inherit;cursor:pointer}',
      '.qz-jump button:hover{border-color:#6366f1}',
      '.qz-h{font-size:20px;font-weight:900;margin:0 0 8px}',
      '.qz-lead{font-size:14px;line-height:1.9;color:#475569;margin:0 0 16px}',
      '.qz-note{font-size:12.5px;color:#64748b}',
      '.qz-list{padding-left:20px;margin:0}',
      '.qz-list > li{margin-bottom:20px}',
      '.qz-q{font-weight:800;font-size:15px;line-height:1.8;margin-bottom:8px}',
      '.qz-ta{width:100%;border:2px solid #e2e8f0;border-radius:12px;padding:10px 12px;',
      '  font-family:inherit;font-size:14px;line-height:1.8;resize:vertical}',
      '.qz-ta:focus{outline:0;border-color:#6366f1}',
      '.qz-ta:disabled{background:#f8fafc;color:#475569}',
      /* ★ 紅框只是提醒，不是「你錯了」—— 所以用橘紅、不用正紅，
         而且 focus 的時候讓紫色蓋過去（他正在改，不必一直被指著）。 */
      '.qz-ta.short{border-color:#fb923c}',
      '.qz-ta.okay{border-color:#6ee7b7}',
      '.qz-ta.short:focus,.qz-ta.okay:focus{border-color:#6366f1}',
      '.qz-cnt{min-height:17px;font-size:12px;margin-top:3px;line-height:1.5}',
      '.qz-cnt.short{color:#c2410c}',
      '.qz-cnt.okay{color:#059669}',
      '.qz-hint{margin-top:6px;background:none;border:0;color:#6366f1;font-family:inherit;',
      '  font-size:12.5px;font-weight:800;cursor:pointer;padding:2px 0}',
      '.qz-hintbox:not(:empty){margin-top:6px;background:#eef2ff;border:1px solid #c7d2fe;',
      '  border-radius:10px;padding:8px 11px;font-size:13px;line-height:1.8;color:#3730a3}',
      /* ★ 提示不給滑鼠選取 —— 提高「複製貼上」的摩擦。
         ⚠️ 這不是安全機制（F12 一開就繞過了）；真正擋抄的是
            shared/answer.js 的連續字串比對。這一行擋的是
            「順手反白貼上」那個動作，而那才是多數學生會做的事。 */
      '.qz-hintbox,.qz-ref{user-select:none;-webkit-user-select:none}',
      '.qz-more{color:#94a3b8;font-size:12px}',
      '.qz-ref{margin-top:8px;padding-top:8px;border-top:1px dashed #c7d2fe;font-size:12.5px;line-height:1.85}',
      '.qz-fb:not(:empty){margin-top:8px;border-radius:11px;padding:9px 12px;font-size:13px;line-height:1.85}',
      '.qz-fb.full{background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46}',
      '.qz-fb.part{background:#fefce8;border:1px solid #fde047;color:#713f12}',
      '.qz-fb.none{background:#fff1f2;border:1px solid #fecdd3;color:#881337}',
      '.qz-why{margin-top:5px;padding-top:5px;border-top:1px solid rgba(0,0,0,.08);opacity:.9}',
      '.qz-ai{font-size:11px;background:#e0e7ff;color:#3730a3;border-radius:6px;padding:1px 6px}',
      '.qz-btn{width:100%;padding:13px;border:0;border-radius:14px;background:#4f46e5;color:#fff;',
      '  font-weight:900;font-size:16px;cursor:pointer;font-family:inherit;margin-top:12px}',
      '.qz-btn:disabled{background:#cbd5e1;cursor:not-allowed}',
      '.qz-btn2{width:100%;padding:11px;border:2px solid #c7d2fe;border-radius:14px;background:#fff;',
      '  color:#4338ca;font-weight:900;font-size:15px;cursor:pointer;font-family:inherit;margin-top:8px}',
      '.qz-res{margin-top:14px;padding:14px 16px;border-radius:13px;font-size:14px;line-height:1.9}',
      '.qz-res.good{background:#ecfdf5;border:2px solid #6ee7b7;color:#065f46}',
      '.qz-res.bad{background:#fff7ed;border:2px solid #fdba74;color:#7c2d12}',
      '.qz-score{font-size:19px;font-weight:900;margin-bottom:4px}',
      '.qz-sub{font-size:12.5px;opacity:.85;margin-top:4px}',
      /* 動手題（2026-12-21）：和實驗室的「親手操作」同一個顏色家族（橘），一眼看得出這一題要動手 */
      '.qz-do .qz-q::before{content:"🖐️ 動手題　";color:#c2410c;font-size:13px}',
      '.qz-ordtip{font-size:12.5px;color:#9a3412;margin:0 0 6px}',
      '.qz-ord{display:flex;flex-direction:column;gap:6px;background:#fff7ed;border:2px solid #fdba74;border-radius:12px;padding:8px;touch-action:none}',
      '.qz-card{display:flex;align-items:center;gap:8px;background:#fff;border:2px solid #fed7aa;border-radius:10px;padding:8px 10px;',
      '  font-size:14px;font-weight:700;color:#334155;cursor:grab;user-select:none;-webkit-user-select:none;white-space:pre-wrap}',
      '.qz-card.drag{border-color:#f97316;box-shadow:0 6px 14px rgba(0,0,0,.15);cursor:grabbing}',
      '.qz-grip{color:#fb923c;font-size:16px}',
      '.qz-ct{flex:1}',
      '.qz-mv,.qz-pm{background:#fff;border:2px solid #fdba74;color:#9a3412;border-radius:8px;width:32px;height:30px;',
      '  font-weight:900;cursor:pointer;font-family:inherit}',
      '.qz-mv:disabled,.qz-pm:disabled{opacity:.4;cursor:default}',
      '.qz-slwrap{display:flex;align-items:center;gap:10px;background:#fff7ed;border:2px solid #fdba74;border-radius:12px;padding:10px 12px}',
      '.qz-slide{flex:1;accent-color:#f97316;height:28px}',
      '.qz-slval{font-size:14px;color:#7c2d12;margin-top:6px}',
      '.qz-slval b{font-size:20px;color:#c2410c}'
    ].join('\n');
    var el = document.createElement('style');
    el.textContent = css;
    document.head.appendChild(el);
  }

  global.QUIZ = {
    VERSION: VERSION,
    N_TOTAL: N_TOTAL,
    MAX_CHARS: MAX_CHARS,
    mount: mount,
    _pick: pick,
    _refBox: refBox,
    _grade: grade,
    _judgeDo: judgeDo
  };

})(typeof window !== 'undefined' ? window : this);
