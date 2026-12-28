/* 下學期闖關路線：依進度解鎖（老師 2026-11-18 定案）
   跑法：node shared/tests/route.test.js
   ★ 這份測試就是老師核對過的那張「逐格開放狀態」表，一格一格釘住。 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const section = t => console.log('\n── ' + t + ' ──');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const w = {};
new Function('window', read('11502/config.js'))(w);
new Function('window', read('shared/grading.js'))(w);
new Function('window', read('shared/route.js'))(w);
const R = w.ROUTE, CFG = w.CONFIG, RT = CFG.ROUTE;
const ev = d => R.evaluate(RT, d, CFG.UNITS);
const U = ['4-2-1','4-2-2','4-2-3','4-3-1','6-1-1','6-2-1','6-2-2','6-3-1','6-3-2','6-3-3'];
const stars = (ids, n) => Object.fromEntries(ids.map(i => [i, n]));
const P = { s1: ['4-2-1','4-2-2','4-2-3','4-3-1'], s2: ['6-2-1','6-2-2'], s3: ['6-3-1','6-3-2'] };
const openU = r => U.filter(u => r.units[u]);
const has = (r, ...ids) => ids.every(x => r.sections[x]);
const none = (r, ...ids) => ids.every(x => !r.sections[x]);

section('① 設定本身');
ok(RT.stages.length === 3 && RT.stages.map(s => s.name).join() === '程式小畫家,排序大師,搜尋偵探', '三個 Stage 和名稱');
ok([].concat(...RT.stages.map(s => s.units)).join() === CFG.UNITS.map(u => u[0]).join(), '★★ 三個 Stage 的關卡剛好是 UNITS 的 10 關、順序一樣');
const social = read('11502/content/social.js');
const allSec = [].concat(...RT.stages.map(s => (s.sections || []).concat(s.extraSections || [])), RT.final.challenges);
ok(allSec.every(id => social.includes('id: "' + id + '"')), '★★ 閱讀小節／整章挑戰代號都在 content/social.js 裡');
ok(R.forDoc({}, null, { UNITS: [] }) === null && R.evaluate(null, {}) === null, '★ 沒有 ROUTE 的學期（11501）⇒ null，不套路線');

section('② Stage 1（開學）');
let r = ev({});
ok(r.stage === 1 && openU(r).join() === P.s1.join(), '★★★ 只開程式 1～4 關');
ok(r.thinkingMax === 0 && Object.keys(r.sections).length === 0, '★★ 運算思維、閱讀測驗都還沒開');
ok(r.next && /Stage 2/.test(r.next.title) && r.next.missing.length === 4 && /程式第 1 關 達到 2⭐/.test(r.next.missing[0]),
   '★★ 還差什麼：「程式第 1 關 達到 2⭐」…四關');
r = ev({ unitStars: stars(['4-2-1','4-2-2','4-2-3'], 3), play: {} });
ok(r.stage === 1 && r.next.missing.length === 1 && /程式第 4 關/.test(r.next.missing[0]), '　做了三關 ⇒ 只差第 4 關');
r = ev({ unitStars: Object.assign(stars(['4-2-1','4-2-2','4-2-3'], 3), { '4-3-1': 1 }) });
ok(r.stage === 1, '★ 1⭐（未滿 75 分）不算完成');

section('③ Stage 2：先做（運算思維＋6-2）');
const s1done = { unitStars: stars(P.s1, 2) };
r = ev(s1done);
ok(r.stage === 2 && r.done[1] === true, '★★★ 程式 1～4 都 ≥2⭐ ⇒ 進 Stage 2，Stage 1 徽章');
ok(r.thinkingMax === 5 && has(r, '6-2') && none(r, '6-1', '6-3', '5-1', '5-all', '6-all'), '★★★ 開運算思維（上限 5 題）＋閱讀 6-2，其他閱讀還沒開');
ok(openU(r).join() === P.s1.join(), '★★ 程式 5～7 還沒開');
ok(/Stage 2 的程式關卡/.test(r.next.title) && r.next.missing.some(m => /運算思維再完成 5 題/.test(m)) && r.next.missing.some(m => /6-2/.test(m)),
   '★★ 還差什麼：運算思維 5 題、6-2 至少 1⭐');
r = ev(Object.assign({ thinking: 5 }, s1done));
ok(openU(r).length === 4 && r.next.missing.length === 1 && /6-2/.test(r.next.missing[0]), '　運算思維 5 題但 6-2 還沒過 ⇒ 程式還不開');
r = ev(Object.assign({ secStars: { '6-2': 1 }, thinking: 4 }, s1done));
ok(openU(r).length === 4, '　6-2 過了但運算思維只有 4 題 ⇒ 程式還不開');

section('④ Stage 2：再做（程式 5～7）');
const s2pre = Object.assign({ thinking: 5, secStars: { '6-2': 1 } }, s1done);
r = ev(s2pre);
ok(openU(r).join() === P.s1.concat(['6-1-1','6-2-1','6-2-2']).join(), '★★★ 運算思維 5 張＋6-2 ≥1⭐ ⇒ 開程式 5～7 關');
ok(r.thinkingMax === 5, '★★★ 運算思維還是暫停在 5 題');
ok(/Stage 3/.test(r.next.title) && r.next.missing.some(m => /程式第 5 關 完成實作體驗/.test(m)), '★ 第 5 關不交作品：還差「完成實作體驗」');

section('⑤ Stage 3：先做（運算思維剩下 5 題＋6-1、6-3）');
const s2done = Object.assign({}, s2pre, { unitStars: Object.assign(stars(P.s1, 2), stars(P.s2, 3)), play: { '6-1-1': 1 } });
r = ev(s2done);
ok(r.stage === 3 && r.done[2] === true, '★★★ 程式 5～7 完成 ⇒ Stage 3，Stage 2 徽章');
ok(r.thinkingMax === 10 && has(r, '6-1', '6-2', '6-3') && none(r, '5-1', '5-all'), '★★★ 運算思維開到 10 題＋閱讀 6-1、6-3；第五章還沒開');
ok(!r.units['6-3-1'], '★★ 程式 8～10 還沒開');

section('⑥ Stage 3：再做（程式 8～10＋第五章）');
const s3pre = Object.assign({}, s2done, { thinking: 10, secStars: { '6-1': 1, '6-2': 3, '6-3': 2 } });
r = ev(s3pre);
ok(openU(r).length === 10 && has(r, '5-1', '5-2', '5-3', '5-4', '5-5') && none(r, '5-all', '6-all'),
   '★★★ 運算思維 10 張＋6-1、6-3 ≥1⭐ ⇒ 開程式 8～10 關＋第五章；整章挑戰還沒開');
ok(ev(Object.assign({}, s3pre, { thinking: 9 })).units['6-3-1'] !== true, '　運算思維 9 張 ⇒ 程式 8～10 不開');

section('⑦ Final（兩個整章挑戰）');
const s3done = Object.assign({}, s3pre, { unitStars: Object.assign({}, s3pre.unitStars, stars(P.s3, 2)), play: { '6-1-1': 1, '6-3-3': 1 } });
r = ev(s3done);
ok(r.done[3] === true && !r.final.open && /總複習/.test(r.next.title) && r.next.missing.length === 5,
   '★★ 程式 10 關完成但第五章還沒做 ⇒ 整章挑戰不開，還差 5-1～5-5');
r = ev(Object.assign({}, s3done, { secStars: Object.assign({}, s3done.secStars, stars(['5-1','5-2','5-3','5-4','5-5'], 1)) }));
ok(r.final.open && has(r, '5-all', '6-all') && r.stage === 4 && r.next === null, '★★★ 全部小節 ≥1⭐ ⇒ 兩個整章挑戰一起開，沒有下一道門');
ok(!r.final.done && ev(Object.assign({}, s3done, { secStars: Object.assign({}, s3done.secStars, stars(['5-1','5-2','5-3','5-4','5-5','5-all','6-all'], 1)) })).final.done,
   '★ 整章挑戰都 ≥1⭐ ⇒ 總複習徽章');

section('⑧ 已開放的不會關回去、前面的關卡可以回去重做');
r = ev(s3pre);
ok(P.s1.every(u => r.units[u]) && r.sections['6-2'], '★★ Stage 3 時 Stage 1 的關卡、6-2 都還開著（一二星可以重做）');

section('⑨ 老師放行（只開門、不給星星）');
r = ev({ stagePass: 2, unitStars: { '4-2-1': 3, '4-2-2': 3, '4-2-3': 3, '4-3-1': 1 } });
ok(r.stage === 2 && r.thinkingMax === 5 && has(r, '6-2'), '★★★ 放行到 Stage 2 ⇒ 第 4 關卡在 74 分也能開始做 Stage 2 的「先做」');
ok(!r.units['6-2-1'] && r.assumeCleared['4-3-1'], '★★ 但 Stage 2 的程式還是要先做完運算思維＋6-2（只開門）；Stage 1 的關卡當作已通過（給關卡順序鎖用）');
ok(r.unitStars === undefined, '　放行不改任何星數（evaluate 不寫資料）');
r = ev({ stagePass: 3 });
ok(r.stage === 3 && r.thinkingMax === 10 && has(r, '6-1', '6-3') && !r.units['6-3-1'], '★★ 放行到 Stage 3 ⇒ 開 Stage 3 的「先做」');

section('⑩ 備課模式');
r = ev({ openAll: true });
ok(openU(r).length === 10 && r.thinkingMax === Infinity && has(r, '5-1', '6-3', '5-all', '6-all') && r.next === null,
   '★★ 備課模式（OPEN_ALL_UNITS）⇒ 全部開放');

section('⑪ 從進度文件整理資料');
const doc = { modules: { scratch: { unitStars: { '4-2-1': 3 }, play: { '6-1-1': true } },
                         thinking: { units: { '1': { star: 2 }, '3': { star: 2 } } },
                         ethics: { units: { '6-2': { star: 2, score: 90 } } } },
              history: [{ module: 'thinking', unit: '3' }, { module: 'thinking', unit: '5' }] };
const d = R.fromProgress(doc, { stage_pass: 2 }, { OPEN_ALL_UNITS: false });
ok(d.thinking === 3 && d.secStars['6-2'] === 2 && d.unitStars['4-2-1'] === 3 && d.play['6-1-1'] && d.stagePass === 2 && d.openAll === false,
   '★★ 運算思維題數（units＋history 去重）、閱讀星數、程式星數、放行旗標都讀得到');
ok(R.fromProgress(null, null, {}).thinking === 0, '沒有資料 ⇒ 不丟例外');

section('⑫ 各頁都接上同一份判斷');
const pg = f => read(f);
['11502/hub.html','11502/scratch.html','11502/level.html','11502/social.html','11502/thinking.html','11502/teacher.html'].forEach(f =>
  ok(/<script src="\.\.\/shared\/route\.js"><\/script>/.test(pg(f)), '★ ' + f + ' 載入 shared/route.js'));
const hub = pg('11502/hub.html');
ok(/ROUTE\.forDoc\(data, isDemo \? null : state\.roster, window\.CONFIG\)/.test(hub) && /state\.roster = r;/.test(hub), '★★ 闖關基地：用進度＋名冊（放行旗標）算路線');
ok(/m\.id === 'ethics' && !Object\.keys\(RT\.sections\)\.length/.test(hub) && /m\.id === 'thinking' && !\(RT\.thinkingMax > 0\)/.test(hub),
   '★★ 闖關基地：閱讀測驗、運算思維在 Stage 2 之前是鎖住的灰卡');
ok(/function stageBoard\(rt, doc, roster\)/.test(hub) && /下一道門/.test(hub) && /🎖️/.test(hub), '★★ 闖關基地：Stage 看板（名稱、徽章、還差什麼）');
ok(/stageBoard\(RT, data, isDemo \? null : state\.roster\)/.test(hub), '　學習地圖拿得到進度和名冊');

section('⑫b 學習地圖（老師 2026-12-10：入口一眼看到進度）');
{
  const src = hub.slice(hub.indexOf('const secName ='), hub.indexOf('\n    function render('));
  const board = new Function('window', 'ROUTE', 'GRADING', src + '\nreturn stageBoard;')(w, R, w.GRADING);
  const doc = { modules: {
    scratch: { unitStars: { '4-2-1': 4, '4-2-2': 3, '4-2-3': 2, '4-3-1': 2 } },
    thinking: { units: { 1: { star: 2 }, 2: { star: 2 }, 3: { star: 1 } } },
    ethics: { units: { '6-2': { star: 2 } } } } };
  const rt = R.evaluate(RT, Object.assign(R.fromProgress(doc, null, CFG), { openAll: false }), CFG.UNITS);
  const h = board(rt, doc, null);
  const cards = h.split('relative rounded-2xl border-2').slice(1);
  ok(rt.stage === 2 && cards.length === 4, '四站：Stage 1～3＋Final');
  ok((h.match(/你在這裡/g) || []).length === 1 && /你在這裡/.test(cards[1]), '★★★ 「📍 你在這裡」只有一個，插在目前那一站（Stage 2）');
  ok(/🎖️/.test(cards[0]) && /通關！/.test(cards[0]) && /4\/4|通關！/.test(cards[0]), '★★ 完成的 Stage 1 換成徽章、標通關');
  ok(/⭐4/.test(cards[0]) && /⭐2/.test(cards[0]), '　完成的關卡附星數');
  /* 2026-12-24 老師同意改成可以點（原本點了沒反應，想複習要繞去闖關地圖）；✅ 和提示文字講清楚已經做完 */
  ok(/<a href="level\.html\?unit=4-2-1" title="已完成，點一下可以回去再看"/.test(h), '★★ 做完的關卡可以點回去複習，而且標明已完成');
  ok(/href="thinking\.html"/.test(cards[1]) && /3\/5/.test(cards[1]), '★★ Stage 2 先做：運算思維開放中、顯示 3/5');
  ok(/✅/.test(cards[1].split('閱讀 6-2')[0].slice(-200)) && /⭐2/.test(cards[1]), '　閱讀 6-2 已完成（1⭐ 以上）');
  /* 老師 2026-12-28：「只寫"閱讀 5-1"似乎不太清楚?」「為什麼點了"閱讀6-1"會跳出全部選單?」 */
  ok(/<a href="social\.html\?sec=6-2"/.test(cards[1]) && /閱讀 6-2 排序的原理與範例/.test(cards[1]) && /閱讀 5-1 媒體與資訊科技/.test(cards[2]), '★★ 閱讀寫出節名，點了直接打開那一節');
  { const c = {}; new Function('window', read('11502/content/social.js'))(c);
    const title = JSON.stringify(c.QUIZ_CONTENT), secs = [].concat(...RT.stages.map(s => (s.sections || []).concat(s.extraSections || [])));
    ok(secs.length === 8 && secs.every(x => CFG.SECTION_NAMES[x] && title.includes('"title":"' + x + ' ' + CFG.SECTION_NAMES[x] + '"')), '★ 節名和閱讀頁的標題一字不差（8 節）'); }
  ok(!/href="level\.html\?unit=6-2-1"/.test(h) && /第 6 關 選擇排序法/.test(cards[1]), '★★★ 先做還沒完成 ⇒ Stage 2 的程式關卡鎖住、點不進去（和路線同一份判斷）');
  ok(/第 5 關 排隊比高矮<span[^>]*>（體驗）/.test(cards[1]), '　不交作品的關標「體驗」');
  ok(!/href=/.test(cards[2]) && !/href=/.test(cards[3].split('看全部')[0]), '★★ 還沒到的 Stage 3、Final 沒有任何連結');
  ok(/第五章 整章挑戰/.test(cards[3]) && /第六章 整章挑戰/.test(cards[3]), '　Final 是兩個整章挑戰');
  ok(/下一道門/.test(h) && /運算思維再完成 2 題/.test(h), '★★ 最下面照舊講還差什麼');
  ok(/徽章 1 \/ 4/.test(h), '　徽章數 1/4');
  const rtAll = R.evaluate(RT, Object.assign(R.fromProgress(doc, null, CFG), { openAll: true }), CFG.UNITS);
  const hAll = board(rtAll, doc, null);
  ok(/href="level\.html\?unit=6-3-2"/.test(hAll) && /href="social\.html"/.test(hAll) && /備課模式/.test(hAll), '　備課模式：全部可以點、顯示橘色提示');
  const r1 = R.evaluate(RT, { unitStars: {} }, CFG.UNITS), h1 = board(r1, {}, null);
  ok(/你在這裡/.test(h1.split('relative rounded-2xl border-2')[1]) && /href="level\.html\?unit=4-2-1"/.test(h1) && /徽章 0 \/ 4/.test(h1),
     '★ 開學第一天：在 Stage 1，第 1 關可以點，徽章 0');
}
section('⑫c 基地頁只留一套入口（老師 2026-12-28：「為什麼會同時看到學習地圖 & 舊選單介面?」）');
{
  const src = hub.slice(hub.indexOf('const ON_MAP'), hub.indexOf('\n    function render('));
  const F = new Function('window', 'ROUTE', 'GRADING', src + '\nreturn { next: routeNext, board: stageBoard, onMap: ON_MAP };')(w, R, w.GRADING);
  const run = (doc, ros, all) => { const d = R.fromProgress(doc, ros, CFG); return F.next(R.evaluate(RT, Object.assign(d, { openAll: !!all }), CFG.UNITS), doc, ros); };
  const U = ids => ({ unitStars: ids.reduce((o, x) => (o[x] = 2, o), {}) }), S1 = ['4-2-1', '4-2-2', '4-2-3', '4-3-1'];
  const T = n => ({ units: Array.from({ length: n }).reduce((o, _, i) => (o[i + 1] = { star: 1 }, o), {}) }), E = ids => ({ units: ids.reduce((o, x) => (o[x] = { star: 1 }, o), {}) });
  const M = (sc, th, et) => ({ modules: { scratch: sc || {}, thinking: th || {}, ethics: et || {} } });
  let n = run({}, null);
  ok(n.href === 'level.html?unit=4-2-1' && /第 1 關/.test(n.title), '★★ 剛開學：直接連到第 1 關，不是程式設計的總覽');
  ok(run(M(U(['4-2-1'])), null).href === 'level.html?unit=4-2-2', '★★ 過了第 1 關 ⇒ 第 2 關');
  n = run(M(U(S1)), null);
  ok(n.href === 'thinking.html' && /Stage 2/.test(n.stage), '★★ Stage 1 做完 ⇒ 先做運算思維（和地圖的「① 先做」同一個順序）');
  ok(/閱讀 6-2/.test(run(M(U(S1), T(5)), null).title), '　運算思維 5 題 ⇒ 閱讀 6-2');
  ok(run(M(U(S1), T(5), E(['6-2'])), null).href === 'level.html?unit=6-1-1', '　先做都好了 ⇒ 第 5 關');
  const full = M(Object.assign(U(CFG.UNITS.map(u => u[0])), { play: { '6-1-1': 1, '6-3-3': 1 } }), T(10), E(['6-1', '6-2', '6-3', '5-1', '5-2', '5-3', '5-4', '5-5']));
  ok(/整章挑戰/.test(run(full, null).title), '　三個 Stage 都做完 ⇒ 整章挑戰');
  full.modules.ethics = E(['6-1', '6-2', '6-3', '5-1', '5-2', '5-3', '5-4', '5-5', '5-all', '6-all']);
  ok(run(full, null) === null, '★ 全部做完 ⇒ 沒有下一關');
  ok(run(M(), { stage_pass: 3 }).title.indexOf('運算思維') === 0, '★ 老師放行到 Stage 3 ⇒ 從 Stage 3 開始建議，不叫他回去做第 1 關');
  ok(run(M(U(['4-2-1'])), null, true).href === 'level.html?unit=4-2-2', '　備課模式：照地圖順序');
  /* 建議的那一關一定要點得進去：隨機進度跑 400 次，連結一定出現在地圖上 */
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; let bad = 0;
  for (let k = 0; k < 400; k++) { const doc = M(U(CFG.UNITS.map(u => u[0]).filter(() => rnd() < .6)), T(Math.floor(rnd() * 11)), E(['6-1', '6-2', '6-3', '5-1', '5-2', '5-3'].filter(() => rnd() < .6))), ros = rnd() < .3 ? { stage_pass: 1 + Math.floor(rnd() * 4) } : null;
    const rt = R.evaluate(RT, Object.assign(R.fromProgress(doc, ros, CFG), { openAll: false }), CFG.UNITS), x = F.next(rt, doc, ros); if (x && !F.board(rt, doc, ros).split('看全部')[0].includes('href="' + x.href + '"')) bad++; }
  ok(!bad, '★★★ 建議的那一關，地圖上一定也是開著的（400 種進度）', bad);
  ok(F.onMap.join() === 'scratch,ethics,thinking' && /const onCards = RT \? MODULES\.filter\(m => !ON_MAP\.includes\(m\.id\)\) : MODULES;/.test(hub) && /const cards = onCards\.map/.test(hub), '★★ 地圖上有的三張卡不再重複，只留專題；沒有路線的學期照舊');
  const b1 = F.board(R.evaluate(RT, { unitStars: {} }, CFG.UNITS), {}, null).split('看全部')[1];
  ok(/scratch\.html/.test(b1) && !/social\.html|thinking\.html/.test(b1), '★ 看全部：還沒開放的閱讀測驗、運算思維不給連結');
}
ok(/isOpenNow = m => \(.*\) && !routeLocked\(m\)/.test(hub), '★ 「建議下一關」不會指到被路線鎖住的模組');
for (const f of ['11502/scratch.html', '11502/level.html']) {
  const t = pg(f);
  ok(/RT && RT\.assumeCleared/.test(t) && /routeCap\(\)/.test(t) && /window\.applyRoute = function/.test(t),
     '★★★ ' + f + '：程式關卡兩道門（前一關＋路線），老師放行時前面的關卡當作已通過');
  ok(/COLLECTIONS\.ROSTER, sid/.test(t) && /window\.applyRoute\(snap\.exists\(\)/.test(t), '　' + f + '：讀名冊的放行旗標');
  ok(/if \(!RT\) return \(window\.CONFIG\.ROUTE && !OPEN_ALL\) \? window\.CONFIG\.ROUTE\.stages\[0\]\.units\.length : Infinity;/.test(t),
     '★ ' + f + '：路線還沒讀到之前只放行 Stage 1（不讓第 5 關閃一下開著）');
}
const qe = pg('shared/quiz-engine.js');
ok(/function routeOpen\(id\)/.test(qe) && /if \(!routeOpen\(id\)\)/.test(qe) && /loadRoute\(\)\.then\(function \(\) \{ paintRoute\(\);/.test(qe),
   '★★★ 閱讀測驗：還沒開放的小節／整章挑戰點不進去、按鈕上鎖、講清楚還差什麼');
ok(/doc: docAll/.test(pg('shared/report.js')) && /roster: roster/.test(pg('shared/report.js')), '　進度模組多了 doc()／roster()（給路線用）');
const th = pg('11502/thinking.html');
ok(/const capped = !allDone && doneCount >= routeMax;/.test(th) && /if \(capped\) return;/.test(th) && /disabled=\{allDone \|\| capped\}/.test(th),
   '★★★ 運算思維：到本階段上限就不開遊戲、證書製作反灰');
const te = pg('11502/teacher.html');
ok(/student\.__stagePass = Number\(r\.stage_pass\)/.test(te) && /window\.setStagePass = async function/.test(te) && /\{ merge: true \}/.test(te.slice(te.indexOf('window.setStagePass'))),
   '★★ 教師端：放行旗標存在名冊（merge，不洗掉別的欄位）');
ok(/routeDist\(filteredData\)/.test(te) && /routePanelHtml\(student\) \+ unitMatrixHtml\(student\)/.test(te), '★★ 教師端：全班 Stage 分布、學生明細有路線面板');
ok(!/ROUTE/.test(pg('11501/config.js')), '★ 11501 沒有 ROUTE（上學期不受影響）');

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
