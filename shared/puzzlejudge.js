/* =====================================================================
   積木拼圖的重新判定（上下學期、網頁和後端共用同一份，2026-12-25）
   ---------------------------------------------------------------------
   老師 12-25：兩學期用同一套給星（基本題 2⭐、變化題①② 各 +1⭐）⇒「依建議調整」。
   老師 2026-12-28：「程式不論難度都是相同星星數嗎?」「能不能在某些程式設定分段,多給星星數?補足100個最高星星數?」⇒ A、B 綜合：
     A 變化題依難度加重（WEIGHTS，只有下學期第 3、4、6～9 關；沒寫的關卡照舊 2＋1＋1，上學期不變）
     B 第 6～9 關的基本題分兩段：第 3 題（part 3，記成 p3）＝基本題的「前半段」1⭐，整題做完再 1⭐，合計還是 2⭐＝通關。
   ★ 後端（Colab）不另外寫一份 Python：直接用 node 跑這一份和題目檔，
     題目、判定只有一份，改了題目不必兩邊改，也不會兩邊判得不一樣。
   PUZZLEJUDGE.check({ term, unit, sid, part, ver, programs }) → { ok, code, msg }
     programs：每個角色一份程式；也收積木工作區的存檔格式（[{ d, p }, …]）
   PUZZLEJUDGE.stars({ p0, p1, p2, p3 }, 關卡)＝這一關幾顆星（沒過基本題＝0，只過前半段＝1）
   ★ 只拼流程圖、不寫程式的關卡（下學期第 5、10 關；老師 2026-12-28：「第 5、10 關 加星星,因為也是有體驗活動的過程」）
     第 0 題＝流程圖（2⭐）：programs＝[[{ id:'flow.card', args:[第 1 格放的字] }, …]]，重新和題目對一次。
     第 1 題＝實作體驗做完（2⭐）：programs＝[[{ id:'play.done' }]]。⚠️ 這一題只能相信頁面說「做完了」，沒辦法重跑。
   ⚠️ 要先載入 drawjudge、algojudge、puzzle-levels、algojudge1、puzzle-levels1。
   ⚠️ 程式只是資料，由我們自己的直譯器一步一步跑（有步數上限），不會執行學生送來的程式碼。
   ===================================================================== */
(function (global) {
  'use strict';
  /* ⚠️ 後端（11502/backend.ipynb 的 PUZZLE_WEIGHTS）和 shared/grading.js 的 PUZZLE_WEIGHTS 是同一張表，puzzlestar.test.js 會比對 */
  var WEIGHTS = { '4-2-3': [2, 1, 2], '4-3-1': [2, 1, 2], '6-2-1': [2, 2, 2], '6-2-2': [2, 2, 2], '6-3-1': [2, 2, 2], '6-3-2': [2, 2, 2] };
  var STARS = [2, 1, 1], FLOW_STARS = [2, 2], FLOWS = global.FLOWLEVELS || [], SETS = { '11501': global.PUZZLELEVELS1, '11502': global.PUZZLELEVELS };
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
  function flowOf(term, unit) { return String(term) === '11502' ? FLOWS.filter(function (L) { return L.unit === unit; })[0] || null : null; }
  /* 流程圖的每一格（和 flowguide.js 的 nodes 同一個順序；後端沒有載那一支，puzzlestar.test.js 會比對） */
  function cells(parts) {
    var o = [];
    function go(a) { (a || []).forEach(function (n) { if (typeof n === 'string') o.push(n); else if (n.sub) o.push(n.sub); else if (n.if) { o.push(n.if); go(n.yes); go(n.no); } else go(n.body); }); }
    parts.forEach(function (p) { go(p.steps); }); return o;
  }
  function flowCheck(L, o, i) {
    var P = (programsOf(o.programs)[0]) || [];
    if (i === 1) return P.length === 1 && P[0].id === 'play.done' ? { ok: true, code: 'ok', msg: '' } : { ok: false, code: 'wrong', msg: '實作體驗還沒做完' };
    if (i !== 0) return { ok: false, code: 'nolevel', msg: '沒有這一題' };
    var t = L.tasks(Number(o.sid) || 0, Number(o.ver) || 0)[0], N = cells(t.guide), flat = function (x) { return String(x).replace(/\s+/g, ''); };
    var put = P.map(function (n) { return n.id === 'flow.card' ? flat((n.args || [])[0]) : ''; }), want = N.map(flat);
    var any = (t.flow.any || []).map(function (g) { return g.map(function (x) { return typeof x === 'number' ? x : N.indexOf(x); }); });
    var ok = put.length === want.length && put.slice().sort().join('|') === want.slice().sort().join('|') && put.every(function (x, k) {
      return (any.filter(function (g) { return g.indexOf(k) >= 0; })[0] || [k]).some(function (j) { return want[j] === x; }); });
    return ok ? { ok: true, code: 'ok', msg: '' } : { ok: false, code: 'wrong', msg: '流程圖和題目對不起來' };
  }
  function check(o) {
    try {
      var F = flowOf(o.term, o.unit); if (F) return flowCheck(F, o, Number(o.part));
      var L = levelOf(o.term, o.unit), i = Number(o.part);
      if (!L || !(i === 0 || i === 1 || i === 2 || i === 3)) return { ok: false, code: 'nolevel', msg: '沒有這一題' };
      var t = L.tasks(Number(o.sid) || 0, Number(o.ver) || 0)[i === 3 ? 0 : i], ps = programsOf(o.programs);
      if (i === 3 && !t.half) return { ok: false, code: 'nolevel', msg: '沒有這一題' };
      /* 系統寫好的角色（例如戰車、子彈）一律用題目裡那一份，不看送來的 */
      if (t.sprites) ps = t.sprites.map(function (s, k) { return s.given ? clean(s.given, 0) : ps[k] || []; });
      var r = (i === 3 ? t.half : t).judge(ps); return { ok: !!r.ok, code: r.code || '', msg: String(r.msg || '').replace(/<[^>]*>/g, '') };
    } catch (e) { return { ok: false, code: 'error', msg: '這份程式跑不起來' }; }
  }
  function weights(unit) { return WEIGHTS[unit] || STARS; }
  function stars(p, unit) { p = p || {}; var w = weights(unit); return p.p0 ? w[0] + (p.p1 ? w[1] : 0) + (p.p2 ? w[2] : 0) : p.p3 ? 1 : 0; }
  global.PUZZLEJUDGE = { check: check, stars: stars, levelOf: levelOf, flowOf: flowOf, cells: cells, FLOW_STARS: FLOW_STARS, programsOf: programsOf, LOOSE: LOOSE, STARS: STARS, WEIGHTS: WEIGHTS, weights: weights };
})(typeof window !== 'undefined' ? window : this);
