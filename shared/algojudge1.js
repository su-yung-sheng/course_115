/* =====================================================================
   上學期（11501）十關的判定（2026-12-24 新制試做；只有 shared/puzzle-trial.html 在用）
   ---------------------------------------------------------------------
   和 algojudge.js 同一個執行引擎、同一個原則：
     看跑出來的結果；用很多組資料試；訊息只說發生了什麼事，不說該放哪一塊。
   ⚠️ 正式上線前，後端要有同一套 Python 版。
   ===================================================================== */
(function (global) {
  'use strict';
  var A = global.ALGOJUDGE, X = A._, no = X.no, yes = X.yes, some = X.some, show = X.show, FLAG = { hat: 'events.whenflag' };
  function lists(o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = o[k].slice(); }); return r; }
  function start(ps) { return X.scripts(ps[0], 'events.whenflag').length ? null : no('hat', '按綠旗沒有反應 —— 程式還沒有開頭。'); }
  /** 跑一次；o：{ lists, vars, answer, rand } */
  function go(program, o) {
    var w = A.world({ lists: lists(o.lists || {}), vars: o.vars || {}, answer: o.answer });
    w.rand = o.rand || X.rng('a1');
    w.err = A.exec(program, w, FLAG);
    return w;
  }
  function stuck(w, head, ls) {
    if (w.err === 'loop') return no('loop', head + '程式停不下來。', ls);
    return w.err ? X.basic(w.err) : null;
  }
  function last(w) { return w.says.length ? w.says[w.says.length - 1] : null; }
  function has(t, n) { return (String(t).match(/-?\d+(\.\d+)?/g) || []).some(function (x) { return Math.abs(Number(x) - n) < 0.006; }); }
  function nos(t) { return /不在|沒有|找不到/.test(t); }

  /* ═══ 1 班級置物櫃 ═══ spec { init, want, need:[id…], max } */
  var OPN = { 'list.add': '添加', 'list.insert': '插入', 'list.replace': '替換', 'list.delete': '刪除' };
  function locker(ps, spec) {
    var e = start(ps); if (e) return e;
    for (var k = 0; k < 2; k++) {                                       // 第二次：櫃子裡還留著上一次的東西
      var w = go(ps[0], { lists: { '置物櫃': k && !spec.init.length ? spec.want : spec.init } }), out = w.lists['置物櫃'], b = stuck(w, ''); if (b) return b;
      if (out.join() === spec.want.join()) continue;
      if (k) return no('again', '第一次對了，可是再按一次綠旗，置物櫃變成「' + show(out) + '」。開始之前要先清空。');
      if (!out.length) return no('none', '跑完以後，置物櫃是空的。');
      if (out.length !== spec.want.length) return no('count', '置物櫃裡有 ' + out.length + ' 樣東西：' + show(out) + '。最後應該要有 ' + spec.want.length + ' 樣。');
      for (var i = 0; i < out.length; i++) if (out[i] !== spec.want[i]) return no('item', '第 ' + (i + 1) + ' 格是「' + out[i] + '」，應該是「' + spec.want[i] + '」。現在的置物櫃：' + show(out) + '。');
    }
    var n = X.countOf(ps[0], function (x) { return x.id in OPN; });
    if (spec.max && n > spec.max) return no('many', '結果是對的！但用了 ' + n + ' 個步驟，其實 ' + spec.max + ' 個就夠了。');
    var miss = (spec.need || []).filter(function (id) { return !X.countOf(ps[0], function (x) { return x.id === id; }); });
    if (miss.length) return no('need', '結果是對的！但沒有照步驟做：還沒有用到「' + miss.map(function (m) { return OPN[m]; }).join('、') + '」。');
    return yes();
  }

  /* ═══ 2 集合點名 ═══ spec { miss:'say'|'end'|位置, cancel, swap:'換成誰', take:說完刪掉, add:說完加到最後, move:移到第幾項, tell:最後說名單有幾個人 } */
  var NAMES = ['小安', '阿傑', '小柔', '小宇軒', '阿晴', '阿哲', '小晴', '阿凱', '小恩', '小宇'];
  function roll(ps, spec) {
    var e = start(ps); if (e) return e;
    if (!X.asks(ps[0], 'events.whenflag')) return no('noask', '機器人還沒有問名字。');
    var r = X.rng('roll' + JSON.stringify(spec));
    for (var i = 0; i < 36; i++) {
      var pool = NAMES.slice(), L = []; if (spec.swap) pool.splice(pool.indexOf(spec.swap), 1); while (L.length < 4 + i % 4) L.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
      var who = i % 3 === 2 ? pool[Math.floor(r() * pool.length)] : L[i % 2 ? L.length - 1 : Math.floor(r() * L.length)], at = L.indexOf(who) + 1;
      var w = go(ps[0], { lists: { '名單': L }, answer: who }), out = w.lists['名單'], head = '名單是 ' + show(L) + '，問「' + who + '」：', ls = { '名單': L }, b = stuck(w, head, ls); if (b) return b;
      var t = last(w), want = L.slice(), total = null; if (spec.tell) { total = t; t = w.says.length > 1 ? w.says[w.says.length - 2] : null; if (total == null) return no('tell', head + '最後要說出名單有幾個人，程式什麼都沒說。', ls); if (!has(total, out.length)) return no('tell', head + '最後名單有 ' + out.length + ' 個人，程式最後卻說「' + total + '」。', ls); }
      if (spec.cancel || spec.take && at) { if (at) want.splice(at - 1, 1); }
      else if (spec.move) { if (at) { want.splice(at - 1, 1); want.splice(spec.move - 1, 0, who); } }
      else if (spec.swap) { if (at) want[at - 1] = spec.swap; }
      else if (!at && (spec.miss === 'end' || spec.add)) want.push(who);
      else if (!at && spec.miss > 0) want.splice(spec.miss - 1, 0, who);
      if (out.join() !== want.join()) return no('list', head + '跑完以後，名單變成 ' + show(out) + '，應該是 ' + show(want) + '。', ls);
      if (at && t == null) return no('silent', head + '他在名單裡，程式卻什麼都沒說。', ls);
      if (at && nos(t)) return no('missed', head + '他明明在名單裡，程式卻說「' + t + '」。', ls);
      if (at && !has(t, spec.cancel ? want.length : at)) return no('pos', head + (spec.cancel ? '取消以後剩 ' + want.length + ' 個人' : '他在第 ' + at + ' 項') + '，程式卻說「' + t + '」。', ls);
      var talk = spec.tell ? w.says.slice(0, -1) : w.says, odd = talk.filter(function (x) { return !nos(x) && /\d/.test(x); })[0];
      if (!at && (spec.miss === 'say' || spec.swap || spec.move) && odd != null) return no('both', head + '他不在名單裡，可是程式也說了「' + odd + '」。', ls);
      if (at && w.says.some(nos)) return no('both', head + '他在第 ' + at + ' 項，可是程式也說了「' + w.says.filter(nos)[0] + '」。', ls);
      if (!at && (spec.miss === 'say' || spec.cancel || spec.swap || spec.move) && (t == null || !nos(t))) return no('ghost', head + '他不在名單裡，程式' + (t == null ? '什麼都沒說。' : '卻說「' + t + '」。'), ls);
    }
    return yes();
  }

  /* ═══ 3 演奏小星星 ═══ spec { from, step, back:從最後一個往前, twice:每個音連續兩次, fin:最後再演奏一次第一個音, beat:幾拍 } */
  function song(ps, spec) {
    var e = start(ps); if (e) return e;
    var r = X.rng('song'), from = spec.from || 1, st = spec.step || 1, vars = {};
    for (var i = 0; i < 14; i++) {
      var n = i ? Math.max(from + 1, 4 + i % 9) : 14, L = i ? [] : [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60]; while (L.length < n) L.push(X.int(r, 60, 76));
      var want = [], q; for (q = spec.back ? n : from; spec.back ? q >= from : q <= n; q += spec.back ? -st : st) { want.push(L[q - 1]); if (spec.twice) want.push(L[q - 1]); } if (spec.fin) want.push(L[0]);
      var w = go(ps[0], { lists: { '音階': L }, vars: vars }), ls = { '音階': L }, head = '清單有 ' + n + ' 個音：', b = stuck(w, head, ls); if (b) return b;
      var got = w.notes; vars = w.vars;
      if (got.join() === want.join()) { var bt = (w.beats || []).filter(function (x) { return x !== (spec.beat || 0.5); })[0]; if (bt != null) return no('beat', '音都對了！不過每個音要 ' + (spec.beat || 0.5) + ' 拍，程式裡有 ' + bt + ' 拍的。', ls); continue; }
      if (!got.length) return no('none', '跑完了，一個音都沒有演奏。', ls);
      if (got.length > 1 && got.every(function (x) { return x === got[0]; }) && !want.every(function (x) { return x === want[0]; })) return no('same', head + '一直是同一個音（' + got[0] + '）。', ls);
      if (got[0] !== want[0]) return no('first', head + '第一個音應該是 ' + want[0] + '，程式先演奏了 ' + (got[0] || '空白') + '。', ls);
      if (got.length < want.length) return no('short', head + '應該演奏 ' + want.length + ' 個音，只演奏了 ' + got.length + ' 個。', ls);
      if (got.length > want.length) return no('long1', head + '應該演奏 ' + want.length + ' 個音，卻演奏了 ' + got.length + ' 個，後面多的沒有聲音。', ls);
      for (var k = 0; k < want.length; k++) if (got[k] !== want[k]) return no('wrong', head + '第 ' + (k + 1) + ' 次演奏的是 ' + (got[k] || '空白') + '，應該是 ' + want[k] + '。', ls);
    }
    return yes();
  }

  /* ═══ 4 計算成績 ═══ spec { kind:'avg'|'sum'|'both'|'pass'|'count', line, bonus:總分另外加幾分, less:數低於標準的 } */
  function score(ps, spec) {
    var e = start(ps); if (e) return e;
    var r = X.rng('score' + JSON.stringify(spec)), vars = {}, K = spec.line;
    for (var i = 0; i < 30; i++) {
      var n = 3 + i % 6, L = [], k; for (k = 0; k < n; k++) L.push(X.int(r, 30, 100));
      if (K && i % 4 === 1) for (k = 0; k < n; k++) L[k] = K;             // 剛好等於標準
      if (K && i % 4 === 2) L[n - 1] = spec.less ? K - 1 : K + 1;
      var sum = L.reduce(function (a, b) { return a + b; }, spec.bonus || 0), w = go(ps[0], { lists: { '成績': L }, vars: vars }), ls = { '成績': L }, head = '成績是 ' + show(L) + '：', b = stuck(w, head, ls); if (b) return b;
      var t = last(w); vars = w.vars;
      if (t == null) return no('silent', head + '程式跑完，什麼都沒說。', ls);
      if (spec.kind === 'both' && (w.says.length < 2 || !has(w.says[w.says.length - 2], sum))) return no('sum', head + (spec.bonus ? '加上獎勵以後，' : '') + '總分是 ' + sum + '，要先說總分、再說平均。程式說的是「' + w.says.join('」「') + '」。', ls);
      if ((spec.kind === 'avg' || spec.kind === 'both') && !has(t, sum / n) && !has(t, Math.round(sum / n * 10) / 10)) return no('avg', head + (spec.bonus ? '加上獎勵以後，' : '') + '平均是 ' + Math.round(sum / n * 100) / 100 + '，程式卻說「' + t + '」。', ls);
      if (spec.kind === 'sum' && !has(t, sum)) return no('sum', head + (spec.bonus ? '加上獎勵以後，' : '') + '總分是 ' + sum + '，程式卻說「' + t + '」。', ls);
      if (spec.kind === 'pass') { var ok = sum / n > K, sayNo = /不及格/.test(t), sayYes = !sayNo && /及格/.test(t); if (!sayNo && !sayYes) return no('word', head + '最後要說「及格」或「不及格」，程式說的是「' + t + '」。', ls); if (ok !== sayYes) return no('pass', head + '平均是 ' + Math.round(sum / n * 100) / 100 + '，' + (ok ? '超過' : '沒有超過') + ' ' + K + '，程式卻說「' + t + '」。', ls); }
      if (spec.kind === 'count') { var c = L.filter(function (x) { return spec.less ? x < K : x > K; }).length; if (!has(t, c)) return no('count', head + (spec.less ? '低於 ' : '超過 ') + K + ' 分的有 ' + c + ' 人，程式卻說「' + t + '」。', ls); }
    }
    return yes();
  }

  /* 抽籤用的亂數：先試「每次都抽第一個」「每次都抽最後一個」，再試真的亂抽 */
  function rolls(k, key) { return k === 0 ? function () { return 0; } : k === 1 ? function () { return 0.9999; } : X.rng(key + k); }

  /* ═══ 5 抽號碼 ═══ spec { n, m, list, skip, tail }（list＝抽到的放進「得獎名單」；skip＝這一號請假；tail＝最後說出剩下幾個人） */
  function draw(ps, spec) {
    var e = start(ps); if (e) return e;
    for (var k = 0; k < 30; k++) {
      var w = go(ps[0], { lists: { '座號': k ? [5, 5] : [], '得獎名單': k ? [9] : [] }, rand: rolls(k, 'draw') }), b = stuck(w, ''); if (b) return b;
      var talk = w.says.slice(), rest = w.lists['座號'].length;
      if (spec.tail) { if (talk.length === spec.m) return no('notail', '抽完以後，還沒有說出剩下幾個人。'); var end = talk.pop(); if (talk.length === spec.m && !has(end, rest)) return no('tail', '最後座號清單剩 ' + rest + ' 個人，程式卻說「' + end + '」。'); }
      var got = (spec.list ? w.lists['得獎名單'] : talk).map(function (x) { var m = String(x).match(/\d+/); return m ? Number(m[0]) : 0; }), what = spec.list ? '得獎名單是 ' : '說出的是 ';
      if (!got.length) return no('none', spec.list ? '跑完以後，得獎名單是空的。' : '跑完了，沒有說出任何號碼。');
      if (got.some(function (x) { return x < 1 || x > spec.n; })) return no('blank', what + got.map(function (x) { return x || '（空白）'; }).join('、') + '：有一次抽到空的，那一項已經沒有人了。');
      if (got.length !== spec.m) return no('count', what + show(got) + '，一共 ' + got.length + ' 個，要抽 ' + spec.m + ' 個。');
      if (got.some(function (x, i) { return got.indexOf(x) !== i; })) return no('dup', what + show(got) + '：有人被抽到兩次。');
      if (spec.skip && (got.indexOf(spec.skip) >= 0 || w.lists['座號'].map(Number).indexOf(spec.skip) >= 0)) return no('skip', spec.skip + ' 號今天請假，要先從清單拿掉，不能抽到他。');
      var keep = spec.n - spec.m - (spec.skip ? 1 : 0);
      if (rest !== keep) return no('left', '抽完以後，座號清單剩 ' + rest + ' 項，應該剩 ' + keep + ' 項。抽到的人要從清單拿掉。');
      if (got.some(function (x) { return w.lists['座號'].map(Number).indexOf(x) >= 0; })) return no('wrongone', what + show(got) + '，可是從清單拿掉的是別人。');
      if (k === 1 && got[0] !== spec.n) return no('unfair', '最後面的人永遠抽不到，不公平。最大只抽得到 ' + got[0] + ' 號。');
      if (k === 0 && got[0] !== 1) return no('unfair', '1 號永遠抽不到，不公平。最小只抽得到 ' + got[0] + ' 號。');
    }
    if (!w.rolls) return no('norand', '每次抽到的都一樣，不是隨機的。');
    return yes();
  }

  /* ═══ 6 撲克發牌 ═══ spec { suits:幾種, from:數字從第幾個, joker:加一張鬼牌, tell:說出有幾張 } 或 { deal:每人幾張, cards:[牌…] } */
  function deck(ps, spec) {
    var e = start(ps); if (e) return e;
    var S = ['♠', '♥', '♦', '♣'], sets = [['A', '2', '3', '4'], ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], ['1', '2', '3', '4', '5', '6', '7']], k, vars = {};
    for (k = 0; k < 6; k++) {
      var M = sets[k % 3], su = spec.suits ? S : S.slice(0, 4 - k % 2), w = go(ps[0], { lists: { '花色': su, '數字': M, '牌堆': k ? ['舊牌'] : [] }, vars: vars }), b = stuck(w, '花色有 ' + su.length + ' 種、數字有 ' + M.length + ' 個的時候，'); if (b) return b;
      var out = w.lists['牌堆'], want = [], use = su.slice(0, spec.suits || su.length), ms = M.slice((spec.from || 1) - 1); vars = w.vars;
      use.forEach(function (s) { ms.forEach(function (m) { want.push(s + m); }); }); if (spec.joker) want.push('鬼牌');
      var head = '花色有 ' + su.length + ' 種、數字有 ' + M.length + ' 個的時候，';
      if (!out.length) return no('none', '跑完以後，牌堆是空的。');
      var dup = out.filter(function (x, i) { return out.indexOf(x) !== i; })[0], bad = out.filter(function (x) { return want.indexOf(x) < 0; })[0];
      if (bad != null) return no('bad', head + '牌堆裡出現「' + (bad || '空白') + '」，不應該有這張牌。');
      if (dup) return no('dup', head + '「' + dup + '」有兩張以上。');
      if (out.length !== want.length) return no('count', head + '應該有 ' + want.length + ' 張，牌堆裡只有 ' + out.length + ' 張。');
      if (spec.tell && (last(w) == null || !has(last(w), out.length))) return no('tell', head + '牌堆有 ' + out.length + ' 張，' + (last(w) == null ? '程式什麼都沒說。' : '程式卻說「' + last(w) + '」。'));
    }
    return yes();
  }
  function dealTwo(ps, spec) {
    var e = start(ps); if (e) return e;
    var D = spec.cards;
    var seen = {}, each = [], k;
    for (k = 0; k < 24; k++) {
      var w = go(ps[0], { lists: { '牌堆': D, '甲': k ? ['舊牌'] : [], '乙': k ? ['舊牌'] : [] }, rand: rolls(k, 'deal') }), b = stuck(w, ''); if (b) return b;
      var a = w.lists['甲'], c = w.lists['乙'], all = a.concat(c);
      if (a.length !== spec.deal || c.length !== spec.deal) return no('count', '發完以後，甲有 ' + a.length + ' 張、乙有 ' + c.length + ' 張，每個人要 ' + spec.deal + ' 張。');
      if (all.some(function (x) { return D.indexOf(x) < 0; })) return no('blank', '有人拿到空白的牌 —— 牌堆變少了，可是抽的範圍沒有跟著變。');
      if (all.some(function (x, i) { return all.indexOf(x) !== i; })) return no('dup', '甲拿到 ' + show(a) + '，乙拿到 ' + show(c) + '：有一張牌發了兩次。');
      if (w.lists['牌堆'].length !== D.length - all.length) return no('left', '發出去的牌還留在牌堆裡。');
      if (k === 1 && all[0] !== D[D.length - 1] && c[0] !== D[D.length - 1]) return no('unfair', '牌堆最後面的牌永遠發不到。');
      seen[all.join()] = 1;
      if (k > 1) all.forEach(function (x, i) { (each[i] = each[i] || {})[x] = 1; });
    }
    var still = each.map(function (o, i) { return Object.keys(o).length < 2 ? i : -1; }).filter(function (i) { return i >= 0; })[0];
    if (still != null) return no('norand', (still < spec.deal ? '甲' : '乙') + '的第 ' + (still % spec.deal + 1) + ' 張，每次發到的都一樣，不是隨機的。');
    if (Object.keys(seen).length < 10) return no('norand', '每次發的牌都差不多，不是隨機的。');
    return yes();
  }

  /* ═══ 遊戲關共用：開場 ═══ */
  function open(ps, names, cfg, key, local) {
    var w = A.world({ local: local }); w.cfg = cfg; w.rand = X.rng(key);
    names.forEach(function (n, i) {
      var s = (cfg.start || {})[n] || {};
      w.actors.push({ name: n, program: ps[i] || [], procs: X.procsOf(ps[i]), clone: false, alive: true, vars: {}, st: { x: s.x || 0, y: s.y || 0, dir: 90, visible: true, costume: '' } });
    });
    w.actors.slice().forEach(function (a) { X.spawn(w, a, 'events.whenflag'); });
    return w;
  }
  function safe(f) { try { return f(); } catch (e) { if (!(e instanceof X.Stop)) throw e; return e.code === 'noproc' ? X.basic('noproc') : no('long', '程式一直跑不完，看看重複的次數。'); } }

  /* ═══ 7 動物點點名 ═══ spec { add:{小狗:1,小兔:1}, name, tell:'all', act:'random'|'x'|'y', by } 或 { hp:{小狗:3,小兔:5} } */
  var ICON = { '小狗': '🐶', '小兔': '🐰' };
  function pets(ps, spec, cfg) {
    var names = ['小狗', '小兔'];
    for (var i = 0; i < 2; i++) if (!X.scripts(ps[i], 'events.whenclicked').some(function (s) { return s.length; })) return no('hat', ICON[names[i]] + ' 點下去沒有反應。');
    return safe(function () {
      var r = X.rng('pets'), own = spec.hp ? '我的血量' : '我的次數', w = open(ps, names, cfg, 'pets', cfg.local), cnt = { '小狗': 0, '小兔': 0 }, tot = 0, a, k;
      X.frame(w, 3);
      for (k = 0; k < 16; k++) {
        a = w.actors[k < 2 ? 0 : k < 4 ? 1 : Math.floor(r() * 2)];
        var ic = ICON[a.name];
        if (spec.hp && cnt[a.name] >= spec.hp[a.name]) continue;
        var x0 = a.st.x, y0 = a.st.y; X.spawn(w, a, 'events.whenclicked'); X.frame(w, 90); cnt[a.name]++; tot += spec.add ? spec.add[a.name] : 0;
        var hist = '點了 🐶 ' + cnt['小狗'] + ' 下、🐰 ' + cnt['小兔'] + ' 下：', want = spec.hp ? spec.hp[a.name] - cnt[a.name] : cnt[a.name];
        if (spec.hp) {
          if (Number(a.vars[own]) !== want) return no('hp', hist + ic + ' 的血量應該剩 ' + want + '，現在是 ' + (a.vars[own] == null ? '（沒有設定）' : a.vars[own]) + '。');
          if (want > 0 && !a.st.visible) return no('early', hist + ic + ' 還有 ' + want + ' 點血，卻先不見了。');
          if (want <= 0 && a.st.visible) return no('stay', hist + ic + ' 已經沒有血了，卻還在舞台上。');
          continue;
        }
        if (a.said == null) return no('silent', hist + ic + ' 什麼都沒說。');
        var nm = spec.add['小狗'] === 1 && spec.add['小兔'] === 1 ? '全部次數' : '分數', all = spec.tell === 'all';
        if (!all && !has(a.said, want)) return no('own', hist + ic + ' 自己被點了 ' + want + ' 下，牠卻說「' + a.said + '」。');
        if (Number(w.vars['全部次數'] || 0) !== tot) return no('all', hist + nm + '應該是 ' + tot + '，現在是 ' + (w.vars['全部次數'] || 0) + '。');
        if (all && !has(a.said, tot)) return no('own', hist + nm + '是 ' + tot + '，' + ic + ' 卻說「' + a.said + '」。');
        if (all && Number(a.vars[own] || 0) !== want) return no('mine', hist + ic + ' 自己的次數應該是 ' + want + '，現在是 ' + (a.vars[own] || 0) + '。');
        var mx = a.st.x - x0, my = a.st.y - y0;
        if (spec.act === 'random' && !mx && !my) return no('act', hist + ic + ' 被點到以後，還留在原來的位置。');
        if (spec.act === 'y' && (my !== spec.by || mx)) return no('act', hist + ic + ' 被點到要往' + (spec.by > 0 ? '上' : '下') + ' ' + Math.abs(spec.by) + ' 點，現在 y 改變了 ' + my + '。');
        if (spec.act === 'x' && (mx !== spec.by || my)) return no('act', hist + ic + ' 被點到要往' + (spec.by > 0 ? '右' : '左') + ' ' + Math.abs(spec.by) + ' 點，現在 x 改變了 ' + mx + '。');
      }
      /* 再按一次綠旗要重新開始 */
      if (!spec.hp) { w.actors.forEach(function (x) { X.spawn(w, x, 'events.whenflag'); }); X.frame(w, 3); if (Number(w.vars['全部次數'])) return no('again', '再按一次綠旗，全部次數沒有歸零。');
        var old = w.actors.filter(function (x) { return !x.clone && Number(x.vars[own]); })[0]; if (old) return no('again', '再按一次綠旗，' + ICON[old.name] + ' 自己的次數沒有歸零。'); }
      else {
        w.actors.forEach(function (x) { X.spawn(w, x, 'events.whenflag'); }); X.frame(w, 3);
        var gh = w.actors.filter(function (x) { return !x.clone && !x.st.visible; })[0]; if (gh) return no('again', '再按一次綠旗，' + ICON[gh.name] + ' 沒有重新出現。');
        var lo = w.actors.filter(function (x) { return !x.clone && Number(x.vars[own]) !== spec.hp[x.name]; })[0]; if (lo) return no('again', '再按一次綠旗，' + ICON[lo.name] + ' 的血量沒有補滿。');
      }
      return yes();
    });
  }

  /* ═══ 8 戰車王 ═══ spec { hp, dmg:一發扣幾點, point, back:打中往下幾點（負的＝往上退）, say }  角色：戰車、子彈、敵機 */
  function tank(ps, spec, cfg) {
    if (!X.scripts(ps[2], 'control.whenclone').some(function (s) { return s.length; })) return no('nohat', '👾 敵機的分身出來以後沒有事情做，被打中也不會有反應。');
    return safe(function () {
      var w = open(ps, ['戰車', '子彈', '敵機'], cfg, 'tank', cfg.local);
      w.vars['分數'] = 50; X.frame(w, 6);                                // 50＝上一次玩剩下的分數：沒有歸零會露出來
      if (Number(w.vars['分數']) >= 50) return no('again', '再按一次綠旗，分數沒有歸零。');
      if (w.actors[2].st.visible) return no('orig', '👾 舞台上多了一輛打不掉的敵機 —— 那是本尊，它要躲起來。');
      var T = w.actors[0], E = w.actors.filter(function (a) { return a.name === '敵機' && a.clone; });
      if (E.length !== 3) return no('num', '👾 舞台上應該有 3 輛敵機，現在有 ' + E.length + ' 輛。');
      function hp(a) { return Number(a.vars['我的血量']); }
      if (E.some(function (a) { return hp(a) !== spec.hp; })) return no('hp0', '👾 敵機一開始的血量要是 ' + spec.hp + '，現在是 ' + (isNaN(hp(E[0])) ? '（沒有設定）' : hp(E[0])) + '。');
      if (E.some(function (a) { return !a.st.visible; })) return no('hidden', '👾 敵機的分身看不到。');
      function shoot(x) {
        T.st.x = x; X.frame(w, 2); w.keys['空白'] = true; X.frame(w, 1); w.keys = {};
        var g = 0; while (g++ < 120 && w.actors.some(function (a) { return a.name === '子彈' && a.clone && a.alive; })) X.frame(w, 1);
        X.frame(w, 30);
      }
      shoot(75);                                                      // 打空的
      if (E.some(function (a) { return hp(a) !== spec.hp || !a.alive; })) return no('miss', '👾 子彈沒有打到任何敵機，血量卻變了。');
      var order = [1, 0, 2], down = 0, dm = spec.dmg || 1, shots = Math.ceil(spec.hp / dm);
      for (var i = 0; i < 3; i++) for (var k = 1; k <= shots; k++) {
        var a = E[order[i]], y0 = a.st.y; shoot(a.st.x);
        var others = E.filter(function (o) { return o !== a && o.alive; });
        if (others.some(function (o) { return hp(o) !== spec.hp && o.alive; })) return no('share', '👾 只打中一輛，別輛的血量也跟著變了。');
        if (k < shots) {
          if ((!a.alive || !a.st.visible) && hp(a) < spec.hp - k * dm) return no('multi', '👾 只打中 ' + k + ' 發，血就扣完了。子彈還碰著它的時候，血一直扣。');
          if (!a.alive || !a.st.visible) return no('early', '👾 只打中 ' + k + ' 發，敵機就不見了。它有 ' + spec.hp + ' 點血。');
          if (hp(a) === spec.hp - (k - 1) * dm) return no('nohit', '👾 子彈打中了，敵機的血量沒有變少。');
          if (hp(a) !== spec.hp - k * dm) return no('multi', '👾 打中一發，血量從 ' + (spec.hp - (k - 1) * dm) + ' 變成 ' + hp(a) + '，一發要扣 ' + dm + ' 點。' + (hp(a) < spec.hp - k * dm ? '子彈還碰著它的時候，血一直扣。' : ''));
          if (spec.back && Math.abs((y0 - a.st.y) - spec.back) > 0.5) return no('back', '👾 打中一發，敵機要往' + (spec.back > 0 ? '下' : '上') + ' ' + Math.abs(spec.back) + ' 點，現在' + (Math.round(y0 - a.st.y) ? '往' + (y0 > a.st.y ? '下' : '上') + ' ' + Math.abs(Math.round(y0 - a.st.y)) + ' 點。' : '沒有移動。'));
          if (spec.say && a.said == null) return no('quiet', '👾 打中了，敵機沒有喊「' + spec.say + '」。');
        } else {
          if (a.alive && a.st.visible) return no('stay', '👾 血量已經是 ' + hp(a) + ' 了，敵機還在。');
          down++;
          if (spec.point && Number(w.vars['分數'] || 0) !== down * spec.point) return no('point', '打掉 ' + down + ' 輛，分數應該是 ' + down * spec.point + '，現在是 ' + (w.vars['分數'] || 0) + '。想想看：敵機消失以後，還能做事嗎？');
        }
      }
      return yes();
    });
  }

  /* ═══ 9 分身 ═══ spec { n, first, step, keep, least, gap, wait }（keep＝編號大於這個的要消失；least＝小於這個的要消失；gap＝一個一個出現；wait＝等 1 秒才說） */
  function clones(ps, spec, cfg) {
    var e = start(ps); if (e) return e;
    return safe(function () {
      var w = open(ps, ['機器人'], cfg, 'clones', cfg.local); X.frame(w, 12);
      var soon = w.actors.length - 1, early = spec.wait && w.actors.some(function (a) { return a.clone && a.said != null; }); X.frame(w, 120 + (spec.gap ? spec.n * 18 : 0));
      var L = w.actors.filter(function (a) { return a.clone && a.alive; }), ids = [], made = w.actors.length - 1, i;
      for (i = 0; i < spec.n; i++) { var v = spec.first + i * spec.step; if ((!spec.keep || v <= spec.keep) && (!spec.least || v >= spec.least)) ids.push(v); }
      if (!made) return no('none', '按綠旗以後，一個分身都沒有。');
      if (made !== spec.n) return no('num', '產生了 ' + made + ' 個分身，要 ' + spec.n + ' 個。');
      if (w.actors[0].st.visible) return no('orig', '舞台上多了一個沒有編號的 —— 那是本尊，它要躲起來。');
      if (L.length > ids.length) return no('extra', '還有 ' + L.length + ' 個分身在舞台上，編號' + (spec.keep ? '大於 ' + spec.keep : '小於 ' + spec.least) + ' 的要消失，應該只剩 ' + ids.length + ' 個。');
      if (L.length < ids.length) return no('less', '舞台上只剩 ' + L.length + ' 個分身，應該有 ' + ids.length + ' 個。');
      if (L.some(function (a) { return !a.st.visible; })) return no('hidden', '分身有產生，可是看不到。');
      if (L.length > 1 && L.every(function (a) { return a.st.x === L[0].st.x && a.st.y === L[0].st.y; })) return no('same', '分身全部疊在同一個地方，看起來只有一個。');
      if (L.some(function (a) { return a.said == null; })) return no('silent', '分身沒有說出自己的編號。');
      var got = L.map(function (a) { var m = String(a.said).match(/\d+/); return m ? Number(m[0]) : '（不是數字）'; });
      if (got.join() !== ids.join()) return no('ids', '分身說出的編號是 ' + show(got) + '，應該是 ' + show(ids) + '。');
      if (spec.gap && soon >= Math.min(3, spec.n)) return no('gap', '分身一下子全部出現了，要一個一個慢慢出來。');
      if (early) return no('early', '分身一出現就說話了，要等 1 秒再說。');
      /* 再按一次綠旗：編號留著上一次的數字，本尊也還躲著（2026-12-28） */
      var w2 = open(ps, ['機器人'], cfg, 'clones2', cfg.local); w2.actors[0].vars['編號'] = 7; w2.actors[0].st.visible = false; X.frame(w2, 132 + (spec.gap ? spec.n * 18 : 0));
      var g2 = w2.actors.filter(function (a) { return a.clone && a.alive; }).map(function (a) { var m = String(a.said).match(/\d+/); return m ? Number(m[0]) : '（不是數字）'; });
      if (g2.join() !== ids.join()) return no('again', '第一次是對的！可是再按一次綠旗，編號變成 ' + show(g2) + '。開始之前要先把編號設好。');
      return yes();
    });
  }

  /* ═══ 10 螞蟻搬乳酪 ═══ spec { n, point, trips, say, word }（trips＝搬幾趟就回家休息；say＝'pick'碰到乳酪說、'home'回到蟻穴說） */
  function ants(ps, spec, cfg) {
    var e = start(ps); if (e) return e;
    if (!X.scripts(ps[0], 'control.whenclone').some(function (s) { return s.length; })) return no('nohat', '🐜 螞蟻的分身出來以後沒有事情做。');
    return safe(function () {
      var w = open(ps, ['螞蟻', '乳酪', '蟻穴'], cfg, 'ants', cfg.local), sh = new Map(), trips = 0, f, touched = false, sc0 = 0;
      w.vars['分數'] = 50;                                                // 上一次玩剩下的分數：沒有歸零會露出來
      for (f = 0; f < 2600; f++) {
        X.frame(w, 1);
        if (f === 3 && Number(w.vars['分數']) >= 50) return no('again', '再按一次綠旗，分數沒有歸零。');
        if (f < 3 && Number(w.vars['分數']) >= 50) continue;
        w.actors.forEach(function (a) {
          if (a.name !== '螞蟻' || !a.clone) return;
          if (!sh.has(a)) sh.set(a, { c: 0, t: 0 });
          var s = sh.get(a);
          if (!a.alive) { if (!s.end) { s.end = 1; if (s.c && X.touching(w, a, '蟻穴')) { s.t++; trips++; } } return; }        // 搬完最後一趟就消失的那一格
          if (X.touching(w, a, '乳酪')) { s.c = 1; touched = true; }
          else if (s.c && X.touching(w, a, '蟻穴')) { s.c = 0; s.t++; trips++; }
        });
        var sc = Number(w.vars['分數'] || 0);
        if (touched && sc > sc0 && !w.actors.some(function (a) { return a.name === '螞蟻' && a.clone && X.touching(w, a, '蟻穴'); })) return no('place', '🐜 沒有螞蟻在蟻穴裡，分數卻變成 ' + sc + ' 了。要搬回蟻穴才加分。');
        sc0 = sc;
        if (!touched && sc > 0) return no('cheat', '🐜 還沒有螞蟻碰到乳酪，分數就變成 ' + sc + ' 了。牠們只是站在蟻穴裡。');
        if (sc > (trips + sh.size) * spec.point) return no('over', '🐜 搬回來 ' + trips + ' 趟，分數卻是 ' + sc + '。同一趟被算了好多次。');
      }
      if (w.actors[0].st.visible) return no('orig', '🐜 舞台上多了一隻不會搬乳酪的螞蟻 —— 那是本尊，牠要躲起來。');
      if (sh.size !== spec.n) return no('num', '🐜 有 ' + sh.size + ' 隻螞蟻，要 ' + spec.n + ' 隻。');
      if (!touched) return no('lost', '🐜 螞蟻沒有走到乳酪那裡。');
      if (!trips) return no('noback', '🐜 螞蟻碰到乳酪以後，沒有回蟻穴。牠好像不知道自己已經搬到了。');
      if (!Number(w.vars['分數'] || 0)) return no('zero', '🐜 乳酪搬回蟻穴了，分數還是 0。');
      if (sc < (trips - sh.size) * spec.point) return no('few', '🐜 搬回來 ' + trips + ' 趟，每趟 ' + spec.point + ' 分，分數卻只有 ' + sc + '。');
      if (Math.min.apply(null, Array.from(sh.values()).map(function (x) { return x.t; })) < (spec.trips || 2)) return no('once', '🐜 有螞蟻搬了一趟以後，就沒有再出發。');
      if (spec.say && Array.from(sh.keys()).some(function (a) { return (a.saids || []).indexOf(spec.word) < 0; })) return no('quiet', '🐜 螞蟻' + (spec.say === 'pick' ? '碰到乳酪' : '搬回蟻穴') + '的時候，沒有說「' + spec.word + '」。');
      if (spec.trips) {
        var alive = Array.from(sh.keys()).filter(function (a) { return a.alive && a.st.visible; });
        if (alive.length) return no('tired', '🐜 每隻搬 ' + spec.trips + ' 趟就要回家休息，過了很久還有 ' + alive.length + ' 隻在搬。');
        if (Array.from(sh.values()).some(function (x) { return x.t !== spec.trips; })) return no('trips', '🐜 有螞蟻搬了 ' + Array.from(sh.values()).map(function (x) { return x.t; }).join('、') + ' 趟，每隻都要剛好 ' + spec.trips + ' 趟。');
        if (sc !== spec.n * spec.trips * spec.point) return no('few', '🐜 ' + spec.n + ' 隻各搬 ' + spec.trips + ' 趟，分數應該是 ' + spec.n * spec.trips * spec.point + '，現在是 ' + sc + '。');
      }
      return yes();
    });
  }

  var G = function (f) { return X.guard(f, true); };
  global.ALGOJUDGE1 = { locker: G(locker), roll: G(roll), song: G(song), score: G(score), draw: G(draw), deck: G(deck), dealTwo: G(dealTwo), pets: G(pets), tank: G(tank), clones: G(clones), ants: G(ants) };
})(typeof window !== 'undefined' ? window : this);
