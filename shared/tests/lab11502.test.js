/* 下學期（11502）5016B：四節實作＋第五節專題（老師 2026-12-17）
   跑法：node shared/tests/lab11502.test.js   （畫面那一段需要 jsdom）
   ★ 老師：「與上學期相同的規格，四節課，最後是專題文件」；元件 輸入 光照度、搖桿 × 輸出 伺服馬達、LED 矩陣
     第一節 自動百葉窗　第二節 光照儀表板　第三節 門口監視器　第四節 中控面板　第五節 自己的專案（沿用上學期）
   這一份釘住：
     ① 四支模組（blindlab／barlab／camlab／panellab）：提示不含關鍵字、A 的答案和程式一致、C 的判定、整套做得完
     ② 模擬任務 b1～b4：數字在模擬器拉得到的地方
     ③ 執行結果動畫 b1～b4：程式跑得動；門檻和模組同一組數字
     ④ 頁面：每一節掛對模組、邏輯解析＝動畫那幾行、成績用下學期那一份
     ⑤ 第五節：planlab2（這學期的元件）＋ projlab（兩學期共用，有 kit 就用 kit 的畫面） */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const section = t => console.log('\n── ' + t + ' ──');
const tick = (ms) => new Promise(r => setTimeout(r, ms || 20));

/* 純函式：不需要 DOM 的部分在一個假的 window 上跑 */
const W = { document: null };
['shared/ai-guide.js', 'shared/answer.js', 'shared/ultralab.js', 'shared/labkit.js', 'shared/blindlab.js', 'shared/barlab.js',
 'shared/camlab.js', 'shared/panellab.js', 'shared/simtask.js', 'shared/runanim.js', 'shared/labscore.js'].forEach(f => {
  try { new Function('window', 'globalThis', read(f))(W, W); } catch (e) { console.log('載入失敗 ' + f + '：' + e.message); fail++; }
});
const rng = W.ULTRALAB.rngFrom('t-11502');

section('① 四支模組');
[['BLINDLAB', '第一節 百葉窗', '兩個數字一樣的話光照在附近跳來跳去，葉片就會一直轉來轉去，中間要留一段不動'],
 ['BARLAB', '第二節 儀表板', '矩陣最左邊那一條是 0，從 1 開始畫就會少一條沒亮'],
 ['CAMLAB', '第三節 監視器', '伺服馬達最多只能轉到180，不擋的話變數會一直加上去，往回推要等很久'],
 ['PANELLAB', '第四節 中控面板', '最右邊那一格是7，寫小於8會跑到8，超出矩陣看不到']].forEach(([g, name, good]) => {
  const M = W[g];
  const kws = [].concat(...M.SAY.need.map(n => n.any)), leak = [];
  M.SAY.hints.forEach(h => kws.forEach(k => { if (h.indexOf(k) >= 0) leak.push(k); }));
  ok(M.SAY.hints.length === 3 && !leak.length, '★★ ' + name + '：三層提示都不含關鍵字' + (leak.length ? '（' + leak.join('、') + '）' : ''));
  ok(M.SAY.hints.every(h => M.judgeSay(h, M.CASES_B[0]).level === 'none'), '   照貼提示不會過');
  ok(M.judgeSay(good, M.CASES_B[0]).level !== 'none', '   自己的話講到重點會過');
  ok(M.CASES_B.length === 3 && M.CASES_B.every(c => c.fixes.filter(f => f.good).length === 1), '   B：三組情境，各只有一個對的修法');
  ok(M.GOALS.length >= 3, '   C：目標至少三種（背不起來）');
});
{
  const B = W.BLINDLAB;
  ok(B.SHUT === 700 && B.OPEN === 400 && B.ANGLE === 90, '第一節：超過 700 轉到 90 度、低於 400 轉回 0 度');
  ok(B.step(90, 550) === 90 && B.step(0, 550) === 0 && B.step(0, 700) === 0 && B.step(0, 701) === 90 && B.step(90, 399) === 0,
     '★ 中間 400～700（含兩條線本身）維持原樣；「大於」不含等於');
  let mid = 0; for (let i = 0; i < 200; i++) { const c = B.caseA(rng); if (c.answer !== B.step(c.from, c.lux)) mid = -999; if (c.lux >= 400 && c.lux <= 700) mid++; }
  ok(mid > 60, '   A 的答案＝程式跑一圈；而且常常抽到中間那一段（' + mid + '／200）');
  const g = B.GOALS[0];
  ok(B.judgeC(g.shut, g.open, g.angle, g).ok && B.judgeC(g.open, g.shut, g.angle, g).how === 'swap' && B.judgeC(500, 500, 90, g).how === 'overlap',
     '   C：對了／兩格對調／沒留中間，各有各的回饋');
}
{
  const B = W.BARLAB;
  ok(B.meter(1023).bars === 8 && B.meter(1022).bars === 7 && B.meter(100).icon && !B.meter(150).icon, '第二節：只有 1023 才滿 8 條（小數捨去）；低於 150 顯示燈泡');
  ok(B.meter(1023, { start: 1 }).lost === 1 && B.meter(1023, { start: 1 }).mx.every(r => r[0] === 0), '★ x 從 1 開始 ⇒ 最左邊那條不亮、第 8 條畫到外面');
  let near = 0; for (let i = 0; i < 200; i++) { const c = B.caseA(rng); if (c.answer !== B.amap(c.lux, 0, 1023, 0, 8)) near = -999; if (Math.round(c.lux * 8 / 1023) !== c.answer) near++; }
  ok(near > 30, '   A 常常抽到「四捨五入會算錯」的讀值（' + near + '／200）');
  const g = B.GOALS.filter(x => x.key === 'rev')[0];
  ok(B.judgeC(8, 0, g).ok && B.judgeC(0, 8, g).how === 'swap' && B.judgeC(0, 9, B.GOALS[0]).how === 'over', '   C：反過來（越暗越多條）、對調、超過 8 條');
}
{
  const C = W.CAMLAB;
  ok(C.step(175, 900) === 180 && C.step(180, 900) === 180 && C.step(90, 512) === 90 && C.step(5, 100) === 0 && C.step(120, 512, true) === 90,
     '第三節：推右 ＋5 到 180 為止、放開不動、推左到 0 為止、按鍵回 90');
  ok(C.step(180, 900, false, { noLimit: true }) === 185, '   B 的錯誤寫法（少了「而且 < 180」）會一直加上去');
  let edge = 0; for (let i = 0; i < 200; i++) { const c = C.caseA(rng); let v = c.from; for (let k = 0; k < c.n; k++) v = C.step(v, c.x, false); if (v !== c.answer) edge = -999; if (v === 0 || v === 180) edge++; }
  ok(edge > 30, '   A 的答案＝程式跑 n 圈；常常撞到 0／180（' + edge + '／200）');
  const g = C.GOALS[0];
  ok(C.judgeC(g.lo, g.hi, g).ok && C.judgeC(g.hi, g.lo, g).how === 'swap' && C.judgeC(g.lo - 5, g.hi, g).how === 'off', '   C：對了／對調／差一格');
}
{
  const P = W.PANELLAB;
  ok(JSON.stringify(P.step(7, 3, 900, 512)) === '{"x":7,"y":3}' && JSON.stringify(P.step(2, 5, 512, 100)) === '{"x":2,"y":4}' &&
     JSON.stringify(P.step(3, 3, 900, 900)) === '{"x":4,"y":4}', '第四節：走到邊停住、往上 y 減 1、斜推 x、y 一起動');
  ok(P.step(7, 3, 900, 512, { x1: 8 }).x === 8, '   B 的錯誤寫法（x < 8）會跑到 x＝8');
  ok(P.roomOf(1, 1) === '客廳' && P.roomOf(6, 1) === '廚房' && P.roomOf(1, 6) === '臥室' && P.roomOf(6, 6) === '浴室', '   四個房間');
  const g = P.GOALS[2];
  ok(P.judgeC(g.want, g).ok && P.judgeC([g.want[0], g.want[1] + 1, g.want[2], g.want[3]], g).how === 'off', '   C：四個邊界對了／差一格');
}

section('② 模擬任務 b1～b4');
const S = W.SIMTASK;
['b1', 'b2', 'b3', 'b4'].forEach(k => ok(S.TASKS[k] && S.TASKS[k].length === 3, k + '：三個任務'));
ok(['u1', 'u2', 'u3', 'u4'].every(k => S.TASKS[k].length === 3) && !S.TASKS.u5, '   上學期 u1～u4 不受影響');
for (let i = 0; i < 40; i++) {
  const set = S.makeSet('b1', rng), [a, b, c] = set;
  if (!(a.p.x > 700 && b.p.x >= 400 && b.p.x <= 700 && c.p.x < 400)) { ok(false, 'b1 任務數字在對的區段'); break; }
  if (!(a.t.ok({ lux: a.p.x, angle: 90, moving: false }, a.p, {}) && !a.t.ok({ lux: a.p.x, angle: 90, moving: true }, a.p, {}))) { ok(false, 'b1 葉片轉完才算'); break; }
  if (i === 39) ok(true, '★ b1：遮（>700）→ 中間停住（400～700）→ 開（<400），葉片轉完才算');
}
{
  const set = S.makeSet('b2', rng);
  const lux = Math.ceil(set[0].p.n * 1023 / 8);
  ok(set[0].t.ok({ lux, bars: W.BARLAB.meter(lux).bars, icon: false }, set[0].p, {}) && set[1].t.ok({ lux: 1023, bars: 8, icon: false }, {}, {}),
     'b2：剛好亮 n 條拉得到；8 條要拉到 1023');
  const t3 = S.makeSet('b3', rng)[2], mem = {};
  ok(!t3.t.ok({ cam: 90, sw: true }, {}, mem) && !t3.t.ok({ cam: 120, sw: false }, {}, mem) && t3.t.ok({ cam: 90, sw: true }, {}, mem), 'b3：先離開 90 度、再按按鍵回到 90 才算');
  const t4 = S.makeSet('b4', rng)[2], m4 = {}, n = t4.p.n;
  let ok4 = t4.t.ok({ cx: 0, cy: 0 }, t4.p, m4);
  for (let i = 1; i <= n; i++) ok4 = t4.t.ok({ cx: i, cy: i }, t4.p, m4);
  const m5 = {}; t4.t.ok({ cx: 0, cy: 0 }, t4.p, m5); t4.t.ok({ cx: 1, cy: 0 }, t4.p, m5);
  ok(ok4 && !t4.t.ok({ cx: n, cy: n }, t4.p, m5), 'b4：從 (0,0) 斜著走到 (n,n) 才算；途中歪掉要重來');
}

section('③ 執行結果動畫 b1～b4');
const A = W.RUNANIM;
['b1', 'b2', 'b3', 'b4'].forEach(k => {
  const L = A.LESSONS[k];
  const st = { v: {}, out: { servo: 0, mx: A.blankMx(), leds: [] } };
  let t = 0, err = '';
  const io = { v: st.v, out: st.out, read: () => L.input.track(t) };
  try { const g = L.modes[0].progs[0](io); for (let i = 0; i < 2000; i++) { const s = g.next().value; t += s.wait || 0.4; if (s.l < 0 || s.l >= L.modes[0].blocks[0].lines.length) err = '行號超出 ' + s.l; } }
  catch (e) { err = e.message; }
  ok(!err, k + '（' + L.title + '）：程式跑 2000 步不出錯' + (err ? '：' + err : ''));
});
{
  const txt = k => A.LESSONS[k].modes[0].blocks[0].lines.map(l => l[1]).join('\n');
  ok(/光照 > 700/.test(txt('b1')) && /光照 < 400/.test(txt('b1')) && /角度 90/.test(txt('b1')), '★ b1 的門檻＝blindlab（700／400／90 度）');
  ok(/0 → 1023, 0 → 8/.test(txt('b2')) && /光照 < 150/.test(txt('b2')) && /變數 x 設為 0/.test(txt('b2')), '★ b2＝barlab（0～8 條、150 顯示燈泡、x 從 0 開始）');
  ok(/左右 < 300 而且 鏡頭 > 0/.test(txt('b3')) && /左右 > 700 而且 鏡頭 < 180/.test(txt('b3')) && /改變 5/.test(txt('b3')), '★ b3＝camlab（300／700、0～180、每次 5 度）');
  ok(/x < 7/.test(txt('b4')) && !/x < 8/.test(txt('b4')) && /上下 < 300 而且 y > 0/.test(txt('b4')), '★ b4＝panellab（x < 7，不是 < 8；往上 y 減 1）');
}

section('④ 頁面 11502/5016b.html');
const H = read('11502/5016b.html');
const scripts = (H.match(/<script src="\.\.\/shared\/[a-z0-9]+\.js"><\/script>/g) || []).map(s => s.match(/shared\/(\w+)\.js/)[1]);
ok(['blindlab', 'barlab', 'camlab', 'panellab', 'planlab2', 'projlab', 'simtask', 'runanim', 'labscore'].every(s => scripts.indexOf(s) >= 0),
   '★ 載入這學期的四支模組＋第五節（planlab2、projlab）');
ok(['maplab', 'potlab', 'fanlab', 'rgblab', 'mixlab', 'doorlab', 'lightlab', 'planlab'].every(s => scripts.indexOf(s) < 0), '   上學期的模組沒有載');
ok(scripts.indexOf('camlab') < scripts.indexOf('panellab'), '   camlab 在 panellab 前面（搖桿 JOYPAD 在 camlab）');
ok(/window\.LABSCORE = window\.LABSCORE\.forTerm\('11502'\)/.test(H), '★★ 成績、通關用下學期那一份（名冊 arduino_11502_json）');
const Ls = W.LABSCORE.forTerm('11502');
ok(Ls.FIELD === 'arduino_11502_json' && JSON.stringify(Ls.POINTS) === JSON.stringify(W.LABSCORE.POINTS) && Ls.score({}).max === 100,
   '★★ 配分和上學期一樣（1～4 節各 15、第 5 節 40），名冊欄位分開');
ok(Ls.LESSONS.every(u => H.indexOf('title: "' + Ls.TITLES[u] + '"') >= 0), '   各節名稱＝頁面卡片標題');
[['1', 'b1', 'BLINDWARM', 'BLINDLAB'], ['2', 'b2', 'BARWARM', 'BARLAB'], ['3', 'b3', 'JOYWARM', 'CAMLAB'], ['4', 'b4', 'PANELWARM', 'PANELLAB']].forEach(([n, k, wm, ck]) => {
  ok(H.indexOf("key: '" + k + "', warm: '" + wm + "', checks: '" + ck + "'") >= 0 && H.indexOf("codeHtml('" + k + "'") >= 0 && H.indexOf("SIMTASK.report('" + k + "'") >= 0,
     '第 ' + n + ' 節：' + wm + '＋' + ck + '、邏輯解析＝動畫 ' + k + '、模擬器回報 ' + k);
});
ok(/const simKey = labCfg\.key \|\| labCfg\.unit;/.test(H) && /unit: simKey,/.test(H) && /const animKey = data\.lab && \(data\.lab\.key \|\| data\.lab\.unit\);/.test(H),
   '★ 模擬任務、動畫用 key（b1～b4）找；存檔仍用 unit（u1～u5）');
ok(/'11502-progress'/.test(H) && !/'11501-progress'/.test(H), '   預設寫 11502-progress');

let JSDOM; try { JSDOM = require('jsdom').JSDOM; } catch (e) {}
if (!JSDOM) { console.log('（沒有 jsdom，略過畫面測試）'); finish(); }
else run().then(finish, e => { console.log(e); fail++; finish(); });

async function run() {
  function page() {
    const saved = [];
    const dom = new JSDOM(H, {
      runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://x/course_115/11502/5016b.html',
      beforeParse(w) {
        w.lucide = { createIcons() {} }; w.tailwind = {}; w.scrollTo = function () {}; w.Element.prototype.scrollIntoView = function () {};
        ['shared/ai-guide.js', 'shared/answer.js', 'shared/ultralab.js', 'shared/labkit.js', 'shared/blindlab.js', 'shared/barlab.js',
         'shared/camlab.js', 'shared/panellab.js', 'shared/planlab2.js', 'shared/projlab.js', 'shared/simtask.js', 'shared/runanim.js', 'shared/labscore.js']
          .forEach(f => w.eval(read(f)));
        w.LABSAVE = {
          onState(fn) { fn('cloud', ''); },
          load: async () => ({}),
          all: async () => ({ arduino: {}, roster: { arduino_11502_json: '{"open":5}' }, ok: true }),
          save: (u, p, info) => { saved.push([u, p, info]); }
        };
      }
    });
    return { w: dom.window, D: dom.window.document, saved };
  }
  const { w, D, saved } = page();
  await tick(80);
  ok(w.LABSCORE.FIELD === 'arduino_11502_json', '★ 頁面上的 LABSCORE 是下學期那一份');
  for (const [n, k] of [[1, 'b1'], [2, 'b2'], [3, 'b3'], [4, 'b4']]) {
    w.openCourseDetail(n);
    await tick(60);
    const demo = D.getElementById('detail-demo-container').textContent.replace(/\s+/g, ' ');
    const lines = w.RUNANIM.LESSONS[k].modes[0].blocks[0].lines.map(l => l[1]);
    const miss = lines.filter(l => demo.indexOf(l) < 0);
    ok(!miss.length, '第 ' + n + ' 節：邏輯解析的每一行＝執行結果動畫那幾行' + (miss.length ? '（少了：' + miss[0] + '）' : ''));
    ok(D.querySelector('#warm-box .dl-wrap') && /🔒/.test(D.getElementById('lab-locked').textContent), '   暖身掛上去、動手檢核先鎖著');
    ok(/模擬任務/.test(D.getElementById('sim-tasks').textContent) && D.querySelector('#run-anim .ra'), '   模擬任務、執行結果動畫都在');
  }
  /* 第一節：用模擬器把三個任務做完 ⇒ 存 sim */
  {
    w.openCourseDetail(1);
    await tick(60);
    const set = v => { const s = D.getElementById('b1-slider'); s.value = v; s.dispatchEvent(new w.Event('input')); };
    const now = () => Number((D.querySelector('#sim-tasks li[data-st="now"]').textContent.match(/(\d{2,4})/) || [])[1]);
    for (let i = 0; i < 3; i++) { set(now()); await tick(2400); }
    ok(saved.some(x => x[0] === 'u1' && x[1] === 'sim'), '★ 第一節：用百葉窗模擬器完成三個模擬任務 ⇒ 記 u1.sim');
  }
  /* 第五節：設計單是這學期的元件 */
  {
    w.openCourseDetail(5);
    await tick(60);
    const t = D.getElementById('warm-box').textContent;
    ok(/光照度感測器/.test(t) && /伺服馬達/.test(t) && !/超音波/.test(t), '★ 第五節設計單：元件是光照度、搖桿、伺服馬達、LED 矩陣');
    ok(/光照度感測器、搖桿、伺服馬達、LED 矩陣/.test(D.getElementById('detail-materials').textContent), '   器材寫這學期的四樣');
  }

  section('⑤ 第五節：planlab2＋projlab');
  const K = w.PLANLAB;
  ok(K.TERM === '11502' && K.INPUTS.map(i => i.key).join() === 'lux,joy' && K.OUTPUTS.map(o => o.key).join() === 'servo,matrix', 'planlab2：輸入 光照度、搖桿；輸出 伺服、矩陣');
  const p = { input: 'lux', output: 'servo', dir: 'gt', value: '700', act: '轉到 90 度', els: '轉回 0 度' };
  ok(K.checkRun(p, '850', '300').ok, '★ 設計對了（光照 > 700 轉 90、否則轉回 0）⇒ 三段都通過');
  ok(K.checkRun(Object.assign({}, p, { dir: 'lt' }), '850', '300').fails[0].code === 'no-cond', '   大於／小於選反 ⇒ 抓得到');
  ok(K.checkRun(Object.assign({}, p, { els: K.ELSE_KEEP }), '850', '300').fails[0].code === 'no-else', '   不寫否則 ⇒ 做了就回不去');
  ok(K.checkRun({ input: 'joy', output: 'matrix', dir: 'gt', value: '700', act: '顯示燈泡圖案', els: '顯示燈泡圖案' }, '900', '512').fails[0].code === 'same', '   那麼＝否則 ⇒ 抓得到');
  ok(K.codeOf(p).map(l => l.t).join('|') === '當綠旗被點擊|重複無限次|光照 設為（讀取光照度）|如果 光照 > 700 那麼|設定 伺服馬達 角度 90|否則|設定 伺服馬達 角度 0',
     '   生成的程式用這學期的積木');
  /* 兩支 planlab 的判定段落一字不差（改了一支要記得改另一支） */
  const seg = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
  const P1 = read('shared/planlab.js'), P2 = read('shared/planlab2.js');
  ok(seg(P1, '  function checkRun(p, yes, no) {', '  /** 兩版設計差在哪') === seg(P2, '  function checkRun(p, yes, no) {', '  /** 兩版設計差在哪') &&
     seg(P1, '  function sayTest(p, yes, no) {', '  /** 跑一輪') === seg(P2, '  function sayTest(p, yes, no) {', '  /** 跑一輪'),
     '★ planlab2 的 checkRun／sayTest 和上學期一字不差（兩支一起改）');
  /* projlab 吃 kit 的畫面 */
  const box = D.createElement('div'); D.body.appendChild(box);
  w.PROJLAB.mount(box, { kit: K, plan: Object.assign({ scene: '自動窗簾' }, p), line: K.planLine(p) });
  await tick(20);
  const h = box.innerHTML;
  ok(/伺服馬達 0 度/.test(h) && /光照/.test(h) && !/轉速/.test(h), '★ projlab（兩學期共用）有 kit 就用 kit 畫伺服馬達與光照');
  ok(/例：850/.test(h) && /中午太陽直射/.test(h), '   測試點的範例換成這學期的');
}

function finish() {
  console.log('\n通過 ' + pass + '／失敗 ' + fail);
  process.exit(fail ? 1 : 0);
}
