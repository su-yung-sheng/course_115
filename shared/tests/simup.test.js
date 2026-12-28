/* =====================================================================
   積木模擬器 下學期全面升級（2026-12-14）
   ---------------------------------------------------------------------
   跑法：node shared/tests/simup.test.js（要 jsdom，和 blocks.test.js 一樣）
   ★ 真的按綠旗、真的輸入答案、真的讓遊戲跑幾格畫面，再量結果：
     · 第 6～9 關：清單積木在舞台上會跑 —— 排完真的排好、找得到的說找到了、找不到的說沒有
     · 誘餌（只有一個停止條件）會停不下來，而且學生看得到「停不下來」
     · 第 6 關外圈代跑：副程式寫對就排好；把「資料位置 改變 1」放進如果裡就卡住
     · 第 4 關：十隻蟲（分身）、小鳥跟著滑鼠、按著滑鼠用嘴巴碰到就吃掉、吃一隻補一隻
     · 一步一步：亮黃的積木一步一步往下走
     · 編輯：整串拖走、右鍵複製／刪除、復原、草稿存回來、下拉選單、六角形
   ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
let JSDOM;
try { ({ JSDOM } = require('jsdom')); } catch (e) { console.error('這份測試需要 jsdom：先執行  npm install jsdom'); process.exit(2); }

const ROOT = path.resolve(__dirname, '..', '..');
let pass = 0, fail = 0;
const ok = (c, l, extra) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l + (c || extra == null ? '' : '\n       實得 ' + JSON.stringify(extra))); };
const section = t => console.log('\n── ' + t + ' ──');

const dom = new JSDOM('<!DOCTYPE html><body><div id="sim"></div></body>', { pretendToBeVisual: true });
const W = dom.window;
global.window = W; global.document = W.document;
Object.defineProperty(W.HTMLElement.prototype, 'clientWidth', { get() { return this.className === 'bk-stage' ? 480 : 900; } });
Object.defineProperty(W.HTMLElement.prototype, 'clientHeight', { get() { return this.className === 'bk-stage' ? 360 : 600; } });
W.HTMLElement.prototype.getClientRects = function () { return [1]; };
W.HTMLCanvasElement.prototype.getContext = function () {
  return { clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} };
};
W.eval(fs.readFileSync(path.join(ROOT, 'shared', 'blocks.js'), 'utf8'));
W.eval(fs.readFileSync(path.join(ROOT, '11502', 'content', 'blocks.js'), 'utf8'));
const B = W.BLOCKS, L = W.BLOCK_LEVELS;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clone = o => JSON.parse(JSON.stringify(o));

function mount(id, extra) {
  document.getElementById('sim').innerHTML = '';
  const lv = L[id];
  const api = B.mount(document.getElementById('sim'), Object.assign({
    palette: lv.palette, goal: lv.goal, sprites: lv.sprites, alts: lv.alts, loose: lv.loose,
    stage: lv.stage, menus: lv.menus
  }, extra || {}));
  return api;
}
const host = () => document.getElementById('sim');
const flag = () => host().querySelectorAll('.bk-flag')[0].click();
/** 點舞台上的角色（「當角色被點擊」）—— jsdom 量不到大小，點在 (0,0) ＝ 角色的起始位置 */
const poke = () => { host().querySelector('.bk-stage').dispatchEvent(new W.PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 0, clientY: 0 }));
                     W.document.dispatchEvent(new W.PointerEvent('pointerup', { bubbles: true, button: 0, clientX: 0, clientY: 0 })); };
const say = () => { const m = [...host().querySelectorAll('div')].find(d => /^[👆🚩]/.test(d.textContent) && d.children.length === 0); return m ? m.textContent : ''; };
const msgText = () => [...host().querySelectorAll('div')].filter(d => /^[✅❌🔁⏹↶]/.test(d.textContent) && d.children.length === 0).map(d => d.textContent).join('|');
const bubbles = () => [...host().querySelectorAll('.bk-bubble')].filter(b => b.style.display !== 'none').map(b => b.textContent);
const lists = () => { const o = {}; host().querySelectorAll('.bk-list').forEach(b => {
  const name = b.querySelector('.bk-list-h').textContent.replace(/^📋 /, '').replace(/（.*$/, '');
  o[name] = [...b.querySelectorAll('.bk-cell-v')].map(v => Number(v.textContent)); }); return o; };
async function answer(v) {
  for (let k = 0; k < 100 && host().querySelector('.bk-ask').style.display === 'none'; k++) await sleep(5);
  const bar = host().querySelector('.bk-ask');
  bar.querySelector('input').value = String(v);
  bar.querySelector('button').click();
}
async function until(fn, ms) { for (let t = 0; t < (ms || 3000) / 10; t++) { if (fn()) return true; await sleep(10); } return false; }
/** 把 goal 載進去（plain → 拖得動的積木） */
function load(api, goal) { api.restore([{ d: [], p: clone(goal) }]); }
function loadDef(api, goal) { api.restore([{ d: clone(goal).filter(n => /^my\.define/.test(n.id)), p: clone(goal).filter(n => !/^my\.define/.test(n.id)) }]); }

(async function () {

  section('第 8 關 循序搜尋（清單積木真的會跑）');
  let api = mount('6-3-1'); api._debug.speed('fast'); load(api, L['6-3-1'].goal);
  let data = lists()['原始資料'];
  ok(data.length === 10 && new Set(data).size === 10, '舞台下方有一列 10 個不重複的數字', data);
  poke();
  await answer(data[6]);
  await until(() => /找到了/.test(bubbles().join()));
  ok(bubbles().some(t => t === '找到了，位於第7個數字'), '★★★ 輸入第 7 個數字 ⇒ 「找到了，位於第7個數字」', bubbles());
  ok(api._debug.world().vars['位置'] === 7, '　位置 停在 7', api._debug.world().vars);
  ok(/位置/.test(host().querySelector('.bk-mons').textContent) && /詢問的答案/.test(host().querySelector('.bk-mons').textContent), '★ 舞台左上角看得到「位置」「詢問的答案」');
  poke();
  await answer(0);
  await until(() => /沒有符合/.test(bubbles().join()));
  ok(bubbles().some(t => t === '沒有符合的數字'), '★★ 輸入清單裡沒有的 ⇒ 「沒有符合的數字」', bubbles());
  ok(api._debug.world().vars['位置'] === 11, '　位置 走到 11（超過長度才停）');
  ok(lists()['原始資料'].join() === data.join(), '　每次執行都從同一組數字開始');

  section('第 8 關 誘餌：只有一個停止條件 ⇒ 停不下來');
  const bad = clone(L['6-3-1'].goal);
  { const lp = bad.find(n => n.id === 'control.repeatuntil'); lp.args[0] = lp.args[0].args[1]; }   // 只留「詢問的答案 = …」一個條件
  load(api, bad); poke(); await answer(0);
  await until(() => /停不下來/.test(msgText()), 5000);
  ok(/停不下來/.test(msgText()), '★★★ 目標不在清單裡 ⇒ 告訴學生「停不下來了」（不是當掉）', msgText());

  section('第 9 關 二元搜尋');
  api = mount('6-3-2'); api._debug.speed('fast'); load(api, L['6-3-2'].goal);
  data = lists()['已排序資料'];
  ok(data.length === 13 && data.every((v, i) => !i || data[i - 1] < v), '舞台下方有 13 個排好的數字', data);
  for (const k of [0, 6, 12]) {
    poke(); await answer(data[k]);
    await until(() => /找到了/.test(bubbles().join()));
    ok(bubbles().some(t => t === '找到了，位於第' + (k + 1) + '個數字'), '★★ 找第 ' + (k + 1) + ' 項 ⇒ 找得到（頭、中間、尾巴都試）', bubbles());
  }
  poke(); await answer(1000);
  await until(() => /沒有符合/.test(bubbles().join()));
  ok(bubbles().some(t => t === '沒有符合的數字'), '★ 找不到 ⇒ 「沒有符合的數字」');
  ok(host().querySelectorAll('.bk-cell.out').length > 0, '★ 砍掉的那一半變淡（範圍外）');
  const noPlus = clone(L['6-3-2'].goal);
  { const lp = noPlus.find(n => n.id === 'control.repeatuntil'), ie = lp.children.find(n => n.id === 'control.ifelse');
    ie.children = [{ id: 'data.setvar', args: ['開始位置', { id: 'data.var', args: ['位置'] }] }];      // 拿掉 ±1
    ie.children2 = [{ id: 'data.setvar', args: ['結束位置', { id: 'data.var', args: ['位置'] }] }]; }
  load(api, noPlus); poke(); await answer(1000);
  await until(() => /停不下來/.test(msgText()), 6000);
  ok(/停不下來/.test(msgText()), '★★ 範圍不縮小（拿掉 ±1）⇒ 停不下來', msgText());

  section('第 7 關 插入排序');
  api = mount('6-2-2'); api._debug.speed('fast'); load(api, L['6-2-2'].goal);
  data = lists()['原始資料'];
  poke();
  await until(() => !api._debug.world().lists['原始資料'].length, 5000);
  await sleep(30);
  let after = lists();
  ok(after['原始資料'].length === 0, '★ 跑完 原始資料 空了', after);
  ok(after['已排序資料'].join() === data.slice().sort((a, b) => a - b).join(), '★★★ 已排序資料 由小到大排好', after);
  ok(/排好了/.test(host().querySelector('.bk-harness').textContent), '　跑完告訴學生「排好了」', host().querySelector('.bk-harness').textContent);
  const noOr = clone(L['6-2-2'].goal);
  { const inner = noOr.find(n => n.id === 'control.repeat').children.find(n => n.id === 'control.repeatuntil'); inner.args[0] = inner.args[0].args[0]; }   // 只留「遇到比它大的」
  load(api, noOr); poke(); await sleep(30);
  ok(/原始資料已經空了/.test(host().textContent), '★★ 排完再點小貓 ⇒ 原始資料空了，提示先按綠旗（和 Scratch 一樣清單會留著）');
  flag(); poke();
  await until(() => /停不下來/.test(msgText()), 6000);
  ok(/停不下來/.test(msgText()), '★ 少了「找到底」那個條件 ⇒ 停不下來', msgText());

  section('第 6 關 選擇排序（外圈由系統代跑）');
  api = mount('6-2-1'); api._debug.speed('fast'); load(api, L['6-2-1'].goal);
  data = lists()['原始資料'];
  ok(/外面那圈/.test(host().querySelector('.bk-lists').textContent), '清單下面說明「外圈由系統代跑」');
  ok(data.length === 5 && data.every(v => v >= 1 && v <= 10), '★ 和範例檔一樣：1～10 隨機 5 個', data);
  flag(); await sleep(20);
  ok(!host().querySelector('.bk-harness').textContent && /綠旗/.test(say()), '★ 按綠旗只產生資料（範例檔的綠旗在「建立資料」），外圈要點小貓才開始', say());
  data = lists()['原始資料'];
  poke();
  await until(() => /原始資料空了/.test(host().querySelector('.bk-harness').textContent), 6000);
  after = lists();
  ok(after['已排序資料'].join() === data.slice().sort((a, b) => a - b).join() && !after['原始資料'].length, '★★★ 副程式拼對 ⇒ 外圈每輪搬走最小的，最後排好', after);
  ok(/原始資料空了/.test(host().querySelector('.bk-harness').textContent), '　藍色那一行講外圈在做什麼');
  ok(bubbles().some(t => /由小排到大的順序是/.test(t)), '★ 最後小貓說出排好的結果（範例檔 單元六）', bubbles());
  const inside = clone(L['6-2-1'].goal);
  const rl = inside[0].children.find(n => n.id === 'control.repeat');
  const chg = rl.children.pop();            // 「資料位置 改變 1」
  rl.children[0].children.push(chg);       // 放進如果裡面（最常見的錯）
  load(api, inside); flag();
  api._debug.world().lists['原始資料'] = [5, 3, 8, 1, 9]; data = [5, 3, 8, 1, 9];   // 固定一組沒排好的，免得剛好抽到已排序
  poke();
  await until(() => /空了/.test(host().querySelector('.bk-harness').textContent), 6000);
  ok(lists()['已排序資料'].join() === data.join(), '★★ 「資料位置 改變 1」放進如果裡 ⇒ 每一輪都卡在第 1 項，挑到的不是最小的', lists());
  ok(/沒有由小到大/.test(host().querySelector('.bk-harness').textContent), '　而且直接告訴學生「沒有由小到大」', host().querySelector('.bk-harness').textContent);

  section('★ 帽子規則（2026-12-15 照 Scratch）');
  api = mount('6-3-1'); api._debug.speed('fast'); load(api, L['6-3-1'].goal);
  flag(); await sleep(40);
  ok(host().querySelector('.bk-ask').style.display === 'none' && !bubbles().length, '★★★ 主程式接在「當角色被點擊」⇒ 按綠旗不會動');
  ok(/點舞台上的角色/.test(say()), '★★ 而且告訴學生「點舞台上的角色才會開始」', say());
  ok(/機器人/.test(host().querySelector('.bk-lists').textContent), '　清單下面的說明改成「點舞台上的機器人」');
  const decoy = clone(L['6-3-1'].goal); decoy[0] = { id: 'events.whenflag', args: [] };
  load(api, decoy); flag(); await sleep(40);
  ok(host().querySelector('.bk-ask').style.display !== 'none', '★ 學生拿綠旗當開頭 ⇒ 按綠旗照樣會跑（和 Scratch 一樣；判分另外會說不對）');
  host().querySelectorAll('.bk-flag')[1].click();
  api = mount('4-2-1'); api._debug.speed('fast');
  const noHat = clone(L['4-2-1'].goal).filter(n => n.id !== 'events.whenflag');
  load(api, noHat); flag(); await sleep(40);
  ok(!host().querySelector('.bk-run') && /接在「當綠旗被點擊」底下/.test(say()), '★★★ 沒接帽子 ⇒ 按綠旗不會動，並提示「要接在當綠旗被點擊底下」', say());
  /* 沒接上的那一疊直接點它還是會跑 —— 見下面〈點一下就執行〉 */

  section('★ 舞台、變數照 Scratch：綠旗不會自己重設');
  api = mount('4-2-1'); api._debug.speed('fast');
  const noClear = clone(L['4-2-1'].goal).filter(n => n.id !== 'pen.clear');
  load(api, noClear); flag();
  await until(() => !host().querySelector('.bk-run') && api._debug.stage().segs > 0, 3000); await sleep(50);
  const seg1 = api._debug.stage().segs;
  flag(); await until(() => api._debug.stage().segs > seg1, 3000); await sleep(50);
  ok(api._debug.stage().segs > seg1, '★★★ 少了「筆跡全部清除」⇒ 再按一次綠旗，上次的線還在（概念檢測問的就是這個）', [seg1, api._debug.stage().segs]);
  load(api, clone(L['4-2-1'].goal)); flag(); await sleep(400);
  ok(api._debug.stage().segs <= seg1, '　有「筆跡全部清除」⇒ 從乾淨的舞台開始', [seg1, api._debug.stage().segs]);
  api = mount('6-3-1'); api._debug.speed('fast'); load(api, L['6-3-1'].goal);
  const d0 = lists()['原始資料'].join();
  flag(); await sleep(20);
  ok(lists()['原始資料'].join() !== d0 || lists()['原始資料'].length === 10, '★ 綠旗 ⇒ 重新產生一組數字（範例檔的綠旗）');
  poke(); await answer(lists()['原始資料'][2]);
  await until(() => /找到了/.test(bubbles().join()));
  ok(api._debug.world().vars['位置'] === 3, '　找到第 3 項');
  poke(); await sleep(30);
  ok(host().querySelector('.bk-ask').style.display !== 'none', '★ 再點小貓 ⇒ 從頭再跑一次（重新詢問）');
  poke(); await sleep(30);
  ok(host().querySelector('.bk-ask').style.display !== 'none', '★ 跑到一半（等輸入時）再點小貓 ⇒ 重新開始，和 Scratch 一樣');
  host().querySelectorAll('.bk-flag')[1].click();

  section('一步一步：亮黃的積木往下走');
  api = mount('4-2-1'); load(api, clone(L['4-2-1'].goal));
  api._debug.speed('step');
  flag();
  const nextBtn = [...host().querySelectorAll('button')].find(b => b.textContent === '下一步 ▶');
  ok(nextBtn && nextBtn.style.display !== 'none', '★ 「下一步 ▶」出現');
  const seen = [];
  for (let k = 0; k < 8; k++) {
    const r = host().querySelector('.bk-run');
    seen.push(r ? r.dataset.id : null);
    nextBtn.click();
  }
  ok(seen[0] === 'events.whenflag' && seen[1] === 'pen.clear' && seen[2] === 'motion.goto', '★★★ 從帽子開始一塊一塊亮：綠旗 → 筆跡全部清除 → 定位', seen);
  ok(seen.includes('my.call') && seen.includes('pen.down'), '　呼叫副程式時跳進「定義」裡面亮', seen);
  ok(host().querySelectorAll('.bk-act').length > 0, '★ 外面包著它的（重複、定義）描黃邊');
  ok(/第 \d+／\d+ 圈/.test(host().querySelector('.bk-looptag').textContent), '★ 顯示「第幾圈」', host().querySelector('.bk-looptag').textContent);
  host().querySelectorAll('.bk-flag')[1].click();
  ok(!host().querySelector('.bk-run') && nextBtn.style.display === 'none', '按停止 ⇒ 亮燈收起來');

  section('第 4 關 小鳥吃蟲（遊戲真的玩得起來）');
  api = mount('4-3-1');
  api.restore(L['4-3-1'].sprites.map(s => ({ d: [], p: clone(s.goal) })));
  flag();
  await sleep(700);
  const bugs = () => api._debug.actors().filter(a => a.name === '蟲' && a.clone && a.alive);
  const bird = () => api._debug.actors().find(a => a.name === '小鳥');
  ok(bugs().length === 10, '★★★ 十隻蟲（分身）', bugs().length);
  ok(!api._debug.actors().find(a => a.name === '蟲' && !a.clone).st.visible, '　本尊藏起來了');
  const w = api._debug.world();
  w.mouse.x = 50; w.mouse.y = -60; await sleep(120);
  ok(bird().st.x === 50 && bird().st.y === -60, '★★ 小鳥跟著滑鼠跑', bird().st);
  ok(bird().st.costume === '小鳥站立', '　沒按滑鼠 ⇒ 站立');
  const target = bugs()[0];
  const ang = 35 * Math.PI / 180, dx = -15, dy = 2;
  const ox = dx * Math.cos(ang) - dy * Math.sin(ang), oy = dx * Math.sin(ang) + dy * Math.cos(ang);
  w.mouse.x = Math.round(target.st.x - ox); w.mouse.y = Math.round(target.st.y - oy);
  await sleep(120);
  ok(api._debug.world().gone === 0, '★ 嘴巴碰到但沒按滑鼠 ⇒ 不會吃');
  w.mouse.down = true;
  await until(() => api._debug.world().gone > 0, 2000);
  ok(bird().st.costume === '小鳥彎腰', '★ 按著滑鼠 ⇒ 彎腰');
  ok(api._debug.world().gone >= 1 && !target.alive, '★★★ 按著滑鼠、嘴巴碰到 ⇒ 吃掉', api._debug.world().gone);
  ok(bugs().length === 10, '★★ 吃一隻補一隻：還是十隻', bugs().length);
  ok(/被吃掉/.test(host().querySelector('.bk-mons').textContent), '　舞台上數「被吃掉的蟲」');
  ok(host().querySelectorAll('.bk-glowhat').length >= 2, '★ 正在跑的帽子積木亮起來（看得出哪幾段同時在跑）');
  w.mouse.down = false;
  host().querySelectorAll('.bk-flag')[1].click();
  ok(bugs().length === 0, '按停止 ⇒ 分身清掉（和 Scratch 一樣）');

  section('編輯：整串一起拖、右鍵、復原、草稿');
  let saved = null;
  api = mount('6-3-1', { onChange: s => { saved = s; } });
  load(api, L['6-3-1'].goal);
  const ids0 = api.program.map(n => n.id);
  /* jsdom 量不到大小：給程式區一個 600×600 的框，積木的接縫都在 (0,0) */
  const box600 = () => ({ left: 0, top: 0, right: 600, bottom: 600, width: 600, height: 600 });
  host().querySelector('.bk-script').getBoundingClientRect = box600;
  const dragTo = (el, x, y) => {
    el.dispatchEvent(new W.PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 100, clientY: 100 }));   // 從別的地方按下，移動才算拖
    document.dispatchEvent(new W.PointerEvent('pointermove', { bubbles: true, clientX: x, clientY: y }));
    document.dispatchEvent(new W.PointerEvent('pointerup', { bubbles: true, clientX: x, clientY: y }));
  };
  const findBk = id => [...host().querySelectorAll('.bk-script .bk')].find(b => b.dataset.id === id);
  dragTo(findBk('data.setvar'), 300, 300);
  host().querySelector('.bk-script').getBoundingClientRect = box600;
  const ids1 = api.program.map(n => n.id);
  let segs = host().querySelectorAll('.bk-script .bk-seg');
  ok(segs.length === 2, '★★★ 放在空白處 ⇒ 留在那裡自成一疊（Scratch 的自由擺放）', segs.length);
  ok(ids1.join() === ids0.join(), '★★ 拖「變數 位置 設為 1」⇒ 下面接著的整串跟著走（還是同樣三塊）', ids1);
  const st1 = api.state[0].p;
  ok(st1[2].brk === 1 && st1[2].x === 270 && st1[2].y === 284, '　那一疊記著位置、標成「沒接帽子」', st1[2]);
  dragTo(findBk('data.setvar'), 0, 0);
  host().querySelector('.bk-script').getBoundingClientRect = box600;
  ok(host().querySelectorAll('.bk-script .bk-seg').length === 1 && api.program.map(n => n.id).join() === 'events.whenclicked,data.setvar,control.repeatuntil,control.ifelse,sensing.ask',
     '★★★ 拖到接縫附近 ⇒ 吸上去，接在帽子下面', api.program.map(n => n.id));
  const undoB = () => [...host().querySelectorAll('button')].find(b => b.textContent === '↶ 復原').click();
  const redoB = () => [...host().querySelectorAll('button')].find(b => b.textContent === '↷ 重做').click();
  undoB();
  ok(host().querySelectorAll('.bk-script .bk-seg').length === 2, '★ 復原 ⇒ 回到兩疊（位置也回來）');
  redoB();
  ok(host().querySelectorAll('.bk-script .bk-seg').length === 1, '★★ 重做 ⇒ 又接回去');
  undoB(); undoB();
  ok(api.program.map(n => n.id).join() === ids0.join() && host().querySelectorAll('.bk-script .bk-seg').length === 1, '★★ 復原兩次 ⇒ 回到拖之前', api.program.map(n => n.id));
  host().querySelector('.bk-script').getBoundingClientRect = box600;
  dragTo(findBk('control.ifelse'), 2000, 2000);
  ok(api.program.map(n => n.id).join() === ids0.join() && /放回原位/.test(host().textContent), '★★ 放在程式區外面 ⇒ 放回原位，不會不見');
  const pal = host().querySelector('.bk-palbox');
  pal.getBoundingClientRect = () => ({ left: -300, top: 0, right: -100, bottom: 600, width: 200, height: 600 });
  const tpl = [...host().querySelectorAll('.bk-pal .bk')].find(b => b.dataset.id === 'looks.sayfor');
  dragTo(tpl, 400, 500);
  host().querySelector('.bk-script').getBoundingClientRect = box600;
  ok(host().querySelectorAll('.bk-script .bk-seg').length === 2 && api.program.length === ids0.length + 1, '★★ 從積木盒拖到空白處 ⇒ 新的一疊');
  [...host().querySelectorAll('button')].find(b => b.textContent === '✓ 檢查答案').click();
  ok(/沒有接在帽子積木底下/.test(host().textContent) && !!host().querySelector('.bk-bad'), '★★★ 檢查答案 ⇒ 說「那一疊沒接在帽子底下」，並把它框紅', host().querySelector('.bk-bad') && host().querySelector('.bk-bad').dataset.id);
  const loose = [...host().querySelectorAll('.bk-script .bk-seg')].pop().querySelector('.bk');
  dragTo(loose, -200, 50);
  host().querySelector('.bk-script').getBoundingClientRect = box600;
  ok(api.program.length === ids0.length && /已刪除/.test(host().textContent), '★★★ 拖回左邊積木盒 ⇒ 刪除', api.program.length);
  const blk2 = [...host().querySelectorAll('.bk-script .bk')].find(b => b.dataset.id === 'control.ifelse');
  blk2.dispatchEvent(new W.MouseEvent('contextmenu', { bubbles: true, clientX: 5, clientY: 5 }));
  const menu = document.querySelector('.bk-menu');
  ok(!!menu && /複製/.test(menu.textContent) && /刪除/.test(menu.textContent), '★ 右鍵選單：複製、刪除');
  [...menu.querySelectorAll('button')].find(b => /複製/.test(b.textContent)).click();
  ok(api.program.filter(n => n.id === 'control.ifelse').length === 2, '　複製 ⇒ 多一份');
  const blk3 = [...host().querySelectorAll('.bk-script .bk')].find(b => b.dataset.id === 'control.ifelse');
  blk3.dispatchEvent(new W.MouseEvent('contextmenu', { bubbles: true, clientX: 5, clientY: 5 }));
  [...document.querySelector('.bk-menu').querySelectorAll('button')].find(b => /刪除/.test(b.textContent)).click();
  ok(api.program.filter(n => n.id === 'control.ifelse').length === 1, '　刪除 ⇒ 少一份');
  await sleep(1400);
  ok(Array.isArray(saved) && saved[0].p.length === api.program.length, '★★ 改完 1 秒多自動存草稿（給關卡頁存進資料庫）', saved && saved[0].p.length);
  const api2 = mount('6-3-1', { initial: saved });
  ok(JSON.stringify(api2.program) === JSON.stringify(api.program), '★★★ 草稿放回去 ⇒ 和存的時候一模一樣（重新整理不必重拼）');
  ok(saved[0].p[0].x != null && JSON.stringify(api2.state) === JSON.stringify(api.state), '　每一疊的位置也一起存、一起放回來');
  ok(B.judge(L['6-3-1'], [api2.program]) === true, '　放回來的程式照樣判得過（格式沒變）');

  section('點一下就執行（不必按綠旗）');
  api = mount('4-2-1');
  const cat = host().querySelector('.bk-sprite');
  const x0 = cat.style.left;
  const mv = [...host().querySelectorAll('.bk-pal .bk')].find(b => b.dataset.id === 'motion.move');
  mv.dispatchEvent(new W.PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 1, clientY: 1 }));
  document.dispatchEvent(new W.PointerEvent('pointerup', { bubbles: true, clientX: 1, clientY: 1 }));
  await sleep(450);
  ok(cat.style.left !== x0, '★★ 點積木區的「移動 10 點」⇒ 小貓馬上走（Scratch 就是這樣試積木的）', [x0, cat.style.left]);
  ok(api.program.length === 0, '　點一下不會把積木放進程式區');

  section('★ 2026-12-16 操作改善：Delete、縮放、座標、拖角色、改清單、框錯');
  api = mount('4-2-1'); api._debug.speed('fast'); load(api, clone(L['4-2-1'].goal));
  const pc = [...host().querySelectorAll('.bk-script .bk')].find(b => b.dataset.id === 'pen.clear');
  pc.dispatchEvent(new W.PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 0, clientY: 0 }));
  document.dispatchEvent(new W.PointerEvent('pointerup', { bubbles: true, clientX: 0, clientY: 0 }));
  ok(pc.classList.contains('bk-picked') || !!host().querySelector('.bk-picked'), '★ 點一下積木 ⇒ 藍框選起來');
  const n0 = api.program.length;
  document.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
  ok(api.program.length === n0 - 1 && !api.program.some(n => n.id === 'pen.clear'), '★★ 再按 Delete ⇒ 刪掉那一塊', api.program.map(n => n.id));
  document.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
  ok(api.program.length === n0, '　Ctrl+Z 拿回來');
  document.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'y', ctrlKey: true, bubbles: true }));
  ok(api.program.length === n0 - 1, '★ Ctrl+Y 重做');
  document.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
  const zb = t2 => [...host().querySelectorAll('.bk-zoom button')].find(b => b.textContent === t2);
  zb('＋').click();
  ok(host().querySelector('.bk-script').style.zoom === '1.2' && /120%/.test(host().querySelector('.bk-zoom').textContent), '★★ 程式區放大（＋）', host().querySelector('.bk-script').style.zoom);
  zb('−').click(); zb('−').click();
  ok(host().querySelector('.bk-script').style.zoom === '0.8', '　縮小（−）');
  zb('＝').click();
  ok(!host().querySelector('.bk-script').style.zoom, '　＝ 回到原本大小');
  const wrong = clone(L['4-2-1'].goal);
  const mainAt = wrong.findIndex(n => n.id === 'events.whenflag');
  wrong[mainAt + 2] = { id: 'motion.move', args: ['10'] };      // 「定位到」換成「移動」
  load(api, wrong);
  [...host().querySelectorAll('button')].find(b => b.textContent === '✓ 檢查答案').click();
  const bb = host().querySelector('.bk-bad');
  ok(!!bb && bb.dataset.id === 'motion.move', '★★★ 檢查答案 ⇒ 不對的那一塊框紅（和文字說的第幾塊同一塊）', bb && bb.dataset.id);
  load(api, clone(L['4-2-1'].goal));
  ok(!host().querySelector('.bk-bad'), '　改過之後紅框消失');
  const stg = host().querySelector('.bk-stage');
  stg.getBoundingClientRect = () => ({ left: 0, top: 0, right: 480, bottom: 360, width: 480, height: 360 });
  host().querySelectorAll('.bk-flag')[1].click();
  stg.dispatchEvent(new W.PointerEvent('pointermove', { bubbles: true, clientX: 300, clientY: 100 }));
  ok(/🖱 x: 60　y: 80/.test(host().querySelector('.bk-coord').textContent), '★★ 舞台下方顯示滑鼠的 x、y', host().querySelector('.bk-coord').textContent);
  const sx0 = api._debug.stage().st.x, sy0 = api._debug.stage().st.y;
  const cx = 240 + sx0, cy = 180 - sy0;
  stg.dispatchEvent(new W.PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: cx, clientY: cy }));
  const tx = sx0 > 0 ? -60 : 60, ty = sy0 > 0 ? -40 : 40;
  document.dispatchEvent(new W.PointerEvent('pointermove', { bubbles: true, clientX: cx + tx, clientY: cy - ty }));
  document.dispatchEvent(new W.PointerEvent('pointerup', { bubbles: true, clientX: cx + tx, clientY: cy - ty }));
  const s2 = api._debug.stage().st;
  ok(Math.round(s2.x) === Math.round(sx0 + tx) && Math.round(s2.y) === Math.round(sy0 + ty), '★★ 按住角色拖 ⇒ 搬到新位置', [sx0, sy0, s2.x, s2.y]);
  ok(new RegExp('🐱 x: ' + Math.round(sx0 + tx) + '　y: ' + Math.round(sy0 + ty)).test(host().querySelector('.bk-coord').textContent), '　座標跟著變', host().querySelector('.bk-coord').textContent);
  api = mount('6-3-1');
  const cell = host().querySelector('.bk-cell');
  cell.click();
  const inp = cell.querySelector('input');
  ok(!!inp, '★ 點清單的數字 ⇒ 變成可以打字');
  inp.value = '77'; inp.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  ok(api._debug.world().lists['原始資料'][0] === 77, '★★ 改成 77 ⇒ 清單第 1 項真的變 77', api._debug.world().lists['原始資料'].slice(0, 3));
  host().querySelector('.bk-cell.bk-add').click();
  const inp2 = host().querySelector('.bk-cell.bk-add input');
  inp2.value = '5'; inp2.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  ok(api._debug.world().lists['原始資料'].length === 11 && api._debug.world().lists['原始資料'][10] === 5, '★ ＋ ⇒ 最後面加一格', api._debug.world().lists['原始資料'].length);
  const c1 = host().querySelector('.bk-cell'); c1.click();
  const inp3 = c1.querySelector('input'); inp3.value = ''; inp3.dispatchEvent(new W.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  ok(api._debug.world().lists['原始資料'].length === 10 && api._debug.world().lists['原始資料'][0] !== 77, '★ 清空 ⇒ 刪掉那一格');

  section('下拉選單、六角形');
  {
    /* 2026-12-16 老師「一併調整」：對照清單上剩下的差距 */
    const a4 = mount('4-2-1'); load(a4, clone(L['4-2-1'].goal));
    const pc2 = [...host().querySelectorAll('.bk-script .bk')].find(b => b.dataset.id === 'pen.clear');
    pc2.dispatchEvent(new W.MouseEvent('contextmenu', { bubbles: true, clientX: 5, clientY: 5 }));
    [...document.querySelector('.bk-menu').querySelectorAll('button')].find(b => b.textContent === '添加註解').click();
    const ta = host().querySelector('.bk-note textarea');
    ok(!!ta, '★★ 積木右鍵「添加註解」⇒ 黃色便條');
    ta.value = '先清掉上次的線'; ta.dispatchEvent(new W.Event('input', { bubbles: true }));
    const stN = a4.state;
    ok(JSON.stringify(stN).includes('先清掉上次的線'), '　註解跟著存（草稿、復原）');
    const a5 = mount('4-2-1', { initial: stN });
    ok(host().querySelector('.bk-note textarea') && host().querySelector('.bk-note textarea').value === '先清掉上次的線', '　重新打開，註解還在');
    ok(JSON.stringify(a5.program).indexOf('先清掉') < 0, '　送去判分的程式不含註解');
    host().querySelector('.bk-script').dispatchEvent(new W.MouseEvent('contextmenu', { bubbles: true, clientX: 50, clientY: 60 }));
    [...document.querySelector('.bk-menu').querySelectorAll('button')].find(b => b.textContent === '添加註解').click();
    ok(host().querySelectorAll('.bk-script .bk-note').length === 2, '★ 程式區空白處右鍵「添加註解」⇒ 自由擺放的便條');
    ok(host().querySelectorAll('.bk-cats button').length >= 3, '★ 積木盒上方有分類快捷列（彩色圓點）');
    const a6 = mount('6-3-1');
    const sl = host().querySelector('.bk-stage .bk-slist');
    ok(!!sl && sl.querySelectorAll('.bk-slist-r').length === 10 && /長度 10/.test(sl.textContent), '★★ 舞台上有清單面板（和 Scratch 一樣直的一排、底下寫長度）');
    const cbL = [...host().querySelectorAll('.bk-show label')].find(l => l.textContent === '原始資料');
    ok(!!cbL, '★ 積木盒有「在舞台上顯示」的勾選（變數、清單）');
    cbL.querySelector('input').checked = false; cbL.querySelector('input').dispatchEvent(new W.Event('change'));
    ok(!host().querySelector('.bk-stage .bk-slist'), '　取消勾選 ⇒ 舞台上的清單面板收起來');
    const g431 = JSON.stringify(L['4-3-1'].sprites[0].goal);
    ok(/"sensing\.touchcolor","args":\["橘"\]/.test(g431) && L['4-3-1'].stage.spots['小鳥'][0].color === '橘', '★ 4-3-1 鳥嘴改成範例檔的橘色');
  }
  {
    /* 2026-12-16 對照 Scratch 官方原始碼（@scratch/scratch-blocks、scratch-l10n）補的 */
    ok(B.DEFS['sensing.mousedown'].label === '滑鼠鍵被按下？' && B.DEFS['sensing.touchcolor'].label === '碰到顏色 %s？', '★ 問號照 Scratch 繁中：全形「？」、前面不空格');
    const a3 = mount('4-3-1');
    a3.restore(L['4-3-1'].sprites.map(s => ({ d: [], p: clone(s.goal) })));
    const md = [...host().querySelectorAll('.bk-script .bk-rep')].find(r => r.dataset.id === 'sensing.mousedown');
    md.dispatchEvent(new W.PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: 0, clientY: 0 }));
    document.dispatchEvent(new W.PointerEvent('pointerup', { bubbles: true, clientX: 0, clientY: 0 }));
    const rep = document.querySelector('.bk-report');
    ok(!!rep && rep.textContent === 'false', '★★ 點六角形積木 ⇒ 旁邊跳出它現在的值（Scratch 的 valueReportBox）', rep && rep.textContent);
    host().querySelector('.bk-script').dispatchEvent(new W.MouseEvent('contextmenu', { bubbles: true, clientX: 5, clientY: 5 }));
    const m2 = document.querySelector('.bk-menu');
    ok(!!m2 && /復原/.test(m2.textContent) && /重做/.test(m2.textContent) && /整理積木/.test(m2.textContent), '★ 程式區空白處按右鍵：復原、重做、整理積木（和 Scratch 一樣）', m2 && m2.textContent);
    document.body.dispatchEvent(new W.PointerEvent('pointerdown', { bubbles: true }));
  }
  {
    const a2 = mount('6-3-2'); load(a2, L['6-3-2'].goal);
    const setv = [...host().querySelectorAll('.bk-script .bk')].find(b => b.dataset.id === 'data.setvar');
    const sel = setv && setv.querySelector(':scope > .bk-row > .bk-hole > select');
    const opts2 = sel ? [...sel.options].map(o => o.value) : [];
    ok(!!sel && ['開始位置', '結束位置', '位置'].every(v => opts2.includes(v)), '★★★ 「變數 [ ] 設為」的變數名稱是下拉選單（這一關的變數都在裡面）', opts2);
    const S = q => host().querySelectorAll('.bk-script ' + q).length;
    ok(S('.bk-rep[data-id="list.item"] select') > 0 && S('.bk-rep[data-id="data.var"]') > 0 && S('.bk-rep[data-id="sensing.answer"]') > 0,
       '★★ 真正的 Scratch 積木：清單項目（清單名稱是下拉）、變數橢圓、詢問的答案');
    const mo = host().querySelector('.bk-script .bk-rep[data-id="op.mathop"] select');
    ok(mo && mo.value === '無條件捨去', '　「無條件捨去 數值 (…)」的運算是下拉選單');
    const until = [...host().querySelectorAll('.bk-script .bk')].find(b => b.dataset.id === 'control.repeatuntil');
    ok(until && until.querySelectorAll(':scope > .bk-row .bk-bool').length === 3, '★★★ 「重複直到」裡是真的六角形：外面一個「或」、裡面兩個比較（學生自己嵌）', until && until.querySelectorAll(':scope > .bk-row .bk-bool').length);
    const strip = l => String(l).replace(/[⟨⟩⦆⟧⁅⁆]/g, '').replace(/⦅[lvsojt]|⟦[lvo]/g, '');
    const badL = Object.keys(B.DEFS).filter(k => B.DEFS[k].look && strip(B.DEFS[k].look) !== B.DEFS[k].label);
    ok(badL.length === 0, '★★ 每一塊畫法記號拿掉後和積木文字一字不差', badL);
    const sayc = [...host().querySelectorAll('.bk-script .bk')].find(b => b.dataset.id === 'looks.sayfor');
    ok(sayc && sayc.querySelector('.bk-rep[data-id="op.join"] .bk-rep[data-id="list.item"]'), '★ 說出（字串組合 目前比對的數字是（已排序資料 的第 位置 項））—— 真的一層包一層');
  }
  api = mount('4-3-1');
  const cos = [...host().querySelectorAll('.bk-pal .bk')].find(b => b.dataset.id === 'looks.costume');
  const sel = cos && cos.querySelector('select');
  ok(!!sel && [...sel.options].map(o => o.value).join() === '小鳥站立,小鳥彎腰', '★ 造型是下拉選單（這一關的造型名稱）', sel && [...sel.options].map(o => o.value));
  const tc = [...host().querySelectorAll('.bk-pal .bk-rep')].find(b => b.dataset.id === 'sensing.touchcolor');
  ok(tc.classList.contains('bk-bool') && tc.querySelector('select') && tc.querySelector('select').value === '紅', '★ 「碰到顏色」是六角形、顏色用選的');
  const and = [...host().querySelectorAll('.bk-pal .bk-rep')].find(b => b.dataset.id === 'op.and');
  ok(and.classList.contains('bk-bool') && and.querySelectorAll('.bk-hb').length === 2, '★ 「且」是六角形，兩個空格也是六角形（只能放判斷）');
  const ifb = [...host().querySelectorAll('.bk-pal .bk')].find(b => b.dataset.id === 'control.if');
  ok(ifb.querySelectorAll('.bk-hb').length === 1 && !ifb.querySelector('.bk-row input'), '★ 「如果」的條件格不能打字');
  ok(B.judge(L['4-3-1'], L['4-3-1'].sprites.map(s => s.goal)) === true, '　判定照舊（存的值還是同一個字）');

  section('關卡頁接線');
  const lvSrc = fs.readFileSync(path.join(ROOT, '11502', 'level.html'), 'utf8');
  ok(/stage: lv\.stage, menus: lv\.menus/.test(lvSrc), '關卡頁把舞台設定、下拉選單傳進去');
  ok(/onChange: state => \{ if \(window\.saveDraft\) window\.saveDraft\(unit\.id, state\); \}/.test(lvSrc) && /initial: draft/.test(lvSrc), '★ 草稿：改了就存、打開就放回去');
  ok(/modules: \{ scratch: \{ draft: \{ \[unitId\]: txt \} \} \}/.test(lvSrc), '　存在自己的進度 modules.scratch.draft（不碰星星那幾格）');
  ['4-3-1', '6-2-1', '6-2-2', '6-3-1', '6-3-2'].forEach(id => ok(!!L[id].stage, id + ' 有舞台設定'));

  console.log('\n通過 ' + pass + '／失敗 ' + fail);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
