/* =====================================================================
   第五節「自己的專案」— 🧪 模擬測試＋設計日誌 ／ 🎤 成果發表
   ---------------------------------------------------------------------
   ★ 老師 2026-12-02：「第五關如果改為單純設計單，不寫程式，
       配對後直接生成模擬功能程式與動畫呢? 重點在於設計理念與過程」
     老師的決定：
       · 實體教具**完全不做**（第五節只做設計、模擬、發表）
       · 配分沿用：設計單 10 ＋ 成果卡 15 ＋ 老師聽發表 15
       · 規模：**1 個輸入 ＋ 1 個輸出**（＋否則）
       · 設計日誌：**自動記版本 ＋ 問一句為什麼**（至少 2 版）
       · 模擬測試：學生**自己定兩個測試點**（該做／不該做），
         動畫照「不該 → 該 → 回到不該」跑一輪，三段都對才算通過
       · 原本「自動／手動兩種模式」那一頁 → 換成這一頁（兩種模式縮成選輸入時的一句提示）
       · 成果發表第二句 → 「如果…那麼…否則…」由設計自動帶入，學生只寫「門檻為什麼設在這裡」
     ★ 老師 2026-12-02 追加：「學生自行撰寫的部份，不要完全的空白，要有提示的前後文字」
       ⇒ 每一格都是一句**填空句**：前面一段字、輸入框、後面一段字，輸入框裡放範例。

   ⚠️ 規則（生成程式、每一個讀值底下輸出長怎樣、三段測試怎麼判）全部在 planlab.js
      （設計單模組的 codeOf／stepOf／checkRun／diffOf）—— 這一支只負責畫面。
      ⚠️ 相依只能單向：這一支**不直接**去呼叫設計單模組，由頁面用 opts.kit 傳進來
      （同 opts.plan、opts.line 的做法）。測試也是這樣傳。

   ⚠️ 成果卡不用 jsPDF 那一類的函式庫 —— 它們預設不含中文字型，
      印出來會是一整排豆腐字。改成 canvas 自己畫成 PNG。
   ===================================================================== */
(function (global) {
  'use strict';

  function LK() {
    if (!global.LABKIT) throw new Error('projlab 需要 shared/labkit.js（請先載入它）');
    return global.LABKIT;
  }

  var MIN = 4;                   // 成果發表每一格至少幾個字
  var WHY_MIN = 6;               // 設計日誌每一版的「為什麼」至少幾個字
  var NEED_VERSIONS = 2;         // 至少幾版（老師：自動記版本＋問一句為什麼，至少 2 版）
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ''); }

  /* ── 成果發表的三句 ────────────────────────────────
     ★ 每一格都有「前面的字＋範例＋後面的字」（老師 12-02：不要完全空白）。 */
  var SHOW_Q = [
    { key: 's1', t: '我要解決的問題是＿＿＿＿。', slots: ['problem'],
      pre: ['我要解決的問題是'], post: ['。'],
      ph: ['例：晚上回家玄關太暗，開燈要摸半天'] },
    /* ★ 老師 12-02：「設計自動帶入＋寫理由」—— 如果…那麼…否則… 不必再寫一次（設計單已經寫過、模擬也跑過），
         學生要講的是**為什麼這樣設計**：門檻為什麼是那個數字。 */
    { key: 's2', t: '我把門檻設在＿＿，因為＿＿＿＿。', slots: ['why'],
      pre: ['因為'], post: ['。'],
      ph: ['例：人走到門口大約 30 公分，設 40 才來得及先亮'] },
    { key: 's3', t: '我遇到＿＿＿＿，最後用＿＿＿＿解決，我學到＿＿＿＿。',
      slots: ['trouble', 'fix', 'learn'],
      pre: ['我遇到', '最後用', '我學到'], post: ['，', '解決，', '。'],
      ph: ['例：第一版門檻 15，人走到門口還不會亮',
           '例：把門檻改成 40，再跑一次模擬',
           '例：門檻要看「人真的會站在哪裡」，不能隨便填'] }
  ];
  /* ⚠️ 第三句最常見的敷衍就是「沒有遇到問題」。
     ★ 那句話一寫出來，這一節最有價值的部分（怎麼卡住、怎麼改）就沒了。
       ⚠️ 何況現在有設計日誌 —— 至少改過一版，一定遇到過什麼。 */
  var NO_TROUBLE = /^(沒有|沒|無|都很順利|很順利|沒問題|沒遇到|一切順利|none|no)/;

  /** 設計日誌好了沒：至少 NEED_VERSIONS 版，而且**最新一版通過** */
  function simDone(log) {
    log = log || [];
    return log.length >= NEED_VERSIONS && !!log[log.length - 1].ok;
  }
  function judgeShow(v) {
    var lg = v.log || [], last = lg[lg.length - 1];
    if (!simDone(lg)) return { ok: false, how: 'nosim', n: lg.length, lastV: last ? last.v : 0, lastOk: !!(last && last.ok) };
    /* ⚠️ 這一條要排在長度檢查前面：學生打的就是「沒有」兩個字，
       先說「太短」只會把他推向「沒有遇到問題」。 */
    if (NO_TROUBLE.test(norm(v.trouble))) return { ok: false, how: 'notrouble' };
    var miss = [], len = {};
    ['problem', 'why', 'trouble', 'fix', 'learn'].forEach(function (k) {
      len[k] = norm(v[k]).length;
      if (len[k] < MIN) miss.push(k);
    });
    if (miss.length) return { ok: false, how: 'short', miss: miss, len: len };
    return { ok: true, how: 'fit' };
  }
  var LABEL = { problem: '我要解決的問題', why: '門檻為什麼設在這裡',
                trouble: '我遇到…', fix: '最後用…解決', learn: '我學到…' };
  /* 每一格的範例（從 SHOW_Q 的灰字拿，不另寫一份） */
  var EXAMPLE = { problem: SHOW_Q[0].ph[0], why: SHOW_Q[1].ph[0],
                  trouble: SHOW_Q[2].ph[0], fix: SHOW_Q[2].ph[1], learn: SHOW_Q[2].ph[2] };
  /* ★ 老師 2026-12-14：錯誤訊息要說**哪一格、差多少、舉個例子** —— 只說「還沒填完」學生不知道從哪改。 */
  function sayShow(r, ex) {
    if (r.how === 'nosim') {
      if (r.n != null && r.n < NEED_VERSIONS)
        return '⚠️ 先完成上一頁的 **🧪 模擬測試**：設計日誌現在 ' + r.n + ' 版，至少 ' + NEED_VERSIONS + ' 版（還差 ' + (NEED_VERSIONS - r.n) + ' 版）' +
               ' —— 改一個地方（門檻、大於／小於、否則…）再按「執行」就多一版。';
      if (r.n != null && !r.lastOk)
        return '⚠️ 先完成上一頁的 **🧪 模擬測試**：最新一版 v' + r.lastV + ' 還沒通過 —— 照紅色的 👉 提示改，改到通過再來。';
      return '⚠️ 先完成上一頁的 **🧪 模擬測試**：至少 ' + NEED_VERSIONS + ' 版，而且最新一版要通過。';
    }
    if (r.how === 'notrouble')
      return '⛔ 「沒有遇到問題」不能算 —— 看看你的**設計日誌**：' +
             '第一版哪裡不對？為什麼改？那就是你遇到的問題。';
    if (r.how === 'short')
      return '⚠️ 還有沒填完的（每一格至少 ' + MIN + ' 個字）：' +
             r.miss.map(function (k) {
               return '\n· **' + LABEL[k] + '**：' + (r.len ? '現在 ' + r.len[k] + ' 個字' : '還不夠') +
                      ' —— ' + ((ex && ex[k]) || EXAMPLE[k]);
             }).join('');
    return '';
  }

  /* ★ 老師 2026-12-14：「選了 A，回答 B 也行？」⇒ **提醒但不擋**（老師選的）。
       寫的句子提到**另一個**元件（例：設計是超音波，理由卻寫「旋鈕轉到…」）就跳一句提醒。
       ⚠️ 只抓明確的元件名稱 —— 「燈」「距離」太常見（「開燈要摸半天」），抓了會誤報。 */
  var OTHER_WORDS = {
    us: ['旋鈕', '可變電阻'], pot: ['超音波', '公分'],
    strip: ['馬達', '風扇', '轉速'], moto: ['燈條', '燈號', 'LED', '亮燈', '變色']
  };
  var MIX_LABEL = { problem: '第一句', why: '門檻的理由', trouble: '我遇到…', fix: '最後用…解決', learn: '我學到…', why0: '設計日誌的理由' };
  function mixWarn(v, inKey, outKey, names, other) {
    var W = other || OTHER_WORDS;                         // ★ 2026-12-17：下學期的元件名稱由 kit（planlab2）給
    var hits = [], words = (W[inKey] || []).concat(W[outKey] || []);
    Object.keys(MIX_LABEL).forEach(function (k) {
      var t = String((v && v[k]) || '');
      words.forEach(function (w) { if (t.indexOf(w) >= 0 && !hits.some(function (h) { return h.w === w; })) hits.push({ k: k, w: w }); });
    });
    if (!hits.length) return '';
    return '💡 你的設計是「' + ((names && names.join('＋')) || '') + '」，但' +
      hits.map(function (h) { return MIX_LABEL[h.k] + '寫到了「' + h.w + '」'; }).join('、') +
      ' —— 是不是寫成別的元件了？要配合你的設計（不改也可以送出）。';
  }

  /* ═══ AI 助教看一遍 ════════════════════════════════
     ⚠️⚠️ 這個專案的鐵律：**AI 不可以有否決權**。看一遍、給建議，學生再按一次就出卡；
        AI 失敗／沒設定 → 直接出卡。只收下面這三個名稱，模型自己造的一律丟掉。 */
  var AI_NEED = [
    { name: '問題是真的會遇到的',
      tip: '⚠️ 第一句：**「我要解決的問題」要是真的會發生的事**。\n' +
           '★ 想想看：那件事**什麼時候**發生？發生的時候**誰**覺得麻煩？' },
    { name: '門檻的理由講得出來',
      tip: '⚠️ 第二句：**門檻的理由要和情境對得起來**。\n' +
           '★ 講「人通常站在哪裡」「幾公分的時候該有反應」—— 不要只寫「因為比較好」。' },
    { name: '遇到、解決、學到三件事對得起來',
      tip: '⚠️ 第三句：**那三格要是同一件事的三個階段**。\n' +
           '★ 可以照設計日誌講：第一版哪裡不對 → 怎麼改 → 學到什麼。' }
  ];
  function aiText(v) {
    return '（1）我要解決的問題是：' + v.problem + '\n' +
           '（2）我的設計：' + (v.line || '') + '　我把門檻設在這裡，因為 ' + v.why + '。\n' +
           '（3）我遇到 ' + v.trouble + '，最後用 ' + v.fix + ' 解決，我學到 ' + v.learn + '。';
  }
  /* ⚠️ 指紋算在**送出去的那段文字**上（不是整包 f）—— 內容一個字都沒改就不再送（額度全班共用）。 */
  function sig(v) {
    var t = aiText(v), h = 2166136261;
    for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return String(h);
  }
  function aiOn() {
    return !!(global.ASKAI && global.ASKAI.enabled && global.ASKAI.enabled() && global.ASKAI.judge);
  }
  /** 回 { skipped } 或 { missing: [...] }。⚠️ **永遠 resolve**。 */
  function aiReview(v, opts) {
    opts = opts || {};
    var names = AI_NEED.map(function (g) { return g.name; });
    if (!aiOn()) return Promise.resolve({ skipped: true });
    return global.ASKAI.judge('5016b-u5-show', [{
      i: 0, q: '這是一份國中生的專題設計發表。請判斷下面三點做到了哪幾點。',
      need: names, got: [], a: aiText(v).slice(0, 400)
    }], opts.student).then(function (list) {
      var x = (list || [])[0];
      var got = ((x && x.got) || []).filter(function (n) { return names.indexOf(n) >= 0; });
      return { skipped: false, got: got, missing: AI_NEED.filter(function (g) { return got.indexOf(g.name) < 0; })
        .map(function (g) { var t = opts.kit && opts.kit.AI_TIP && opts.kit.AI_TIP[g.name]; return t ? { name: g.name, tip: t } : g; }) };
    }).catch(function () { return { skipped: true }; });
  }

  /* ═══ 設計日誌的一行 ═══════════════════════════════ */
  function dirT(d) { return d === 'gt' ? '大於' : '小於'; }
  function logText(e) {
    return 'v' + e.v + '　' + dirT(e.dir) + ' ' + e.value + ' ' + (e.unit || '') + '｜那麼' + e.act +
           '｜否則' + e.els + '｜' + (e.ok ? '✅ 通過' : '❌ ' + (e.failT || '沒通過'));
  }
  /* 卡片和 PNG 最多列幾版（版面放得下的量）—— 多的寫「另有 n 版」 */
  var LOG_SHOW = 5;

  /* ═══ 成果卡 ═══════════════════════════════════════
     ⚠️⚠️ cardLines() 是**下載 PNG 那一版的唯一版面來源**，網頁版是 cardHtml() —— 兩份要一起改，測試兩份都盯。
     ★ 學生自己打的字（own:true）上藍色，系統帶入的灰色 —— 改作業時一眼分得出哪些是他寫的。 */
  function cardLines(v, meta) {
    var m = meta || {}, log = v.log || [], last = log[log.length - 1] || {};
    var rows = [
      { s: '一、我要解決的問題' },
      { t: 'line', n: '1', k: '我要解決的問題是', v: v.problem, own: true },
      { s: '二、我的設計（系統依設計單生成、模擬測試通過）' },
      { t: 'spec', k: '輸入元件', v: m.inT || '—' },
      { t: 'spec', k: '輸出元件', v: m.outT || '—' },
      { t: 'cond', k: '程式邏輯', v: m.line || '—' },
      { t: 'line', n: '2', k: '我把門檻設在 ' + (last.value != null ? last.value + ' ' + (last.unit || '') : '—') + '，因為', v: v.why, own: true },
      { s: '三、設計日誌（改了 ' + log.length + ' 版）' }
    ];
    var from = Math.max(0, log.length - LOG_SHOW);
    if (from) rows.push({ t: 'note', v: '（前面還有 ' + from + ' 版，只列最後 ' + LOG_SHOW + ' 版）' });
    log.slice(from).forEach(function (e) {
      rows.push({ t: 'log', k: logText(e), v: e.why, own: true });
    });
    rows.push({ s: '四、問題與解決' });
    rows.push({ t: 'line', n: '3', k: '我遇到', v: v.trouble, own: true });
    rows.push({ t: 'line', n: '4', k: '最後用…解決', v: v.fix, own: true });
    rows.push({ t: 'line', n: '5', k: '我學到', v: v.learn, own: true });
    return rows;
  }
  function cardHtml(v, meta) {
    var esc = LK().esc, m = meta || {};
    function row(k, val, own) {
      return '<tr><th>' + esc(k) + '</th><td' + (own ? ' class="pj-own"' : '') + '>' + esc(val || '—') + '</td></tr>';
    }
    var body = '', open = false;
    cardLines(v, m).forEach(function (r) {
      if (r.s) { if (open) body += '</div>'; body += '<div class="pj-sec">' + esc(r.s) + '</div><div class="pj-body">'; open = true; return; }
      if (r.t === 'spec') body += '<table class="pj-tb">' + row(r.k, r.v) + '</table>';
      else if (r.t === 'cond') body += '<div class="pj-cond-box"><b>' + esc(r.k) + '</b>　' + esc(r.v) + '</div>';
      else if (r.t === 'note') body += '<div class="pj-note">' + esc(r.v) + '</div>';
      else if (r.t === 'log') body += '<div class="pj-logline"><div class="pj-logk">' + esc(r.k) + '</div>' +
        '<div>理由：<span class="pj-own">' + esc(r.v || '—') + '</span></div></div>';
      else body += '<div class="pj-li"><span class="pj-no">' + esc(r.n) + '</span><div class="pj-li-b">' +
        esc(r.k) + '：<span class="pj-own">' + esc(r.v || '—') + '</span></div></div>';
    });
    if (open) body += '</div>';
    return '<div class="pj-card" id="pj-card">' +
      '<div class="pj-doc-h">' +
        '<div class="pj-doc-org">' + esc(m.org || '智慧家居機電專題') + '</div>' +
        '<div class="pj-doc-t">專題設計報告</div>' +
        '<div class="pj-doc-m">' + esc(m.date || '') + '</div>' +
      '</div>' +
      '<table class="pj-tb pj-tb-head">' + row('專題名稱', m.scene, true) + row('研發人員', m.team) + '</table>' +
      body +
      '<div class="pj-legend">■ 藍色的字是研發人員自己填的；灰色是系統依設計帶入的</div>' +
      '<div class="pj-sign"><span>研發人員簽名</span><span>教師確認</span></div>' +
    '</div>';
  }

  /* 下載 PNG：canvas 自己畫。★ 用系統字型 fillText，中文不會有問題。 */
  function wrapText(ctx, text, max) {
    var out = [], line = '';
    String(text || '').split('').forEach(function (ch) {
      if (ch === '\n') { out.push(line); line = ''; return; }
      if (ctx.measureText(line + ch).width > max) { out.push(line); line = ch; }
      else line += ch;
    });
    if (line) out.push(line);
    return out;
  }
  var C_OWN = '#1d4ed8', C_TXT = '#334155', C_KEY = '#64748b', C_ACC = '#7c3aed';
  /* ★★ 老師 2026-12-14：「成果卡似乎無法在一張圖片完全呈現所有內容」——
       原本固定 1000×1414（A4 直式），日誌 5 版、每版理由兩行時，**第四段「問題與解決」整段被切掉**
       （版面滿了就停）—— 偏偏那是發表最重要的第三句。
       ⇒ 先在小畫布上量一次內容多高，放得下就維持 A4 比例，放不下就把整張**往下拉長**，一個字都不丟。 */
  function newCanvas(w, h) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
  function drawCard(v, meta) {
    var W = 1000, H0 = 1414, pad = 70;         // 最小是 A4 直式的比例
    var end = paintCard(newCanvas(W, 10), v, meta, W, H0, pad);
    var H = Math.max(H0, Math.ceil(end + pad + 100));   // 下面還要放圖例和簽名欄
    var cv = newCanvas(W, H);
    paintCard(cv, v, meta, W, H, pad);
    return cv;
  }
  /** 畫一張卡，回傳內容畫到哪裡（y）—— drawCard 先拿它來量高度 */
  function paintCard(cv, v, meta, W, H, pad) {
    var c = cv.getContext('2d');
    var FONT = '"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif';
    var m = meta || {}, IN = W - pad * 2;
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
    c.fillStyle = C_ACC; c.fillRect(0, 0, 12, H);
    var y = pad + 10;
    c.fillStyle = C_KEY; c.font = '700 20px ' + FONT;
    c.fillText(String(m.org || '智慧家居機電專題'), pad, y);
    c.textAlign = 'right'; c.fillText(String(m.date || ''), W - pad, y); c.textAlign = 'left';
    y += 44;
    c.fillStyle = '#0f172a'; c.font = '900 40px ' + FONT;
    c.fillText('專題設計報告', pad, y);
    y += 14; c.fillStyle = C_ACC; c.fillRect(pad, y, IN, 4); y += 30;
    var KW = 132;
    function row(k, val, own) {
      c.font = '800 22px ' + FONT;
      var lines = wrapText(c, String(val == null || val === '' ? '—' : val), IN - KW - 26);
      var h = Math.max(38, lines.length * 32 + 10);
      c.strokeStyle = '#e2e8f0'; c.lineWidth = 1.5; c.strokeRect(pad, y, IN, h);
      c.fillStyle = '#f8fafc'; c.fillRect(pad + 1, y + 1, KW - 1, h - 2);
      c.beginPath(); c.moveTo(pad + KW, y); c.lineTo(pad + KW, y + h); c.stroke();
      c.fillStyle = C_KEY; c.font = '900 20px ' + FONT; c.fillText(k, pad + 14, y + 26);
      c.fillStyle = own ? C_OWN : C_TXT; c.font = '800 22px ' + FONT;
      lines.forEach(function (l, i) { c.fillText(l, pad + KW + 14, y + 26 + i * 32); });
      y += h;
    }
    row('專題名稱', m.scene, true);
    row('研發人員', m.team, false);
    function sec(t) {
      y += 24;
      c.fillStyle = '#f5f3ff'; c.fillRect(pad, y - 22, IN, 34);
      c.fillStyle = C_ACC; c.fillRect(pad, y - 22, 5, 34);
      c.font = '900 22px ' + FONT; c.fillText(t, pad + 16, y + 2);
      y += 26;
    }
    var gap = false;                           // ⚠️ 表格列畫完 y 停在框的下緣 —— 接著畫文字要先往下空一行，不然字會壓到框上
    function para(k, val, own, kColor) {
      if (gap) { y += 30; gap = false; }
      c.fillStyle = kColor || C_KEY; c.font = '900 20px ' + FONT;
      wrapText(c, k, IN - 10).forEach(function (l) { c.fillText(l, pad + 10, y); y += 28; });
      c.fillStyle = own ? C_OWN : C_TXT; c.font = '800 22px ' + FONT;
      wrapText(c, String(val || '—'), IN - 30).forEach(function (l) { c.fillText(l, pad + 30, y); y += 30; });
      y += 6;
    }
    cardLines(v, m).forEach(function (r) {
      if (r.s) return sec(r.s);
      if (r.t === 'spec') { row(r.k, r.v, false); gap = true; return; }
      if (r.t === 'note') { c.fillStyle = '#94a3b8'; c.font = '700 18px ' + FONT; c.fillText(r.v, pad + 10, y); y += 26; return; }
      if (r.t === 'cond') return para(r.k, r.v, false, C_ACC);
      if (r.t === 'log') return para(r.k, '理由：' + (r.v || '—'), true);
      para(r.n + '. ' + r.k, r.v, true);
    });
    var end = y;
    var fy = H - pad - 56;
    c.fillStyle = C_OWN; c.font = '800 16px ' + FONT; c.fillText('■', pad, fy);
    c.fillStyle = C_KEY; c.fillText(' 藍色的字是研發人員自己填的；灰色是系統依設計帶入的', pad + 18, fy);
    var sy = H - pad - 6;
    c.strokeStyle = '#cbd5e1'; c.lineWidth = 2;
    [0, 1].forEach(function (i) {
      var x = pad + i * (IN / 2 + 10), w = IN / 2 - 10;
      c.beginPath(); c.moveTo(x, sy); c.lineTo(x + w, sy); c.stroke();
      c.fillStyle = '#94a3b8'; c.font = '700 18px ' + FONT;
      c.fillText(i === 0 ? '研發人員簽名' : '教師確認', x, sy + 24);
    });
    return end;
  }
  /* ★ 檔名「成果發表-班級_座號_姓名.png」。⚠️ 拿掉 Windows 不收的字和空白；讀不到身分就退回專題名稱。 */
  function safeName(t) { return String(t || '').replace(/[\\\/:*?"<>|\s]+/g, ''); }
  function fileName(meta) {
    var m = meta || {};
    return '成果發表-' + (safeName(m.file) || safeName(m.scene) || '專題') + '.png';
  }
  function downloadPng(v, meta) {
    var cv = drawCard(v, meta);
    var a = document.createElement('a');
    a.download = fileName(meta);
    a.href = cv.toDataURL('image/png');
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ═══ 樣式 ═══════════════════════════════════════════ */
  var CSS = '' +
  '.pj-lv{display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap}' +
  '.pj-tab{flex:1;min-width:130px;text-align:center;padding:10px 8px;border-radius:12px;' +
    'border:2px solid #e2e8f0;font-weight:900;font-size:14px;color:#64748b;background:#fff;cursor:pointer}' +
  '.pj-tab.on{border-color:#7c3aed;background:#f5f3ff;color:#5b21b6}' +
  '.pj-tab.off{opacity:.55;cursor:not-allowed}' +
  '.pj-tab span{display:block;font-size:11px;font-weight:800;opacity:.8}' +
  '.pj-goal{background:#0f172a;color:#e2e8f0;border-radius:14px;padding:14px 16px;' +
    'font-weight:900;font-size:15px;line-height:1.9;margin-bottom:12px}' +
  '.pj-goal em{color:#fbbf24;font-style:normal}' +
  '.pj-ask{font-size:15px;font-weight:900;color:#0f172a;line-height:1.9;margin:12px 0 8px}' +
  /* ⚠️ .pj-ask 在頁面上會被畫成「❓ 題目」框 —— 不是問題的小標用 .pj-h */
  '.pj-h{font-size:15px;font-weight:900;color:#0f172a;line-height:1.8;margin:14px 0 6px}' +
  '.pj-fill{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;font-weight:900;font-size:15px;margin:8px 0;line-height:1.8}' +
  '.pj-pre,.pj-post{color:#334155}' +
  '.pj-t{flex:1;min-width:180px;font-size:15px;font-weight:800;padding:9px 12px;' +
    'border:2px solid #cbd5e1;border-radius:10px;box-sizing:border-box;background:#fffef5}' +
  '.pj-t::placeholder,.pj-n::placeholder{color:#a8a29e;font-weight:700}' +
  '.pj-n{width:92px;font-size:16px;font-weight:900;padding:8px 10px;border:2px solid #cbd5e1;border-radius:10px;text-align:center;background:#fffef5}' +
  '.pj-sel{font-size:15px;font-weight:900;padding:7px 9px;border:2px solid #cbd5e1;border-radius:10px;background:#fff}' +
  '.pj-note{font-size:13px;color:#64748b;font-weight:700;line-height:1.8;margin-top:6px}' +
  '.pj-warn{font-size:13px;font-weight:800;color:#92400e;background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;padding:7px 10px;margin-top:8px;line-height:1.8}' +
  '.pj-hint{font-size:13px;font-weight:800;color:#7c3aed;background:#f5f3ff;border-radius:10px;padding:7px 10px;margin-top:5px;line-height:1.8}' +
  '.pj-who{display:flex;flex-wrap:wrap;align-items:center;gap:8px;background:#f8fafc;' +
    'border:2px solid #e2e8f0;border-radius:12px;padding:10px 13px;margin:8px 0;font-size:15px;font-weight:900;color:#0f172a}' +
  '.pj-who-k{font-size:12px;font-weight:900;color:#7c3aed}' +
  '.pj-who-n{font-size:12px;font-weight:800;color:#94a3b8}' +
  '.pj-who-w{font-size:14px;font-weight:800;color:#64748b}' +
  '.pj-who-b{font-size:14px;font-weight:900;color:#b45309}' +
  '.pj-who-r{padding:5px 12px;font-size:12px}' +
  /* 模擬測試 */
  '.pj-ed{background:#f8fafc;border:2px solid #e2e8f0;border-radius:14px;padding:10px 13px;margin:8px 0}' +
  '.pj-ed .pj-fill{margin:6px 0}' +
  '.pj-why{background:#fffbeb;border:2px solid #fcd34d;border-radius:14px;padding:10px 13px;margin:10px 0}' +
  '.pj-why-h{font-size:13px;font-weight:900;color:#92400e}' +
  '.pj-run{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:10px;margin:12px 0}' +
  '@media (max-width:640px){.pj-run{grid-template-columns:1fr}}' +
  '.pj-code{background:#0f172a;color:#e2e8f0;border-radius:12px;padding:10px 12px;font-family:monospace;font-size:13.5px;line-height:1.9}' +
  '.pj-cl{padding:0 6px;border-radius:6px;white-space:pre-wrap}' +
  '.pj-cl.now{background:#facc15;color:#0f172a;font-weight:900}' +
  '.pj-cl.note{color:#64748b;font-style:italic}' +
  '.pj-stage{background:#0f172a;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:10px}' +
  '.pj-stage .lk-dist{background:#1e293b;border-color:#334155}' +
  '.pj-strip{display:flex;gap:5px;justify-content:center}' +
  '.pj-led{width:24px;height:24px;border-radius:50%;border:2px solid #334155;background:#1e293b}' +
  '.pj-read{color:#e2e8f0;font-weight:900;font-size:14px;text-align:center;line-height:1.8}' +
  '.pj-phase{color:#fbbf24;font-weight:900;font-size:13px;text-align:center}' +
  '.pj-dial{width:96px;display:block;margin:0 auto}' +
  '.pj-logs{margin:12px 0}' +
  '.pj-log{border:2px solid #e2e8f0;border-radius:12px;padding:8px 11px;margin:6px 0;font-size:14px;font-weight:800;color:#334155;line-height:1.8}' +
  '.pj-log.ok{border-color:#6ee7b7;background:#ecfdf5}' +
  '.pj-log.bad{border-color:#fecaca;background:#fef2f2}' +
  '.pj-log b{color:#0f172a}' +
  '.pj-log .pj-own{color:#1d4ed8}' +
  '.pj-need{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}' +
  '.pj-need span{border:2px dashed #cbd5e1;border-radius:999px;padding:3px 10px;font-size:13px;font-weight:800;color:#64748b;background:#fff}' +
  '.pj-need span.ok{border-style:solid;border-color:#10b981;background:#ecfdf5;color:#047857}' +
  /* 成果卡 */
  '.pj-card{background:#fff;border:1px solid #cbd5e1;border-radius:6px;padding:30px 32px;margin:14px 0;line-height:1.9;color:#0f172a}' +
  '.pj-doc-h{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:6px;border-bottom:3px solid #7c3aed;padding-bottom:10px}' +
  '.pj-doc-org{font-size:14px;font-weight:800;color:#64748b;letter-spacing:.08em}' +
  '.pj-doc-t{font-size:26px;font-weight:900;letter-spacing:.12em}' +
  '.pj-doc-m{font-size:13px;font-weight:800;color:#64748b}' +
  '.pj-tb{width:100%;border-collapse:collapse;margin:8px 0;font-size:15px}' +
  '.pj-tb th{width:112px;text-align:left;font-weight:900;color:#64748b;background:#f8fafc;border:1px solid #e2e8f0;padding:7px 11px;white-space:nowrap}' +
  '.pj-tb td{border:1px solid #e2e8f0;padding:7px 11px;font-weight:800}' +
  '.pj-tb-head th{color:#7c3aed}' +
  '.pj-sec{font-size:16px;font-weight:900;color:#7c3aed;margin:18px 0 6px;border-bottom:2px solid #ede9fe;padding-bottom:4px}' +
  '.pj-body{font-size:15px;font-weight:800;color:#334155}' +
  '.pj-cond-box{background:#fffbeb;border:2px solid #fcd34d;border-radius:8px;padding:8px 11px;margin:8px 0}' +
  '.pj-cond-box b{color:#7c3aed}' +
  '.pj-logline{border-left:4px solid #ede9fe;padding:2px 0 2px 10px;margin:6px 0}' +
  '.pj-logk{font-size:14px;color:#475569}' +
  '.pj-li{display:flex;gap:9px;align-items:flex-start;margin-bottom:10px;line-height:1.9}' +
  /* ⚠️ 只有直接子元素才是 flex item（編號、內容）—— 不然學生的字會被拆成一條橫排 */
  '.pj-li>.pj-no{flex:none;width:22px;height:22px;border-radius:50%;background:#ede9fe;color:#7c3aed;font-size:13px;font-weight:900;text-align:center;line-height:22px;margin-top:5px}' +
  '.pj-li>.pj-li-b{flex:1;min-width:0}' +
  '.pj-own{color:#1d4ed8;font-weight:900}' +
  '.pj-legend{font-size:12px;font-weight:800;color:#94a3b8;margin-top:14px}' +
  '.pj-sign{display:flex;gap:20px;margin-top:26px}' +
  '.pj-sign span{flex:1;border-top:1px solid #cbd5e1;padding-top:6px;font-size:12px;font-weight:800;color:#94a3b8}';

  function ensureCss() {
    LK().ensureCss();
    if (document.getElementById('projlab-css')) return;
    var st = document.createElement('style');
    st.id = 'projlab-css'; st.textContent = CSS;
    document.head.appendChild(st);
  }

  /* ═══ 掛上去 ═════════════════════════════════════════
     opts: { plan, kit(=設計單模組), work, who, whoFile, student,
             onSave(work), onDone({work}), onRetryWho(), instant(測試用：動畫直接跳到結果) } */
  function mount(el, opts) {
    opts = opts || {};
    ensureCss();
    /* ★ 2026-12-14：訊息裡的換行要真的換行 —— 原本 \n 在畫面上被吃成空白，錯在哪、怎麼改、範例全擠成一行 */
    var esc = LK().esc, md = function (t) { return LK().md(t).replace(/\n/g, '<br>'); }, K = opts.kit || null;
    /* 成果發表的範例：下學期（planlab2）換成這學期的元件；上學期照舊 */
    function ph(k, def) { return (K && K.SHOW_PH && K.SHOW_PH[k]) || def; }
    var plan = opts.plan || null;
    var scene = (plan && plan.scene) || '我的專題';
    var tab = 'sim';
    var w0 = opts.work || {};
    var f = { design: null, yes: '', no: '', log: [], why0: '',
              problem: '', why: '', trouble: '', fix: '', learn: '', aiSig: '' };
    ['yes', 'no', 'problem', 'why', 'trouble', 'fix', 'learn', 'aiSig'].forEach(function (k) {
      if (typeof w0[k] === 'string') f[k] = w0[k];
    });
    if (Array.isArray(w0.log)) f.log = w0.log.slice();
    /* ★ 設計從設計單帶過來；模擬時改過的（同一組輸入輸出）就接著用改過的 */
    function freshDesign() {
      return plan ? { input: plan.input, output: plan.output, dir: plan.dir || 'lt',
                      value: String(plan.value == null ? '' : plan.value), act: plan.act || '', els: plan.els || '' } : null;
    }
    f.design = freshDesign();
    if (f.design && w0.design && w0.design.input === f.design.input && w0.design.output === f.design.output)
      f.design = Object.assign({}, f.design, { dir: w0.design.dir, value: String(w0.design.value), act: w0.design.act, els: w0.design.els });
    /* ⚠️ 設計單換了輸入或輸出 ⇒ 那是**另一個作品**，舊的日誌不能算進「至少 2 版」，測試點的單位也不一樣了 */
    var lg = f.log[f.log.length - 1];
    if (f.design && lg && (lg.input !== f.design.input || lg.output !== f.design.output)) { f.log = []; f.yes = ''; f.no = ''; }

    /* ── 研發人員：只有系統填得了（唯讀）── */
    var who = String(opts.who || ''), whoFile = String(opts.whoFile || '');
    var whoState = who ? 'got' : 'wait';
    function whoLine() {
      if (whoState === 'got')
        return '<span class="pj-who-k">研發人員</span><b>' + esc(who) + '</b><span class="pj-who-n">（系統自動填入，不可修改）</span>';
      if (whoState === 'wait')
        return '<span class="pj-who-k">研發人員</span><span class="pj-who-w">⏳ 正在讀你的班級座號姓名…</span>';
      return '<span class="pj-who-k">研發人員</span><span class="pj-who-b">⚠️ 這一頁沒問到你的班級座號姓名</span>' +
             '<button class="dl-go pj-who-r" id="pj-whoretry">重新讀取</button>';
    }
    function setWho(t, file) {
      whoState = t ? 'got' : 'miss';
      if (t) who = t;
      if (file) whoFile = file;
      var n = el.querySelector('#pj-who');
      if (n) { n.innerHTML = whoLine(); bind(); }
    }

    function inSpec() { return K ? K.byKey(K.INPUTS, f.design.input) : null; }
    function outSpec() { return K ? K.byKey(K.OUTPUTS, f.design.output) : null; }
    function curLine() { return (K && f.design) ? K.planLine(Object.assign({ scene: scene }, f.design)) : ''; }
    function done() { return simDone(f.log); }

    function tabs() {
      var t = [['sim', '🧪 模擬測試', '生成程式、跑跑看、記下每一版'],
               ['show', '🎤 成果發表', '三句話 ＋ 成果卡']];
      return '<div class="pj-lv">' + t.map(function (x) {
        var off = (x[0] === 'show' && !done());
        return '<div class="pj-tab ' + (tab === x[0] ? 'on' : '') + (off ? ' off' : '') + '" data-tab="' + x[0] + '">' +
          x[1] + '<span>' + (off ? '先完成模擬測試' : x[2]) + '</span></div>';
      }).join('') + '</div>';
    }
    function goal() {
      var line = curLine();
      return '<div class="pj-goal">🎯 <em>' + esc(scene) + '</em>' + (line ? '<br>' + esc(line) : '') + '</div>';
    }
    /* ★ 訊息框預設在最下面；body 裡有 <!--MSG--> 的話就放在那裡（模擬測試：結果要緊跟著執行按鈕和動畫） */
    function view(body, msg, cls) {
      stopAnim();
      var box = '<div id="pj-msg">' + (msg ? '<div class="dl-msg ' + (cls || 'bad') + '">' + md(msg) + '</div>' : '') + '</div>';
      el.innerHTML = '<div class="dl-wrap">' + tabs() + goal() +
        (body.indexOf('<!--MSG-->') >= 0 ? body.replace('<!--MSG-->', box) : body + box) + '</div>';
      bind();
    }

    /* ═══ 🧪 模擬測試 ═══════════════════════════════════ */
    function cur() {
      return { input: f.design.input, output: f.design.output, dir: f.design.dir, value: f.design.value,
               act: f.design.act, els: f.design.els, yes: f.yes, no: f.no };
    }
    function lastLog() { return f.log[f.log.length - 1] || null; }
    function changes() { var l = lastLog(); return l ? K.diffOf(l, cur()) : []; }
    function needWhy() { return !lastLog() || changes().length > 0; }
    /* 理由的範例照輸入換 —— 選旋鈕的人看到「30 公分」只會更混亂 */
    function whyEx(first) {
      if (K && K.whyEx) return K.whyEx((inSpec() || {}).key, first);      // ★ 下學期（planlab2）自己給範例
      var pot = (inSpec() || {}).key === 'pot';
      if (first) return pot ? '例：旋鈕轉過一半才算想要它動，所以門檻設 50' : '例：人走到門口大約 30 公分，所以門檻設 15 應該夠';
      return pot ? '例：上一版轉到 80 % 還不會轉，太晚了' : '例：上一版人走到 30 公分還不會亮，太晚了';
    }
    function whyBox() {
      var l = lastLog(), ch = changes();
      if (!l) return '<div class="pj-why-h">💭 設計日誌 v1（第一版）</div>' +
        '<div class="pj-fill"><span class="pj-pre">一開始這樣設計，是因為</span>' +
        '<input class="pj-t" id="pj-whyv" value="' + esc(f.why0) + '" placeholder="' + esc(whyEx(true)) + '">' +
        '<span class="pj-post">。</span></div>';
      if (!ch.length) return '<div class="pj-why-h">📒 設計沒有改 —— 按「執行」只會重播 v' + l.v + '，不會多記一版。</div>' +
        '<div class="pj-note">想改的話：改上面的大於／小於、門檻、那麼、否則或測試點，這裡就會請你寫「為什麼這樣改」。</div>';
      return '<div class="pj-why-h">✏️ 設計日誌 v' + (l.v + 1) + '：這一版改了 <b>' + esc(ch.join('、')) + '</b>（系統自動記）</div>' +
        '<div class="pj-fill"><span class="pj-pre">我這樣改，是因為</span>' +
        '<input class="pj-t" id="pj-whyv" value="' + esc(f.why0) + '" placeholder="' + esc(whyEx(false)) + '">' +
        '<span class="pj-post">。</span></div>';
    }
    function needHtml() {
      var l = lastLog();
      return [['至少 ' + NEED_VERSIONS + ' 版（現在 ' + f.log.length + ' 版）', f.log.length >= NEED_VERSIONS],
              ['最新一版通過模擬測試', !!(l && l.ok)]].map(function (x) {
        return '<span class="' + (x[1] ? 'ok' : '') + '">' + (x[1] ? '✅ ' : '⬜ ') + x[0] + '</span>';
      }).join('');
    }
    function logsHtml() {
      if (!f.log.length) return '<div class="pj-note">還沒有紀錄 —— 按「▶ 生成程式並執行」就會記下第一版。</div>';
      return f.log.slice().reverse().map(function (e) {
        return '<div class="pj-log ' + (e.ok ? 'ok' : 'bad') + '"><b>v' + e.v + '</b>　' +
          esc(dirT(e.dir) + ' ' + e.value + ' ' + (e.unit || '') + '｜那麼' + e.act + '｜否則' + e.els) +
          '　' + (e.ok ? '✅ 通過' : '❌ ' + esc(e.failT || '沒通過')) +
          (e.diff && e.diff.length ? '<br>改了：' + esc(e.diff.join('、')) : '') +
          '<br>理由：<span class="pj-own">' + esc(e.why || '—') + '</span></div>';
      }).join('');
    }
    function codeHtml(now) {
      return K.codeOf(f.design).map(function (l, i) {
        return '<div class="pj-cl' + (l.k === 'note' ? ' note' : '') + (i === now ? ' now' : '') + '" data-l="' + i + '">' +
          esc(Array(l.ind + 1).join('　') + l.t) + '</div>';
      }).join('');
    }
    function stageHtml(raw, look, caption, condTxt) {
      var i = inSpec(), o = outSpec(), out;
      /* ★ 2026-12-17：下學期的元件（伺服、矩陣、光照、搖桿）由 kit 畫 */
      if (K && K.lookHtml && K.inHtml)
        return '<div class="pj-phase">' + (caption || '') + '</div>' + K.inHtml(raw, i.key) +
          '<div class="pj-read">' + esc(condTxt || '') + '</div>' + K.lookHtml(look, o.key);
      if (o.key === 'moto') out = LK().fanHtml(look.fan, K.SPD) + '<div class="pj-read">轉速 ' + String(look.fan).replace(/^-/, '−') + '</div>';
      else out = '<div class="pj-strip">' + look.leds.map(function (c) {
        return '<div class="pj-led" style="' + (c ? 'background:' + c + ';box-shadow:0 0 10px ' + c : '') + '"></div>';
      }).join('') + '</div>';
      var inp = i.key === 'us' ? LK().distStage(raw, i.lo, i.hi)
        : LK().dialSvg(raw, { cls: 'pj-dial', needleId: 'pj-needle', legs: false }) + '<div class="pj-read">旋鈕 ' + raw + ' %</div>';
      return '<div class="pj-phase">' + (caption || '') + '</div>' + inp +
        '<div class="pj-read">' + esc(condTxt || '') + '</div>' + out;
    }
    function viewSim(msg, cls) {
      if (!K || !f.design || !f.design.input) {
        return view('<div class="dl-msg bad">⚠️ 先完成上面的 <b>📋 專題設計單</b> —— 系統要照你的設計生成程式。</div>', msg, cls);
      }
      var i = inSpec(), o = outSpec(), d = f.design;
      var opt = function (list, v) { return list.map(function (a) { return '<option' + (v === a ? ' selected' : '') + '>' + esc(a) + '</option>'; }).join(''); };
      var idle = K.idleState();
      /* 測試點的範例與提示（下學期由 kit 給；上學期照舊） */
      var tx = K.testEx ? K.testEx(i.key, d.dir) : { yes: i.key === 'us' ? 30 : 80, no: i.key === 'us' ? 150 : 10 };
      var th = K.testHint ? K.testHint(i.key, d.dir) : { yes: i.key === 'us' ? '站在門口' : '想要它動的時候', no: i.key === 'us' ? '還在走廊另一頭' : '不想要它動的時候' };
      view(
        '<div class="pj-ask">🧪 <b>模擬測試</b>　—— 不用寫程式：系統照你的設計寫好了，你只要判斷它做得對不對，不對就改設計。</div>' +
        '<div class="pj-ed">' +
          '<div class="pj-fill">如果　<b>' + esc(i.vname) + '</b>' +
            '<select class="pj-sel" id="pj-dir"><option value="lt"' + (d.dir !== 'gt' ? ' selected' : '') + '>小於</option>' +
            '<option value="gt"' + (d.dir === 'gt' ? ' selected' : '') + '>大於</option></select>' +
            '<input class="pj-n" id="pj-val" value="' + esc(d.value) + '" placeholder="例：40">' + esc(i.unit) +
            '<span class="pj-note">（' + esc(i.hint) + '，' + i.lo + '～' + i.hi + '）</span></div>' +
          '<div class="pj-fill">那麼　' + esc(o.t) + '就 <select class="pj-sel" id="pj-act">' + opt(o.acts, d.act) + '</select></div>' +
          '<div class="pj-fill">否則　' + esc(o.t) + '就 <select class="pj-sel" id="pj-els">' + opt(o.els, d.els) + '</select></div>' +
        '</div>' +
        '<div class="pj-ask" style="margin-top:12px">🎯 兩個測試點（你來決定：什麼時候該做、什麼時候不該做）</div>' +
        '<div class="pj-fill"><span class="pj-pre">' + esc(i.yesAt) + '</span>' +
          '<input class="pj-n" id="pj-yes" value="' + esc(f.yes) + '" placeholder="例：' + tx.yes + '">' +
          '<span class="pj-post">' + esc(i.unit) + '的時候，<b>要</b>做「那麼」（例：<span id="pj-th-yes">' + esc(th.yes) + '</span>）</span></div>' +
        '<div class="pj-fill"><span class="pj-pre">' + esc(i.noAt) + '</span>' +
          '<input class="pj-n" id="pj-no" value="' + esc(f.no) + '" placeholder="例：' + tx.no + '">' +
          '<span class="pj-post">' + esc(i.unit) + '的時候，<b>不應該</b>做（例：<span id="pj-th-no">' + esc(th.no) + '</span>）</span></div>' +
        '<div class="pj-why" id="pj-whybox" data-k="' + esc(changes().join('｜')) + '">' + whyBox() + '</div>' +
        '<div class="dl-row"><button class="dl-go" id="pj-run">▶ 生成程式並執行</button>' +
          '<button class="dl-go" id="pj-skip" style="background:#94a3b8;display:none">⏩ 直接看結果</button></div>' +
        /* ★ 2026-12-29：結果改放在按鈕下面、動畫上面 —— 原本在動畫下面，按了「執行」常常要自己往下捲才看得到 */
        '<!--MSG-->' +
        '<div class="pj-run"><div class="pj-code" id="pj-code">' + codeHtml(-1) + '</div>' +
          '<div class="pj-stage" id="pj-stage">' + (lastFrame ? stageHtml(lastFrame.raw, lastFrame.look, lastFrame.cap, lastFrame.cond)
            : stageHtml(Number(f.no) || i.hi, idle, '按「執行」：照「不該 → 該 → 回到不該」跑一輪', '')) + '</div></div>' +
        '<div class="pj-h">📒 設計日誌</div>' +
        '<div class="pj-need" id="pj-need">' + needHtml() + '</div>' +
        '<div class="pj-logs" id="pj-logs">' + logsHtml() + '</div>' +
        '<div class="dl-row"><button class="dl-go" id="pj-go-show"' + (done() ? '' : ' style="background:#94a3b8"') + '>' +
          (done() ? '去填成果發表 →' : '還沒完成模擬測試') + '</button></div>',
        msg, cls);
    }
    function grabSim() {
      var g = function (id) { return el.querySelector('#' + id); };
      if (g('pj-dir')) f.design.dir = g('pj-dir').value;
      if (g('pj-val')) f.design.value = g('pj-val').value.trim();
      if (g('pj-act')) f.design.act = g('pj-act').value;
      if (g('pj-els')) f.design.els = g('pj-els').value;
      if (g('pj-yes')) f.yes = g('pj-yes').value.trim();
      if (g('pj-no')) f.no = g('pj-no').value.trim();
      if (g('pj-whyv')) f.why0 = g('pj-whyv').value;
    }
    function simMsg(t, cls) {
      var m = el.querySelector('#pj-msg');
      if (m) m.innerHTML = t ? '<div class="dl-msg ' + (cls || 'bad') + '">' + md(t) + '</div>' : '';
    }
    function failText(r) {
      var c = r.fails[0] && r.fails[0].code;
      return { 'no-cond': '不該做的時候也在做', 'yes-cond': '該做的時候沒有做', 'no-else': '做了就回不去（少了否則）', 'same': '那麼和否則一樣' }[c] || '';
    }
    /* ▶ 執行：檢查 → 記一版（有改的話）→ 跑動畫 → 講結果 */
    function doRun() {
      grabSim();
      var i = inSpec(), n = Number(f.design.value), rg = '**' + i.lo + '～' + i.hi + ' ' + i.unit + '**';
      var tEx = '例如 ' + (K && K.TERM === '11502' ? '700' : (i.key === 'pot' ? '50' : '40'));
      if (f.design.value === '') return simMsg('⚠️ 「如果」那一行的門檻還沒填 —— 填 ' + rg + ' 之間的數字，' + tEx + '。');
      if (!isFinite(n)) return simMsg('⚠️ 門檻填的「' + f.design.value + '」不是數字 —— 只填數字就好（單位不用打），' + tEx + '。');
      if (n < i.lo || n > i.hi)
        return simMsg('⚠️ 門檻填了 ' + f.design.value + '，但' + i.t + '只讀得到 ' + rg + ' —— 填在範圍外**永遠不會觸發**。改成範圍內的數字，' + tEx + '。');
      var bad = K.sayTest(f.design, f.yes, f.no);
      if (bad) return simMsg(bad);
      var fresh = needWhy();
      if (fresh && norm(f.why0).length < WHY_MIN)
        return simMsg('⚠️ 先把上面那一句寫完：**' + (lastLog() ? '我這樣改，是因為…' : '一開始這樣設計，是因為…') + '**' +
                      '（至少 ' + WHY_MIN + ' 個字，現在 ' + norm(f.why0).length + ' 個字）。' + whyEx(!lastLog()) + '。\n' +
                      '★ 設計日誌記的就是你的想法 —— 這是成果發表最值錢的地方。');
      if (fresh && lastLog() && norm(f.why0) === norm(lastLog().why))
        return simMsg('⚠️ 這一版的理由和上一版一模一樣 —— 寫寫看**這一次**為什麼這樣改。');
      var r = K.checkRun(f.design, f.yes, f.no);
      var mix = fresh ? mixWarn({ why0: f.why0 }, i.key, (outSpec() || {}).key, [i.t, (outSpec() || {}).t], K && K.OTHER_WORDS) : '';
      if (fresh) {
        var l = lastLog();
        f.log.push({ v: f.log.length + 1, at: Date.now(), input: f.design.input, output: f.design.output, unit: i.unit,
                     dir: f.design.dir, value: f.design.value, act: f.design.act, els: f.design.els,
                     yes: f.yes, no: f.no, ok: r.ok, fails: r.fails.map(function (x) { return x.code; }),
                     failT: failText(r), diff: l ? K.diffOf(l, cur()) : [], why: f.why0.trim() });
        f.why0 = '';
        if (typeof opts.onSave === 'function') opts.onSave(f);
      }
      simMsg('');                    // 上一次的訊息先收掉，免得跑動畫時還掛著「還沒填」
      play(r, function () {
        var after = r.ok
          ? (done() ? '✅ **通過了！** 三段都對：不該做的時候沒做、該做的時候做了、回到不該做的時候也停了。\n★ 設計日誌已經有 ' + f.log.length + ' 版 —— 可以去填 **🎤 成果發表** 了。'
                    : '✅ **這一版通過了！** 三段都對。\n★ 再試一個**不同的想法**（例如門檻換一個數字、否則換一種做法），比較看看哪一版比較好 —— 設計師都會比較好幾版。')
          : r.fails.map(function (x) { return x.msg; }).join('\n') + (r.fix ? '\n' + r.fix : '') +
            '\n★ 改上面的設計，再按一次「執行」—— 改的理由會記進設計日誌。';
        viewSim(after + (mix ? '\n' + mix : ''), r.ok ? 'good' : 'bad');
      });
    }
    /* ── 動畫：照「不該 → 該 → 回到不該」，一圈一圈跑程式，執行到哪一行就亮哪一行 ── */
    var timer = null, queue = [], onEnd = null;
    function stopAnim() { if (timer) { clearTimeout(timer); timer = null; } queue = []; }
    /* ★ 跑完之後畫面會整頁重畫（講結果）—— 舞台要停在最後一格（③），不能跳回起點，不然看不到錯在哪 */
    var lastFrame = null;
    function frame(fr) {
      lastFrame = fr;
      var code = el.querySelector('#pj-code'), st = el.querySelector('#pj-stage');
      if (code) code.innerHTML = codeHtml(fr.line);
      if (st) st.innerHTML = stageHtml(fr.raw, fr.look, fr.cap, fr.cond);
    }
    function play(r, cb) {
      stopAnim();
      var i = inSpec(), L = K.codeOf(f.design), lines = function (k) { return L.map(function (l, n) { return l.k === k ? n : -1; }).filter(function (n) { return n >= 0; }); };
      var READ = lines('read')[0], IF = lines('if')[0], TH = lines('then'), EL = lines('elsedo');
      var yes = Number(f.yes), no = Number(f.no), look = K.idleState(), frames = [];
      var sym = f.design.dir === 'gt' ? '>' : '<';
      function walk(a, b, n, cap) {
        for (var s = 0; s <= n; s++) {
          var raw = Math.round(a + (b - a) * (n ? s / n : 0));      // ⚠️ n＝0（只看一格）時 0/0 是 NaN，字幕會印出「光照 = NaN」
          var c = K.condOf(f.design, raw);
          var ct = i.vname + ' = ' + raw + ' ' + i.unit + '　' + i.vname + ' ' + sym + ' ' + f.design.value + '？' + (c ? '✔ 成立' : '✘ 不成立');
          frames.push({ line: READ, raw: raw, look: look, cap: cap, cond: i.vname + ' = ' + raw + ' ' + i.unit });
          frames.push({ line: IF, raw: raw, look: look, cap: cap, cond: ct });
          look = K.stepOf(f.design, raw, look);
          var br = c ? TH : EL;
          if (br.length) br.forEach(function (n2) { frames.push({ line: n2, raw: raw, look: look, cap: cap, cond: ct }); });
          else frames.push({ line: -1, raw: raw, look: look, cap: cap, cond: ct + '（沒有否則 —— 什麼都不做）' });
        }
      }
      var mk = function (k) { return r.ok || !r.fails.some(function (x) { return x.code === k; }) ? ' ✅' : ' ❌'; };
      walk(no, no, 0, '① 不該做的時候（' + no + ' ' + i.unit + '）' + mk('no-cond'));
      walk(no, yes, 3, '② 走到該做的時候（' + yes + ' ' + i.unit + '）' + mk('yes-cond'));
      walk(yes, no, 3, '③ 回到不該做的時候（' + no + ' ' + i.unit + '）' + mk('no-else'));
      onEnd = cb;
      var sk = el.querySelector('#pj-skip'); if (sk) sk.style.display = '';
      if (opts.instant) { frame(frames[frames.length - 1]); var e = onEnd; onEnd = null; return e && e(); }
      queue = frames;
      (function tick() {
        if (!queue.length) { timer = null; var e2 = onEnd; onEnd = null; return e2 && e2(); }
        frame(queue.shift());
        timer = setTimeout(tick, 260);
      })();
    }
    function skip() {
      if (!queue.length && !onEnd) return;
      var last = queue[queue.length - 1];
      stopAnim();
      if (last) frame(last);
      var e = onEnd; onEnd = null; if (e) e();
    }
    /* 改設計 ⇒ 設計日誌那一塊、上面那一句跟著變（只換那幾塊，輸入框不會失焦） */
    function liveSim() {
      grabSim();
      var wb = el.querySelector('#pj-whybox');
      var keep = f.why0;
      if (wb) {
        /* ⚠️ 「改了什麼」沒變就不重畫 —— 重畫會把理由那一格換成新元素 */
        var key = changes().join('｜');
        if (wb.getAttribute('data-k') !== key) {
          wb.innerHTML = whyBox(); wb.setAttribute('data-k', key);
          var wv = el.querySelector('#pj-whyv'); if (wv) { wv.value = keep; wv.addEventListener('input', function () { f.why0 = wv.value; }); }
        }
      }
      var g = el.querySelector('.pj-goal'); if (g) g.outerHTML = goal();
      /* 換了大於／小於 ⇒ 兩個測試點的範例跟著換（下學期 kit 才有） */
      if (K.testEx && K.testHint) {
        var ik = inSpec().key, ex = K.testEx(ik, f.design.dir), h2 = K.testHint(ik, f.design.dir);
        ['yes', 'no'].forEach(function (k) {
          var b = el.querySelector('#pj-' + k), t = el.querySelector('#pj-th-' + k);
          if (b) b.placeholder = '例：' + ex[k];
          if (t) t.textContent = h2[k];
        });
      }
      var code = el.querySelector('#pj-code'); if (code && !timer) code.innerHTML = codeHtml(-1);
    }

    /* ═══ 🎤 成果發表 ═══════════════════════════════════ */
    function fill(id, k, pre, post, ph) {
      return '<div class="pj-fill"><span class="pj-pre">' + pre + '</span>' +
        '<input class="pj-t" id="' + id + '" value="' + esc(f[k]) + '" placeholder="' + esc(ph) + '">' +
        '<span class="pj-post">' + post + '</span></div>';
    }
    function meta() {
      var i = inSpec(), o = outSpec();
      return { scene: scene, team: who, file: whoFile, line: curLine(),
               inT: i ? i.t : '', outT: o ? o.t : '', date: new Date().toLocaleDateString('zh-TW') };
    }
    function fname() { return fileName(meta()); }
    function viewShow(msg, cls) {
      var l = lastLog() || {}, i = inSpec() || { unit: '' };
      view(
        '<div class="pj-ask">🎤 <b>成果發表</b>　—— 固定講這三句就好（灰色的字是範例，換成你自己的）。</div>' +
        '<div class="pj-who" id="pj-who">' + whoLine() + '</div>' +
        '<div class="pj-note">🖼️ 下載的檔名會是 <b>' + esc(fname()) + '</b></div>' +
        '<div class="pj-h">1. 我要解決的問題</div>' +
        fill('pj-problem', 'problem', SHOW_Q[0].pre[0], SHOW_Q[0].post[0], ph('problem', SHOW_Q[0].ph[0])) +
        '<div class="pj-h">2. 我的設計（系統自動帶入，不用寫）</div>' +
        '<div class="pj-cond-box">' + esc(curLine()) + '</div>' +
        fill('pj-why', 'why', '我把門檻設在 <b>' + esc(String(l.value != null ? l.value : '')) + ' ' + esc(i.unit) + '</b>，' + SHOW_Q[1].pre[0],
             SHOW_Q[1].post[0], ph('why', SHOW_Q[1].ph[0])) +
        '<div class="pj-h">3. 我遇到＿＿，最後用＿＿解決，我學到＿＿</div>' +
        '<div class="pj-hint">💡 看看你的設計日誌：' + esc(f.log.map(function (e) { return 'v' + e.v + (e.ok ? ' ✅' : ' ❌' + (e.failT ? '（' + e.failT + '）' : '')); }).join(' → ')) +
          ' —— 第一版哪裡不對、怎麼改，就是第三句。</div>' +
        fill('pj-trouble', 'trouble', SHOW_Q[2].pre[0], SHOW_Q[2].post[0], ph('trouble', SHOW_Q[2].ph[0])) +
        fill('pj-fix', 'fix', SHOW_Q[2].pre[1], SHOW_Q[2].post[1], ph('fix', SHOW_Q[2].ph[1])) +
        fill('pj-learn', 'learn', SHOW_Q[2].pre[2], SHOW_Q[2].post[2], ph('learn', SHOW_Q[2].ph[2])) +
        '<div id="pj-mix">' + mixHtml() + '</div>' +
        '<div class="dl-row"><button class="dl-go" id="pj-make"' + (aiBusy ? ' disabled' : '') + '>' +
          makeLabel() + '</button>' +
          '<span class="dl-note" id="pj-ainote">' + aiNote() + '</span></div>',
        msg, cls);
    }
    /* aiAdvised：AI 給過建議了 ⇒ 按鈕改寫「看完建議，產生成果卡」，學生才知道還要再按一次（老師 2026-12-14）
       aiPraised：AI 三點都通過 ⇒ 直接出卡，卡片上方說一聲 */
    var aiBusy = false, aiDone = false, aiAdvised = false, aiPraised = false;
    function makeLabel() { return aiBusy ? '🤖 AI 助教看一下…' : (aiAdvised ? '看完建議，產生成果卡' : '產生成果卡'); }
    function aiSeen() { return aiDone || !!(f.aiSig && f.aiSig === sig(Object.assign({ line: curLine() }, f))); }
    function aiNote() {
      if (!aiOn()) return '';
      return aiSeen() ? '✅ AI 助教看過這一版了。' : '送出前 AI 助教會先看一遍。';
    }
    function mixHtml() {
      var i = inSpec(), o = outSpec();
      if (!i || !o) return '';
      var w = mixWarn(f, i.key, o.key, [i.t, o.t], K && K.OTHER_WORDS);
      return w ? '<div class="pj-warn">' + md(w) + '</div>' : '';
    }
    function aiNotePaint() {
      var mx = el.querySelector('#pj-mix'); if (mx) mx.innerHTML = mixHtml();
      var n = el.querySelector('#pj-ainote'); if (n) n.textContent = aiNote();
      var b = el.querySelector('#pj-make'); if (b && !aiBusy) b.textContent = makeLabel();
    }
    function grabShow() {
      [['pj-problem', 'problem'], ['pj-why', 'why'], ['pj-trouble', 'trouble'], ['pj-fix', 'fix'], ['pj-learn', 'learn']].forEach(function (x) {
        var e = el.querySelector('#' + x[0]); if (e) f[x[1]] = e.value;
      });
    }
    function doShow() {
      grabShow();
      var r = judgeShow(f);
      if (!r.ok) return viewShow(sayShow(r, K && K.SHOW_PH), 'bad');
      var v = Object.assign({ line: curLine() }, f);
      if (aiOn() && !aiSeen() && !aiBusy) {
        aiBusy = true;
        viewShow('', '');
        aiReview(v, opts).then(function (a) {
          aiBusy = false; aiDone = true;
          if (!a.skipped) { f.aiSig = sig(v); if (typeof opts.onSave === 'function') opts.onSave(f); }
          if (a.skipped) return doShow();
          /* ★★ 老師 2026-12-14：三點都通過就**直接出卡** —— 原本要「再按一次」，
             按鈕和第一次一模一樣，學生以為送出去了就停在這裡，成果卡根本沒產生。 */
          if (!a.missing.length) { aiPraised = true; return doShow(); }
          aiAdvised = true;
          viewShow('🤖 AI 助教的建議（可以改，也可以不改）：\n' + a.missing.map(function (g) { return g.tip; }).join('\n') +
                   '\n👉 看完之後按下面的「**看完建議，產生成果卡**」—— **按了卡片才會出來**。', 'bad');
        });
        return;
      }
      var praised = aiPraised;
      aiAdvised = false; aiPraised = false;
      stopAnim();
      el.innerHTML = '<div class="dl-wrap">' + tabs() +
        '<div class="dl-msg good">' + (praised ? '✅ AI 助教看過了，三點都做到了。<br>' : '') +
          '🎉 成果卡好了 —— 可以下載成圖片帶走。準備好就<b>舉手請老師聽你發表</b>。</div>' +
        cardHtml(f, meta()) +
        '<div class="dl-row"><button class="dl-go" id="pj-png">🖼️ 下載成圖片</button> ' +
          '<button class="dl-go" id="pj-back" style="background:#94a3b8">回去改</button></div>' +
        '<div class="pj-note">⚠️ 電腦教室<b>關機會還原</b> —— 下載完記得把檔案傳給自己，或直接交給老師。<br>' +
        '★ 檔名會自動取成 <b>' + esc(fname()) + '</b>。</div></div>';
      bind();
      if (typeof opts.onDone === 'function') opts.onDone({ work: f });
    }

    function show(t) {
      if (t === 'show' && !done())
        return viewSim('⚠️ 先完成 **🧪 模擬測試**：至少 ' + NEED_VERSIONS + ' 版，而且最新一版要通過 —— 成果發表要講的就是這個過程。', 'bad');
      tab = t;
      if (t === 'sim') viewSim('', ''); else viewShow('', '');
    }

    function bind() {
      var on = function (id, fn) { var e = el.querySelector('#' + id); if (e) e.addEventListener('click', fn); };
      on('pj-run', doRun);
      on('pj-skip', skip);
      on('pj-make', doShow);
      on('pj-png', function () { downloadPng(f, meta()); });
      on('pj-back', function () { show('show'); });
      on('pj-go-show', function () { show('show'); });
      on('pj-whoretry', function () {
        whoState = 'wait';
        var n = el.querySelector('#pj-who'); if (n) { n.innerHTML = whoLine(); bind(); }
        if (typeof opts.onRetryWho === 'function') opts.onRetryWho();
      });
      ['pj-dir', 'pj-val', 'pj-act', 'pj-els', 'pj-yes', 'pj-no'].forEach(function (id) {
        var e = el.querySelector('#' + id);
        if (e) e.addEventListener(e.tagName === 'SELECT' ? 'change' : 'input', liveSim);
      });
      var wv = el.querySelector('#pj-whyv');
      if (wv) wv.addEventListener('input', function () { f.why0 = wv.value; });
      el.querySelectorAll('.pj-t').forEach(function (t) {
        if (t.id !== 'pj-whyv') t.addEventListener('input', function () { grabShow(); aiNotePaint(); });
      });
      el.querySelectorAll('[data-tab]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (tab === 'show') grabShow(); else grabSim();
          show(b.getAttribute('data-tab'));
        });
      });
    }

    show('sim');
    return { tab: function () { return tab; }, work: function () { return f; },
             setWho: setWho, whoState: function () { return whoState; },
             aiSeen: aiSeen, fname: fname, skip: skip, done: done,
             show: show, card: function () { return cardHtml(f, meta()); } };
  }

  global.PROJLAB = {
    MIN: MIN, WHY_MIN: WHY_MIN, NEED_VERSIONS: NEED_VERSIONS, SHOW_Q: SHOW_Q, LOG_SHOW: LOG_SHOW,
    judgeShow: judgeShow, sayShow: sayShow, simDone: simDone, logText: logText, mixWarn: mixWarn,
    AI_NEED: AI_NEED, aiText: aiText, aiReview: aiReview, aiOn: aiOn, sig: sig,
    cardHtml: cardHtml, cardLines: cardLines, drawCard: drawCard,
    fileName: fileName, safeName: safeName, downloadPng: downloadPng,
    mount: mount
  };

})(window);
