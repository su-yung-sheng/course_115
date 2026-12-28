/* =====================================================================
   看「畫出來的結果」判定（2026-12-24 新制試做；只有 shared/puzzle-trial.html 在用）
   ---------------------------------------------------------------------
   老師：「取消解答，只給特定積木，用流程圖或 pseudo code」
   ⇒ 畫面上不再印出解答，學生會寫出各種不同但正確的程式。
     原本的判定（blocks.js 的 judge）是和標準答案逐塊比對，寫法不同就算錯 —— 沒有解答可看時就不公平。
   ⇒ 這裡把學生的程式真的跑一遍（不畫畫面），看線條對不對，再看有沒有用到這一關要學的東西。

   三個條件（頁面會先列給學生看，不是考完才知道）：
     ① 圖形、大小、個數、間隔都對，而且沒有畫出舞台
     ② 每一個圖形都由副程式畫（一次呼叫剛好畫一個）
     ③ 用「重複」呼叫副程式，不是一塊一塊排
   ★ 每次按綠旗，機器人自動站在圖案的起點、舞台也是乾淨的（老師 2026-12-24）⇒ 不必教定位和清除，專心在副程式。
   ⚠️ 下筆停筆放哪裡都可以、先轉再走也可以 —— 只要畫出來對。
   ⚠️ 正式上線前，後端（11502/backend.ipynb）要有同一套 Python 版，不能只靠瀏覽器判定。
   ===================================================================== */
(function (global) {
  'use strict';
  var W = 240, H = 180, MAX = 6000;
  var DEFINE = { 'my.define': 0, 'my.definep': 1, 'my.definep2': 2 };
  var CALL = { 'my.call': 0, 'my.callp': 1, 'my.callp2': 2 };

  function name(v) { return String(v == null ? '' : v).trim(); }
  function Stop(code) { this.code = code; }

  /** 把一份程式（plain 格式）從按綠旗開始跑一遍。st＝開始時的狀態（站在哪裡） */
  function run(program, st) {
    var procs = {}, main = [], on = false, steps = 0, calls = [], inner = [], hat = false;
    (program || []).forEach(function (n) {
      if (n.id in DEFINE) { procs[name(n.args[0])] = n; on = false; return; }
      if (/^events\./.test(n.id) || n.id === 'control.whenclone') { on = n.id === 'events.whenflag'; hat = hat || on; return; }
      if (on) main.push(n);
    });
    st = st || { x: 0, y: 0, dir: 90, pen: false, segs: [] };
    function num(v, env) {
      if (v && typeof v === 'object') {
        if (v.id === 'arg.param') { var k = name(v.args[0]); return env && k in env ? env[k] : 0; }
        var a = num(v.args[0], env), b = num(v.args[1], env);
        if (/add/.test(v.id)) return a + b;
        if (/sub/.test(v.id)) return a - b;
        if (/mul/.test(v.id)) return a * b;
        if (/div/.test(v.id)) return b ? a / b : 0;
        return 0;
      }
      var n = Number(v); return isFinite(n) ? n : 0;
    }
    function to(x, y) {
      if (st.pen && (Math.abs(x - st.x) > 1e-6 || Math.abs(y - st.y) > 1e-6)) st.segs.push([st.x, st.y, x, y, calls.length ? calls[calls.length - 1] : null, inner.length ? inner[inner.length - 1] : null]);   // 第 5 格＝最外層的呼叫、第 6 格＝最裡面的呼叫
      st.x = x; st.y = y;
    }
    var log = [];
    function exec(list, env, depth) {
      (list || []).forEach(function (n) {
        if (++steps > MAX) throw new Stop('long');
        var a = n.args || [];
        switch (n.id) {
          case 'pen.clear': st.segs = []; break;
          case 'pen.down': st.pen = true; break;
          case 'pen.up': st.pen = false; break;
          case 'motion.move': var d = num(a[0], env), r = st.dir * Math.PI / 180; to(st.x + d * Math.sin(r), st.y + d * Math.cos(r)); break;
          case 'motion.turnright': st.dir += num(a[0], env); break;
          case 'motion.turnleft': st.dir -= num(a[0], env); break;
          case 'motion.point': st.dir = num(a[0], env); break;
          case 'motion.goto': to(num(a[0], env), num(a[1], env)); break;
          case 'motion.setx': to(num(a[0], env), st.y); break;
          case 'motion.sety': to(st.x, num(a[0], env)); break;
          case 'motion.changex': to(st.x + num(a[0], env), st.y); break;
          case 'motion.changey': to(st.x, st.y + num(a[0], env)); break;
          case 'control.repeat':
            var t = Math.round(num(a[0], env));
            for (var i = 0; i < t; i++) { if (++steps > MAX) throw new Stop('long'); exec(n.children, env, depth); }
            break;
          default:
            if (n.id in CALL) {
              var p = procs[name(a[0])];
              if (!p) throw new Stop('noproc');
              if (depth > 20) throw new Stop('long');
              var e2 = {};
              for (var k = 1; k <= DEFINE[p.id]; k++) e2[name(p.args[k])] = num(a[k], env);
              var c = { x: st.x, y: st.y, top: !calls.length, name: name(a[0]) };
              log.push(c); calls.push(calls.length ? calls[0] : c); inner.push(c);
              exec(p.children, e2, depth + 1);
              calls.pop(); inner.pop(); c.x2 = st.x; c.y2 = st.y;
            }
        }
      });
    }
    var err = null;
    try { exec(main, null, 0); } catch (e) { if (e instanceof Stop) err = e.code; else throw e; }
    return { st: st, calls: log, err: err, hat: hat, main: main, procs: procs };
  }

  /* 線段不分方向、不分先後 */
  function key(s, ox, oy) {
    var r = function (v) { var n = Math.round(v * 10) / 10; return Math.abs(n - Math.round(n)) < 0.11 ? String(Math.round(n)) : n.toFixed(1); };
    var p = r(s[0] - ox) + ',' + r(s[1] - oy), q = r(s[2] - ox) + ',' + r(s[3] - oy);
    return p < q ? p + '|' + q : q + '|' + p;
  }
  function near(a, b) { return Math.abs(a - b) < 0.6; }
  function len(s) { return Math.hypot(s[2] - s[0], s[3] - s[1]); }
  function count(list, f) {
    var n = 0;
    (list || []).forEach(function (x) { if (f(x)) n++; n += count(x.children, f) + count(x.children2, f); });
    return n;
  }
  /** 這一批線有沒有圍成正 n 邊形、邊長 L。回傳 null（對）或哪裡不對 */
  function polygon(segs, n, L) {
    if (segs.length < n) return 'few';
    if (segs.length > n) return 'many';
    for (var i = 0; i < n; i++) if (!near(len(segs[i]), L)) return 'len';
    /* 走一圈：每一段接著上一段的終點，最後回到起點 */
    for (var j = 0; j < n; j++) {
      var a = segs[j], b = segs[(j + 1) % n];
      if (!near(a[2], b[0]) || !near(a[3], b[1])) return 'open';
    }
    /* 正多邊形：每個頂點到中心一樣遠（只看邊長的話，菱形也會過） */
    var cx = 0, cy = 0;
    segs.forEach(function (s) { cx += s[0] / n; cy += s[1] / n; });
    var R = L / (2 * Math.sin(Math.PI / n));
    for (var k = 0; k < n; k++) if (Math.abs(Math.hypot(segs[k][0] - cx, segs[k][1] - cy) - R) > 0.8) return 'open';
    return null;
  }

  var SHAPE = { 3: '正三角形', 4: '正方形', 5: '正五邊形', 6: '正六邊形', 8: '正八邊形', 10: '正十邊形' };

  /**
   * 「一排一樣的正多邊形」判定。
   * @param program 學生的程式（plain）
   * @param spec    { sides, len, count, gap }
   * @return { ok, msg, code } —— msg 只說畫面上哪裡不對，不說該放哪一塊積木
   */
  function row(program, spec) {
    var n = spec.sides, L = spec.len, C = spec.count, G = spec.gap, nm = SHAPE[n] || '圖形';
    var no = function (code, msg) { return { ok: false, code: code, msg: msg }; };
    var o = target(spec)[0], a = run(program, { x: o[0], y: o[1], dir: 90, pen: false, segs: [] });   // 自動站在圖案的起點
    if (!a.hat) return no('hat', '按綠旗沒有反應 —— 主程式還沒有開頭。');
    if (a.err === 'noproc') return no('noproc', '主程式叫了一個還沒定義的副程式。看看兩邊的名字是不是同一個。');
    if (a.err === 'long') return no('long', '程式一直跑不完，看看重複的次數，或副程式是不是叫到自己。');
    var segs = a.st.segs;
    if (!segs.length) return no('blank', '跑完了，可是舞台上沒有線。機器人走的時候，筆有放下來嗎？');
    if (!Object.keys(a.procs).length) return no('nodef', '這一關要把「畫' + nm + '」包成副程式，現在還沒有定義。');
    if (!a.calls.length) return no('nocall', '副程式定義好了，但主程式沒有叫它 —— 定義本身不會自己執行。');

    /* ② 每次呼叫畫了什麼 */
    var tops = a.calls.filter(function (c) { return c.top; });
    var outside = segs.filter(function (s) { return !s[4]; });
    if (outside.length) {
      return no('outside', segs.length > outside.length
        ? '走到下一個位置的時候也畫出線了 —— 那段路不應該有線。'
        : '線是主程式自己畫的，不是副程式畫的。');
    }
    var groups = tops.map(function (c) { return segs.filter(function (s) { return s[4] === c; }); });
    for (var i = 0; i < groups.length; i++) {
      var bad = polygon(groups[i], n, L);
      if (!bad) continue;
      if (groups[i].length >= n * 2) return no('all', '副程式叫一次就畫了好幾個（或同一個畫了好幾圈）。一次只要畫一個' + nm + '。');
      if (bad === 'len') return no('len', '邊長不對：要 ' + L + ' 點，你畫的是 ' + Math.round(len(groups[i][0]) * 10) / 10 + ' 點。');
      if (bad === 'few') return no('few', '第 ' + (i + 1) + ' 個圖形只畫了 ' + groups[i].length + ' 條邊，還沒有圍起來。');
      if (bad === 'many') return no('many', '第 ' + (i + 1) + ' 個圖形畫了 ' + groups[i].length + ' 條邊，' + nm + '不需要這麼多。');
      return no('open', '第 ' + (i + 1) + ' 個圖形的邊數對，可是沒有圍成' + nm + '。看看每次轉的角度。');
    }
    if (groups.length !== C) return no('count', '畫了 ' + groups.length + ' 個，要 ' + C + ' 個。');

    /* ① 間隔、方向一樣 */
    var base = groups[0], bx = base[0][0], by = base[0][1];
    var want = {}; base.forEach(function (s) { want[key(s, bx, by)] = 1; });
    for (var g = 1; g < C; g++) {
      var ox = bx + G * g, dx = tops[g].x - tops[g - 1].x, dy = tops[g].y - tops[g - 1].y;
      if (!near(dy, 0) || !near(Math.abs(dx), G)) {
        if (near(dx, 0) && near(dy, 0)) return no('stack', '每一個都疊在同一個地方，看起來只有一個。');
        if (!near(dy, 0)) return no('slant', '圖形沒有排成水平的一排。看看畫完一個之後，機器人面朝哪裡。');
        return no('gap', '兩個圖形的起點相差 ' + Math.round(Math.abs(dx)) + ' 點，要 ' + G + ' 點。');
      }
      if (dx < 0) ox = bx - G * g;
      var same = groups[g].every(function (s) { return want[key(s, ox, by)]; });
      if (!same) return no('turn', '第 ' + (g + 1) + ' 個歪掉了，和第 1 個方向不一樣。');
    }
    var off = -1;
    groups.forEach(function (q, k) {
      if (off < 0 && q.some(function (s) { return Math.max(Math.abs(s[0]), Math.abs(s[2])) > W || Math.max(Math.abs(s[1]), Math.abs(s[3])) > H; })) off = k;
    });
    if (off >= 0) return no('off', '第 ' + (off + 1) + ' 個畫到舞台外面了 —— 看看是往哪一邊排、每次走多遠。');

    /* ③ 用重複叫副程式 */
    if (count(a.main, function (x) { return x.id in CALL; }) > 1) {
      return no('noloop', '圖是對的！但叫副程式的積木排了好幾塊。一直做一樣的事，用什麼積木可以只寫一次？');
    }
    var c0 = tops[0], moved = !near(c0.x2, c0.x) || !near(c0.y2, c0.y);
    return { ok: true, code: 'ok', msg: '三個條件都做到了！' +
      (moved ? '（小建議：副程式叫「畫' + nm + '」，走到下一個位置可以放在主程式，名字才對得上它做的事。）' : '') };
  }

  /* ── 第 2、3 關：好幾個大小、形狀、位置不一樣的圖形 ──
     figs：[{ sides, len, x, y, dir }]（x,y＝起點，dir＝第一條邊的方向） */
  function outline(f) {
    var out = [], x = f.x, y = f.y, d = f.dir == null ? 90 : f.dir;
    for (var i = 0; i < f.sides; i++) {
      var q = d * Math.PI / 180, x2 = x + f.len * Math.sin(q), y2 = y + f.len * Math.cos(q);
      out.push([x, y, x2, y2]); x = x2; y = y2; d += 360 / f.sides;
    }
    return out;
  }
  function hit(a, b) {
    return (near(a[0], b[0]) && near(a[1], b[1]) && near(a[2], b[2]) && near(a[3], b[3])) ||
           (near(a[0], b[2]) && near(a[1], b[3]) && near(a[2], b[0]) && near(a[3], b[1]));
  }
  /**
   * @param spec { figs, start:[x,y], maxCalls（主程式最多幾塊「叫副程式」；不寫＝不限） }
   */
  function shapes(program, spec) {
    var no = function (code, msg) { return { ok: false, code: code, msg: msg }; };
    var a = run(program, { x: spec.start[0], y: spec.start[1], dir: 90, pen: false, segs: [] }), F = spec.figs;
    if (!a.hat) return no('hat', '按綠旗沒有反應 —— 主程式還沒有開頭。');
    if (a.err === 'noproc') return no('noproc', '主程式叫了一個還沒定義的副程式。看看兩邊的名字是不是同一個。');
    if (a.err === 'long') return no('long', '程式一直跑不完，看看重複的次數，或副程式是不是叫到自己。');
    var segs = a.st.segs;
    if (!segs.length) return no('blank', '跑完了，可是舞台上沒有線。機器人走的時候，筆有放下來嗎？數字有傳進副程式嗎？');
    if (!Object.keys(a.procs).length) return no('nodef', '這一關要把畫圖形的步驟包成副程式，現在還沒有定義。');
    if (!a.calls.length) return no('nocall', '副程式定義好了，但主程式沒有叫它 —— 定義本身不會自己執行。');
    var out = segs.filter(function (s) { return !s[4]; });
    if (out.length) return no('outside', segs.length > out.length ? '換位置的時候也畫出線了 —— 那段路不應該有線。' : '線是主程式自己畫的，不是副程式畫的。');
    var groups = a.calls.map(function (c) { return { c: c, segs: segs.filter(function (s) { return s[5] === c; }) }; }).filter(function (g) { return g.segs.length; });
    var used = {}, names = {}, kinds = F.map(function (f) { return f.sides + '/' + f.len; });
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i].segs, n = g.length, L = Math.round(len(g[0]) * 10) / 10, th = '第 ' + (i + 1) + ' 個圖形';
      names[groups[i].c.name] = 1;
      if (polygon(g, n, len(g[0]))) {
        var ns = F.map(function (f) { return f.sides; });
        if (n < Math.min.apply(null, ns)) return no('few', th + '只畫了 ' + n + ' 條邊，還沒有圍起來。');
        return no('open', th + '畫了 ' + n + ' 條邊，可是沒有剛好圍成一圈。看看每次轉的角度和重複的次數。');
      }
      if (kinds.indexOf(n + '/' + L) < 0) {
        var sameSide = F.some(function (f) { return f.sides === n; });
        return no(sameSide ? 'len' : 'kind', th + '是邊長 ' + L + ' 的' + (SHAPE[n] || '正 ' + n + ' 邊形') + '，題目沒有這一個。');
      }
      var at = -1;
      F.forEach(function (f, k) {
        if (at >= 0 || used[k] || f.sides !== n || !near(f.len, L)) return;
        if (outline(f).every(function (s) { return g.some(function (t) { return hit(s, t); }); })) at = k;
      });
      if (at < 0) return no('place', th + '（邊長 ' + L + ' 的' + (SHAPE[n] || '圖形') + '）大小對，但位置或方向和舞台上的淡線對不起來，或是同一個畫了兩次。');
      used[at] = 1;
    }
    if (groups.length < F.length) return no('count', '畫了 ' + groups.length + ' 個，題目要 ' + F.length + ' 個。');
    if (Object.keys(names).length > 1) return no('procs', '圖是對的！但你用了 ' + Object.keys(names).length + ' 個副程式。只寫一個、叫它的時候再告訴它數字，做得到嗎？');
    if (spec.maxCalls && count(a.main, function (x) { return x.id in CALL; }) > spec.maxCalls) {
      return no('noloop', '圖是對的！但叫副程式的積木排了好多塊。一直做一樣的事，用什麼積木可以只寫一次？');
    }
    return { ok: true, code: 'ok', msg: '三個條件都做到了！' };
  }
  /** 淡線（舞台上印的樣子），group＝每條線屬於第幾個圖形（過關特效用） */
  function shapeTarget(figs) {
    var out = [], group = [];
    figs.forEach(function (f, k) { outline(f).forEach(function (s) { out.push(s.map(function (v) { return Math.round(v * 10) / 10; })); group.push(k); }); });
    return { lines: out, group: group };
  }

  /* ── 每位學生的變化題不一樣，但同一個人每次打開都一樣（用學號算出來，後端也算得出同一題） ── */
  function rng(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return function () {
      h = (h + 0x6D2B79F5) >>> 0;
      var t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(r, a) { return a[Math.floor(r() * a.length)]; }
  /** 變化題①：一樣是正方形，數字換掉 */
  function variantA(sid) {
    var r = rng('4-2-1|A|' + sid), L = pick(r, [20, 25, 35, 40]);
    return { sides: 4, len: L, count: pick(r, [4, 5, 7]), gap: L + pick(r, [10, 15, 20]) };
  }
  /** 變化題②：換一種圖形 */
  function variantB(sid) {
    var r = rng('4-2-1|B|' + sid), L = pick(r, [20, 25, 30]);
    return { sides: pick(r, [3, 5, 6]), len: L, count: pick(r, [4, 5]), gap: L * 2 + pick(r, [10, 15, 20]) };
  }

  /** 題目要畫的樣子（淡線印在舞台上）：左右置中；第一條線的起點＝機器人一開始站的地方 */
  function target(spec) {
    var out = [], R = spec.len / (2 * Math.sin(Math.PI / spec.sides)), x0 = -Math.round((spec.gap * (spec.count - 1) + spec.len) / 20) * 10, y0 = Math.round(R / 10) * 10;
    for (var c = 0; c < spec.count; c++) {
      var x = x0 + spec.gap * c, y = y0, d = 90;
      for (var i = 0; i < spec.sides; i++) {
        var r = d * Math.PI / 180, x2 = x + spec.len * Math.sin(r), y2 = y + spec.len * Math.cos(r);
        out.push([x, y, x2, y2].map(function (v) { return Math.round(v * 10) / 10; }));
        x = x2; y = y2; d += 360 / spec.sides;
      }
    }
    return out;
  }

  global.DRAWJUDGE = { run: run, row: row, target: target, variantA: variantA, variantB: variantB, SHAPE: SHAPE,
    shapes: shapes, shapeTarget: shapeTarget, rng: rng, pick: pick };
})(typeof window !== 'undefined' ? window : this);
