/* =====================================================================
   離開畫面就把題目收起來（上下學期共用，2026-12-25）
   ---------------------------------------------------------------------
   老師：「應該都是擷圖後使用側邊欄或開另一分頁(上下學期都使用相同限制)」
   ★ 切到別的分頁、別的視窗、瀏覽器側邊欄（輸入框一拿到焦點，這一頁就失焦）
     ⇒ 題目整塊蓋起來；回來點一下才打開，題目換一題（換題由各頁自己做，寫在 back）。
     ⇒ 旁邊開著 AI 的時候看不到題目；切回來題目又換了，剛才問到的對不上。
   AWAYGUARD.watch(host, {
     when()   （選填）現在要不要管（回 false＝這一步可以離開，例如讀情境、上傳作品）
     back(n)  （選填）回來的那一刻叫一次（換題寫在這裡）；n＝離開過幾次
     away(n)  （選填）蓋起來的那一刻叫一次
     text     （選填）蓋板上第二行字　plain（選填）只塗掉、不寫字（旁邊已經有一塊寫了）
   }) → { stop(), count }
   ⚠️ 點進自己頁面的 iframe（影片、教材）視窗也會失焦 —— 那不算離開（看 document.activeElement）。
   ⚠️ 截圖的那一瞬間擋不住；擋的是「邊看題目邊問」和「拿答案回來抄」。
   ⚠️ 只蓋住、不扣分、不判定作弊（跳出通知、切輸入法也會觸發，代價就是點一下）。
   ===================================================================== */
(function (global) {
  'use strict';
  var CSS = '.ag-gone>*:not(.ag-cover),.ag-gone>*:not(.ag-cover) *{visibility:hidden!important;transition:none!important}' +
    '.ag-cover{position:absolute;inset:0;min-height:170px;background:#f1f5f9;border-radius:14px;cursor:pointer;z-index:60;text-align:center;font-family:"Noto Sans TC",system-ui,sans-serif;font-size:18px;font-weight:900;line-height:1.7;color:#475569}' +
    '.ag-plain{min-height:0}.ag-cover>div{position:sticky;top:35vh;padding:26px 12px}.ag-cover i{display:block;font-style:normal;font-size:44px;line-height:1.3}.ag-cover small{font-size:13.5px;font-weight:700}';
  function watch(host, o) {
    o = o || {};
    var d = global.document, on = null, n = 0, dead = false;
    if (!host || !d || !global.addEventListener) return { stop: function () {}, get count() { return 0; } };
    if (!d.getElementById('agd-style')) { var s = d.createElement('style'); s.id = 'agd-style'; s.textContent = CSS; d.head.appendChild(s); }
    function stop() { if (dead) return; dead = true; open(); d.removeEventListener('visibilitychange', vis); global.removeEventListener('blur', blur); global.removeEventListener('focus', ret); }
    function open() { if (!on) return false; on.remove(); on = null; host.classList.remove('ag-gone'); return true; }
    function hide() {
      if (dead) return; if (host.isConnected === false) { stop(); return; }
      if (on || o.when && !o.when()) return;
      if (global.getComputedStyle(host).position === 'static') host.style.position = 'relative';
      n++; on = d.createElement('div'); on.className = 'ag-cover' + (o.plain ? ' ag-plain' : '');
      if (!o.plain) on.innerHTML = '<div><i>👀</i>題目先收起來了<br><small>' + (o.text || '點一下這裡回來，會換一題新的') + '</small></div>';
      on.onclick = ret; host.appendChild(on); host.classList.add('ag-gone');
      if (o.away) o.away(n);
    }
    function ret() { if (dead) return; if (host.isConnected === false) { stop(); return; } if (d.hidden || !open()) return; if (o.back) o.back(n); }
    function vis() { if (d.hidden) hide(); else ret(); }
    function blur() { setTimeout(function () { var a = d.activeElement; if (a && a.tagName === 'IFRAME' && !d.hidden) return; if (!d.hasFocus || !d.hasFocus() || d.hidden) hide(); }, 200); }
    d.addEventListener('visibilitychange', vis); global.addEventListener('blur', blur); global.addEventListener('focus', ret);
    return { stop: stop, get count() { return n; } };
  }
  global.AWAYGUARD = { watch: watch };
})(typeof window !== 'undefined' ? window : this);
