/* =====================================================================
   老師的登入憑證（給沒有自己登入流程的老師頁面用）—— window.TEACHER_TOKEN
   ---------------------------------------------------------------------
   ★ 為什麼有這一支（2026-12-22）
     後端的老師功能、含學號的讀取端點，原本不驗身分；ngrok 網址又寫在公開的
     config.js 裡，任何人都打得到。改成要老師的 Google 登入憑證之後，
     「系統狀態檢查」「舊的批改工具」這兩頁也要拿得出憑證。
     （教師端、可疑紀錄、批改觀測、取消成績那幾頁本來就有登入，用自己的。）

   用法：
     await TEACHER_TOKEN.get()                → 憑證字串；不是老師就回空字串
     await TEACHER_TOKEN.login()              → 跳出 Google 登入
     await TEACHER_TOKEN.fetch(url)           → 帶憑證去問後端，回 Response

   ⚠️ 憑證放在 POST 內容，不放網址（網址會留在紀錄裡）。
   ⚠️ 後端還沒重跑成新版時，那些端點只收 GET、會回 405 ⇒ 自動退回原本的問法。
      所以「先推送頁面、再重跑 Colab」中間那段時間照樣能用。
   ===================================================================== */
(function (global) {
  'use strict';
  var V = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var H = { 'ngrok-skip-browser-warning': '1' };
  var booting = null;

  function boot() {
    if (booting) return booting;
    booting = Promise.all([import(V + 'firebase-app.js'), import(V + 'firebase-auth.js')]).then(function (m) {
      var A = m[1], app = m[0].initializeApp(global.CONFIG.FIREBASE), auth = A.getAuth(app);
      /* 和教師端一樣用 SESSION：關掉分頁就登出 */
      return A.setPersistence(auth, A.browserSessionPersistence).catch(function () {})
        .then(function () { return auth.authStateReady(); })
        .then(function () { return { A: A, auth: auth }; });
    });
    booting.catch(function () { booting = null; });      // 這次載不到，下次再試
    return booting;
  }

  function isTeacher(u) { return !!(u && u.email && global.AUTH && global.AUTH.isTeacherEmail(u.email)); }

  function get() {
    return boot().then(function (b) {
      return isTeacher(b.auth.currentUser) ? b.auth.currentUser.getIdToken() : '';
    }).catch(function (e) { console.warn('拿不到老師的登入憑證', e); return ''; });
  }

  function login() {
    return boot().then(function (b) {
      return b.A.signInWithPopup(b.auth, new b.A.GoogleAuthProvider());
    }).then(function (r) {
      if (!isTeacher(r.user)) throw new Error('這不是老師帳號：' + r.user.email);
      return r.user;
    });
  }

  function ask(url) {
    return get().then(function (tok) {
      return fetch(url, { method: 'POST', cache: 'no-store',
        headers: Object.assign({ 'Content-Type': 'application/json' }, H),
        body: JSON.stringify({ idToken: tok }) });
    }).then(function (r) {
      return r.status === 405 ? fetch(url, { headers: H, cache: 'no-store' }) : r;
    });
  }

  global.TEACHER_TOKEN = Object.freeze({ get: get, login: login, fetch: ask });
})(window);
