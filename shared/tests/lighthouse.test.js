/* 🗼 守護晨星燈塔：整合進 11502 程式設計（十關完成後開放）
   跑法：node shared/tests/lighthouse.test.js
   ★ 老師 2026-12-22：「比照上學期模式，整合到下學期的程式設計中變成通關獎勵」
     ⇒ 十關都完成才開（老師放行不算）、只用雲端、不算星、教師端不顯示。 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const section = t => console.log('\n── ' + t + ' ──');
const noComments = t => String(t).replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/^\s*\/\/[^\n]*$/gm, ' ');

const w = {};
for (const f of ['11502/config.js', 'shared/grading.js', 'shared/route.js', 'shared/gamesave.js', 'shared/towersave.js']) new Function('window', read(f))(w);
const TS = w.TOWERSAVE, GS = w.GAMESAVE, UNITS = w.CONFIG.UNITS, IDS = UNITS.map(u => u[0]);
const PAGE = read('11502/lighthouse.html'), CODE = noComments(PAGE), MAP = noComments(read('11502/scratch.html'));

section('① 開放條件：十關都完成');
{
  const noUp = IDS.filter(id => !w.GRADING.GATE.needsUpload(id));
  const stars = {}, play = {};
  IDS.forEach(id => { if (noUp.includes(id)) play[id] = true; else stars[id] = 2; });
  ok(IDS.length === 10 && noUp.length === 2, '十個單元，其中兩關不用交作品');
  ok(TS.unlocked(UNITS, stars, play, false).ok === true, '★★ 八關 2⭐ ＋ 兩關實作體驗 ⇒ 開放');
  const r = TS.unlocked(UNITS, Object.assign({}, stars, { [IDS[0]]: 1 }), play, false);
  ok(!r.ok && r.done === 9 && r.total === 10, '★★ 有一關只有 1⭐ ⇒ 9 / 10，不開');
  ok(!TS.unlocked(UNITS, stars, { [noUp[0]]: true }, false).ok, '★ 第 10 關的體驗沒做 ⇒ 不開');
  ok(TS.unlocked(UNITS.map(u => ({ id: u[0] })), stars, play, false).ok, '地圖頁的 {id} 格式也算得對（兩頁同一支）');
  ok(TS.unlocked(UNITS, {}, {}, true).ok === true, '備課模式 ⇒ 開放');
  ok(TS.unlocked([], {}, {}, false).ok === false, '沒有單元資料 ⇒ 不開放');
  ok(!/stagePass|stage_pass|assumeCleared/.test(noComments(read('shared/towersave.js'))), '★★★ 老師放行不算完成');
}

section('② 存檔整理');
{
  const n = TS.normalize({ tut: 1, stars: { 0: 9, 1: 2, 7: 3, x: 1 }, chal: { 2: 5 }, endl: { 3: 14.7 }, cards: { param: 1, hack: 1 }, tal: { gold: 1, zzz: 1 },
    ach: { first: 1, no: 1 }, cnt: { kill: 12, n3: 1, '../x': 3 }, skin: 'nope', form: [{ k: 'dragon' }], log: [{ i: 0, tw: {} }, null, { i: 9, tw: {} }] });
  ok(n.stars[0] === 3 && n.stars[1] === 2 && Object.keys(n.stars).length === 2, '★ 星星夾在 1～3，只認七關');
  ok(n.chal[2] === 1 && n.endl[3] === 14, '挑戰獎牌、守夜波數');
  ok(n.cards.param && !n.cards.hack && !n.tal.zzz && !n.ach.no && n.cnt.kill === 12 && !n.cnt['../x'], '★ 不認得的名字丟掉');
  ok(n.skin === 'classic' && n.form === null && n.log.length === 1, '★ 壞掉的造型、陣型、紀錄不會讓遊戲當掉');
  ok([null, undefined, 'x', 3, []].every(x => JSON.stringify(TS.normalize(x)) === JSON.stringify(TS.blank())), '不是物件 ⇒ 空白存檔');
  const f = [{ k: 'arrow', dx: 1, dy: -1, p: [1, 0, 2], paid: 95 }];
  ok(JSON.stringify(TS.normalize({ form: f }).form) === JSON.stringify(f), '正常的陣型原樣留著');
  const many = { log: Array.from({ length: 90 }, (_, k) => ({ i: 1, t: k, tw: {} })) };
  ok(TS.normalize(many).log.length === TS.LOG_CAP && TS.normalize(many).log[0].t === 50, '紀錄只留最近 40 局');
  const p = TS.pick(Object.assign(TS.blank(), { mute: 1, diff: 1, nomusic: 1 }));
  ok(!('mute' in p) && !('diff' in p) && !('nomusic' in p), '這台電腦的偏好不進雲端');
}

section('③ 名單和遊戲頁一致（存檔用名字記，少一個就會被丟掉）');
{
  const obj = name => { const i = PAGE.indexOf('\nconst ' + name + ' = {'), j = PAGE.indexOf('\n};', i); return Object.keys(new Function('PAGE', 'return (' + PAGE.slice(PAGE.indexOf('{', i), j + 2) + ')')()); };
  ok(obj('CARDS').join() === TS.CARD_KEYS.join(), '觀念卡 ' + TS.CARD_KEYS.length + ' 張');
  ok(obj('ACH').slice().sort().join() === TS.ACH_KEYS.slice().sort().join(), '成就 ' + TS.ACH_KEYS.length + ' 個');
  ok(obj('SKINS').slice().sort().join() === TS.SKIN_KEYS.slice().sort().join(), '造型 ' + TS.SKIN_KEYS.length + ' 種');
  ok(obj('TOWERS').slice().sort().join() === TS.TOWER_KEYS.slice().sort().join(), '塔 ' + TS.TOWER_KEYS.length + ' 種');
  const i = PAGE.indexOf('const TALENTS = ['), t = PAGE.slice(i, PAGE.indexOf('\n];', i)).match(/\['(\w+)'/g).map(x => x.slice(2, -1));
  ok(t.slice().sort().join() === TS.TALENT_KEYS.slice().sort().join(), '燈塔強化 ' + t.length + ' 項');
}

section('④ 遊戲頁：雲端存檔、門禁');
{
  ok(['config.js', '../shared/semester.js', '../shared/auth.js', '../shared/guard.js', '../shared/grading.js', '../shared/route.js', '../shared/gamesave.js', '../shared/towersave.js']
    .every(f => PAGE.includes('<script src="' + f + '"></script>')), '該載的都有載');
  ok(/mergeFields: \['studentId', 'games\.lighthouse'\]/.test(CODE) && !/merge: true/.test(CODE), '★★ 只覆寫 games.lighthouse 這一欄');
  ok(!/unitStars:|totalStars|history|REPORT/.test(CODE), '★★★ 不寫星星、不寫歷程');
  ok(/let OPEN_ALL = false/.test(CODE) && /GR\.openAll\(window\.CONFIG\)/.test(CODE), '★★ 試玩用的全開已經關掉，只聽備課模式');
  ok(/if \(!g\.ok\) return showLocked\(g\)/.test(CODE), '★★ 直接貼網址也會擋');
  ok((CODE.match(/localStorage\.setItem/g) || []).length === 1 && /localStorage\.setItem\(PREF_KEY/.test(CODE), '★ localStorage 只放偏好');
  ok(/LIMIT = 1200|LIMIT = 20 \* 60/.test(CODE), '每局最多 20 分鐘');
  ok(!/\.(png|jpe?g|gif|svg|webp)\b/i.test(CODE), '不用外部圖片');
}

section('⑤ 入口卡、教師端');
{
  ok(/T\.unlocked\(UNITS, unitStars, playDone, OPEN_ALL\)/.test(MAP) && /renderTower\(\); \}/.test(MAP), '★ 地圖用同一支判斷，讀到星數就重畫');
  ok(MAP.includes('href="lighthouse.html"') && MAP.includes('id="lighthouse-locked"'), '開放／鎖住兩種卡都有');
  ok(!/lighthouse|TOWERSAVE/.test(read('11502/teacher.html')), '教師端不顯示');
}

(async () => {
  section('⑥ 存檔流程用同一支 createStore，但格式是燈塔的');
  const wrote = [];
  const st = GS.createStore({ normalize: TS.normalize, load: async () => ({ stars: { 0: 2 } }), write: async r => { wrote.push(r); }, delay: 0 });
  const rec = await st.load();
  ok(rec.stars[0] === 2 && !('trained' in rec), '讀回來的是燈塔的格式');
  st.update(r => { r.stars[1] = 3; }); await st.flush();
  ok(wrote.length === 1 && wrote[0].stars[1] === 3 && !('clears' in wrote[0]), '寫回去也是');
  const bad = GS.createStore({ normalize: TS.normalize, load: async () => { throw new Error('x'); }, write: async r => { wrote.push(r); } });
  await bad.load().catch(() => {}); ok(bad.update(() => {}) === false, '★★ 讀不到就不寫（不會用空白蓋掉雲端）');
  ok('trained' in GS.createStore({}).get(), '晨星勇者不受影響（沒傳 normalize 就是原本的格式）');
  console.log(`\n通過 ${pass}、失敗 ${fail}`);
  process.exit(fail ? 1 : 0);
})();
