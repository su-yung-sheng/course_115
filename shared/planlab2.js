/* =====================================================================
   第五節「自己的專案」— 專題設計單（下學期 11502 版）
   ---------------------------------------------------------------------
   ★ 老師 2026-12-17：下學期 5016B 改回上學期的規格（四節實作＋第五節專題文件），
     「最後是專題文件」＝沿用上學期第五節（設計單 → 模擬測試 → 設計日誌 → 成果卡＋發表）。
     元件換成這學期的四樣：輸入 光照度感測器、搖桿；輸出 伺服馬達、LED 矩陣。
   ⚠️ 這一支是 shared/planlab.js（上學期）**複製改元件**來的：流程、判定（checkRun／sayTest／diffOf）
      一字未動，只換了情境、元件、每個讀值底下輸出長怎樣、生成的程式。
      ⇒ 改流程或判定的時候，兩支要一起改（planlab2.test.js 會比對兩支的共用段落）。
   ★ 11-30 那一版（PBL）的「找問題」情境卡，挑了做得出來的放進 SCENES 當素材（老師：留作專題文件的素材）。
   ★ projlab.js（模擬測試＋成果發表）兩學期共用，元件相關的畫面與範例由這裡提供
     （lookHtml／inHtml／whyEx／SHOW_PH／OTHER_WORDS／testHint）—— projlab 有就用、沒有就照上學期。
   ===================================================================== */
(function (global) {
  'use strict';

  function LK() {
    if (!global.LABKIT) throw new Error('planlab2 需要 shared/labkit.js（請先載入它）');
    return global.LABKIT;
  }

  /* ── ① 情境清單 ── ⚠️ 每一個都要**只用這四樣做得出來**（光照度、搖桿、伺服、矩陣） */
  var SCENES = [
    { key: 'curtain', t: '自動窗簾',       d: '太陽太大就把窗簾轉過來擋住，天暗了再打開' },
    { key: 'shade',   t: '陽台遮陽板',     d: '中午太曬，遮陽板轉過來幫植物擋太陽' },
    { key: 'night',   t: '走廊夜燈提示',   d: '天一暗，矩陣就亮出燈泡圖案提醒開燈' },
    { key: 'meter',   t: '教室光照表',     d: '光線越強，矩陣上的長條越長' },
    { key: 'feeder',  t: '寵物餵食器',     d: '把搖桿往右推，伺服馬達轉開飼料口' },
    { key: 'cam',     t: '遙控門口攝影機', d: '搖桿往哪邊推，鏡頭就轉到哪邊' },
    { key: 'menu',    t: '家電選單面板',   d: '搖桿推過去，矩陣上的選擇跟著移動' },
    { key: 'game',    t: '矩陣小遊戲',     d: '用搖桿控制矩陣上的長條或光點' }
  ];
  var SCENE_FIT = {
    curtain: { in: ['lux'], out: ['servo'] }, shade: { in: ['lux'], out: ['servo'] },
    night: { in: ['lux'], out: ['matrix'] }, meter: { in: ['lux'], out: ['matrix'] },
    feeder: { in: ['joy'], out: ['servo'] }, cam: { in: ['joy'], out: ['servo'] },
    menu: { in: ['joy'], out: ['matrix'] }, game: { in: ['joy'], out: ['matrix'] }
  };
  function sceneFit(p) {
    if (!p || !p.input || !p.output) return '';
    var s = null;
    SCENES.forEach(function (x) { if (x.t === p.scene) s = x; });
    var fit = s && SCENE_FIT[s.key];
    if (!fit || (fit.in.indexOf(p.input) >= 0 && fit.out.indexOf(p.output) >= 0)) return '';
    var nm = function (list, k) { return (byKey(list, k) || {}).t; };
    var usual = fit.in.map(function (k) { return nm(INPUTS, k); }).join('或') + '＋' +
                fit.out.map(function (k) { return nm(OUTPUTS, k); }).join('或');
    return '💡 「' + s.t + '」通常用 ' + usual + '；你選的是 ' + nm(INPUTS, p.input) + '＋' + nm(OUTPUTS, p.output) +
           ' —— 也可以，但成果發表第一句要講清楚為什麼這樣配。';
  }

  /* ── ② 輸入／輸出 ── 只列這學期前四節用過的四樣。
     ⚠️ 光照度先當成類比讀值 0～1023、越亮越大（同 blindlab.js 的說明）；搖桿只用左右（X 軸）。 */
  var INPUTS = [
    { key: 'lux', t: '光照度感測器', gives: '有多亮（0～1023 的數字）',
      from: '第一、二節', unit: '', hint: '越亮數字越大',
      def: 700, lo: 0, hi: 1023,
      mode: '自動：天色一變就動作，不用動手', vname: '光照',
      yesAt: '光照讀值大約', noAt: '光照讀值大約' },
    { key: 'joy', t: '搖桿（左右）', gives: '推到哪（0～1023 的數字）',
      from: '第三、四節', unit: '', hint: '往左小、往右大，放開大約 512',
      def: 700, lo: 0, hi: 1023,
      mode: '手動：推多少就做多少，自己控制', vname: '左右',
      yesAt: '搖桿讀值大約', noAt: '搖桿讀值大約' }
  ];
  var ELSE_KEEP = '不寫否則（維持剛才的樣子）';
  var OUTPUTS = [
    { key: 'servo', t: '伺服馬達', from: '第一、三節',
      acts: ['轉到 90 度', '轉到 180 度', '角度跟著變（0～180）'],
      els: ['轉回 0 度', '轉到 90 度', ELSE_KEEP] },
    { key: 'matrix', t: 'LED 矩陣', from: '第二、四節',
      acts: ['全部亮起來', '顯示燈泡圖案', '長條跟著變（亮幾條）'],
      els: ['全部熄掉', '顯示燈泡圖案', ELSE_KEEP] }
  ];

  /* ── ① 元件複習盤：四種配法都要親手試過（不判對錯） ── */
  var RAW_MAX = 1023, ANG = 180, BARS = 8;
  var ACTS = {
    servo: [
      { key: 'set', t: '轉到指定角度（過了門檻才轉）', from: '第一節',
        can: '做成自動百葉窗、餵食器的開關 —— 伺服馬達自己知道轉到哪，不用算秒數。' },
      { key: 'ratio', t: '角度跟著變（0～180）', from: '第三節',
        can: '做成指針、遮陽板 —— 讀值越大轉越多。⚠️ 角度只有 0～180，超過就轉不到。' }
    ],
    matrix: [
      { key: 'bar', t: '長條（越大亮越多條）', from: '第二節',
        can: '做成光照表、音量表 —— 一眼看得出多還是少。' },
      { key: 'dot', t: '一個光點跟著跑（位置）', from: '第四節',
        can: '做成選單游標、小遊戲 —— 位置本身就是資訊。' },
      { key: 'icon', t: '過了門檻顯示圖案', from: '第二節',
        can: '做成夜燈提示、提醒牌 —— 一看就懂現在怎麼了。' }
    ]
  };
  function actsOf(out) { return ACTS[out] || []; }
  /* 輸入的原始值 → 這個做法會做出什麼。★ 只有這一個地方在算，畫面照著畫。 */
  function effectOf(inKey, out, act, raw) {
    var k = Math.max(0, Math.min(1, (Number(raw) || 0) / RAW_MAX));
    if (out === 'servo') return act === 'ratio' ? { servo: Math.round(ANG * k) } : { servo: k > 0.5 ? 90 : 0 };
    if (act === 'dot') return { mx: dotRows(Math.round(7 * k), 3) };
    if (act === 'icon') return { mx: (inKey === 'lux' ? k < 0.3 : k > 0.7) ? BULB.slice() : blankRows() };
    return { mx: barRows(Math.trunc(BARS * k)) };
  }
  /* 矩陣一律用 8 個字串表示（# 亮、. 暗）—— 比較、存檔、畫圖都方便 */
  var BULB = ['..####..', '.#....#.', '#......#', '#......#', '.#....#.', '..#..#..', '..####..', '..####..'];
  function blankRows() { return ['........', '........', '........', '........', '........', '........', '........', '........']; }
  function fullRows() { return ['########', '########', '########', '########', '########', '########', '########', '########']; }
  function barRows(n) { var r = '', i; for (i = 0; i < 8; i++) r += i < n ? '#' : '.'; return [r, r, r, r, r, r, r, r]; }
  function dotRows(x, y) { var a = blankRows(); a[y] = a[y].slice(0, x) + '#' + a[y].slice(x + 1); return a; }

  function byKey(list, k) {
    return list.filter(function (x) { return x.key === k; })[0] || null;
  }

  /* 把設計單組成一句「如果…那麼…」。
     ★ 這一句是**整節課的錨**：任務卡、成果發表都回頭指著它。 */
  function planLine(p) {
    if (!p || !p.input || !p.output) return '';
    var i = byKey(INPUTS, p.input), o = byKey(OUTPUTS, p.output);
    if (!i || !o) return '';
    var when = i.t.replace(/（.*/, '') + '讀到的數字 ' +
      (p.dir === 'gt' ? '大於' : '小於') + ' ' + p.value + ' ' + i.unit;
    var tail = !p.els ? '。' : (p.els === ELSE_KEEP ? '（沒有寫否則）。' : '；否則　' + o.t + '就' + p.els + '。');
    return '如果　' + when + '　那麼　' + o.t + '就' + (p.act || '＿＿＿') + tail;
  }
  /* 設計單填完了沒。⚠️ 少一格就不算 —— 半張設計單等於沒有。 */
  function planReady(p) {
    if (!p || !p.scene || !p.input || !p.output || !p.act || !p.els) return false;
    var i = byKey(INPUTS, p.input);
    if (!i) return false;
    return p.value !== '' && isFinite(Number(p.value));
  }
  function sayPlan(p) {
    if (!p.scene) return '先選一個情境（或自己寫一個）。';
    if (!p.input) return '選一個**輸入** —— 系統要靠什麼知道「該動作了」？';
    if (!p.output) return '選一個**輸出** —— 你希望它做什麼給你看？';
    var i = byKey(INPUTS, p.input);
    var ex = i && (i.key === 'joy' ? '搖桿填 700（往右推過 700 才動作）' : '光照填 700（超過 700 就算太亮）');
    if (i && (p.value === '' || !isFinite(Number(p.value))))
      return '⚠️ 那個門檻要填一個**數字** —— 到多少才算「該動作了」？例：' + ex + '。';
    if (i) {
      var n = Number(p.value);
      if (n < i.lo || n > i.hi)
        return '⚠️ 你填了 ' + p.value + '，但' + i.t + '只讀得到 ' + i.lo + '～' + i.hi + ' ' + i.unit +
               '，填在範圍外的話**永遠不會觸發**。改成範圍內的數字，例：' + ex + '。';
    }
    if (!p.act) return '選一個動作 —— 輸出要「怎麼動」？';
    if (!p.els) return '選「否則」要做什麼 —— **條件不成立的時候**，它要變回什麼樣子？';
    return '';
  }


  /* ═══ 第五節：照設計單生成程式、跑模擬（規則同上學期，元件換成伺服／矩陣）═══ */
  /** 讀值 → 0～1 的強度。★ 兩樣輸入都是「越大越強」（光照越亮越大、搖桿越右越大）。 */
  function strength(inKey, raw) {
    var i = byKey(INPUTS, inKey) || INPUTS[0];
    var v = Math.max(i.lo, Math.min(i.hi, Number(raw) || 0));
    return (v - i.lo) / (i.hi - i.lo);
  }
  function condOf(p, raw) {
    var n = Number(raw), t = Number(p.value);
    return p.dir === 'gt' ? n > t : n < t;
  }
  function idleState() { return { servo: 0, mx: blankRows(), tag: 'idle' }; }
  function thenState(p, raw) {
    var k = strength(p.input, raw), s = idleState();
    s.tag = 'then';
    if (p.output === 'servo') {
      s.servo = p.act === '轉到 90 度' ? 90 : (p.act === '轉到 180 度' ? 180 : Math.round(ANG * k));
      return s;
    }
    if (p.act === '顯示燈泡圖案') s.mx = BULB.slice();
    else if (p.act === '長條跟著變（亮幾條）') s.mx = barRows(Math.trunc(BARS * k));
    else s.mx = fullRows();
    return s;
  }
  function elseState(p, prev) {
    if (p.els === ELSE_KEEP) return prev || idleState();          // ★ 不寫否則 ⇒ 什麼都不做（保持剛才的樣子）
    var s = idleState();
    s.tag = 'else';
    if (p.output === 'servo') { s.servo = p.els === '轉到 90 度' ? 90 : 0; return s; }
    if (p.els === '顯示燈泡圖案') s.mx = BULB.slice();
    return s;
  }
  function stepOf(p, raw, prev) {
    return condOf(p, raw) ? thenState(p, raw) : elseState(p, prev || idleState());
  }
  function sameLook(a, b) { return a.servo === b.servo && a.mx.join() === b.mx.join(); }

  /** 照設計生成的程式（積木文字）。每一行 { t, ind, k } —— 動畫靠 k 決定亮哪一行。 */
  function codeOf(p) {
    var i = byKey(INPUTS, p.input) || INPUTS[0], v = i.vname, L = [];
    L.push({ t: '當綠旗被點擊', ind: 0, k: 'hat' });
    L.push({ t: '重複無限次', ind: 0, k: 'loop' });
    L.push({ t: v + ' 設為（' + (p.input === 'joy' ? '讀取搖桿 X 軸' : '讀取光照度') + '）', ind: 1, k: 'read' });
    L.push({ t: '如果 ' + v + ' ' + (p.dir === 'gt' ? '>' : '<') + ' ' + p.value + ' 那麼', ind: 1, k: 'if' });
    if (p.output === 'servo') {
      if (p.act === '角度跟著變（0～180）') {
        L.push({ t: '角度 設為 對應（' + v + '，0→1023 換成 0→180）', ind: 2, k: 'then' });
        L.push({ t: '設定 伺服馬達 角度（角度）', ind: 2, k: 'then' });
      } else L.push({ t: '設定 伺服馬達 角度 ' + (p.act === '轉到 180 度' ? 180 : 90), ind: 2, k: 'then' });
    } else if (p.act === '長條跟著變（亮幾條）') {
      L.push({ t: '格數 設為 對應（' + v + '，0→1023 換成 0→8）', ind: 2, k: 'then' });
      L.push({ t: 'LED 矩陣 畫長條（格數 條）', ind: 2, k: 'then' });
    } else if (p.act === '顯示燈泡圖案') {
      L.push({ t: 'LED 矩陣 顯示圖案「燈泡」', ind: 2, k: 'then' });
    } else L.push({ t: 'LED 矩陣 全部點亮', ind: 2, k: 'then' });
    if (p.els === ELSE_KEEP) {
      L.push({ t: '（沒有寫「否則」—— 條件不成立的時候什麼都不做）', ind: 1, k: 'note' });
    } else {
      L.push({ t: '否則', ind: 1, k: 'else' });
      if (p.output === 'servo') L.push({ t: '設定 伺服馬達 角度 ' + (p.els === '轉到 90 度' ? 90 : 0), ind: 2, k: 'elsedo' });
      else L.push({ t: p.els === '顯示燈泡圖案' ? 'LED 矩陣 顯示圖案「燈泡」' : 'LED 矩陣 全部清除', ind: 2, k: 'elsedo' });
    }
    return L;
  }

  /* ★ 錯誤訊息的範例數字（同上學期：說哪一格、錯在哪、怎麼改、舉例） */
  /* ★ 2026-12-29：範例要跟著「大於／小於」走 —— 選「小於 300」（天黑才亮燈）的人，
       原本看到的範例是「該做：850（中午太陽直射）」，剛好相反，照著填一定不過。 */
  function testEx(inKey, dir) {
    var e = inKey === 'joy' ? { hi: 900, lo: 512 } : { hi: 850, lo: 100 };
    if (inKey === 'joy' && dir === 'lt') return { yes: 100, no: 512 };
    return dir === 'lt' ? { yes: e.lo, no: 800 } : { yes: e.hi, no: inKey === 'joy' ? e.lo : 300 };
  }

  /** 兩個測試點有沒有填對（數字、範圍、不能一樣） */
  /* ★ 老師 2026-12-14：錯誤訊息要**說哪一格、錯在哪、怎麼改、舉個例子** —— 只說「要填數字」學生不知道是哪一格。 */
  function sayTest(p, yes, no) {
    var i = byKey(INPUTS, p.input) || INPUTS[0], u = ' ' + i.unit, ex = testEx(i.key, p.dir);
    var range = '**' + i.lo + '～' + i.hi + u + '**';
    var box = function (x, name, e) {
      var t = String(x == null ? '' : x).trim();
      if (t === '') return '⚠️ 兩個測試點都要填：' + name + '那一格還沒填 —— 填 ' + range + ' 之間的數字，例如 ' + e + '。';
      if (!isFinite(Number(t))) return '⚠️ ' + name + '那一格填的「' + t + '」不是數字 —— 只填數字就好（單位不用打），例如 ' + e + '。';
      if (Number(t) < i.lo || Number(t) > i.hi)
        return '⚠️ ' + name + '那一格填了 ' + t + '，但' + i.t + '只讀得到 ' + range + ' —— 改成範圍內的數字，例如 ' + e + '。';
      return '';
    };
    var bad = box(yes, '「該做」', ex.yes) || box(no, '「不該做」', ex.no);
    if (bad) return bad;
    if (Number(yes) === Number(no))
      return '⚠️ 兩個測試點都是 ' + Number(yes) + u + ' —— 兩個測試點不能一樣：一個是「該做」的時候，一個是「不該做」的時候，' +
             '要挑**不一樣**的情況（例如該做 ' + ex.yes + '、不該做 ' + ex.no + '）。';
    return '';
  }
  /** 跑一輪「不該 → 該 → 回到不該」，回傳 { ok, phases:[{raw, cond, look}], fails:[{code, msg}] } */
  function checkRun(p, yes, no) {
    var i = byKey(INPUTS, p.input) || INPUTS[0], u = ' ' + i.unit, v = i.vname;
    var sym = p.dir === 'gt' ? '>' : '<';
    var s1 = stepOf(p, no, idleState()), s2 = stepOf(p, yes, s1), s3 = stepOf(p, no, s2);
    var fails = [], fix = '', cond = '「' + v + ' ' + sym + ' ' + p.value + '」';
    var Y = Number(yes), N = Number(no), T = Number(p.value);
    if (condOf(p, no))
      fails.push({ code: 'no-cond', msg: '❌ ① 不該做的時候（' + v + ' **' + no + u + '**）：條件' + cond + '**成立了** ⇒ 不該「' + p.act + '」卻做了。' });
    if (!condOf(p, yes))
      fails.push({ code: 'yes-cond', msg: '❌ ② 該做的時候（' + v + ' **' + yes + u + '**）：條件' + cond + '**不成立** ⇒ 該「' + p.act + '」卻沒有做。' });
    if (fails.length) {
      /* ★ 直接算給他看：門檻要落在哪一段、大於還是小於。
         該做的讀值比不該做的小 ⇒「小於」，門檻在 (Y, N]；反過來 ⇒「大於」，門檻在 [N, Y)。 */
      var need = Y < N ? 'lt' : 'gt', dT = function (d) { return d === 'gt' ? '大於' : '小於'; };
      var lo = need === 'lt' ? Y + 1 : N, hi = need === 'lt' ? N : Y - 1;
      if (lo > hi) { lo = Math.min(Y, N); hi = Math.max(Y, N); }
      var span = '**' + lo + '～' + hi + u + '** 之間的數字（例如 ' + Math.round((lo + hi) / 2) + '）';
      if (p.dir !== need)
        fix = '👉 大於／小於選反了：「該做」的 ' + Y + ' 比「不該做」的 ' + N + (need === 'lt' ? ' 小' : ' 大') +
              '，所以要選「**' + dT(need) + '**」（你選的是「' + dT(p.dir) + '」）；門檻填 ' + span + '。';
      else {
        var small = need === 'lt' ? T <= Y : T < N;
        fix = '👉 大於／小於沒選錯，是門檻不在兩個測試點中間：要讓' + cond.replace(String(p.value), '門檻') +
              '在 ' + Y + ' 成立、在 ' + N + ' 不成立，門檻要填 ' + span + ' —— 現在的 ' + p.value + ' **太' + (small ? '小' : '大') + '**了。';
      }
    }
    var o = byKey(OUTPUTS, p.output) || OUTPUTS[0];
    var elsFix = function (notLike) {
      var hit = '';
      o.els.forEach(function (e) {
        if (!hit && e !== ELSE_KEEP && !sameLook(elseState(Object.assign({}, p, { els: e }), idleState()), notLike)) hit = e;
      });
      return hit;
    };
    if (!fails.length && p.els === ELSE_KEEP && !sameLook(s2, idleState())) {
      fails.push({ code: 'no-else', msg: '❌ ③ 回到不該做的時候（' + v + ' **' + no + u + '**），還停在「' + p.act + '」—— 你選了「不寫否則」，做了就**回不去**。' });
      var e1 = elsFix(s2);
      if (e1) fix = '👉 把「否則」改成「**' + e1 + '**」—— 條件不成立的時候，它才會變回來。';
    }
    if (!fails.length && sameLook(thenState(p, yes), p.els === ELSE_KEEP ? idleState() : elseState(p, idleState()))) {
      fails.push({ code: 'same', msg: '❌ 「那麼」（' + p.act + '）和「否則」（' + p.els + '）看起來是**同一件事** —— 條件成不成立都長一樣，看不出差別。' });
      var e2 = elsFix(thenState(p, yes));
      fix = '👉 ' + (e2 ? '把「否則」改成「**' + e2 + '**」，或' : '') + '「那麼」換一個動作 —— 兩邊做的事要**不一樣**。';
    }
    return { ok: !fails.length, fix: fix, phases: [{ raw: Number(no), cond: condOf(p, no), look: s1 },
                                          { raw: Number(yes), cond: condOf(p, yes), look: s2 },
                                          { raw: Number(no), cond: condOf(p, no), look: s3 }], fails: fails };
  }
  /** 兩版設計差在哪（設計日誌自動填「改了什麼」） */
  function diffOf(a, b) {
    var i = byKey(INPUTS, b.input) || INPUTS[0], out = [];
    if (!a) return out;
    if (a.dir !== b.dir) out.push((a.dir === 'gt' ? '大於' : '小於') + ' → ' + (b.dir === 'gt' ? '大於' : '小於'));
    if (String(a.value) !== String(b.value)) out.push('門檻 ' + a.value + ' → ' + b.value + ' ' + i.unit);
    if (a.act !== b.act) out.push('那麼：' + a.act + ' → ' + b.act);
    if (a.els !== b.els) out.push('否則：' + a.els + ' → ' + b.els);
    if (String(a.yes) !== String(b.yes) || String(a.no) !== String(b.no))
      out.push('測試點 ' + a.yes + '／' + a.no + ' → ' + b.yes + '／' + b.no + ' ' + i.unit);
    return out;
  }

  /* ═══ 給 projlab（兩學期共用）的元件畫面與範例 ═════════════════════ */
  function servoSvg(a) {
    var r = (a || 0) * Math.PI / 180, x = 55 + 38 * Math.cos(r), y = 62 - 38 * Math.sin(r);
    return '<svg viewBox="0 0 110 80" style="width:120px;height:88px;display:block;margin:auto">' +
      '<path d="M15 62 A40 40 0 0 1 95 62" fill="none" stroke="#334155" stroke-width="10"/>' +
      '<rect x="35" y="52" width="40" height="22" rx="4" fill="#1d4ed8"/>' +
      '<line x1="55" y1="62" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="#f8fafc" stroke-width="8" stroke-linecap="round"/>' +
      '<circle cx="55" cy="62" r="5" fill="#f8fafc" stroke="#334155"/></svg>';
  }
  function matrixSvg(rows) {
    var out = '';
    for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) {
      var on = rows[y].charAt(x) === '#';
      out += '<circle cx="' + (9 + x * 14) + '" cy="' + (9 + y * 14) + '" r="5" fill="' + (on ? '#ef4444' : '#3f0d0d') + '"/>';
    }
    return '<svg viewBox="0 0 120 120" style="width:120px;height:120px;display:block;margin:auto;background:#111;border-radius:8px">' + out + '</svg>';
  }
  /** 輸出的樣子（look 由 thenState／elseState 算出） */
  function lookHtml(look, outKey) {
    if (outKey === 'servo') return servoSvg(look.servo) + '<div class="pj-read pl-read">伺服馬達 ' + look.servo + ' 度</div>';
    return matrixSvg(look.mx);
  }
  /** 輸入的樣子：光照＝太陽＋亮度條；搖桿＝左右推到哪 */
  function inHtml(raw, inKey) {
    var v = Math.max(0, Math.min(RAW_MAX, Number(raw) || 0)), pct = (v / RAW_MAX * 100).toFixed(1);
    if (inKey === 'joy') {
      return '<div style="width:180px;height:44px;border-radius:22px;background:#1e293b;border:3px solid #475569;position:relative;margin:auto">' +
        '<div style="position:absolute;top:5px;left:calc(' + pct + '% * 0.78 + 4px);width:28px;height:28px;border-radius:50%;background:#94a3b8;border:2px solid #e2e8f0"></div></div>' +
        '<div class="pj-read pl-read">搖桿左右 ' + v + '</div>';
    }
    return '<div style="display:flex;align-items:center;gap:8px;justify-content:center">' +
      '<span style="font-size:30px;opacity:' + (0.25 + 0.75 * v / RAW_MAX).toFixed(2) + '">☀️</span>' +
      '<div style="width:140px;height:12px;border-radius:6px;background:#1e293b;border:1px solid #475569;overflow:hidden">' +
      '<div style="height:100%;width:' + pct + '%;background:linear-gradient(90deg,#a16207,#facc15)"></div></div></div>' +
      '<div class="pj-read pl-read">光照 ' + v + '</div>';
  }
  /** 設計日誌「為什麼」的範例（照輸入換） */
  function whyEx(inKey, first) {
    if (inKey === 'joy') return first ? '例：搖桿推過 700 才算真的想要它動，放開時大約 512 不能算' : '例：上一版門檻 520，搖桿放開也會動';
    return first ? '例：中午太陽直射大約 900，傍晚大約 400，所以門檻設 700' : '例：上一版門檻 950，太陽很大了還不會轉';
  }
  /** 測試點旁邊的提示（該做／不該做的時候大概是什麼情況） */
  function testHint(inKey, dir) {
    if (dir === 'lt') return inKey === 'joy' ? { yes: '把搖桿往左推到底', no: '放開搖桿' } : { yes: '天黑、關燈的時候', no: '白天很亮的時候' };
    return inKey === 'joy' ? { yes: '把搖桿往右推到底', no: '放開搖桿' } : { yes: '中午太陽直射', no: '陰天或傍晚' };
  }
  /** 成果發表三句的範例（換成這學期的元件） */
  /* AI 助教的建議：上學期那一句寫的是「人站在哪裡、幾公分」（超音波），下學期換成光照和搖桿 */
  var AI_TIP = {
    '門檻的理由講得出來': '⚠️ 第二句：**門檻的理由要和情境對得起來**。\n' +
      '★ 講「什麼時候讀到多少」（例如中午大約 900、關燈後大約 100），所以門檻才設在中間 —— 不要只寫「因為比較好」。'
  };
  var SHOW_PH = {
    problem: '例：中午太陽直射進教室，投影片都看不清楚',
    why: '例：中午直射大約 900、陰天大約 400，設 700 才不會陰天也拉上',
    trouble: '例：第一版門檻 950，太陽很大了窗簾還不會轉',
    fix: '例：把門檻改成 700，再跑一次模擬',
    learn: '例：門檻要看「真的會讀到多少」，不能隨便填'
  };
  /* 寫到**另一個**元件的名稱就提醒（同上學期，提醒但不擋）。⚠️ 「燈」「亮」太常見，不抓。 */
  var OTHER_WORDS = {
    lux: ['搖桿', '推到'], joy: ['光照', '太陽', '天色'],
    servo: ['矩陣', '長條', '圖案', '燈泡'], matrix: ['伺服', '角度', '轉到', '幾度']
  };

  /* ═══ 畫面 ═══════════════════════════════════════════ */
  var CSS = '' +
  '.pl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:9px}' +
  '.pl-card{text-align:left;padding:12px 13px;border:2px solid #e2e8f0;border-radius:14px;' +
    'background:#fff;cursor:pointer;font-size:14px;font-weight:800;line-height:1.6}' +
  '.pl-card:hover{border-color:#7c3aed;background:#f5f3ff}' +
  '.pl-card.on{border-color:#7c3aed;background:#f5f3ff;box-shadow:0 0 0 3px #ede9fe}' +
  '.pl-card b{display:block;font-size:15px;color:#0f172a;margin-bottom:2px}' +
  '.pl-card span{display:block;font-size:12px;color:#64748b;font-weight:700}' +
  '.pl-tag{display:inline-block;font-size:11px;font-weight:900;color:#7c3aed;' +
    'background:#ede9fe;border-radius:6px;padding:1px 6px;margin-top:4px}' +
  '.pl-line{background:#0f172a;color:#e2e8f0;border-radius:14px;padding:14px 16px;' +
    'font-weight:900;font-size:15px;line-height:1.9;margin:12px 0}' +
  '.pl-line em{color:#fbbf24;font-style:normal}' +
  '.pl-in{font-size:16px;font-weight:900;padding:8px 11px;border:2px solid #cbd5e1;' +
    'border-radius:10px;width:100px;text-align:center}' +
  '.pl-txt{width:100%;font-size:15px;font-weight:800;padding:10px 12px;' +
    'border:2px solid #cbd5e1;border-radius:12px;box-sizing:border-box}' +
  '.pl-row{display:flex;flex-wrap:wrap;gap:9px;align-items:center;margin:10px 0;' +
    'font-weight:900;font-size:15px}' +
  '.pl-chip{padding:8px 12px;border:2px solid #e2e8f0;border-radius:12px;background:#fff;' +
    'font-weight:900;font-size:14px;cursor:pointer;text-align:left;line-height:1.5}' +
  '.pl-chip:hover{border-color:#7c3aed}' +
  '.pl-chip.on{border-color:#7c3aed;background:#f5f3ff;box-shadow:0 0 0 3px #ede9fe}' +
  '.pl-chip span{display:block;font-size:11px;color:#64748b;font-weight:800}' +
  '.pl-sel{font-size:14px;font-weight:900;padding:8px 10px;border:2px solid #cbd5e1;' +
    'border-radius:10px}' +
  '.pl-io{margin:8px 0}' +
  '.pl-io-h{font-size:12px;font-weight:900;color:#7c3aed;margin-bottom:4px}' +
  '.pl-arrow{text-align:center;font-size:13px;font-weight:900;color:#94a3b8;margin:2px 0}' +
  '.pl-dialbox{background:#f8fafc;border:2px solid #e2e8f0;border-radius:14px;padding:6px}' +
  '.pl-dial{width:104px}' +
  '.pl-stage{background:#0f172a;border-radius:14px;padding:16px;margin:10px 0;' +
    'display:flex;flex-direction:column;align-items:center;gap:10px}' +
  '.pl-strip{display:flex;gap:5px;justify-content:center}' +
  '.pl-led{width:28px;height:28px;border-radius:50%;border:2px solid #334155}' +
  '.pl-io .pl-read{color:#334155}.pl-stage .pl-read{color:#e2e8f0}' +
  '.pl-read{color:#e2e8f0;font-weight:900;font-size:15px;text-align:center}' +
  '.pl-read span{display:block;font-size:12px;color:#94a3b8;font-weight:800}' +
  '.pl-tip{background:#fffbeb;border:2px solid #fcd34d;border-radius:12px;padding:11px 13px;' +
    'font-weight:800;font-size:14px;color:#78350f;line-height:1.8;margin-top:8px}' +
  /* ★ 老師 2026-12-01：「設計單有進度提示嗎?」—— 原本只有 4 條沒有字的細條。
       ⇒ 每一格寫出步驟名稱、做完打勾、現在這一步亮起來，旁邊寫「第 n／4 步」。 */
  '.pl-prog{display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:13px;font-weight:900;color:#5b21b6}' +
  '.pl-dots{display:flex;gap:6px;margin-bottom:14px}' +
  '.pl-dot{flex:1;min-width:0;border-radius:10px;background:#f1f5f9;border:2px solid #e2e8f0;color:#94a3b8;' +
    'font-size:12px;font-weight:900;text-align:center;padding:5px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
  '.pl-dot.on{background:#f5f3ff;border-color:#7c3aed;color:#5b21b6}' +
  '.pl-dot.ok{background:#ecfdf5;border-color:#10b981;color:#047857}' +
  /* 第一步：四種配法的打勾表；第四步：還差什麼 */
  '.pl-tried{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:4px 0 10px}' +
  '.pl-try{border:2px dashed #cbd5e1;border-radius:10px;padding:6px 9px;font-size:13px;font-weight:800;color:#64748b;background:#fff}' +
  '.pl-try.ok{border-style:solid;border-color:#10b981;background:#ecfdf5;color:#047857}' +
  '.pl-try.now{box-shadow:0 0 0 3px rgba(124,58,237,.25)}' +
  '.pl-need{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0}' +
  '.pl-need span{border:2px dashed #cbd5e1;border-radius:999px;padding:3px 10px;font-size:13px;font-weight:800;color:#64748b;background:#fff}' +
  '.pl-need span.ok{border-style:solid;border-color:#10b981;background:#ecfdf5;color:#047857}';

  function ensureCss() {
    LK().ensureCss();
    if (document.getElementById('planlab-css')) return;
    var st = document.createElement('style');
    st.id = 'planlab-css'; st.textContent = CSS;
    document.head.appendChild(st);
  }

  function mount(el, opts) {
    opts = opts || {};
    ensureCss();
    var esc = LK().esc, md = LK().md;
    var node = 1, tries = 0;
    /* ① 複習盤的狀態。⚠️ tried 記「哪幾種組合親手試過」。 */
    var mx = { input: 'lux', output: 'servo', act: 'set', raw: 600, tried: {} };
    /* ★ 帶著上次的設計單回來（改主意很正常，不必從頭選）。 */
    var p = Object.assign({ scene: '', input: '', output: '', act: '', els: '',
                            value: '', dir: 'lt' }, opts.plan || {});

    var STEP_NAMES = ['複習四樣', '想問題', '選輸入輸出', '如果…那麼…否則'];
    function dots(finished) {
      var at = finished ? 5 : node;
      return '<div class="pl-prog">📝 設計單　' + (finished ? '✅ 4 步都完成' : '第 ' + node + '／4 步') + '</div>' +
        '<div class="pl-dots">' + [1, 2, 3, 4].map(function (i) {
          return '<div class="pl-dot ' + (at > i ? 'ok' : (at === i ? 'on' : '')) + '">' +
            (at > i ? '✅ ' : '') + i + '. ' + STEP_NAMES[i - 1] + '</div>';
        }).join('') + '</div>';
    }
    /* ① 四種配法：哪幾種試過（原本只寫「已試 n／4」，學生不知道還差哪一種） */
    function triedHtml() {
      var cells = [];
      INPUTS.forEach(function (i) {
        OUTPUTS.forEach(function (o) {
          var k = i.key + '|' + o.key, done = !!mx.tried[k], now = mx.input === i.key && mx.output === o.key;
          cells.push('<div class="pl-try' + (done ? ' ok' : '') + (now ? ' now' : '') + '">' + (done ? '✅ ' : '⬜ ') +
            esc(i.t.replace(/（.*/, '')) + ' ＋ ' + esc(o.t) + (now ? '　← 現在' : '') + '</div>');
        });
      });
      return cells.join('');
    }
    /* ④ 還差什麼（邊填邊亮） */
    function needHtml() {
      var i = byKey(INPUTS, p.input), n = Number(p.value);
      var numOk = String(p.value).trim() !== '' && isFinite(n) && n >= i.lo && n <= i.hi;
      return [['大於／小於', !!p.dir], ['數字（' + i.lo + '～' + i.hi + '）', numOk], ['那麼要做什麼', !!p.act], ['否則要做什麼', !!p.els]].map(function (x) {
        return '<span class="' + (x[1] ? 'ok' : '') + '">' + (x[1] ? '✅ ' : '⬜ ') + x[0] + '</span>';
      }).join('');
    }
    /* 輸入的樣子（光照＝太陽與亮度條；搖桿＝左右推到哪）—— 跟著下面的滑桿動 */
    function inStage() { return inHtml(mx.raw, mx.input); }

    /* ① 元件複習盤 */
    function mixStage() {
      var e = effectOf(mx.input, mx.output, mx.act, mx.raw);
      if (mx.output === 'servo') {
        return '<div class="pl-stage">' + servoSvg(e.servo) +
          '<div class="pl-read"><b>角度 ' + e.servo + ' 度</b><span>範圍 0 ～ ' + ANG + ' 度</span></div></div>';
      }
      var lit = 0; e.mx.forEach(function (r) { lit += r.split('#').length - 1; });
      return '<div class="pl-stage">' + matrixSvg(e.mx) + '<div class="pl-read">' +
        (mx.act === 'bar' ? '亮 ' + (lit / 8) + ' 條' : mx.act === 'dot' ? '光點在 x＝' + e.mx[3].indexOf('#') : (lit ? '顯示燈泡圖案' : '不顯示')) +
        '</div></div>';
    }
    function mixHtml() {
      var ins = PLIN(), a = actsOf(mx.output);
      var act = a.filter(function (x) { return x.key === mx.act; })[0] || a[0];
      var n = Object.keys(mx.tried).length;
      return '<div class="pl-row">🔁 <b>第一步：先複習 —— 學過的就這四樣</b></div>' +
        '<div style="font-size:14px;color:#475569;font-weight:700;margin-bottom:10px">' +
        '★ 挑一個<b>輸入</b>配一個<b>輸出</b>，拉拉看下面的滑桿。<br>' +
        '⚠️ <b>四種配法都要試過</b>（已試 <span id="pl-cnt">' + n + '</span>／4）—— ' +
        '知道每一樣能做什麼，等一下才想得出題目。</div>' +
        '<div class="pl-tried" id="pl-tried">' + triedHtml() + '</div>' +
        '<div class="pl-row">輸入：' + ins.map(function (i) {
          return '<button class="pl-chip' + (mx.input === i.key ? ' on' : '') +
            '" data-mi="' + i.key + '">' + esc(i.t.replace(/（.*/, '')) +
            '<span>' + esc(i.gives) + '</span></button>';
        }).join('') + '</div>' +
        '<div class="pl-row">輸出：' + OUTPUTS.map(function (o) {
          return '<button class="pl-chip' + (mx.output === o.key ? ' on' : '') +
            '" data-mo="' + o.key + '">' + esc(o.t) +
            '<span>' + esc(o.from) + '用過</span></button>';
        }).join('') + '</div>' +
        '<div class="pl-row">做法：<select class="pl-sel" id="pl-mact">' +
          a.map(function (x) {
            return '<option value="' + x.key + '"' + (mx.act === x.key ? ' selected' : '') +
              '>' + esc(x.t) + '</option>';
          }).join('') + '</select></div>' +
        '<div class="pl-io">' +
          '<div class="pl-io-h">輸入：' + esc((byKey(INPUTS, mx.input) || {}).t) + '</div>' +
          '<div id="pl-instage">' + inStage() + '</div>' +
        '</div>' +
        '<div class="pl-arrow">↓　換算　↓</div>' +
        '<div class="pl-io">' +
          '<div class="pl-io-h">輸出：' + esc((byKey(OUTPUTS, mx.output) || {}).t) + '</div>' +
          '<div id="pl-mstage">' + mixStage() + '</div>' +
        '</div>' +
        '<div class="pl-row"><label style="min-width:64px">' +
          (mx.input === 'joy' ? '搖桿' : '光照') + '</label>' +
          '<input type="range" id="pl-mraw" style="flex:1" min="0" max="' + RAW_MAX + '"' +
            ' value="' + mx.raw + '"><b id="pl-mval" style="min-width:74px;text-align:right">' +
            mx.raw + '</b></div>' +
        '<div class="pl-tip">💡 <b>' + esc(act.t) + '</b>（' + esc(act.from) + '）<br>' +
          esc(act.can) + '</div>' +
        '<div class="pl-row" style="justify-content:center;margin-top:14px">' +
          '<button class="dl-go" id="pl-n0"' + (n < 4 ? ' style="background:#94a3b8"' : '') +
          '>' + (n < 4 ? '還有 ' + (4 - n) + ' 種沒試過' : '四種都試過了，下一步') +
          '</button></div>';
    }
    function PLIN() { return INPUTS; }
    /* ⚠️ 拉滑桿時只換舞台那一塊 —— 整頁重畫會讓滑桿失焦。 */
    function mixPaint() {
      var st = el.querySelector('#pl-mstage');
      if (st) st.innerHTML = mixStage();
      /* ⚠️⚠️ 旋鈕**不可以重畫** —— 那就是正在被拖的 SVG，
         一換掉監聽器就沒了，變成「滑鼠只能點第一下」（第三節踩過）。
         ⇒ 旋鈕只改指針的 transform；距離舞台才整塊換。 */
      var ins = el.querySelector('#pl-instage');
      if (ins) ins.innerHTML = inStage();
      /* ★ 拉滑桿也算試過 ⇒ 打勾表、計數、按鈕跟著更新（只換那幾塊，不整頁重畫） */
      var tr = el.querySelector('#pl-tried'), cnt = el.querySelector('#pl-cnt'), nb = el.querySelector('#pl-n0');
      var nn = Object.keys(mx.tried).length;
      if (tr) tr.innerHTML = triedHtml();
      if (cnt) cnt.textContent = nn;
      if (nb) { nb.textContent = nn < 4 ? '還有 ' + (4 - nn) + ' 種沒試過' : '四種都試過了，下一步'; nb.style.background = nn < 4 ? '#94a3b8' : ''; }
      var b = el.querySelector('#pl-mval');
      if (b) b.textContent = mx.raw;
      var sl = el.querySelector('#pl-mraw');
      if (sl && Number(sl.value) !== mx.raw) sl.value = mx.raw;
    }
    function markTried() { mx.tried[mx.input + '|' + mx.output] = 1; }

    function preview() {
      var line = planLine(p);
      return '<div class="pl-line">' +
        (p.scene ? '🎯 <em>' + esc(p.scene) + '</em><br>' : '') +
        (line ? esc(line) : '<span style="color:#64748b">選好之後，這一句會自動長出來</span>') +
        '</div>';
    }

    function view(msg, cls) {
      var body;
      if (node === 1) {
        body = mixHtml();
      } else if (node === 2) {
        body =
          '<div class="pl-row">📋 <b>第二步：你想解決什麼問題？</b></div>' +
          '<div style="font-size:14px;color:#475569;font-weight:700;margin-bottom:10px">' +
          '⚠️ 先想「誰會用、什麼時候用」，不要先想程式怎麼寫。</div>' +
          '<div class="pl-grid">' +
            SCENES.map(function (s) {
              return '<button class="pl-card' + (p.scene === s.t ? ' on' : '') +
                '" data-scene="' + esc(s.t) + '"><b>' + esc(s.t) + '</b>' +
                '<span>' + esc(s.d) + '</span></button>';
            }).join('') +
          '</div>' +
          '<div class="pl-row" style="margin-top:12px">或自己寫一個：</div>' +
          '<input class="pl-txt" id="pl-own" maxlength="40" ' +
            'placeholder="例：陽台植物缺水提醒燈" value="' +
            (SCENES.some(function (s) { return s.t === p.scene; }) ? '' : esc(p.scene)) + '">' +
          '<div class="pl-row" style="justify-content:center;margin-top:14px">' +
            '<button class="dl-go" id="pl-n1">下一步</button></div>';
      } else if (node === 3) {
        body =
          preview() +
          '<div class="pl-row">🔌 <b>第三步：選 1 個輸入</b>　（系統靠什麼知道該動作了？）</div>' +
          '<div class="pl-grid">' +
            INPUTS.map(function (i) {
              return '<button class="pl-card' + (p.input === i.key ? ' on' : '') +
                '" data-in="' + i.key + '"><b>' + esc(i.t) + '</b>' +
                '<span>給你：' + esc(i.gives) + '</span>' +
                '<span>' + esc(i.mode) + '</span>' +
                '<span class="pl-tag">' + esc(i.from) + '用過</span></button>';
            }).join('') +
          '</div>' +
          '<div class="pl-row" style="margin-top:14px">💡 <b>再選 1 個輸出</b>　（你要它做什麼給你看？）</div>' +
          '<div class="pl-grid">' +
            OUTPUTS.map(function (o) {
              return '<button class="pl-card' + (p.output === o.key ? ' on' : '') +
                '" data-out="' + o.key + '"><b>' + esc(o.t) + '</b>' +
                '<span class="pl-tag">' + esc(o.from) + '用過</span></button>';
            }).join('') +
          '</div>' +
          (sceneFit(p) ? '<div class="pl-fit" style="margin-top:12px;padding:8px 12px;border-radius:10px;background:#fffbeb;' +
            'border:1px solid #fcd34d;color:#92400e;font-weight:700;font-size:14px;line-height:1.7">' + esc(sceneFit(p)) + '</div>' : '') +
          '<div class="pl-row" style="justify-content:center;margin-top:14px">' +
            '<button class="dl-go" id="pl-b2" style="background:#94a3b8">上一步</button>' +
            '<button class="dl-go" id="pl-n2">下一步</button></div>';
      } else {
        var i = byKey(INPUTS, p.input), o = byKey(OUTPUTS, p.output);
        body =
          preview() +
          '<div class="pl-row">🧩 <b>第四步：把「如果…那麼…否則…」補完整</b></div>' +
          '<div class="pl-row">如果　' + esc(i.t.replace(/（.*/, '')) +
            '　<select class="pl-in" id="pl-dir" style="width:88px">' +
              '<option value="lt"' + (p.dir === 'lt' ? ' selected' : '') + '>小於</option>' +
              '<option value="gt"' + (p.dir === 'gt' ? ' selected' : '') + '>大於</option>' +
            '</select>　<input class="pl-in" id="pl-val" placeholder="?" value="' +
              esc(String(p.value)) + '">　' + esc(i.unit) +
            '<span style="font-size:13px;color:#64748b;font-weight:700">' +
              '（' + esc(i.hint) + '，' + i.lo + '～' + i.hi + '）</span>' +
          '</div>' +
          '<div class="pl-row">那麼　' + esc(o.t) + '就' +
            '　<select class="pl-in" id="pl-act" style="width:auto;min-width:170px">' +
              '<option value="">選一個…</option>' +
              o.acts.map(function (a) {
                return '<option' + (p.act === a ? ' selected' : '') + '>' + esc(a) + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="pl-row">否則　' + esc(o.t) + '就' +
            '　<select class="pl-in" id="pl-els" style="width:auto;min-width:170px">' +
              '<option value="">選一個…</option>' +
              o.els.map(function (a) {
                return '<option' + (p.els === a ? ' selected' : '') + '>' + esc(a) + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="pl-need" id="pl-need">' + needHtml() + '</div>' +
          '<div class="pl-row" style="justify-content:center;margin-top:14px">' +
            '<button class="dl-go" id="pl-b3" style="background:#94a3b8">上一步</button>' +
            '<button class="dl-go" id="pl-done">完成設計單</button></div>';
      }
      el.innerHTML = '<div class="dl-wrap">' + dots() + body +
        (msg ? '<div class="dl-msg ' + (cls || 'bad') + '">' + md(msg) + '</div>' : '') + '</div>';
      bind();
    }

    function grab() {
      var v = el.querySelector('#pl-val'); if (v) p.value = v.value.trim();
      var d = el.querySelector('#pl-dir'); if (d) p.dir = d.value;
      var a = el.querySelector('#pl-act'); if (a) p.act = a.value;
      var e2 = el.querySelector('#pl-els'); if (e2) p.els = e2.value;
      var own = el.querySelector('#pl-own');
      if (own && own.value.trim()) p.scene = own.value.trim();
    }

    function bind() {
      /* ── ① 複習盤 ── */
      el.querySelectorAll('[data-mi]').forEach(function (b) {
        b.addEventListener('click', function () {
          mx.input = b.getAttribute('data-mi');
          /* ⚠️ 旋鈕預設不要停在正中間 —— 配馬達的時候正中間剛好是
             「停」，學生一切過去看到不會動，會以為壞掉。
             ⇒ 預設偏右（正轉），讓他先看到會動，再自己往左轉發現反轉。 */
          mx.raw = mx.input === 'lux' ? 600 : 800;
          /* ⚠️ 這裡**不需要**把做法重設。
             第一版加了一段「舊的 key 可能不在新清單裡」的守衛 ——
             但兩組做法用的是同一組 key（onoff／ratio），
             那個條件**永遠不會成立**（突變測試把它刪掉，測試照樣綠）。
             ★ 補償一個不存在的問題，比原本的問題更難查。
             ⇒ 留著 mx.act 反而更好：同樣選「依比例」，
               切到超音波範圍就自動變成 0～250、標題也跟著換 ——
               那正好是第三節「只往一邊轉的話下限 0 才對」那個對照。 */
          markTried(); view('', '');
        });
      });
      el.querySelectorAll('[data-mo]').forEach(function (b) {
        b.addEventListener('click', function () {
          mx.output = b.getAttribute('data-mo');
          mx.act = actsOf(mx.output)[0].key;
          markTried(); view('', '');
        });
      });
      var ma = el.querySelector('#pl-mact');
      if (ma) ma.addEventListener('change', function () { mx.act = ma.value; view('', ''); });
      var mr = el.querySelector('#pl-mraw');
      if (mr) mr.addEventListener('input', function () {
        mx.raw = Number(mr.value); markTried(); mixPaint();
      });
      var n0 = el.querySelector('#pl-n0');
      if (n0) n0.addEventListener('click', function () {
        if (Object.keys(mx.tried).length < 4)
          return view('⚠️ 還有配法沒試過 —— **四種都拉一次**，' +
                      '不然等一下想題目的時候會忘記某一樣能做什麼。', 'bad');
        node = 2; view('', '');
      });
      el.querySelectorAll('[data-scene]').forEach(function (b) {
        b.addEventListener('click', function () {
          p.scene = b.getAttribute('data-scene'); view('', '');
        });
      });
      el.querySelectorAll('[data-in]').forEach(function (b) {
        b.addEventListener('click', function () {
          grab();
          /* 換了輸入 → 觸發條件要重選（數字型和按鈕型問的不是同一件事）。 */
          if (p.input !== b.getAttribute('data-in')) p.value = '';
          p.input = b.getAttribute('data-in');
          var i = byKey(INPUTS, p.input);
          if (i && p.value === '') p.value = String(i.def);
          view('', '');
        });
      });
      el.querySelectorAll('[data-out]').forEach(function (b) {
        b.addEventListener('click', function () {
          grab();
          if (p.output !== b.getAttribute('data-out')) { p.act = ''; p.els = ''; }
          p.output = b.getAttribute('data-out');
          view('', '');
        });
      });
      var n1 = el.querySelector('#pl-n1');
      if (n1) n1.addEventListener('click', function () {
        grab();
        if (!p.scene) return view('先選一個情境，或在下面自己寫一個。', 'bad');
        node = 3; view('', '');
      });
      var n2 = el.querySelector('#pl-n2');
      if (n2) n2.addEventListener('click', function () {
        grab();
        if (!p.input || !p.output) return view(sayPlan(p), 'bad');
        node = 4; view('', '');
      });
      var b2 = el.querySelector('#pl-b2');
      if (b2) b2.addEventListener('click', function () { grab(); node = 2; view('', ''); });
      var b3 = el.querySelector('#pl-b3');
      if (b3) b3.addEventListener('click', function () { grab(); node = 3; view('', ''); });
      var dn = el.querySelector('#pl-done');
      if (dn) dn.addEventListener('click', doDone);
      var ta = el.querySelector('#pl-own');
      if (ta) ta.addEventListener('input', function () { p.scene = ta.value.trim() || p.scene; });
      /* ④ 邊填邊更新「還差什麼」（只換那一塊，輸入框不會失焦） */
      ['#pl-val', '#pl-dir', '#pl-act', '#pl-els'].forEach(function (id) {
        var f = el.querySelector(id);
        if (f) f.addEventListener(id === '#pl-val' ? 'input' : 'change', function () {
          grab();
          var nd = el.querySelector('#pl-need'); if (nd) nd.innerHTML = needHtml();
          var pv = el.querySelector('.pl-line'); if (pv) pv.outerHTML = preview();     // 上面那一句也跟著變
        });
      });
    }

    function doDone() {
      tries++;
      grab();
      if (!planReady(p)) return view(sayPlan(p), 'bad');
      var i = byKey(INPUTS, p.input);
      var n = Number(p.value);
      if (n < i.lo || n > i.hi) return view(sayPlan(p), 'bad');
      el.innerHTML = '<div class="dl-wrap">' + dots(true) +
        '<div class="pl-line">🎯 <em>' + esc(p.scene) + '</em><br>' + esc(planLine(p)) + '</div>' +
        '<div class="dl-msg good">' + md(
          '🎉 設計單完成 —— 下面的 **🧪 模擬測試** 開了。\n' +
          '★ 不用寫程式：系統會照這一句生成程式、跑給你看，你只要判斷它做得對不對、再改設計。\n' +
          '★ 改主意很正常，隨時可以回來按「再玩一次」改設計單。'
        ).replace(/\n/g, '<br>') + '</div></div>';
      if (typeof opts.onDone === 'function') opts.onDone({ tries: tries, plan: p });
    }

    view('', '');
    return { node: function () { return node; }, plan: function () { return p; },
             setRaw: function (v) { mx.raw = v; markTried(); mixPaint(); },
             tries: function () { return tries; },
             set: function (k, v) { p[k] = v; view('', ''); },
             go: function (n) { node = n; view('', ''); } };
  }

  global.PLANLAB = {
    TERM: '11502',
    SCENES: SCENES, INPUTS: INPUTS, OUTPUTS: OUTPUTS, ACTS: ACTS, RAW_MAX: RAW_MAX, BULB: BULB,
    ELSE_KEEP: ELSE_KEEP, codeOf: codeOf, stepOf: stepOf, condOf: condOf, idleState: idleState,
    thenState: thenState, elseState: elseState, sameLook: sameLook,
    checkRun: checkRun, sayTest: sayTest, diffOf: diffOf, sceneFit: sceneFit, testEx: testEx,
    actsOf: actsOf, effectOf: effectOf,
    lookHtml: lookHtml, inHtml: inHtml, whyEx: whyEx, testHint: testHint, AI_TIP: AI_TIP, SHOW_PH: SHOW_PH, OTHER_WORDS: OTHER_WORDS,
    byKey: byKey, planLine: planLine, planReady: planReady, sayPlan: sayPlan,
    mount: mount
  };

})(window);
