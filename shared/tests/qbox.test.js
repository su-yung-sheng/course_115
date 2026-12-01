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

/* ── 題目裡的數字放大（老師 12-01：「第一課的 "50" 公分 "6" 毫秒 還是不太明顯」）── */
ok(/\.q-num\{[\s\S]*font-size:1\.45em[\s\S]*color:#c2410c/.test(H), '★ 數字的樣式：放大、加粗、深橘色、螢光筆');
const qs = H.indexOf('const Q_NUM = (function'), qe = H.indexOf('})();', qs) + 5;
ok(/#lab-checks \.dl-cell\{[^}]*font-size:16px[^}]*color:#c2410c/.test(H) && /#lab-checks \.dl-cell\.open\{/.test(H) && /#lab-checks \.mx-num\{[^}]*font-size:28px/.test(H) &&
   /'\.dl-cell\{/.test(read('shared/labkit.js')) && /'\.mx-num\{/.test(read('shared/mixlab.js')),
   '★ 畫成格子的數字也放大（第一節檢核 A 的距離那一排、第四節檢核 A 的紅綠藍數值）；量完的綠／紅格照舊');
ok(qs > 0 && /\['warm-box', 'lab-checks', 'sim-tasks'\]/.test(H.slice(qs, qe)) && /MutationObserver/.test(H.slice(qs, qe)), '   暖身、檢核、模擬任務重畫後自動標數字');
let JSDOM; try { JSDOM = require('jsdom').JSDOM; } catch (e) {}
if (JSDOM) {
  const dom = new JSDOM('<!doctype html><body><div id="warm-box">' +
    '<div class="ul-card">聲音<b>去了又回來</b>，這一趟一共走了 <b>50</b> 公分。</div>' +
    '<div class="ul-ask">來回一共花了 6 毫秒，物體離感測器多遠？</div>' +
    '<button class="ul-opt">選項 34 公分</button><input class="ul-num" value="12">' +
    '<div class="ul-msg">答錯了，再算一次 20</div></div>' +
    '<div id="lab-checks"><div class="dl-ask">🔧 第 2 輪：轉速 −250 到 250，A7 讀到 1023，等 1.5 秒' +
    '<span class="dl-note">門開到大約 <b>80%</b>，讀法：從 35 到 0</span><span style="font-family:monospace">對應（距離，99→0）</span></div><button class="dl-opt">把門檻改成 5</button></div>' +
    '<div id="sim-tasks"><li data-task="0"><div class="flex-1"><b>任務 1</b>　讓<b>第 3 顆</b>燈亮</div></li></div></body>', { runScripts: 'outside-only' });
  const w = dom.window;
  w.eval(H.slice(qs, qe) + ';window.Q_NUM=Q_NUM;');
  w.Q_NUM.run(w.document);
  const nums = [...w.document.querySelectorAll('.q-num')].map(e => e.textContent);
  ok(nums.indexOf('50') >= 0 && nums.indexOf('6 毫秒') >= 0, '★★ 第一課：「50」公分、「6 毫秒」被標出來（' + nums.join('／') + '）');
  ok(nums.indexOf('−250') >= 0 && nums.indexOf('250') >= 0 && nums.indexOf('1.5 秒') >= 0 && nums.indexOf('80%') >= 0, '   負數（全形 −）、小數、百分比、單位都包在一起');
  ok(nums.indexOf('3') >= 0, '   「第 3 顆」是目標 ⇒ 標');
  ok(nums.indexOf('35') < 0 && nums.indexOf('99') < 0, '   小字說明只標粗體裡的數字；程式那一行（等寬字）不標');
  ok(nums.indexOf('2') < 0 && nums.indexOf('1') < 0, '   「第 2 輪」「任務 1」是編號 ⇒ 不標');
  ok(nums.indexOf('7') < 0 && nums.indexOf('1023') >= 0, '   「A7」是腳位名稱 ⇒ 不標；1023 標');
  ok(!w.document.querySelector('button .q-num, .ul-msg .q-num') && w.document.querySelector('input').value === '12', '   選項按鈕、作答回饋、輸入框不碰');
  const before = w.document.body.innerHTML; w.Q_NUM.run(w.document);
  ok(w.document.body.innerHTML === before, '   跑第二次不會重複包（重畫後的連鎖觸發會停下來）');
}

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
