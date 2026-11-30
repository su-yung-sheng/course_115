/* 下學期（11502）5016B Arduino 智慧專題：存檔、成績、通關（老師 2026-11-30）
   跑法：node shared/tests/arduinolab.test.js   （需要 jsdom）
   ★ 老師：「存檔、成績、通關一起規劃」
       · 通關：每節都要老師通關才開下一節
       · 配分：重作品 —— 第 1～3 節各 10、第 4 節 30（模擬 10＋驗收原型 20）、第 5 節 40（作品卡 10＋驗收發表 30）
       · 第五節文字題：加標準＋三層提示 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const section = t => console.log('\n── ' + t + ' ──');
const tick = (ms) => new Promise(r => setTimeout(r, ms || 20));

const W0 = {};
new Function('window', read('shared/labscore.js'))(W0);
const L1 = W0.LABSCORE, L2 = L1.forTerm('11502');

section('① 規則（labscore.js 的 forTerm）');
ok(L1.forTerm('11501') === L1 && L1.forTerm() === L1 && L2 !== L1, '★ 上學期的呼叫端不必改（LABSCORE＝上學期）；forTerm(\'11502\') 是另一份');
ok(L1.FIELD === 'arduino_json' && L2.FIELD === 'arduino_11502_json', '★★ 名冊欄位分開（名冊兩學期共用，不可以混在一起）');
ok(JSON.stringify(L2.POINTS) === JSON.stringify({ u1: { done: 10, verify: 0 }, u2: { done: 10, verify: 0 }, u3: { done: 10, verify: 0 }, u4: { done: 10, verify: 20 }, u5: { done: 10, verify: 30 } }) &&
   L2.score({}).max === 100, '★ 配分＝重作品：10／10／10／30（10＋20）／40（10＋30），滿分 100');
const H2 = read('11502/5016b.html');
ok(L2.LESSONS.every(u => H2.indexOf('title: "' + L2.TITLES[u] + '"') >= 0), '   各節名稱＝頁面卡片標題');
{
  const info = L2.fromRoster({ arduino_11502_json: JSON.stringify({ ok: { u1: { at: 1 } } }), arduino_json: JSON.stringify({ ok: { u1: {}, u2: {}, u3: {} } }) });
  ok(L2.openUpTo({}, info) === 2, '★★ 每節都要老師通關：第 1 節通關 ⇒ 開到第 2 節（上學期的通關不算數）');
  ok(L2.openUpTo({ u1: { done: { at: 1 } }, u2: { done: { at: 1 } } }, info) === 2, '   學生自己做完第 2 節，老師還沒通關 ⇒ 不開第 3 節');
  ok(L2.openUpTo({}, L2.fromRoster({ arduino_11502_json: '{"open":4}' })) === 4 && L2.openUpTo({}, null, true) === 5, '   老師放行、備課模式照樣有用');
  const sc = L2.score({ u1: { done: { at: 1 } }, u4: { done: { at: 1 } } }, L2.fromRoster({ arduino_11502_json: JSON.stringify({ ok: { u1: {}, u4: {} } }) }));
  ok(sc.total === 40 && sc.parts.u1.pts === 10 && sc.parts.u4.pts === 30 && sc.done === 2, '   分數：第 1 節 10＋第 4 節 30（模擬 10＋驗收原型 20）＝ 40');
  ok(L2.status({}, null) === 'todo' && L2.status({ u1: { done: { at: 1 } } }, null) === 'in-progress', '   狀態：沒做／進行中');
  ok(/等老師通關/.test(L2.lockText(2, { u1: { done: { at: 1 } } })) && /要先完成/.test(L2.lockText(3, {})), '   鎖住的原因：做完在等老師／還沒做完');
  ok(L2.partName('u4', 'verify') === '老師驗收原型' && L2.partName('u5', 'done') === '作品卡', '   每一格的名稱');
}
ok(Object.isFrozen(L2) && Object.isFrozen(L2.POINTS.u5) && Object.isFrozen(L1.POINTS.u1), '★ 規則凍住（主控台改不了配分）');

section('② 教師端：入口、獨立頁 ?term=11502');
ok(/<a href="\.\.\/shared\/labpass\.html\?term=11502" data-bust/.test(read('11502/teacher.html')), '★ 11502 教師端有「🔧 5016B 專題」（同一頁 labpass.html，?term=11502）');
const P = read('shared/labpass.html');
ok(/window\.LABSCORE\.forTerm\(window\.__TERM\)/.test(P) && /L\.FIELD/.test(P) && !/arduino_json: raw/.test(P), '★★ 獨立頁跟著學期拿規則、寫那個學期自己的名冊欄位');

let JSDOM; try { JSDOM = require('jsdom').JSDOM; } catch (e) {}
if (!JSDOM) { console.log('（沒有 jsdom，略過畫面測試）'); finish(); }
else run().then(finish, e => { console.log(e); fail++; finish(); });

async function run() {
  /* ── 教師端獨立頁（假的 adapter）── */
  {
    const s0 = P.indexOf('window.LABPASS = (function'), s1 = P.indexOf('</script>', s0);
    const dom = new JSDOM('<!doctype html><body><div id="app"></div><div id="toast"></div></body>', { runScripts: 'outside-only', url: 'https://x/course_115/shared/labpass.html?term=11502' });
    const w = dom.window;
    w.__TERM = '11502';
    new Function('window', read('shared/labscore.js'))(w);
    const roster = { '1510101': { cls: '801', no: 1, name: '王小明', arduino_json: '{"ok":{"u1":{},"u2":{}}}' }, '1510102': { cls: '801', no: 2, name: '李小華' } };
    const T = Date.parse('2027-03-03T10:00:00+08:00');
    const prog = { '1510101': { modules: { arduino: { u1: { done: { at: T, startAt: T - 300000, ms: 300000 } },
      work: { problem: '冰箱門沒關緊沒人發現', sense: '冰箱門有沒有關緊', cond: '門開超過一分鐘', act: '嗶一聲', parts: ['開關／磁簧', '<b>蜂鳴器</b>'], on: 30, note: '' } } } } };
    const writes = [];
    const A = {
      rosterAll: async () => Object.keys(roster).map(id => ({ id, data: roster[id] })),
      rosterOfClass: async cls => Object.keys(roster).filter(id => roster[id].cls === cls).map(id => ({ id, data: roster[id] })),
      progress: async id => prog[id] || null,
      rosterGet: async id => roster[id] || null,
      rosterMerge: async (id, obj) => { writes.push([id, obj]); roster[id] = Object.assign({}, roster[id], obj); }
    };
    w.confirm = () => true;
    w.eval(P.slice(s0, s1));
    const $ = q => w.document.querySelector(q), $$ = q => [...w.document.querySelectorAll(q)];
    await w.LABPASS.start(A);
    ok(/第 1 節　找問題/.test($('#labLessonTitle').textContent), '下學期的節名');
    ok($$('#labGrid [data-st]').map(e => e.dataset.st).join() === 'green,gray', '★ 上學期的通關（arduino_json）不算 ⇒ 做完的人是淺綠、等老師通關');
    await w.LABPASS.pass(0);
    ok(writes.length === 1 && writes[0][1].arduino_11502_json && !('arduino_json' in writes[0][1]), '★★ 通關寫 arduino_11502_json，上學期那一格完全不碰');
    ok(JSON.parse(roster['1510101'].arduino_json).ok.u2 && JSON.parse(roster['1510101'].arduino_11502_json).ok.u1, '   兩學期的通關各自留著');
    ok(/開放下一節/.test($('#toast').textContent), '   第 1 節通關不加分 ⇒ 提示「開放下一節」');
    $('[data-view="table"]').click();
    const txt = $('#labTable').textContent;
    ok(/10／10/.test(txt) && /第 2 節/.test(txt) && /用時 5:00/.test(txt), '📋 成績表：分數、可進到第幾節、用時');
    ok(/第 1～3 節各 10 分/.test($('#app').textContent), '   成績表說明是下學期的配分');
    $('[data-toggle="0"]').click();
    const d = $('#labTable').textContent;
    ok(/冰箱門沒關緊沒人發現/.test(d) && /門開超過一分鐘/.test(d) && /蜂鳴器/.test(d) && !/<b>蜂鳴器/.test($('#labTable').innerHTML.replace(/&lt;b&gt;/g, '')), '★ 點姓名看學生五節的決定（逸出）');
  }

  /* ── 學生頁（假的 LABSAVE）── */
  function page(ar, roster) {
    const log = { save: [], work: [] };
    const dom = new JSDOM(H2, {
      runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://x/course_115/11502/5016b.html',
      beforeParse(w) {
        w.lucide = { createIcons: function () {} }; w.tailwind = {}; w.scrollTo = function () {};
        ['shared/ai-guide.js', 'shared/answer.js', 'shared/labscore.js'].forEach(f => new Function('window', read(f))(w));
        w.LABSAVE = {
          onState(fn) { fn('cloud', ''); },
          all: async () => ({ arduino: JSON.parse(JSON.stringify(ar)), roster: roster, ok: true }),
          save: async (u, p, info) => { log.save.push([u, p, info]); },
          saveWork: async (wk) => { log.work.push(wk); }
        };
      }
    });
    return { w: dom.window, D: dom.window.document, log };
  }
  {
    const { w, D, log } = page(
      { u1: { done: { at: 1 } },
        work: { problem: '冰箱門沒關緊沒人發現', sense: '冰箱門有沒有關緊', cond: '門開超過一分鐘', act: '發出嗶聲提醒', parts: ['開關／磁簧'], on: 30, note: '' } },
      { arduino_11502_json: JSON.stringify({ ok: { u1: { at: 1 } } }) });
    await tick(50);
    const pg = () => D.querySelector('#interactive-playground');
    ok(/專題成績 10/.test(D.querySelector('#lab-progress').textContent), '★ 成績條：第 1 節完成＝10 分');
    const tags = [...D.querySelectorAll('#curriculum .unit-card .lab-tag')].map(t => t.textContent);
    ok(tags.length === 5 && /10／10 分/.test(tags[0]) && /0／10 分/.test(tags[1]) && /等老師通關|要先完成/.test(tags[2]), '   五張卡片各自寫分數；第 3 節以後鎖住並寫原因');
    w.openCourseDetail(3);
    ok(D.getElementById('detail-view').classList.contains('hidden') && !D.getElementById('lab-lockmsg').classList.contains('hidden') &&
       /第 2 節/.test(D.getElementById('lab-lockmsg').textContent), '★★ 第 2 節老師還沒通關 ⇒ 第 3 節點不進去，講原因');
    w.openCourseDetail(2);
    ok(!D.getElementById('detail-view').classList.contains('hidden') && pg().querySelector('#f-sense').value === '冰箱門有沒有關緊',
       '★★ 存檔：上次寫的三步填回來（換電腦、下一節回來都還在）');
    ok(log.save.some(x => x[0] === 'u2' && x[1] === 'done' && typeof x[2].ms === 'number' && x[2].startAt), '★ 三格都有 ⇒ 第 2 節完成（記 startAt、用時）');
    const el = pg().querySelector('#f-cond'); el.value = '門開超過兩分鐘'; el.dispatchEvent(new w.Event('input'));
    ok(log.work.length === 0, '   打字的當下不寫（停手 0.8 秒才寫）');
    await tick(950);
    ok(log.work.length === 1 && log.work[0].cond === '門開超過兩分鐘' && log.work[0].problem === '冰箱門沒關緊沒人發現', '★ 停手後存整份決定');
    w.closeCourseDetail();
    ok(log.work.length === 1, '   內容沒變就不重寫');
    w.openCourseDetail(1);
    ok(/pick-on/.test(pg().querySelector('[data-p="p4"]').className) && /已經存起來/.test(pg().textContent), '   第 1 節回來時標出上次選的題目');
    ok(log.save.filter(x => x[0] === 'u1').length === 0, '   已經完成的節不重記（只記第一次）');
  }
  {
    const { w, D, log } = page({ work: { problem: '走廊晚上沒人卻整晚亮著', sense: '走廊亮不亮', cond: '很暗', act: '開燈', parts: ['光線感測器', '燈（LED／燈條）'], on: 30, note: '' } },
                               { arduino_11502_json: '{"open":5}' });
    await tick(50);
    w.openCourseDetail(5);
    const pg = () => D.querySelector('#interactive-playground');
    const say = () => pg().querySelector('#p5-say').textContent;
    const send = v => { const t = pg().querySelector('#note'); t.value = v; t.dispatchEvent(new w.Event('input')); pg().querySelector('#p5-go').click(); };
    ok(/過關標準/.test(pg().textContent) && /🔒 提示 1/.test(pg().textContent) && /🔒 提示 3/.test(pg().textContent), '★ 第五節：寫出過關標準；三層提示一開始都鎖著（學生不能自己點開）');
    ok(!pg().querySelector('#p5-hints details, #p5-hints button'), '   沒有可以點開的東西');
    send('我覺得這樣很好啦很好很好');
    ok(!/作品卡完成/.test(say()) && /💡 提示 1/.test(pg().textContent), '★ 沒講到重點（10 個字以上的空話）⇒ 不過，出現提示 1');
    send('一開始設 60，結果白天也會亮，改成 30 才正常。');
    ok(!/作品卡完成/.test(say()), '★★ 照抄範例 ⇒ 不過');
    send('好喔');
    ok(/💡 提示 3/.test(pg().textContent) && /提示 3/.test(say()), '   答錯 3 次 ⇒ 三層都出現');
    ok(!log.save.some(x => x[0] === 'u5'), '   都還沒完成');
    send('我先用 70，下午就一直亮，後來調到 35 只有晚上會亮');
    ok(/作品卡完成/.test(say()) && log.save.some(x => x[0] === 'u5' && x[1] === 'done'), '★ 自己寫的（數字＋結果）⇒ 第 5 節完成、存起來');
    ok(/舉手請老師聽你發表/.test(say()), '   接著提醒舉手請老師聽發表（老師驗收 30 分）');
  }
  {
    /* ★ 提示不可以含任何關鍵字：不然打兩個字就過 */
    const { w } = page({}, null);
    await tick(30);
    const P5 = w.eval('P5');
    const words = [].concat(...P5.need.map(g => g.any)), leak = [];
    P5.hints.forEach(h => words.forEach(x => { if (h.indexOf(x) >= 0) leak.push(x); }));
    ok(P5.hints.length === 3 && !leak.length, '★★ 三層提示都不含關鍵字' + (leak.length ? '：' + leak.join('、') : ''));
    ok(P5.hints.every(h => !P5.judge(h, '').ok), '   照貼提示（含沒填的句型）不會過');
    ok(P5.judge('第一次我用 70，看到下午也亮；接下來用 35，就只剩晚上亮。這樣做的目的是省電。', '').ok, '   照句型填完會過');
  }
  {
    /* ★ 讀不到雲端 ⇒ 全部放行、不顯示分數，畫面下方講清楚 */
    const dom = new JSDOM(H2, {
      runScripts: 'dangerously', pretendToBeVisual: true,
      beforeParse(w) {
        w.lucide = { createIcons: function () {} }; w.tailwind = {}; w.scrollTo = function () {};
        new Function('window', read('shared/labscore.js'))(w);
        w.LABSAVE = { onState(fn) { fn('local', '寫入被拒：permission-denied'); }, all: async () => ({ arduino: {}, roster: null, ok: false }), save: async () => {}, saveWork: async () => {} };
      }
    });
    await tick(50);
    const D = dom.window.document;
    dom.window.openCourseDetail(5);
    ok(!D.getElementById('detail-view').classList.contains('hidden') && D.getElementById('lab-progress').classList.contains('hidden'), '★ 讀不到雲端 ⇒ 不鎖、不顯示分數');
    ok(!D.getElementById('lab-savewarn').classList.contains('hidden') && /存不進雲端/.test(D.getElementById('lab-savewarn').textContent), '★★ 存不進去要講（不可以安靜）');
  }

  /* ── 闖關基地：專題卡顯示分數，不給星 ── */
  {
    const hub = read('11502/hub.html');
    ok(/<script src="\.\.\/shared\/labscore\.js"><\/script>/.test(hub) && /LABSCORE\.forTerm\('11502'\)/.test(hub) && /state\.roster\) \? L2\.fromRoster\(state\.roster\)/.test(hub),
       '★ 11502 闖關基地載 labscore.js，專題卡用下學期的規則＋名冊');
    ok(/stars: 0, levelSum: 0/.test(hub) && /🔧 專題 \$\{d\.labScore\.total\}／100 分/.test(hub), '   卡片顯示「🔧 專題 xx／100 分」，不回傳星星');
  }
  /* ── 存檔：寫的地方、不碰星星 ── */
  {
    ok(/modules: \{ arduino: \{ work: w \} \}/.test(H2) && /modules: \{ arduino: \{ \[unit\]: \{ \[part\]: rec \} \} \}/.test(H2) && !/stars:/.test(H2.slice(H2.indexOf('window.LABSAVE'), H2.indexOf('</script>', H2.indexOf('window.LABSAVE')))),
       '★ 存 modules.arduino.work／uN.done；不寫 stars');
    ok(/sessionStorage\.setItem\(localKey/.test(H2) && !/localStorage\.setItem/.test(H2), '★ 本機備份用 sessionStorage（電腦教室換人用，不留給下一個人）');
    ok(/attachSession/.test(H2) && /<script src="config\.js"><\/script>/.test(H2) && /<script src="\.\.\/shared\/auth\.js"><\/script>/.test(H2), '   接上登入（auth.js）與學期設定（config.js）');
  }
}

function finish() {
  console.log('\n通過 ' + pass + '／失敗 ' + fail);
  process.exit(fail ? 1 : 0);
}
