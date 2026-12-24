/* 測試帳號清單：兩個檔案必須一模一樣
   跑法：node shared/tests/testids.test.js

   ★ 為什麼需要這一份
     同一份清單存在兩個地方：

       shared/semester.js    前端的學期鎖（TEST_IDS）
       shared/firestore.rules 安全規則（isTestAccount）

     安全規則沒辦法載入 JS，所以只能複製一份 —— 這是沒得選的重複。
     而**沒得選的重複，就要有東西盯著它**。

   ★ 不一致會怎樣（兩個方向都很難查）
     · 只加在 semester.js  → 前端放行，寫進 Firestore 被規則擋下。
       畫面上是「做完了但星星沒出現」，主控台一行 permission-denied，
       而學生（或你）看到的只是「它壞了」。
     · 只加在 rules       → 規則放行，但前端的學期鎖先把人導走，
       根本走不到寫入那一步。

     兩種都不會有明確的錯誤訊息，只會「怪怪的」。 */
'use strict';
const fs = require('fs');
const path = require('path');

const js = fs.readFileSync(path.join(__dirname, '..', 'semester.js'), 'utf8');
const rules = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8');

let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };

/** 從一段程式碼裡把 ['a','b'] 這種清單抓出來 */
function ids(src, re) {
  const m = src.match(re);
  if (!m) return null;
  return (m[1].match(/'(\d+)'/g) || []).map(x => x.replace(/'/g, '')).sort();
}

const a = ids(js, /TEST_IDS = \[([^\]]*)\]/);
const b = ids(rules, /sid in \[([^\]]*)\]/);

ok(!!a, 'semester.js 找得到 TEST_IDS');
ok(!!b, 'firestore.rules 找得到 isTestAccount 的清單');
ok(a && b && a.join() === b.join(),
   '★ 兩邊必須一模一樣（semester.js: ' + (a || []).join('、') +
   '／rules: ' + (b || []).join('、') + '）');

/* 學號格式：auth.js 的 sidFromEmail() 只認「qfm ＋ 7 位數字」，
   而 guard.js 另外要求開頭是 14。格式不對的話，那個帳號
   **根本登不進學生流程**，加進清單也沒用。 */
(a || []).forEach(id => {
  ok(/^14\d{5}$/.test(id),
     '   ' + id + ' 的格式登得進去（guard.js 要 14 開頭、共 7 碼）');
});

/* ⚠️ 不可以留著範例值。
   1400000 是這個專案原本的佔位符 —— 它不是真的帳號，
   留著等於「以為設好了其實沒有」。 */
ok(!(a || []).includes('1400000'),
   '★ 不可以留著佔位符 1400000（那不是一個真的登得進去的帳號）');

/* 每一個都是「不受學期鎖限制」的帳號，所以不可以混進真的學生。
   2026-12-24 起開的是 12 個示範帳號（各班一個、座號 00）：
   00 結尾的不限數量；其他學號最多 3 個（臨時測試用）。 */
const others = (a || []).filter(id => !/00$/.test(id));
ok(others.length <= 3,
   '★ 除了示範帳號（00 結尾），其他學號不要超過 3 個 —— 免得把真的學生放進來（現在 ' + others.length + ' 個）');
ok(new Set(a || []).size === (a || []).length, '   沒有重複的學號');

/* ★ 空清單必須是「刻意關閉」，不是「不小心刪掉」
   2026-08-19 測試帳號 1410905 關閉之後，這份清單就是空的。
   問題是：空清單和「被誰誤刪了一行」長得一模一樣，而兩者的後果差很多 ——
   前者是「現在不該有人繞過學期鎖」，後者是「你以為還測得了下學期，其實不行」。
   ⇒ 要求原始碼裡留下 CLOSED 註記（關閉日期＋怎麼重開），
     讓「空的」這件事自己說得出理由。 */
if ((a || []).length === 0) {
  ok(/★ CLOSED \d{4}-\d{2}-\d{2}/.test(js),
     '★ 清單是空的，semester.js 要有 CLOSED 註記說明是刻意關閉（不是漏刪）');
  ok(/CLOSED[\s\S]{0,1200}?重新開一個測試帳號/.test(js),
     '   而且要寫清楚怎麼重開 —— 不然下次要測下學期會卡在「為什麼進不去」');
  ok(/★ CLOSED \d{4}-\d{2}-\d{2}/.test(rules),
     '★ 規則那邊也要有 CLOSED 註記 —— 它是唯一寫著「改完要按發布」的地方');
} else {
  ok(!/★ CLOSED/.test(js),
     '★ 清單有人了，就不可以還留著 CLOSED 註記（會讓人以為現在沒開）');
  ok(/★ OPEN \d{4}-\d{2}-\d{2}/.test(js) && /★ OPEN \d{4}-\d{2}-\d{2}/.test(rules),
     '★ 兩邊都要寫 OPEN ＋ 日期 —— 不然沒有人記得什麼時候開的、該不該關');
  ok(/OPEN[\s\S]{0,1200}?要關掉的時候/.test(js), '   而且要寫清楚怎麼關');
}

/* ⚠️ 函式本體不可以拆掉。
   清單空了很容易順手把 isTestAccount() 一起刪掉 ——
   但規則裡有四行 allow 還在呼叫它，Firestore 規則遇到未定義的函式
   會在「發布」那一步**整份編譯失敗**，於是整份規則一次都沒上線。
   這個專案 2026-08-06～08-11 就是這樣過了五天（症狀只有 permission-denied）。 */
ok(/function isTestAccount\(sid\)/.test(rules),
   '★ isTestAccount() 的函式本體還在（四行 allow 還在呼叫它，刪掉會整份規則發布失敗）');

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
