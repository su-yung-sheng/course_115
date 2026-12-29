/* 作答體驗（老師 2026-12-29：「重點放在作答體驗上」）
   釘住走查時真的卡住、或看不到回饋的地方。
   跑：node shared/tests/answerux.test.js（需要 jsdom） */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let bad = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { bad++; process.exitCode = 1; } console.log((c ? '  ✅ ' : '  ❌ ') + m); };
const section = t => console.log('\n' + t);
let JSDOM = null; try { JSDOM = require('jsdom').JSDOM; } catch (e) {}
const sleep = ms => new Promise(r => setTimeout(r, ms));

function page(files) {
  const d = new JSDOM('<!DOCTYPE html><body><div id="a"></div><div id="b"></div></body>', { runScripts: 'outside-only', pretendToBeVisual: true });
  files.forEach(f => d.window.eval(read(f)));
  return d.window;
}
(async () => {
  section('① 搖桿：按住方向鈕，版面動了也不算放開');
  if (!JSDOM) console.log('  （沒有 jsdom，跳過）');
  else {
    const w = page(['shared/labkit.js', 'shared/camlab.js']), log = [];
    w.JOYPAD.mount(w.document.getElementById('a'), { axes: 'x', onChange: v => log.push(v) });
    const b = w.document.querySelector('[data-dx="1"]'), last = () => log[log.length - 1];
    const ev = t => b.dispatchEvent(new w.Event(t, { bubbles: true, cancelable: true }));
    ev('pointerdown'); ok(last().x > 700, '按下去 ⇒ 推到右邊');
    ev('pointerleave'); await sleep(200);
    ok(last().x > 700, '★★★「停住別動」把按鈕擠開 ⇒ 還是算按著（原本變成放開，第 3、4 節的任務 2 過不了）');
    ev('pointerup'); await sleep(200); ok(last().x > 300 && last().x < 700, '真的放開 ⇒ 回中間');
    log.length = 0; ev('pointerdown'); ev('pointerup');
    ok(last().x > 700, '★ 點很快（不到 0.1 秒）⇒ 也算推到一次'); await sleep(200); ok(last().x < 700, '　之後會放開');
    const sw = w.document.querySelector('.jp-sw'); log.length = 0;
    sw.dispatchEvent(new w.Event('pointerdown', { bubbles: true, cancelable: true })); sw.dispatchEvent(new w.Event('pointerup', { bubbles: true }));
    ok(last().sw === true, '★ 搖桿按鍵點一下 ⇒ 每 0.1 秒看一次的程式看得到'); await sleep(200); ok(last().sw === false, '　之後會放開');
  }
  const ST = read('shared/simtask.js');
  ok(/visibility:' \+ \(holding \? 'visible' : 'hidden'\)/.test(ST), '「停住別動」一直佔著那一行，出現時版面不會跳');

  section('② 智慧家居專題的檢核');
  if (JSDOM) {
    const w = page(['shared/answer.js', 'shared/labkit.js', 'shared/camlab.js', 'shared/blindlab.js']);
    const el = w.document.getElementById('b');
    el.innerHTML = '<input id="x" value="651"><input id="y" value="45">';
    w.LABKIT.keep(el, () => { el.innerHTML = '<p>不對</p><input id="x"><input id="y">'; });
    ok(el.querySelector('#x').value === '651' && el.querySelector('#y').value === '45', '★ 三格錯一格 ⇒ 重畫之後填的數字還在');
    const r = w.LABKIT.judgeSay('因為我覺得這樣比較好看', { need: [{ name: '甲', any: ['緩衝'] }], min: 8 });
    ok(r.level === 'none' && !/按「提示」/.test(r.why), '沒講到重點 ⇒ 不叫學生去按不存在的「提示」按鈕');
  }
  ['blindlab', 'barlab', 'camlab', 'panellab'].forEach(f => ok(/LK\(\)\.keep\(el, function \(\) \{ viewC/.test(read('shared/' + f + '.js')), f + '：C 關答錯保留填的字'));
  const P = read('11502/5016b.html');
  ok(/\.dl-wrap:has\(> \.dl-tabs\) > \.dl-msg\{order:-1/.test(P) && /LAB_UX/.test(P), '對錯說明在題目上面，而且捲得到');

  section('③ 第五節：設計單與模擬測試');
  if (JSDOM) {
    const w = page(['shared/labkit.js', 'shared/planlab2.js']), K = w.PLANLAB;
    ok(K.testEx('lux', 'gt').yes > K.testEx('lux', 'gt').no && K.testEx('lux', 'lt').yes < K.testEx('lux', 'lt').no, '★ 測試點的範例跟著「大於／小於」走（原本固定是大於的，選小於的人照著填一定不過）');
    ok(/天黑/.test(K.testHint('lux', 'lt').yes) && /直射/.test(K.testHint('lux', 'gt').yes), '　旁邊的說明也跟著換');
    ok(Object.keys(K.AI_TIP).length && !/公分/.test(JSON.stringify(K.AI_TIP)), 'AI 的建議講光照，不講「幾公分」（上學期的超音波）');
  }
  const PJ = read('shared/projlab.js');
  ok(/n \? s \/ n : 0/.test(PJ), '★ 動畫字幕不會出現「光照 = NaN」');
  ok(PJ.indexOf("'<!--MSG-->' +") > 0 && PJ.indexOf("'<!--MSG-->' +") < PJ.indexOf("'<div class=\"pj-run\">"), '執行結果在按鈕下面、動畫上面（原本要往下捲才看得到）');

  section('④ 閱讀測驗');
  const Q = read('shared/quiz-engine.js');
  ok(/overflow:hidden;overflow:clip/.test(Q), '★ 題目卡片不會自己往下捲、切掉標題');
  ok(/sayYes\('✅ 答對了！連對 '/.test(Q) && /段過關！接著讀第/.test(Q), '答對有回饋（原本直接換題）');
  ok(/id="res-stars"/.test(Q) && !/QUIZ PASS CARD|LEARNING WARNING|>DURATION</.test(Q), '通關卡：中文、看得到拿幾顆星');

  section('⑤ 運算思維上傳、概念檢測、闖關基地');
  ['11501', '11502'].forEach(t => { const s = read(t + '/thinking.html');
    ok(/onDrop=\{onDropFile\}/.test(s) && /onDragOver=\{onDragOver\}/.test(s), t + '：「拖曳圖片至此處」真的可以拖'); });
  ok(/data-jump/.test(read('shared/quiz.js')) && /#qz-out'\), 'center'/.test(read('shared/quiz.js')), '概念檢測送出後捲到結果，沒講到的題目可以跳回去看');
  { const w = {}; new Function('window', read('11502/content/blocks.js'))(w); const QZ = read('shared/quiz.js');
    const sl = Object.keys(w.BLOCK_LEVELS).reduce((a, u) => a.concat((w.BLOCK_LEVELS[u].quizDo || []).filter(x => x.kind === 'slide')), []);
    const m = QZ.match(/var lo = it\.min[\s\S]*?\* 0\.1\);/)[0], at = new Function('it', m + ' return mid;');
    ok(sl.length >= 5 && sl.every(it => Math.abs(at(it) - it.answer) > Math.max(it.near || 0, it.tol || 0)), '★ 滑桿題的起點都不在答案上（' + sl.map(it => at(it) + '→' + it.answer).join('、') + '）'); }
  ok(/題沒做' \+ \(n\.length < items\.length/.test(read('shared/quiz.js')), '「還有 1 題沒做」會講是第幾題');
  const H = read('11502/hub.html');
  ok(/TOWERSAVE|towersave\.js/.test(H) && /T\.unlocked\(C\.UNITS/.test(H) && /extTower\(\)/.test(H), '★ 闖關基地看得到「守護晨星燈塔」，開放條件問 TOWERSAVE（不另外判斷）');
  ok(/s\.parts\.map/.test(H), '通關進度寫出程式、閱讀、運算思維各幾關');

  console.log('\n通過 ' + (n - bad) + '／失敗 ' + bad);
})();
