/* 🌟 晨星勇者：整合進 11501 程式設計（完成十關後開放）
   跑法：node shared/tests/morningstar.test.js

   ★ 老師 2026-10-09 的決定
     ‧ 開放條件：10 關都通關（和依序開放同一套；老師手動開放的不算）
     ‧ 存在學生自己的 {學期}-progress/{學號}.games.morningstar（不在 modules ⇒ 不算星）
     ‧ 只用雲端（不留 localStorage 備援）；不算星、教師端不顯示
   ★ 也守「刻意的設計，不要改回去」那幾條（老師交代）——
     整合時最容易被順手「修好」的就是它們。
   ★ 老師 2026-12-15：擴充本篇 —— 洞窟和魔王城之間加「第三章 鐘樓小鎮」
     （酒館牌局＝單元 6、鐘樓樂譜鎖＝單元 3，都在主線上），每章加支線、任務日誌。
     觀念卡 14 → 18 張。見 ⑦。
   ★ 同一天再加：每章頭目、傳說模式（二周目）、閃避／蓄力／連擊、閃光哥布林、密室、陷阱、釣魚、造型。見 ⑧。
   ★ 老師追問「操作改變能不能當成升級的技能？」⇒ 迴旋斬改成 Lv 3 學會，學會時跳「新技能」卡。見 ⑧。 */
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
new Function('window', read('shared/grading.js'))(w);
new Function('window', read('11501/content/flowchart.js'))(w);
new Function('window', read('shared/gamesave.js'))(w);
const GS = w.GAMESAVE, GATE = w.GRADING.GATE, UNITS = w.FLOW_UNITS;
const PAGE = read('11501/morningstar.html');
const CODE = noComments(PAGE);

section('① 開放條件：10 關都通關');
{
  const ids = UNITS.map(u => u.id);
  const all = {}, stars = {};
  ids.forEach(id => { all[id] = true; stars[id] = 2; });
  ok(UNITS.length === 10, '十個單元');
  ok(GS.unlocked(UNITS, all, stars, GATE, false).ok === true, '★★ 十關流程圖都排對、作品都 ≥ 2⭐ ⇒ 開放');
  const s9 = Object.assign({}, stars, { [ids[9]]: 1 });
  const r9 = GS.unlocked(UNITS, all, s9, GATE, false);
  ok(r9.ok === false && r9.done === 9 && r9.total === 10, '★★ 第 10 關只有 1⭐ ⇒ 還沒開放（9 / 10）');
  const f9 = Object.assign({}, all); delete f9[ids[3]];
  ok(GS.unlocked(UNITS, f9, stars, GATE, false).ok === false, '★ 有一關流程圖沒排 ⇒ 還沒開放');
  ok(GS.unlocked(UNITS, {}, {}, GATE, false).done === 0, '一關都沒過 ⇒ 0 / 10');
  ok(GS.unlocked(UNITS, {}, {}, GATE, true).ok === true, '★ 備課模式（OPEN_ALL）⇒ 開放，老師可以試玩');
  ok(GS.unlocked([], {}, {}, GATE, false).ok === false, '沒有單元資料 ⇒ 不開放（不可以 0 = 0 就放行）');
  /* ⚠️ 老師手動開放的關卡是「通行證、不是成就」—— 第五個參數一定要是 null。 */
  ok(/GATE\.cleared\(units\[i\]\.id, flowDone \|\| \{\}, unitStars \|\| \{\}, null, null\)/.test(read('shared/gamesave.js')),
     '★★★ 老師手動開放（unlocks）不算通關');
}

section('② 存檔資料的整理');
{
  const b = GS.blank();
  ok(b.trained === false && b.save === null && Object.keys(b.cards).length === 0 && b.clears.length === 0, '空白存檔');
  const n = GS.normalize({ trained: 'yes', save: { v: 1 }, cards: { add: 1, hack: 1, sync: 1 }, clears: 'x', clearCount: 'abc' });
  ok(n.trained === false, '★ trained 只認 true（字串不算）');
  ok(n.save === null, '★ 不是 v2 的存檔不讀（原作 readSave 也是這樣）');
  ok(n.cards.add === 1 && n.cards.sync === 1 && !n.cards.hack, '★ 觀念卡只收認得的那 18 張');
  ok(Array.isArray(n.clears) && n.clearCount === 0, '壞掉的欄位補成預設值');
  ok(GS.CARD_KEYS.length === 18, '觀念卡共 18 張（2026-12-15 第三章加了 4 張）');
  ok(GS.CARD_KEYS.slice(0, 14).join() === 'add,ins,replace,del,has,index,sum,judge,avg,random,scope,collide,clone,sync',
     '★★ 原本的 14 張名字和順序沒動（舊存檔的收藏是用這些名字記的）');
  const r = GS.blank();
  ok(GS.addCards(r, { add: 1, del: 1 }) === true && GS.addCards(r, { add: 1 }) === false, '★ 收藏只增不減，沒有新卡就回 false（不白寫）');
  for (let i = 0; i < 25; i++) GS.addClear(r, { time: 600.4 + i, lv: 5, kills: 80, deaths: 2, gold: 40, maxHp: 22, cards: { add: 1, ins: 1 } }, 1000 + i);
  ok(r.clears.length === 20 && r.clearCount === 25, '★ 通關紀錄留最近 20 筆，總次數另外記');
  const last = r.clears[19];
  ok(last.time === 624 && last.lv === 5 && last.kills === 80 && last.deaths === 2 && last.cards === 2 && last.at === 1024,
     '★★ 通關紀錄：時間（秒，四捨五入）、等級、打倒數、倒下次數、觀念卡數');
  ok(last.mode === 'normal' && GS.addClear(GS.blank(), { ng: 1, time: 1 }, 1).mode === 'legend', '　通關紀錄記是哪一種模式（一般／傳說）');
  /* 傳說模式、造型（2026-12-15） */
  ok(JSON.stringify(GS.SKIN_KEYS) === '["knight","hero","elf","mage","cat","robot","gold"]', '造型 7 套（名字只能往後加）');
  const b2 = GS.blank();
  ok(b2.skins.knight === 1 && b2.skin === 'knight' && b2.carry === null && Object.keys(b2.best).length === 0, '空白存檔：只有劍士造型、沒有接續的勇者、沒有最佳時間');
  const n2 = GS.normalize({ skins: { gold: 1, hack: 1 }, skin: 'hack', best: { normal: 600.4, legend: 'x' }, carry: { bag: [] } });
  ok(n2.skins.gold === 1 && !n2.skins.hack && n2.skin === 'knight', '★ 認不得的造型不收；穿著沒解鎖的造型 ⇒ 換回劍士');
  ok(n2.best.normal === 600 && !('legend' in n2.best) && Array.isArray(n2.carry.bag), '★ 最佳時間只收數字；接續的勇者要有背包');
  ok(GS.setBest(n2, 'normal', 700) === false && GS.setBest(n2, 'normal', 500) === true && n2.best.normal === 500, '★★ 最佳時間：比原本快才換（只跟自己比，不排行）');
  ok(GS.unlockSkin(n2, 'cat') === true && GS.unlockSkin(n2, 'cat') === false && GS.unlockSkin(n2, 'hack') === false, '　解鎖造型：第一次才算、不認得的不收');
}

section('③ 雲端存檔：延遲寫入、失敗要講、讀不到不可以寫');
(async () => {
  const timers = [];
  const fakeTimer = { set: (f) => { timers.push(f); return timers.length; }, clear: (h) => { timers[h - 1] = null; } };
  const runTimers = async () => { const fs_ = timers.splice(0); for (const f of fs_) if (f) f(); await new Promise(r => setTimeout(r, 0)); };
  const writes = [], states = [];
  let failNext = false;
  const st = GS.createStore({
    load: async () => ({ trained: true, save: { v: 2, area: 2 }, cards: { add: 1 } }),
    write: async rec => { if (failNext) { failNext = false; throw { code: 'unavailable' }; } writes.push(rec); },
    onState: (s, why) => states.push([s, why]),
    timer: fakeTimer
  });
  ok(st.update(r => { r.trained = false; }) === false, '★★★ 還沒讀到雲端就不可以寫（不然會用空白存檔蓋掉雲端那份）');
  await st.load();
  ok(st.get().trained === true && st.get().save.area === 2, '讀回來的存檔');
  st.update(r => { r.save = { v: 2, area: 3 }; });
  st.update(r => { GS.addCards(r, { ins: 1 }); });
  ok(writes.length === 0, '改動先不寫');
  await runTimers();
  ok(writes.length === 1 && writes[0].save.area === 3 && writes[0].cards.ins === 1 && writes[0].updatedAt > 0,
     '★★ 一小段時間內的多次改動只寫一次，而且是整份');
  failNext = true;
  st.update(r => { r.trained = true; });
  await runTimers();
  ok(states.some(([s, why]) => s === 'error' && /unavailable/.test(why)), '★★★ 寫不進去要回報 error（不可以安靜失敗）');
  st.update(r => { r.clearCount = 1; });
  await runTimers();
  ok(writes.length === 2 && writes[1].clearCount === 1, '★ 下一次改動時再寫一次（上一次失敗的內容也一起帶上）');
  st.update(r => { r.save = null; });
  await st.flush();
  ok(writes.length === 3 && writes[2].save === null, '★ flush() 不等延遲，馬上寫（通關、關分頁時用）');

  const st2 = GS.createStore({ load: async () => { throw { code: 'permission-denied' }; }, write: async () => { writes.push('x'); }, timer: fakeTimer,
                               onState: (s, why) => states.push([s, why]) });
  let threw = false;
  try { await st2.load(); } catch (e) { threw = true; }
  ok(threw && !st2.isLoaded() && st2.update(() => {}) === false, '★★ 雲端讀不到 ⇒ 不開始、也不寫');

  section('④ 遊戲頁：存檔改走雲端');
  ok(/<script src="\.\.\/shared\/guard\.js"><\/script>/.test(PAGE) && /<script src="\.\.\/shared\/auth\.js"><\/script>/.test(PAGE),
     '★★ 要先從闖關基地登入（guard.js），沿用登入身分（auth.js）');
  ['config.js', '../shared/grading.js', 'content/flowchart.js', '../shared/gamesave.js'].forEach(f =>
    ok(PAGE.indexOf('<script src="' + f + '"></script>') > 0 && PAGE.indexOf('<script src="' + f + '"></script>') < PAGE.indexOf('const HINT_KEY'),
       '　載入 ' + f + '（在遊戲程式之前）'));
  const ls = CODE.match(/localStorage\.[a-zA-Z]+\(([^)]*)\)/g) || [];
  ok(ls.length === 2 && ls.every(x => /HINT_KEY/.test(x)), '★★★ localStorage 只剩「觀念提示開關」（只用雲端，老師的決定）　←　' + ls.join(' ｜ '));
  ok(!/SAVE_KEY|TRAINED_KEY/.test(CODE), '★★ 原本的 localStorage 存檔鍵都拿掉了');
  ok(!/window\.__game\s*=/.test(CODE) && !/claude\?\.hot/.test(CODE), '★ 測試掛鉤 window.__game、編輯器熱重載都拿掉了');
  ok(/mergeFields:\s*\['studentId', 'games\.morningstar'\]/.test(CODE), '★★★ 寫入用 mergeFields 整欄覆寫 games.morningstar');
  ok(/games:\s*\{\s*morningstar:\s*rec\s*\}/.test(CODE) && !/modules:\s*\{\s*morningstar/.test(CODE),
     '★★★ 寫在 games 底下、不是 modules（不算星）');
  ok(/function isTrained\(\) \{ return !!\(STORE && STORE\.get\(\)\.trained\); \}/.test(CODE), '★★ 新手訓練完成：讀雲端');
  ok(/if \(G\.idx === 0\) setTrained\(\);/.test(CODE), '　走出訓練場才記成完成（原作的時機不變）');
  ok(/data-go="skip" \$\{isTrained\(\) \? '' : 'disabled'\}/.test(CODE) && /if \(go === 'skip'\) \{ if \(!isTrained\(\)\) return;/.test(CODE),
     '★★★ 第一次玩不能跳過序章（按鈕灰、硬按也沒用）');
  ok(/function writeSave\(\) \{ if \(STORE\) STORE\.update\(r => \{ r\.save = snapshot\(\);/.test(CODE) && /function loadArea[\s\S]{0,4000}writeSave\(\);/.test(CODE),
     '★★ 每章開頭存一份（snapshot v2 整份）');
  ok(/return \{v:2, area:G\.idx/.test(CODE) && /s && s\.v === 2 \? s : null/.test(CODE), '　存檔格式維持 v2');
  ok(/P\.cards\[key\] = 1;\s*syncCards\(\);/.test(CODE) && /P\.cards\.avg = 1;\s*syncCards\(\);/.test(CODE), '★★ 拿到觀念卡就記進收藏（包括過關結算那張「平均」）');
  ok(/GAMESAVE\.addClear\(r, P\)[\s\S]{0,40}STORE\.flush\(\)/.test(CODE), '★★ 通關：記一筆通關紀錄、馬上寫回');
  ok(/if \(!g\.ok\) showLocked\(g\); else showTitle\(\);/.test(CODE), '★★★ 直接貼網址進來也要擋（遊戲頁自己再查一次十關）');
  ok(/if \(!api \|\| api\.error\) \{ showOffline/.test(CODE) && /e => showOffline/.test(CODE), '★★ 雲端讀不到 ⇒ 講清楚、不開始');
  ok(/cloudState[\s\S]{0,200}toast\('⚠️ 存檔沒有存進雲端/.test(CODE), '★★ 遊戲中寫不進去 ⇒ 跳提示');
  ok(/href="flowchart\.html"/.test(CODE), '標題畫面有回程式設計的出口');
  ok(/addEventListener\('pagehide', \(\) => \{ if \(STORE\) STORE\.flush\(\); \}\)/.test(CODE), '關分頁前把存檔送出去');

  section('⑤ 刻意的設計，不要改回去（老師交代）');
  ok(/function bagDel\(i, quiet\) \{ P\.bag\.splice\(i, 1\); P\.bag\.push\(null\);/.test(CODE), '★★ 背包是真正的清單：刪除後面往前補');
  ok(/data-a="ins">插到第 1 格/.test(CODE) && /P\.bag\.splice\(sel\.i, 1\)\[0\]; P\.bag\.unshift\(id\)/.test(CODE), '★★ 「插到第 1 格」＝插入');
  ok(/const lost = Math\.ceil\(P\.gold \/ 2\); P\.gold -= lost;/.test(CODE) && /function dropGear\(\)/.test(CODE) && /lost:true/.test(CODE),
     '★★ 倒下：金幣少一半撿不回來、三件裝備掉在原地可撿回');
  ok(/const lost = G\.items\.filter\(i => i\.lost\);\s*if \(lost\.length\) \{ openExitAsk\(lost\); return; \}/.test(CODE), '★★ 裝備沒撿就走向出口 ⇒ 先確認');
  ok(/const needXp = lv => 6 \+ 4 \* lv;/.test(CODE) && /const xpRate = lv => 3 \/ \(lv \+ 2\);/.test(CODE), '★★ 升級經驗一級比一級多、打怪經驗倍率 3/(Lv+2)');
  const ccode = CODE.slice(CODE.indexOf('const CARDS = {'), CODE.indexOf('const CARD_ORDER'));
  const units = (ccode.match(/\{u:(\d+),/g) || []).map(x => +x.match(/\d+/)[0]);
  ok(units.length === 18, '★ 觀念卡 18 張（' + units.length + '）');
  ok(units.filter(u => u === 3).length === 1 && units.filter(u => u === 6).length === 3,
     '★★ 2026-12-15 起單元 3 演奏小星星（1 張）、單元 6 撲克發牌（3 張）也有了 —— 十個單元裡只剩沒有對應玩法的不做');
  ok(JSON.stringify((ccode.match(/^  ([a-z]+):\{u:/gm) || []).map(x => x.trim().split(':')[0])) === JSON.stringify(GS.CARD_KEYS),
     '★ 遊戲的 CARD_ORDER 和存檔認得的 18 張一致（新卡只能往後加）');
  /* 用語照 content/flowchart.js 的單元名稱 —— 內容檔改了，遊戲也要跟著改。 */
  const um = CODE.match(/const UNITS = \[([\s\S]*?)\];/);
  const gameUnits = um ? (um[1].match(/\[(\d+), '([^']+)', '([^']+)'\]/g) || []).map(x => x.match(/\[(\d+), '([^']+)', '([^']+)'\]/).slice(1)) : [];
  ok(gameUnits.length === 10 && gameUnits.every(([n, t, s], i) => +n === UNITS[i].no && t === UNITS[i].title && s === UNITS[i].subtitle),
     '★★ 觀念卡的單元名稱、主題和 content/flowchart.js 一字不差');
  ok(['添加', '插入', '替換', '刪除'].every(t => new RegExp("n:'" + t + "'").test(ccode)), '★ 清單積木用語照 whatislist.html（添加／插入／替換／刪除）');

  section('⑦ 第三章 鐘樓小鎮與支線（老師 2026-12-15）');
  {
    const aSec = CODE.slice(CODE.indexOf('const AREAS = ['), CODE.indexOf('function saveAreaIdx'));
    const keys = (aSec.match(/key:'(\w+)'/g) || []).map(x => x.slice(5, -1));
    ok(JSON.stringify(keys) === '["camp","forest","cave","town","castle"]', '★★ 章節順序：序章 → 森林 → 洞窟 → 鐘樓小鎮 → 魔王城　←　' + keys.join(' → '));
    ok(/key:'town', name:'鐘樓小鎮', ch:'第三章'/.test(aSec) && /key:'castle', name:'魔王城', ch:'第四章'/.test(aSec), '　小鎮是第三章、魔王城改成第四章');
    ok(/return s\.area >= 3 \? s\.area \+ 1 : s\.area;/.test(CODE) && /ak:G\.A\.key/.test(CODE) && /loadArea\(save \? saveAreaIdx\(save\)/.test(CODE),
       '★★★ 舊存檔（魔王城還是第 3 個的時候存的）讀回來要對到新的魔王城；新存檔改記章節名字');
    const MAPS = JSON.parse(PAGE.match(/const MAPS = (\{.*?\});\n/s)[1]);
    const town = MAPS.town.join('\n');
    ok(MAPS.town && '1234567'.split('').every(n => town.indexOf(n) >= 0) && /Z/.test(town) && /Y/.test(town) && /E/.test(town),
       '★ 小鎮地圖：七塊音階石、鐘樓的門（Z）、東城門（Y）、出口');
    ok(/const SONG = \[0, 0, 4, 4, 5, 5, 4\];/.test(CODE), '★ 樂譜清單是小星星的第一句（Do Do Sol Sol La La Sol）');
    ok(/if \(st\.note === SONG\[S\.idx\]\) \{\s*S\.idx\+\+;/.test(CODE) && /S\.idx = 0; sfx\('deny'\);/.test(CODE),
       '★★ 照編號一項一項讀：踩對了編號 +1、踩錯從第 1 項重來（單元 3：計次迴圈＋索引變數）');
    ok(/function songDone\(\)[\s\S]{0,400}kind === 'bellgate'\) \{ o\.open = true;[\s\S]{0,300}learn\('play'\)/.test(CODE), '★★ 樂譜讀完 ⇒ 東城門打開（主線）、拿到「依序播放」');
    ok(/case 'belldoor': \{\s*const i = P\.bag\.indexOf\('bellkey'\);/.test(CODE), '★ 鐘樓的門只認鐘樓鑰匙（一般鑰匙開不了）');
    /* 牌局的三步要照 content/flowchart.js 2-1-5 的做法，不是隨便洗一洗 */
    ok(/for \(let si = 0; si < 4; si\+\+\) for \(let v = 1; v <= 13; v\+\+\)/.test(CODE), '★★ 建牌堆：雙重迴圈（外層 4 種花色 × 內層 13 個點數）');
    ok(/while \(d\.deck\.length > 0\)[\s\S]{0,120}Math\.floor\(Math\.random\(\) \* d\.deck\.length\)[\s\S]{0,80}d\.done\.push\(d\.deck\[k\]\)[\s\S]{0,60}d\.deck\.splice\(k, 1\)/.test(CODE),
       '★★ 洗牌：從牌堆隨機抽、移到新清單、刪除，直到牌堆空了（教材的洗法）');
    ok(/const c = d\.done\[0\]; d\.done\.splice\(0, 1\);/.test(CODE), '★★ 發牌：每次發第 1 項、發完刪掉第 1 項');
    ok(/if \(won && !P\.quests\.duel\) \{[\s\S]{0,200}id:'bellkey'/.test(CODE), '★ 第一次贏牌局 ⇒ 鐘樓鑰匙（主線）');
    ok(/learnNow\('deck'\)/.test(CODE) && /learnNow\('shuffle'\)/.test(CODE) && /learnNow\('deal'\)/.test(CODE),
       '★★ 牌局演完一步就跳那一步的觀念卡（還是「發生之後」才出現）');
    const qSec = CODE.slice(CODE.indexOf('const QUESTS = ['), CODE.indexOf('function questState'));
    const qk = (qSec.match(/\{k:'(\w+)'/g) || []).map(x => x.slice(4, -1));
    ok(JSON.stringify(qk) === '["hermit","chick","dwarf","ore","mail","bounty","knight"]', '★ 任務日誌列 7 條支線　←　' + qk.join('、'));
    ok(/q\.mail = 1; q\.mailIdx = 0; q\.mailT = 120;/.test(CODE) && /if \(q\.mailIdx !== i\) return talk/.test(CODE), '★ 送信：限時 2 分鐘、一定要照順序');
    ok(/if \(P\.quests\.mail === 1\) \{ MAIL\.forEach[\s\S]{0,120}P\.quests\.mail = 0; \}/.test(CODE), '★ 離開小鎮時信還沒送完 ⇒ 退回（不會把信帶到魔王城）');
    ok(/if \(e\.F\.ore\) \{[\s\S]{0,200}return;\s*\}\s*e\.dead = true; P\.kills\+\+;/.test(CODE), '★ 礦脈不算打倒的怪物（不影響結算的平均、懸賞）');
    ok(/case 'KeyL'/.test(CODE) || /c === 'KeyL'/.test(CODE), '按 L 打開任務日誌');
  }

  section('⑧ 頭目、傳說模式、動作與小玩法（老師 2026-12-15：娛樂性）');
  {
    ok(/W:\{n:'史萊姆王'[^}]*boss:1/.test(CODE) && /U:\{n:'巨蛛女王'[^}]*boss:1/.test(CODE) && /T:\{n:'怪盜頭目'[^}]*boss:1/.test(CODE),
       '★ 三章各一隻頭目：史萊姆王、巨蛛女王、怪盜頭目');
    ok(/B:\{n:'魔王'[^}]*final:1/.test(CODE) && /if \(e\.F\.final\) win\(\);\s*else if \(e\.F\.boss\) bossDown\(e\);/.test(CODE), '★★ 只有魔王倒下才通關；其他頭目倒下是 bossDown');
    ok((CODE.match(/boss:\{type:'[WUT]', rect:\[/g) || []).length === 3 && /need:\(\) => G\.song\.done/.test(CODE), '　頭目房：森林、洞窟、小鎮（小鎮要鐘響之後才出現）');
    ok(/if \(G\.A\.boss && G\.bossState !== 'dead'\) \{/.test(CODE), '★★ 頭目倒下之前出口是封住的');
    ok(/G\.objs\.push\(\{kind:'bosschest'[\s\S]{0,120}item:G\.A\.boss\.chest\}\)/.test(CODE), '　頭目倒下掉金色寶箱');
    ok(/const marks = G\.ng \? \[2 \/ 3, 1 \/ 3, 1 \/ 6\] : \[2 \/ 3, 1 \/ 3\];/.test(CODE), '★ 史萊姆王：血到 2/3、1/3 分裂（傳說模式多一次、一次分四隻）');
    ok(/kind:'shadow'[\s\S]{0,80}land:/.test(CODE) && /e\.hidden = true;/.test(CODE), '★ 巨蛛女王：爬上天花板，從地上影子的位置掉下來（先看得到影子才躲得掉）');
    ok(/src\.type === 'T' && P\.gold > 0/.test(CODE) && /Math\.ceil\(e\.stolen \* 1\.5\)/.test(CODE), '★ 怪盜頭目：撞到會偷金幣，打倒他還回 1.5 倍');
    ok(/if \(e\.hp < e\.max \/ 4 && !e\.beam\)/.test(CODE) && /G\.bossDark = true/.test(CODE), '★ 魔王第三階段：血剩 1/4 畫面變暗、火焰柱');
    /* 傳說模式 */
    ok(/hp = Math\.round\(hp \* 1\.6\); if \(atk > 0\) atk \+= 2;/.test(CODE) && /Math\.random\(\) < \.15\) \{ elite = true;/.test(CODE), '★★ 傳說模式：怪物 ×1.6 血、+2 攻擊；15% 是金色菁英怪');
    ok(/r\.carry = \{lv:P\.lv, maxHp:P\.maxHp, gold:P\.gold, bag:P\.bag\.slice\(\), equip:\{\.\.\.P\.equip\}\};/.test(CODE) && /function startLegend\(\)[\s\S]{0,400}ng:1, skills:\{spin:1\}\}\);[\s\S]{0,80}loadArea\(1\);/.test(CODE),
       '★★ 傳說模式從上一次通關的勇者接著玩（等級、裝備、背包保留），從第一章出發');
    ok(/function legendOpen\(\) \{ return !!\(STORE && STORE\.get\(\)\.clearCount > 0 && STORE\.get\(\)\.carry\); \}/.test(CODE), '　通關過一次才出現「傳說模式」');
    ok(/newBest = GAMESAVE\.setBest\(r, mode, P\.time\)/.test(CODE) && !/排行|排名/.test(CODE.replace(/不排行|不做排行/g, '')), '★ 個人最佳時間（不做排行）');
    /* 動作 */
    ok(/P\.roll = \.28; P\.rollCd = \.7; P\.inv = Math\.max\(P\.inv, \.32\);/.test(CODE), '★ 閃避翻滾：翻滾的瞬間不會受傷');
    ok(/P\.charge >= \.55/.test(CODE) && /Math\.round\(stats\(\)\.atk \* 1\.5\)/.test(CODE), '★ 蓄力迴旋斬：按住 0.55 秒、1.5 倍傷害');
    ok(/const SPIN_LV = 3;/.test(CODE) && /function spinReady\(\) \{ return !!P && \(P\.lv >= SPIN_LV \|\| !!P\.ng\); \}/.test(CODE),
       '★★ 迴旋斬是 Lv 3 學會的技能（傳說模式一開始就會）——老師：操作改變要讓學生知道');
    ok(/if \(!spinReady\(\)\) \{[\s\S]{0,120}if \(\(input\.atkQ \|\| input\.atkHeld\) && P\.atkCd <= 0\)/.test(CODE),
       '★★ 學會之前：按住攻擊鍵還是原本的連續攻擊（新手不會突然打不出去）');
    ok(/if \(P && G && spinReady\(\) && P\.charge >= \.55/.test(CODE), '　學會之前放開攻擊鍵不會使出迴旋斬');
    ok(/learn\('judge'\); checkSkills\(\);/.test(CODE) && /cardQ\.unshift\('skill:spin'\)/.test(CODE) && /P\.skills\.spin = 1;/.test(CODE),
       '★★ 升到 Lv 3 跳出「新技能」卡，說明新的按法（只跳一次）');
    ok(!/function checkSkills\(\)[^}]*hintsOn/.test(CODE), '★ 技能卡不受「程式觀念提示」開關影響（操作說明一定要看到）');
    ok(/skills:\{\.\.\.P\.skills\}\}/.test(CODE) && /loadArea\(save \? saveAreaIdx\(save\) : \(from \|\| 0\)\);\s*checkSkills\(\);/.test(CODE),
       '　看過技能卡記在存檔；舊存檔已經 Lv 3 以上，繼續遊戲時補跳一次');
    ok(/Math\.random\(\) < \.12/.test(CODE) && /function addCombo\(\)/.test(CODE), '　爆擊 12%、連擊數');
    /* 小玩法 */
    ok(/e\.escape = 20;/.test(CODE) && /function reachableSpot\(/.test(CODE), '★ 閃光哥布林：一定出現在走得到的地方，20 秒沒抓到就逃走');
    ok(/case '%': obj\('crack'\); G\.objs\[G\.objs\.length-1\]\.hp = 3;/.test(CODE) && /y >= G\.crackRow && !G\.crackOpen/.test(CODE), '★ 密室：裂縫牆打三下就破；打破之前小地圖不洩漏');
    const M = JSON.parse(PAGE.match(/const MAPS = (\{.*?\});\n/s)[1]);
    ok(['forest', 'cave', 'town', 'castle'].every(k => M[k].join('').includes('%') && M[k].join('').includes('V')), '　四章各有一間密室（裂縫牆＋寶箱）');
    ok(M.castle.join('').split('^').length - 1 === 4 && /rocks:\[10,8,29,17\]/.test(CODE), '★ 陷阱：魔王城地刺、洞窟大廳落石');
    ok(M.forest.join('').includes('F') && /fishLeft:5/.test(CODE), '★ 森林湖邊釣魚（一章 5 條）');
    const sk = CODE.slice(CODE.indexOf('const SKINS = {'), CODE.indexOf('function curSkin'));
    ok(JSON.stringify((sk.match(/^  ([a-z]+):\{i:/gm) || []).map(x => x.trim().split(':')[0])) === JSON.stringify(GS.SKIN_KEYS), '★ 遊戲的造型和存檔認得的 7 套一致');
    ok(/if \(UI\.card\) \{ UI\.card = null; \$\('#mCard'\)\.hidden = true; \}/.test(CODE), '　切到全螢幕畫面時先收起觀念卡（不會留在通關畫面後面）');
  }

  section('⑥ 程式設計頁的入口');
  const FC = read('11501/flowchart.html');
  ok(/<script src="\.\.\/shared\/gamesave\.js"><\/script>/.test(FC), '程式設計頁載入 gamesave.js');
  ok(/G\.unlocked\(UNITS, state\.done, state\.progStars, GATE, OPEN_ALL\)/.test(FC), '★★ 入口和遊戲頁用同一支判斷');
  ok(/\$\{morningstarCard\(\)\}/.test(FC) && /href="morningstar\.html"/.test(FC), '★ 關卡列表最下面放入口');
  ok(/🔒[\s\S]{0,400}晨星勇者[\s\S]{0,300}\$\{g\.done\} \/ \$\{g\.total\}/.test(FC), '★ 還沒開放時顯示「目前 n / 10 關」');

  console.log('\n通過 ' + pass + '／失敗 ' + fail);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
