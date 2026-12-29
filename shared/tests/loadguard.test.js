/* 檔案沒載到時的保護（shared/semester.js 後半、shared/quiz-engine.js 的 readBroken）
   跑法：node shared/tests/loadguard.test.js   （流程部分需要 jsdom）
   ★ 2026-12-29 線上實測遇到：GitHub Pages 對段落題庫回 503，閱讀頁默默退回舊題庫（不用讀課文就能過）。 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* 靜態：每一頁引用的自家程式檔都要存在 —— 少一支就會每次都跳出保護畫面 */
const pages = []; ['.', '11501', '11502', 'shared'].forEach(d => fs.readdirSync(path.join(ROOT, d)).filter(f => /\.html$/.test(f) && f !== 'template.html').forEach(f => pages.push(path.join(d, f))));
const lost = [];
pages.forEach(p => { const h = rd(p).replace(/<!--[\s\S]*?-->/g, ''); (h.match(/<script[^>]*\ssrc="[^"]+"/g) || []).forEach(t => {
  const s = t.match(/src="([^"]+)"/)[1].split('?')[0]; if (/^(https?:)?\/\//.test(s) || /['+$]/.test(s)) return;
  if (!fs.existsSync(path.join(ROOT, path.dirname(p), s))) lost.push(p + ' → ' + s); }); });
ok(pages.length > 20 && !lost.length, '★★★ ' + pages.length + ' 頁引用的程式檔都存在' + (lost.length ? '：缺 ' + lost.join('、') : ''));
['11501', '11502'].forEach(t => fs.readdirSync(path.join(ROOT, t)).filter(f => /^(hub|level|scratch|flowchart|social|cyberethics|thinking|5016b|arena|warmup|lighthouse|morningstar)\.html$/.test(f)).forEach(f => {
  const s = [...rd(t + '/' + f).matchAll(/<script[^>]*\ssrc="(?!https?:)([^"]+)"/g)].map(m => m[1]);
  ok(s.findIndex(x => /semester\.js/.test(x)) === 1 && s[0] === 'config.js', t + '/' + f + '：config.js、semester.js 排在最前面（保護才蓋得到後面每一支）'); }));
const eng = rd('shared/quiz-engine.js');
ok(/function proceedToStudy\(id\) \{\s*if \(readBroken\(\)\)/.test(eng) && /function startQuiz\(\) \{\s*if \(readBroken\(\)\)/.test(eng), '★★★ 段落題庫沒載到 ⇒ 不退回舊題庫，請他重新載入');

let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('（流程測試需要 jsdom）\n通過 ' + pass + '／失敗 ' + fail); process.exit(fail ? 1 : 0); }
const SEM = rd('shared/semester.js');
function boot(url, html, store) {
  const w = new JSDOM('<!DOCTYPE html><body>' + (html || '') + '</body>', { url, runScripts: 'outside-only' }).window;
  if (store) Object.keys(store).forEach(k => w.sessionStorage.setItem(k, store[k]));
  w.CONFIG = /noconfig/.test(url) ? undefined : { TERM: '' }; w.setTimeout = () => 0; w.eval(SEM); return w;
}
const U = 'https://x/course_115/shared/p.html', K = 'loadretry:/course_115/shared/p.html';
const miss = (w, src) => { const s = w.document.createElement('script'); s.src = src; Object.defineProperty(s, 'src', { value: new w.URL(src, w.location.href).href }); w.document.head.appendChild(s); s.dispatchEvent(new w.Event('error')); return w.document.getElementById('load-guard'); };
(async () => {
  let w = boot(U); let g = miss(w, 'a/read.js');
  ok(g && /正在重新載入/.test(g.textContent) && /沒載到：read\.js/.test(g.textContent) && w.sessionStorage.getItem(K) === '1', '★★ 自家的檔案沒載到 ⇒ 蓋住畫面、記一次、自動重載');
  w = boot(U, '', { [K]: '2' }); g = miss(w, 'a/read.js');
  ok(g && /頁面沒有載入完整/.test(g.textContent) && /給老師看/.test(g.textContent) && w.sessionStorage.getItem(K) === '2', '★★ 自動試過 2 次 ⇒ 不再自動重載，留下說明和按鈕');
  ok(!miss(boot(U), 'https://cdn.example.com/x.js'), '外部網站的檔案不管');
  w = boot(U, '', { [K]: '1' }); await new Promise(r => w.addEventListener('load', r));
  ok(w.sessionStorage.getItem(K) === null && !miss(w, 'late.js'), '載入完整 ⇒ 次數歸零；之後才加的檔案不管');
  ok(!!boot(U + '?noconfig', '<script src="config.js"></script>').document.getElementById('load-guard'), '★ config.js 比它早 ⇒ 用 CONFIG 有沒有出現判斷');
  console.log('\n通過 ' + pass + '／失敗 ' + fail); process.exit(fail ? 1 : 0);
})();
