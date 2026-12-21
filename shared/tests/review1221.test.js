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
  ok(!/上傳作品拿到/.test(text) && /程式拼圖拼對<\/b>就通關/.test(text), '說明：拼圖拼對就通關（不是「上傳作品拿到 2⭐」）');
  ok(!/確認理解/.test(text) && /動手試一次/.test(text) && /概念檢測/.test(text), '說明：步驟是現在的樣子（沒有「確認理解」，有動手試一次、概念檢測）');
  ok(!/流程圖/.test(text.replace(/\/\*[\s\S]*?\*\//g, ' ')), '說明：不再提「流程圖」（那是上學期）');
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
  ok(!/把流程圖寫成/.test(mods) && /拼對就通關/.test(mods), 'Scratch 卡：拼圖拼對就通關、上傳是加分');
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
  ok(read('shared/blocks.js').replace(/\s+/g, '').includes(shapes[0].replace(/\s+/g, '').slice(0, 60)), '　而且和程式拼圖（blocks.js 的 .bk）同一組數字');
  ['editlab', 'paramlab', 'anglelab'].forEach(f => ok(/function stackHtml\(L, P\)/.test(read('shared/' + f + '.js')) && /-mouth/.test(read('shared/' + f + '.js')),
    f + '：「重複」是 C 型、把裡面的積木包起來'));
}

section('⑦ 頁面風格（第 9 項）');
{
  ok(/ml-28 2xl:ml-0/.test(read('11502/5016b.html')), '5016B：標題讓出「← 返回基地」的位置');
  ['social', 'arena'].forEach(f => ok(/<link rel="stylesheet" href="\.\.\/shared\/theme\.css">/.test(read('11502/' + f + '.html')), f + '.html 載入全站主題（方格紙底）'));
}

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
