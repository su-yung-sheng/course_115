/* =====================================================================
   程式拼圖新制：上學期（11501）十關的題目（2026-12-24）
   ---------------------------------------------------------------------
   老師：「上學期也能改動嗎？」「本學期已結束，改了也是下個年度使用，沒有問題」
         「對於新手來說似乎少了引導」⇒ 每一關基本題都先給一段程式，再一步一步帶著做。
   老師 12-25：「應該都是擷圖後使用側邊欄或開另一分頁」「讓流程圖和基本題也有變化」
     ⇒ 基本題也由學號算：不只換數字，**步驟和先後也不一樣**。
        tasks(學號, 版本)：版本＝拼流程圖時離開過畫面就換一個（0＝第一次看到的）。只有基本題看版本，
        兩題變化題接著基本題改，所以會跟著同一個版本。
   ★ 題目、規格、流程圖、一步一步、先給的程式、判定都從同一組參數（b）產生，改一個地方全部一起變。
   格式和 puzzle-levels.js 一樣（三題：基本題 → 改規格 → 換問題）。判定在 algojudge1.js。
   ===================================================================== */
(function (global) {
  'use strict';
  var K = global.PUZZLEKIT, J = global.ALGOJUDGE1, D = global.DRAWJUDGE, R = K.R, P = K.P, int = K.int, N = K.N, V = K.V, SET = K.SET, IT = K.IT, LEN = K.LEN, SAYS = K.SAYS, some = K.some, B0 = K.BASE, FLOW = K.FLOW, pick = D.pick;
  function FLAG() { return N('events.whenflag'); }
  function CHG(n, x) { return N('data.changevar', [n, x]); }
  function JOIN(a, b) { return N('op.join', [a, b]); }
  function task(o, f, spec) { o.data = spec; o.judge = function (ps) { return f(ps, spec, o.stage); }; return o; }
  function other(r, lo, hi, not) { var x; do { x = int(r, lo, hi); } while (x === not); return x; }
  function yes(r) { return r() < 0.5; }

  /* ═══ 第 1 關 班級置物櫃 ═══
     基本題的版本：放三樣之後，插隊／換掉／拿走／（再放一樣）的先後不一樣 */
  var BOX = '置物櫃', THING = ['書包', '水壺', '外套', '便當', '雨傘', '球拍', '跳繩', '字典'];
  var OP1 = {
    ins: { id: 'list.insert', chip: '插隊', flow: '一樣東西插隊\n（後面的往後推）', say: function (o) { return o[1] + ' 放到第 ' + o[2] + ' 格'; } },
    rep: { id: 'list.replace', chip: '換掉', flow: '把一格換成別的', say: function (o) { return '第 ' + o[1] + ' 格換成 ' + o[2]; } },
    del: { id: 'list.delete', chip: '拿走', flow: '拿走一格\n（後面的往前補）', say: function (o) { return '第 ' + o[1] + ' 格的東西'; } },
    more: { id: 'list.add', chip: '再放一樣', flow: '再放一樣到最後面', say: function (o) { return o[1]; } }
  };
  function run1(add, ops) {
    var a = add.slice();
    ops.forEach(function (o) { if (o[0] === 'ins') a.splice(o[2] - 1, 0, o[1]); else if (o[0] === 'rep') a[o[1] - 1] = o[2]; else if (o[0] === 'del') a.splice(o[1] - 1, 1); else a.push(o[1]); });
    return a;
  }
  /** 照先後次序 seq 出一份規格；每一步都要看得出來有沒有做（插進去、換上去、再放的都還留著） */
  function plan1(r, seq) {
    for (;;) {
      var t = some(r, THING, 6), add = t.slice(0, 3), n = 3, ops = seq.map(function (k) {
        if (k === 'ins') { n++; return ['ins', t[3], int(r, 1, n - 1)]; }
        if (k === 'rep') return ['rep', int(r, 1, n), t[4]];
        if (k === 'del') { n--; return ['del', int(r, 1, n + 1)]; }
        n++; return ['more', t[5]];
      }), out = run1(add, ops);
      if (seq.every(function (k) { return k === 'del' || out.indexOf({ ins: t[3], rep: t[4], more: t[5] }[k]) >= 0; })) return { add: add, ops: ops, want: out };
    }
  }
  var L1 = {
    unit: '2-1-1A', no: 1, title: '班級置物櫃',
    rules: ['最後的置物櫃和題目一樣', '照步驟做：<b>添加、插入、替換、刪除</b>都要用到', '再按一次綠旗，結果也要一樣'],
    how: '按綠旗執行，看看右邊的置物櫃變成什麼樣子。',
    tasks: function (sid, v) {
      var r = B0('2-1-1A', sid, v), ra = R('2-1-1A', 'A', sid), rb = R('2-1-1A', 'B', sid), menus = { 'list.add': { 0: THING }, 'list.insert': { 0: THING }, 'list.replace': { 2: THING } }, stage = { lists: { '置物櫃': { n: 0 } }, pace: 500 };
      var pal = [P('list.add', '書包', BOX), P('list.insert', '書包', BOX, 1), P('list.replace', BOX, 1, '書包'), P('list.delete', BOX, 1)];
      var kinds = ['ins', 'rep', 'del'].concat(yes(r) ? ['more'] : []), seq = some(r, kinds, kinds.length);
      if (seq[0] === 'more') { seq.shift(); seq.push('more'); }                 // 剛放完三樣就再放一樣，等於放四樣，看不出先後
      var base = plan1(r, seq), a; do { a = plan1(ra, seq); } while (a.want.join() === base.want.join());
      function chips(s) { return [['依序放進去', s.add.join('、')]].concat(s.ops.map(function (o) { return [OP1[o[0]].chip, OP1[o[0]].say(o)]; })).map(function (x, i) { return ['①②③④⑤'[i] + ' ' + x[0], x[1]]; }); }
      var g = [{ name: '主程式', steps: ['清空置物櫃', '依序放進三樣東西'].concat(seq.map(function (k) { return OP1[k].flow; })) }];
      function one(s, o) { o.palette = pal; o.menus = menus; o.stage = stage; o.spec = chips(s); return task(o, J.locker, { init: [], want: s.want, need: ['list.add', 'list.insert', 'list.replace', 'list.delete'], plan: s }); }
      var ST = {
        ins: { t: '有一樣東西要<b>插隊</b>，後面的東西會自己往後推。', use: ['list.insert'], tip: '用「插入」，接在下面，再填要放到第幾格。', ok: function (H) { return H.has(H.main(), 'list.insert'); } },
        rep: { t: '把一格<b>換成別的東西</b>，其他的都不動。', use: ['list.replace'], tip: '用「替換」。先執行看看，現在每一格是什麼，再數要換第幾格。', ok: function (H) { return H.has(H.main(), 'list.replace'); } },
        del: { t: '<b>拿走一格</b>，後面的東西會往前補。', use: ['list.delete'], tip: '用「刪除」，填第幾格。', ok: function (H) { return H.has(H.main(), 'list.delete'); } },
        more: { t: '<b>再放一樣</b>到最後面。', use: ['list.add'], tip: '一樣用「添加」，它永遠放在最後面。', ok: function (H) { return H.all(H.main(), 'list.add').length >= 4; } }
      };
      /* 變化題②：從一排東西變成另一排，最多三步 */
      var init = some(rb, THING, 5), left = THING.filter(function (x) { return init.indexOf(x) < 0; }), want = init.slice(), dl = int(rb, 1, 3), at = int(rb, 4, 5), rp = int(rb, 1, 3);
      want.splice(dl - 1, 1); want.splice(at - 1, 0, left[0]); if (rp === at) rp = 1; want[rp - 1] = left[1];
      return [
        FLOW(one(base, { guide: g, starter: [[FLAG(), N('list.deleteall', [BOX])]], q: '清單就像一排置物櫃，每一格都有編號。<b>照順序</b>做下面的步驟，把置物櫃整理好。', steps: [
          { t: '先看給你的兩塊：按綠旗，先把置物櫃<b>清空</b>。接著把三樣東西<b>一個一個放進去</b>。', use: ['list.add'], tip: '「添加」會放在最後面的空格。拖三塊，接在下面，東西用下拉選單選。放好了按 ▶ 執行看看。', ok: function (H) { return H.all(H.main(), 'list.add').length >= 3; } }
        ].concat(seq.map(function (k) { return ST[k]; })) }), r, [], ['再清空一次置物櫃', '把東西從大排到小', '把每一格都換掉', '拿走全部的東西', '把第一格\n搬到最後面', '說出每一格的東西']),
        one(a, { guide: g, from: 0, q: '東西和格子都換了！把你的程式改成新規格。' }),
        task({ palette: pal, menus: menus, starter: [[FLAG()]], stage: { lists: { '置物櫃': { data: init } }, pace: 500 }, q: '置物櫃裡已經有東西了。<b>最多用三塊積木</b>，把它變成下面的樣子。', spec: [['現在', init.join('、')], ['要變成', want.join('、')], ['最多', '3 塊']],
          rules: ['最後的置物櫃和題目一樣', '最多用 <b>3</b> 塊清單積木', '再按一次綠旗，結果也要一樣'] }, J.locker, { init: init, want: want, max: 3, ops: [['list.delete', dl], ['list.insert', left[0], at], ['list.replace', rp, left[1]]] })
      ];
    }
  };

  /* ═══ 第 2 關 集合點名 ═══
     基本題的版本：在名單裡→說完要不要刪掉；不在名單裡→說完要不要加進去；最後要不要說名單有幾個人 */
  var KID = ['小安', '阿傑', '小柔', '小宇軒', '阿晴', '阿哲', '小晴', '阿凱'], ASK2 = ['你要找誰？', '誰來了？', '輸入一個名字：'], NO2 = ['不在名單裡', '沒有這個人', '找不到這個人'];
  var L2 = {
    unit: '2-1-1B', no: 2, title: '集合點名',
    rules: ['在名單裡：說出他在<b>第幾項</b>', '不在名單裡：照題目做', '換一份名單、問別的名字，也都要對'],
    how: '按綠旗，輸入一個名字。名單裡有的、沒有的都試試看。名單可以自己改。',
    tasks: function (sid, v) {
      var r = B0('2-1-1B', sid, v), ra = R('2-1-1B', 'A', sid), rb = R('2-1-1B', 'B', sid), M = '名單';
      var k = int(r, 0, 3), take = k === 1 || k === 3, add = k > 1, no = pick(r, NO2), ask = pick(r, ASK2), tell = yes(r), at = add ? int(ra, 1, 4) : int(ra, 0, 4);
      var pal = ['control.ifelse', P('list.contains', M, ''), P('list.indexof', '', M), 'sensing.answer', P('op.join', '在第幾項：', ''), P('looks.sayfor', no, 2), P('looks.sayfor', '', 2)];
      var stage = { lists: { '名單': { data: some(r, KID, 5) } }, pace: 400 };
      var L6n = some(rb, KID, 6), sub = KID.filter(function (x) { return L6n.indexOf(x) < 0; })[int(rb, 0, 1)], kind = int(rb, 0, 4), mv = int(rb, 1, 3), st2 = { lists: { '名單': { data: L6n } }, pace: 400 };
      var p2 = ['control.ifelse', P('list.contains', M, ''), P('list.indexof', '', M), 'sensing.answer', P('looks.sayfor', '沒有這個人', 2), P('looks.sayfor', '', 2)];
      var last = kind < 2
        ? task({ palette: p2.concat([P('list.replace', M, 1, sub), P('op.join', '在第幾項：', '')]), stage: st2, starter: [[FLAG(), N('sensing.ask', ['誰要換人？'])]], rules: ['只換掉那一個人，其他人的位置不變', '說出換的是<b>第幾項</b>', '輸入不在名單裡的人，說沒有，名單也不能變'],
          q: '換一個問題：有人請假，要<b>換「' + sub + '」上場</b>。輸入請假的人，在名單裡把他換掉，再說出是第幾項。', spec: [['在名單裡', '換成' + sub + '，說出第幾項'], ['不在名單裡', '說「沒有這個人」']] }, J.roll, { swap: sub })
        : kind < 4 ? task({ palette: p2.concat([P('list.delete', M, 1), P('list.insert', '', M, 1), P('op.join', '在第幾項：', '')]), stage: st2, starter: [[FLAG(), N('sensing.ask', ['誰要插隊？'])]], rules: ['那個人搬到<b>第 ' + mv + ' 項</b>，其他人的先後不變', '說出他<b>本來</b>在第幾項', '輸入不在名單裡的人，說沒有，名單也不能變'],
          q: '換一個問題：有人可以<b>插隊到第 ' + mv + ' 項</b>。輸入名字，說出他本來在第幾項，再把他搬過去。', spec: [['在名單裡', '說出本來在第幾項，搬到第 ' + mv + ' 項'], ['不在名單裡', '說「沒有這個人」']] }, J.roll, { move: mv })
        : task({ palette: p2.concat([P('list.delete', M, 1), P('list.length', M), P('op.join', '剩下幾個人：', '')]), stage: st2, starter: [[FLAG(), N('sensing.ask', ['誰要取消報名？'])]], rules: ['名單裡只少了那一個人', '說出<b>剩下幾個人</b>', '輸入不在名單裡的人，說沒有，名單也不能變'],
          q: '換一個問題：有人要<b>取消報名</b>。輸入名字，把他從名單拿掉，再說出剩下幾個人。', spec: [['在名單裡', '刪掉他，說出剩下幾個人'], ['不在名單裡', '說「沒有這個人」']] }, J.roll, { cancel: true });
      var SAYNO = '說「' + no + '」', SAYAT = '說出在第幾項', DEL = '把他從名單刪掉', ADD = '把他加進名單', CNT = '說出名單有幾個人', more = tell ? [['最後', '說出名單有幾個人']] : [];
      function g(y, n) { return [{ name: '主程式', steps: ['問一個名字', { if: '名單裡有他？', yes: y, no: n }].concat(tell ? [CNT] : []) }]; }
      var steps = [
        { t: '先看給你的程式：機器人會問一個名字。接著要<b>分成兩種情況</b>，放一個「如果…否則」。', use: ['control.ifelse'], tip: '接在「詢問」的下面。上面那格放「有」的時候要做的事，下面那格放「沒有」的時候。', ok: function (H) { return H.has(H.main(), 'control.ifelse'); } },
        { t: '問什麼？<b>名單裡有沒有這個人</b>。', use: ['list.contains', 'sensing.answer'], tip: '「清單 名單 包含（　）？」放進六角形格子，空格裡放「詢問的答案」，就是剛剛輸入的名字。', ok: function (H) { return H.holds(H.main(), 'control.ifelse', 'list.contains', 'sensing.answer'); } },
        { t: '沒有的話，說<b>「' + no + '」</b>' + (add ? '，再把他<b>加進名單</b>' : '') + '。', use: ['looks.sayfor'].concat(add ? ['list.add', 'sensing.answer'] : []), tip: '放在「否則」下面那一格。' + (add ? '「添加」的空格放「詢問的答案」。' : ''), ok: function (H) { return H.all(H.main(), 'control.ifelse').some(function (n) { return H.has(n.children2 || [], 'looks.sayfor') && (!add || H.has(n.children2 || [], 'list.add')); }); } },
        { t: '有的話，說出他在<b>第幾項</b>。', use: ['looks.sayfor', 'op.join', 'list.indexof', 'sensing.answer'], tip: '空白的「說出」放在上面那一格。「字串組合」放進去，左邊已經寫好字，右邊放「（　）在 名單 裡的項目編號」，再把「詢問的答案」放進空格。', ok: function (H) { return H.holds(H.main(), 'looks.sayfor', 'list.indexof', 'sensing.answer'); } }
      ];
      if (take) steps.push({ t: '說完以後，把他<b>從名單刪掉</b>。', use: ['list.delete', 'list.indexof', 'sensing.answer'], tip: '接在「說出」的下面。要刪第幾項？一樣用「項目編號」去找。想一想：先刪掉再說，會怎樣？', ok: function (H) { return H.all(H.main(), 'control.ifelse').some(function (n) { return H.has(n.children || [], 'list.delete'); }); } });
      if (tell) steps.push({ t: '不管有沒有，最後都要說出<b>名單有幾個人</b>。', use: ['looks.sayfor', 'list.length'], tip: '放在「如果…否則」的<b>下面</b>，不是裡面。空格放「清單 名單 的長度」。', ok: function (H) { return H.main().some(function (n) { return H.holds(n.id === 'looks.sayfor' ? [n] : [], 'looks.sayfor', 'list.length'); }); } });
      return [
        FLOW(task({ palette: pal.concat(take ? [P('list.delete', M, 1)] : [], add ? [P('list.add', '', M)] : [], tell ? [P('list.length', M)] : []), stage: stage, guide: g([SAYAT].concat(take ? [DEL] : []), [SAYNO].concat(add ? [ADD] : [])), starter: [[FLAG(), N('sensing.ask', [ask])]],
          q: '做一個點名機器人：問一個名字，回答他<b>在不在名單裡、在第幾項</b>。' + (take ? '點到的人就從名單刪掉。' : '') + (add ? '名單裡沒有的人，要幫他補上去。' : ''),
          spec: [['在名單裡', '說出第幾項' + (take ? '，再刪掉他' : '')], ['不在名單裡', '說「' + no + '」' + (add ? '，再把他加到最後面' : '')]].concat(more), steps: steps }, J.roll, { miss: 'say', take: take, add: add, no: no, tell: tell }),
          r, [[SAYNO, ADD]], [ADD, DEL, CNT, '把名單全部刪掉', '把他排到第一個', '說出下一個人是誰']),
        task({ palette: pal.slice(0, 5).concat([at ? P('list.insert', '', M, 1) : P('list.add', '', M), P('looks.sayfor', '', 2)]), stage: stage, from: 0, guide: g([SAYAT], [at ? '把他插進\n名單的第 ' + at + ' 項' : '把他加到名單最後面']), q: '規則改了！不在名單裡的人，<b>直接加進名單</b>，不用說話。在名單裡的，只要說出第幾項。', spec: [['在名單裡', '說出第幾項' + (take ? '（不刪掉）' : '')], ['不在名單裡', at ? '插進名單的第 ' + at + ' 項' : '加到名單最後面']].concat(more) }, J.roll, { miss: at || 'end', tell: tell }),
        last
      ];
    }
  };

  /* ═══ 第 3 關 演奏小星星 ═══
     基本題的版本：從前面或從後面、每個音一次或兩次、先演奏再走或先走再演奏、最後要不要收尾、一個音幾拍 */
  var TUNE = [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60];
  var L3 = {
    unit: '2-1-2', no: 3, title: '演奏小星星',
    rules: ['每個音都對，順序也對', '不多不少，最後沒有空白', '換一首歌（長短不一樣）也能演奏'],
    how: '按綠旗就會演奏（60 是 Do、62 是 Re、64 是 Mi……）。清單裡的音可以自己改，編一首歌。',
    tasks: function (sid, v) {
      var r = B0('2-1-2', sid, v), ra = R('2-1-2', 'A', sid), rb = R('2-1-2', 'B', sid), S = '音階', from = int(ra, 3, 10), stage = { lists: { '音階': { data: TUNE } }, pointers: { '音階': ['編號'] }, pace: 120 }, st0;
      var back = yes(r), twice = yes(r), pre = yes(r), fin = yes(r), beat = pick(r, [0.25, 0.5, 1]), key = pick(r, [0, 2, 4, 5, 7]), tune = TUNE.map(function (x) { return x + key; }), st = int(rb, 2, 5), bk2 = rb() < 0.3, f2 = bk2 ? 1 : int(rb, 1, 5), d1 = back ? -1 : 1;
      var pal = ['control.repeat', P('data.changevar', '編號', 1), V('編號'), P('music.note', '', beat), P('list.item', S, 1), P('list.length', S)];
      st0 = { lists: { '音階': { data: tune } }, pointers: stage.pointers, pace: stage.pace };
      var s0 = back ? pre ? N('op.add', [LEN(S), 1]) : LEN(S) : pre ? 0 : 1, start = [[FLAG(), SET('編號', s0)]];
      var PL = '演奏編號指著的音', TW = '同一個音\n再演奏一次', MV = back ? '編號往前一個' : '編號往下一個', play = twice ? [PL, TW] : [PL], FI = '收尾：再演奏一次\n第一個音', per = (twice ? '連續 2 次，每次 ' : '') + beat + ' 拍', more = fin ? [['收尾', '再演奏一次第 1 個音']] : [];
      var h0 = back ? pre ? '編號先指到\n最後一個音的後面' : '編號指著最後一個音' : pre ? '編號先指到\n第一個音的前面' : '編號指著第一個音';
      function g(a) { return [{ name: '主程式', steps: [a, { loop: '❓', body: pre ? [MV].concat(play) : play.concat([MV]) }].concat(fin ? [FI] : []) }]; }
      var walk = '編號要' + (back ? '<b>往前</b>走一個音' : '<b>指到下一個音</b>'), sPlay = { t: (pre ? '走到以後，<b>演奏這個音</b>' : '先看給你的程式：「編號」' + (back ? '指著最後一個音' : '是 1，指著第一個音') + '。先<b>演奏一個音</b>') + (twice ? '，而且要<b>連續兩次</b>。' : '試試看。'), use: ['music.note', 'list.item', 'data.var'], tip: '「演奏音階」接在下面，第一個空格放「音階 的第（　）項」，再把「編號」放進項數。這樣編號指到哪，就演奏哪個音。' + (twice ? '一樣的再放一塊。' : ''), ok: function (H) { return H.holds(H.main(), 'music.note', 'list.item', 'data.var') && H.all(H.main(), 'music.note').length >= (twice ? 2 : 1); } },
        sMove = { t: pre ? '先看給你的程式：「編號」還沒指到音，停在' + (back ? '最後一個音的後面' : '第一個音的前面') + '。所以要先<b>走一步</b>。' : '演奏完，' + walk + '。', use: ['data.changevar'], tip: '「編號 改變 ' + d1 + '」接在' + (pre ? '「編號 設為」' : '「演奏音階」') + '的下面。' + (back ? '往前走，就是改變 -1。' : '') + (pre ? '先走、再演奏。' : '先演奏、再走。'), ok: function (H) { return H.has(H.main(), 'data.changevar'); } };
      return [
        FLOW(task({ palette: pal, stage: st0, guide: g(h0), starter: start, q: '整首歌的音都放在清單裡。用一個<b>「編號」</b>當手指，一個一個指過去，' + (back ? '<b>從最後一個音倒著演奏</b>回來。' : '把它演奏出來。') + (twice ? '每個音都要<b>連續演奏兩次</b>。' : ''), spec: [['從哪裡開始', back ? '最後一個音' : '第 1 個音'], ['演奏到', back ? '第 1 個音' : '最後一個音'], ['每個音', per]].concat(more), steps: (pre ? [sMove, sPlay] : [sPlay, sMove]).concat([
          { t: '每個音都做一樣的事，用<b>重複</b>包起來。', use: ['control.repeat'], tip: '「重複」包住「演奏」和「編號 改變」。「編號 設為」要留在外面，不然每一圈都回到同一個音。', ok: function (H) { return H.wraps(H.main(), 'control.repeat', 'music.note', 'data.changevar'); } },
          { t: '要重複幾次？讓程式<b>自己知道有幾個音</b>。', use: ['list.length'], tip: '把「清單 音階 的長度」放進「重複（　）次」的空格。換一首歌也不用改。', ok: function (H) { return H.holds(H.main(), 'control.repeat', 'list.length'); } }
        ], fin ? [{ t: '最後<b>收尾</b>：再演奏一次第 1 個音。', use: ['music.note', 'list.item'], tip: '放在重複的<b>下面</b>。這次項數直接填 1。', ok: function (H) { return H.main().some(function (n, i, l) { return n.id === 'music.note' && l.slice(0, i).some(function (m) { return m.id === 'control.repeat'; }); }); } }] : []) }, J.song, { back: back, twice: twice, pre: pre, fin: fin, beat: beat }), r, [[PL, TW]], ['把這個音刪掉', '一直演奏第一個音', back ? '編號往下一個' : '編號往前一個', twice ? '' : TW, '把清單清空', '編號往下兩個', '在後面多加一個音']),
        task({ palette: pal.concat([P('op.sub', '', '')]), stage: st0, from: 0, guide: g(back ? h0 : pre ? '編號先指到\n規定的音的前面' : '編號指著規定的音'), q: back ? '不用全部演奏了：一樣倒著來，<b>演奏到第 ' + from + ' 個音就停</b>。重複幾次要跟著變。' : '前面的不用了，改成<b>從第 ' + from + ' 個音</b>開始，一路演奏到最後。起點變了，重複幾次也要跟著變。', spec: [['從哪裡開始', back ? '最後一個音' : '第 ' + from + ' 個音'], ['演奏到', back ? '第 ' + from + ' 個音' : '最後一個音']].concat([['每個音', per]], more) }, J.song, { from: from, back: back, twice: twice, pre: pre, fin: fin, beat: beat }),
        task({ palette: ['control.repeatuntil', P('data.changevar', '編號', 1), V('編號'), P('music.note', '', 0.5), P('list.item', S, 1)].concat(bk2 ? [P('op.lt', '', '')] : [P('list.length', S), P('op.gt', '', '')]), stage: stage, starter: [[FLAG(), SET('編號', bk2 ? LEN(S) : 1)]], rules: ['演奏的音都對，順序也對', '編號' + (bk2 ? '比 1 小' : '超過清單') + '就停下來，沒有空白', '換一首歌（長短不一樣）也能演奏'],
          q: bk2 ? '倒著跳！從最後一個音開始，<b>每次往前跳 ' + st + ' 個</b>，直到編號比 1 小為止。' : '跳著演奏！從第 ' + f2 + ' 個音開始，<b>每次往後跳 ' + st + ' 個</b>，直到編號超過清單為止。', spec: bk2 ? [['從哪裡開始', '最後一個音'], ['每次', '往前跳 ' + st + ' 個'], ['什麼時候停', '編號比 1 小']] : [['演奏第幾個音', [f2, f2 + st, f2 + 2 * st].join('、') + '……'], ['什麼時候停', '編號超過清單的長度']] }, J.song, { from: f2, step: st, back: bk2 })
      ];
    }
  };

  /* ═══ 第 4 關 計算成績 ═══
     基本題的版本：先加再換人或先換人再加、最後有沒有全班獎勵、說平均／說總分／兩個都說 */
  var L4 = {
    unit: '2-1-3', no: 4, title: '計算成績',
    rules: ['最後說出來的答案是對的', '再執行一次，答案也一樣', '人數變多、變少，也都要對'],
    how: '按綠旗換一組成績，並開始計算。成績可以自己改，拿計算機對答案。',
    tasks: function (sid, v) {
      var r = B0('2-1-3', sid, v), ra = R('2-1-3', 'A', sid), rb = R('2-1-3', 'B', sid), S = '成績', k1 = int(ra, 55, 85), k2 = int(rb, 50, 80), less = yes(rb), stage = { lists: { '成績': { n: 5, min: 40, max: 100, unique: false } }, pointers: { '成績': ['編號'] }, pace: 260 };
      var pre = yes(r), bonus = r() < 0.65 ? int(r, 3, 30) : 0, end0 = pick(r, ['avg', 'sum', 'both']), sum = end0 === 'sum', both = end0 === 'both';
      var pal = ['control.repeat', P('data.changevar', '總分', 1), V('總分'), V('編號'), P('list.item', S, 1), P('list.length', S)], av = N('op.div', [V('總分'), LEN(S)]);
      var AD = '把這個人的成績\n加進總分', NX = '換下一個人', BO = '總分再加 ' + bonus + ' 分\n（全班獎勵）', extra = bonus ? [['全班獎勵', '總分再加 ' + bonus + ' 分']] : [];
      function g(end) { return [{ name: '主程式', steps: [pre ? '總分歸零，先站在\n第一個人的前面' : '總分歸零、\n從第一個人開始', { loop: '❓', body: pre ? [NX, AD] : [AD, NX] }].concat(bonus ? [BO] : [], end) }]; }
      function chg(H, l, name) { return H.all(l, 'data.changevar').some(function (x) { return x.args[0] === name; }); }
      var sAdd = { t: (pre ? '再' : '每一圈') + '把<b>這個人的成績</b>加進總分。', use: ['data.changevar', 'list.item', 'data.var'], tip: '「變數 總分 改變（　）」放在重複裡面，空格放「成績 的第（　）項」，再把「編號」放進項數。', ok: function (H) { return H.wraps(H.main(), 'control.repeat', 'data.changevar') && H.holds(H.main(), 'data.changevar', 'list.item'); } },
        sNext = { t: pre ? '編號是 0，還沒指到人。每一圈先<b>換到下一個人</b>。' : '加完以後，編號<b>換到下一個人</b>。', use: ['data.changevar'], tip: '拖一塊「改變」放在重複裡面' + (pre ? '' : '的最下面') + '，名稱用下拉選單改成「編號」，改變 1。', ok: function (H) { return H.all(H.main(), 'control.repeat').some(function (n) { return chg(H, n.children || [], '編號'); }); } };
      return [
        FLOW(task({ palette: pal, stage: stage, guide: g(sum ? ['說出總分'] : both ? ['說出總分', '說出平均'] : ['說出平均']), starter: [[FLAG(), SET('總分', 0), SET('編號', pre ? 0 : 1)].concat(sum || both ? [SAYS(JOIN('總分：', V('總分')))] : [], sum ? [] : [SAYS(JOIN('平均：', av))])], q: '把清單裡的成績<b>一個一個加起來</b>，' + (bonus ? '再加上全班獎勵，' : '') + (sum ? '最後說出總分。' : both ? '先說總分，再說平均。' : '再算出平均。') + '人數不一定，讓程式自己看。', spec: [['先算', '總分']].concat(extra, [['最後說', sum ? '總分' : (both ? '總分，再說' : '') + '平均（總分 ÷ 人數）']]), steps: [
          { t: '先看給你的程式：總分歸零、編號從 ' + (pre ? 0 : 1) + ' 開始，最後說出' + (sum ? '總分' : both ? '總分和平均' : '平均') + '。中間少了<b>「一個一個加」</b>，放一個「重複」進去。', use: ['control.repeat', 'list.length'], tip: '放在「編號 設為」和「說出」的<b>中間</b>。有幾個人就重複幾次，空格放「清單 成績 的長度」。', ok: function (H) { return H.has(H.main(), 'control.repeat'); } }
        ].concat(pre ? [sNext, sAdd] : [sAdd, sNext], bonus ? [{ t: '全部加完以後，總分再加 <b>' + bonus + '</b> 分的全班獎勵。', use: ['data.changevar'], tip: '「變數 總分 改變 ' + bonus + '」放在重複的<b>下面</b>、「說出」的上面。放在重複裡面，就會每個人都加一次。', ok: function (H) { return H.main().some(function (n) { return n.id === 'data.changevar' && n.args[0] === '總分'; }); } }] : []) }, J.score, { kind: end0, bonus: bonus, pre: pre }),
          r, [], ['總分再歸零一次', '把平均加進總分', '說出最高的成績', '把這個人刪掉', '說出最後一個人\n的成績', sum ? '說出平均' : both ? '' : '說出總分', '回到第一個人']),
        task({ palette: pal.concat(['control.ifelse', P('op.gt', '', ''), P('op.div', '', ''), P('looks.sayfor', '及格', 2), P('looks.sayfor', '不及格', 2)]), stage: stage, from: 0, guide: g([{ if: '平均超過標準？', yes: ['說「及格」'], no: ['說「不及格」'] }]), q: '不用說' + (sum ? '總分' : both ? '總分和平均' : '平均') + '了，改成說<b>「及格」或「不及格」</b>。平均<b>超過 ' + k1 + '</b> 才算及格。', spec: extra.concat([['平均（總分 ÷ 人數）超過 ' + k1, '說「及格」'], ['其他', '說「不及格」']]) }, J.score, { kind: 'pass', line: k1, bonus: bonus, pre: pre }),
        task({ palette: ['control.repeat', 'control.if', P('data.changevar', '編號', 1), V('人數'), V('編號'), P(less ? 'op.lt' : 'op.gt', '', ''), P('list.item', S, 1), P('list.length', S)], stage: stage, starter: [[FLAG(), SET('人數', 0), SET('編號', 1), SAYS(JOIN('有幾個人：', V('人數')))]],
          q: '換一個問題：<b>數一數有幾個人' + (less ? '低於 ' : '超過 ') + k2 + ' 分</b>。一個一個看，符合的才加 1。', spec: [['要數的', (less ? '低於 ' : '超過 ') + k2 + ' 分的人'], ['最後說', '有幾個人']] }, J.score, { kind: 'count', line: k2, less: less })
      ];
    }
  };

  /* ═══ 第 5 關 抽號碼 ═══
     基本題的版本：人數和要抽幾個、有沒有人請假（先拿掉）、最後要不要說剩下幾個人 */
  var L5 = {
    unit: '2-1-4', no: 5, title: '抽號碼',
    rules: ['抽出來的人數對，<b>沒有人被抽到兩次</b>', '沒有抽到空的', '每個人都有機會被抽到'],
    how: '按綠旗開始抽，多按幾次看看。',
    tasks: function (sid, v) {
      var r = B0('2-1-4', sid, v), ra = R('2-1-4', 'A', sid), rb = R('2-1-4', 'B', sid), S = '座號', n0 = int(r, 16, 30), m0 = int(r, 2, 5), n1 = other(ra, 12, 30, n0), m1 = other(ra, 2, 6, m0), n2 = int(rb, 12, 24), m2 = int(rb, 3, 6);
      var skip = yes(r) ? int(r, 3, 9) : 0, tail = yes(r);
      var pal = ['control.repeat', P('data.setvar', '抽到', 1), V('抽到'), P('op.random', 1, 10), P('list.item', S, 1), P('list.length', S), P('looks.sayfor', '', 1), P('list.delete', S, 1)], pt = tail ? [P('op.join', '剩下幾個人：', '')] : [];
      function make(n, more) { return [FLAG()].concat(more || [], [N('list.deleteall', [S]), SET('編號', 1), N('control.repeat', [n], [N('list.add', [V('編號'), S]), CHG('編號', 1)])]); }
      function st(more) { var l = { '座號': { n: 0 } }; if (more) l[more] = { n: 0 }; return { lists: l, pointers: { '座號': ['抽到'] }, pace: 90 }; }
      var g = [{ name: '主程式', steps: ['把座號放進清單'].concat(skip ? ['把 ' + skip + ' 號拿掉\n（今天請假）'] : [], [{ loop: '❓', body: ['隨便抽一個「第幾項」', '說出那一項的號碼', '把那一項刪掉'] }], tail ? ['說出剩下幾個人'] : []) }];
      function chips(n, m) { return [['全班', n + ' 人']].concat(skip ? [['請假', skip + ' 號，不能抽到']] : [], [['要抽', m + ' 個人'], ['抽到以後', '說出號碼，再從清單刪掉']], tail ? [['最後', '說出剩下幾個人']] : []); }
      var steps = [
        { t: '<b>隨便選一個「第幾項」</b>，記在「抽到」裡。', use: ['data.setvar', 'op.random', 'list.length'], tip: '「變數 抽到 設為（　）」接在最下面，空格放「隨機取數（　）到（　）」：從 1 到「清單 座號 的長度」。清單會變短，用長度才不會抽到空的。', ok: function (H) { return H.holds(H.main(), 'data.setvar', 'op.random', 'list.length'); } },
        { t: '<b>說出</b>那一項是幾號。', use: ['looks.sayfor', 'list.item', 'data.var'], tip: '「說出」的空格放「座號 的第（　）項」，再把「抽到」放進項數。抽到的是第幾項，不是號碼。', ok: function (H) { return H.holds(H.main(), 'looks.sayfor', 'list.item'); } },
        { t: '說完就把他<b>從清單刪掉</b>。這三件事<b>重複</b>做，抽到夠了為止。', use: ['list.delete', 'data.var', 'control.repeat'], tip: '「刪除 座號 的第（　）項」，項數一樣放「抽到」。先說再刪，順序反過來會說錯人。再用一個「重複」，把「設為」「說出」「刪除」三塊都包進去。', ok: function (H) { return H.wraps(H.main(), 'control.repeat', 'op.random', 'list.delete'); } }
      ], see = '先看給你的程式：把 1～' + n0 + ' 號放進清單。';
      if (skip) steps.unshift({ t: see + skip + ' 號今天請假，<b>先把他拿掉</b>。', use: ['list.delete'], tip: '「刪除 座號 的第（　）項」接在最下面。這時候 ' + skip + ' 號剛好在第 ' + skip + ' 項。', ok: function (H) { return H.main().some(function (n) { return n.id === 'list.delete'; }); } }); else steps[0].t = see + '接著要抽人：先' + steps[0].t;
      if (tail) steps.push({ t: '全部抽完，說出<b>剩下幾個人</b>。', use: ['looks.sayfor', 'op.join', 'list.length'], tip: '放在剛剛的「重複」<b>下面</b>。清單的長度，就是剩下的人數。', ok: function (H) { return H.main().some(function (n) { return n.id === 'looks.sayfor' && H.holds([n], 'looks.sayfor', 'list.length'); }); } });
      return [
        FLOW(task({ palette: pal.concat(pt), stage: st(), vars: ['抽到', '編號'], guide: g, starter: [make(n0)], q: '班上有 ' + n0 + ' 個人，隨機抽出 ' + m0 + ' 個。<b>抽過的人不能再被抽到</b>。' + (skip ? skip + ' 號今天請假，不能抽到他。' : ''), spec: chips(n0, m0), steps: steps }, J.draw, { n: n0, m: m0, skip: skip, tail: tail }),
          r, [], ['把座號再放一次', '說出抽到「第幾項」', '把清單全部刪掉', tail ? '' : '說出剩下幾個人', '把抽到的人\n放回清單', '每次都抽第一項']),
        task({ palette: pal.concat(pt), stage: st(), vars: ['抽到', '編號'], from: 0, guide: g, q: '換一個班級，人數不一樣，要抽的人也不一樣。只要改兩個地方。', spec: chips(n1, m1) }, J.draw, { n: n1, m: m1, skip: skip, tail: tail }),
        task({ palette: pal.filter(function (p) { return p.id !== 'looks.sayfor'; }).concat([P('list.add', '', '得獎名單')]), stage: st('得獎名單'), vars: ['抽到', '編號'], starter: [make(n2, [N('list.deleteall', ['得獎名單'])])], rules: ['「得獎名單」裡的人數對，沒有重複', '沒有抽到空的', '抽到的人要從座號清單拿掉，每個人都有機會'],
          q: '抽獎時間！抽到的人不用說出來，改成<b>放進「得獎名單」</b>清單。', spec: [['全班', n2 + ' 人'], ['得獎', m2 + ' 個人'], ['放在', '得獎名單']] }, J.draw, { n: n2, m: m2, list: true })
      ];
    }
  };

  /* ═══ 第 6 關 撲克發牌 ═══
     基本題的版本：外面那一圈是花色或是數字、最後要不要加鬼牌、要不要說有幾張 */
  var SU = ['♠', '♥', '♦', '♣'], NU = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var L6 = {
    unit: '2-1-5', no: 6, title: '撲克發牌',
    rules: ['每一張牌都有，而且<b>剛好一張</b>', '沒有不該出現的牌', '花色、數字的種類變多變少，也都要對'],
    how: '按綠旗執行，看看「牌堆」裡有哪些牌。',
    tasks: function (sid, v) {
      var r = B0('2-1-5', sid, v), ra = R('2-1-5', 'A', sid), rb = R('2-1-5', 'B', sid), a = int(ra, 1, 3), from = int(ra, 2, 4), k = int(rb, 2, 6);
      var swap = yes(r), joker = yes(r), tell = yes(r), n0 = int(r, 0, 8), nums = NU.slice(n0, n0 + 5), suits = some(r, SU, 4), OUT = swap ? '數字' : '花色', IN = swap ? '花色' : '數字', un = { '花色': '種', '數字': '個' };
      var stage = { lists: { '花色': { data: suits }, '數字': { data: nums }, '牌堆': { n: 0 } }, pointers: { '花色': ['花色編號'], '數字': ['數字編號'] }, pace: 90 };
      var pal = ['control.repeat', P('data.changevar', IN + '編號', 1), V('花色編號'), V('數字編號'), P('op.join', '', ''), P('list.item', '花色', 1), P('list.length', IN), P('list.add', '', '牌堆')].concat(joker ? [P('list.add', '鬼牌', '牌堆')] : [], tell ? [P('looks.sayfor', '', 2)] : []);
      var NEXT = { '花色': '換下一種花色', '數字': '換下一個數字' }, FULL = { '花色': ['花色有幾種', '每種花色\n都做過了？'], '數字': ['數字有幾個', '每個數字\n都做過了？'] };
      function g(first) { return [{ name: '主程式', steps: ['清空牌堆', { loop: FULL[OUT][0], done: FULL[OUT][1], body: [first, { loop: '❓', body: ['花色和數字合成\n一張牌，放進牌堆', NEXT[IN]] }, NEXT[OUT]] }].concat(joker ? ['放一張鬼牌進去'] : [], tell ? ['說出一共有幾張牌'] : []) }]; }
      var more = (joker ? [['再加', '1 張鬼牌']] : []).concat(tell ? [['最後說', '一共有幾張牌']] : []), rn = int(rb, 0, 8), sz = pick(rb, [[3, 4], [4, 4], [3, 5], [4, 3]]), s2 = some(rb, SU, sz[0]), full = []; s2.forEach(function (s) { NU.slice(rn, rn + sz[1]).forEach(function (m) { full.push(s + m); }); });
      var steps = [
        { t: '先看給你的程式：外面的重複，<b>一次處理一' + un[OUT] + OUT + '</b>。裡面還要再一個「重複」，把每' + un[IN] + IN + '都配一次。', use: ['control.repeat', 'list.length'], tip: '放在「' + IN + '編號 設為 1」和「' + OUT + '編號 改變 1」的<b>中間</b>，空格放「清單 ' + IN + ' 的長度」。', ok: function (H) { return H.wraps(H.main(), 'control.repeat', 'control.repeat'); } },
        { t: '把花色和數字<b>合成一張牌</b>，放進牌堆。', use: ['list.add', 'op.join', 'list.item', 'data.var'], tip: '「添加（　）到 牌堆」放在裡面的重複，空格放「字串組合」。左邊放「花色 的第（花色編號）項」，右邊放「數字 的第（數字編號）項」，清單名稱用下拉選單選。', ok: function (H) { return H.holds(H.main(), 'list.add', 'op.join', 'list.item'); } },
        { t: '配完一張，<b>' + NEXT[IN] + '</b>。', use: ['data.changevar'], tip: '「' + IN + '編號 改變 1」接在「添加」下面，也在裡面的重複。', ok: function (H) { return H.all(H.main(), 'data.changevar').some(function (n) { return n.args[0] === IN + '編號'; }); } }
      ];
      if (joker) steps.push({ t: '全部配完以後，<b>放一張鬼牌</b>進去。', use: ['list.add'], tip: '「添加 鬼牌 到 牌堆」放在最外面那個重複的<b>下面</b>。放在裡面會變成好多張。', ok: function (H) { return H.main().some(function (n) { return n.id === 'list.add'; }); } });
      if (tell) steps.push({ t: '最後說出<b>牌堆一共有幾張</b>。', use: ['looks.sayfor', 'list.length'], tip: '「說出」放在最下面，空格放「清單 牌堆 的長度」，清單名稱用下拉選單選。', ok: function (H) { return H.holds(H.main(), 'looks.sayfor', 'list.length'); } });
      return [
        FLOW(task({ palette: pal, stage: stage, guide: g(IN + '從頭開始'), starter: [[FLAG(), N('list.deleteall', ['牌堆']), SET(OUT + '編號', 1), N('control.repeat', [LEN(OUT)], [SET(IN + '編號', 1), CHG(OUT + '編號', 1)])]], q: '把<b>花色和數字</b>兩張清單，配成一整副牌。每一' + un[OUT] + OUT + '都要配上每一' + un[IN] + IN + '。', spec: [['花色', suits.join(' ')], ['數字', nums.join(' ')], ['放進', '牌堆']].concat(more), steps: steps }, J.deck, { joker: joker, tell: tell, swap: swap }),
          r, [], ['再清空一次牌堆', '把做好的牌刪掉', '花色和數字\n一起換下一個', '把牌堆洗亂', '只放花色進牌堆', joker ? '' : '放一張鬼牌進去', tell ? '' : '說出一共有幾張牌']),
        task({ palette: pal.concat([P('op.sub', '', '')]), stage: stage, from: 0, guide: g(swap ? IN + '從頭開始' : '數字從規定的開始'), q: '玩小牌局！只用<b>前 ' + a + ' 種花色</b>，數字從<b>第 ' + from + ' 個</b>開始，前面的不要。', spec: [['花色', '前 ' + a + ' 種'], ['數字', '從第 ' + from + ' 個到最後一個']].concat(more) }, J.deck, { suits: a, from: from, joker: joker, tell: tell, swap: swap }),
        task({ palette: ['control.repeat', P('data.setvar', '抽到', 1), V('抽到'), P('op.random', 1, 10), P('list.item', '牌堆', 1), P('list.length', '牌堆'), P('list.add', '', '甲'), P('list.delete', '牌堆', 1)], stage: { lists: { '牌堆': { data: full }, '甲': { n: 0 }, '乙': { n: 0 } }, pointers: { '牌堆': ['抽到'] }, pace: 160 }, starter: [[FLAG(), N('list.deleteall', ['甲']), N('list.deleteall', ['乙'])]],
          rules: ['甲、乙的張數都對', '沒有一張牌發兩次，也沒有空白的牌', '每次發的都不一樣，每張牌都有機會'], q: '牌做好了，來發牌！隨機抽牌，<b>輪流發給甲和乙</b>，每人 ' + k + ' 張。', spec: [['牌堆', full.length + ' 張'], ['甲、乙', '各 ' + k + ' 張'], ['發出去的牌', '要從牌堆拿掉']] }, J.dealTwo, { deal: k, cards: full })
      ];
    }
  };

  /* ═══ 遊戲關共用 ═══ */
  function TOUCH(x) { return N('sensing.touching', [x]); }

  /* ═══ 第 7 關 動物點點名 ═══
     基本題的版本：說自己的次數或全部次數、最後多做一個動作（換位置／上下左右走幾點／沒有） */
  var L7 = {
    unit: '2-2-1', no: 7, title: '動物點點名',
    rules: ['每隻動物都<b>只算自己</b>被點幾下', '大家共用的數字也要對', '再按一次綠旗會重新開始'],
    how: '按綠旗開始，再點舞台上的動物。',
    tasks: function (sid, v) {
      var r = B0('2-2-1', sid, v), ra = R('2-2-1', 'A', sid), rb = R('2-2-1', 'B', sid), a = { '小狗': int(ra, 2, 9) }, h = { '小狗': int(rb, 2, 7) }; a['小兔'] = other(ra, 2, 9, a['小狗']); h['小兔'] = other(rb, 2, 7, h['小狗']);
      var all = yes(r), dir = pick(r, ['', 'random', '上', '下', '左', '右']), act = dir.length === 1 ? '上下'.indexOf(dir) >= 0 ? 'y' : 'x' : dir, far = pick(r, [5, 8, 10, 12, 15, 18, 20, 25]), by = '下左'.indexOf(dir) >= 0 && dir ? -far : far, SAY = all ? '全部次數' : '我的次數', say = all ? '全部次數' : '自己的次數';
      function stage(local, tag) { return { game: true, start: { '小狗': { x: -110, y: 0 }, '小兔': { x: 110, y: 0 } }, radius: 16, local: [local], tag: tag }; }
      function sp() { return [{ name: '小狗', icon: '🐶', goal: [] }, { name: '小兔', icon: '🐰', goal: [] }]; }
      var ACT = { random: ['motion.gotorandom', '換到隨便一個位置'], y: [P('motion.changey', 10), '往' + dir + '跳 ' + far + ' 點'], x: [P('motion.changex', 10), '往' + dir + '走 ' + far + ' 點'] }[act], aid = ACT && (ACT[0].id || ACT[0]);
      var pal = [P('data.changevar', '全部次數', 1), P('data.changevar', '我的次數', 1), V('我的次數'), V('全部次數'), 'looks.say'].concat(ACT ? [ACT[0]] : []);
      function g(x) { return [{ name: '每隻動物被點到', steps: [x, '自己的次數 加 1', '說出' + say].concat(ACT ? [ACT[1]] : []) }]; }
      var c = 'events.whenclicked', A1 = '大家共用的次數 加 1';
      function full(H, i, n0) { return H.all(H.main(i), 'data.changevar').some(function (n) { return n.args[0] === n0; }); }
      function said(H, i) { return H.holds(H.main(i), 'looks.say', 'data.var') && (!ACT || H.has(H.main(i), aid)); }
      var extra = ACT ? [['最後', ACT[1]]] : [], three = (ACT ? '四' : '三') + '塊';
      return [
        FLOW(task({ palette: pal, sprites: sp(), stage: stage('我的次數', { name: '我的次數', icon: '👆' }), vars: ['全部次數', '我的次數'], guide: g(A1), starter: [[FLAG(), SET('全部次數', 0), SET('我的次數', 0), N(c)], [FLAG(), SET('我的次數', 0), N(c)]],
          q: '兩隻動物，被點到就說出<b>' + (all ? '大家一共' : '自己') + '</b>被點了幾下' + (ACT ? '，再' + ACT[1] : '') + '。「全部次數」是<b>大家共用一個</b>；「我的次數」是<b>每隻各有一個</b>。', spec: [['全部次數', '點誰都加 1'], ['我的次數', '只算自己'], ['被點到', '說出' + SAY]].concat(extra), steps: [
            { t: '🐶 先看給你的程式：按綠旗歸零。小狗被點到時，<b>全部次數</b>加 1。', use: ['data.changevar'], tip: '接在小狗的「當角色被點擊」下面，選「全部次數」那一塊。', ok: function (H) { return full(H, 0, '全部次數'); } },
            { t: '🐶 <b>自己的</b>次數也加 1，然後說出' + (all ? '<b>全部次數</b>' : '來') + (ACT ? '，最後' + ACT[1] : '') + '。', use: ['data.changevar', 'looks.say', 'data.var'].concat(ACT ? [aid] : []), tip: '接「變數 我的次數 改變 1」，再接「說出（　）」，空格放「' + SAY + '」橢圓。先加再說。' + (by < 0 && act !== 'random' ? '往' + dir + '，數字前面要加負號。' : ''), ok: function (H) { return full(H, 0, '我的次數') && said(H, 0); } },
            { t: '🐰 小兔也要做<b>一樣的事</b>。', use: ['data.changevar', 'looks.say', 'data.var'], tip: '在小兔的「當角色被點擊」下面，再拼一次同樣的' + three + '。名字都叫「我的次數」，但是兩隻各有一個，不會混在一起。', ok: function (H) { return full(H, 1, '全部次數') && full(H, 1, '我的次數') && said(H, 1); } }
          ] }, J.pets, { add: { '小狗': 1, '小兔': 1 }, tell: all ? 'all' : '', act: act, by: by }), r, [[A1, '自己的次數 加 1']], ['大家共用的次數\n變回 0', '說出別隻的次數', '別隻的次數 加 1', '自己的次數\n變回 0', all ? '說出自己的次數' : '說出全部次數', '大家一起躲起來']),
        task({ palette: pal, sprites: sp(), stage: stage('我的次數', { name: '我的次數', icon: '👆' }), vars: ['全部次數', '我的次數'], from: 0, guide: g('分數加上去\n（每隻不一樣）'), q: '「全部次數」改當<b>分數</b>用：點不同的動物，加的分數不一樣。自己的次數還是一次加 1。', spec: [['點 🐶', '分數加 ' + a['小狗']], ['點 🐰', '分數加 ' + a['小兔']], ['被點到', '說出' + (all ? '分數（全部次數）' : SAY)]].concat(extra) }, J.pets, { add: a, tell: all ? 'all' : '', act: act, by: by }),
        task({ palette: [P('data.setvar', '我的血量', 1), P('data.changevar', '我的血量', -1), V('我的血量'), 'control.if', P('op.lt', '', 1), 'looks.hide'], sprites: sp(), stage: stage('我的血量', { name: '我的血量', icon: '❤️' }), vars: ['我的血量'], starter: [[FLAG(), N('looks.show'), N(c)], [FLAG(), N('looks.show'), N(c)]],
          rules: ['一開始的血量對', '點誰，只有<b>誰</b>扣血', '血量變成 0 就不見'], q: '改成打地鼠！每隻動物有<b>自己的血量</b>，被點一下少 1 點，變成 0 就隱藏。', spec: [['🐶 血量', h['小狗'] + ' 點'], ['🐰 血量', h['小兔'] + ' 點'], ['被點到', '少 1 點'], ['變成 0', '隱藏']] }, J.pets, { hp: h })
      ];
    }
  };

  /* ═══ 第 8 關 戰車王 ═══
     基本題的版本：血量和一發扣幾點、打中時多一個反應（喊一聲／往上退／沒有）、打掉有沒有分數 */
  var L8 = {
    unit: '2-2-2', no: 8, title: '戰車王',
    rules: ['打中<b>一發</b>，只扣一次血', '打中哪一輛，只有<b>那一輛</b>扣血', '血量變成 0 就消失'],
    how: '按綠旗開始，← → 移動戰車，空白鍵發射。戰車和子彈的程式已經寫好了，你來寫 👾 敵機。',
    tasks: function (sid, v) {
      var r = B0('2-2-2', sid, v), ra = R('2-2-2', 'A', sid), rb = R('2-2-2', 'B', sid), dm = int(r, 1, 3), n0 = int(r, 2, 4), hit = pick(r, ['', 'say', 'up']), up = pick(r, [4, 6, 8, 10]), cry = pick(r, ['好痛', '唉唷', '被打中了']), p0 = yes(r) ? pick(r, [1, 2, 3, 5]) : 0;
      var hp0 = n0 * dm, hp = other(ra, 2, 5, n0) * dm, pt = pick(ra, [10, 15, 20, 25, 30]), h2 = int(rb, 2, 4) * dm, bk = pick(rb, [12, 15, 18, 20, 25, 30]), say = hit === 'say' ? cry : '';
      var stage = { game: true, start: { '戰車': { x: 0, y: -140 }, '子彈': { x: 0, y: -140, hidden: true }, '敵機': { x: 0, y: 120 } }, radius: 13, local: ['我的血量'], tag: { name: '我的血量', icon: '❤️', who: '敵機' } };
      function key(k) { return N('sensing.keydown', [k]); }
      var TANK = [FLAG(), N('control.forever', [], [N('control.if', [key('右')], [N('motion.changex', [8])]), N('control.if', [key('左')], [N('motion.changex', [-8])])])];
      var SHOT = [FLAG(), N('looks.hide'), N('control.forever', [], [N('control.if', [key('空白')], [N('control.clone'), N('control.wait', [0.4])])]),
        N('control.whenclone'), N('motion.gotosprite', ['戰車']), N('looks.show'), N('control.repeatuntil', [TOUCH('邊緣')], [N('motion.changey', [12])]), N('control.delclone')];
      function sp() { return [{ name: '戰車', icon: '🚜', goal: [], given: TANK }, { name: '子彈', icon: '🔴', goal: [], given: SHOT }, { name: '敵機', icon: '👾', goal: [] }]; }
      function foe(n) { var a = [FLAG(), N('looks.hide'), SET('分數', 0), SET('我的血量', n)]; [-150, 0, 150].forEach(function (x) { a.push(N('motion.goto', [x, 120]), N('control.clone')); }); return a.concat([N('control.whenclone'), N('looks.show')]); }
      var pal = ['control.forever', 'control.if', P('sensing.touching', '子彈'), P('data.changevar', '我的血量', -1), V('我的血量'), P('control.wait', 0.5), P('op.lt', '', 1), 'control.delclone'].concat(say ? [P('looks.say', cry)] : [], hit === 'up' ? [P('motion.changey', 10)] : [], p0 ? [P('data.changevar', '分數', 1)] : []), menus = { 'sensing.touching': { 0: ['子彈', '戰車', '邊緣'] } };
      var SUB = '自己的血量 減 ' + dm, RE = say ? '喊「' + cry + '」' : hit ? '往上退 ' + up + ' 點' : '';
      function g(p) { return [{ name: '👾 每輛敵機', steps: ['現身', { forever: 1, body: [{ if: '碰到子彈？', yes: [SUB].concat(RE ? [RE] : [], ['等一下再檢查\n（不然會一直扣）']) }, { if: '血量用完了？', yes: (p ? ['加 ' + p + ' 分'] : []).concat(['自己消失']) }] }] }]; }
      function one(o, spec) { o.menus = menus; o.sprites = sp(); o.stage = stage; o.vars = ['我的血量', '分數']; spec.dmg = dm; spec.say = say; return task(o, J.tank, spec); }
      function chips(h, p, re) { return [['血量', '每輛 ' + h + ' 點'], ['打中一發', ['扣 ' + dm + ' 點'].concat(re || []).join('，')]].concat(p ? [['打掉一輛', '分數加 ' + p]] : []); }
      var upk = hit === 'up' ? -up : 0;
      return [
        FLOW(one({ palette: pal, guide: g(p0), starter: [[], [], foe(hp0)], q: '三輛敵機，<b>每輛有自己的血量</b>。被子彈打中就扣 ' + dm + ' 點' + (RE ? '、' + RE : '') + '，沒有血了就' + (p0 ? '加分、' : '') + '消失。', spec: [['敵機', '3 輛']].concat(chips(hp0, p0, RE)), steps: [
          { t: '👾 先看給你的程式：產生三輛敵機，每輛 ' + hp0 + ' 點血。敵機出現以後，要<b>一直注意</b>有沒有被打中。', use: ['control.forever', 'control.if', 'sensing.touching'], tip: '「重複無限次」接在「顯示」下面，裡面放「如果」，條件放「碰到 子彈？」。', ok: function (H) { return H.wraps(H.main(2), 'control.forever', 'control.if') && H.holds(H.main(2), 'control.if', 'sensing.touching'); } },
          { t: '👾 被打中，<b>自己的血量</b>少 ' + dm + ' 點' + (RE ? '，再<b>' + RE + '</b>' : '') + '。', use: ['data.changevar'].concat(say ? ['looks.say'] : hit ? ['motion.changey'] : []), tip: '「我的血量 改變 -' + dm + '」放在「如果」裡面。' + (RE ? '下面再接「' + (say ? '說出' : 'y 改變 ' + up) + '」。' : ''), ok: function (H) { return H.wraps(H.main(2), 'control.if', 'data.changevar') && (!RE || H.wraps(H.main(2), 'control.if', say ? 'looks.say' : 'motion.changey')); } },
          { t: '👾 子彈飛過去要一點時間，這段時間會<b>一直扣血</b>。扣完先等一下。', use: ['control.wait'], tip: '「等待 0.5 秒」接在扣血的下面。可以先不放，執行看看會怎樣。', ok: function (H) { return H.wraps(H.main(2), 'control.if', 'control.wait'); } },
          { t: '👾 <b>血量用完</b>，就' + (p0 ? '<b>加 ' + p0 + ' 分</b>、' : '') + '消失。', use: ['control.if', 'op.lt', 'data.var', 'control.delclone'].concat(p0 ? ['data.changevar'] : []), tip: '再放一個「如果」，也在「重複無限次」裡面、第一個「如果」的下面。條件是「我的血量」＜ 1，裡面放「分身刪除」。' + (p0 ? '想一想：消失以後，還能加分嗎？' : ''), ok: function (H) { return H.wraps(H.main(2), 'control.if', 'control.delclone') && H.holds(H.main(2), 'control.if', 'op.lt', 'data.var'); } }
        ] }, { hp: hp0, point: p0, back: upk }), r, [[SUB, RE]], ['全部敵機的血量\n都減 1', '把血量加滿', '把子彈變成兩顆', '躲到戰車後面', '再產生一輛敵機', p0 ? '分數變回 0' : '遊戲結束']),
        one({ palette: pal.concat([P('data.changevar', '分數', 10)]), from: 0, guide: g(pt), q: '敵機的血量變了，而且<b>打掉一輛加 ' + pt + ' 分</b>。想一想：加分要放在「分身刪除」的前面還是後面？', spec: chips(hp, pt, RE) }, { hp: hp, point: pt, back: upk }),
        one({ palette: pal.filter(function (p) { return p.id !== 'motion.changey'; }).concat([P('data.changevar', '分數', 10), 'motion.changey']), from: 1, rules: ['打中一發，扣一次血、<b>往下移動一次</b>', '打中哪一輛，只有那一輛有反應', '血量變成 0 就加分、消失'], q: '敵機變兇了！被打中不但扣血，還會<b>往下逼近 ' + bk + ' 點</b>' + (upk ? '，不再往上退' : '') + '。接著改你剛剛的程式，這次沒有流程圖。', spec: chips(h2, pt, (say ? [RE] : []).concat(['往下 ' + bk + ' 點'])) }, { hp: h2, point: pt, back: bk })
      ];
    }
  };

  /* ═══ 第 9 關 分身機器人 ═══
     基本題的版本：先換編號再產生，或先產生再換編號；編號一次多幾；要不要一個一個出現；要不要等 1 秒才說 */
  var L9 = {
    unit: '2-3-1', no: 9, title: '分身機器人',
    rules: ['分身的數量對，本尊要躲起來', '每個分身的<b>編號都不一樣</b>，也說得出來', '分身不能全部疊在一起'],
    how: '按綠旗執行。「編號」是<b>每個分身各有一個</b>的變數。',
    tasks: function (sid, v) {
      var r = B0('2-3-1', sid, v), ra = R('2-3-1', 'A', sid), rb = R('2-3-1', 'B', sid), n0 = int(r, 4, 8), s0 = pick(r, [1, 1, 2, 3, 5, 10]), post = yes(r), gap = yes(r), wait = yes(r);
      var st = other(ra, 2, 6, s0), f = st * int(ra, 1, 4), n1 = int(ra, 4, 8), n2 = int(rb, 6, 12), least = yes(rb), kp = least ? int(rb, 3, 5) : int(rb, 2, 5);
      var stage = { game: true, start: { '機器人': { x: 0, y: 0 } }, radius: 14, local: ['編號'], tag: { name: '編號', icon: '#' } };
      function sp() { return [{ name: '機器人', icon: '🤖', goal: [] }]; }
      var pal = ['control.repeat', P('data.changevar', '編號', 1), V('編號'), 'control.clone', 'motion.gotorandom', 'looks.show', 'looks.say'].concat(gap || wait ? [P('control.wait', 1)] : []);
      var CL = '產生一個分身\n（帶走現在的編號）', GO = '換到隨便一個位置', SH = '現身', WA = '等 1 秒', GP = '等 0.5 秒\n再做下一個';
      function g(first, s) { var NX = '換下一個編號' + (s > 1 ? '\n（一次多 ' + s + '）' : ''); return [{ name: '本尊', steps: [post ? '躲起來，\n編號從 ' + first + ' 開始' : first === s ? '躲起來，編號歸零' : '躲起來，編號先從\n' + (first - s) + ' 開始', { loop: '❓', body: (post ? [CL, NX] : [NX, CL]).concat(gap ? [GP] : []) }] }, { name: '每個分身', steps: [GO, SH].concat(wait ? [WA] : [], ['說出自己的編號']) }]; }
      function one(o, spec) { o.sprites = sp(); o.stage = stage; o.vars = ['編號']; spec.gap = gap; spec.wait = wait; spec.post = post; return task(o, J.clones, spec); }
      var ids = [], i; for (i = 1; i <= n0; i++) ids.push(i * s0);
      var more = (gap ? [['出現的方式', '每 0.5 秒出現一個']] : []).concat(wait ? [['每個分身', '現身 1 秒以後，說出自己的編號']] : [['每個分身', '說出自己的編號']]);
      return [
        FLOW(one({ palette: pal, guide: g(s0, s0), starter: [[FLAG(), N('looks.hide'), SET('編號', post ? s0 : 0), N('control.whenclone')]], q: '用一個角色變出 ' + n0 + ' 個分身，每個都有<b>自己的編號</b> ' + ids.join('、') + '。' + (gap ? '要<b>一個一個</b>慢慢出現。' : ''), spec: [['分身', n0 + ' 個'], ['編號', ids.join('、')]].concat(more), steps: [
          { t: '先看給你的程式：本尊躲起來，編號是 ' + (post ? s0 : 0) + '。要產生很多分身，放一個<b>「重複」</b>。', use: ['control.repeat'], tip: '接在「編號 設為」的下面。要幾個分身，就重複幾次。', ok: function (H) { return H.has(H.main(), 'control.repeat'); } },
          { t: '每一圈<b>產生一個分身、換一個新編號</b>。誰要在前面？', use: ['data.changevar', 'control.clone'], tip: '兩塊都放在重複裡面，編號一次多 ' + s0 + '。分身會帶走<b>產生那一刻</b>的編號，想一想誰要在前面，第一個分身才會是 ' + s0 + '。', ok: function (H) { return H.wraps(H.main(), 'control.repeat', 'data.changevar', 'control.clone'); } }
        ].concat(gap ? [{ t: '產生完一個，<b>等 0.5 秒</b>再做下一個。', use: ['control.wait'], tip: '「等待」也放在重複裡面的最下面，把秒數改成 0.5。', ok: function (H) { return H.wraps(H.main(), 'control.repeat', 'control.wait'); } }] : [], [
          { t: '分身出來以後，<b>換個位置再現身</b>。', use: ['motion.gotorandom', 'looks.show'], tip: '接在「當分身產生」的下面。本尊是隱藏的，分身一開始也看不到，所以要「顯示」。', ok: function (H) { return H.has(H.main(), 'motion.gotorandom', 'looks.show'); } },
          { t: (wait ? '<b>等 1 秒</b>，' : '最後') + '<b>說出自己的編號</b>。', use: ['looks.say', 'data.var'].concat(wait ? ['control.wait'] : []), tip: '「說出（　）」的空格放「編號」橢圓。', ok: function (H) { return H.holds(H.main(), 'looks.say', 'data.var') && (!wait || H.main().some(function (n) { return n.id === 'control.wait'; })); } }
        ]) }, { n: n0, first: s0, step: s0 }), r, [[GO, SH]], ['編號再歸零一次', '本尊說出編號', '刪掉這個分身', '再產生兩個分身', '回到本尊的位置', gap || wait ? '一直等下去' : WA]),
        one({ palette: pal, from: 0, guide: g(f, st), q: '編號換了！第一個是 ' + f + '，之後<b>每個多 ' + st + '</b>。', spec: [['分身', n1 + ' 個'], ['編號', [f, f + st, f + 2 * st].join('、') + '……']].concat(more) }, { n: n1, first: f, step: st }),
        one({ palette: pal.concat(['control.if', P(least ? 'op.lt' : 'op.gt', '', ''), 'control.delclone']), from: 0, rules: ['編號 ' + kp + (least ? ' 以上' : ' 以內') + '的留下來，其他的消失', '留下來的說出自己的編號', '本尊要躲起來'], q: '產生 ' + n2 + ' 個分身，編號是 1、2、3……。但是<b>編號' + (least ? '小於 ' : '大於 ') + kp + ' 的要馬上消失</b>，只留下' + (least ? '後面' : '前面') + '的。', spec: [['產生', n2 + ' 個分身，編號 1～' + n2], ['編號' + (least ? '小於 ' : '大於 ') + kp, '消失']].concat(more) }, { n: n2, first: 1, step: 1, keep: least ? 0 : kp, least: least ? kp : 0 })
      ];
    }
  };

  /* ═══ 第 10 關 螞蟻搬乳酪 ═══
     基本題的版本：先問「找乳酪」或先問「搬運中」、幾隻和幾分、什麼時候說一句話 */
  var L10 = {
    unit: '2-3-2', no: 10, title: '螞蟻搬乳酪',
    rules: ['搬到乳酪、<b>而且</b>回到蟻穴，才加分', '每一趟只算一次', '每隻螞蟻都記得<b>自己</b>搬到了沒'],
    how: '按綠旗開始，看螞蟻來回搬。「狀態」是<b>每隻螞蟻各有一個</b>的變數。',
    tasks: function (sid, v) {
      var r = B0('2-3-2', sid, v), ra = R('2-3-2', 'A', sid), rb = R('2-3-2', 'B', sid), n0 = int(r, 2, 5), p0 = int(r, 1, 5), inv = yes(r), say = pick(r, ['', 'pick', 'home']), word = say === 'pick' ? pick(r, ['搬到了', '好重喔', '回家囉']) : pick(r, ['到家了', '再來一趟', '搬好了']);
      var n1 = other(ra, 2, 5, n0), p1 = other(ra, 2, 10, p0), tr = int(rb, 2, 5);
      var stage = { game: true, start: { '螞蟻': { x: -170, y: -100 }, '乳酪': { x: 160, y: 90 }, '蟻穴': { x: -170, y: -100 } }, radius: 13, local: ['狀態', '趟數'], tag: { name: '狀態', icon: '', who: '螞蟻' } };
      function sp() { return [{ name: '螞蟻', icon: '🐜', goal: [] }, { name: '乳酪', icon: '🧀', goal: [], given: [] }, { name: '蟻穴', icon: '🕳️', goal: [], given: [] }]; }
      function ST(s) { return N('op.eq', [V('狀態'), s]); }
      var pal = ['control.if', 'op.and', P('sensing.touching', '乳酪'), P('sensing.touching', '蟻穴'), P('op.eq', '', '搬運中'), V('狀態'), P('data.setvar', '狀態', '搬運中'), P('data.setvar', '狀態', '找乳酪'), P('data.changevar', '分數', 1)].concat(say ? [P('looks.say', word)] : []), menus = { 'sensing.touching': { 0: ['乳酪', '蟻穴'] }, 'motion.pointto': { 0: ['乳酪', '蟻穴'] } };
      function to(x) { return [N('motion.pointto', [x])]; }
      function begin(n) {
        return [FLAG(), SET('分數', 0), SET('狀態', '找乳酪'), SET('趟數', 0), N('control.repeat', [n], [N('control.clone'), N('control.wait', [1])]), N('looks.hide'),
          N('control.whenclone'), N('control.forever', [], [N('control.ifelse', [ST(inv ? '搬運中' : '找乳酪')], to(inv ? '蟻穴' : '乳酪'), to(inv ? '乳酪' : '蟻穴')), N('motion.move', [6])])];
      }
      var GC = '朝乳酪走', GH = '朝蟻穴走', M1 = '記住：搬運中', M2 = '記住：找乳酪', W = '說「' + word + '」';
      function g(p) { return [{ name: '🐜 每隻螞蟻', steps: [{ forever: 1, body: [inv ? { if: '正在搬運中？', yes: [GH], no: [GC] } : { if: '還在找乳酪？', yes: [GC], no: [GH] }, { if: '碰到乳酪？', yes: [M1].concat(say === 'pick' ? [W] : []) }, { if: '回到蟻穴\n而且 搬運中？', yes: ['加 ' + p + ' 分', M2].concat(say === 'home' ? [W] : []) }] }] }]; }
      function one(o, spec) { o.menus = menus; o.sprites = sp(); o.stage = stage; o.vars = ['狀態', '分數', '趟數']; spec.say = say; spec.word = word; return task(o, J.ants, spec); }
      var sp1 = '，說「' + word + '」', at1 = ['碰到乳酪', '狀態變成「搬運中」' + (say === 'pick' ? sp1 : '')], h1 = say === 'home' ? sp1 : '';
      function inIf(H, k, id) { return H.all(H.main(0), 'control.if').some(function (n) { return (k ? H.holds([n], 'control.if', 'op.and') : !H.holds([n], 'control.if', 'op.and')) && H.has(n.children || [], id); }); }
      return [
        FLOW(one({ palette: pal, guide: g(p0), starter: [begin(n0), [], []], q: '螞蟻會自己走路了，可是牠<b>不知道自己搬到了沒</b>。用「狀態」幫牠記住，搬回蟻穴才加分。', spec: [['螞蟻', n0 + ' 隻'], at1, ['搬回蟻穴', '加 ' + p0 + ' 分，狀態變回「找乳酪」' + h1]], steps: [
          { t: '先看給你的程式：狀態是' + (inv ? '「搬運中」就朝蟻穴走，不是就朝乳酪走' : '「找乳酪」就朝乳酪走，不是就朝蟻穴走') + '。接著：<b>碰到乳酪</b>的時候，要做一件事。', use: ['control.if', 'sensing.touching'], tip: '「如果」放在「重複無限次」裡面、「移動」的下面，條件放「碰到 乳酪？」。', ok: function (H) { return H.holds(H.main(0), 'control.if', 'sensing.touching'); } },
          { t: '用狀態<b>記住「搬運中」</b>，牠就會自己轉頭回家。' + (say === 'pick' ? '再說「' + word + '」。' : ''), use: ['data.setvar'].concat(say === 'pick' ? ['looks.say'] : []), tip: '「變數 狀態 設為 搬運中」放在剛剛的「如果」裡面。執行看看，螞蟻會走回蟻穴。', ok: function (H) { return H.wraps(H.main(0), 'control.if', 'data.setvar') && (say !== 'pick' || inIf(H, 0, 'looks.say')); } },
          { t: '再問第二件事：<b>回到蟻穴，而且搬運中</b>。', use: ['control.if', 'op.and', 'sensing.touching', 'op.eq', 'data.var'], tip: '再放一個「如果」，接在第一個的下面。條件先放「且」：一邊是「碰到 蟻穴？」，一邊是「狀態 = 搬運中」。只問蟻穴的話，空手站在家裡也會得分。', ok: function (H) { return H.holds(H.main(0), 'control.if', 'op.and', 'op.eq'); } },
          { t: '搬到了！<b>加 ' + p0 + ' 分</b>，再把狀態改回「找乳酪」，讓牠重新出發。' + (say === 'home' ? '別忘了說「' + word + '」。' : ''), use: ['data.changevar', 'data.setvar'].concat(say === 'home' ? ['looks.say'] : []), tip: '都放在第二個「如果」裡面。忘了改回來的話，同一趟會一直加分。', ok: function (H) { return H.all(H.main(0), 'control.if').some(function (n) { return H.has(n.children || [], 'data.changevar', 'data.setvar'); }) && (say !== 'home' || inIf(H, 1, 'looks.say')); } }
        ] }, { n: n0, point: p0 }), r, (say === 'pick' ? [[M1, W]] : []).concat([['加 ' + p0 + ' 分', M2].concat(say === 'home' ? [W] : [])]), ['每走一步就加分', '把乳酪吃掉', '記住：蟻穴在哪裡', '停下來休息', '跟著前面的螞蟻走', '減 1 分', '產生一塊新乳酪']),
        one({ palette: pal, from: 0, guide: g(p1), q: '螞蟻的數量和得分都變了。把你的程式改成新規格。', spec: [['螞蟻', n1 + ' 隻'], at1, ['搬回一趟', '加 ' + p1 + ' 分' + h1]] }, { n: n1, point: p1 }),
        one({ palette: pal.concat([P('data.changevar', '趟數', 1), V('趟數'), P('op.gt', '', ''), 'control.delclone']), from: 1, rules: ['每隻<b>剛好搬 ' + tr + ' 趟</b>就消失', '分數和趟數對得起來', '別隻還沒搬完，不能跟著消失'], q: '螞蟻會累！每隻<b>搬完 ' + tr + ' 趟就回家休息</b>（消失）。「趟數」也是每隻各有一個。接著改你剛剛的程式。', spec: [['螞蟻', n1 + ' 隻'], ['搬回一趟', '加 ' + p1 + ' 分' + h1], ['搬滿 ' + tr + ' 趟', '消失']] }, { n: n1, point: p1, trips: tr })
      ];
    }
  };

  global.PUZZLELEVELS1 = [L1, L2, L3, L4, L5, L6, L7, L8, L9, L10];
})(typeof window !== 'undefined' ? window : this);
