/* 5016B（11501）題目框＋螢光筆（老師 2026-11-30）
   跑法：node shared/tests/qbox.test.js
   ★ 老師：「某些題目不是很明顯，加上『題目框』並放大強調，如果能有螢光筆特效強調也行」 */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };

const H = read('11501/5016b.html');
const m = H.match(/<style>\n\/\* ★ 老師 2026-11-30[\s\S]*?<\/style>/);
ok(!!m, '5016b.html 有題目框的樣式');
const css = m ? m[0] : '';
const CLS = { 'ul-ask': 'ultralab', 'mp-q': 'maplab', 'pt-q': 'potlab', 'rg-q': 'rgblab', 'dl-ask': 'doorlab', 'pj-ask': 'projlab' };
Object.keys(CLS).forEach(c => {
  ok(css.indexOf('.' + c) >= 0, '題目框套到 .' + c);
  ok(read('shared/' + CLS[c] + '.js').indexOf('class="' + c) >= 0, '   ' + CLS[c] + '.js 的題目真的用 .' + c + '（改名的話框會不見）');
});
['lightlab', 'fanlab', 'mixlab'].forEach(f => ok(read('shared/' + f + '.js').indexOf('class="dl-ask') >= 0, '   ' + f + '.js 的題目也用 .dl-ask'));
ok(/:is\(#warm-box, #lab-checks\)/.test(css), '★ 用 #warm-box／#lab-checks 拉高優先權（模組自己的樣式較晚注入，不然會被蓋掉）');
ok(H.indexOf('id="warm-box"') > 0 && H.indexOf('id="lab-checks"') > 0, '   這兩個容器在頁面上');
ok(/content:'❓ 題目'/.test(css) && /border-left-width:8px/.test(css) && /font-size:clamp\(17px/.test(css), '題目框：❓ 題目 標籤、左邊粗條、字放大');
ok(/\) b\{[\s\S]*background-size:0% 100%[\s\S]*animation:q-hl/.test(css) && /@keyframes q-hl\{ to\{ background-size:100% 100%; \} \}/.test(css), '★ 螢光筆：粗體關鍵字由左到右劃過去');
ok(/rgba\(250,204,21/.test(css), '   螢光筆和本頁紙膠帶風同一支黃色');
ok(/prefers-reduced-motion: reduce[\s\S]*animation:none; background-size:100% 100%/.test(css), '   系統設定「減少動態」時直接畫好，不播動畫');
['shared/labkit.js', 'shared/doorlab.js', 'shared/ultralab.js'].forEach(f =>
  ok(read(f).indexOf('❓ 題目') < 0, '   共用模組沒有被改（' + f + '）—— 只影響 11501 這一頁'));

/* ── 下學期（11502）：老師 11-30「將這個修改也套用到下學期的 5016B 專題設計」 ── */
const H2 = read('11502/5016b.html');
const m2 = H2.match(/<style>\n\/\* ★ 老師 2026-11-30[\s\S]*?<\/style>/);
ok(!!m2, '11502/5016b.html 也有題目框的樣式');
const css2 = m2 ? m2[0] : '';
ok(/\.q-box\{/.test(css2) && /content:'❓ 題目'/.test(css2) && /border-left-width:8px/.test(css2), '   同一套外觀：❓ 題目、左邊粗條、字放大');
ok(/\.q-box b\{[\s\S]*animation:q-hl/.test(css2) && /rgba\(250,204,21/.test(css2) && /prefers-reduced-motion/.test(css2), '   螢光筆＋減少動態');
[['第一節', '<p class="q-box">點一張卡片'],
 ['第二節 ①', '<label class="q-box" for="f-sense">'],
 ['第二節 ②', '<label class="q-box" for="f-cond">'],
 ['第二節 ③', '<label class="q-box" for="f-act">'],
 ['第三節', "if (work.sense) $('#p3-from').className = 'q-box';"],
 ['第四節', '<div class="q-box">\' +\n                        \'    ⚠️ <b>會動不算成功。</b>'],
 ['第五節', '<label class="q-box" for="note">']].forEach(x => ok(H2.indexOf(x[1]) >= 0, '★ ' + x[0] + '的題目套上題目框'));
ok((H2.replace(css2, '').match(/class="q-box"/g) || []).length === 6, '   HTML 裡一共 6 個（第三節由程式加上），沒有多套到說明文字');

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
