/* =====================================================================
   程式拼圖新制：每一關的題目（2026-12-24 試做；只有 shared/puzzle-trial.html 在用）
   ---------------------------------------------------------------------
   老師：「取消解答，只給特定積木，用流程圖或 pseudo code」「這一關操作沒問題，可以將接下來的關卡也設計完成」
   每一關三題：
     基本題（2⭐）→ 變化題①（+1⭐：需求改了，改自己的程式，流程圖還在）→ 變化題②（+1⭐：換一個問題，沒有流程圖）
   ★ 變化題的數字由學號算出來：每個人不一樣，同一個人每次打開都一樣。
   ★ 流程圖只寫想法：不寫積木名稱；要自己想的數字寫 ❓。
   ★ 判定看跑出來的結果（drawjudge.js／algojudge.js），不和標準答案逐塊比。
   ⚠️ 第 5、10 關本來就沒有程式拼圖（實作體驗），不在這裡。
   一題的欄位：q spec palette guide judge(programs) stage target start group menus sprites
     half  { t, at, judge }＝基本題的「前半段」：做到就先拿 1⭐（老師 2026-12-28：「能不能在某些程式設定分段,多給星星數?」，第 6～9 關）
           at＝「一步一步」做完前幾步就到前半段；判定也是真的把程式跑一遍（algojudge.js 的 half）
     from  接著改第幾題的程式　starter  先給的半成品（每個角色一份）　steps  一步一步的引導（stepguide.js）
   ★ 第 6～9 關先給一半程式（老師 2026-12-24：「6-9 程式有點多，這些提示會不會太少了？」）：
     開頭、詢問、說結果先拼好，學生只做最關鍵的那一段；先給的積木就不再放進積木盒。
   ===================================================================== */
(function (global) {
  'use strict';
  var D = global.DRAWJUDGE, A = global.ALGOJUDGE, L0 = '原始資料', L1 = '已排序資料';
  var S = D.SHAPE;
  function R(unit, k, sid) { return D.rng(unit + '|' + k + '|' + sid); }
  function P(id) { return { id: id, args: [].slice.call(arguments, 1) }; }
  function int(r, lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); }
  function some(r, a, n) { a = a.slice(); var o = []; while (o.length < n) o.push(a.splice(Math.floor(r() * a.length), 1)[0]); return o; }
  /** 基本題的亂數：學號＋版本（拼流程圖時離開過畫面就換版本；變化題只看學號） */
  function BASE(unit, sid, v) { return R(unit, '0|' + (v || 0), sid); }
  function texts(steps, out) { steps.forEach(function (n) { if (typeof n === 'string') out.push(n); else { if (n.sub || n.if) out.push(n.sub || n.if); [n.body, n.yes, n.no].forEach(function (l) { if (l) texts(l, out); }); } }); return out; }
  /** 先給的那幾塊（帽子積木、空的定義）不再放進積木盒（2026-12-25：十八關都先給開頭，不從空白開始） */
  function less(pal, ids) { return pal.filter(function (p) { return ids.indexOf(p.id || p) < 0; }); }
  /** 清單題的資料：名稱和範圍也換，同一種方法用在不同的東西上 */
  var THEME = [['考試分數', 100], ['抽獎號碼', 50], ['投籃得分', 20], ['排隊號碼', 60], ['集點張數', 40], ['座號', 30], ['借書本數', 25]];
  function theme(r) { var t = D.pick(r, THEME); return { name: t[0] + '（1～' + t[1] + '）', max: t[1] }; }
  /** 拼流程圖要的東西（flowbuild.js）：格子＝基本題的 guide；any＝哪幾張卡片的先後可以互換；
      陷阱＝看起來合理、但這個版本用不到的卡片，從 pool 挑 3 張 */
  function FLOW(t, r, any, pool) {
    var used = t.guide.reduce(function (a, p) { return texts(p.steps, a); }, []);
    t.flow = { any: any.filter(function (g) { return g.every(function (x) { return used.indexOf(x) >= 0; }); }), traps: some(r, pool.filter(function (x) { return x && used.indexOf(x) < 0; }), 3) };
    return t;
  }

  /* 先給的程式：用函式寫，才不會很多層括號 */
  function N(id, args, kids, kids2) { var o = { id: id, args: (args || []).map(function (a) { return typeof a === 'object' ? a : String(a); }) }; if (kids) o.children = kids; if (kids2) o.children2 = kids2; return o; }
  function V(n) { return N('data.var', [n]); }
  function SET(n, x) { return N('data.setvar', [n, x]); }
  function IT(l, i) { return N('list.item', [l, i]); }
  function LEN(l) { return N('list.length', [l]); }
  function SAYS(x) { return N('looks.sayfor', [x, 2]); }
  function ANS() { return N('sensing.answer'); }

  /* ───────── 畫圖三關共用 ───────── */
  function drawTask(o, figs, start, maxCalls) {
    var t = D.shapeTarget(figs);
    o.target = t.lines; o.group = t.group; o.start = start;
    o.judge = function (ps) { return D.shapes(ps[0], { figs: figs, start: start, maxCalls: maxCalls }); };
    o.figs = figs;
    return o;
  }

  /* ═══ 第 1 關 ═══ */
  var L421 = {
    unit: '4-2-1', no: 1, title: '平行的正方形',
    rules: ['大小、個數、間隔都對，沒有畫出舞台', '每一個都由<b>副程式</b>畫', '用<b>重複</b>叫副程式'],
    tasks: function (sid, v) {
      var pal = ['motion.move', 'motion.turnright', 'control.repeat', 'my.call', 'pen.down', 'pen.up'], give = [[N('my.define', ['畫正方形'], []), N('events.whenflag')]];
      var guide = [
        { name: '副程式：畫正方形', steps: ['把筆放下', { loop: '❓', body: ['走一條邊', '轉一個角'] }, '把筆收起來'] },
        { name: '主程式', steps: [{ loop: '❓', body: [{ sub: '畫正方形' }, '走到下一個的位置'] }] }
      ];
      function one(s, o) {
        o.palette = pal; o.target = D.target(s); o.start = o.target[0]; o.per = s.sides; o.data = s;
        o.spec = [['圖形', S[s.sides]], ['邊長', s.len + ' 點'], ['個數', s.count + ' 個'], ['從一個的起點到下一個的起點', s.gap + ' 點']];
        o.judge = function (ps) { return D.row(ps[0], s); };
        return o;
      }
      /* 2026-12-25 老師：「讓流程圖和基本題也有變化」⇒ 基本題的數字也由學號算（下面各關都是） */
      var a = D.variantA(sid), b = D.variantB(sid), r0 = BASE('4-2-1', sid, v), s0;
      do { s0 = { sides: 4, len: D.pick(r0, [20, 25, 30, 35, 40]), count: int(r0, 4, 7) }; s0.gap = s0.len + D.pick(r0, [15, 20, 25, 30]); } while (s0.len === a.len || s0.gap * (s0.count - 1) + s0.len > 400);
      return [
        FLOW(one(s0, { guide: guide, starter: give, steps: [
          { t: '函式區已經有「定義 畫正方形」，主程式一叫它，就會做下面的事。先畫<b>一條邊</b>：筆要放下，再往前走。', use: ['pen.down', 'motion.move'], tip: '兩塊都接在「定義」下面。先走再放筆的話，走過的地方不會有線。移動幾點，看上面的「邊長」。放好了，點一下「定義」試試看。', ok: function (H) { return H.has(H.def(), 'pen.down', 'motion.move'); } },
          { t: '走完一條邊要<b>轉彎</b>，而且四條邊做的事都一樣，用<b>重複</b>包起來。', use: ['motion.turnright', 'control.repeat'], tip: '「重複」像夾子，把「移動」和「右轉」夾在裡面。繞完一圈剛好轉 360 度，平均分給每個角。改完再點一下「定義」，看有沒有圍起來。', ok: function (H) { return H.wraps(H.def(), 'control.repeat', 'motion.move', 'motion.turnright') || H.all(H.def() || [], 'motion.turnright').length > 3; } },
          { t: '畫完一個正方形，<b>把筆收起來</b>。', use: ['pen.up'], tip: '接在「重複」的<b>外面</b>、最下面。不收筆的話，走到下一個位置也會畫出線。', ok: function (H) { return H.has(H.def(), 'pen.up'); } },
          { t: '到主程式，按綠旗就<b>叫出「畫正方形」</b>。', use: ['my.call'], tip: '「當綠旗被點擊」下面接紅色的「畫正方形」。按 ▶ 執行，應該會出現第一個。', ok: function (H) { return H.has(H.main(), 'events.whenflag', 'my.call'); } },
          { t: '畫完一個就<b>走到下一個的位置</b>，一直做到夠了為止。', use: ['control.repeat', 'motion.move'], tip: '主程式也用一個「重複」，裡面放「畫正方形」和「移動」。移動幾點，看上面「從一個的起點到下一個的起點」。', ok: function (H) { return H.wraps(H.main(), 'control.repeat', 'my.call'); } }
        ], q: '用副程式畫出 <b>' + s0.count + ' 個並排的正方形</b>。舞台上的<b>淡線</b>就是要畫出的樣子，機器人已經站在起點，箭頭是它面朝的方向。' }), r0, [], ['把圖形塗滿顏色', '走到舞台正中間', '再把筆放下一次', '轉兩個角', '把畫好的擦掉', '回到起點']),
        one(a, { guide: guide, from: 0, q: '需求改了！把你的程式<b>改成下面的新規格</b>。想想看：哪些地方要動，哪些不用？' }),
        one(b, { starter: give, q: '換成<b>' + S[b.sides] + '</b>，這次沒有流程圖，只有舞台上的淡線。每次要轉幾度，自己算算看。' })
      ];
    }
  };

  /* ═══ 第 2 關：一個參數 ═══ */
  var L422 = {
    unit: '4-2-2', no: 2, title: '愈畫愈大的正方形',
    rules: ['每一個的大小、位置都和淡線一樣', '每一個都由<b>副程式</b>畫', '副程式<b>只寫一個</b>，叫它的時候再告訴它邊長'],
    tasks: function (sid, v) {
      var give = [[N('my.definep', ['畫正方形', '邊長'], []), N('events.whenflag')]], pal = ['motion.move', 'motion.turnright', 'control.repeat', P('my.callp', '畫正方形', ''), 'arg.param', 'pen.down', 'pen.up'];
      function guide(z, all) {
        return [
          { name: '副程式：畫正方形', steps: ['把筆放下', { loop: '❓', body: ['走一條邊\n（長度＝邊長）', '轉一個角'] }, '把筆收起來'] },
          { name: '主程式', steps: z.map(function (v, i) { return { sub: '畫正方形（' + (i && !all ? '❓' : v) + '）' }; }) }
        ];
      }
      function nested(z) { return z.map(function (v) { return { sides: 4, len: v, x: -100, y: 100 }; }); }
      var ra = R('4-2-2', 'A', sid), rb = R('4-2-2', 'B', sid), r0 = BASE('4-2-2', sid, v), base = D.pick(r0, [[50, 100, 150, 200], [30, 60, 90, 120, 150], [40, 90, 140, 190], [50, 90, 130, 170], [60, 100, 140, 180], [20, 70, 120, 170], [40, 80, 120, 160, 200], [70, 110, 150, 190], [30, 80, 130, 180], [50, 80, 110, 140], [45, 90, 135, 180], [35, 70, 105, 140, 175], [60, 105, 150, 195], [25, 75, 125, 175]]);
      var za = D.pick(ra, [[30, 60, 90, 120], [40, 80, 120, 160], [40, 90, 140, 190], [60, 110, 160, 210], [30, 70, 110, 150, 190], [40, 70, 100, 130, 160], [80, 130, 180], [60, 120, 180], [70, 140, 210], [30, 80, 130, 180], [50, 80, 110, 140, 170], [60, 90, 120, 150]].filter(function (x) { return x.join() !== base.join(); }));
      var zb = D.pick(rb, [[40, 70, 100, 130], [30, 60, 90, 120], [50, 80, 110, 140], [40, 60, 80, 100, 120], [30, 50, 70, 90, 110], [60, 90, 120, 150], [50, 100, 150], [40, 90, 140], [60, 80, 100, 120]]).slice();
      if (rb() < 0.5) zb.reverse();
      var sum = zb.reduce(function (a, b) { return a + b; }, 0), x0 = -Math.round(sum / 20) * 10, y0 = Math.round(Math.max.apply(null, zb) / 20) * 10, x = x0;
      var row = zb.map(function (v) { var f = { sides: 4, len: v, x: x, y: y0 }; x += v; return f; });
      return [
        FLOW(drawTask({ palette: pal, guide: guide(base, true), starter: give, steps: [
          { t: '「定義 畫正方形（邊長）」裡的（邊長）是一個<b>空位</b>，叫它的時候才填數字。先畫一條邊，走的長度<b>不要寫數字</b>，用「邊長」。', use: ['pen.down', 'motion.move', 'arg.param'], tip: '先接「下筆」和「移動」，再把「邊長」橢圓拖進「移動（　）點」的空格裡，蓋掉原本的數字。', ok: function (H) { return H.has(H.def(), 'pen.down') && H.holds(H.def(), 'motion.move', 'arg.param'); } },
          { t: '加上轉彎，用<b>重複</b>畫完四條邊，最後把筆收起來。', use: ['motion.turnright', 'control.repeat', 'pen.up'], tip: '「重複」把「移動」和「右轉」包起來；「停筆」放在重複的外面。和第 1 關一樣。', ok: function (H) { return H.wraps(H.def(), 'control.repeat', 'motion.move', 'motion.turnright') && H.has(H.def(), 'pen.up'); } },
          { t: '到主程式叫一次「畫正方形」，<b>填上第一個邊長</b>，執行看看。', use: ['my.callp'], tip: '「當綠旗被點擊」下面接「畫正方形（　）」，空格裡打數字。這個數字會跑進定義裡的「邊長」。', ok: function (H) { return H.has(H.main(), 'events.whenflag', 'my.callp'); } },
          { t: '其他大小也各叫一次。<b>定義不用再改</b>，只是填的數字不一樣。', use: ['my.callp'], tip: '一塊接一塊往下排就好。每個都從同一個角落開始，所以中間不用移動。', ok: function (H) { return H.all(H.main(), 'my.callp').length >= base.length; } }
        ], q: '' + base.length + ' 個正方形<b>從同一個角落往外長大</b>。它們只有大小不一樣，能不能只寫一個副程式？', spec: [['邊長', base.join('、')], ['起點', '全部一樣']] }, nested(base), [-100, 100]), r0, [base.map(function (v) { return '畫正方形（' + v + '）'; })], ['畫正方形（' + (base[base.length - 1] + 45) + '）', '走到下一個的位置', '再把筆放下一次', '走到舞台正中間', '邊長固定用 50', '把上一個擦掉']),
        drawTask({ palette: pal, guide: guide(za), from: 0, q: '大小和個數改了！把你的程式改成新規格。想想看：<b>副程式裡面要動嗎？</b>', spec: [['邊長', za.join('、')], ['個數', za.length + ' 個'], ['起點', '全部一樣']] }, nested(za), [-100, 100]),
        drawTask({ palette: pal, starter: give, q: '這次改成<b>排成一排，一個緊接著一個</b>。畫完一個以後，要往前走多遠？每次都不一樣。', spec: [['由左到右的邊長', zb.join('、')], ['中間', '沒有空隙']] }, row, [x0, y0])
      ];
    }
  };

  /* ═══ 第 3 關：兩個參數，角度用算的 ═══ */
  var L423 = {
    unit: '4-2-3', no: 3, title: '畫圖形（邊數、邊長）',
    rules: ['每一個的形狀、大小、位置都和淡線一樣', '副程式<b>只寫一個</b>，邊數和邊長在叫它的時候才決定', '一樣的事用<b>重複</b>做'],
    tasks: function (sid, v) {
      var give = [[N('my.definep2', ['畫圖形', 'N', '邊長'], []), N('events.whenflag')]], pal = ['motion.move', 'motion.turnright', P('motion.goto', '', ''), 'control.repeat', P('my.callp2', '畫圖形', '', ''), 'arg.param', P('op.div', '', ''), 'pen.down', 'pen.up'];
      var sub = { name: '副程式：畫圖形', steps: ['把筆放下', { loop: 'N', body: ['走一條邊', '轉一個角\n（用 N 算出角度）'] }, '把筆收起來'] };
      var guide = [sub, { name: '主程式', steps: ['走到這一列的起點', { loop: '❓', body: [{ sub: '畫圖形（N）（邊長）' }, '走到下一個的位置'] }, '下一列：換起點、\n換兩個數字再做一次'] }];
      function rows(list, count, gap, x0) {
        var f = [];
        list.forEach(function (q) { for (var i = 0; i < count; i++) f.push({ sides: q[0], len: q[1], x: x0 + gap * i, y: q[2] }); });
        return f;
      }
      function chips(list, count, gap, x0) {
        return list.map(function (q, i) { return ['第 ' + (i + 1) + ' 列', S[q[0]] + '，邊長 ' + q[1] + '，起點 (' + x0 + ', ' + q[2] + ')']; }).concat([['每列', count + ' 個，間隔 ' + gap + ' 點']]);
      }
      var r0 = BASE('4-2-3', sid, v), ys0 = [120, 40, -45], base = [], c0 = int(r0, 4, 6), g0 = D.pick(r0, [60, 65, 70]);
      while (base.length < 3) { var b0 = D.pick(r0, [[3, 40], [3, 45], [4, 30], [4, 40], [5, 30], [5, 35], [6, 30], [6, 35], [8, 25], [10, 20]]); if (!base.some(function (q) { return q[0] === b0[0]; })) base.push(b0.concat(ys0[base.length])); }
      var ra = R('4-2-3', 'A', sid), rb = R('4-2-3', 'B', sid);
      var ks = [[3, 40], [4, 40], [5, 40], [6, 35], [8, 30]], a = [], ys = [130, 40, -55];
      while (a.length < 3) { var c = D.pick(ra, ks); if (!a.some(function (q) { return q[0] === c[0]; })) a.push([c[0], c[1] - 5 * int(ra, 0, 1), ys[a.length]]); }
      var ca = D.pick(ra, [4, 5]), ga = D.pick(ra, ca === 4 ? [80, 90, 100] : [75, 80, 85]);
      /* 花：全部從中心點開始，畫一個就轉一點點 */
      var o1 = D.pick(rb, [[4, 110], [3, 150], [5, 95], [6, 80], [4, 100], [3, 140]]), o2 = D.pick(rb, [[3, 60], [4, 50], [5, 40], [6, 35]].filter(function (q) { return q[0] !== o1[0]; }));
      var k1 = D.pick(rb, [6, 8, 9, 10, 12]), k2 = D.pick(rb, [6, 8, 9, 10, 12].filter(function (k) { return k !== k1; }));
      function flower(q, k) { var f = []; for (var i = 0; i < k; i++) f.push({ sides: q[0], len: q[1], x: 0, y: 0, dir: 90 + 360 / k * i }); return f; }
      var palB = pal.filter(function (p) { return p.id !== 'motion.goto'; });
      return [
        FLOW(drawTask({ palette: pal, guide: guide, starter: give, steps: [
          { t: '「定義 畫圖形（N）（邊長）」裡的 N 是有幾條邊。先畫一條邊，再讓它<b>重複 N 次</b>。', use: ['pen.down', 'motion.move', 'control.repeat', 'arg.param'], tip: '「移動」的空格放「邊長」，「重複」的空格放「N」。這樣幾邊形都能畫。', ok: function (H) { return H.has(H.def(), 'pen.down') && H.holds(H.def(), 'control.repeat', 'arg.param') && H.wraps(H.def(), 'control.repeat', 'motion.move'); } },
          { t: '每次要轉幾度？<b>讓程式用 N 自己算</b>。', use: ['motion.turnright', 'op.div', 'arg.param'], tip: '不管幾邊形，繞一圈都是 360 度，平均分給 N 個角。把綠色的除法放進「右轉」的空格，再把 N 放進除法。右轉要和移動一起包在重複裡面。', ok: function (H) { return H.holds(H.def(), 'motion.turnright', 'op.div', 'arg.param'); } },
          { t: '收筆，然後到主程式<b>做出第一列</b>。', use: ['pen.up', 'motion.goto', 'my.callp2', 'control.repeat'], tip: '綠旗 → 定位到第一列的起點 → 重複（每列幾個）次，裡面放「畫圖形（邊數）（邊長）」和「移動」。按 ▶ 執行，看第一列有沒有疊在淡線上。', ok: function (H) { return H.has(H.def(), 'pen.up') && H.has(H.main(), 'events.whenflag') && H.wraps(H.main(), 'control.repeat', 'my.callp2'); } },
          { t: '第二、三列做法一樣，只是<b>起點和填的數字</b>不同。', use: ['motion.goto', 'control.repeat', 'my.callp2', 'motion.move'], tip: '在「重複」上按右鍵選「複製」，就不用重新拖一次。每一列前面都要先定位到那一列的起點。', ok: function (H) { return H.all(H.main(), 'my.callp2').length >= 3; } }
        ], q: '三列圖形，<b>只准寫一個副程式</b>。邊數不同，每次轉的角度也不同 —— 讓程式自己用邊數算出來。', spec: chips(base, c0, g0, -180) }, rows(base, c0, g0, -180), [-180, 120], 3), r0, [], ['每次都轉 90 度', '每一列再寫\n一個副程式', '把上一列擦掉', '走到舞台正中間', '把筆換一個顏色', '把 N 加 1']),
        drawTask({ palette: pal, guide: guide, from: 0, q: '圖形、個數和間隔都換了！把你的程式改成新規格。<b>副程式裡面要動嗎？</b>', spec: chips(a, ca, ga, -190) }, rows(a, ca, ga, -190), [-190, 130], 3),
        drawTask({ palette: palB, starter: give, q: '用同一個副程式畫<b>兩層花瓣</b>。每一片都從正中間開始，畫完一片就轉一點，轉一圈剛好畫完。', spec: [['外層', k1 + ' 個' + S[o1[0]] + '，邊長 ' + o1[1]], ['內層', k2 + ' 個' + S[o2[0]] + '，邊長 ' + o2[1]], ['起點', '全部在正中間 (0, 0)']] }, flower(o1, k1).concat(flower(o2, k2)), [0, 0], 2)
      ];
    }
  };

  /* ═══ 第 4 關：小鳥吃蟲 ═══ */
  var L431 = {
    unit: '4-3-1', no: 4, title: '小鳥吃蟲',
    rules: ['按規格做得出來：蟲的數量、怎麼吃、吃完補幾隻', '小鳥一直跟著滑鼠，該彎腰的時候彎腰', '「產生一隻蟲」包成<b>副程式</b>，不要寫兩次'],
    how: '按綠旗開始玩，自己試過再按「檢查答案」。嘴巴是小鳥身上那個橘色的點。',
    tasks: function (sid, v) {
      var stage = { game: true, start: { '蟲': { x: 0, y: 40 }, '小鳥': { x: 0, y: -90, costume: '小鳥站立' } }, costumes: { '小鳥站立': {}, '小鳥彎腰': { tilt: -35 } },
        spots: { '小鳥': [{ color: '橘', dx: -15, dy: 2, r: 8 }] }, radius: 13, counter: '🐛 被吃掉的蟲' };
      var give = [[N('my.define', ['產生蟲'], []), N('events.whenflag')], [N('events.whenflag')]], pal = [P('my.call', '產生蟲'), 'control.repeat', 'control.forever', 'control.if', 'control.ifelse', 'control.clone', 'control.whenclone', 'control.delclone',
        'looks.show', 'looks.hide', 'looks.costume', 'motion.gotorandom', 'motion.gotomouse', 'sensing.touchcolor', 'sensing.mousedown', 'op.and'];
      function guide(btn) {
        return [
          { name: '🐛 產生蟲', steps: ['換到隨便一個位置', '複製出一隻自己'] },
          { name: '🐛 按綠旗', steps: ['現身', { loop: '❓', body: [{ sub: '產生蟲' }] }, '本尊躲起來'] },
          { name: '🐛 每隻分身', steps: [{ forever: 1, body: [{ if: '嘴巴碰到我\n而且 ' + btn, yes: [{ sub: '產生蟲' }, '自己消失'] }] }] },
          { name: '🐦 小鳥', steps: [{ forever: 1, body: ['跟著滑鼠走', { if: btn, yes: ['彎腰'], no: ['站好'] }] }] }
        ];
      }
      function one(sp, o) {
        o.stage = stage; o.menus = { 'looks.costume': { 0: ['小鳥站立', '小鳥彎腰'] } }; o.data = sp;
        o.palette = o.palette || pal;
        o.sprites = [{ name: '蟲', icon: '🐛', hasDefine: true, goal: [] }, { name: '小鳥', icon: '🐦', hasDefine: false, goal: [] }];
        o.judge = function (ps) { return A.bird(ps, sp, stage); };
        return o;
      }
      var r0 = BASE('4-3-1', sid, v), n0 = int(r0, 5, 16), ra = R('4-3-1', 'A', sid), rb = R('4-3-1', 'B', sid), a = { worms: D.pick(ra, [4, 5, 6, 7, 8, 9]), refill: D.pick(ra, [2, 3]) }, b = { worms: D.pick(rb, [6, 7, 8, 9, 12]), refill: 1, key: D.pick(rb, ['空白', '上', '下', '左', '右']) };
      return [
        FLOW(one({ worms: n0, refill: 1 }, { guide: guide('滑鼠按著？'), starter: give, steps: [
          { t: '🐛 教蟲一個本領：<b>產生蟲</b> ＝ 換到隨便一個位置，複製出一隻自己。', use: ['motion.gotorandom', 'control.clone'], tip: '蟲的函式區已經有「定義 產生蟲」，下面接「定位到 隨機位置」和「建立自己的分身」。先換位置再複製，每一隻才會在不同的地方。', ok: function (H) { return H.has(H.def(0), 'motion.gotorandom', 'control.clone'); } },
          { t: '🐛 按綠旗的時候，先<b>顯示</b>，再叫很多次「產生蟲」。', use: ['looks.show', 'control.repeat', 'my.call'], tip: '綠旗 → 顯示 → 重複（幾隻）次，裡面放「產生蟲」。先顯示，複製出來的蟲才看得到。', ok: function (H) { return H.has(H.main(0), 'events.whenflag') && H.wraps(H.main(0), 'control.repeat', 'my.call'); } },
          { t: '🐛 最後把<b>本尊藏起來</b>，不然會有一隻永遠吃不掉。', use: ['looks.hide'], tip: '接在「重複」的外面、最下面。', ok: function (H) { return H.has(H.main(0), 'looks.hide'); } },
          { t: '🐛 每隻蟲（分身）出來以後，要<b>一直注意</b>自己有沒有被吃到。', use: ['control.whenclone', 'control.forever', 'control.if'], tip: '另外開一疊：「當分身產生」下面接「重複無限次」，裡面放「如果」。', ok: function (H) { return H.has(H.main(0), 'control.whenclone') && H.wraps(H.main(0), 'control.forever', 'control.if'); } },
          { t: '🐛 什麼時候算被吃到？<b>碰到嘴巴的顏色，而且滑鼠按著</b>。', use: ['op.and', 'sensing.touchcolor', 'sensing.mousedown'], tip: '「且」放進「如果」的六角形格子，左右兩格各放一個條件。顏色要選小鳥嘴巴那個橘色的點。', ok: function (H) { return H.holds(H.main(0), 'control.if', 'sensing.touchcolor', 'sensing.mousedown'); } },
          { t: '🐛 被吃到的時候：<b>補一隻新的</b>，自己再消失。', use: ['my.call', 'control.delclone'], tip: '兩塊都放在「如果」裡面。想一想誰要在前面：分身一刪除，後面的積木就不會執行了。', ok: function (H) { return H.wraps(H.main(0), 'control.if', 'my.call', 'control.delclone'); } },
          { t: '🐦 換下面的小鳥：讓牠<b>一直跟著滑鼠</b>。', use: ['control.forever', 'motion.gotomouse'], tip: '「小鳥」的程式區已經有綠旗，下面接「重複無限次」，裡面放「定位到 鼠標位置」。', ok: function (H) { return H.wraps(H.main(1), 'control.forever', 'motion.gotomouse'); } },
          { t: '🐦 按著滑鼠就<b>彎腰</b>，沒按就<b>站好</b>。', use: ['control.ifelse', 'sensing.mousedown', 'looks.costume'], tip: '「如果…否則」也放在重複無限次裡面。條件放「滑鼠鍵被按下」，兩個空格各放一塊「造型換成」。', ok: function (H) { return H.holds(H.main(1), 'control.ifelse', 'sensing.mousedown') && H.all(H.main(1), 'looks.costume').length >= 2; } }
        ], q: '做出《小鳥吃蟲》：小鳥跟著滑鼠跑，<b>按著滑鼠、而且嘴巴碰到蟲</b>才吃得到。', spec: [['一開始', n0 + ' 隻蟲'], ['吃掉一隻', '補 1 隻'], ['按著滑鼠', '小鳥彎腰，放開就站好']] }), r0, [], ['小鳥也消失', '把蟲全部刪掉', '等滑鼠放開', '換到小鳥的位置', '複製一隻小鳥', '本尊自己消失', '蟲跟著滑鼠走']),
        one(a, { guide: guide('滑鼠按著？'), from: 0, q: '蟲變多了！把你的遊戲改成新規格。想想看：<b>哪一塊只要改一個地方？</b>', spec: [['一開始', a.worms + ' 隻蟲'], ['吃掉一隻', '補 ' + a.refill + ' 隻'], ['按著滑鼠', '小鳥彎腰，放開就站好']] }),
        one(b, { from: 0, palette: pal.concat([P('sensing.keydown', b.key), 'op.or']), q: '有人沒有滑鼠鍵可以按！<b>按著滑鼠，或是按著「' + b.key + '」鍵，都要能吃蟲</b>，小鳥也要跟著彎腰。小心「而且」和「或」誰包著誰。', spec: [['一開始', b.worms + ' 隻蟲'], ['吃掉一隻', '補 1 隻'], ['吃蟲', '按滑鼠 或 按「' + b.key + '」鍵']] })
      ];
    }
  };

  /* ═══ 第 6 關：找出最小值位置 ═══ */
  var L621 = {
    unit: '6-2-1', no: 6, title: '選擇排序：找出最小值位置',
    rules: ['找到的位置是對的', '數字換成別的、變多變少，都還是對', '最小的在<b>最前面、最後面、有兩個一樣</b>，也都要對'],
    how: '按綠旗換一組數字，點機器人開始跑。清單裡的數字可以自己改，設計你的測試資料。',
    tasks: function (sid, v) {
      function pal(out, op) {
        return [P('data.setvar', '資料位置', 1), P('data.changevar', '資料位置', 1), P('data.var', '資料位置'), P('data.var', out), 'control.repeat', 'control.if', P(op, '', ''), P('list.item', L0, 1), P('list.length', L0)];
      }
      var ra = R('6-2-1', 'A', sid), rb = R('6-2-1', 'B', sid), from = int(ra, 3, 6), upto = int(rb, 4, 8), more = int(rb, 2, 4), r0 = BASE('6-2-1', sid, v), two = r0() < 0.5, n0 = int(r0, 5, 9), th = theme(r0), nA = from + int(ra, 3, 6);        // two＝從第 2 項開始比（第 1 項已經記住了）
      function guide(k) {
        return [{ name: '找出最小值位置', steps: (k > 1 ? ['從規定的那一項\n開始看', '先當作這一項最小'] : two ? ['先當作第 1 項最小', '從第 2 項開始看'] : ['從第 1 項開始看', '先當作這一項最小']).concat([ { loop: '❓', body: [{ if: '正在看的\n比記住的小？', yes: ['改記這個位置'] }, '看下一項'] }]) }];
      }
      function note(out) { return function (V, item) { var p = V(out), v = item(L0, p); return v === '' ? out + ' 是 ' + p + '，清單裡沒有這一項' : out + ' 是第 ' + p + ' 項，那一項是 ' + v; }; }
      return [
        FLOW({ palette: pal('最小值位置', 'op.lt').concat(two ? [P('op.sub', '', 1)] : []), guide: guide(1), starter: [[N('my.define', ['找出最小值位置'], two ? [SET('最小值位置', 1), SET('資料位置', 2)] : [SET('資料位置', 1), SET('最小值位置', 1)])]], steps: [
          { t: '先看給你的兩塊：<b>先當作第 1 項最小</b>，從第 ' + (two ? 2 : 1) + ' 項開始看。接著要一項一項往下看，用<b>重複</b>。', use: ['control.repeat', 'list.length'].concat(two ? ['op.sub'] : []), tip: '「重複」接在最下面。' + (two ? '第 1 項不用看了，所以是「清單 原始資料 的長度」減 1 次。' : '清單有幾項就看幾次，所以把「清單 原始資料 的長度」放進「重複（　）次」的空格。'), ok: function (H) { return H.holds(H.def(), 'control.repeat', 'list.length'); } },
          { t: '每一圈看完，就要<b>往下看一項</b>。', use: ['data.changevar'], tip: '「資料位置 改變 1」放在「重複」裡面的最下面。沒有它的話，會一直看同一項。', ok: function (H) { return H.wraps(H.def(), 'control.repeat', 'data.changevar'); } },
          { t: '往下看之前先<b>比一比</b>：正在看的，有沒有比記住的更小？', use: ['control.if', 'op.lt', 'list.item', 'data.var'], tip: '「如果」放在重複裡面、「資料位置 改變 1」的上面。「＜」放進六角形格子，兩邊各放一塊「原始資料 的第（　）項」：左邊填「資料位置」，右邊填「最小值位置」。', ok: function (H) { return H.wraps(H.def(), 'control.repeat', 'control.if') && H.holds(H.def(), 'control.if', 'op.lt', 'list.item', 'data.var'); } },
          { t: '真的更小，就<b>改記這個位置</b>。', use: ['data.setvar', 'data.var'], tip: '「如果」裡面放「變數 最小值位置 設為（　）」（名稱用下拉選單選），空格放「資料位置」橢圓。記的是第幾項，不是那個數字。', ok: function (H) { return H.wraps(H.def(), 'control.if', 'data.setvar'); } }
        ], data: { best: 'min', out: '最小值位置', two: two },
          half: { t: '從頭看到尾：每一圈往下看一項，看完最後一項就停', at: 2, judge: function (ps) { return A.half('find', ps[0]); } },
          q: '寫出「找出最小值位置」：從頭看到尾，<b>記住最小的那個在第幾項</b>。機器人每一輪會叫它一次，把找到的搬走，最後就排好了。',
          spec: [['資料', th.name], ['要找的', '最小的數字在第幾項'], ['記在', '最小值位置'], ['有幾個', '這次 ' + n0 + ' 個，下次不一定']],
          stage: { lists: { '原始資料': { n: n0, max: th.max, unique: false }, '已排序資料': { n: 0 } }, pointers: { '原始資料': ['資料位置', '最小值位置'] }, harness: 'selection', pace: 180,
            listNote: '你只要寫副程式。搬到已排序資料、從原始資料刪掉，由系統代跑。' } }, r0, two ? [['先當作第 1 項最小', '從第 2 項開始看']] : [], ['改記這個數字', '把這一項刪掉', '兩項交換位置', '回到第 1 項重新看', '說出最小的數字', '跟後面那一項比', '看下兩項']),
        { palette: pal('最小值位置', 'op.lt').concat([P('op.sub', '', '')]), guide: guide(from), from: 0, data: { best: 'min', out: '最小值位置', from: from },
          q: '前面 ' + (from - 1) + ' 項已經排好了，不能再動！改成<b>從第 ' + from + ' 項開始</b>，找出剩下的裡面最小的。想想看：起點變了，要重複幾次也會跟著變。',
          spec: [['從哪裡開始', '第 ' + from + ' 項'], ['找到哪裡', '最後一項（這次有 ' + nA + ' 項）'], ['記在', '最小值位置']],
          stage: { lists: { '原始資料': { n: nA, max: 20, unique: false } }, pointers: { '原始資料': ['資料位置', '最小值位置'] }, harness: 'once', onceNote: note('最小值位置'), pace: 180, goWord: '找', listNote: '點機器人＝叫一次副程式，看它記到第幾項。' } },
        { palette: pal('最大值位置', 'op.gt').filter(function (p) { return p.id !== 'list.length'; }), starter: [[N('my.define', ['找出最大值位置'], [])]], data: { best: 'max', out: '最大值位置', upto: upto },
          q: '換一個問題：全班跳遠的成績裡，<b>只看前 ' + upto + ' 項</b>，找出<b>最大</b>的在第幾項。這次沒有流程圖。',
          rules: ['找到的位置是對的', '數字換成別的，都還是對', '最大的在<b>最前面、最後面、有兩個一樣</b>，也都要對'],
          spec: [['要找的', '最大的數字在第幾項'], ['只看', '第 1 項到第 ' + upto + ' 項（一共有 ' + (upto + more) + ' 項）'], ['記在', '最大值位置']],
          stage: { lists: { '原始資料': { n: upto + more, max: 40, unique: false } }, pointers: { '原始資料': ['資料位置', '最大值位置'] }, harness: 'once', onceNote: note('最大值位置'), pace: 180, goWord: '找', listNote: '點機器人＝叫一次副程式，看它記到第幾項。' } }
      ].map(function (t) { t.defOnly = true; t.judge = function (ps) { return A.find(ps[0], t.data); }; return t; });
    }
  };

  /* ═══ 第 7 關：插入排序 ═══ */
  var L622 = {
    unit: '6-2-2', no: 7, title: '插入排序',
    rules: ['排出來的順序是對的', '數字不能變多、變少', '新牌比全部都大、都小，或有兩張一樣，也都要對'],
    how: '按綠旗換一組數字，點機器人開始排。新牌就是<b>原始資料的第 1 項</b>。',
    tasks: function (sid, v) {
      var pal = ['control.repeatuntil', P('data.changevar', '插入位置', 1), P('data.var', '插入位置'), P('op.or', '', ''), P('op.gt', '', ''), P('list.item', L0, 1), P('list.length', L1)];
      function guide(big) {
        return [{ name: '主程式', steps: [{ loop: '❓', body: ['從最前面開始找', { until: big + '\n或 已經找到底？', body: ['往後看一張'] }, '把新牌插進這裡', '原始資料拿掉這張'] }] }];
      }
      function stage(n, d, max) { return { lists: { '原始資料': { n: n, max: max || (n > 5 ? 30 : 10), unique: false }, '已排序資料': { n: 0 } }, pointers: { '已排序資料': ['插入位置'] }, pace: 260, check: d ? 'sortedDesc' : 'sorted', goWord: '排序' }; }
      var ra = R('6-2-2', 'A', sid), rb = R('6-2-2', 'B', sid), r0 = BASE('6-2-2', sid, v), n0 = int(r0, 5, 9), th = theme(r0), ta = theme(ra), n = D.pick(ra, [4, 5, 6, 7, 8, 9].filter(function (x) { return x !== n0; })), m = D.pick(rb, [7, 8, 9, 10]), k = D.pick(rb, [3, 4, 5]);
      return [
        FLOW({ palette: pal, guide: guide('這張比新牌大？'), stage: stage(n0, false, th.max), starter: [[N('events.whenclicked'), N('control.repeat', [n0], [SET('插入位置', 1), N('list.insert', [IT(L0, 1), L1, V('插入位置')]), N('list.delete', [L0, 1])])]], steps: [
          { t: '先看給你的程式：每一圈從位置 1 開始找，然後<b>插入新牌</b>、把它從原始資料刪掉。中間少了<b>「找位置」</b>這一段，放一個「重複直到」進去。', use: ['control.repeatuntil'], tip: '放在「插入位置 設為 1」和「插入」這兩塊的<b>中間</b>。現在先執行看看，新牌都會插在最前面。', ok: function (H) { return H.wraps(H.main(), 'control.repeat', 'control.repeatuntil'); } },
          { t: '還沒找到，就<b>往後看一張</b>。', use: ['data.changevar'], tip: '「插入位置 改變 1」放在「重複直到」裡面。', ok: function (H) { return H.wraps(H.main(), 'control.repeatuntil', 'data.changevar'); } },
          { t: '什麼時候停？第一種：<b>已經找到底了</b>，後面沒有牌了。', use: ['op.or', 'op.gt', 'data.var', 'list.length'], tip: '停止條件有兩種，先把「或」放進六角形格子。右邊放「＞」：「插入位置」＞「清單 已排序資料 的長度」。這時候執行看看，新牌都會放到最後面。', ok: function (H) { return H.holds(H.main(), 'control.repeatuntil', 'op.gt', 'list.length'); } },
          { t: '第二種：看到一張<b>比新牌大</b>的，新牌就插在它前面。', use: ['op.gt', 'list.item', 'data.var'], tip: '「或」的左邊再放一個「＞」：「已排序資料 的第（插入位置）項」＞「原始資料 的第 1 項」。清單名稱用下拉選單選。', ok: function (H) { return H.holds(H.main(), 'control.repeatuntil', 'op.or', 'list.item'); } }
        ], half: { t: '每張新牌都能往後找到底、放到最後面，程式會自己停（先不管大小）', at: 3, judge: function (ps) { return A.half('sort', ps[0], { n: n0 }); } }, data: { n: n0 }, q: '像整理手上的牌：每次拿一張新牌，<b>從前面開始找到它該去的位置</b>，插進去。',
          spec: [['資料', th.name], ['幾個數字', n0 + ' 個'], ['排好的順序', '由小到大']] }, r0, [], ['和前一張交換', '把新牌放到最後面', '從最後面開始找', '往前看一張', '原始資料全部拿掉', '把手上的牌\n全部排一次']),
        { palette: pal.concat([P('op.lt', '', '')]), guide: guide('找到該插的位置？'), from: 0, stage: stage(n, true, ta.max), data: { n: n, desc: true }, q: '改成<b>由大到小</b>，個數也不一樣了。把你的程式改成新規格 —— 要動的地方比想像中少。',
          spec: [['資料', ta.name], ['幾個數字', n + ' 個'], ['排好的順序', '由大到小']] },
        { palette: pal.concat([P('op.lt', '', ''), 'control.if', P('list.delete', L1, 1)]), from: 1, stage: stage(m, true), data: { n: m, desc: true, keep: k }, q: '做一個<b>排行榜</b>：分數由高到低，而且<b>只留前 ' + k + ' 名</b>，擠出去的就刪掉。接著改你剛剛的程式，這次沒有流程圖。',
          spec: [['幾個分數', m + ' 個'], ['排好的順序', '由大到小'], ['最後留下', '前 ' + k + ' 名']] }
      ].map(function (t) { t.judge = function (ps) { return A.sort(ps[0], t.data); }; return t; });
    }
  };

  /* ═══ 第 8 關：循序搜尋 ═══ */
  var L631 = {
    unit: '6-3-1', no: 8, title: '循序搜尋法',
    rules: ['找得到：說出在<b>第幾項</b>', '找不到：說沒有，而且程式會<b>自己停下來</b>', '找到了就不要再往下看'],
    how: '點機器人開始，輸入要找的數字。裡面有的、沒有的，都試試看。',
    tasks: function (sid, v) {
      function stage(o) { return { lists: { '原始資料': Object.assign({ n: 10 }, o) }, pointers: { '原始資料': ['位置'] }, pace: 260, goWord: '搜尋' }; }
      var pal = ['sensing.answer', P('data.changevar', '位置', 1), P('data.var', '位置'), 'control.repeatuntil', P('op.or', '', ''), P('op.gt', '', ''), P('op.eq', '', ''), P('list.item', L0, 1), P('list.length', L0)];
      var r0 = BASE('6-3-1', sid, v), hit = r0() < 0.5, n0 = int(r0, 8, 12), th = theme(r0), sNo = [SAYS('沒有這個數字')], sAt = [SAYS(N('op.join', ['在第幾項：', V('位置')]))];       // hit＝最後問「有沒有找到」，不然問「是不是看完都沒有」
      var give = [[N('events.whenclicked'), N('sensing.ask', ['要找哪個數字？']), SET('位置', 1), N('control.ifelse', [''], hit ? sAt : sNo, hit ? sNo : sAt)]];
      function guide(ask) { return [{ name: '主程式', steps: ['問要找哪個數字', '從第一個要看的\n開始', { until: '找到了\n或 已經看完？', body: ['看下一個'] }, hit ? { if: ask, yes: ['說在第幾項'], no: ['說「沒有」'] } : { if: '看完都沒有？', yes: ['說「沒有」'], no: ['說在第幾項'] }] }]; }
      var ra = R('6-3-1', 'A', sid), rb = R('6-3-1', 'B', sid), stop = int(ra, 2, 5), nA = int(ra, 8, 12), nB = int(rb, 8, 14), op = D.pick(rb, ['eq', 'gt', 'lt']), W = { eq: '和答案一樣', gt: '比答案大', lt: '比答案小' }[op];
      var pb = ['sensing.answer', P('data.changevar', '位置', 1), P('data.var', '位置'), P('data.var', '個數'), 'control.repeatuntil', 'control.if', P('op.gt', '', ''), P('op.lt', '', ''), P('op.eq', '', ''),
        P('list.item', L0, 1), P('list.length', L0)];
      return [
        FLOW({ palette: pal, guide: guide('現在這一項\n就是答案？'), starter: give, stage: stage({ n: n0, max: th.max }), data: { hit: hit }, judge: function (ps) { return A.search(ps[0], {}); }, steps: [
          { t: '先看給你的程式：問數字、從第 1 項開始、最後說結果。中間少了<b>「一項一項找」</b>，放一個「重複直到」進去。', use: ['control.repeatuntil'], tip: '放在「位置 設為 1」和「如果…否則」的<b>中間</b>。', ok: function (H) { return H.has(H.main(), 'control.repeatuntil'); } },
          { t: '這一項不是，就<b>看下一項</b>。', use: ['data.changevar'], tip: '「位置 改變 1」放在「重複直到」裡面。', ok: function (H) { return H.wraps(H.main(), 'control.repeatuntil', 'data.changevar'); } },
          { t: '什麼時候停？第一種：<b>找到了</b>。', use: ['op.or', 'op.eq', 'list.item', 'sensing.answer', 'data.var'], tip: '停止條件有兩種，先把「或」放進六角形格子。右邊放「＝」：「原始資料 的第（位置）項」＝「詢問的答案」。', ok: function (H) { return H.holds(H.main(), 'control.repeatuntil', 'op.eq', 'list.item', 'sensing.answer'); } },
          { t: '第二種：<b>全部看完了</b>都沒有。', use: ['op.gt', 'data.var', 'list.length'], tip: '「或」的左邊放「＞」：「位置」＞「清單 原始資料 的長度」。少了這個，找不到的時候就停不下來。', ok: function (H) { return H.holds(H.main(), 'control.repeatuntil', 'op.or', 'list.length'); } },
          { t: '最後的「如果」還空著：怎樣才算<b>' + (hit ? '找到了' : '沒有找到') + '</b>？', use: hit ? ['op.eq', 'list.item', 'sensing.answer', 'data.var'] : ['op.gt', 'data.var', 'list.length'], tip: hit ? '上面那格說「在第幾項」，下面那格說「沒有」。停下來的時候，如果現在這一項就是答案，就是找到了。' : '上面那格說「沒有」，下面那格說「在第幾項」。停下來的時候，位置如果已經超過長度，就是沒找到。', ok: function (H) { return H.all(H.main(), 'control.ifelse').some(function (n) { return n.args && n.args[0] && typeof n.args[0] === 'object'; }); } }
        ], half: { t: '裡面<b>有</b>的數字，機器人都會停在它的位置上', at: 3, judge: function (ps) { return A.half('search', ps[0]); } },
          q: '資料沒有排序，只能<b>從第 1 項一個一個找</b>。找到就停；全部看完都沒有，也要停。',
          spec: [['資料', th.name], ['從哪裡開始', '第 1 項'], ['找到哪裡', '最後一項（這次有 ' + n0 + ' 項）'], ['找到了說', '在第幾項'], ['找不到說', '沒有']] }, r0, [], ['回到第一個', '說出這個數字', '把看過的刪掉', '先把資料排好', '一次跳過兩個', '再問一次數字']),
        { palette: pal.concat([P('op.lt', '', '')]), guide: guide('位置還在\n要找的範圍裡？'), from: 0, stage: stage({ n: nA }), data: { back: true, stop: stop, hit: hit }, judge: function (ps) { return A.search(ps[0], { back: true, stop: stop }); },
          q: '新的資料都放在後面！改成<b>從最後一項往前找</b>，前面 ' + (stop - 1) + ' 項是舊資料，不用看。想想看：起點、方向、什麼時候算看完，都要跟著變。' + (hit ? '最後那個「如果」也要重想：不用看的那幾項，剛好有答案怎麼辦？' : ''),
          spec: [['從哪裡開始', '最後一項（這次有 ' + nA + ' 項）'], ['找到哪裡', '第 ' + stop + ' 項為止'], ['找到了說', '在第幾項'], ['找不到說', '沒有']] },
        { palette: pb, starter: [[N('events.whenclicked'), N('sensing.ask', ['請輸入一個數字']), SET('位置', 1), SET('個數', 0), SAYS(N('op.join', ['一共有幾個：', V('個數')]))]], stage: stage({ n: nB, max: 9, unique: false }), data: { op: op }, judge: function (ps) { return A.tally(ps[0], { op: op }); },
          q: '換一個問題：輸入一個數字，<b>數一數清單裡' + W + '的有幾個</b>，最後說出來。這次要全部看完，不能提早停。沒有流程圖。',
          rules: ['說出來的個數是對的', '一個都沒有的時候，要說 0 個', '不管清單有幾項，全部看完就<b>自己停下來</b>'], how: '點機器人開始，輸入一個數字。',
          spec: [['要數的', W + '的數字'], ['看到哪裡', '全部看完（這次有 ' + nB + ' 項）'], ['最後說', '一共有幾個（0 個也要說）']] }
      ];
    }
  };

  /* ═══ 第 9 關：二元搜尋 ═══ */
  var L632 = {
    unit: '6-3-2', no: 9, title: '二元搜尋法',
    rules: ['找得到：說出在<b>第幾項</b>；找不到：說沒有', '不管找哪一個，程式都會自己停下來', '每次都<b>砍掉一半</b>，不可以一格一格找'],
    how: '點機器人開始，輸入要找的數字。變淡的格子就是已經被砍掉的。',
    tasks: function (sid, v) {
      var pal = ['sensing.answer', P('data.setvar', '開始位置', 1), P('data.var', '開始位置'), P('data.var', '結束位置'), P('data.var', '位置'), 'control.ifelse', P('op.or', '', ''), P('op.gt', '', ''), P('op.eq', '', ''), P('op.add', '', ''), P('op.sub', '', ''), P('list.item', L1, 1)];
      var r0 = BASE('6-3-2', sid, v), low = r0() < 0.5, n0 = int(r0, 11, 17), th = theme(r0);                 // low＝在迴圈裡問「比中間小？」，兩邊要做的事剛好對調
      if (low) pal[7] = P('op.lt', '', '');
      pal = low ? pal.concat([P('op.gt', '', '')]) : pal;
      function mid() { return N('op.mathop', ['無條件捨去', N('op.div', [N('op.add', [V('開始位置'), V('結束位置')]), 2])]); }
      var give = [[N('events.whenclicked'), N('sensing.ask', ['要找哪個數字？']), SET('開始位置', 1), SET('結束位置', LEN(L1)), SET('位置', 0), N('control.repeatuntil', [''], [SET('位置', mid())]),
        N('control.ifelse', [N('op.eq', [IT(L1, V('位置')), ANS()])], [SAYS(N('op.join', ['在第幾項：', V('位置')]))], [SAYS('沒有這個數字')])]];
      function stage(d, n, max) { return { lists: { '已排序資料': { n: n || n0, max: max || 100, sorted: d ? 'desc' : true } }, pointers: { '已排序資料': ['位置'] }, range: { '已排序資料': ['開始位置', '結束位置'] }, pace: 320, goWord: '搜尋' }; }
      function guide(q) {
        var up = ['開始移到\n中間的後面'], dn = ['結束移到\n中間的前面'];
        return [{ name: '主程式', steps: ['問要找哪個數字', '定出範圍：\n開始和結束', { until: '找到了\n或 範圍空了？', body: ['算出中間的位置', { if: q, yes: low ? dn : up, no: low ? up : dn }] }, { if: '中間就是答案？', yes: ['說在第幾項'], no: ['說「沒有」'] }] }];
      }
      var ra = R('6-3-2', 'A', sid), rb = R('6-3-2', 'B', sid), from = int(ra, 2, 6), nA = int(ra, 11, 17), max = D.pick(rb, [50, 60, 70, 80, 90, 100, 120, 128, 150, 180, 200, 250, 300, 500]);
      var pb = ['sensing.answer', P('data.setvar', '開始位置', 1), P('data.changevar', '次數', 1), P('data.var', '開始位置'), P('data.var', '結束位置'), P('data.var', '猜的數'), P('data.var', '次數'), 'control.repeatuntil', 'control.ifelse', P('op.gt', '', ''), P('op.eq', '', ''),
        P('op.add', '', ''), P('op.sub', '', ''), P('op.div', '', 2), P('op.mathop', '無條件捨去', '')];
      return [
        FLOW({ palette: pal, guide: guide(low ? '要找的比中間小？' : '要找的比中間大？'), starter: give, stage: stage(false, n0, Math.max(40, th.max)), data: { low: low }, judge: function (ps) { return A.bsearch(ps[0], {}); }, steps: [
          { t: '先看給你的程式：範圍是整列，每一圈算出<b>中間的位置</b>。接著決定<b>往哪一半找</b>，在迴圈裡放一個「如果…否則」。', use: ['control.ifelse'], tip: '放在「重複直到」裡面，接在算出中間位置那一塊的下面。', ok: function (H) { return H.wraps(H.main(), 'control.repeatuntil', 'control.ifelse'); } },
          { t: '問什麼？要找的數字，有沒有<b>比中間那一個' + (low ? '小' : '大') + '</b>。', use: [low ? 'op.lt' : 'op.gt', 'sensing.answer', 'list.item', 'data.var'], tip: '「' + (low ? '＜' : '＞') + '」放進六角形格子，左邊放「詢問的答案」，右邊放「已排序資料 的第（位置）項」。', ok: function (H) { return H.all(H.main(), 'control.repeatuntil').some(function (n) { return H.holds(n.children, 'control.ifelse', 'sensing.answer', 'list.item'); }); } },
          { t: low ? '比較小：後面那一半不要了，<b>結束位置</b>移到中間的前面一格。不然就是<b>開始位置</b>移到中間的後面一格。' : '比較大：前面那一半不要了，<b>開始位置</b>移到中間的後面一格。不然就是<b>結束位置</b>移到中間的前面一格。', use: ['data.setvar', 'op.add', 'op.sub', 'data.var'], tip: '兩個空格各放一塊「變數（　）設為」，名稱用下拉選單選。後面一格用加法、前面一格用減法，都是從「位置」算。中間那一個已經比過了，所以要跳過它。', ok: function (H) { return H.all(H.main(), 'control.repeatuntil').some(function (n) { return H.all(n.children, 'control.ifelse').some(function (x) { return H.has(x.children || [], 'data.setvar') && H.has(x.children2 || [], 'data.setvar'); }); }); } },
          { t: '什麼時候停？第一種：<b>中間那一個就是答案</b>。', use: ['op.or', 'op.eq', 'list.item', 'sensing.answer', 'data.var'], tip: '停止條件有兩種，先把「或」放進「重複直到」的六角形格子。一邊放「＝」：「已排序資料 的第（位置）項」＝「詢問的答案」。', ok: function (H) { return H.holds(H.main(), 'control.repeatuntil', 'op.eq', 'list.item'); } },
          { t: '第二種：<b>範圍空了</b>，開始跑到結束的後面去了。', use: ['op.gt', 'data.var'], tip: '「或」的另一邊放「＞」：「開始位置」＞「結束位置」。少了這個，找不到的時候就停不下來。', ok: function (H) { return H.holds(H.main(), 'control.repeatuntil', 'op.or', 'op.gt'); } }
        ], half: { t: '裡面<b>有</b>的數字，機器人都會很快停在它的位置上', at: 4, judge: function (ps) { return A.half('bsearch', ps[0]); } },
          q: '資料已經<b>由小到大</b>排好了。每次只看<b>最中間</b>那一個，就能把一半的資料丟掉。',
          spec: [['資料', th.name.replace(/\d+）/, Math.max(40, th.max) + '）') + '，由小到大'], ['範圍', '第 1 項到最後一項（這次有 ' + n0 + ' 項）'], ['找到了說', '在第幾項'], ['找不到說', '沒有']] }, r0, [], ['看下一個', '從頭再找一次', '開始移到中間', '先把資料排好', '結束移到最後一項', '把中間那個刪掉']),
        { palette: low ? pal : pal.concat([P('op.lt', '', '')]), guide: guide(low ? '答案在前面那一半？' : '答案在後面那一半？'), from: 0, stage: stage(true, nA), data: { desc: true, from: from, low: low }, judge: function (ps) { return A.bsearch(ps[0], { desc: true, from: from }); },
          q: '這次資料是<b>由大到小</b>，而且前面 ' + (from - 1) + ' 項不用找。把你的程式改成新規格：該砍哪一半，會反過來喔。',
          spec: [['資料', '由大到小'], ['範圍', '第 ' + from + ' 項到最後一項（這次有 ' + nA + ' 項）'], ['找到了說', '在第幾項'], ['找不到說', '沒有']] },
        { palette: pb, starter: [[N('events.whenclicked'), N('sensing.ask', ['在心裡想一個數字，偷偷告訴我']), SET('次數', 0), SET('猜的數', 0), SAYS(N('op.join', ['我猜了幾次：', V('次數')]))]], stage: { pace: 260, goWord: '猜' }, data: { max: max }, judge: function (ps) { return A.guess(ps[0], { max: max }); },
          q: '沒有清單了！做一個<b>終極密碼機器人</b>：你心裡想一個 1～' + max + ' 的數字，它每次猜最中間的，猜到之後說出<b>一共猜了幾次</b>。',
          rules: ['猜得到，而且會自己停下來', '每次都猜最中間，把範圍<b>砍掉一半</b>', '說出來的次數，和真的猜的次數一樣'], how: '點機器人開始，輸入你心裡想的數字，看它幾次猜到。',
          spec: [['密碼', '1～' + max + ' 的整數'], ['每次猜', '範圍的最中間'], ['最後說', '一共猜了幾次']] }
      ];
    }
  };

  /* ═══ 第 5、10 關：只拼流程圖（2026-12-25 老師選「加流程圖，不加積木」）═══
     這兩節是觀念導入和總結，不寫程式；拼完接原本的實作體驗。星數不變。 */
  var F611 = { unit: '6-1-1', no: 5, title: '找最矮的人', tasks: function (sid, v) {
    var r = BASE('6-1-1', sid, v), w = D.pick(r, [['最矮', '矮', '身高'], ['最高', '高', '身高'], ['書包最輕', '輕', '書包重量'], ['書包最重', '重', '書包重量']]), n = int(r, 5, 12), last = r() < 0.5, end = D.pick(r, ['', '說出一共比了幾次', '說「找完了」']);
    var who = last ? '最後一個人' : '第一個人', steps = ['先記住' + who, { loop: '❓', done: '每個人都\n比過了？', body: ['請下一個人過來', { if: '比記住的' + w[1] + '？', yes: ['改記住這個人'] }] }, '說出記住的是誰'];
    if (end) steps.push(end);
    return [FLOW({ guide: [{ name: '找' + w[0] + '的人', steps: steps }], q: n + ' 個人排成一排，一次只能<b>兩個人比</b>。要怎麼找出<b>' + w[0] + '</b>的那一個？', spec: [['要找的', w[0] + '的人'], ['比什麼', w[2]], ['有幾個人', n + ' 個'], ['從誰開始', who]].concat(end ? [['最後', end]] : []) },
      r, [], ['把每個人的' + w[2] + '\n加起來', '叫大家重新排隊', '跟旁邊的人\n交換位置', '把記住的忘掉', '請兩個人一起過來', '記住最後來的人'])];
  } };
  var F633 = { unit: '6-3-3', no: 10, title: '選哪一種方法', tasks: function (sid, v) {
    var r = BASE('6-3-3', sid, v), T = D.pick(r, [['找一本書', '書'], ['找一首歌', '歌'], ['找一位同學', '人'], ['找一張照片', '照片'], ['找一個電話號碼', '號碼']]), ready = r() < 0.5, many = r() < 0.5, end = D.pick(r, ['說出在第幾項', '說出比了幾次']);
    var BIN = '每次看正中間，\n砍掉一半', SEQ = '從第一個開始，\n一個一個看', SORT = '先花時間\n把資料排好';
    var no = many ? { if: '以後還要\n查很多次？', yes: [SORT, '排好了，\n也用砍一半的方法'], no: [SEQ] } : { if: '只查這一次？', yes: [SEQ], no: [SORT, '排好了，\n也用砍一半的方法'] };
    var top = ready ? { if: '資料已經\n排好了？', yes: [BIN], no: [no] } : { if: '資料還沒排好？', yes: [no], no: [BIN] };
    return [FLOW({ guide: [{ name: '選一種找法', steps: ['問要找什麼', top, end] }], q: '要在一堆資料裡' + T[0] + '。不同的情況，用<b>不同的方法</b>比較快。把「怎麼選」畫成流程圖。', spec: [['要做的事', T[0]], ['資料排好了', '每次砍掉一半'], ['沒排好，只查一次', '一個一個看'], ['沒排好，要查很多次', '先排好，再砍一半'], ['最後', end]] },
      r, [], ['不管怎樣\n都先排一次', '隨便挑一個看', '把找過的刪掉', '排好以後，\n還是一個一個看', '從最後面\n再找一次', '請別人幫忙找'])];
  } };
  global.FLOWLEVELS = [F611, F633];
  global.PUZZLEKIT = { R: R, P: P, int: int, N: N, V: V, SET: SET, IT: IT, LEN: LEN, SAYS: SAYS, ANS: ANS, some: some, BASE: BASE, FLOW: FLOW };      // 上學期（puzzle-levels1.js）也用
  global.PUZZLELEVELS = [L421, L422, L423, L431, L621, L622, L631, L632];
})(typeof window !== 'undefined' ? window : this);
