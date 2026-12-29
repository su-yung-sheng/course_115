/* =====================================================================
   積木拼圖的存檔與送後端（上下學期共用，2026-12-25）
   ---------------------------------------------------------------------
   學生自己的紀錄（學生寫得進去，**不是星星**）
     [關卡]＝{ n:做完幾題, s0/s1/s2:那一題的程式（JSON 字串）, l0/l1/l2:試了幾次、離開過幾次, v:題目的版本, at }
     上學期放在 modules.flowchart.puzzle，下學期放在 modules.scratch.puzzle。
     ★ 還沒過關的那一題，s 是草稿；過關時換成過關的那一份，之後不再改。n 只會往上加。
     ⚠️ 草稿最快 8 秒寫一次；離開這一頁、切到別的視窗時馬上寫。一份超過 20000 字就不存。
     ★ 做到一半下課（2026-12-25，老師：「如果完成到一半下課了,是不是只能重來?」「能設定分段?增加容錯」）
        m0/m1/m2：那一題的存檔點（最多 3 個，過關就清掉）；t：這份草稿是什麼時候的。
        每次改動先同步寫一份在這台電腦（localStorage），雲端存好才刪 ⇒ 拖完馬上關掉、斷網都不會不見。
        打開時哪一份新就用哪一份；沒存進雲端的 20 秒後再試，下次打開也會補。
     ★ 基本題的「前半段」（下學期第 6～9 關，2026-12-28）：做到就記 h＝那時候的程式、lh＝過程，送後端的第 3 題拿 1⭐；n 不動、草稿照存、不開下一關。
   星星（只有後端寫得進去）
     過關 → 把那一份程式送到後端 /api/puzzle/verify → 後端重新執行 → 對了才寫 scratchVerified 和 modules.scratch.unitStars。
     後端沒開 ⇒ 不必另外排隊：紀錄裡有過關的程式、後端還沒有那一題，下次打開就自動補送。
   var S = PUZZLESTORE.make({ term, sid（字串或函式）, getToken, map:()=>紀錄, verified:()=>scratchVerified.puzzle, write:async(關卡,欄位)=>成功嗎 })
     S.count(關卡)  S.saved(關卡, i)  S.marks(關卡, i)  S.draft(關卡, i, 存檔, 版本, 存檔點)  S.flush()
     S.onWrite＝草稿寫完雲端叫一次（成功嗎）
     S.half(關卡, 存檔, 過程, 版本) → 同 S.pass（基本題的前半段）；S.halfDone(關卡)
     S.pass(關卡, i, 存檔, 過程, 版本) → { saved, r }      r＝後端的回覆
     S.opened(關卡)＝基本題真的做對了嗎（後端確認過，或紀錄裡那一份程式現在重跑一次是對的）
     S.retry() → [{ unit, part, r }]
   ===================================================================== */
(function (global) {
  'use strict';
  var GAP = 8000, MAX = 20000, AGAIN = 20000, KEEP = 14 * 864e5;
  function base() { return String((global.CONFIG || {}).SERVER_URL || '').replace(/\/+$/, ''); }
  async function send(o) {
    if (!base()) return { ok: false, code: 'offline', msg: '沒有設定批改伺服器網址' };
    var tok = ''; try { tok = (o.getToken && await o.getToken()) || ''; } catch (e) { tok = ''; }
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, timer = ctl ? setTimeout(function () { ctl.abort(); }, 20000) : null;
    try {
      var r = await fetch(base() + '/api/puzzle/verify', { method: 'POST', headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': '1' },
        body: JSON.stringify({ term: o.term, sid: o.sid, unit: o.unit, part: o.part, ver: o.ver, programs: o.programs, log: o.log || {}, idToken: tok }), signal: ctl ? ctl.signal : undefined });
      var j = null; try { j = await r.json(); } catch (e) { j = null; }
      return j && typeof j.ok === 'boolean' && j.code ? j : { ok: false, code: 'offline', msg: '批改伺服器沒有回應' };      // ngrok 離線、後端還是舊的 ⇒ 不是我們的回覆
    } catch (e) { return { ok: false, code: 'offline', msg: '連不上批改伺服器' }; }
    finally { if (timer) clearTimeout(timer); }
  }
  function make(o) {
    var J = o.judge || global.PUZZLEJUDGE, wait = null, last = 0, memo = {};
    function sid() { return typeof o.sid === 'function' ? o.sid() : o.sid; }
    function rec(u) { return (o.map() || {})[u] || {}; }
    function ver(u) { return ((o.verified && o.verified()) || {})[u] || {}; }
    function count(u) { return Math.min(3, Number(rec(u).n) || 0); }
    function parse(x) { try { return x ? JSON.parse(x) : null; } catch (e) { return null; } }
    /* 這台電腦上的備份：key 有學號，同一台電腦換人用也不會拿錯 */
    var box = null; try { box = global.localStorage || null; } catch (e) {}
    function key(u, i) { return 'pz|' + o.term + '|' + sid() + '|' + u + '|' + i; }
    function put(u, i, x) { try { if (box) box.setItem(key(u, i), JSON.stringify(x)); } catch (e) {} }
    function del(u, i, upto) { try { var x = box && parse(box.getItem(key(u, i))); if (x && (upto == null || x.t <= upto)) box.removeItem(key(u, i)); } catch (e) {} }
    /** 這台電腦有比雲端新的草稿嗎（同一個版本、那一題還沒過關） */
    function local(u, i) {
      if (i < count(u) || !sid()) return null; var x = null; try { x = box && parse(box.getItem(key(u, i))); } catch (e) {}
      return x && x.s && Number(x.v) === (Number(rec(u).v) || 0) && x.t > (Number(rec(u).t) || 0) ? x : null;
    }
    (function sweep() { try { for (var k = box ? box.length - 1 : -1; k >= 0; k--) { var n = box.key(k); if (/^pz\|/.test(n) && !((parse(box.getItem(n)) || {}).t > Date.now() - KEEP)) box.removeItem(n); } } catch (e) {} })();
    function saved(u, i) { var x = local(u, i); return parse(x ? x.s : rec(u)['s' + i]); }
    function marks(u, i) { if (i < count(u)) return []; var x = local(u, i), m = parse(x ? x.m : rec(u)['m' + i]); return Array.isArray(m) ? m : []; }
    function flush() {
      if (!wait) return; clearTimeout(wait.t); var w = wait; wait = null; last = Date.now();
      Promise.resolve(o.write(w.u, w.part)).catch(function () { return false; }).then(function (ok) {
        if (ok) [0, 1, 2].forEach(function (i) { if (w.part['s' + i] != null) del(w.u, i, w.part.t); });
        else if (!wait || wait.u === w.u) { if (wait) clearTimeout(wait.t); wait = { u: w.u, part: Object.assign({}, w.part, wait ? wait.part : {}), t: setTimeout(flush, AGAIN) }; }   // 沒存進去 ⇒ 過一下再試
        if (api.onWrite) api.onWrite(!!ok, w.u);
      });
    }
    function draft(u, i, state, v, ms) {
      if (i < count(u)) return;                                                   // 過關的那一份不再改
      var s = JSON.stringify(state); if (s.length > MAX) return;
      if (wait && wait.u !== u) flush(); if (wait) clearTimeout(wait.t);
      var now = Date.now(), part = Object.assign({}, wait ? wait.part : {}, { v: Number(v) || 0, t: now }); part['s' + i] = s;
      var m = ms ? pack(ms) : null; if (m != null) part['m' + i] = m;
      put(u, i, { v: Number(v) || 0, t: now, s: s, m: m || '' });
      wait = { u: u, part: part, t: setTimeout(flush, Math.max(0, GAP - (Date.now() - last))) };
    }
    function pack(ms) { ms = ms.slice(-3); var x = JSON.stringify(ms); while (x.length > MAX && ms.length) { ms.shift(); x = JSON.stringify(ms); } return ms.length ? x : ''; }
    function one(u, i, state) { return send({ term: o.term, sid: sid(), getToken: o.getToken, unit: u, part: i, ver: Number(rec(u).v) || 0, programs: J.programsOf(state), log: rec(u)[i === 3 ? 'lh' : 'l' + i] }); }
    function logOf(log) { log = log || {}; return { tries: log.tries || 0, runs: log.runs || 0, secs: log.secs || 0, away: log.away || 0 }; }
    /* 前半段：基本題過了就不必再送（整題 2⭐ 已經含前半段那 1⭐） */
    function halfDone(u) { return !!(rec(u).h || ver(u).p3 || ver(u).p0 || count(u) > 0); }
    function owe(u) { return !!rec(u).h && !ver(u).p3 && !ver(u).p0 && count(u) < 1; }
    async function half(u, state, log, v) {
      var s = JSON.stringify(state); if (s.length > MAX) return { saved: false, r: {} };
      var ok = await o.write(u, { h: s, lh: logOf(log), v: Number(v) || 0 });
      return { saved: ok, r: await one(u, 3, state) };
    }
    async function pass(u, i, state, log, v) {
      if (wait) { clearTimeout(wait.t); wait = null; }
      var s = JSON.stringify(state), part = { n: Math.max(count(u), i + 1), v: Number(v) || 0, at: new Date().toISOString() };
      part['l' + i] = logOf(log); if (s.length <= MAX) part['s' + i] = s; part['m' + i] = '';
      if (i >= count(u) && s.length <= MAX) put(u, i, { v: part.v, t: Date.now(), s: s, m: '' });            // 沒存成功的話，下次打開還在，再按一次檢查就好
      var ok = await o.write(u, part); if (ok) del(u, i);
      for (var k = 0; k < i; k++) if (!ver(u)['p' + k] && saved(u, k)) await one(u, k, saved(u, k));      // 前面的題目還沒送成功 ⇒ 先補
      return { saved: ok, r: await one(u, i, state) };
    }
    /* ★ 只看 n 的話，主控台寫一個 n:1 就能開下一關 ⇒ 沒有後端確認時，把存著的程式現在重跑一次 */
    function opened(u) {
      if (ver(u).p0) return true; if (count(u) < 1) return false;
      var key = u + '|' + rec(u).v + '|' + (rec(u).s0 || '').length;
      if (memo[key] == null) memo[key] = J.check({ term: o.term, sid: sid(), unit: u, part: 0, ver: rec(u).v, programs: saved(u, 0) }).ok;
      return memo[key];
    }
    /* 存好了、後端還沒確認的關卡（地圖上要講出來，不然學生會以為星星不見了） */
    function waiting() { var m = o.map() || {}, out = []; for (var u in m) if (owe(u)) out.push(u); else for (var i = 0; i < count(u); i++) if (!ver(u)['p' + i] && saved(u, i)) { out.push(u); break; } return out; }
    var busy = null;                                                                  // 登入狀態回報兩次時，不要同一筆補送兩遍
    function retry() { if (!busy) busy = retryAll().finally(function () { busy = null; }); return busy; }
    async function retryAll() {
      var out = [], m = o.map() || {};
      for (var a in m) for (var b = count(a); b < 3; b++) { var x = local(a, b); if (x) { var p = { t: x.t }; p['s' + b] = x.s; p['m' + b] = x.m || ''; if (await o.write(a, p)) del(a, b, x.t); } }      // 上次沒存進雲端的草稿
      for (var h in m) if (owe(h)) { var rh = await one(h, 3, parse(rec(h).h)); out.push({ unit: h, part: 3, r: rh }); if (rh.code === 'offline') return out; }
      for (var u in m) for (var i = 0; i < count(u); i++) {
        if (ver(u)['p' + i] || !saved(u, i)) continue;
        var r = await one(u, i, saved(u, i)); out.push({ unit: u, part: i, r: r });
        if (r.code === 'offline') return out; if (!r.ok) break;                    // 後端沒開 ⇒ 不必一筆一筆等
      }
      return out;
    }
    var api = { onWrite: null, count: count, saved: saved, marks: marks, draft: draft, flush: flush, pass: pass, half: half, halfDone: halfDone, opened: opened, retry: retry, waiting: waiting, record: rec };
    return api;
  }
  /** 後端的回覆 → 給學生看的一句話 */
  function tell(x) {
    if (!x.saved) return ['err', '⚠️ 進度沒存進去（可能是網路問題），先不要關掉這一頁。'];
    var r = x.r || {};
    if (r.ok) return ['ok', '✅ 後端確認通過，這一關目前 ' + r.star + '⭐'];
    if (/^(wrong|bad_request|no_roster|auth|order)$/.test(r.code)) return ['err', '⚠️ 後端沒有確認通過：' + (r.msg || '') + '（請截圖告訴老師）'];
    return ['wait', '📌 程式存好了。批改伺服器現在沒開，下次打開會自動補送，星星那時候才會進來。'];
  }
  global.PUZZLESTORE = { make: make, send: send, tell: tell, GAP: GAP, MAX: MAX };
})(typeof window !== 'undefined' ? window : this);
