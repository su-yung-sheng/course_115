/* =====================================================================
   下學期關卡頁的「拼流程圖 → 積木拼圖」（2026-12-25）
   ---------------------------------------------------------------------
   老師：「上下學期的機制調整為相同了嗎?」「好,依建議調整」
     ⇒ 用和上學期同一套零件：拼流程圖（flowbuild）、積木拼圖（puzzleui）、離開就蓋住（awayguard）、
       存檔與送後端（puzzlestore）、重新判定（puzzlejudge）。上學期的關卡頁 11501/flowchart.html 自己接，這一支給 11502/level.html。
   ★ 題目檔、判定檔一載入就從 window 收走（KIT），Console 打名字拿不到流程圖的順序；還要給別支程式用的凍結起來。
   var P = PUZZLEPAGE.make({ term, sid, getToken, map, verified, write })
     P.has(關卡)            這一關有沒有積木拼圖
     P.flowDone(關卡)       流程圖拼好了嗎
     P.flow(host, 關卡, { onDone, onOut(次數) })
     P.puzzle(host, 關卡, { next:{text,go}, onPass(i, 結果) })
     P.store                puzzlestore 的那幾支（opened、retry、flush…）
     P.played(關卡, 秒數)     只拼流程圖的關卡（第 5、10 關）：最後的實作體驗做完了 ⇒ 送後端給星
     P.stop()               換畫面之前叫：存草稿、收掉工作區
   ===================================================================== */
(function (global) {
  'use strict';
  var KIT = {};
  ['PUZZLELEVELS1', 'PUZZLELEVELS', 'FLOWLEVELS', 'PUZZLEJUDGE', 'FLOWBUILD', 'PUZZLEUI', 'PUZZLESTORE'].forEach(function (k) { KIT[k] = global[k]; try { delete global[k]; } catch (e) {} });
  ['AWAYGUARD', 'BLOCKS', 'FLOWGUIDE', 'STEPGUIDE', 'ALGOJUDGE', 'ALGOJUDGE1', 'DRAWJUDGE', 'PUZZLEKIT'].forEach(function (k) {
    var o = global[k]; if (!o) return; Object.freeze(o); try { Object.defineProperty(global, k, { value: o, writable: false, configurable: false }); } catch (e) {}
  });
  var TRIES = 5, TRIES_FEW = 3;                                                // 4 格以下的流程圖只給 3 次（和上學期一樣）
  var CSS = '.pg-q{font-size:16px;font-weight:800;line-height:1.7;color:#334155;margin:0}.pg-s{display:flex;flex-wrap:wrap;gap:7px;margin:9px 0 14px}' +
    '.pg-s span{background:#eef2ff;border:1px solid #c7d2fe;border-radius:9px;padding:4px 11px;font-size:14px;font-weight:700;color:#334155}.pg-s b{color:#4338ca}' +
    '.pg-go{display:block;width:100%;margin-top:14px;border:0;border-radius:14px;background:#4f46e5;color:#fff;font:inherit;font-size:16px;font-weight:900;padding:13px;cursor:pointer}' +
    '.pg-save{font-size:13px;font-weight:700;line-height:1.7;border-radius:10px;padding:7px 13px;margin-bottom:10px;background:#f1f5f9;color:#475569}.pg-save:empty{display:none}.pg-save.ok{background:#dcfce7;color:#166534}.pg-save.err{background:#fee2e2;color:#991b1b}.pg-save.wait{background:#fffbeb;color:#92400e}.pg-save button{font:inherit;font-weight:900;text-decoration:underline;border:0;background:none;color:inherit;cursor:pointer}';

  function make(o) {
    var d = global.document, S = KIT.PUZZLESTORE.make(Object.assign({ judge: KIT.PUZZLEJUDGE }, o)), rnd = {}, ui = null, fb = null, top = null;
    if (!d.getElementById('pg-style')) { var s = d.createElement('style'); s.id = 'pg-style'; s.textContent = CSS; d.head.appendChild(s); }
    /* 第 5、10 關（下學期）只拼流程圖、沒有積木：題目在 FLOWLEVELS */
    function flowOnly(u) { return o.term === '11502' && (KIT.FLOWLEVELS || []).filter(function (L) { return L.unit === u; })[0] || null; }
    function level(u) { return KIT.PUZZLEJUDGE.levelOf(o.term, u) || flowOnly(u); }
    /* 第 5、10 關的流程圖要送後端給星 ⇒ 「拼好了」＝有存下拼好的那一份 */
    function flowDone(u) { return flowOnly(u) ? S.count(u) > 0 : S.record(u).v != null; }
    /* 流程圖還沒拼好之前，每次打開、每次離開再回來都是新的版本；拼好那一刻跟著存 */
    function ver(u) { if (flowDone(u)) return Number(S.record(u).v) || 0; if (rnd[u] == null) rnd[u] = 1 + Math.floor(Math.random() * 1e6); return rnd[u]; }
    function task(u) { return level(u).tasks(Number(o.sid) || 0, ver(u))[0]; }
    function other(u) { var was = JSON.stringify([task(u).spec, task(u).guide, task(u).flow]); for (var i = 0; i < 30; i++) { rnd[u] = 1 + Math.floor(Math.random() * 1e6); if (JSON.stringify([task(u).spec, task(u).guide, task(u).flow]) !== was) return; } }
    function head(t) { return '<p class="pg-q">🎯 ' + t.q + '</p><div class="pg-s">' + t.spec.map(function (x) { return '<span>' + x[0] + '　<b>' + x[1] + '</b></span>'; }).join('') + '</div>'; }
    function stop() { if (top) { top.stop(); top = null; } if (fb) { fb.stop(); fb = null; } if (ui) { var x = ui; ui = null; try { x.stop(); } catch (e) {} } S.flush(); }

    function flow(host, u, c) {
      stop();
      host.innerHTML = '<div class="pg-top"></div><div class="pg-flow"></div><div class="pg-save" style="margin:12px 0 0" aria-live="polite"></div><button type="button" class="pg-go" style="display:none">' + (flowOnly(u) ? '看懂了，下一步 →' : '照著流程圖拼積木 →') + '</button>';
      var T = host.children[0], F = host.children[1], sv = host.children[2], go = host.children[3], t0 = Date.now(), away = 0; go.onclick = function () { c.onDone(); };
      if (flowDone(u)) { T.innerHTML = head(task(u)); F.innerHTML = '<div style="background:#faf5ff;border:3px solid #a78bfa;border-radius:12px;padding:12px">' + KIT.FLOWBUILD.picture(task(u).guide) + '</div>'; go.style.display = 'block'; return; }
      function deal(tried, note) {
        var t = task(u), max = KIT.FLOWBUILD.nodes(t.guide).length <= 4 ? TRIES_FEW : TRIES; if (fb) fb.stop(); T.innerHTML = head(t);
        fb = KIT.FLOWBUILD.mount(F, { unit: u, okText: flowOnly(u) ? '這就是正確的流程圖。' : '', parts: t.guide, any: t.flow.any, traps: t.flow.traps, batches: 1, give: 1, max: max, tries: Math.min(tried, max - 1), note: note,
          onBack: function (s) { away++; other(u); deal(s.tries, '你剛剛離開了這個畫面，<b>題目和流程圖都換了一份</b>。先看上面的題目，再重新拼。'); },
          onOut: function () { stop(); c.onOut(max); },
          onOk: function () {
            go.style.display = 'block'; if (!flowOnly(u)) { o.write(u, { v: ver(u), at: new Date().toISOString() }); return; }
            var x = fb.state; send(sv, u, 0, [{ p: x.put.map(function (id) { return { id: 'flow.card', args: [x.cards[id].t] }; }) }], { tries: x.tries + 1, secs: Math.round((Date.now() - t0) / 1000), away: away });
          } });
      }
      deal(0, '看懂上面的題目，把<b>用得到的卡片</b>拖進流程圖。有幾張是用不到的。');
      top = global.AWAYGUARD ? global.AWAYGUARD.watch(T, { plain: true, when: function () { return fb && !fb.state.done; } }) : null;
    }

    /* 第 5、10 關給星：流程圖 2⭐（後端重新核對）＋實作體驗 2⭐ */
    function send(box, u, i, state, log) {
      if (box) { box.className = 'pg-save'; box.textContent = '⏳ 正在存檔，送到後端確認…'; }
      return S.pass(u, i, state, log, ver(u)).then(function (x) {
        if (box) { var m = KIT.PUZZLESTORE.tell(x), ok = x.saved && (x.r || {}).ok; box.className = 'pg-save ' + m[0]; box.textContent = m[1].replace('程式存好了', '流程圖存好了') + (ok && i === 0 && x.r.star < 4 ? '，做完最後的實作體驗再 +2⭐' : ''); }
        return x;
      });
    }
    function played(u, secs) { return flowOnly(u) && S.count(u) > 0 ? send(null, u, 1, [{ p: [{ id: 'play.done', args: [] }] }], { tries: 1, secs: secs }) : Promise.resolve(null); }

    function puzzle(host, u, c) {
      stop();
      host.innerHTML = '<div class="pg-save" aria-live="polite"></div><div></div>';
      var box = host.children[0], n = S.count(u);
      function say(x, again) { box.className = 'pg-save ' + x[0]; box.textContent = x[1]; if (again) { var b = d.createElement('button'); b.type = 'button'; b.textContent = '再送一次'; b.onclick = again; box.appendChild(b); } }
      function submit(i, state, log) {
        say(['', '⏳ 過關！正在存檔，送到後端確認…']);
        return S.pass(u, i, state, log, ver(u)).then(function (x) { say(KIT.PUZZLESTORE.tell(x), x.saved && (x.r || {}).ok ? null : function () { submit(i, state, log); }); if (c.onPass) c.onPass(i, x); });
      }
      S.onWrite = function (ok) { if (ui) ui.note(ok); };
      /* 基本題的前半段（第 6～9 關）：先拿 1⭐，不算過關、不開下一關 */
      function first(programs, log) {
        var state = ui.api.state; say(['', '⏳ 前半段做對了！正在存檔，送到後端確認…']);
        S.half(u, state, log, ver(u)).then(function (x) {
          if (S.count(u) > 0) return;                                              // 等後端的時候整題已經過關 ⇒ 不要蓋掉那一句
          var m = KIT.PUZZLESTORE.tell(x), good = x.saved && (x.r || {}).ok; say(good ? [m[0], '🚩 前半段過了，這一關目前 ' + x.r.star + '⭐。做完整題再 +1⭐ 就過關'] : m); if (c.onPass) c.onPass(3, x);
        });
      }
      ui = KIT.PUZZLEUI.mount(host.children[1], { level: level(u), weights: KIT.PUZZLEJUDGE.weights(u), onHalf: first, sid: Number(o.sid) || 0, ver: ver(u),
        state: { half: S.halfDone(u), done: [n > 0, n > 1, n > 2], saved: [S.saved(u, 0), S.saved(u, 1), S.saved(u, 2)], marks: [S.marks(u, 0), S.marks(u, 1), S.marks(u, 2)] },
        guideTitle: '🧩 你拼好的流程圖：照著它拼積木', next: c.next ? { text: c.next.text, go: c.next.go, always: true } : null,
        onSave: function (i, state, marks) { S.draft(u, i, state, ver(u), marks); },
        onPass: function (i, programs, log) { submit(i, ui.state.saved[i] || [], log); } });
    }
    d.addEventListener('visibilitychange', function () { if (d.hidden) S.flush(); }); global.addEventListener('pagehide', S.flush);
    return { has: function (u) { return !!KIT.PUZZLEJUDGE.levelOf(o.term, u); }, hasFlow: function (u) { return !!level(u); }, flowDone: flowDone, flow: flow, puzzle: puzzle, played: played, stop: stop, store: S };
  }
  global.PUZZLEPAGE = Object.freeze({ make: make, ready: !!(KIT.PUZZLELEVELS && KIT.PUZZLEUI && KIT.FLOWBUILD && KIT.PUZZLEJUDGE && KIT.PUZZLESTORE) });
})(typeof window !== 'undefined' ? window : this);
