/* =====================================================================
   第五節「自己的專案」— 專題設計單（進場券）
   ---------------------------------------------------------------------
   ★ 老師 2026-08-25：第五節是設計一個自己的專案，分層任務卡，
     每組都從基礎關開始。主題「從情境清單選一個再自訂」。

   ⚠️ 這一節和前四節最大的不同：**電腦看不到學生的硬體**。
      所以這裡不判定「做出來了沒」，只負責一件事 ——
      逼他在動手之前**把要做什麼講清楚**。
      ★ 專題課最常見的卡關不是不會寫程式，是「還沒想好要做什麼」。

   四個節點：
     ① ★ 先複習：學過的四樣怎麼配（老師 2026-08-25：
        「這一段應該在最開始的地方，提示學生目前學過了這四個，
          可以相互組合，例如點選超音波配燈號順序等等，
          讓學生先花一點時間複習元件」）
     ② 選一個情境（可以自訂）
     ③ 選 1 個輸入 ＋ 1 個輸出
     ④ 把「如果…那麼…」補完整（觸發條件 ＋ 輸出動作）

   ⚠️⚠️ 元件清單只放**前四節真的用過**的那四樣（老師 2026-08-25 更正：
      超音波、可變電阻、RGB 燈條、直流馬達）。憑空多寫一個教具上沒有的，
      學生會找半天，而且那種錯只有上機才會發現。
   ===================================================================== */
(function (global) {
  'use strict';

  function LK() {
    if (!global.LABKIT) throw new Error('planlab 需要 shared/labkit.js（請先載入它）');
    return global.LABKIT;
  }

  /* ── ① 情境清單 ────────────────────────────────────── */
  /* ⚠️ 每一個情境都要**只用那四樣做得出來**（超音波、旋鈕、燈條、馬達）。
     ★ 原本有「衣櫃感應燈：門一打開就亮」—— 那需要門磁或按鈕，教具上沒有。
       說明改成用距離偵測，不然學生照著做會卡在找不到零件。 */
  var SCENES = [
    { key: 'hall',  t: '玄關迎賓燈',   d: '有人走近就亮，離開一會兒自己熄掉' },
    { key: 'desk',  t: '書桌護眼燈',   d: '坐太近就變色提醒，坐好了才恢復' },
    { key: 'closet', t: '衣櫃感應燈',  d: '手伸進去（距離變近）就亮，拿開就暗' },
    { key: 'fan',   t: '房間自動電扇', d: '旋鈕調風速；或人靠近才吹' },
    { key: 'park',  t: '停車距離指示', d: '越靠近亮的顆數越多，太近就整條變紅' },
    { key: 'water', t: '洗手感應計時', d: '手伸過來就亮，燈跑完一圈代表洗夠久了' },
    { key: 'stair', t: '樓梯夜燈',     d: '有人經過才亮，一顆一顆跟著走' },
    { key: 'focus', t: '專注計時燈',   d: '旋鈕設定時間，燈條慢慢跑完就提醒' }
  ];
  /* ★ 老師 2026-12-14：「選了 A，回答 B 也行？」⇒ **提醒但不擋**（老師選的）。
       每個情境「通常」配哪個輸入／輸出；選得不一樣只跳一句提醒 —— 換個配法也可能是好點子，
       但成果發表第一句就要講得出為什麼。自己寫的情境不檢查（不知道它該配什麼）。 */
  var SCENE_FIT = {
    hall: { in: ['us'], out: ['strip'] }, desk: { in: ['us'], out: ['strip'] },
    closet: { in: ['us'], out: ['strip'] }, park: { in: ['us'], out: ['strip'] },
    water: { in: ['us'], out: ['strip'] }, stair: { in: ['us'], out: ['strip'] },
    fan: { in: ['us', 'pot'], out: ['moto'] }, focus: { in: ['pot'], out: ['strip'] }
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

  /* ── ② 輸入／輸出 ───────────────────────────────────
     ★ 只列前四節用過的。⚠️ 每一個都標出「它給你什麼數字」——
        專題課最容易卡在「我不知道這個能拿來幹嘛」。 */
  /* ⚠️⚠️ 老師 2026-08-25 更正：「只有四個喔」——
     前四節用過的就是**超音波、可變電阻、RGB 燈條、直流馬達**。
     ★ 第一版多列了「按鈕」和「單顆 LED」—— 教具上沒有，
       學生照著設計單去找零件會找半天，而且那種錯只有上機才會發現。 */
  var INPUTS = [
    /* ★ 2026-12-02：mode／vname／yesAt／noAt 給第五節「模擬測試」用 ——
         原本第五節那一頁「自動／手動兩種模式」的對照，縮成選輸入時的一句提示（老師選的）。 */
    { key: 'us',  t: '超音波距離感測器', gives: '距離幾公分（數字）',
      from: '第一、二節', unit: '公分', hint: '越近數字越小',
      def: 15, lo: 2, hi: 200,
      mode: '自動：人一靠近就動作，不用動手', vname: '距離',
      yesAt: '人（或手）離感測器大約', noAt: '人離感測器大約' },
    { key: 'pot', t: '可變電阻（旋鈕）', gives: '轉到幾 %（數字）',
      from: '第三、四節', unit: '%', hint: '最左 0、最右 100',
      def: 50, lo: 0, hi: 100,
      mode: '手動：轉多少就做多少，自己控制', vname: '旋鈕',
      yesAt: '旋鈕轉到大約', noAt: '旋鈕轉到大約' }
  ];
  /* ★ 老師 2026-12-02：第五節改成「純設計單，不寫程式，配對後直接生成模擬程式與動畫」，
       規模 1 個輸入＋1 個輸出 ⇒ 第四步多一格「否則」。
     ⚠️ 「不寫否則」**刻意留著當選項** —— 選了它，模擬測試會看到「做了就回不去」，
        那正是第一節那一課；讓學生自己撞到，比我們直接拿掉更有用。 */
  var ELSE_KEEP = '不寫否則（維持剛才的樣子）';
  var OUTPUTS = [
    { key: 'strip', t: 'RGB 全彩燈條', from: '第二、四節',
      acts: ['整條亮起指定顏色', '只亮其中一顆（位置會跑）', '顏色跟著變'],
      els: ['整條熄掉', '整條亮起綠色', ELSE_KEEP] },
    { key: 'moto',  t: '直流馬達', from: '第三節',
      acts: ['開始轉動', '停下來', '依比例調整轉速'],
      els: ['停下來', '開始轉動', ELSE_KEEP] }
  ];

  /* ── ① 元件複習盤 ─────────────────────────────────
     ★ 老師 2026-08-25：「這一段應該在最開始的地方，提示學生
       目前學過了這四個，可以相互組合，例如點選超音波配燈號順序等等，
       讓學生先花一點時間複習元件」。
     ⚠️ 所以這一關**不出題、不判對錯** —— 只要求「四種組合都親手試過」。
        專題課的卡關多半是「我不知道這兩樣湊起來能幹嘛」，
        講一遍沒有用，要自己拉滑桿看它動。
     ★ 轉速用 −250～250（第三節那一組）—— 不可以自己發明百分比。 */
  var SPD = 250, LEDS = 8, HUE_MAX = 359;
  var ACTS = {
    strip: [
      { key: 'seq',  t: '燈號順序（只亮一顆，位置會跑）', from: '第二節',
        can: '做成停車距離指示、樓梯夜燈 —— 位置本身就是資訊。' },
      { key: 'bar',  t: '長條（越大亮越多顆）', from: '第二節',
        can: '做成電量、音量、距離的「條」—— 一眼看得出多還是少。' },
      { key: 'hue',  t: '整條變色（走完色環）', from: '第四節',
        can: '做成氣氛燈、狀態燈 —— 綠色安全、紅色警告。' }
    ],
    /* ⚠️⚠️ 老師 2026-08-25：「可變電阻配直流馬達沒有反轉? 往左反轉不是前面課程?」
       ★ 兩個毛病：
         ① 馬達的**預設做法**是「轉或停」（0～250），
            學生點下去看到的是不會反轉的那一種 ——
            而「往左反轉」正是第三節花了一整節在講的事。
            ⇒ 旋鈕配馬達時，把「依比例（−250～250）」放**第一個**。
         ② 更根本的：⚠️ 反轉是**旋鈕才有**的。
            超音波只有「越近越快」一個方向，人走遠了馬達反轉沒有道理。
            第一版兩種輸入共用同一份做法清單，
            所以超音波拉遠會看到馬達倒轉 —— 那是憑空多出來的行為。
            ⇒ 做法清單**依輸入而不同**，這剛好就是第三節 B 那個對照：
              「只往一邊轉的話，下限 0 就是對的」。 */
    moto_pot: [
      { key: 'ratio', t: '依比例調轉速（−250 ～ 250）', from: '第三節',
        can: '★ 旋鈕轉到**正中間是停**，往左**反轉**、往右正轉 —— ' +
             '這就是第三節那個負號的意思。' },
      { key: 'onoff', t: '轉或停（過了門檻才轉）', from: '第一節的判斷',
        can: '做成可調速電扇的開關；最單純，先做這個一定會動。' }
    ],
    moto_us: [
      { key: 'onoff', t: '轉或停（過了門檻才轉）', from: '第一節的判斷',
        can: '做成感應風扇、自動門 —— 最單純，先做這個一定會動。' },
      { key: 'ratio', t: '依比例調轉速（0 ～ 250）', from: '第三節',
        can: '越近轉越快。⚠️ 這裡下限是 **0 不是 −250** —— ' +
             '人走遠了讓風扇倒轉沒有道理，只往一邊轉的話 0 才對。' }
    ]
  };
  /* ⚠️ 做法要看**輸入是誰** —— 反轉是旋鈕才有的。 */
  function actsOf(out, inKey) {
    if (out !== 'moto') return ACTS[out] || [];
    return inKey === 'us' ? ACTS.moto_us : ACTS.moto_pot;
  }
  /* 輸入的原始值 → 這個做法會做出什麼。★ 只有這一個地方在算，畫面照著畫。 */
  function effectOf(inKey, out, act, raw) {
    /* 先把兩種輸入都換成 0～1 的「強度」——
       ⚠️ 超音波是**越近越強**（反向，第二節那一課）。 */
    var k = (inKey === 'us')
      ? Math.max(0, Math.min(1, (60 - Math.max(2, Math.min(200, raw))) / 55))
      : Math.max(0, Math.min(1, raw / 100));
    if (out === 'moto') {
      if (act === 'onoff') return { fan: k > 0.5 ? SPD : 0, lo: 0 };
      /* ★ 旋鈕：中間停、往左反轉（第三節）。超音波：只往一邊。 */
      if (inKey === 'us') return { fan: Math.round(k * SPD), lo: 0 };
      return { fan: Math.round(-SPD + 2 * SPD * k), lo: -SPD };
    }
    if (act === 'seq') return { on: [Math.round(1 + (LEDS - 1) * k)], hue: 200 };
    if (act === 'bar') return { n: Math.max(0, Math.round(k * LEDS)), hue: 140 };
    return { all: true, hue: Math.round(HUE_MAX * k) };
  }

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
    return '如果　' + when + '　那麼　' + o.t + '就' + p.act + tail;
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
    var ex = i && (i.key === 'us' ? '超音波填 30（人走到 30 公分以內）' : '旋鈕填 60（轉過 60 % 才動作）');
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


  /* ═══ 第五節：照設計單生成程式、跑模擬（老師 2026-12-02）══════════════
     ★ 學生**不寫程式**：選好「如果…那麼…否則…」，這裡就把它翻成積木文字的程式，
       並算出每一個讀值底下輸出會長怎樣。畫面（動畫）在 projlab，規則只在這裡一份。
     ★ 判對錯靠學生自己定的兩個測試點（老師選的）：
         「該做『那麼』的時候讀值大約多少」「不該做的時候大約多少」
       動畫照「不該 → 該 → 回到不該」跑一輪，三段都要對。
       ⚠️ 門檻設錯、大於小於顛倒、少了「否則」都會在這三段裡被抓到 —— 那就是設計的過程。 */
  var COLORS = { yellow: '#facc15', green: '#22c55e', blue: '#60a5fa' };
  function hsl(h) { return 'hsl(' + h + ',90%,55%)'; }
  /** 讀值 → 0～1 的強度。⚠️ 超音波是越近越強（第二節那一課）。 */
  function strength(inKey, raw) {
    var i = byKey(INPUTS, inKey) || INPUTS[0];
    var v = Math.max(i.lo, Math.min(i.hi, Number(raw) || 0));
    return inKey === 'us' ? (i.hi - v) / (i.hi - i.lo) : (v - i.lo) / (i.hi - i.lo);
  }
  function condOf(p, raw) {
    var n = Number(raw), t = Number(p.value);
    return p.dir === 'gt' ? n > t : n < t;
  }
  function idleState() { return { leds: [null, null, null, null, null, null, null, null], fan: 0, tag: 'idle' }; }
  function thenState(p, raw) {
    var k = strength(p.input, raw), s = idleState(), i;
    s.tag = 'then';
    if (p.output === 'moto') {
      if (p.act === '開始轉動') s.fan = 200;
      else if (p.act === '停下來') s.fan = 0;
      else s.fan = p.input === 'us' ? Math.round(SPD * k) : Math.round(-SPD + 2 * SPD * k);
      return s;
    }
    if (p.act === '只亮其中一顆（位置會跑）') { s.leds[Math.round((LEDS - 1) * k)] = COLORS.blue; return s; }
    var c = p.act === '顏色跟著變' ? hsl(Math.round(HUE_MAX * k)) : COLORS.yellow;
    for (i = 0; i < LEDS; i++) s.leds[i] = c;
    return s;
  }
  function elseState(p, prev) {
    if (p.els === ELSE_KEEP) return prev || idleState();          // ★ 不寫否則 ⇒ 什麼都不做（保持剛才的樣子）
    var s = idleState(), i;
    s.tag = 'else';
    if (p.output === 'moto') { s.fan = p.els === '開始轉動' ? 200 : 0; return s; }
    if (p.els === '整條亮起綠色') for (i = 0; i < LEDS; i++) s.leds[i] = COLORS.green;
    return s;
  }
  /** 跑一圈迴圈：回傳這一圈之後輸出的樣子 */
  function stepOf(p, raw, prev) {
    return condOf(p, raw) ? thenState(p, raw) : elseState(p, prev || idleState());
  }
  function sameLook(a, b) { return a.fan === b.fan && a.leds.join() === b.leds.join(); }
  function fmtN(n) { return String(n).replace(/^-/, '−'); }

  /** 照設計生成的程式（積木文字）。每一行 { t: 文字, ind: 縮排層, k: 角色 } —— 動畫靠 k 決定亮哪一行。 */
  function codeOf(p) {
    var i = byKey(INPUTS, p.input) || INPUTS[0], o = byKey(OUTPUTS, p.output) || OUTPUTS[0];
    var v = i.vname, L = [];
    var range = p.input === 'us' ? '200→2 公分' : '0→100 %';
    L.push({ t: '當綠旗被點擊', ind: 0, k: 'hat' });
    L.push({ t: '重複無限次', ind: 0, k: 'loop' });
    L.push({ t: p.input === 'us' ? v + ' 設為（超音波量到幾公分）' : v + ' 設為（A7 讀到的值，換成 0～100 %）', ind: 1, k: 'read' });
    L.push({ t: '如果 ' + v + ' ' + (p.dir === 'gt' ? '>' : '<') + ' ' + p.value + ' 那麼', ind: 1, k: 'if' });
    if (p.output === 'moto') {
      if (p.act === '依比例調整轉速') {
        L.push({ t: '轉速 設為 對應（' + v + '，' + range + ' 換成 ' + (p.input === 'us' ? '0→250' : fmtN(-SPD) + '→250') + '）', ind: 2, k: 'then' });
        L.push({ t: '馬達 轉速 設為（轉速）', ind: 2, k: 'then' });
      } else L.push({ t: '馬達 轉速 設為 ' + (p.act === '開始轉動' ? 200 : 0), ind: 2, k: 'then' });
    } else if (p.act === '只亮其中一顆（位置會跑）') {
      L.push({ t: '燈號 設為 對應（' + v + '，' + range + ' 換成 第 1→8 顆）', ind: 2, k: 'then' });
      L.push({ t: '燈條 只亮 第（燈號）顆（藍色）', ind: 2, k: 'then' });
    } else if (p.act === '顏色跟著變') {
      L.push({ t: '顏色 設為 對應（' + v + '，' + range + ' 換成 0→359）', ind: 2, k: 'then' });
      L.push({ t: '燈條 全部設為 色相（顏色）', ind: 2, k: 'then' });
    } else L.push({ t: '燈條 全部設為 黃色', ind: 2, k: 'then' });
    if (p.els === ELSE_KEEP) {
      L.push({ t: '（沒有寫「否則」—— 條件不成立的時候什麼都不做）', ind: 1, k: 'note' });
    } else {
      L.push({ t: '否則', ind: 1, k: 'else' });
      if (p.output === 'moto') L.push({ t: '馬達 轉速 設為 ' + (p.els === '開始轉動' ? 200 : 0), ind: 2, k: 'elsedo' });
      else L.push({ t: p.els === '整條亮起綠色' ? '燈條 全部設為 綠色' : '燈條 全部熄掉', ind: 2, k: 'elsedo' });
    }
    return L;
  }

  /** 兩個測試點有沒有填對（數字、範圍、不能一樣） */
  /* ★ 老師 2026-12-14：錯誤訊息要**說哪一格、錯在哪、怎麼改、舉個例子** —— 只說「要填數字」學生不知道是哪一格。 */
  function testEx(inKey) { return inKey === 'pot' ? { yes: 80, no: 10 } : { yes: 30, no: 150 }; }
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
    var mx = { input: 'us', output: 'strip', act: 'seq', raw: 40, tried: {} };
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
    /* ★ 老師 2026-08-25：「這兩個元件能圖形化嗎? 有一個人左右移動，
       旋轉元件似乎有畫過?」
       ⇒ 輸入不再只是一根滑桿加一個數字：
         超音波 → 感測器 ＋ 會走的人 ＋ 尺標（labkit.distStage）
         旋鈕　 → 第三節那顆真的會轉的旋鈕（labkit.dialSvg）
       ⚠️ 旋鈕是**可以直接拖的** —— 光看圖沒有感覺，要自己轉。 */
    function inStage() {
      if (mx.input === 'us') return LK().distStage(mx.raw, 2, 200);
      return '<div class="pl-dialbox">' +
        LK().dialSvg(mx.raw, { cls: 'pl-dial', needleId: 'pl-needle', legs: false }) +
        '</div>';
    }

    /* ① 元件複習盤 */
    function mixStage() {
      var e = effectOf(mx.input, mx.output, mx.act, mx.raw);
      if (mx.output === 'moto') {
        return '<div class="pl-stage">' + LK().fanHtml(e.fan, SPD) +
          '<div class="pl-read"><b>轉速 ' + e.fan + '</b>　' +
          (e.fan === 0 ? '停止' : (e.fan > 0 ? '正轉' : '反轉')) +
          '<span>範圍 ' + e.lo + ' ～ ' + SPD + '</span></div></div>';
      }
      var col = LK().hexOf(LK().hueRgb(e.hue)), leds = '';
      for (var i = 1; i <= LEDS; i++) {
        var on = e.all ? true : (e.on ? e.on.indexOf(i) >= 0 : i <= e.n);
        leds += '<div class="pl-led" style="background:' + (on ? col : '#1e293b') +
          (on ? ';box-shadow:0 0 12px ' + col : '') + '"></div>';
      }
      return '<div class="pl-stage"><div class="pl-strip">' + leds + '</div>' +
        '<div class="pl-read">' +
          (e.on ? '第 ' + e.on[0] + ' 顆' : (e.all ? '整條（色相 ' + e.hue + '）'
                                                  : '亮 ' + e.n + ' 顆')) +
        '</div></div>';
    }
    function mixHtml() {
      var ins = PLIN(), a = actsOf(mx.output, mx.input);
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
          '<div class="pl-io-h">輸入：' + esc(mx.input === 'us' ? '超音波距離感測器'
                                                              : '可變電阻（旋鈕）') + '</div>' +
          '<div id="pl-instage">' + inStage() + '</div>' +
        '</div>' +
        '<div class="pl-arrow">↓　換算　↓</div>' +
        '<div class="pl-io">' +
          '<div class="pl-io-h">輸出：' + esc(mx.output === 'strip' ? 'RGB 全彩燈條'
                                                                   : '直流馬達') + '</div>' +
          '<div id="pl-mstage">' + mixStage() + '</div>' +
        '</div>' +
        '<div class="pl-row"><label style="min-width:64px">' +
          (mx.input === 'us' ? '距離' : '旋鈕') + '</label>' +
          '<input type="range" id="pl-mraw" style="flex:1" ' +
            (mx.input === 'us' ? 'min="2" max="200"' : 'min="0" max="100"') +
            ' value="' + mx.raw + '"><b id="pl-mval" style="min-width:74px;text-align:right">' +
            mx.raw + (mx.input === 'us' ? ' cm' : ' %') + '</b></div>' +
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
      if (mx.input === 'us') {
        var ins = el.querySelector('#pl-instage');
        if (ins) ins.innerHTML = inStage();
      } else {
        var g = el.querySelector('#pl-needle');
        if (g) g.setAttribute('transform', 'rotate(' + LK().dialAngle(mx.raw) + ' 60 60)');
      }
      /* ★ 拉滑桿也算試過 ⇒ 打勾表、計數、按鈕跟著更新（只換那幾塊，不整頁重畫） */
      var tr = el.querySelector('#pl-tried'), cnt = el.querySelector('#pl-cnt'), nb = el.querySelector('#pl-n0');
      var nn = Object.keys(mx.tried).length;
      if (tr) tr.innerHTML = triedHtml();
      if (cnt) cnt.textContent = nn;
      if (nb) { nb.textContent = nn < 4 ? '還有 ' + (4 - nn) + ' 種沒試過' : '四種都試過了，下一步'; nb.style.background = nn < 4 ? '#94a3b8' : ''; }
      var b = el.querySelector('#pl-mval');
      if (b) b.textContent = mx.raw + (mx.input === 'us' ? ' cm' : ' %');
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
          mx.raw = mx.input === 'us' ? 40 : 75;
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
          mx.act = actsOf(mx.output, mx.input)[0].key;
          markTried(); view('', '');
        });
      });
      var ma = el.querySelector('#pl-mact');
      if (ma) ma.addEventListener('change', function () { mx.act = ma.value; view('', ''); });
      var mr = el.querySelector('#pl-mraw');
      if (mr) mr.addEventListener('input', function () {
        mx.raw = Number(mr.value); markTried(); mixPaint();
      });
      /* ★ 旋鈕可以直接拖／滾／用方向鍵（和第三節同一顆）。 */
      var dl = el.querySelector('.pl-dial');
      if (dl) LK().dialBind(dl, {
        get: function () { return mx.raw; },
        set: function (v) { mx.raw = Math.max(0, Math.min(100, v)); markTried(); mixPaint(); }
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
    SCENES: SCENES, INPUTS: INPUTS, OUTPUTS: OUTPUTS, ACTS: ACTS, SPD: SPD, LEDS: LEDS,
    ELSE_KEEP: ELSE_KEEP, codeOf: codeOf, stepOf: stepOf, condOf: condOf, idleState: idleState,
    checkRun: checkRun, sayTest: sayTest, diffOf: diffOf, sceneFit: sceneFit, testEx: testEx,
    actsOf: actsOf, effectOf: effectOf,
    byKey: byKey, planLine: planLine, planReady: planReady, sayPlan: sayPlan,
    mount: mount
  };

})(window);
