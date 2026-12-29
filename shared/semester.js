/* =====================================================================
   學期判定（單一來源）
   ---------------------------------------------------------------------
   全站「現在是哪個學期」都以這一支為準，不要各頁自己用月份猜。

   ⚠️ 月份判斷是不夠的：2026-07 用「2～7 月＝下學期」會判成 11502，
      但那時候 115 學年度根本還沒開始。所以用明確的日期區間。

   載入順序：config.js → semester.js → guard.js
   （index.html 沒有 config.js，可以單獨載入這一支，日期表不依賴 CONFIG）

   ---------------------------------------------------------------------
   ★ 學期鎖（LOCK = true）

     學生開到非當學期的頁面 → 擋下並導向當學期，不可能累積到錯誤學期的星星。

     這一層擋的是「走錯 + 手動改網址」。真正的防線在 shared/firestore.rules：
     那裡用 request.time（伺服器時間）限制 {學期}-progress 的寫入期間，
     改前端繞不過去。兩層要一起看。

     不受鎖影響：
       ‧ 教師端（teacher.html 刻意不載入這一支）
       ‧ 狀態檢查、轉換工具（shared/ 底下，推導不出學期）
       ‧ TEST_IDS 裡的測試帳號（★ 2026-12-24 起開放 12 個示範帳號，
         各班一個、學號 00 結尾；真的學生一個都沒有）
   ===================================================================== */
(function (global) {
  'use strict';

  var LOCK = true;         // 學期鎖：學生只能使用當學期

  /* 測試帳號：不受學期鎖限制，任何時候都能進出兩個學期。
     ⚠️ 這份清單在 shared/firestore.rules 裡有一份**一模一樣**的複製
        （安全規則沒辦法載入 JS）。改這裡就要改那裡，兩邊都改才有效。
        搜尋 firestore.rules 裡的 isTestAccount 就找得到。 */
  var TEST_IDS = [
    '1410100', '1410200', '1410300', '1410400', '1410500', '1410600',
    '1410700', '1410800', '1410900', '1411000', '1411100', '1411200'
  ];
  /* ★ OPEN 2026-12-24：老師「先開放測試帳號能使用下學期資料 1410100 - 1411200 這 12 個」。
       八年級 12 個班各一個示範帳號（座號 00，不是真的學生），
       2027-02-01 之前就能進 11502 走一遍、進度也存得進去。

     ★ 開著的時候要知道的事
       ‧ 放寬的**只有學期鎖**。還是要登入那個 Google 帳號本人、
         而且要在名冊裡（規則的 isOwner ＋ inRoster），才寫得進去。
       ‧ 兩個學期都放寬：2027-02-01 之後，它們也還寫得動 11501。
       ‧ 清單有人 ⇒ 一般學生會看到 11502 的登入畫面，
         登入的當下才被送回上學期（見下面 enforce 的 ②）。
       ‧ 進度會留在 11502-progress/{學號}。學期結算、可疑紀錄 ⑦、
         5016B 通關統計本來就不算 00 結尾的帳號。

     ★ 要關掉的時候（三步，缺一步都會很難查）
       ① 這裡清成空的 []，並把這段 OPEN 註記換成 CLOSED ＋ 日期
          （testids.test.js 會要求：空清單要說得出是刻意關閉，不是漏刪；
            而且要留著「重新開一個測試帳號」的做法）
       ② shared/firestore.rules 的 isTestAccount() 改成一模一樣的
       ③ **去 Firebase Console 按發布**，親眼看到「已發佈」
          —— 規則不在 repo 裡執行，只改檔案等於沒改。

     ★ 重新開一個測試帳號也是同樣三步。學號格式必須是 14 開頭的 7 碼：
       auth.js 的 sidFromEmail() 只認「qfm ＋ 7 位數字」，
       所以老師帳號 suyungsheng@ 走不了學生流程；
       不要填真的學生的學號，而且名冊裡要有它（沒有就存不了進度）。

     （上一次：2026-08-19 關閉 1410905，已由名冊移除。） */

  /* 學期的日期區間（含頭含尾）。
     這裡是「學期歸屬」的界線，與 config.js 的 TERM_START 不同 ——
     TERM_START 是第 1 週的星期一，用來算週次與出席。 */
  var TABLE = [
    { term: '11501', name: '上學期', start: '2026-08-01', end: '2027-01-31' },
    { term: '11502', name: '下學期', start: '2027-02-01', end: '2027-07-31' }
  ];

  function ymd(d) {
    return d.getFullYear() + '-' +
           String(d.getMonth() + 1).padStart(2, '0') + '-' +
           String(d.getDate()).padStart(2, '0');
  }

  /** 今天（或指定日期）屬於哪個學期。
      早於整個學年 → 回傳第一個學期（開學前的準備期）
      晚於整個學年 → 回傳最後一個學期（學年結束後仍可查看） */
  function current(now) {
    var today = ymd(now ? new Date(now) : new Date());
    for (var i = 0; i < TABLE.length; i++) {
      if (today >= TABLE[i].start && today <= TABLE[i].end) return TABLE[i].term;
    }
    return today < TABLE[0].start ? TABLE[0].term : TABLE[TABLE.length - 1].term;
  }

  function info(term) {
    for (var i = 0; i < TABLE.length; i++) if (TABLE[i].term === term) return TABLE[i];
    return null;
  }

  function name(term) {
    var x = info(term);
    return x ? x.name : term;
  }

  function isTestAccount(sid) {
    return TEST_IDS.indexOf(String(sid || '')) >= 0;
  }

  global.SEMESTER = {
    TABLE: TABLE,
    LOCK: LOCK,
    TEST_IDS: TEST_IDS,
    isTestAccount: isTestAccount,
    current: current,
    info: info,
    name: name,
    /** 這個學期現在是不是「當學期」 */
    isActive: function (term, now) { return current(now) === term; }
  };

  /** 這個頁面屬於哪個學期。
      優先用 CONFIG.TERM；沒有 config.js 的獨立教材頁就從網址路徑推導
      （/course_115/11502/sort.html → 11502）。 */
  function pageTerm() {
    if (global.CONFIG && global.CONFIG.TERM) return global.CONFIG.TERM;
    var m = location.pathname.match(/\/(115\d{2})\//);
    return m ? m[1] : '';
  }

  global.SEMESTER.pageTerm = pageTerm;

  /** 擋下來的畫面。整頁換掉，順便切斷頁面自己的互動。 */
  function showBlock(mine, active) {
    function paint() {
      document.body.innerHTML =
        '<div style="max-width:520px;margin:16vh auto;padding:32px;background:#fff;'
      + 'border:1px solid #e2e8f0;border-radius:20px;box-shadow:0 12px 32px rgba(0,0,0,.08);'
      + 'font-family:\'Noto Sans TC\',system-ui,sans-serif;text-align:center">'
      + '<div style="font-size:40px;margin-bottom:8px">📅</div>'
      + '<h1 style="font-weight:900;font-size:20px;color:#1e293b;margin:0 0 12px">'
      +   '現在是' + name(active) + '</h1>'
      + '<p style="color:#475569;font-weight:700;line-height:1.8;margin:0 0 24px">'
      +   '你開的是' + name(mine) + '的頁面。<br>'
      +   '為了避免進度記到錯誤的學期，這裡先擋下來。</p>'
      + '<a href="../' + active + '/hub.html" style="display:inline-block;padding:14px 28px;'
      +   'background:#1e293b;color:#fff;font-weight:900;border-radius:14px;text-decoration:none">'
      +   '前往' + name(active) + '的闖關基地 →</a>'
      + '<p style="color:#94a3b8;font-size:12px;margin:20px 0 0;line-height:1.7">'
      +   '要查看' + name(mine) + '的成績，請找老師從教師端查詢。</p>'
      + '</div>';
    }
    // 這支跑在 <head> 裡，body 通常還不存在；登入後才呼叫的話就已經有了
    if (document.body) paint();
    else document.addEventListener('DOMContentLoaded', paint);
  }

  /* ── 鎖 ────────────────────────────────────────────────
     只在「學期資料夾底下的頁面」執行；推導不出學期就代表這是總入口
     或 shared/ 底下的工具頁，不鎖。

     ★ 2026-08-19 老師問：「不是有學期鎖？為什麼還能登入 11502？
       可以進到 hub.html 入口網（雖然不能點功能）。」—— 問得對，
       那是這道鎖的一個洞，成因是**這支跑得比登入早**：

         config.js → semester.js（同步）→ auth.js（非同步登入）

       舊版寫「沒有 sid 就 return，等下一次載入」。可是 hub.html
       正好就是**登入發生的那一頁** —— 進站時沒有 sid（鎖放行），
       登入完成後 hub 自己接手畫面（onAdopt，不重新整理），
       於是這一次載入的鎖早就跑完了，不會再跑第二次。
       結果就是：登入畫面看得到、登入後選單也看得到，
       要等到點進關卡頁（新的一次載入）才被擋。

     ⇒ 兩邊一起補：
       ① 清單是空的 → **不必等身分**，進站就擋。
          沒有測試帳號要放行，就沒有理由讓任何人先進到門內。
       ② 清單有人（2026-12-24 起是這樣）→ 維持「等 sid」，
          但由 auth.js 在寫進 sessionStorage 的當下呼叫 enforce()，
          當場擋掉，不留到下一次載入。 */
  function enforce(sid, opts) {
    if (!LOCK) return false;
    if (global.self !== global.top) return false;    // 嵌在 iframe 裡由外層頁負責

    var mine = pageTerm();
    if (!mine) return false;
    var active = current();
    if (mine === active) return false;               // 正是當學期，放行

    if (sid === undefined || sid === null) {
      try { sid = sessionStorage.getItem('sid' + mine); } catch (e) { sid = null; }
    }

    /* ── 還不知道你是誰的時候要不要擋？看清單空不空 ──
       ⚠️ 2026-08-10 踩過的坑：測試帳號被自己的學期鎖擋在門外
          （鎖跑的時候 sessionStorage 還沒有 sid，
            isTestAccount(null) 永遠是 false，豁免出口打不開）。
          那時的解法是「沒有 sid 就放行，等下一次」——
          代價就是上面說的：hub.html 永遠是那個「下一次」還沒到的頁面。
       ⇒ 只有在**真的有測試帳號要放行**的時候才需要那個寬限。 */
    if (!sid && TEST_IDS.length) return false;

    if (sid && isTestAccount(sid)) {
      console.warn('[SEMESTER] 測試帳號 ' + sid + '：略過學期鎖（現在是' + name(active) + '）');
      return false;
    }

    /* 走到這裡＝開錯學期了。
       redirect：登入之後才發現的情況。頁面已經在跑自己的 render()，
       畫上去的卡片會被它蓋掉，所以直接送回他自己的學期（也順便中斷 JS）。 */
    if (opts && opts.redirect) {
      console.warn('[SEMESTER] ' + (sid || '') + ' 登入了' + name(mine) + '的頁面，送回' + name(active));
      try { location.replace('../' + active + '/hub.html'); return true; } catch (e) {}
    }
    showBlock(mine, active);
    return true;
  }

  global.SEMESTER.enforce = enforce;
  enforce();

})(window);

/* =====================================================================
   檔案沒載到 ⇒ 不要讓人用「缺一半」的頁面（2026-12-29）
   ---------------------------------------------------------------------
   實際遇到：GitHub Pages 偶爾對某一支檔案回 503。段落題庫沒載到的那一次，
   閱讀頁沒有任何提醒，直接退回舊題庫（不用讀課文、連對 10 題就過）。
   換成別支檔案，就會是「提示不見了」「鎖沒有作用」這一類很難查的狀況。
   ⇒ 自己網站的程式檔有一支沒載到：蓋住畫面、自動重新載入（最多 2 次），
      還是不行就留著畫面，請學生再試或找老師，並寫出是哪一支。
     ‧ 放在這一支：學生頁都有載入，而且排在很前面。比它早的只有 config.js，用 CONFIG 有沒有出現判斷。
     ‧ 只管頁面載入中的 <script>；外部網站的檔案、載入完成後才加的都不管。
   ===================================================================== */
(function (global) {
  'use strict';
  var doc = global.document;
  if (!doc || !global.addEventListener || !doc.querySelector || !doc.createElement) return;
  var MAX = 2, KEY = 'loadretry:' + ((global.location && global.location.pathname) || ''), bad = [];

  function tries() { try { return Number(global.sessionStorage.getItem(KEY)) || 0; } catch (e) { return MAX; } }   // 記不住次數就不自動重載，免得一直繞
  function setTries(n) { try { if (n) global.sessionStorage.setItem(KEY, String(n)); else global.sessionStorage.removeItem(KEY); } catch (e) {} }

  function cover() {
    if (doc.getElementById('load-guard') || !doc.body) return;
    var auto = tries() < MAX, d = doc.createElement('div');
    d.id = 'load-guard';
    d.setAttribute('role', 'alert');
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#f1f5f9;display:flex;align-items:center;justify-content:center;padding:20px;font-family:\'Noto Sans TC\',system-ui,sans-serif';
    d.innerHTML = '<div style="max-width:480px;background:#fff;border:1px solid #e2e8f0;border-radius:20px;padding:30px;text-align:center;box-shadow:0 12px 32px rgba(0,0,0,.08)">'
      + '<div style="font-size:38px">📡</div>'
      + '<h1 style="font-weight:900;font-size:20px;color:#1e293b;margin:8px 0 10px">' + (auto ? '有檔案沒載到，正在重新載入…' : '頁面沒有載入完整') + '</h1>'
      + '<p style="color:#475569;font-weight:700;line-height:1.8;margin:0 0 18px">' + (auto ? '網路偶爾會這樣，等一下就好。' : '先按「再試一次」。試了幾次都一樣，請把這個畫面給老師看。') + '<br>已經存好的進度不會不見。</p>'
      + '<button type="button" style="padding:13px 28px;background:#1e293b;color:#fff;font-weight:900;font-size:16px;border:0;border-radius:14px;cursor:pointer">再試一次</button>'
      + '<p id="load-guard-file" style="color:#94a3b8;font-size:12px;margin:16px 0 0"></p></div>';
    doc.body.appendChild(d);
    d.querySelector('#load-guard-file').textContent = '沒載到：' + bad.join('、');
    d.querySelector('button').onclick = function () { global.location.reload(); };
    if (auto) { setTries(tries() + 1); global.setTimeout(function () { global.location.reload(); }, 1500); }
  }
  function miss(name) {
    if (bad.indexOf(name) < 0) bad.push(name);
    if (doc.body) cover(); else doc.addEventListener('DOMContentLoaded', cover);
  }
  function mine(src) { try { return new global.URL(src, global.location.href).origin === global.location.origin; } catch (e) { return false; } }

  var loaded = false;
  global.addEventListener('error', function (e) {
    var t = e && e.target;
    if (loaded || !t || t.tagName !== 'SCRIPT' || !t.src || !mine(t.src)) return;
    miss(t.src.split('?')[0].split('/').pop());
  }, true);
  global.addEventListener('load', function () { loaded = true; if (!bad.length) setTries(0); });
  if (!global.CONFIG && doc.querySelector('script[src="config.js"]')) miss('config.js');
})(typeof window !== 'undefined' ? window : this);
