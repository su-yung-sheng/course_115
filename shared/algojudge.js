/* =====================================================================
   看「跑出來的結果」判定：排序、搜尋、小鳥吃蟲（2026-12-24 新制試做；只有 shared/puzzle-trial.html 在用）
   ---------------------------------------------------------------------
   和 drawjudge.js 同一個想法：畫面上沒有解答 ⇒ 不能和標準答案逐塊比。
   這裡把學生的程式拿好幾十組資料真的跑一遍（含最小的在最後、找不到、新牌最大…），看結果對不對。
   ★ 答錯時回傳出錯的那一組資料（lists）：頁面把它放上舞台，學生點機器人就看得到哪裡錯。
   ★ 訊息只說發生了什麼事，不說該放哪一塊、填什麼數字。
   ⚠️ 執行規則要和 blocks.js 的引擎一致（比大小、清單第幾項、重複的次數上限）。
   ⚠️ 正式上線前，後端要有同一套 Python 版。
   ===================================================================== */
(function (global) {
  'use strict';
  var L0 = '原始資料', L1 = '已排序資料';
  var DEFINE = { 'my.define': 0, 'my.definep': 1, 'my.definep2': 2 };
  var CALL = { 'my.call': 0, 'my.callp': 1, 'my.callp2': 2 };
  var MAX_STEP = 30000, MAX_UNTIL = 200, MAX_REPEAT = 50;
  function Stop(code) { this.code = code; }
  function name(v) { return String(v == null ? '' : v).trim(); }
  function N(x) { return parseFloat(x) || 0; }
  /** Scratch 的比較（和 blocks.js 的 cmp 一樣） */
  function cmp(a, b) {
    var blank = function (x) { return x === '' || x == null || (typeof x === 'string' && x.trim() === ''); };
    var n1 = Number(a), n2 = Number(b);
    if (blank(a) || blank(b) || isNaN(n1) || isNaN(n2)) {
      var s1 = String(a == null ? '' : a).toLowerCase(), s2 = String(b == null ? '' : b).toLowerCase();
      return s1 < s2 ? -1 : (s1 > s2 ? 1 : 0);
    }
    return n1 < n2 ? -1 : (n1 > n2 ? 1 : 0);
  }
  function rng(text) { return global.DRAWJUDGE.rng(text); }
  function pick(r, a) { return a[Math.floor(r() * a.length)]; }
  function int(r, lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); }

  /* ── 執行 ── */
  function world(o) {
    o = o || {};
    return { vars: o.vars || {}, lists: o.lists || {}, answer: o.answer == null ? '' : o.answer, says: [], seen: {}, loops: 0, steps: 0, notes: [], local: o.local || [],
             mouse: { x: 0, y: -170, down: false }, keys: {}, actors: [], threads: [], gone: 0, set: {}, rand: null };
  }
  function listOf(w, n) { n = name(n); return w.lists[n] || (w.lists[n] = []); }
  /** 變數放在哪裡：「僅適用當前角色」的放在那個角色（分身）自己身上 */
  function store(w, T, n) { return T.actor && w.local.indexOf(name(n)) >= 0 ? (T.actor.vars = T.actor.vars || {}) : w.vars; }
  function value(v, w, T) {
    if (!v || typeof v !== 'object') return v;
    var a = v.args || [], A = function (i) { return value(a[i], w, T); };
    switch (v.id) {
      case 'arg.param': return (T.params || {})[name(a[0])] || 0;
      case 'data.var': var x = store(w, T, a[0])[name(a[0])]; return x == null ? 0 : x;
      case 'op.mul': return N(A(0)) * N(A(1));
      case 'op.random': var ra = N(A(0)), rb = N(A(1)); w.rolls = (w.rolls || 0) + 1; return Math.min(ra, rb) + Math.floor(w.rand() * (Math.abs(rb - ra) + 1));
      case 'list.contains': var hv = A(1); return listOf(w, a[0]).some(function (q) { return cmp(q, hv) === 0; });
      case 'list.indexof': var iv = A(0), IL = listOf(w, a[1]); for (var ix = 0; ix < IL.length; ix++) if (cmp(IL[ix], iv) === 0) return ix + 1; return 0;
      case 'op.add': return N(A(0)) + N(A(1));
      case 'op.sub': return N(A(0)) - N(A(1));
      case 'op.div': var d = N(A(1)); return d === 0 ? 0 : N(A(0)) / d;
      case 'op.mathop': var m = N(A(1)), f = name(a[0]);
        return f === '無條件捨去' ? Math.floor(m) : f === '無條件進位' ? Math.ceil(m) : f === '平方根' ? Math.sqrt(m) : Math.abs(m);
      case 'op.join': return String(A(0) == null ? '' : A(0)) + String(A(1) == null ? '' : A(1));
      case 'op.gt': return cmp(A(0), A(1)) > 0;
      case 'op.lt': return cmp(A(0), A(1)) < 0;
      case 'op.eq': return cmp(A(0), A(1)) === 0;
      case 'op.and': return truth(a[0], w, T) && truth(a[1], w, T);
      case 'op.or': return truth(a[0], w, T) || truth(a[1], w, T);
      case 'sensing.answer': return w.asked ? w.answer : '';      // 還沒問就沒有答案（2026-12-28）
      case 'sensing.mousedown': return !!w.mouse.down;
      case 'sensing.keydown': return !!w.keys[name(a[0])];
      case 'sensing.touchcolor': return touchColor(w, T.actor, name(a[0]));
      case 'sensing.touching': return touching(w, T.actor, name(a[0]));
      case 'list.item':
        var L = listOf(w, a[0]), i = Math.floor(Number(A(1)));
        if (i >= 1 && i <= L.length) { (w.seen[name(a[0])] = w.seen[name(a[0])] || {})[i] = 1; return L[i - 1]; }
        return '';
      case 'list.length': return listOf(w, a[0]).length;
      case 'list.contents': return listOf(w, a[0]).join(' ');
    }
    return 0;
  }
  function truth(v, w, T) {
    if (!v || typeof v !== 'object') return false;          // 空的判斷格＝不成立
    var r = value(v, w, T);
    return typeof r === 'boolean' ? r : !!N(r);
  }
  function* list(items, w, T) {
    for (var i = 0; i < (items || []).length; i++) if ((yield* node(items[i], w, T)) === 'dead') return 'dead';
  }
  function* node(n, w, T) {
    if (++w.steps > MAX_STEP) throw new Stop('long');
    var a = n.args || [], A = function (i) { return value(a[i], w, T); }, st = T.actor && T.actor.st, k;
    if (n.id in DEFINE) return;
    if (n.id in CALL) {
      var p = T.procs[name(a[0])];
      if (!p) throw new Stop('noproc');
      if ((T.depth || 0) > 8) throw new Stop('long');
      var pr = {};
      for (k = 1; k <= DEFINE[p.id]; k++) pr[name(p.args[k])] = N(A(k));
      return yield* list(p.children, w, { procs: T.procs, actor: T.actor, params: pr, depth: (T.depth || 0) + 1 });
    }
    switch (n.id) {
      case 'control.repeat':
        var t = Math.max(0, Math.min(MAX_REPEAT, Math.round(N(A(0)))));
        for (k = 0; k < t; k++) { if ((yield* list(n.children, w, T)) === 'dead') return 'dead'; yield 'tick'; }
        return;
      case 'control.repeatuntil':
        for (k = 0; !truth(a[0], w, T); k++) {
          if (k >= MAX_UNTIL && !T.actor) throw new Stop('loop');
          w.loops++;
          if ((yield* list(n.children, w, T)) === 'dead') return 'dead';
          yield 'tick';
        }
        return;
      case 'control.forever':
        for (k = 0; ; k++) {
          if (k >= MAX_UNTIL && !T.actor) throw new Stop('loop');
          if ((yield* list(n.children, w, T)) === 'dead') return 'dead';
          yield 'tick';
        }
      case 'control.if': if (truth(a[0], w, T)) return yield* list(n.children, w, T); return;
      case 'control.ifelse': return yield* list(truth(a[0], w, T) ? n.children : n.children2, w, T);
      case 'data.setvar': var v = A(1), q = Number(v);
        store(w, T, a[0])[name(a[0])] = (v === '' || v == null) ? 0 : typeof v === 'boolean' ? String(v) : isNaN(q) ? v : q; w.set[name(a[0])] = 1; return;
      case 'data.changevar': var sv = store(w, T, a[0]); sv[name(a[0])] = N(sv[name(a[0])]) + N(A(1)); w.set[name(a[0])] = 1; return;
      case 'list.replace': var RL = listOf(w, a[0]), ri = Math.floor(Number(A(1))); if (ri >= 1 && ri <= RL.length) RL[ri - 1] = A(2); return;
      case 'music.note': w.notes.push(N(A(0))); (w.beats = w.beats || []).push(N(A(1))); if (T.actor) for (k = 0; k < N(A(1)) * 15; k++) yield 'tick'; return;
      case 'control.wait': if (T.actor) for (k = 0; k < N(A(0)) * 30; k++) yield 'tick'; return;
      case 'list.delete': var D = listOf(w, a[0]), di = Math.floor(Number(A(1))); if (di >= 1 && di <= D.length) D.splice(di - 1, 1); return;
      case 'list.insert': var I = listOf(w, a[1]), ii = Math.floor(Number(A(2))); if (ii >= 1 && ii <= I.length + 1) I.splice(ii - 1, 0, A(0)); return;
      case 'list.add': listOf(w, a[1]).push(A(0)); return;
      case 'list.deleteall': listOf(w, a[0]).length = 0; return;
      case 'looks.sayfor': case 'looks.say': var tx = String(A(0)); w.says.push(tx); if (T.actor) { T.actor.said = tx; (T.actor.saids = T.actor.saids || []).push(tx); if (n.id === 'looks.sayfor') for (k = 0; k < N(A(1)) * 30; k++) yield 'tick'; } return;
      case 'sensing.ask': w.asked = (w.asked || 0) + 1; return;
      /* 遊戲 */
      case 'looks.show': if (st) st.visible = true; return;
      case 'looks.hide': if (st) st.visible = false; return;
      case 'looks.costume': if (st) st.costume = name(a[0]); return;
      case 'motion.gotorandom': if (st) { st.x = Math.round(w.rand() * 400 - 200); st.y = Math.round(w.rand() * 280 - 140); } return;
      case 'motion.gotomouse': if (st) { st.x = w.mouse.x; st.y = w.mouse.y; } return;
      case 'motion.move': if (st) { var mr = st.dir * Math.PI / 180, md = N(A(0)); st.x += md * Math.sin(mr); st.y += md * Math.cos(mr); } return;
      case 'motion.turnright': if (st) st.dir += N(A(0)); return;
      case 'motion.turnleft': if (st) st.dir -= N(A(0)); return;
      case 'motion.point': if (st) st.dir = N(A(0)); return;
      case 'motion.goto': if (st) { st.x = N(A(0)); st.y = N(A(1)); } return;
      case 'motion.changex': if (st) st.x += N(A(0)); return;
      case 'motion.changey': if (st) st.y += N(A(0)); return;
      case 'motion.gotosprite': var gp = place(w, a[0]); if (st && gp) { st.x = gp.x; st.y = gp.y; } return;
      case 'motion.pointto': var pp = place(w, a[0]); if (st && pp && (pp.x !== st.x || pp.y !== st.y)) st.dir = Math.atan2(pp.x - st.x, pp.y - st.y) * 180 / Math.PI; return;
      case 'control.clone': if (T.actor) clone(w, T.actor); return;
      case 'control.delclone': if (T.actor && T.actor.clone) { T.actor.alive = false; w.gone++; w.threads.forEach(function (h) { if (h.actor === T.actor) h.dead = true; }); return 'dead'; } return;
    }
  }
  function place(w, n) { n = name(n); if (n === '鼠標') return w.mouse; var o = w.actors.filter(function (x) { return x.name === n && x.alive && !x.clone; })[0]; return o ? o.st : null; }
  function procsOf(program) { var o = {}; (program || []).forEach(function (n) { if (n.id in DEFINE) o[name(n.args[0])] = n; }); return o; }
  /** 某一種帽子底下的每一疊 */
  function scripts(program, hat) {
    var out = [], cur = null;
    (program || []).forEach(function (n) {
      if (n.id in DEFINE) { cur = null; return; }
      if (/^events\./.test(n.id) || n.id === 'control.whenclone') { cur = n.id === hat ? [] : null; if (cur) out.push(cur); }
      else if (cur) cur.push(n);
    });
    return out;
  }
  function walk(items, f) { (items || []).forEach(function (n) { if (!n || typeof n !== 'object') return; f(n); walk(n.args, f); walk(n.children, f); walk(n.children2, f); }); }
  function countOf(program, f) { var c = 0; walk(program, function (n) { if (f(n)) c++; }); return c; }

  /** 跑一次。hat＝帽子（預設當角色被點擊）；proc＝直接叫這個副程式 */
  function exec(program, w, o) {
    o = o || {};
    var T = { procs: procsOf(program) }, err = null;
    if (!w.rand) w.rand = rng('exec');
    var ss = o.proc ? [[{ id: 'my.call', args: [o.proc] }]] : scripts(program, o.hat || 'events.whenclicked');
    try { ss.forEach(function (s) { var g = list(s, w, T); while (!g.next().done) { /* 跑到完 */ } }); }
    catch (e) { if (e instanceof Stop) err = e.code; else throw e; }
    return err;
  }
  var no = function (code, msg, lists) { var o = { ok: false, code: code, msg: msg }; if (lists) o.lists = lists; return o; };
  var yes = function (msg) { return { ok: true, code: 'ok', msg: msg || '三個條件都做到了！' }; };
  function show(a) { return a.length ? a.join('、') : '（空的）'; }
  function basic(err) {
    if (err === 'noproc') return no('noproc', '程式叫了一個還沒定義的副程式。看看兩邊的名字是不是同一個。');
    if (err === 'long') return no('long', '程式一直跑不完。看看副程式是不是叫到自己。');
    return null;
  }

  /* ── 測試資料：固定的特例＋亂數（同一題每次都一樣）── */
  function shuffled(r, a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function some(r, n, hi, uniq) {
    var a = [], x;
    while (a.length < n) { x = int(r, 1, hi); if (!uniq || a.indexOf(x) < 0) a.push(x); }
    return a;
  }
  function asc(a, b) { return a - b; }
  function desc(a, b) { return b - a; }

  /* ═══ 第 6 關：找出最小（大）值的位置 ═══
     spec { best:'min'|'max', out:'最小值位置', from:1, upto:null } */
  function find(program, spec) {
    var def = (program || []).filter(function (n) { return n.id in DEFINE; })[0];
    if (!def) return no('nodef', '還沒有定義副程式 —— 機器人要叫它，才會去找。');
    if (!(def.children || []).length) return no('empty', '副程式裡面還是空的。');
    var from = spec.from || 1, r = rng('find' + JSON.stringify(spec)), word = spec.best === 'max' ? '最大' : '最小', i, n;
    var min = spec.upto || from + 1, sets = [];
    for (n = min; n <= min + 6; n++) sets.push(some(r, n, 20, true).sort(asc), some(r, n, 20, true).sort(desc), some(r, n, 10), some(r, n, 30, true));
    for (i = 0; i < 16; i++) sets.push(some(r, min + i % 7, 10));
    var vars = {};                                        // 變數留著上一次的值：忘記重新開始的程式會露出來
    for (i = 0; i < sets.length; i++) {
      var a = sets[i], w = world({ lists: {}, vars: vars });
      w.lists[L0] = a.slice(); w.lists[L1] = [];
      var e = exec(program, w, { proc: name(def.args[0]) }), b = basic(e);
      if (b) return b;
      var ls = {}; ls[L0] = a; ls[L1] = [];
      if (e === 'loop') return no('loop', '數字是 ' + show(a) + ' 的時候，程式停不下來。', ls);
      if (!w.set[spec.out]) return no('notset', '跑完以後，「' + spec.out + '」裡面沒有記到東西。');
      var zone = a.slice(from - 1, spec.upto || a.length), best = (spec.best === 'max' ? Math.max : Math.min).apply(null, zone), p = w.vars[spec.out];
      if (Number(p) !== Math.floor(Number(p)) || p < 1 || p > a.length) return no('range', '數字是 ' + show(a) + '：記到第 ' + p + ' 項，可是沒有這一項。', ls);
      if (p < from) return no('before', '數字是 ' + show(a) + '：記到第 ' + p + ' 項，可是前 ' + (from - 1) + ' 項已經排好了，不能算進來。', ls);
      if (spec.upto && p > spec.upto) return no('after', '數字是 ' + show(a) + '：記到第 ' + p + ' 項，可是只能看前 ' + spec.upto + ' 項。', ls);
      if (a[p - 1] !== best) return no('wrong', '數字是 ' + show(a) + '：你的程式記到第 ' + p + ' 項（' + a[p - 1] + '），可是' + (spec.from || spec.upto ? '這個範圍裡' : '') + word + '的是 ' + best + '。', ls);
      vars = w.vars;
    }
    return yes();
  }

  /* ═══ 第 7 關：插入排序 ═══  spec { n, desc, keep } */
  function sort(program, spec) {
    if (!scripts(program, 'events.whenclicked').length) return no('hat', '點機器人沒有反應 —— 程式還沒有開頭。');
    var n = spec.n, r = rng('sort' + JSON.stringify(spec)), sets = [], i, vars = {};
    for (i = 0; i < 4; i++) sets.push(some(r, n, 10));
    sets.push(some(r, n, 30, true).sort(asc), some(r, n, 30, true).sort(desc), some(r, n, 3), some(r, n, 1));
    for (i = 0; i < 24; i++) sets.push(some(r, n, i % 2 ? 10 : 40));
    for (i = 0; i < sets.length; i++) {
      var a = sets[i], w = world({ lists: {}, vars: vars }), ls = {};
      w.lists[L0] = a.slice(); w.lists[L1] = []; ls[L0] = a; ls[L1] = [];
      var e = exec(program, w), b = basic(e), out = w.lists[L1].map(Number), head = '原始資料是 ' + show(a) + '：';
      if (b) return b;
      if (e === 'loop') return no('loop', head + (out.length ? '排到「' + show(out) + '」，下一張牌就停不下來。' : '第一張牌就停不下來。') + '看看那時候新牌要插在哪裡。', ls);
      var want = a.slice().sort(spec.desc ? desc : asc); if (spec.keep) want = want.slice(0, spec.keep);
      if (out.join() === want.join()) { vars = w.vars; continue; }
      if (!out.length) return no('none', '跑完以後，已排序資料還是空的。', ls);
      if (w.lists[L1].some(function (x) { return x === '' || isNaN(Number(x)); })) return no('blank', head + '排出來的結果裡有空白的格子。', ls);
      if (spec.keep && out.length > spec.keep) return no('keep', head + '最後留下 ' + out.length + ' 個，只要留前 ' + spec.keep + ' 名。', ls);
      if (out.length !== want.length) return no('count', head + '排出來有 ' + out.length + ' 個數字，應該要有 ' + want.length + ' 個。', ls);
      var left = want.slice(); out.forEach(function (x) { var k = left.indexOf(x); if (k >= 0) left.splice(k, 1); });
      if (left.length) return no('lost', head + '排出來是 ' + show(out) + '，數字和原本的不一樣，有的' + (spec.keep ? '名次不對' : '重複了、有的不見了') + '。', ls);
      return no('order', head + '排出來是 ' + show(out) + '，沒有由' + (spec.desc ? '大到小' : '小到大') + '。', ls);
    }
    return yes();
  }

  /* 說出來的話：有沒有提到這個數字、有沒有說「沒有」 */
  function says(t, n) { return (t.match(/\d+(\.\d+)?/g) || []).map(Number).indexOf(n) >= 0; }
  function none(t) { return /沒有|找不到/.test(t); }
  function report(w, pos, ans, ls, a) {
    var head = '資料是 ' + show(a) + '，要找 ' + ans + '：', all = w.says, last = all[all.length - 1] || '';
    if (!all.length) return no('silent', head + '程式跑完，什麼都沒說。', ls);
    if (pos) {
      if (none(last)) return no('missed', head + '明明在第 ' + pos + ' 項，程式卻說「' + last + '」。', ls);
      if (!says(last, pos)) return no('pos', head + '在第 ' + pos + ' 項，程式卻說「' + last + '」。', ls);
      if (all.some(none)) return no('both', head + '在第 ' + pos + ' 項，可是程式也說了「' + all.filter(none)[0] + '」。', ls);
    } else if (none(last) && all.some(function (t) { return !none(t) && /\d/.test(t); })) return no('both', head + '資料裡沒有（或不在要找的範圍）' + ans + '，可是程式也說了「' + all.filter(function (t) { return !none(t) && /\d/.test(t); })[0] + '」。', ls);
    else if (!none(last)) return no('ghost', head + '資料裡沒有（或不在要找的範圍）' + ans + '，程式卻說「' + last + '」。', ls);
    return null;
  }
  /* 「詢問」要接在帽子（或帽子叫到的副程式）底下才算有問；放在旁邊沒接上的不算（2026-12-28 亂放測試抓到的） */
  function asks(program, hat) { return live(program, hat).some(function (l) { return countOf(l, function (n) { return n.id === 'sensing.ask'; }) > 0; }); }
  function live(program, hat) { return scripts(program, hat).concat((program || []).filter(function (n) { return n.id in DEFINE; }).map(function (n) { return n.children || []; })); }
  /* 結果對了，可是條件或算式還留著空格（例如「或」只填一邊，剛好也跑得對）⇒ 還不算做完 */
  var HOLE = { 'op.and': '而且', 'op.or': '或', 'op.not': '不成立', 'op.gt': '＞', 'op.lt': '＜', 'op.eq': '＝', 'op.add': '＋', 'op.sub': '－', 'op.mul': '×', 'op.div': '÷', 'control.if': '如果', 'control.ifelse': '如果…否則', 'control.repeatuntil': '重複直到' };
  function hole(programs) {
    var bad = null;
    (programs || []).forEach(function (p) {
      ['events.whenflag', 'events.whenclicked', 'control.whenclone'].forEach(function (h) {
        live(p, h).forEach(function (l) { walk(l, function (n) { if (!bad && HOLE[n.id] && (n.args || []).some(function (a) { return a == null || a === ''; })) bad = n.id; }); });
      });
    });
    return bad ? no('hole', '結果是對的！可是「' + HOLE[bad] + '」裡面還有一格是空的，把它補完。') : null;
  }
  function guard(f, many) { return function (ps) { var r = f.apply(null, arguments); return r && r.ok && hole(many ? ps : [ps]) || r; }; }
  function start(program) {
    if (!scripts(program, 'events.whenclicked').length) return no('hat', '點機器人沒有反應 —— 程式還沒有開頭。');
    if (!asks(program, 'events.whenclicked')) return no('noask', '機器人還沒有問要找哪個數字。');
    return null;
  }

  /* ═══ 第 8 關：循序搜尋 ═══  spec { back:false, stop:1 }（back＝從最後往前，只找到第 stop 項） */
  function search(program, spec) {
    var s0 = start(program); if (s0) return s0;
    var r = rng('search' + JSON.stringify(spec)), stop = spec.stop || 1, cases = [], i, vars = {};
    for (i = 0; i < 12; i++) {
      var a = some(r, 10 - (i % 4), 40, i % 3 !== 2), n = a.length;
      cases.push([a, a[n - 1]], [a, a[0]], [a, 99], [a, a[Math.floor(n / 2)]], [a, a[stop - 1]], [a, a[Math.max(0, stop - 2)]]);
    }
    for (i = 0; i < cases.length; i++) {
      var L = cases[i][0], ans = cases[i][1], w = world({ lists: {}, answer: String(ans), vars: vars }), ls = {};
      w.lists[L0] = L.slice(); ls[L0] = L;
      var pos = spec.back ? L.lastIndexOf(ans) + 1 : L.indexOf(ans) + 1; if (pos < stop) pos = 0;
      var e = exec(program, w), b = basic(e); if (b) return b;
      if (e === 'loop') return no('loop', '資料是 ' + show(L) + '，要找 ' + ans + '（' + (pos ? '在第 ' + pos + ' 項' : '不在裡面') + '）：程式停不下來。', ls);
      var bad = report(w, pos, ans, ls, L); if (bad) return bad;
      var seen = Object.keys(w.seen[L0] || {}).map(Number);
      if (pos && seen.some(function (k) { return spec.back ? k < pos : k > pos; })) return no('nostop', spec.back ? '要找 ' + ans + '：從最後面開始看，第 ' + pos + ' 項就找到了，程式卻還看了更前面的資料。' : '要找 ' + ans + '，第 ' + pos + ' 項就找到了，程式卻還繼續往下看。', ls);
      if (!pos && spec.back && seen.some(function (k) { return k < stop - 1; })) return no('toofar', '只要找到第 ' + stop + ' 項為止，程式卻看了更前面的資料。', ls);
      vars = w.vars;
    }
    return yes();
  }

  /* ═══ 第 8 關變化題②：數一數 ═══  spec { op:'eq'|'gt'|'lt' } */
  var OPW = { eq: '和它一樣', gt: '比它大', lt: '比它小' };
  function tally(program, spec) {
    var s0 = start(program); if (s0) return s0;
    var r = rng('tally' + spec.op), i, vars = {};
    for (i = 0; i < 40; i++) {
      var a = some(r, 10 - (i % 5), 8), ans = i % 6 === 5 ? (spec.op === 'gt' ? 9 : spec.op === 'lt' ? 0 : 9) : i % 2 ? a[a.length - 1] : int(r, 1, 8), w = world({ lists: {}, answer: String(ans), vars: vars }), ls = {};
      w.lists[L0] = a.slice(); ls[L0] = a;
      var want = a.filter(function (x) { return spec.op === 'eq' ? x === ans : spec.op === 'gt' ? x > ans : x < ans; }).length;
      var e = exec(program, w), b = basic(e); if (b) return b;
      var head = '資料是 ' + show(a) + '，輸入 ' + ans + '：';
      if (e === 'loop') return no('loop', head + '程式停不下來。', ls);
      var last = w.says[w.says.length - 1];
      if (last == null) return no('silent', head + '程式跑完，什麼都沒說。', ls);
      if (!says(last, want)) return no('wrong', head + OPW[spec.op] + '的有 ' + want + ' 個，程式卻說「' + last + '」。', ls);
      vars = w.vars;
    }
    return yes();
  }

  /* ═══ 第 9 關：二元搜尋 ═══  spec { desc:false, from:1 } */
  function bsearch(program, spec) {
    var s0 = start(program); if (s0) return s0;
    var from = spec.from || 1, r = rng('bs' + JSON.stringify(spec)), sizes = [13, from + 1, from + 6, 20, 31], vars = {}, slow = null;
    for (var q = 0; q < sizes.length; q++) {
      var a = some(r, sizes[q], 90, true).sort(spec.desc ? desc : asc), asks = a.concat([0, 95]);
      for (var i = 1; i < a.length; i += 3) if (Math.abs(a[i] - a[i - 1]) > 1) asks.push(Math.min(a[i], a[i - 1]) + 1);
      for (i = 0; i < asks.length; i++) {
        var ans = asks[i], w = world({ lists: {}, answer: String(ans), vars: vars }), ls = {};
        w.lists[L1] = a.slice(); ls[L1] = a;
        var pos = a.indexOf(ans) + 1; if (pos < from) pos = 0;
        var e = exec(program, w), b = basic(e); if (b) return b;
        if (e === 'loop') return no('loop', '資料是 ' + show(a) + '，要找 ' + ans + '（' + (pos ? '在第 ' + pos + ' 項' : '不在要找的範圍裡') + '）：程式停不下來，範圍沒有再變小。', ls);
        var bad = report(w, pos, ans, ls, a); if (bad) return bad;
        var looked = Object.keys(w.seen[L1] || {}).length, top = Math.floor(Math.log(a.length - from + 1) / Math.LN2) + 1;
        if (looked > top + 1 && !slow) slow = no('slow', '答案都對！但是在 ' + a.length + ' 筆資料裡找 ' + ans + '，看了 ' + looked + ' 格。每次都能砍掉一半的話，' + (top + 1) + ' 格以內就找得到。', ls);
        vars = w.vars;
      }
    }
    return slow || yes();
  }

  /* ═══ 第 6～9 關基本題的「前半段」═══（老師 2026-12-28：「能不能在某些程式設定分段,多給星星數?」）
     和整題一樣是把程式真的跑好幾組資料，不是看有沒有放積木。只回答做到了沒，不講錯在哪（那是整題判定的事）。 */
  function stopsAt(program, key, L, ans, ok) {
    var w = world({ lists: {}, answer: String(ans) }); w.lists[key] = L.slice();
    return !exec(program, w) && ok(w);
  }
  var HALF = {
    /* 第 6 關：從頭看到尾 —— 不管有幾項，跑完「資料位置」都剛好走過最後一項 */
    find: function (program) {
      var def = (program || []).filter(function (n) { return n.id in DEFINE; })[0], r = rng('half-find'); if (!def) return false;
      for (var n = 3; n <= 14; n++) { var w = world({ lists: {} }); w.lists[L0] = some(r, n, 30); w.lists[L1] = []; if (exec(program, w, { proc: name(def.args[0]) }) || Number(w.vars['資料位置']) !== n + 1) return false; }
      return true;
    },
    /* 第 7 關：每張新牌都走得到最後面、放得進去、會停（本來就由小到大的資料 ⇒ 排出來還是由小到大；先給的程式會剛好顛倒） */
    sort: function (program, spec) {
      var r = rng('half-sort');
      for (var i = 0; i < 16; i++) {
        var a = some(r, spec.n, 40, true), w = world({ lists: {} }); if (i % 2) a.sort(asc);
        w.lists[L0] = a.slice(); w.lists[L1] = [];
        if (exec(program, w)) return false;
        var out = w.lists[L1].map(Number); if (i % 2 ? out.join() !== a.join() : out.slice().sort(asc).join() !== a.slice().sort(asc).join()) return false;
      }
      return true;
    },
    /* 第 8 關：裡面有的數字，每一個都停在它的位置上（找不到時會停不下來，是後半段的事） */
    search: function (program) {
      if (start(program)) return false; var r = rng('half-search');
      for (var n = 4; n <= 13; n += 3) { var a = some(r, n, 60, true); for (var i = 0; i < n; i++) if (!stopsAt(program, L0, a, a[i], function (w) { return Number(w.vars['位置']) === i + 1; })) return false; }
      return true;
    },
    /* 第 9 關：同上，而且每次都砍掉一半 */
    bsearch: function (program) {
      if (start(program)) return false; var r = rng('half-bs'), sizes = [7, 13, 20, 31];
      for (var q = 0; q < sizes.length; q++) {
        var a = some(r, sizes[q], 90, true).sort(asc), top = Math.floor(Math.log(a.length) / Math.LN2) + 2;
        for (var i = 0; i < a.length; i++) if (!stopsAt(program, L1, a, a[i], function (w) { return Number(w.vars['位置']) === i + 1 && Object.keys(w.seen[L1] || {}).length <= top; })) return false;
      }
      return true;
    }
  };
  function half(kind, program, spec) { return HALF[kind](program, spec || {}) ? yes() : no('half', '前半段還沒做到'); }

  /* ═══ 第 9 關變化題②：機器人猜數字 ═══  spec { max } */
  function guess(program, spec) {
    var s0 = start(program); if (s0) return no(s0.code, s0.code === 'noask' ? '機器人還沒有問你心裡想的數字。' : s0.msg);
    /* 「詢問的答案」只能拿來比（＞、＜、＝）：直接存起來或說出來，就是偷看，不是猜的（2026-12-28） */
    var peek = 0; walk(program, function (n) { if (!/^op\.(gt|lt|eq)$/.test(n.id) && (n.args || []).some(function (a) { return a && a.id === 'sensing.answer'; })) peek++; });
    if (peek) return no('peek', '機器人偷看了你心裡想的數字！「詢問的答案」只能拿來和「猜的數」比，不能直接拿來用。');
    var top = Math.floor(Math.log(spec.max) / Math.LN2) + 1, vars = {};
    /* 順序打亂：照 1、2、3… 試的話，「每按一次就多猜 1」的程式會剛好全對（2026-12-28 亂放測試抓到的） */
    var order = []; for (var q = 1; q <= spec.max; q++) order.push(q); order = shuffled(rng('guess' + spec.max), order);
    for (var oi = 0; oi < order.length; oi++) {
      var s = order[oi], w = world({ answer: String(s), vars: vars }), e = exec(program, w), b = basic(e); if (b) return b;
      if (e === 'loop') return no('loop', '心裡想的是 ' + s + '：機器人一直猜，停不下來。');
      var last = w.says[w.says.length - 1];
      if (Number(w.vars['猜的數']) !== s) return no('wrong', '心裡想的是 ' + s + '，機器人停下來的時候猜的是 ' + (w.vars['猜的數'] == null ? '（沒有猜）' : w.vars['猜的數']) + '。');
      if (!w.loops) return no('noguess', '心裡想的是 ' + s + '：機器人一次都沒有猜。');
      if (w.loops > top) return no('slow', '心裡想的是 ' + s + '，機器人猜了 ' + w.loops + ' 次。每次都猜最中間，' + top + ' 次以內就猜得到。');
      if (last == null) return no('silent', '心裡想的是 ' + s + '：猜到了，可是機器人什麼都沒說。');
      if (!says(last, w.loops)) return no('times', '心裡想的是 ' + s + '：機器人實際猜了 ' + w.loops + ' 次，卻說「' + last + '」。');
      vars = w.vars;
    }
    return yes();
  }

  /* ═══ 第 4 關：小鳥吃蟲 ═══
     照著玩一遍：蟲有沒有出來 → 沒按滑鼠碰一下 → 按著碰 → 按著但沒碰到 → 再吃兩隻
     spec { worms:10, refill:1, key:null }；stage＝關卡的舞台設定（嘴巴在哪、造型歪幾度） */
  function costumeTilt(w, st) { return ((w.cfg.costumes || {})[st.costume] || {}).tilt || 0; }
  function spotAt(w, o) {
    var g = -((o.st.dir - 90) + costumeTilt(w, o.st)) * Math.PI / 180;
    return ((w.cfg.spots || {})[o.name] || []).map(function (s) {
      return { color: s.color, r: s.r || 8, x: o.st.x + s.dx * Math.cos(g) - s.dy * Math.sin(g), y: o.st.y + s.dx * Math.sin(g) + s.dy * Math.cos(g) };
    });
  }
  function others(w, a) { return w.actors.filter(function (o) { return o.alive && o !== a && o.st.visible !== false; }); }
  function touchColor(w, a, color) {
    if (!a) return false;
    var R = w.cfg.radius || 16;
    return others(w, a).some(function (o) { return spotAt(w, o).some(function (p) { return p.color === color && Math.hypot(a.st.x - p.x, a.st.y - p.y) < p.r + R; }); });
  }
  function touching(w, a, nm) {
    if (!a) return false;
    var R = (w.cfg.radius || 16) * 2;
    if (nm === '邊緣') return Math.abs(a.st.x) > 225 || Math.abs(a.st.y) > 165;
    if (nm === '滑鼠') return Math.hypot(a.st.x - w.mouse.x, a.st.y - w.mouse.y) < R;
    return others(w, a).some(function (o) { return o.name === nm && Math.hypot(a.st.x - o.st.x, a.st.y - o.st.y) < R; });
  }
  function spawn(w, a, hat) {
    scripts(a.program, hat).forEach(function (s) { w.threads.push({ actor: a, gen: list(s, w, { actor: a, procs: a.procs }), dead: false }); });
  }
  function clone(w, a) {
    if (w.actors.filter(function (x) { return x.alive; }).length > 120) return;
    var c = { name: a.name, program: a.program, procs: a.procs, clone: true, alive: true, st: JSON.parse(JSON.stringify(a.st)), vars: Object.assign({}, a.vars) };
    w.actors.push(c); spawn(w, c, 'control.whenclone');
  }
  function frame(w, times) {
    for (var t = 0; t < (times || 1); t++) {
      w.steps = 0;
      w.threads.slice().forEach(function (h) {
        if (h.dead) return;
        var r = h.gen.next();
        if (r.done) h.dead = true;
      });
      w.threads = w.threads.filter(function (h) { return !h.dead; });
    }
  }
  function bird(programs, spec, cfg) {
    var worm = programs[0] || [], bd = programs[1] || [];
    if (!scripts(worm, 'events.whenflag').length) return no('hat', '🐛 按綠旗，蟲沒有反應 —— 蟲的程式還沒有開頭。');
    if (!scripts(bd, 'events.whenflag').length) return no('hat2', '🐦 按綠旗，小鳥沒有反應 —— 小鳥的程式還沒有開頭。');
    try { return play(worm, bd, spec, cfg); }
    catch (e) { if (!(e instanceof Stop)) throw e; return e.code === 'noproc' ? basic('noproc') : no('long', '程式一直跑不完。看看副程式是不是叫到自己。'); }
  }
  function play(worm, bd, spec, cfg) {
    var w = world(); w.cfg = cfg; w.rand = rng('bird' + spec.worms + '/' + spec.refill);
    [['蟲', worm], ['小鳥', bd]].forEach(function (x) {
      var s = (cfg.start || {})[x[0]] || {};
      w.actors.push({ name: x[0], program: x[1], procs: procsOf(x[1]), clone: false, alive: true, st: { x: s.x || 0, y: s.y || 0, dir: 90, visible: true, costume: s.costume || '' } });
    });
    var B = w.actors[1], home = w.actors[0];
    w.actors.slice().forEach(function (a) { spawn(w, a, 'events.whenflag'); });
    var worms = function () { return w.actors.filter(function (a) { return a.name === '蟲' && a.clone && a.alive; }); };
    var vis = function () { return worms().filter(function (a) { return a.st.visible; }); };
    w.mouse = { x: -235, y: -178, down: false };
    frame(w, 60);
    if (!worms().length) return no('noworm', '🐛 按綠旗之後，一隻蟲的分身都沒有。');
    if (!vis().length) return no('hidden', '🐛 蟲有產生，可是全部看不到。');
    if (worms().length !== spec.worms && !w.gone) return no('num', '🐛 舞台上有 ' + worms().length + ' 隻蟲，一開始要 ' + spec.worms + ' 隻。');
    if (home.st.visible) return no('orig', '🐛 舞台上多了一隻永遠吃不掉的蟲 —— 那是本尊，牠還沒有躲起來。');
    var p0 = worms()[0].st;
    if (spec.worms > 1 && worms().every(function (a) { return a.st.x === p0.x && a.st.y === p0.y; })) return no('same', '🐛 蟲全部疊在同一個地方，看起來只有一隻。');
    if (!scripts(worm, 'control.whenclone').length) return no('nohat', '🐛 蟲的分身出來之後沒有事情做 —— 每一隻都要自己注意有沒有被吃到。');

    /* 小鳥跟不跟得上 */
    w.mouse.x = 60; w.mouse.y = 100; frame(w, 3);
    if (B.st.x !== 60 || B.st.y !== 100) return no('follow', '🐦 滑鼠移動了，小鳥沒有跟著過去。');
    w.mouse.down = true; w.mouse.x = 230; w.mouse.y = -175; frame(w, 3);
    if (B.st.x !== 230) return no('follow2', '🐦 按著滑鼠的時候，小鳥就不跟著跑了。');
    if (!/彎腰/.test(B.st.costume)) return no('bend', '🐦 按著滑鼠，小鳥沒有彎腰。');
    w.mouse.down = false; frame(w, 3);
    if (!/站立/.test(B.st.costume)) return no('stand', '🐦 放開滑鼠了，小鳥還彎著腰。');

    /* 把嘴巴移到某一隻蟲身上（造型不同，嘴巴的位置也不同） */
    function aim(t, press) {
      var keep = B.st.costume; B.st.costume = press ? '小鳥彎腰' : '小鳥站立';
      var bx = B.st.x, by = B.st.y, s = spotAt(w, B)[0]; B.st.costume = keep;
      w.mouse.x = t.st.x - (s.x - bx); w.mouse.y = t.st.y - (s.y - by);
    }
    function away() {
      for (var x = -220; x <= 220; x += 20) for (var y = -160; y <= 160; y += 20) {
        if (w.actors.every(function (a) { return !a.clone || !a.alive || Math.hypot(a.st.x - x, a.st.y - y) > 62; })) return [x, y];
      }
      return null;
    }
    function eat(how, label) {
      var t = vis()[0]; if (!t) return no('gone', '🐛 舞台上沒有蟲了。');
      aim(t, false); frame(w, 3);
      if (w.gone > g0) return no('nopress', '🐛 只是碰到，還沒有按' + (spec.key ? '滑鼠或 ' + spec.key + ' 鍵' : '滑鼠') + '，蟲就不見了。');
      var n0 = worms().length, x0 = t.st.x, y0 = t.st.y;
      aim(t, true); if (how === 'mouse') w.mouse.down = true; else w.keys[how] = true;
      frame(w, 2);
      var bent = /彎腰/.test(B.st.costume);
      frame(w, spec.refill * 2); w.mouse.down = false; w.keys = {};      // 補好幾隻的時候，一格畫面補一隻
      frame(w, spec.refill * 2 + 2);
      if (t.alive) return no(how === 'mouse' ? 'noeat' : 'nokey', '🐛 ' + label + '、嘴巴也碰到蟲了，蟲卻沒有被吃掉。' + (how === 'mouse' ? '看看牠在等什麼顏色、什麼動作。' : ''));
      if (!bent) return no('bend2', '🐦 ' + label + '，小鳥沒有彎腰。');
      var ate = w.gone - g0, now = worms().length;
      g0 = w.gone;
      if (now !== n0 + ate * (spec.refill - 1)) {
        return now < n0 + ate * (spec.refill - 1)
          ? no('norefill', '🐛 吃掉 ' + ate + ' 隻以後，舞台上剩 ' + now + ' 隻。吃掉一隻要補 ' + spec.refill + ' 隻 —— 想想看，蟲消失以後還能做事嗎？')
          : no('toomany', '🐛 吃掉 ' + ate + ' 隻以後，舞台上變成 ' + now + ' 隻，補太多了（吃掉一隻補 ' + spec.refill + ' 隻）。');
      }
      if (vis().length !== now) return no('hidden2', '🐛 有補新的蟲，可是看不到牠。');
      if (ate > 2 && worms().some(function (a) { return Math.hypot(a.st.x - x0, a.st.y - y0) < 1; })) return no('sameplace', '🐛 被吃掉的蟲又從原地長出來了。');
      frame(w, 2); return null;
    }
    var g0 = w.gone, bad, k, hows = spec.key ? ['mouse', spec.key, 'mouse', spec.key] : ['mouse', 'mouse', 'mouse'];
    for (k = 0; k < hows.length; k++) {
      bad = eat(hows[k], hows[k] === 'mouse' ? '按著滑鼠' : '按著 ' + hows[k] + ' 鍵'); if (bad) return bad;
      if (k) continue;
      var pt = away();
      if (pt) {
        w.mouse.x = pt[0]; w.mouse.y = pt[1]; frame(w, 2); w.mouse.down = true; if (spec.key) w.keys[spec.key] = true; frame(w, 3); w.mouse.down = false; w.keys = {};
        if (w.gone > g0) return no('anywhere', '🐛 小鳥離蟲很遠，只是按了一下，蟲就不見了。');
        frame(w, 2);
      }
    }
    var clones = countOf(worm, function (n) { return n.id === 'control.clone'; }), calls = countOf(worm, function (n) { return n.id in CALL; });
    if (!Object.keys(procsOf(worm)).length) return no('nodef', '遊戲是對的！但「產生一隻蟲」還沒有包成副程式。');
    if (clones > 1 || calls < 2) return no('dup', '遊戲是對的！但「產生一隻蟲」的做法寫了不只一次。包成副程式，開始的時候和補蟲的時候都叫它就好。');
    /* 再按一次綠旗：本尊上次躲起來了，忘記「顯示」的話，第二次整個舞台都沒有蟲（2026-12-28） */
    var w2 = world(); w2.cfg = cfg; w2.rand = rng('again');
    w2.actors.push({ name: '蟲', program: worm, procs: procsOf(worm), clone: false, alive: true, st: { x: 0, y: 0, dir: 90, visible: false, costume: '' } });
    spawn(w2, w2.actors[0], 'events.whenflag'); w2.mouse = { x: -235, y: -178, down: false }; frame(w2, 60);
    if (!w2.actors.some(function (a) { return a.clone && a.alive && a.st.visible; })) return no('again', '🐛 第一次玩是對的！可是再按一次綠旗，蟲全部看不到 —— 本尊上次躲起來以後，還沒有現身。');
    return yes();
  }

  global.ALGOJUDGE = { half: half, find: guard(find), sort: guard(sort), search: guard(search), tally: guard(tally), bsearch: guard(bsearch), guess: guard(guess), bird: guard(bird, true), exec: exec, world: world,
    _: { name: name, N: N, rng: rng, pick: pick, int: int, some: some, no: no, yes: yes, basic: basic, show: show, scripts: scripts, procsOf: procsOf, countOf: countOf, spawn: spawn, frame: frame, touching: touching, Stop: Stop, says: says, none: none, asks: asks, guard: guard } };
})(typeof window !== 'undefined' ? window : this);
