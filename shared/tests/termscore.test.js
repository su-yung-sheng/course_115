/* 學期結算：每週評分平均 ＋ 總星數 → 學期成績（老師 2026-12-16）
   跑法：node shared/tests/termscore.test.js

   ★ 老師：「想要來結算上學期成績，除了每週評分外，總星星數也要列入」
           「停課的分數怎麼計算?」「只能一個班一個班下載?沒有一鍵計算全部結算功能?」
   ⇒ 教師端「🧮 學期結算」：全部班級一次算；規則在 shared/termscore.js。

   這一份釘住
     ① 停課週不列入（不是 0 分、也不是基本分），但那週拿到的星星照樣算進總星數
     ② 結算日：之後的星星不算；結算日那一週只看結算日以前的課
     ③ 每週分數和「📅 每週評分」逐週一模一樣（同一支 weekScore、同一個週次切法）
     ④ 星數分數用固定的目標星數（不排名）、上限 100；學期成績四捨五入
     ⑤ 示範帳號（學號 00 結尾）不列入
     ⑥ 教師端真的接上這一支，而且不另寫一份算法 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), l + '（得到 ' + JSON.stringify(a) + '）');
const section = t => console.log('\n── ' + t + ' ──');

const win = {};
new Function('window', read('shared/schedule.js'))(win);
new Function('window', read('shared/termscore.js'))(win);
const S = win.SCHEDULE, TS = win.TERMSCORE;

const START = '2026-08-31';                         // 第 1 週的星期一
const at = (d, h) => new Date(d + 'T' + (h || '10') + ':00:00').getTime();
// 801 每週四第 2 節；10/8（第 6 週）停課；10/15（第 7 週）停課但 10/16 補課
const sched = { base: { '4-2': '801' }, off: { '2026-10-08': ['4-2'], '2026-10-15': ['4-2'] },
                move: {}, extra: { '2026-10-16': { '5-3': '801' } } };
const thu = i => { const d = new Date(new Date(START + 'T00:00:00').getTime() + (i * 7 + 3) * 86400000);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

section('① 週數與停課');
{
  eq(TS.weekCount(START, '2026-11-26'), 13, '開學 8/31 到 11/26（週四）是第 13 週');
  eq(TS.weekCount(START, '2026-08-31'), 1, '結算日就是開學日 ⇒ 1 週');
  eq(TS.weekCount(START, '2026-08-30'), 0, '結算日在開學前 ⇒ 0 週');

  const attendance = {}; for (let i = 0; i < 13; i++) attendance[thu(i)] = 1;
  const hist = [
    { at: at(thu(0)), stars: 3 },
    { at: at('2026-10-08'), stars: 5 },            // 停課週在家拿的
    { at: at('2026-10-16'), stars: 2 },            // 補課那天
  ];
  const r = TS.student({ S, hist, attendance: { ...attendance, '2026-10-16': 1 }, sched, cls: '801', start: START, end: '2026-11-26', evStars: e => e.stars });
  eq(r.weeks[5].held, false, '★★ 第 6 週全部停課 ⇒ 不列入');
  eq(r.weeks[5].score, null, '　停課週沒有分數（不是 0，也不是 60）');
  eq(r.weeks[6].held, true, '★ 第 7 週停了週四、但週五補課 ⇒ 照常計分');
  eq(r.weeks[6].score, 68, '　補課那週拿 2 顆 ⇒ 60＋2×4');
  eq(r.held, 12, '13 週扣掉 1 週停課 ⇒ 12 週');
  eq(r.totalStars, 10, '★★ 停課週在家拿的 5 顆照樣算進總星數（3＋5＋2）');
  // 平均：第 1 週 72、第 7 週 68、其他 10 週 60 ⇒ (72+68+600)/12
  eq(r.weeklyAvg, Math.round((72 + 68 + 600) / 12 * 10) / 10, '★ 每週評分平均除以「有上課的週數」');
}

section('② 結算日');
{
  const hist = [{ at: at('2026-11-26', '09'), stars: 1 }, { at: at('2026-11-26', '23'), stars: 1 }, { at: at('2026-11-27'), stars: 4 }];
  const att = { '2026-11-26': 1 };
  const r = TS.student({ S, hist, attendance: att, sched, cls: '801', start: START, end: '2026-11-26', evStars: e => e.stars });
  eq(r.totalStars, 2, '★ 結算日當天（到晚上）的星星算；隔天的不算');
  eq(r.weeks[12].score, 68, '　結算日那一週：2 顆 ⇒ 68');
  const r2 = TS.student({ S, hist, attendance: att, sched, cls: '801', start: START, end: '2026-11-25', evStars: e => e.stars });
  eq(r2.weeks.length, 13, '結算日 11/25 也在第 13 週');
  eq(r2.weeks[12].held, false, '★ 那一週的課（11/26）在結算日之後 ⇒ 當成還沒上，不列入');
  eq(r2.totalStars, 0, '　11/25 以後的星星都不算');
}

section('③ 和「📅 每週評分」逐週一致');
{
  // 照教師端 loadWeekly 的算法重算一次（週次切法、classDatesOfWeek、weekScore）
  const hist = [];
  const attendance = {};
  for (let i = 0; i < 13; i++) {
    if (i % 3) attendance[thu(i)] = 1;
    for (let k = 0; k < (i * 7) % 5; k++) hist.push({ at: at(thu(i), '1' + k), stars: 1 + (k % 3) });
  }
  hist.push({ at: at('2026-08-20'), stars: 9 });   // 開學前的測試紀錄
  const end = '2026-11-29';                        // 第 13 週的星期日 ⇒ 和每週評分「顯示 13 週」同一個範圍
  const start = new Date(START + 'T00:00:00');
  const wk = new Array(13).fill(0);
  hist.forEach(ev => { const idx = Math.floor((ev.at - start.getTime()) / (7 * 86400000)); if (idx >= 0 && idx < 13) wk[idx] += ev.stars; });
  const weekly = wk.map((st, i) => {
    const days = S.classDatesOfWeek(sched, '801', new Date(start.getTime() + i * 7 * 86400000));
    return days.length ? S.weekScore(st, days.some(d => attendance[d]), 60, 4) : null;
  });
  const r = TS.student({ S, hist, attendance, sched, cls: '801', start: START, end, evStars: e => e.stars });
  eq(r.weeks.map(w => w.score), weekly, '★★ 每一週的分數和每週評分表一模一樣');
  eq(r.totalStars, wk.reduce((a, b) => a + b, 0), '★ 總星數＝每週評分表最後一欄「總星」（開學前的不算）');
}

section('④ 星數分數與學期成績');
{
  const one = (stars, opts, extra) => TS.student({ S, hist: stars ? [{ at: at(thu(0)), stars }] : [],
    attendance: { ...Object.fromEntries(Array.from({ length: 13 }, (_, i) => [thu(i), 1])), '2026-10-16': 1 }, sched, cls: '801',
    start: START, end: '2026-11-26', evStars: e => e.stars, opts, ...(extra || {}) });
  eq(one(0).starScore, 60, '0 顆 ⇒ 星數底分 60');
  eq(one(50).starScore, 80, '50 顆、目標 100 ⇒ 60＋40×0.5＝80');
  eq(one(150).starScore, 100, '★ 超過目標以 100 計');
  eq(one(50, { target: 80 }).starScore, 85, '目標改 80 ⇒ 60＋40×50/80＝85');
  eq(one(50, { starBase: 40 }).starScore, 70, '底分改 40 ⇒ 40＋60×0.5＝70');
  const r = one(50);
  // 第 1 週 50 顆 ⇒ 100；其他 11 週 60 ⇒ 平均 (100+660)/12 = 63.3
  eq(r.weeklyAvg, 63.3, '每週評分平均（一週封頂 100）');
  eq(r.final, Math.round(63.3 * .7 + 80 * .3), '★ 學期成績＝平均×70%＋星數分數×30%，四捨五入');
  eq(one(50, { weekly: 100 }).final, 63, '比重 100% ⇒ 只看每週評分');
  eq(one(50, { dropLowest: 2 }).weeklyAvg, (100 + 9 * 60) / 10, '去掉最低 2 週（12 週剩 10 週）');
  eq(one(50, { dropLowest: 2 }).dropped, [60, 60], '　記下去掉了哪兩週');
  const none = TS.student({ S, hist: [], attendance: {}, sched: { base: {} }, cls: '801', start: START, end: '2026-11-26' });
  eq([none.weeklyAvg, none.final], [null, null], '整學期沒有一堂課 ⇒ 不給學期成績（不是 0）');
  const abs = TS.student({ S, hist: [], attendance: {}, sched, cls: '801', start: START, end: '2026-11-26' });
  eq([abs.weeklyAvg, abs.absent, abs.final], [0, 12, 18], '全部缺席又沒拿星 ⇒ 每週 0、星數分數 60 ⇒ 18');
}

section('⑤ 示範帳號與 CSV');
{
  ok(TS.isDemo('1410100') && TS.isDemo('1411200') && !TS.isDemo('1410101') && !TS.isDemo('1410010'), '★ 學號 00 結尾是示範帳號（和 labpass 同一個判斷）');
  ok(read('shared/labpass.html').includes("/^\\d{5}00$/.test(String(row && row.id))") && read('shared/termscore.js').includes("/^\\d{5}00$/.test(String(studentId || ''))"),
     '　兩邊的規則字串相同');
  const r = TS.student({ S, hist: [{ at: at(thu(0)), stars: 2 }], attendance: { [thu(0)]: 1 }, sched, cls: '801', start: START, end: '2026-10-11', evStars: e => e.stars });
  const rows = [{ cls: '801', no: 3, name: '王, 小明', id: '1410103', res: r }];
  const sum = TS.summaryCsv(rows).split('\n');
  eq(sum[0], '班級,座號,姓名,學號,上課週數,缺席週數,每週評分平均,總星數,星數分數,學期成績', '學期成績 CSV 的欄位');
  ok(sum[1].startsWith('801,3,"王, 小明",1410103,'), '姓名有逗號會包引號');
  const wk = TS.weeklyCsv(rows, 6, START).split('\n');
  eq(wk[2].split(',').slice(-3), ['0', '', '2'], '★ 每週明細：第 5 週缺席 0、第 6 週停課留空（和每週評分的 CSV 一樣），最後一欄總星數');

  section('⑤b 每週明細對應上課日期（老師 12-17）');
  eq(wk[0].split(',').slice(3, 5), ['第1週（8/31–9/6）', '第2週（9/7–9/13）'], '★ 標題：週次＋那一週的日期範圍');
  eq(wk[1].split(','), ['801', '', '上課日', '9/3', '9/10', '9/17', '9/24', '10/1', '停課', ''], '★ 每一班前面一列「上課日」：實際上課的日期，停課寫「停課」');
  const r7 = TS.student({ S, hist: [], attendance: {}, sched, cls: '801', start: START, end: '2026-10-18' });
  eq(TS.weeklyCsv([{ cls: '801', no: 1, name: 'A', res: r7 }], 7, START).split('\n')[1].split(',').slice(-2), ['10/16', ''], '補課那週寫補課的日期');
  const two = TS.weeklyCsv([{ cls: '801', no: 1, name: 'A', res: r }, { cls: '801', no: 2, name: 'B', res: r }, { cls: '802', no: 1, name: 'C', res: r }], 6, START).split('\n');
  eq(two.map(l => l.split(',')[2]), ['姓名', '上課日', 'A', 'B', '上課日', 'C'], '　每一班只有一列上課日，放在那一班最前面');
}

section('④b 總星數＝學生現在實際有的星數（老師 12-17）');
{
  /* 老師：「學期結算的星星數為什麼會超過 120？」「每週評分沒有問題，是最後的總星星數應該能讀取到正確資料才對」
     ⇒ 總星數用 GRADING.totalStars（教師端傳 totalNow）；流水帳只算每週分數。 */
  const att = Object.fromEntries(Array.from({ length: 13 }, (_, i) => [thu(i), 1]));
  const hist = Array.from({ length: 80 }, (_, i) => ({ module: 'flowchart', at: at(thu(i % 12)), stars: 2 }));   // 流水帳 160 顆
  const base = { S, hist, attendance: att, sched, cls: '801', start: START, end: '2026-11-26', evStars: e => e.stars };
  eq(TS.student(base).totalStars, 160, '不給 totalNow ⇒ 退回流水帳合計（舊的呼叫法）');
  const r = TS.student({ ...base, totalNow: 97 });
  eq(r.totalStars, 97, '★★ 給了 totalNow ⇒ 總星數就是它（不看流水帳）');
  eq(r.histStars, 160, '　流水帳合計還留著（對照用）');
  eq(r.starScore, Math.round((60 + 40 * 97 / 100) * 10) / 10, '　星數分數用實際星數算');
  eq(r.weeks.map(w => w.score), TS.student(base).weeks.map(w => w.score), '★ 每週分數不受影響（照舊是每週評分的流水帳）');
  eq(TS.student({ ...base, totalNow: 0 }).totalStars, 0, 'totalNow = 0 也照用（不是退回流水帳）');

  // 真的拿 GRADING.totalStars 算一份：每科有上限、加分只算有原始星數的關
  const gw = { CONFIG: {} };
  new Function('window', read('shared/grading.js'))(gw);
  const G = gw.GRADING;
  const doc = {
    modules: {
      ethics: { units: Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['u' + i, { star: 3 }])) },   // 36 → 上限 30
      thinking: { level: 10 },
      flowchart: { units: ['1', '2', '3'], imgUnits: { 1: 1, 7: 1 } },                                   // 6＋加分 1（第 7 關沒排對不算）
      scratch: { unitStars: { a: 3, b: 2 }, vidUnits: { a: 1, c: 1 } },                                  // 5＋加分 1
    },
    history: [],
  };
  const tot = G.totalStars(doc);
  eq(tot, 30 + 20 + 7 + 6, '　GRADING.totalStars：每科上限、加分只算有原始星數的關 ⇒ 63');
  ok(G.totalStars({ modules: { ethics: { units: Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['u' + i, { star: 3 }])) },
    thinking: { level: 30 }, flowchart: { units: Array.from({ length: 20 }, (_, i) => String(i)), imgUnits: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i, 1])) },
    scratch: { unitStars: Object.fromEntries(Array.from({ length: 20 }, (_, i) => ['k' + i, 3])), vidUnits: Object.fromEntries(Array.from({ length: 20 }, (_, i) => ['k' + i, 1])) } }, history: [] }) <= 140,
    '　（參考）各科都灌爆也有上限');
}

section('⑥ 教師端接上這一支');
{
  const T = read('11501/teacher.html');
  ok(/<script src="\.\.\/shared\/schedule\.js"><\/script>[\s\S]{0,200}<script src="\.\.\/shared\/termscore\.js"><\/script>/.test(T), '教師端在 schedule.js 後面載入 termscore.js');
  ok(/onclick="openTermModal\(\)"/.test(T) && /id="termModal"/.test(T), '每週評分旁邊有「🧮 學期結算」');
  ok(/TERMSCORE\.student\(\{[^}]*evStars: _evStars/.test(T), '★★ 星數用每週評分同一支 _evStars');
  ok(/GRADING\.statHistory\(data\)/.test(T.slice(T.indexOf('function renderTerm'))), '★ 歷程用 GRADING.statHistory（後端確認過的星星）');
  ok(/filter\(s => !TERMSCORE\.isDemo\(s\.studentId\)\)/.test(T), '★ 示範帳號不列入');
  const R = T.slice(T.indexOf('function renderTerm'), T.indexOf('function tsPick'));
  ok(!/weekScore|\* o\.per|o\.base \+/.test(R.replace(/每週分數 ＝ \$\{o\.base\} ＋ 星數×\$\{o\.per\}/, '')), '★ 教師端不另寫一份分數算法（只畫表）');
  ok(/for \(let i = 0; i < students\.length; i \+= 20\)/.test(T), '一次最多 20 個請求');
  ok(/\.ts-in'\)\.forEach\(el => el\.addEventListener\('input'/.test(T), '改參數馬上重算，不必再讀雲端');
  ok(/const totalNow = GRADING\.totalStars\(data\);/.test(T) && /opts: o, totalNow \}\)/.test(T),
     '★★ 總星數用 GRADING.totalStars（和學生卡片、闖關基地同一個數字）');
  ok(/tsLoadBtn'\)\.textContent = '🔄 重新讀取/.test(T), '★ 讀過之後按鈕變成「重新讀取」（星星更新後按它才會抓新資料）');
  ok(/TERMSCORE\.weeklyCsv\(_tsRows, _tsN, document\.getElementById\('tsStart'\)\.value\)/.test(T), '每週明細 CSV 帶開學日（標題才有日期）');
}

console.log('\n通過 ' + pass + '／失敗 ' + fail);
process.exit(fail ? 1 : 0);
