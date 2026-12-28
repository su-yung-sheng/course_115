/* 從地圖直接打開某一節閱讀：social.html?sec=6-1（老師 2026-12-28：「為什麼點了"閱讀6-1"會跳出全部選單?會不會之後可以跳著完成?」）
   跑法：node shared/tests/seclink.test.js   （需要 jsdom） */
'use strict';
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..', '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const wait = ms => new Promise(r => setTimeout(r, ms));

async function open(q, doc, hist) {
  const dom = new JSDOM('<!doctype html><body><div id="app"></div></body>', { runScripts: 'outside-only', url: 'https://x.tw/11502/social.html' + q });
  const w = dom.window;
  w.eval(read('11502/config.js').replace(/OPEN_ALL_UNITS:\s*[^,\n]+/, 'OPEN_ALL_UNITS: false'));
  w.eval(read('11502/content/social.js')); w.eval(read('11502/content/social.read.js'));
  ['shared/grading.js', 'shared/route.js', 'shared/anskey.js'].forEach(f => w.eval(read(f)));
  w.SSO = { me: () => ({ cls: '807', no: '0', name: '測試' }) };
  w.REPORT = { doc: async () => doc, roster: async () => null, get: async m => (doc.modules || {})[m] || null, history: async () => hist || [], qstat: async () => {}, unit: async () => {} };
  w.eval(read('shared/quiz-engine.js'));
  const $ = i => w.document.getElementById(i), vis = i => !!$(i) && !$(i).classList.contains('hidden');
  const cover = () => $('chapter-screen').classList.contains('qz-opening');
  const before = vis('chapter-screen') && !vis('study-screen'), covered = cover(), text = $('chapter-screen').getAttribute('data-opening') || '';
  await w.QUIZ.refreshBadges(); w.QUIZ.openLinked(); await wait(20);
  return { w, $, vis, before, covered, text, cover };
}
const S = (ids, sec, th) => ({ modules: {
  scratch: { unitStars: ids.reduce((o, x) => (o[x] = 4, o), {}) },
  thinking: { units: Array.from({ length: th || 0 }).reduce((o, _, i) => (o[i + 1] = { star: 2 }, o), {}) },
  ethics: { units: sec || {} } } });
const S1 = ['4-2-1', '4-2-2', '4-2-3', '4-3-1'], S2 = S1.concat(['6-1-1', '6-2-1', '6-2-2']);

(async () => {
  let r = await open('?sec=6-2', S(S1));
  ok(r.before && r.vis('study-screen') && /^6-2 /.test(r.$('study-title').textContent), '★★★ 開放中的 6-2 ⇒ 直接打開 6-2，不停在選單');
  ok(r.covered && /正在打開「6-2 排序的原理與範例」/.test(r.text) && !r.cover(), '★★ 讀進度的時候寫「正在打開 6-2…」，不會先閃一下選單；打開後遮的東西收掉');
  ok(r.w.location.search === '', '★ 網址的 ?sec 拿掉 ⇒ 重新整理不會又跳進去');
  r.$('back-chapters-btn').click(); r.w.QUIZ.openLinked(); await wait(10);
  ok(r.vis('chapter-screen') && !r.vis('study-screen'), '　回選單之後不會再自己打開');

  r = await open('?sec=6-1', S(S1));
  ok(!r.vis('study-screen') && r.vis('chapter-screen') && /還差/.test(r.$('route-note').textContent) && !r.cover(), '★★★ Stage 2 時直接打網址開 6-1（Stage 3 才開）⇒ 進不去，講還差什麼');
  r = await open('?sec=5-1', S(S2, { '6-2': { star: 1 } }, 5));
  ok(!r.vis('study-screen'), '★★ 剛到 Stage 3，第五章還沒開 ⇒ 進不去');
  r = await open('?sec=6-all', S(S2, { '6-2': { star: 1 }, '6-1': { star: 1 }, '6-3': { star: 1 } }, 10));
  ok(!r.vis('study-screen'), '★★ 整章挑戰還沒開 ⇒ 進不去');
  r = await open('?sec=6-1', S([]));
  ok(!r.vis('study-screen'), '★★ 剛開學 ⇒ 什麼閱讀都進不去');

  r = await open('?sec=6-2', S(S1, { '6-2': { star: 3 } }), [{ at: 1, score: 100, duration: '01:00' }]);
  ok(!r.vis('study-screen') && r.vis('action-modal') && r.vis('chapter-screen') && r.$('hist-again').classList.contains('hidden') && !r.cover(), '★★ 已經滿星 ⇒ 看到過關紀錄，不能再挑戰（和從選單點一樣）');
  r = await open('?sec=<b>x', S(S1)); ok(r.vis('chapter-screen') && !r.vis('study-screen') && !r.covered, '　亂打代號 ⇒ 停在選單');
  r = await open('', S(S1)); ok(r.vis('chapter-screen') && !r.vis('study-screen') && !r.covered, '　沒帶 ?sec ⇒ 和以前一樣停在選單');
  const FB = read('shared/quiz-firebase.js');
  ok((FB.match(/QUIZ\.refreshBadges\(\)\.then\(QUIZ\.openLinked\)/g) || []).length === 2, '★ 登入好、進度讀完之後才打開（兩條登入路徑都有接）');
  console.log(`\n通過 ${pass}／失敗 ${fail}`); process.exit(fail ? 1 : 0);
})();
