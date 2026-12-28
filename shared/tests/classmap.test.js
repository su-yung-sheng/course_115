/* 全班冒險地圖（老師 2026-12-10：全班一起推進故事，各班只看自己班）
   跑法：node shared/tests/classmap.test.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const section = t => console.log('\n── ' + t + ' ──');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const w = {};
['11502/config.js', 'shared/grading.js', 'shared/route.js', '11502/content/classmap.js', 'shared/classmap.js']
  .forEach(f => new Function('window', read(f))(w));
const R = w.ROUTE, CM = w.CLASSMAP, S = w.CLASS_STORY, CFG = w.CONFIG;

section('① 故事內容');
const at = S.chapters.map(c => c.at);
ok(S.chapters.length >= 6 && at[0] === 0, '★ 有序章（at 0，一開始就看得到）＋好幾章');
ok(at.every((v, i) => !i || v > at[i - 1]) && at[at.length - 1] < 1, '★★ at 由小到大、最後一章 < 100%（全班不必每個人都做完）');
ok(S.chapters.every(c => c.icon && c.title && c.place && c.text && c.text.length > 40), '每一章都有圖示、地點、標題、內容');

section('② 一位學生完成幾個任務（和闖關路線同一個定義）');
let t = CM.studentTasks({}, null, CFG);
ok(t.done === 0 && t.total === 30, '★★ 沒有進度 ⇒ 0／30（程式 10＋運算思維 10＋閱讀 8＋整章挑戰 2）');
const doc = { modules: {
  scratch: { unitStars: { '4-2-1': 4, '4-2-2': 2, '4-2-3': 1 }, play: { '6-1-1': true } },
  thinking: { units: { 1: { star: 2 }, 2: { star: 2 }, 3: { star: 2 } } },
  ethics: { units: { '6-2': { star: 1 }, '6-1': { star: 0 }, '5-all': { star: 3 } } } } };
t = CM.studentTasks(doc, null, CFG);
ok(t.done === 2 + 1 + 3 + 1 + 1, '★★ 程式 2⭐ 以上兩關＋體驗一關＋運算思維 3 題＋閱讀 1⭐ 一節＋整章挑戰一個 ＝ 8（1⭐ 的程式、0⭐ 的閱讀不算）');
const many = { modules: { thinking: { level: 14 } } };
ok(CM.studentTasks(many, null, CFG).done === 10, '　運算思維最多算 10 題');
ok(R.taskCount(null, {}).total === 0, '　沒有路線 ⇒ 0（不丟例外）');

section('③ 全班加總、第幾章、還差多少');
const sm = CM.summarize([{ done: 10, total: 30 }, { done: 5, total: 30 }, null, { done: 0, total: 30 }]);
ok(sm.done === 15 && sm.total === 90 && sm.students === 3, '加總：完成數、總數、人數');
let p = CM.progress(S, { done: 0, total: 840, students: 28 });
ok(p.cur === 0 && p.next === S.chapters[1] && p.need === Math.ceil(S.chapters[1].at * 840), '★ 開學：在序章，下一章還差的數字對');
p = CM.progress(S, { done: Math.ceil(S.chapters[3].at * 840), total: 840, students: 28 });
ok(p.cur === 3, '★★ 剛好達到門檻 ⇒ 解鎖那一章');
p = CM.progress(S, { done: Math.ceil(S.chapters[3].at * 840) - 1, total: 840, students: 28 });
ok(p.cur === 2 && p.need === 1, '　差一個 ⇒ 還在前一章，還差 1');
ok(p.perHead === Math.ceil(1 / 28 * 10) / 10, '　平均每人還差幾個');
p = CM.progress(S, { done: 840, total: 840, students: 28 });
ok(p.cur === S.chapters.length - 1 && !p.next && p.need === 0, '★ 全部完成 ⇒ 最後一章，沒有下一章');
ok(CM.progress(S, null).cur === 0 && CM.progress(S, { done: 5, total: 0 }).frac === 0, '　沒有資料／總數 0 ⇒ 序章（不除以 0）');

section('④ 畫面');
const snap = { done: 380, total: 840, students: 28, updated_at: Date.UTC(2027, 1, 3, 1, 5) };
p = CM.progress(S, snap);
const card = CM.card(S, snap, { cls: '801', isNew: true });
ok(card.includes('801 班') && card.includes(S.chapters[p.cur].title) && card.includes('data-classmap-open'), '★ 闖關基地小卡：班級、目前章節、讀故事按鈕');
ok(card.includes('新章節解鎖') && !CM.card(S, snap, { cls: '801' }).includes('新章節解鎖'), '　新章節才亮「新章節解鎖」');
ok(card.includes('380 / 840') && card.includes('還差 <b>' + p.need + '</b>'), '　全班完成數、下一章還差多少');
ok(!/[一-鿿]{2,3}（\d+）|座號|學號/.test(card), '★★ 沒有任何個人資料（不排名、不列名字）');
const list = CM.storyList(S, snap);
ok(S.chapters.slice(0, p.cur + 1).every(c => list.includes(c.text)), '★ 讀故事：已解鎖的章節看得到全文');
ok(S.chapters.slice(p.cur + 1).every(c => !list.includes(c.text) && !list.includes(c.title)) && (list.match(/？？？/g) || []).length === S.chapters.length - p.cur - 1,
   '★★ 還沒解鎖的章節看不到標題和內容（只看到 ？？？ 和還差多少）');
let st = CM.stage(S, snap, { cls: '801' });
ok(st.includes(S.chapters[p.cur].text) && st.includes('全班目前在這裡') && st.includes('data-classmap-close'), '★ 教師端投影：預設目前這一章、可以關閉');
ok(/data-classmap-nav="1" disabled/.test(st) && !/data-classmap-nav="-1" disabled/.test(st), '　目前這一章 ⇒ 不能往後翻（還沒解鎖），可以往前');
st = CM.stage(S, snap, { cls: '801', view: 99 });
ok(st.includes(S.chapters[p.cur].text) && !st.includes(S.chapters[p.cur + 1].text), '★★ 指定看還沒解鎖的章節 ⇒ 擋在目前這一章（投影不會爆雷）');
st = CM.stage(S, snap, { cls: '801', view: 0 });
ok(st.includes(S.chapters[0].text) && /data-classmap-nav="-1" disabled/.test(st), '　翻回序章 ⇒ 不能再往前');
ok(CM.sky(0) !== CM.sky(1), '　背景隨進度從夜晚變成清晨');

section('⑤ 接線：教師端寫、闖關基地讀、安全規則');
const hub = read('11502/hub.html'), te = read('11502/teacher.html'), rules = read('shared/firestore.rules');
ok(CFG.COLLECTIONS.CLASSMAP === '11502-classmap', 'config.js 有集合名稱');
for (const [f, h] of [['hub', hub], ['teacher', te]])
  ok(/<script src="content\/classmap\.js"><\/script>\s*<script src="\.\.\/shared\/classmap\.js"><\/script>/.test(h), f + ' 載入故事和 shared/classmap.js');
ok(/getDoc\(doc\(db, col, state\.cls\)\)/.test(hub) && /loadClassMap\(\);/.test(hub), '★★ 闖關基地只讀自己這一班（state.cls）');
ok(hub.indexOf('${cmCard}') > 0 && hub.indexOf('${cmCard}') < hub.indexOf('${RT ? stageBoard'), '　小卡在學習地圖上面');
ok(/localStorage\.setItem\(classMapKey\(\)/.test(hub) && /try\s*\{\s*const v = localStorage\.getItem/.test(hub), '　「看過第幾章」存在這台電腦（包 try，讀不到不影響）');
ok(/syncClassMap\(\);/.test(te) && /\.set\(\{ cls, done: sm\.done, total: sm\.total, students: sm\.students,\s*chapter: CLASSMAP\.progress\(CLASS_STORY, sm\)\.cur, updated_at: Date\.now\(\) \}, \{ merge: true \}\)/.test(te),
   '★★★ 教師端載入時寫各班加總 —— 只有數字（完成數、總數、人數、第幾章、更新時間）');
ok(/onclick="openClassMap\(\)"/.test(te) && /e\.key === 'ArrowLeft'/.test(te) && /e\.key === 'Escape'/.test(te), '　🌟 全班冒險按鈕：投影、← → 翻章、Esc 關閉');
ok(/match \/11502-classmap\/\{cls\} \{\s*allow get: if isSignedIn\(\);\s*allow list, write: if isTeacher\(\);\s*\}/.test(rules),
   '★★★ 安全規則：學生只能讀單筆、不能列出全部班級、不能寫');

section('⑥ 全班合力打怪（老師 2026-12-10：每章一隻怪＋終章魔王、投影先播傷害）');
ok(S.chapters.slice(1).every(c => c.monster && c.monster.name && c.monster.icon && c.monster.line && c.monster.down) && !S.chapters[0].monster,
   '★ 序章以外每一章前面都有守門怪（名字、圖示、出場台詞、倒下台詞）');
ok(S.chapters[S.chapters.length - 1].monster.boss === true && S.chapters.slice(1, -1).every(c => !c.monster.boss), '★ 終章前面是魔王，其他都不是');
const T = 840, at8 = x => Math.ceil(x * T);
p = CM.progress(S, { done: 0, total: T, students: 28 });
ok(p.monster === S.chapters[1].monster && p.hpMax === at8(S.chapters[1].at) && p.hp === p.hpMax, '★★ 開學：第一隻怪滿血（血量 ＝ 到第一章要完成的任務數）');
p = CM.progress(S, { done: 380, total: T, students: 28 });
ok(p.cur === 4 && p.monster === S.chapters[5].monster && p.hpMax === at8(S.chapters[5].at) - at8(S.chapters[4].at) && p.hp === at8(S.chapters[5].at) - 380,
   '★★ 中途：擋在下一章前面的那一隻，血量上限 ＝ 這一段的任務數，剩下 ＝ 還差幾個');
const card2 = CM.card(S, { done: 380, total: T, students: 28 }, { cls: '801' });
ok(card2.includes(p.monster.name) && card2.includes('HP ' + p.hp + ' / ' + p.hpMax), '★ 闖關基地小卡：守門怪名字和血量');
ok(CM.storyList(S, { done: 380, total: T, students: 28 }).includes(p.monster.name) &&
   !CM.storyList(S, { done: 380, total: T, students: 28 }).includes(S.chapters[6].monster.name), '　讀故事：只看得到下一隻怪，再後面的還是秘密');
let stg = CM.stage(S, { done: 380, total: T, students: 28 }, { cls: '801' });
ok(stg.includes(p.monster.line) && stg.includes('先打倒' + p.monster.name), '★ 投影：目前這一章下面有怪物和台詞，下一章按鈕寫「先打倒…」');
ok(!CM.stage(S, { done: 380, total: T, students: 28 }, { cls: '801', view: 1 }).includes(p.monster.line), '　翻回前面的章節不顯示怪物');
ok(CM.stage(S, { done: 380, total: T }, { replay: true }).includes('data-classmap-replay') && !stg.includes('data-classmap-replay'), '　有傷害動畫才有「重播傷害」按鈕');

const B = (a, b) => CM.battle(S, { done: a, total: T, students: 28, seen_at: 1 }, { done: b, total: T, students: 28 }, { cls: '801' });
ok(B(380, 380) === '' && B(400, 380) === '', '★ 沒有新傷害 ⇒ 不播（直接看故事）');
let bt = B(300, 380);
ok(bt.includes('-80') && bt.includes(S.chapters[4].monster.name + ' 被打倒了') && bt.includes(S.chapters[4].monster.down), '★★★ 300 → 380：打出 80 點、守門怪倒下、說出倒下台詞');
ok(bt.includes('下一個敵人出現了：' + S.chapters[5].monster.icon + ' ' + S.chapters[5].monster.name), '　接著出現下一隻');
ok(/data-to="0"/.test(bt) && /data-killed="1"/.test(bt), '　血條掉到 0、動畫要讓怪物倒下');
bt = B(0, 380);
ok(bt.includes('一共打倒 4 隻') && S.chapters.slice(1, 5).every(c => bt.includes(c.monster.name)), '★ 第一次投影、已經過了四章 ⇒ 一次列出打倒的四隻');
bt = B(379, 400);
ok(bt.includes('-21') && bt.includes('還剩 ' + (at8(S.chapters[5].at) - 400) + ' 點血') && /data-killed="0"/.test(bt), '★ 沒打倒 ⇒ 顯示還剩多少血、平均每人再幾個');
bt = B(700, at8(S.chapters[S.chapters.length - 1].at));
ok(bt.includes('魔王倒下了') && bt.includes(S.chapters[S.chapters.length - 1].monster.name), '★★ 打倒魔王 ⇒ 晨星燈塔的門打開');
ok(B(at8(0.9), 800) === '', '　魔王倒下之後就沒有怪物了（不播）');
ok(/上次投影：/.test(B(300, 380)) && !/上次投影：/.test(CM.battle(S, { done: 0, total: T }, { done: 10, total: T })), '　有上次的時間才寫「上次投影」');

ok(/prev\.seen_done/.test(te) && /\.set\(\{ seen_done: sm\.done, seen_at: Date\.now\(\) \}, \{ merge: true \}\)/.test(te),
   '★★★ 教師端：讀上次投影的數字 → 播傷害 → 存這次的（merge，不洗掉加總）');
ok(/data-classmap-continue/.test(te) && /data-classmap-replay/.test(te) && /CLASSMAP\.play\(box\)/.test(te), '　繼續看故事、重播傷害、動畫');

section('⑦ 學生端：全班總傷害＋自己的傷害（老師 2026-12-10）');
const c3 = CM.card(S, { done: 380, total: T, students: 28 }, { cls: '801', mine: 13, mineNew: 2 });
ok(c3.includes('全班總傷害') && /380<span[^>]*>點/.test(c3) && c3.includes('28 位勇者'), '★ 全班總傷害（＝全班完成的任務數）');
ok(c3.includes('你打出的傷害') && /13<span[^>]*>點/.test(c3) && c3.includes('上次登入之後 +2'), '★★ 自己打出的傷害＋上次登入之後新增多少');
ok(!CM.card(S, { done: 380, total: T, students: 28 }, { cls: '801', mine: 13, mineNew: 0 }).includes('上次登入之後'), '　沒有新增就不寫');
ok(!CM.card(S, { done: 380, total: T }, { cls: '801' }).includes('你打出的傷害'), '　沒給自己的數字（例如教師端）就不顯示');
ok(!/%/.test(c3.split('全班總傷害')[1].split('</div></div>')[0]), '　不算「佔全班幾 %」（不比較）');
ok(/CLASSMAP\.studentTasks\(data, isDemo \? null : state\.roster, window\.CONFIG\)\.done/.test(hub) && /mine, mineNew:/.test(hub),
   '★★ 闖關基地：自己的傷害讀自己的進度（和全班加總同一個算法）');
ok(/localStorage\.getItem\(myKey\)/.test(hub) && /state\.myBase=null/.test(hub), '　「上次登入之後」的基準存在這台電腦、每次登入重新抓');

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
