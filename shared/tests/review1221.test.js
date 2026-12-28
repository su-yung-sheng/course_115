/* 下學期整體檢查（2026-12-21）抓到的幾件事 —— 各釘一條，免得哪天又退回去
   跑法：node shared/tests/review1221.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const section = t => console.log('\n── ' + t + ' ──');

section('① 程式地圖：一關 4⭐ 不可以把整張地圖弄壞');
{
  const S = read('11502/scratch.html');
  const m = S.match(/function starRow\(n, max\) \{[\s\S]*?\n\}/);
  ok(!!m, '有 starRow()（星星一定夾在 0～max）');
  const starRow = new Function(m[0] + '; return starRow;')();
  let threw = false, out = {};
  try { [0, 2, 3, 4, 5, -1, undefined, 'x'].forEach(n => { out[String(n)] = starRow(n, 4); }); } catch (e) { threw = true; }
  ok(!threw, '★★ 4⭐、5⭐、負數、不是數字 都不會報錯（原本 repeat(3 - 4) 直接讓地圖畫不出來）');
  ok(out['4'] === '★★★★' && out['2'] === '★★☆☆' && out['5'] === '★★★★' && out['-1'] === '☆☆☆☆', '　四格：拼圖 2 ＋ 加分 2');
  const card = S.slice(S.indexOf("stage-grid').innerHTML"), S.indexOf('function renderTotal'));
  ok(!/repeat\(3 - s\)|repeat\(3 - q\)/.test(card.replace(/\/\*[\s\S]*?\*\//g, ' ')), '卡片裡不再有 repeat(3 - s)／repeat(3 - q)');
  const text = S.replace(/<!--[\s\S]*?-->/g, ' ');
  ok(!/上傳作品拿到/.test(text) && /積木拼圖基本題<\/b>過關就通關/.test(text) && !/上傳/.test(text.slice(0, text.indexOf('<script>'))), '說明：基本題過關就通關，沒有上傳作品這件事');
  ok(!/確認理解/.test(text) && /動手試一次/.test(text) && /概念檢測/.test(text), '說明：步驟是現在的樣子（沒有「確認理解」，有動手試一次、概念檢測）');
  ok(/拼流程圖 → 積木拼圖/.test(text), '說明：步驟有「拼流程圖 → 積木拼圖」（2026-12-25 和上學期同一套）');
  ok(/副程式/.test(text) && /排序/.test(text) && /搜尋/.test(text), '學習目標：副程式、排序、搜尋都有');
}

section('② 加分挑戰（grader.html）');
{
  const G = read('shared/grader.html');
  ok(!/sid11501/.test(G.replace(/\/\*[\s\S]*?\*\//g, ' ')), '★★ 不再寫死 sid11501（下學期學號帶不進來）');
  ok(/sessionStorage\.getItem\('sid'\+TERM\)/.test(G), '　照學期讀登入的學號');
  ok(/\.hero\{[^}]*color:#1e293b/.test(G), '★ 標題改深色字（底色被方格紙蓋過之後，白字看不見）');
}

section('③ 第 1 關的綠旗積木不可以斷行');
{
  const E = read('shared/editlab.js');
  ok(/\.ed-flag\{display:inline-block/.test(E), '★ .ed-flag 自己寫 display（tailwind 會把 svg 設成 block）');
}

section('④ 闖關基地的說明跟著現況');
{
  const H = read('11502/hub.html');
  const mods = H.slice(H.indexOf('const MODULES = ['), H.indexOf('const STAND_IN'));
  ok(!/五節課 PBL/.test(mods) && /title:'智慧家居機電專題'/.test(mods), 'Arduino 卡：和 5016b.html 同名、同規格（四節實作＋第五節專題）');
  ok(!/把流程圖寫成/.test(mods) && /基本題過關就通關/.test(mods) && !/上傳/.test(mods.slice(0, mods.indexOf('ethics'))), 'Scratch 卡：基本題過關就通關，沒有上傳');
  ok(/再做（寫程式、讀第五章）/.test(H), '學習地圖：有閱讀 5-1～5-5 的那一站不只寫「寫程式」');
}

section('⑤ 實驗室配色：任務框一律橘、規則框一律靛（第 7 項）');
{
  const tipOf = (f, pfx) => { const m = read('shared/' + f + '.js').match(new RegExp("'\\." + pfx + "-tip\\{background:(#[0-9a-f]+);border:(\\dpx) solid (#[0-9a-f]+)")); return m ? m.slice(1).join(' ') : ''; };
  const TASK = '#fff7ed 2px #fdba74', RULE = '#eef2ff 1px #c7d2fe';
  [['editlab','ed'],['paramlab','pm'],['anglelab','ag'],['birdlab','bd'],['tracelab','tr'],['insertlab','in'],['seqlab','sq'],['binlab','bn']]
    .forEach(([f, p]) => ok(tipOf(f, p) === TASK, '親手操作 ' + f + '：橘色任務框'));
  [['sortlab','sl'],['searchlab','qs'],['logiclab','lg'],['minlab','ml'],['bigfind','bf'],['bigcost','bc']]
    .forEach(([f, p]) => ok(tipOf(f, p) === RULE, '規則說明 ' + f + '：靛色說明框'));
}

section('⑥ 實驗室的積木和程式拼圖同一種外形（第 8 項）');
{
  const shapes = ['editlab:ed', 'paramlab:pm', 'anglelab:ag'].map(x => {
    const [f, p] = x.split(':'); const src = read('shared/' + f + '.js');
    const m = src.match(new RegExp("'\\." + p + "-ln\\{[\\s\\S]*?clip-path:(polygon\\([^)]*\\)[^']*)\\}'"));
    return m ? m[1] : null;
  });
  ok(shapes.every(Boolean) && shapes.every(x => x === shapes[0]), '三支實驗室的積木榫頭一模一樣');
  /* 2026-12-24：拼圖的凹槽淺了 0.6px（接起來才沒有白線），比對時當成同一組 */
  ok(read('shared/blocks.js').replace(/\s+/g, '').replace(/5\.4px/g, '6px').includes(shapes[0].replace(/\s+/g, '').slice(0, 60)), '　而且和程式拼圖（blocks.js 的 .bk）同一組數字');
  ['editlab', 'paramlab', 'anglelab'].forEach(f => ok(/function stackHtml\(L, P\)/.test(read('shared/' + f + '.js')) && /-mouth/.test(read('shared/' + f + '.js')),
    f + '：「重複」是 C 型、把裡面的積木包起來'));
}

section('⑦ 頁面風格（第 9 項）');
{
  ok(/ml-28 2xl:ml-0/.test(read('11502/5016b.html')), '5016B：標題讓出「← 返回基地」的位置');
  ['social', 'arena'].forEach(f => ok(/<link rel="stylesheet" href="\.\.\/shared\/theme\.css">/.test(read('11502/' + f + '.html')), f + '.html 載入全站主題（方格紙底）'));
}

/* ═══════ 2026-12-21 第二輪（老師：「6-8 改動，10-12 也一起調整」）═══════ */
section('⑧ 教師端：下學期不再有「繳交審核（程式錄影 +1⭐）」入口');
{
  const T = read('11502/teacher.html').replace(/<!--[\s\S]*?-->/g, ' ');
  ok(!/review\.html\?term=11502/.test(T), '11502 教師端沒有 review.html 的入口（錄影加分已取消，按下去會超過 4⭐）');
  ok(/review\.html\?term=11501/.test(read('11501/teacher.html')), '　上學期的入口照舊');
}

section('⑨ 每個實驗室各記一筆（labDone）');
{
  const L = read('11502/level.html');
  ok(/window\.saveLab\(unit\.id, badge, kind\)/.test(L) && /list\[k\]\.cfg\.kind/.test(read('shared/labshell.js')), '關卡頁把「哪一個實驗室」一起交給 saveLab');
  ok(/upd\.labDone = \{ \[unitId\]: \{ \[kind\]: b \} \}/.test(L), '★ labDone[關卡][種類]：0 也寫（排序大比拼過關給 0，原本因此沒有紀錄）');
  const reset = L.slice(L.indexOf('window.resetLevel = '), L.indexOf('window.resetLevel = ') + 1600);
  ok(/labDone: \{ \[unitId\]: deleteField\(\) \}/.test(reset), '　重置一關也清掉 labDone');
  const T = read('11502/teacher.html');
  ok(/sc\.labDone/.test(T) && /動手試一次（實驗室）/.test(T), '★ 教師端讀 labDone，每個實驗室各顯示一筆');
  ok(/const h = t => String/.test(T), '　鍵是學生寫的，畫進頁面前跳脫');
}

section('⑩ 闖關基地：Scratch 卡排第一（路線從程式設計開始）');
{
  const H = read('11502/hub.html');
  const m = H.slice(H.indexOf('const MODULES = ['), H.indexOf('const STAND_IN'));
  const ids = (m.match(/\{ id:'(\w+)'/g) || []).map(x => x.slice(6, -1));
  ok(ids[0] === 'scratch', '第一張是 Scratch（' + ids.join('、') + '）');
}

section('⑪ 第 6～10 關補「問題分析（精簡版）」');
{
  const W = {};
  new Function('window', read('11502/content/blocks.js'))(W);
  const LV = W.BLOCK_LEVELS;
  ['6-2-1', '6-2-2', '6-3-1', '6-3-2', '6-3-3'].forEach(id => {
    const a = LV[id].analysis;
    ok(a && a.qs.length === 2 && a.qs.filter(q => q.pick).length === 1 && a.qs.some(q => (q.asks || []).length >= 3) && a.write,
       id + '：兩問（一題圈選、一題 3 抽 1）＋收尾寫作');
  });
}

section('⑫ 概念檢測混一題動手題（quizDo）');
{
  const W = {};
  new Function('window', read('11502/content/blocks.js'))(W);
  const LV = W.BLOCK_LEVELS;
  const ids = Object.keys(LV);
  ok(ids.every(id => (LV[id].quizDo || []).length >= 1), '★ 十關都有動手題');
  ok(ids.every(id => LV[id].quizDo.every(x => (x.kind === 'order' && x.cards.length >= 4) || (x.kind === 'slide' && x.answer >= x.min && x.answer <= x.max))),
     '　拖卡片至少 4 張；滑桿的答案在範圍裡');
  ok(ids.every(id => LV[id].quizDo.every(x => x.why && x.hint)), '　每一題都有提示和解釋');

  let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) {}
  if (JSDOM) {
    const dom = new JSDOM('<div id="h"></div>');
    const w = dom.window;
    ['shared/answer.js', 'shared/quiz.js'].forEach(f => new Function('window', read(f))(w));
    const Q = w.QUIZ;
    const lv = LV['6-2-1'];
    const draws = Array.from({ length: 10 }, () => Q._pick(lv));
    ok(draws.every(it => it.length === 5 && it.filter(x => x.kind).length === 1), '★ 抽五題：一題動手題＋四題寫作（抽十次都一樣）');
    const ord = lv.quizDo.find(x => x.kind === 'order');
    ok(Q._judgeDo(ord, [0, 1, 2, 3]).level === 'full', '排對 ⇒ 講到重點');
    ok(Q._judgeDo(ord, [1, 0, 2, 3]).level === 'part', '相鄰兩張放反 ⇒ 講到一半');
    ok(Q._judgeDo(ord, [3, 2, 1, 0]).level === 'none', '亂排 ⇒ 還沒碰到');
    const sl = LV['6-3-3'].quizDo[0];
    ok(Q._judgeDo(sl, 54).level === 'full' && Q._judgeDo(sl, 52).level === 'part' && Q._judgeDo(sl, 40).level === 'none',
       '滑桿：54 對、差 3 以內一半、差太多沒有');
    ok(!/54|答案/.test(Q._judgeDo(sl, 40).why) && !/順序是/.test(Q._judgeDo(ord, [3, 2, 1, 0]).why), '　回饋不講正解');

    /* 畫面：動手題沒動過不能送出；▲▼ 排好之後送出，判成講到重點 */
    const host = w.document.getElementById('h');
    const one = Object.assign({}, lv, { quiz: lv.quiz, quizDo: [ord] });
    let got = null;
    Q.mount(host, one, { unit: '6-2-1', onPass: s => { got = s; }, onFail: s => { got = s; } });
    const tas = host.querySelectorAll('.qz-ta');
    ok(tas.length === 4 && host.querySelectorAll('.qz-do').length === 1, '畫面：四個作答框＋一題動手題');
    tas.forEach(t => { t.value = '我覺得要一個一個比，記住目前最小的位置，再往下一項'; t.dispatchEvent(new w.Event('input')); });
    ok(host.querySelector('#qz-go').disabled && /1 題沒做/.test(host.querySelector('#qz-go').textContent), '★ 動手題還沒動過 ⇒ 不能送出');
    const box = host.querySelector('.qz-ord');
    const order = () => [].map.call(box.querySelectorAll('.qz-card'), c => +c.dataset.k);
    ok(order().join() !== '0,1,2,3', '　卡片一開始是洗過的（不會剛好排對）');
    // 用 ▲ 排好：每一張依序往上推到它的位置
    for (let k = 0; k < 4; k++) {
      let guard = 0;
      while (order().indexOf(k) > k && guard++ < 10) box.querySelector('.qz-card[data-k="' + k + '"] .qz-mv[data-d="-1"]').onclick();
    }
    ok(order().join() === '0,1,2,3', '▲▼ 是退路：按得出正確順序');
    ok(!host.querySelector('#qz-go').disabled, '　動過了 ⇒ 可以送出');
  } else console.log('  （沒有 jsdom，畫面那段跳過）');
}

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
