/* =====================================================================
   積木拼圖的重新判定（上下學期、網頁和後端共用同一份，2026-12-25）
   ---------------------------------------------------------------------
   老師 12-25：兩學期用同一套給星（基本題 2⭐、變化題①② 各 +1⭐）⇒「依建議調整」。
   ★ 後端（Colab）不另外寫一份 Python：直接用 node 跑這一份和題目檔，
     題目、判定只有一份，改了題目不必兩邊改，也不會兩邊判得不一樣。
   PUZZLEJUDGE.check({ term, unit, sid, part, ver, programs }) → { ok, code, msg }
     programs：每個角色一份程式；也收積木工作區的存檔格式（[{ d, p }, …]）
   PUZZLEJUDGE.stars({ p0, p1, p2 })＝這一關幾顆星（沒過基本題＝0）
   ⚠️ 要先載入 drawjudge、algojudge、puzzle-levels、algojudge1、puzzle-levels1。
   ⚠️ 程式只是資料，由我們自己的直譯器一步一步跑（有步數上限），不會執行學生送來的程式碼。
   ===================================================================== */
(function (global) {
  'use strict';
  var STARS = [2, 1, 1], SETS = { '11501': global.PUZZLELEVELS1, '11502': global.PUZZLELEVELS };
  function clean(l, dep) {
    if (dep > 40) throw new Error('太深');
    return (Array.isArray(l) ? l : []).map(function (n) {
      var o = { id: String(n.id), args: (n.args || []).map(function (a) { return a && typeof a === 'object' ? clean([a], dep + 1)[0] : a == null ? '' : String(a).trim(); }) };
      if (n.children) o.children = clean(n.children, dep + 1); if (n.children2) o.children2 = clean(n.children2, dep + 1);
      return o;
    });
  }
  /** 工作區的存檔 → 每個角色一份程式 */
  /* 單獨放在程式區的條件、數值（最外層的橢圓、六角形）不會跑，判定不算 —— 和 blocks.js 的 solidOf 同一條規則。
     ⚠️ 這裡沒有載 blocks.js（後端也是跑這一份），只能照代號認；puzzlejudge 認得的和 BLOCKS.DEFS 對不對得上，blocks.test.js 會查。 */
  var LOOSE = /^(op\.|arg\.|data\.var$|sensing\.(?!ask$)|list\.(item|length|contents|contains|indexof)$)/;
  function programsOf(state) {
    return (Array.isArray(state) ? state : []).map(function (x) {
      return clean((Array.isArray(x) ? x : ((x && x.d) || []).concat((x && x.p) || [])).filter(function (n) { return n && !LOOSE.test(String(n.id)); }), 0);
    });
  }
  function levelOf(term, unit) { return (SETS[String(term)] || []).filter(function (L) { return L.unit === unit; })[0] || null; }
  function check(o) {
    try {
      var L = levelOf(o.term, o.unit), i = Number(o.part);
      if (!L || !(i === 0 || i === 1 || i === 2)) return { ok: false, code: 'nolevel', msg: '沒有這一題' };
      var t = L.tasks(Number(o.sid) || 0, Number(o.ver) || 0)[i], ps = programsOf(o.programs);
      /* 系統寫好的角色（例如戰車、子彈）一律用題目裡那一份，不看送來的 */
      if (t.sprites) ps = t.sprites.map(function (s, k) { return s.given ? clean(s.given, 0) : ps[k] || []; });
      var r = t.judge(ps); return { ok: !!r.ok, code: r.code || '', msg: String(r.msg || '').replace(/<[^>]*>/g, '') };
    } catch (e) { return { ok: false, code: 'error', msg: '這份程式跑不起來' }; }
  }
  function stars(p) { p = p || {}; return p.p0 ? STARS[0] + (p.p1 ? STARS[1] : 0) + (p.p2 ? STARS[2] : 0) : 0; }
  global.PUZZLEJUDGE = { check: check, stars: stars, levelOf: levelOf, programsOf: programsOf, LOOSE: LOOSE, STARS: STARS };
})(typeof window !== 'undefined' ? window : this);
