/* =====================================================================
   守護晨星燈塔（11502 程式設計完成十關後的獎勵遊戲）的存檔格式與開放條件
   ---------------------------------------------------------------------
   ★ 老師 2026-12-22：「比照上學期模式，整合到下學期的程式設計中變成通關獎勵」
     ⇒ 和晨星勇者（shared/gamesave.js）同一套決定：
       ‧ 存在學生自己的 {學期}-progress/{學號} 的 games.lighthouse（**不在 modules** ⇒ 不算星、不影響成績）
       ‧ 只用雲端；讀不到就不開始，不安靜降級
       ‧ 教師端不顯示、不排名
     讀寫的流程（讀一次、改動延遲寫回、失敗會講）直接用 GAMESAVE.createStore，這裡只管「格式」。
   ★ 開放條件：十關都「完成」—— 和闖關路線同一個定義（ROUTE.unitDone：
     程式 ≥ 2⭐；第 5、10 關不交作品，＝實作體驗做完）。
     ⚠️ 老師放行（stage_pass）**不算**：那是通行證、不是成就。
     備課模式（OPEN_ALL_UNITS）開著時一併開放，方便老師試玩。
   ⚠️ 下面幾份名單只能往後加、不能改名：存檔是用名字記的（lighthouse.test.js 會和遊戲頁比對）。
   ===================================================================== */
(function (global) {
  'use strict';

  var KEY = 'lighthouse', STAGES = 7, LOG_CAP = 40;
  var CARD_KEYS = ['param', 'sub', 'poly', 'rule', 'bird', 'clone', 'seq', 'min', 'sel', 'ins', 'bin', 'big'];
  var TALENT_KEYS = ['gold', 'dmg', 'life', 'cd', 'loot', 'sell'];
  var ACH_KEYS = ['first', 'full', 'poly', 'form', 'sort', 'roll', 'find', 'rich', 'kill', 'chal3', 'chal7', 'end15', 'legend'];
  var SKIN_KEYS = ['classic', 'sea', 'forest', 'candy', 'night', 'rainbow', 'gold'];
  var TOWER_KEYS = ['arrow', 'bomb', 'magic', 'ice', 'shop', 'flag'];

  function blank() {
    return { v: 1, tut: 0,            // 新手訓練做過沒（第一次不能跳過）
             stars: {}, legend: {},   // { 關卡 0～6: 1～3 } 一般／傳說難度
             chal: {}, endl: {},      // 挑戰獎牌 { 關卡: 1 }、守夜模式最佳波數 { 關卡: n }
             cards: {}, tal: {}, ach: {}, cnt: {}, ft: {},   // 觀念卡、燈塔強化、成就、成就計數、看過的新功能示範
             skin: 'classic', form: null, met: 0,            // 燈塔造型、記住的陣型、用過流星雨沒
             log: [] };               // 自己最近 40 局（關卡、模式、第幾波、過關沒、燈火 %、秒數、各種塔的數量）
  }
  function int(x, lo, hi) { x = Math.floor(Number(x)); return isFinite(x) ? Math.max(lo, Math.min(hi, x)) : 0; }
  function isMap(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function flags(src, keys) { var o = {}; if (isMap(src)) keys.forEach(function (k) { if (src[k]) o[k] = 1; }); return o; }
  function perStage(src, hi) { var o = {}; if (isMap(src)) for (var i = 0; i < STAGES; i++) { var n = int(src[i], 0, hi); if (n > 0) o[i] = n; } return o; }
  function counts(src, hi) {
    var o = {}, n = 0; if (!isMap(src)) return o;
    Object.keys(src).forEach(function (k) { if (/^[a-z0-9]{1,10}$/.test(k) && n < 40) { var v = int(src[k], 0, hi); if (v > 0) { o[k] = v; n++; } } });
    return o;
  }
  function formation(src) {
    if (!Array.isArray(src) || !src.length || src.length > 9) return null;
    var ok = src.every(function (t) {
      return isMap(t) && TOWER_KEYS.indexOf(t.k) >= 0 && Math.abs(Number(t.dx)) <= 1 && Math.abs(Number(t.dy)) <= 1
        && Array.isArray(t.p) && t.p.length === 3 && t.p.every(function (x) { return x >= 0 && x <= 4; }) && Number(t.paid) > 0;
    });
    return ok ? src : null;
  }

  /** 從雲端讀回來的東西一律先整理過（欄位缺了、型別錯了都補成預設值）。 */
  function normalize(raw) {
    var r = blank();
    if (!isMap(raw)) return r;
    r.tut = raw.tut ? 1 : 0; r.met = raw.met ? 1 : 0;
    r.stars = perStage(raw.stars, 3); r.legend = perStage(raw.legend, 3);
    r.chal = perStage(raw.chal, 1); r.endl = perStage(raw.endl, 999);
    r.cards = flags(raw.cards, CARD_KEYS); r.tal = flags(raw.tal, TALENT_KEYS); r.ach = flags(raw.ach, ACH_KEYS);
    r.cnt = counts(raw.cnt, 1e6); r.ft = counts(raw.ft, 1);
    r.skin = SKIN_KEYS.indexOf(raw.skin) >= 0 ? raw.skin : 'classic';
    r.form = formation(raw.form);
    if (Array.isArray(raw.log)) r.log = raw.log.filter(function (x) { return isMap(x) && x.i >= 0 && x.i < STAGES && isMap(x.tw); }).slice(-LOG_CAP);
    return r;
  }

  /** 從遊戲的狀態挑出要存雲端的欄位（音量、難度開關那些是這台電腦的偏好，不存）。 */
  function pick(S) { var r = {}, b = blank(); Object.keys(b).forEach(function (k) { r[k] = S && S[k] !== undefined ? S[k] : b[k]; }); r.log = (r.log || []).slice(-LOG_CAP); return r; }

  /**
   * 十關都完成了嗎（開放條件）。
   * @param units      [{id}…] 或 config 的 [[id,名稱]…]
   * @param unitStars  { 單元id: 作品星 }
   * @param play       { 單元id: true }  實作體驗（第 5、10 關）
   * @param openAll    備課模式
   * 回傳 { ok, done, total }
   */
  function unlocked(units, unitStars, play, openAll) {
    var R = global.ROUTE, d = { unitStars: unitStars || {}, play: play || {} };
    units = units || [];
    var done = R && R.unitDone ? units.filter(function (u) { return R.unitDone(u.id || u[0], d); }).length : 0;
    return { ok: !!openAll || (units.length > 0 && done === units.length), done: done, total: units.length };
  }

  global.TOWERSAVE = { KEY: KEY, LOG_CAP: LOG_CAP, CARD_KEYS: CARD_KEYS, TALENT_KEYS: TALENT_KEYS, ACH_KEYS: ACH_KEYS, SKIN_KEYS: SKIN_KEYS, TOWER_KEYS: TOWER_KEYS,
                       blank: blank, normalize: normalize, pick: pick, unlocked: unlocked };
})(typeof window !== 'undefined' ? window : this);
