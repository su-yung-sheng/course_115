/* 運算思維：拿到證書之後的行為
   跑法：node shared/tests/thinkingdone.test.js

   ★ 老師 2026-09-21：「十張證書拿到，證書上傳按鍵反灰，不能再按；
     挑戰清單的連結也只顯示通關人數，不會再跳出遊戲畫面
     （這個在有證書後就可以關閉）」。
   ⇒ 兩條規則，範圍不一樣：
     · 每一關：拿到那一關的證書 ⇒ 點它只顯示本班通關人數，不開遊戲視窗
     · 全部十關：拿滿 ⇒ 「證書製作」反灰 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const section = t => console.log('\n── ' + t + ' ──');

/* ★ 2026-09-21 老師：「11502 一併調整」—— 兩個學期同一套行為，同一份測試各跑一次。
   ⚠️ 只測一個學期的話，另一個學期被改壞了也不會有人發現。 */
for (const TERM of ['11501', '11502']) {
console.log('\n════════ ' + TERM + '/thinking.html ════════');
const SRC = fs.readFileSync(path.join(ROOT, TERM, 'thinking.html'), 'utf8');
/* ⚠️⚠️ 「程式裡不可以出現 X」的檢查一定要先拿掉註解。
   這個 repo 已經栽在同一件事上五次：註解為了解釋「原本哪裡錯」而引用了
   那段錯的寫法，檢查比對到註解，在程式正確時變紅。
   本檔的 isDone 註解就引用了「completedChallenges.includes() 會判不出來」。 */
const CODE = SRC.replace(/\/\*[\s\S]*?\*\//g, '');

section('★★★ 判斷邏輯（抽出來真的跑一次）');
const logic = (CODE.match(/const doneSet = [\s\S]*?const allDone = [^\n]*\n/) || [''])[0];
const opener = (CODE.match(/const handleOpenChallenge = \(challenge\) => \{[\s\S]*?\n            \};/) || [''])[0];
ok(logic.length > 0, '找得到 doneSet／isDone／allDone');
ok(opener.length > 0, '找得到 handleOpenChallenge');

const CH = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, title: 'T' + (i + 1), url: 'u' + (i + 1) }));
function run(completed, capped) {
  const opened = [], selected = [];
  const ctx = {
    /* capped：闖關路線到本階段上限（11502，2026-11-18）。11501 沒有路線，這裡給 false 就是原本的行為。 */
    capped: !!capped,
    completedChallenges: completed, challenges: CH,
    setSelectedChallenge: c => selected.push(c.id),
    window: { open: (u) => opened.push(u), screen: { width: 1920, height: 1080 } },
  };
  vm.createContext(ctx);
  vm.runInContext(logic + opener + '\nthis.isDone = isDone; this.allDone = allDone; this.h = handleOpenChallenge;', ctx);
  return { ctx, opened, selected };
}

{
  const r = run([1, 2, 3]);
  r.ctx.h(CH[1]);                       // 第 2 關：已通關
  ok(r.opened.length === 0,
     '★★★ 已拿到證書的關卡，點了**不開**遊戲視窗');
  ok(r.selected[0] === 2,
     '★★★ 但仍然要選取它 —— 右邊才會顯示本班通關人數（那個數字靠 selectedChallenge 觸發）');
  r.ctx.h(CH[4]);                       // 第 5 關：還沒通關
  ok(r.opened.length === 1 && r.opened[0] === 'u5',
     '★★★ 還沒通關的關卡照常開遊戲視窗');
  ok(r.ctx.allDone === false, '三關而已 ⇒ 不可以鎖上傳');
}
if (TERM === '11502') {
  const r = run([1, 2, 3, 4, 5], true);
  r.ctx.h(CH[6]);
  ok(r.opened.length === 0 && r.selected[0] === 7,
     '★★ 11502 闖關路線到本階段上限（例如 Stage 2 的 5 題）⇒ 還沒拿到的關卡也不開遊戲，但仍然選取');
}
{
  /* ⚠️ completed 存在 Firestore，歷史資料的編號可能是字串 */
  const r = run(['1', '2', 3]);
  ok(r.ctx.isDone(1) && r.ctx.isDone(2) && r.ctx.isDone('3'),
     '★★★ 編號是字串或數字都要認得 —— 型別對不上會變成「打勾了卻還跳遊戲」');
  r.ctx.h(CH[0]);
  ok(r.opened.length === 0, '★★ 存成字串 "1" 的第 1 關，點了也不開視窗');
}
{
  /* ⚠️ 十關全拿要用 every，不可以用 length >= 10 */
  const r = run([1, 2, 3, 4, 5, 6, 7, 8, 9, 9]);
  ok(r.ctx.allDone === false,
     '★★★ 九關＋一筆重複（長度剛好 10）⇒ **不可以**鎖上傳 —— '
     + '用 length >= 10 判斷的話，這個學生第 10 關就交不出來了');
}
{
  const r = run(['1', 2, 3, 4, 5, 6, 7, 8, 9, '10']);
  ok(r.ctx.allDone === true, '★★★ 十關都有（型別混著）⇒ 鎖上傳');
}
{
  const r = run([]);
  ok(r.ctx.allDone === false, '一關都沒有 ⇒ 不鎖');
  const r2 = run(undefined);
  ok(r2.ctx.allDone === false, '★ completedChallenges 還沒載入（undefined）也不可以爆');
}

section('★★ 畫面上四個地方用的是同一個判斷');
{
  /* ⚠️ 打勾、開不開視窗、右邊顯示什麼、上傳鈕灰不灰 —— 各寫各的話，
     只要有一處型別沒對齊，畫面就會自相矛盾。 */
  ok(!/completedChallenges\.includes\(challenge\.id\)/.test(CODE),
     '★★★ 清單的打勾不可以再用 completedChallenges.includes（型別不一致會和 isDone 判得不一樣）');
  if (TERM === '11502') {      // 2026-12-28 起是有縮圖的卡片
    ok(/const done = isDone\(challenge\.id\), lock = capped && !done/.test(CODE) && /\{done && <span[^>]*>✔ 已通關<\/span>\}/.test(CODE) && !/<Icons\.Play className=\{/.test(CODE),
       '★★ 卡片的「已通關」「🔒」都用同一個 isDone；沒有「播放」圖示');
  } else {
  ok(/isDone\(challenge\.id\) && \(\s*<i className=\{`fa-solid fa-circle-check/.test(CODE),
     '★★ 清單的打勾改用 isDone');
  ok(/isDone\(challenge\.id\)\s*\?\s*<i className=\{`fa-solid fa-users/.test(CODE),
     '★★ 已通關的關卡，右側圖示不再是「播放」 —— 畫著播放鍵卻不播，學生會以為壞掉一直按');
  }
}

section('★★ 選到已通關的題目：只說已通關、顯示人數');
if (TERM === '11502') {
  const src = CODE.replace(/\r/g, ''), a = src.indexOf("? <span>🏆 你已經通關"), b = src.indexOf(': capped', a), branch = src.slice(a, b);
  ok(a > 0 && b > a && !/handleOpenChallenge|重新打開/.test(branch), '★★★ 已通關的那一條不可以開得出遊戲');
  ok(/本班 \{n\} 人通關/.test(src) && /n = passCount\(challenge\.id\)/.test(src), '★★★ 每張卡片都看得到本班幾人通關');
  ok(/where\('classRoom', 'in'/.test(src) && (src.match(/fbStore\.getDocs\(/g) || []).length === 1, '★★★ 只查自己班、全頁共用一份 —— 原本每點一題就把全年級讀一遍');
} else {
  const i = CODE.indexOf('selectedChallenge && isDone(selectedChallenge.id) ?');
  ok(i > 0, '★★ 右邊有「已通關」專用的分支');
  const branch = i > 0 ? CODE.slice(i, CODE.indexOf(') : selectedChallenge ? (', i)) : '';
  ok(/本班已通關/.test(branch) && /classPassCount/.test(branch),
     '★★★ 已通關的分支要顯示本班通關人數（這是老師要的那個畫面）');
  ok(!/handleOpenChallenge/.test(branch) && !/重新開啟視窗/.test(branch),
     '★★★ 已通關的分支**不可以**有「點此重新開啟視窗」—— 不然從右邊還是開得出遊戲');
  ok(!/正在執行/.test(branch),
     '★ 已通關的分支不要寫「正在執行」—— 根本沒開');
}

section('★★ 十關全拿：證書製作反灰');
{
  /* 11502 多了闖關路線的上限（capped，2026-11-18）：條件變成 allDone || capped，兩學期都要擋住十關全拿 */
  const btn = (CODE.match(/<button\s+onClick=\{\(\) => \{ if \(!allDone( && !capped)?\) setShowCertModal\(true\); \}\}[\s\S]*?<\/button>/) || [''])[0];
  ok(btn.length > 0, '找得到證書製作按鈕');
  ok(/disabled=\{allDone( \|\| capped)?\}/.test(btn),
     '★★★ 要用 disabled —— 只改顏色的話還是按得下去');
  ok(/if \(!allDone( && !capped)?\) setShowCertModal/.test(btn),
     '★★ onClick 裡也要擋一次（disabled 被瀏覽器外掛或開發者工具拿掉時的保險）');
  ok(/cursor-not-allowed/.test(btn) && /bg-slate-300/.test(btn), '★ 反灰的樣式');
  ok(/十關全部通關/.test(btn),
     '★★ 反灰時要換字 —— 只變灰不說為什麼，學生會以為壞掉了');
}

section('★ 語法（JSX 要編譯得過）');
{
  let babel = null;
  try { babel = require('@babel/standalone'); } catch (e) { babel = null; }
  if (!babel) {
    console.log('  ⏭️  跳過：沒有 @babel/standalone（npm i --no-save @babel/standalone 就能測）');
  } else {
    const m = SRC.match(/<script type="text\/babel"[^>]*>([\s\S]*?)<\/script>/);
    let err = '';
    try { babel.transform(m[1], { presets: ['react'] }); } catch (e) { err = e.message.split('\n')[0]; }
    ok(!err, '★★★ ' + TERM + '/thinking.html 的 JSX 編譯得過' + (err ? '　←　' + err : ''));
  }
}

}

/* 老師 2026-12-28：「由學習地圖進入運算思維,就沒有證書的選單了?」—— 視窗窄於 1024 時，證書那一塊被切掉又捲不到 */
{
  const T = require('fs').readFileSync(require('path').join(__dirname, '..', '..', '11502', 'thinking.html'), 'utf8');
  const main = (T.match(/<main className="([^"]+)"/) || [])[1] || '';
  ok(/overflow-y-auto/.test(main) && !/(^|\s)overflow-hidden/.test(main), '★★ 11502 運算思維：窄視窗整頁可以捲（「我的證書」不會被切掉）');
  ok(T.indexOf('</i>我的證書') > 0 && T.indexOf('</i>我的證書') < T.indexOf('aria-label="挑戰清單"'), '★ 任何寬度「我的證書／證書製作」排在挑戰清單上面');
  /* 老師 2026-12-28：「一次顯示全部,會不會有人一口氣做超過五個?這個五個怎麼統計?」 */
  ok(/if \(capped\) return;/.test(T) && /routeStop && !\(isDone && isDone\(matched\.id\)\)/.test(T), '★★ 滿 5 題 ⇒ 其他題目打不開；沒關掉的上傳視窗也不能接著傳第 6 張');
  ok(/'這個階段任選 ' \+ goalN \+ ' 題'/.test(T) && /已完成 \{Math\.min\(doneCount, goalN\)\}／\{goalN\}/.test(T), '★ 上面寫「這個階段任選 5 題　已完成 n／5」');
  /* 老師 2026-12-28：「重新設計運算思維挑戰的介面,重新排版,加入縮圖如何?」 */
  const w = {}; new Function('window', require('fs').readFileSync(require('path').join(__dirname, '..', '..', '11502', 'content', 'ctthumbs.js'), 'utf8'))(w);
  const ids = [...T.matchAll(/\{ id: (\d+), title: "/g)].map(m => m[1]);
  ok(ids.length === 10 && ids.every(i => /^<svg[\s\S]*<\/svg>$/.test(w.CT_THUMBS[i]) && !/NaN|undefined|<image|href=/.test(w.CT_THUMBS[i])), '★ 十題都有縮圖，而且是自己畫的向量圖（沒有外連圖片）');
}

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
