/* 第五節「自己的專案」：設計單（planlab）＋ 模擬測試、設計日誌與成果發表（projlab）
   跑法：node shared/tests/projlab.test.js   （需要 jsdom）

   ★ 老師 2026-08-25：
     「只有四個喔」（超音波、可變電阻、RGB 燈條、直流馬達）
     「第五課不用『動手檢核』」「任務卡改成之前提到的互動介面，當成複習」
     「設計成系統的兩種模式展示，學生的作品可以有兩種選擇」
     成果發表三句 ＋ 可下載的成果卡。

   ★★ 老師 2026-12-02：「第五關如果改為單純設計單，不寫程式，配對後直接生成模擬功能程式與動畫呢?
      重點在於設計理念與過程」⇒ 不接教具；學生自己定兩個測試點，系統生成程式＋動畫，
      設計日誌自動記每一版（至少 2 版、最新一版通過），成果發表第二句改寫門檻理由。
   ★ 老師 12-02：「學生自行撰寫的部份，不要完全的空白，要有提示的前後文字」。 */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

let JSDOM;
try { ({ JSDOM } = require('jsdom')); }
catch (e) { console.log('這份測試需要 jsdom：先執行  npm install jsdom'); process.exit(0); }

let pass = 0, fail = 0;
const ok = (c, l) => { c ? pass++ : fail++; console.log((c ? '  ✅ ' : '  ❌ ') + l); };
const section = t => console.log('\n── ' + t + ' ──');

const dom = new JSDOM('<!DOCTYPE html><body><div id="x"></div></body>',
  { url: 'https://x/course_115/11501/5016b.html' });
const W = dom.window;
global.document = W.document; global.window = W;
['shared/ultralab.js', 'shared/labkit.js', 'shared/planlab.js', 'shared/projlab.js']
  .forEach(f => new Function('window', read(f))(W));
const P = W.PLANLAB, J = W.PROJLAB;

section('★★ 設計單：元件就那四樣（老師 2026-08-25 更正）');
{
  ok(P.INPUTS.length === 2 && P.OUTPUTS.length === 2, '★★ 兩個輸入、兩個輸出（共四樣）');
  ok(P.INPUTS.map(i => i.key).join() === 'us,pot', '★★ 輸入＝超音波／可變電阻');
  ok(P.OUTPUTS.map(o => o.key).join() === 'strip,moto', '★★ 輸出＝RGB 燈條／直流馬達');
  /* ⚠️⚠️ 第一版多列了按鈕和單顆 LED —— 教具上沒有，
     學生照著設計單去找零件會找半天，而且那種錯只有上機才會發現。 */
  const all = JSON.stringify(P.INPUTS) + JSON.stringify(P.OUTPUTS) + JSON.stringify(P.SCENES);
  ok(!/按鈕|按鍵|LED 燈|光敏|溫濕度|土壤|紅外線|蜂鳴|門磁/.test(all),
     '★★ 沒有偷渡教具上不存在的元件（連情境說明裡也不可以）');
  ok(P.INPUTS.every(i => i.gives && i.from), '★ 每個輸入都標「它給你什麼數字」和哪一節用過');
  ok(P.OUTPUTS.every(o => o.acts && o.acts.length >= 2), '   每個輸出都有幾個動作可選');
  ok(P.SCENES.length >= 6, '★ 情境清單至少 6 個（' + P.SCENES.length + '），免得卡在選題');
  ok(P.SCENES.every(s => s.d && s.d.length > 6), '   每個情境都有一句說明');
}

section('★★ 設計單：填完了才算');
{
  const full = { scene: '玄關迎賓燈', input: 'us', output: 'strip',
                 act: '整條亮起指定顏色', els: '整條熄掉', value: '15', dir: 'lt' };
  ok(P.planReady(full), '填滿 → 過');
  ok(!P.planReady(Object.assign({}, full, { els: '' })) && /否則/.test(P.sayPlan(Object.assign({}, full, { els: '' }))),
     '★★ 「否則」沒選 → 不過（老師 12-02：1 輸入＋1 輸出，要有否則）');
  ok(/；否則　RGB 全彩燈條就整條熄掉/.test(P.planLine(full)) && /沒有寫否則/.test(P.planLine(Object.assign({}, full, { els: P.ELSE_KEEP }))),
     '   句子裡帶著「否則」；選「不寫否則」時寫明');
  ok(/如果/.test(P.planLine(full)) && /那麼/.test(P.planLine(full)),
     '★★ 組出一句「如果…那麼…」');
  ok(/15/.test(P.planLine(full)) && /公分/.test(P.planLine(full)), '★ 門檻和單位都在句子裡');
  ok(!P.planReady(Object.assign({}, full, { scene: '' })), '   沒選情境 → 不過');
  ok(!P.planReady(Object.assign({}, full, { value: '' })), '   沒填門檻 → 不過');
  ok(!P.planReady(Object.assign({}, full, { act: '' })), '   沒選動作 → 不過');
  /* ★★ 門檻超出感測器讀得到的範圍 —— 永遠不會觸發，是最難查的錯。 */
  ok(/永遠不會觸發/.test(P.sayPlan(Object.assign({}, full, { value: '900' }))),
     '★★ 門檻填在範圍外 → 明講「永遠不會觸發」');
  const pot = { scene: '氣氛燈', input: 'pot', output: 'moto',
                act: '依比例調整轉速', els: '停下來', value: '50', dir: 'gt' };
  ok(P.planReady(pot) && /%/.test(P.planLine(pot)), '★ 旋鈕那一路也組得出句子');
  ok(/永遠不會觸發/.test(P.sayPlan(Object.assign({}, pot, { value: '150' }))),
     '   旋鈕超過 100% 一樣點破');
}

section('★★ ① 元件複習盤（老師：這一段要在最開始）');
{
  /* ★ 老師 2026-08-25：「這一段應該在最開始的地方，提示學生目前學過了
     這四個，可以相互組合，例如點選超音波配燈號順序等等，
     讓學生先花一點時間複習元件」。 */
  ok(P.actsOf('strip').length === 3, '★ 燈條三種做法');
  /* ⚠️⚠️ 老師 2026-08-25：「可變電阻配直流馬達沒有反轉? 往左反轉不是前面課程?」
     ★ 兩個毛病：
       ① 馬達的**預設做法**是「轉或停」（0～250）—— 學生點下去看到的
          是不會反轉的那一種，而「往左反轉」是第三節花一整節在講的事。
       ② 更根本的：反轉是**旋鈕才有**的。第一版兩種輸入共用同一份清單，
          所以超音波拉遠會看到馬達倒轉 —— 那是憑空多出來的行為。 */
  ok(P.actsOf('moto', 'pot')[0].key === 'ratio',
     '★★ 旋鈕配馬達 → 預設就是「會反轉」的那一種（第三節的重點）');
  ok(/−250/.test(P.actsOf('moto', 'pot')[0].t) && /反轉/.test(P.actsOf('moto', 'pot')[0].can),
     '★★ 而且標題和說明都寫出 −250 與「反轉」');
  ok(P.actsOf('moto', 'us')[0].key === 'onoff',
     '★ 超音波配馬達 → 從最單純的「轉或停」開始');
  ok(!/−250/.test(P.actsOf('moto', 'us').map(a => a.t).join()),
     '★★ 超音波那一組**不出現 −250** —— 人走遠了讓風扇倒轉沒有道理');
  ok(/0 才對|下限是 \*\*0/.test(P.actsOf('moto', 'us')[1].can),
     '★★ 而且點回第三節那個對照：只往一邊轉的話下限 0 才對');
  ok(P.actsOf('strip').some(a => /燈號順序/.test(a.t)),
     '★★ 有「燈號順序」這個做法（老師點名的例子）');
  ok(P.actsOf('strip').concat(P.actsOf('moto')).every(a => a.from && a.can),
     '★★ 每一種做法都標「第幾節學的」和「可以拿來做什麼」');
  /* ⚠️ 超音波是**越近越強**（反向）—— 第二節那一課。 */
  const near = P.effectOf('us', 'strip', 'bar', 5).n;
  const far = P.effectOf('us', 'strip', 'bar', 55).n;
  ok(near > far, '★★ 超音波越近亮越多顆（反向，第二節那一課）');
  ok(P.effectOf('pot', 'strip', 'bar', 100).n > P.effectOf('pot', 'strip', 'bar', 10).n,
     '★ 旋鈕是正比');
  ok(P.effectOf('pot', 'strip', 'seq', 0).on[0] === 1 &&
     P.effectOf('pot', 'strip', 'seq', 100).on[0] === P.LEDS,
     '★★ 燈號順序：只亮一顆，兩端都到得了');
  /* ★★ 轉速一律 −250～250，不可以自己發明百分比。 */
  ok(P.SPD === 250, '★ 轉速上限 250');
  ok(P.effectOf('pot', 'moto', 'ratio', 50).fan === 0,
     '★★ 旋鈕正中間 → 轉速 0（停）');
  ok(P.effectOf('pot', 'moto', 'ratio', 0).fan === -P.SPD &&
     P.effectOf('pot', 'moto', 'ratio', 100).fan === P.SPD, '★★ 旋鈕兩端 ±250');
  ok(P.effectOf('pot', 'moto', 'ratio', 20).fan < 0, '★★ 旋鈕往左 → **真的是負的**（反轉）');
  /* ⚠️ 超音波那一路**永遠不可以是負的**。 */
  [2, 20, 60, 200].forEach(cm => {
    ok(P.effectOf('us', 'moto', 'ratio', cm).fan >= 0,
       '★★ 超音波 ' + cm + ' 公分 → 轉速不是負的（' +
       P.effectOf('us', 'moto', 'ratio', cm).fan + '）');
  });
  ok(P.effectOf('us', 'moto', 'ratio', 200).lo === 0, '★ 超音波那一路下限是 0');
  ok(P.effectOf('pot', 'moto', 'onoff', 90).lo === 0,
     '★ 「轉或停」只往一邊 → 下限 0');
}

section('★★ ① 複習盤：四種配法都要親手試過');
{
  const box = W.document.createElement('div');
  W.document.body.appendChild(box);
  let plan = null;
  const pa = P.mount(box, { onDone: i => { plan = i; } });
  ok(pa.node() === 1, '★★ 一進來就是複習盤（老師：這一段要在最開始）');
  ok(!!box.querySelector('#pl-mraw'), '   有可以拉的滑桿');
  ok(/已試 1／4|已試 0／4/.test(box.textContent), '★ 畫面上顯示還差幾種');
  /* ⚠️ 沒試完就想往下 → 要擋。 */
  box.querySelector('#pl-n0').dispatchEvent(new W.Event('click', { bubbles: true }));
  ok(pa.node() === 1, '★★ 四種沒試完，按下一步跳不過去');
  ok(/還有配法沒試過/.test(box.textContent), '   而且講清楚為什麼');
  /* 四種都點過。 */
  const tap = (sel) => box.querySelector(sel)
    .dispatchEvent(new W.Event('click', { bubbles: true }));
  [['us', 'strip'], ['us', 'moto'], ['pot', 'strip'], ['pot', 'moto']].forEach(c => {
    tap('[data-mi="' + c[0] + '"]');
    tap('[data-mo="' + c[1] + '"]');
  });
  ok(/已試 4／4/.test(box.textContent), '★ 四種都試過了');

  /* ★★ 老師 2026-08-25：「這兩個元件能圖形化嗎? 有一個人左右移動，
     旋轉元件似乎有畫過? 前面有些圖案設計可以再拿來使用」。
     ⚠️ 原本輸入只是一根滑桿加一個數字 —— 那不叫「複習元件」，
        學生看不出那個數字是從哪個東西來的。 */
  tap('[data-mi="us"]');
  ok(/lk-dist/.test(box.innerHTML) && /🧍/.test(box.innerHTML) && /📡/.test(box.innerHTML),
     '★★ 超音波：畫出感測器和會走的人');
  const manAt = () => Number((box.innerHTML.match(/lk-dist-o" style="left:([\d.]+)%/) || [])[1]);
  /* ⚠️⚠️ 老師 2026-08-25：「超音波距離感測器 與 全彩燈條 燈號順序
     左右位置相反了，人往右移，燈號應該也要右移，超音波起點放右邊」。
     ★ 第一版感測器畫在左邊 → 人往右＝變遠＝燈號往左縮，兩張圖反向。
     ⚠️ 這種錯**單看任何一張圖都是對的**，只有兩張擺在一起才看得出來。
     ⇒ 感測器在右：人往右＝靠近＝燈號也往右。 */
  const ledAt = () => {
    const ds = [...box.querySelectorAll('.pl-led')];
    return ds.findIndex(d => !/#1e293b|rgb\(30, 41, 59\)/.test(d.style.background)) + 1;
  };
  tap('[data-mo="strip"]');
  const sel = box.querySelector('#pl-mact');
  sel.value = 'seq'; sel.dispatchEvent(new W.Event('change', { bubbles: true }));
  pa.setRaw(50);  const farX = manAt(),  farLed = ledAt();
  pa.setRaw(10);  const nearX = manAt(), nearLed = ledAt();
  ok(nearX > farX, '★★ 靠近（10cm）→ **人在比較右邊**（' + farX + '% → ' + nearX + '%）');
  ok(nearLed > farLed,
     '★★ 而且亮的那一顆**也往右**（第 ' + farLed + ' 顆 → 第 ' + nearLed + ' 顆）');
  ok((nearX - farX) * (nearLed - farLed) > 0,
     '★★ 兩張圖同向 —— 人往哪走，燈號就往哪跑');
  ok(/公分/.test(box.innerHTML), '★ 而且尺標上寫著幾公分');

  tap('[data-mi="pot"]');
  ok(/pl-dial/.test(box.innerHTML) && /rotate\(/.test(box.innerHTML),
     '★★ 旋鈕：用第三節那顆真的會轉的（不是再畫一份）');
  /* ★★ 旋鈕配馬達：一切過去就要看得到「會反轉」那一種，而且**先看到它在動**。 */
  {
    tap('[data-mo="moto"]');
    ok(box.querySelector('#pl-mact').value === 'ratio',
       '★★ 旋鈕配馬達 → 預設選到「依比例（−250～250）」');
    ok(!/轉速 0<|停止/.test(box.innerHTML),
       '★★ 而且預設不是停在正中間（不然學生會以為壞掉）');
    pa.setRaw(10);
    ok(/-\d+/.test(box.querySelector('.pl-read').textContent) &&
       /反轉/.test(box.innerHTML),
       '★★ 往左轉 → 轉速是負的、而且畫面上寫「反轉」');
    pa.setRaw(50);
    ok(/停止/.test(box.innerHTML), '★ 正中間 → 停止（第三節那個 0）');
    /* ★★ 同樣選「依比例」，換成超音波之後範圍要自動變成 0～250 ——
       那正好是第三節「只往一邊轉的話下限 0 才對」那個對照。 */
    tap('[data-mi="us"]');
    ok(box.querySelector('#pl-mact').value === 'ratio', '   做法留著（還是「依比例」）');
    ok(/0 ～ 250/.test(box.innerHTML) && !/−250 ～ 250/.test(box.innerHTML),
       '★★ 但範圍自動換成 0 ～ 250（超音波不反轉）');
    tap('[data-mi="pot"]');
    tap('[data-mo="strip"]');
  }
  ok(/LK\(\)\.dialSvg\(/.test(read('shared/planlab.js')) &&
     /LK\(\)\.dialBind\(/.test(read('shared/planlab.js')),
     '★★ 旋鈕的幾何與拖曳都走 labkit（第三、五節同一顆）');
  {
    const svg = box.querySelector('.pl-dial');
    const t0 = box.querySelector('#pl-needle').getAttribute('transform');
    pa.setRaw(90);
    ok(box.querySelector('.pl-dial') === svg,
       '★★ 轉動之後 SVG 還是同一個元素（不然拖第二下就沒反應）');
    ok(box.querySelector('#pl-needle').getAttribute('transform') !== t0,
       '★ 而指針的角度真的變了');
  }
  box.querySelector('#pl-n0').dispatchEvent(new W.Event('click', { bubbles: true }));
  ok(pa.node() === 2, '★★ 試完才進得到「選情境」');
  /* ⚠️ 拉滑桿時只換舞台那一塊 —— 整頁重畫會讓滑桿失焦。 */
  ok(/function mixPaint\(\)[\s\S]{0,160}#pl-mstage[\s\S]{0,60}innerHTML/
       .test(read('shared/planlab.js')),
     '★★ 拉滑桿只換舞台那一塊，不整頁重畫');
  ok(!plan, '   複習盤本身不算完成整張設計單');
}

section('★ 設計單的進度提示（老師 2026-12-01：「設計單有進度提示嗎?」）');
{
  const box = W.document.createElement('div');
  W.document.body.appendChild(box);
  const pa = P.mount(box, {});
  const tap = (sel) => box.querySelector(sel).dispatchEvent(new W.Event('click', { bubbles: true }));
  const dots = () => [...box.querySelectorAll('.pl-dot')].map(d => d.className.replace('pl-dot', '').trim() + ':' + d.textContent).join(' | ');
  ok(/第 1／4 步/.test(box.textContent) && /1\. 複習四樣/.test(dots()) && /4\. 如果…那麼…/.test(dots()) && /^on:/.test(dots()),
     '★ 進度條寫出四步的名稱，現在這一步亮起來，旁邊寫「第 1／4 步」');
  const tried = () => [...box.querySelectorAll('#pl-tried .pl-try')];
  ok(tried().length === 4 && tried().every(t => /＋/.test(t.textContent)), '★ 第一步：四種配法列成打勾表（不只寫「已試 n／4」）');
  const okNames = () => tried().filter(t => /\bok\b/.test(t.className)).map(t => t.textContent.replace(/[✅⬜]|　← 現在/g, '').trim());
  ok(okNames().length === 0 && /← 現在/.test(box.querySelector('#pl-tried').textContent), '   一開始都還沒打勾，標出「現在」是哪一種');
  const sl = box.querySelector('#pl-mraw'); sl.value = 60; sl.dispatchEvent(new W.Event('input', { bubbles: true }));
  ok(okNames().join() === '超音波距離感測器 ＋ RGB 全彩燈條' && box.querySelector('#pl-cnt').textContent === '1' && /還有 3 種/.test(box.querySelector('#pl-n0').textContent),
     '★ 拉滑桿試過 ⇒ 那一格打勾、計數和按鈕跟著變（不必整頁重畫）');
  [['us', 'moto'], ['pot', 'strip'], ['pot', 'moto']].forEach(c => { tap('[data-mi="' + c[0] + '"]'); tap('[data-mo="' + c[1] + '"]'); });
  ok(okNames().length === 4 && /四種都試過了/.test(box.querySelector('#pl-n0').textContent), '   四種都打勾');
  tap('#pl-n0');
  ok(/第 2／4 步/.test(box.textContent) && /^ok:✅ 1\. 複習四樣 \| on:2\. 想問題/.test(dots()), '★ 做完的步驟打勾，換下一步亮');
  tap('[data-scene]'); tap('#pl-n1');
  tap('[data-in="us"]'); tap('[data-out="strip"]'); tap('#pl-n2');
  ok(pa.node() === 4 && /第 4／4 步/.test(box.textContent), '   走到第 4 步');
  const need = () => [...box.querySelectorAll('#pl-need span')].map(x => (/\bok\b/.test(x.className) ? '✅' : '⬜') + x.textContent.replace(/[✅⬜]\s?/, '')).join(' ');
  ok(/數字（2～200）/.test(need()) && /⬜那麼要做什麼/.test(need()), '★ 第四步：還沒填的先列出來（不必按「完成」才知道）');
  const v = box.querySelector('#pl-val'); v.value = ''; v.dispatchEvent(new W.Event('input', { bubbles: true }));
  ok(/⬜數字/.test(need()), '   數字清空 ⇒ ⬜');
  v.value = '999'; v.dispatchEvent(new W.Event('input', { bubbles: true }));
  ok(/⬜數字/.test(need()), '   數字超出範圍 ⇒ 還是 ⬜');
  v.value = '30'; v.dispatchEvent(new W.Event('input', { bubbles: true }));
  ok(/✅數字/.test(need()) && W.document.activeElement !== null, '★ 填對範圍 ⇒ 馬上打勾（只換那一塊，輸入框不會失焦）');
  ok(/小於 30 公分/.test(box.querySelector('.pl-line').textContent), '   上面那一句「如果…那麼…」也跟著變');
  const a = box.querySelector('#pl-act'); a.selectedIndex = 1; a.dispatchEvent(new W.Event('change', { bubbles: true }));
  ok(/✅那麼要做什麼/.test(need()) && /✅大於／小於/.test(need()) && /⬜否則要做什麼/.test(need()), '   選了動作 ⇒ 打勾；「否則」還沒選');
  const e2 = box.querySelector('#pl-els'); e2.selectedIndex = 1; e2.dispatchEvent(new W.Event('change', { bubbles: true }));
  ok(/✅否則要做什麼/.test(need()), '   選了否則 ⇒ 四項都打勾');
  tap('#pl-done');
  ok(/4 步都完成/.test(box.textContent) && [...box.querySelectorAll('.pl-dot')].every(d => /\bok\b/.test(d.className)), '★ 完成之後四步都打勾');
}


section('★★ 模擬的規則都在設計單模組（老師 2026-12-02：不寫程式，配對後直接生成程式與動畫）');
{
  const p = { scene: '玄關迎賓燈', input: 'us', output: 'strip', dir: 'lt', value: '15',
              act: '整條亮起指定顏色', els: '整條熄掉' };
  const code = P.codeOf(p).map(l => Array(l.ind + 1).join('  ') + l.t).join('\n');
  ok(/當綠旗被點擊/.test(code) && /重複無限次/.test(code), '★ 生成的程式有綠旗和重複無限次（Scratch 積木的說法）');
  ok(/如果 距離 < 15 那麼/.test(code) && /否則/.test(code), '★★ 照設計單生成「如果…那麼…否則」');
  ok(P.codeOf(p).map(l => l.k).join() === 'hat,loop,read,if,then,else,elsedo', '   每一行都標了種類（動畫要知道亮哪一行）');
  const keep = Object.assign({}, p, { els: P.ELSE_KEEP });
  ok(!P.codeOf(keep).some(l => l.k === 'else') && P.codeOf(keep).some(l => l.k === 'note'),
     '★★ 選「不寫否則」⇒ 程式裡真的沒有否則（只留一行說明）');
  ok(/旋鈕 設為/.test(P.codeOf(Object.assign({}, p, { input: 'pot', value: '50' })).map(l => l.t).join()),
     '   旋鈕那一組讀的是旋鈕');

  ok(/都要填/.test(P.sayTest(p, '', '150')) && /不能一樣/.test(P.sayTest(p, '30', '30')) &&
     /2～200/.test(P.sayTest(p, '300', '30')) && P.sayTest(p, '30', '150') === '',
     '★★ 測試點：要填、要在範圍內、兩個不能一樣');
  /* ★★ 三段都要判：不該 → 該 → 回到不該 */
  ok(P.checkRun(p, 30, 150).fails[0].code === 'yes-cond', '★★ 門檻 15、人站 30 ⇒ 該做的時候沒做');
  const p50 = Object.assign({}, p, { value: '50' });
  ok(P.checkRun(p50, 30, 150).ok, '★★ 門檻改 50 ⇒ 三段都對');
  ok(P.checkRun(Object.assign({}, p50, { els: P.ELSE_KEEP }), 30, 150).fails[0].code === 'no-else',
     '★★ 不寫否則 ⇒ 做了就回不去（讓學生自己撞到）');
  const gt = P.checkRun(Object.assign({}, p50, { dir: 'gt' }), 30, 150).fails.map(f => f.code).join();
  ok(gt === 'no-cond,yes-cond', '★★ 大於／小於選反 ⇒ 兩段都錯');
  ok(P.checkRun(Object.assign({}, p50, { output: 'moto', act: '開始轉動', els: '開始轉動' }), 30, 150).fails[0].code === 'same',
     '★ 那麼和否則一樣 ⇒ 看不出差別');
  ok(P.checkRun(p50, 30, 150).phases.length === 3, '   回傳三段（動畫照著跑）');
  /* 設計日誌自動記「改了什麼」 */
  const d = P.diffOf(Object.assign({ yes: '30', no: '150' }, p), Object.assign({ yes: '30', no: '150' }, p50));
  ok(d.length === 1 && d[0] === '門檻 15 → 50 公分', '★★ 改了什麼由系統自動記（' + d.join() + '）');
  ok(P.diffOf(Object.assign({ yes: '30', no: '150' }, p), Object.assign({ yes: '30', no: '150' }, p)).length === 0,
     '   沒改 ⇒ 空的');
}

/* ── 走模擬測試用的小工具 ──
   ⚠️ 好幾個框掛在同一份 document 上，id 會重複 —— 新版 jsdom（30）遇到「#id 後代」選擇器
      會去抓 document 裡第一個同 id 的元素（老師電腦上是 30、雲端是 24，雲端綠、老師那邊紅）。
      ⇒ 一律先 querySelector('#id') 拿到自己框裡那一個，再往下找。 */
const PLAN = { scene: '玄關迎賓燈', input: 'us', output: 'strip', dir: 'lt', value: '15',
               act: '整條亮起指定顏色', els: '整條熄掉' };
function mk(o) {
  const b = W.document.createElement('div');
  W.document.body.appendChild(b);
  const a = J.mount(b, Object.assign({ plan: PLAN, kit: P, instant: true }, o || {}));
  return { b, a };
}
function put(b, id, v) {
  const e = b.querySelector('#' + id);
  if (!e) return false;
  e.value = v;
  e.dispatchEvent(new W.Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  return true;
}
const tap = (b, id) => b.querySelector('#' + id).dispatchEvent(new W.Event('click', { bubbles: true }));
/* 一路做到「模擬完成」：v1 門檻 15（沒過）→ v2 門檻 50（過） */
function simToDone(b) {
  put(b, 'pj-yes', '30'); put(b, 'pj-no', '150');
  put(b, 'pj-whyv', '人走到門口大概十五公分'); tap(b, 'pj-run');
  put(b, 'pj-val', '50');
  put(b, 'pj-whyv', '上一版人站在三十公分還不會亮'); tap(b, 'pj-run');
}

section('★★ 🧪 模擬測試：不寫程式，系統照設計生成、跑給你看');
{
  let saved = 0, last = null;
  const { b, a } = mk({ onSave: w => { saved++; last = JSON.parse(JSON.stringify(w)); } });
  ok(a.tab() === 'sim', '★ 一進來就是模擬測試');
  ok(/如果 距離 < 15 那麼/.test(b.querySelector('#pj-code').textContent), '★★ 程式已經生成好了（照設計單）');
  ok(b.querySelector('#pj-stage').querySelectorAll('.pj-led').length === 8, '★ 舞台上有 8 顆燈（燈條）');
  ok(!!b.querySelector('#pj-stage').querySelector('.lk-dist'), '★ 舞台上有距離尺（超音波）');
  ok(!!b.querySelector('.pj-tab.off[data-tab="show"]'), '★★ 成果發表還是暗的');
  tap(b, 'pj-go-show');
  ok(a.tab() === 'sim' && /先完成/.test(b.textContent), '★★ 還沒做完模擬 ⇒ 進不去成果發表，而且講為什麼');

  /* ★★ 老師 12-02：學生自己寫的地方不能是空白，要有前後文字 */
  const fills = [...b.querySelectorAll('.pj-fill')];
  const yesRow = b.querySelector('#pj-yes').closest('.pj-fill');
  ok(/人（或手）離感測器大約/.test(yesRow.textContent) && /要/.test(yesRow.textContent) && /站在門口/.test(yesRow.textContent),
     '★★ 測試點「該做」：前面有句子、後面有範例');
  ok(/不應該/.test(b.querySelector('#pj-no').closest('.pj-fill').textContent), '★★ 測試點「不該做」也是');
  ok(/一開始這樣設計，是因為/.test(b.querySelector('#pj-whyv').closest('.pj-fill').textContent),
     '★★ 理由那一格是填空句（不是一格空白）');
  ok(['pj-yes', 'pj-no', 'pj-whyv', 'pj-val'].every(id => /例：/.test(b.querySelector('#' + id).getAttribute('placeholder'))),
     '★★ 每一格輸入框都放了範例');
  ok(fills.length >= 5, '   （' + fills.length + ' 句填空句）');

  tap(b, 'pj-run');
  ok(/兩個測試點都要填/.test(b.textContent) && !saved, '★ 測試點沒填 ⇒ 不跑、不記');
  put(b, 'pj-yes', '30'); put(b, 'pj-no', '150');
  tap(b, 'pj-run');
  ok(/一開始這樣設計，是因為/.test(b.querySelector('#pj-msg').textContent) && !saved,
     '★★ 理由沒寫 ⇒ 不跑（設計日誌記的就是想法）');
  put(b, 'pj-whyv', '人走到門口大概十五公分');
  tap(b, 'pj-run');
  let w = a.work();
  ok(w.log.length === 1 && saved === 1, '★★ 跑一次 ⇒ 自動記成 v1，而且當下就存');
  ok(!w.log[0].ok && w.log[0].fails[0] === 'yes-cond', '★★ v1 沒過：該做的時候沒做');
  ok(/不成立/.test(b.textContent) && /②/.test(b.querySelector('#pj-msg').textContent), '★ 畫面講出哪一段錯');
  ok(/👉/.test(b.querySelector('#pj-msg').textContent) && /太小/.test(b.querySelector('#pj-msg').textContent),
     '★★ 而且講怎麼改：門檻太小（老師 12-14：錯誤訊息要更明確）');
  ok(/<br>/.test(b.querySelector('#pj-msg').innerHTML), '★ 訊息裡的換行真的換行（原本被吃成空白，擠成一行）');
  ok(/③/.test(b.querySelector('#pj-stage').textContent), '★ 動畫跑完三段（停在③）');
  ok(w.log[0].why === '人走到門口大概十五公分' && last.log[0].why === w.log[0].why, '★★ 理由跟著那一版存起來');

  /* 沒改設計 ⇒ 只重播，不多記一版 */
  ok(/設計沒有改/.test(b.querySelector('#pj-whybox').textContent), '★ 設計沒改 ⇒ 提醒「只會重播」');
  tap(b, 'pj-run');
  ok(a.work().log.length === 1 && saved === 1, '★★ 沒改設計按執行 ⇒ 不會多記一版（洗版本數沒用）');

  /* 改門檻 ⇒ 系統自動寫「改了什麼」，學生只寫為什麼 */
  const box = b.querySelector('#pj-val');
  put(b, 'pj-val', '50');
  ok(b.querySelector('#pj-val') === box, '★★ 打字時輸入框還是同一個元素（不會打到一半失焦）');
  ok(/門檻 15 → 50 公分/.test(b.querySelector('#pj-whybox').textContent), '★★ 改了什麼 → 系統自動記');
  ok(/我這樣改，是因為/.test(b.querySelector('#pj-whyv').closest('.pj-fill').textContent), '★★ 改版的理由也是填空句');
  tap(b, 'pj-run');
  ok(a.work().log.length === 1 && /我這樣改，是因為/.test(b.querySelector('#pj-msg').textContent), '★★ 改版沒寫理由 ⇒ 不跑');
  put(b, 'pj-whyv', '人走到門口大概十五公分');
  tap(b, 'pj-run');
  ok(a.work().log.length === 1 && /一模一樣/.test(b.textContent), '★★ 理由照抄上一版 ⇒ 不收');
  put(b, 'pj-whyv', '上一版人站在三十公分還不會亮');
  tap(b, 'pj-run');
  w = a.work();
  ok(w.log.length === 2 && w.log[1].ok, '★★ v2 通過');
  ok(w.log[1].diff.join() === '門檻 15 → 50 公分', '★★ v2 記著改了什麼');
  ok(/通過了/.test(b.textContent) && /成果發表/.test(b.textContent), '★ 通過 ⇒ 提示可以去成果發表');
  ok(a.done() && !b.querySelector('.pj-tab.off'), '★★ 至少 2 版＋最新一版通過 ⇒ 成果發表亮了');
  ok(b.querySelectorAll('.pj-log').length === 2 && /v2/.test(b.querySelector('.pj-log').textContent),
     '★ 設計日誌列出兩版（新的在上面）');
  ok(b.querySelector('#pj-need').querySelectorAll('.ok').length === 2, '★ 兩個條件都打勾');

  /* 只有一版就過 ⇒ 鼓勵再試一個想法（至少 2 版） */
  const m2 = mk();
  put(m2.b, 'pj-val', '50'); put(m2.b, 'pj-yes', '30'); put(m2.b, 'pj-no', '150');
  put(m2.b, 'pj-whyv', '門口大概五十公分內就算到了');
  tap(m2.b, 'pj-run');
  ok(m2.a.work().log[0].ok && !m2.a.done(), '★★ 第一版就過也還不算完成（至少 2 版）');
  ok(/不同的想法/.test(m2.b.textContent), '★★ 而且請他再試一個不同的想法來比較');

  /* 不寫否則 ⇒ 動畫最後燈還亮著 */
  const m3 = mk();
  put(m3.b, 'pj-val', '50'); put(m3.b, 'pj-els', P.ELSE_KEEP); put(m3.b, 'pj-yes', '30'); put(m3.b, 'pj-no', '150');
  put(m3.b, 'pj-whyv', '想試試看不寫否則會怎樣');
  tap(m3.b, 'pj-run');
  ok(m3.a.work().log[0].fails[0] === 'no-else' && /回不去/.test(m3.b.textContent), '★★ 不寫否則 ⇒ 看到「做了就回不去」');
  ok([...m3.b.querySelector('#pj-stage').querySelectorAll('.pj-led')].some(l => /background/.test(l.getAttribute('style'))),
     '★★ 動畫停在③時燈**還亮著**（看得到錯在哪）');

  /* 馬達＋旋鈕那一組 */
  const m4 = mk({ plan: { scene: '電風扇', input: 'pot', output: 'moto', dir: 'gt', value: '60', act: '開始轉動', els: '停下來' } });
  ok(!!m4.b.querySelector('#pj-stage').querySelector('.lk-fan, svg') && /旋鈕/.test(m4.b.querySelector('#pj-stage').textContent),
     '★ 旋鈕＋馬達：舞台換成旋鈕和風扇');
  ok(/旋鈕轉到大約/.test(m4.b.querySelector('#pj-yes').closest('.pj-fill').textContent), '★ 測試點的句子跟著換成旋鈕');

  /* 帶著上次的紀錄回來 */
  const m5 = mk({ work: last });
  ok(m5.a.work().log.length === 2 && m5.b.querySelector('#pj-yes').value === '30', '★★ 重新整理 ⇒ 日誌和測試點都還在');
  /* 設計單換了輸入／輸出 ⇒ 那是另一個作品，舊日誌不算 */
  const m6 = mk({ work: last, plan: Object.assign({}, PLAN, { output: 'moto', act: '開始轉動', els: '停下來' }) });
  ok(m6.a.work().log.length === 0, '★★ 設計單換了輸出 ⇒ 舊日誌不算（不然換作品也能直接過）');
  /* 沒有設計單 */
  const m7 = mk({ plan: null });
  ok(/先完成上面的/.test(m7.b.textContent) && !m7.b.querySelector('#pj-run'), '★ 沒有設計單 ⇒ 請他先做設計單');
  /* 沒傳 kit ⇒ 不可以自己去找（相依只能單向） */
  const m8 = mk({ kit: null });
  ok(!m8.b.querySelector('#pj-run'), '★★ 沒傳 kit 就不自己去抓設計單模組');
}

section('★★ 動畫：照「不該 → 該 → 回到不該」，執行到哪一行亮哪一行');
{
  const b = W.document.createElement('div');
  W.document.body.appendChild(b);
  const a = J.mount(b, { plan: Object.assign({}, PLAN, { value: '50' }), kit: P });   // ⚠️ 不帶 instant
  put(b, 'pj-yes', '30'); put(b, 'pj-no', '150'); put(b, 'pj-whyv', '門口五十公分內就算到了');
  tap(b, 'pj-run');
  ok(!!b.querySelector('#pj-code').querySelector('.pj-cl.now'), '★★ 跑的時候有一行是亮的');
  ok(/①/.test(b.querySelector('#pj-stage').textContent), '★ 從①開始');
  ok(b.querySelector('#pj-skip').style.display === '', '★ 「直接看結果」那顆出現了');
  tap(b, 'pj-skip');
  ok(/③/.test(b.querySelector('#pj-stage').textContent) && /通過/.test(b.textContent), '★★ 按「直接看結果」⇒ 跳到最後、講結果');
  ok(a.work().log.length === 1, '   紀錄照記');
  const src = read('shared/projlab.js');
  ok(/stopAnim\(\);\n\s*el\.innerHTML/.test(src), '★ 換頁前先停掉計時器（不然舊畫面的動畫會畫到新畫面上）');
}

section('★★ 成果發表：三句話，每一格都有前後文字（老師 12-02）');
{
  ok(J.SHOW_Q.length === 3, '三句');
  ok(J.SHOW_Q.every(q => q.slots.length === q.pre.length && q.pre.length === q.post.length && q.post.length === q.ph.length),
     '★★ 每一格都配好「前面的字、後面的字、範例」');
  ok(J.SHOW_Q.every(q => q.ph.every(t => /^例：/.test(t))), '★ 範例都以「例：」開頭（看得出是範例）');
  ok(/我把門檻設在/.test(J.SHOW_Q[1].t) && J.SHOW_Q[1].slots.join() === 'why',
     '★★ 第二句改成「我把門檻設在＿＿，因為＿＿」（設計本身系統帶入）');
  const base = { log: [{ v: 1, ok: false }, { v: 2, ok: true }], problem: '玄關太暗看不到', why: '人走到門口大概三十公分',
                 trouble: '第一版門檻太小', fix: '把門檻改成五十', learn: '門檻要看人站哪裡' };
  ok(J.judgeShow(base).ok, '★ 都寫了 ⇒ 過');
  ok(J.judgeShow(Object.assign({}, base, { log: [{ v: 1, ok: true }] })).how === 'nosim', '★★ 日誌只有一版 ⇒ 不給過');
  ok(J.judgeShow(Object.assign({}, base, { log: [{ v: 1, ok: true }, { v: 2, ok: false }] })).how === 'nosim', '★★ 最新一版沒過 ⇒ 不給過');
  ok(J.judgeShow(Object.assign({}, base, { trouble: '沒有' })).how === 'notrouble', '★★ 「沒有遇到問題」擋下來');
  ok(/設計日誌/.test(J.sayShow({ how: 'notrouble' })), '★★ 而且叫他回去看設計日誌');
  const r = J.judgeShow(Object.assign({}, base, { why: '因為' }));
  ok(r.how === 'short' && r.miss.join() === 'why' && /門檻為什麼/.test(J.sayShow(r)), '★ 太短 ⇒ 點名哪一格');

  let done = null;
  const m = mk({ who: '二年三班　13 號　王小明', whoFile: '二年三班_13_王小明', onDone: i => { done = i; } });
  simToDone(m.b);
  tap(m.b, 'pj-go-show');
  ok(m.a.tab() === 'show', '★ 模擬完成 ⇒ 進得去');
  const t = m.b.textContent;
  ok(/我要解決的問題是/.test(t) && /我遇到/.test(t) && /最後用/.test(t) && /我學到/.test(t), '★★ 三句的前後文字都在畫面上');
  ok(/如果　超音波距離感測器/.test(m.b.querySelector('.pj-cond-box').textContent) || /如果/.test(m.b.querySelector('.pj-cond-box').textContent),
     '★★ 「如果…那麼…否則」由設計自動帶入（不用再寫）');
  ok(/50 公分/.test(m.b.querySelector('#pj-why').closest('.pj-fill').textContent) &&
     /我把門檻設在/.test(m.b.querySelector('#pj-why').closest('.pj-fill').textContent),
     '★★ 「我把門檻設在 50 公分，因為…」—— 數字自動帶入最新一版');
  ok(/v1 ❌/.test(m.b.querySelector('.pj-hint').textContent) && /v2 ✅/.test(m.b.querySelector('.pj-hint').textContent),
     '★★ 第三句旁邊列出設計日誌（v1 ❌ → v2 ✅），提示他從這裡寫');
  ok(['pj-problem', 'pj-why', 'pj-trouble', 'pj-fix', 'pj-learn'].every(id => /例：/.test(m.b.querySelector('#' + id).getAttribute('placeholder'))),
     '★★ 五格都有範例');
  put(m.b, 'pj-problem', '晚上回家玄關太暗，開燈要摸半天');
  put(m.b, 'pj-why', '人走到門口大約三十公分，設五十才來得及先亮');
  put(m.b, 'pj-trouble', '沒有'); put(m.b, 'pj-fix', '把門檻改成五十');
  put(m.b, 'pj-learn', '門檻要看人真的會站在哪裡');
  tap(m.b, 'pj-make');
  ok(!done && /設計日誌/.test(m.b.querySelector('#pj-msg').textContent), '★★ 第三句寫「沒有」⇒ 擋下來');
  put(m.b, 'pj-trouble', '第一版門檻十五，人到門口還不會亮');
  tap(m.b, 'pj-make');
  ok(!!done && !!m.b.querySelector('#pj-card'), '★ 寫完 ⇒ 出卡');
  ok(/老師聽你發表/.test(m.b.textContent), '★★ 出卡後請他舉手讓老師聽發表（配分：老師聽發表 15）');
  ok(!!m.b.querySelector('#pj-png') && /成果發表-二年三班_13_王小明\.png/.test(m.b.textContent), '★ 下載圖片、檔名帶身分');
  ok(done.work.log.length === 2 && done.work.trouble, '★ onDone 帶出整份（含日誌）');
  tap(m.b, 'pj-back');
  ok(m.b.querySelector('#pj-problem').value === '晚上回家玄關太暗，開燈要摸半天', '★★ 回去改的時候字還在');
  ok(!/列印|另存|PDF/.test(m.b.textContent), '★ 不提列印／PDF');
}

section('★★ 成果卡：設計理念與過程（老師 12-02：重點在設計理念與過程）');
{
  const log = [
    { v: 1, unit: '公分', dir: 'lt', value: '15', act: '整條亮起指定顏色', els: '整條熄掉', ok: false, failT: '該做的時候沒有做', why: '門口大概十五公分' },
    { v: 2, unit: '公分', dir: 'lt', value: '50', act: '整條亮起指定顏色', els: '整條熄掉', ok: true, why: '三十公分還不會亮' }];
  const v = { log, problem: '玄關太暗', why: '人到門口三十公分', trouble: '第一版太晚亮', fix: '門檻改五十', learn: '要看人站哪裡' };
  const meta = { scene: '玄關迎賓燈', team: '二年三班　13 號　王小明', line: '如果　…　那麼　…；否則　…。',
                 inT: '超音波距離感測器', outT: 'RGB 全彩燈條', date: '2026/12/2' };
  const html = J.cardHtml(v, meta);
  ok(/專題設計報告/.test(html) && /玄關迎賓燈/.test(html) && /王小明/.test(html), '★ 抬頭、題目、研發人員');
  ok(/一、我要解決的問題/.test(html) && /二、我的設計/.test(html) && /三、設計日誌（改了 2 版）/.test(html) && /四、問題與解決/.test(html),
     '★★ 四段：問題、設計、**設計日誌**、問題與解決');
  ok(/超音波距離感測器/.test(html) && /RGB 全彩燈條/.test(html) && /否則/.test(html), '★ 輸入、輸出、程式邏輯（含否則）');
  ok(/我把門檻設在 50 公分，因為/.test(html), '★★ 門檻理由（數字帶最新一版）');
  ok(/v1/.test(html) && /❌ 該做的時候沒有做/.test(html) && /v2/.test(html) && /✅ 通過/.test(html), '★★ 每一版都列出來，含對錯');
  ok(/門口大概十五公分/.test(html) && /三十公分還不會亮/.test(html), '★★ 每一版的理由都在卡上');
  ok(!/Trig|接腳|A2/.test(html), '★★ 不再出現接腳（第五節不接硬體）');
  ok(/研發人員簽名/.test(html) && /教師確認/.test(html) && /藍色的字/.test(html), '★ 簽名欄、顏色圖例');
  const rows = J.cardLines(v, meta);
  ok(rows.filter(r => r.s).length === 4, '★★ 下載版也是四段（cardLines 和網頁版同一份）');
  ok(rows.filter(r => r.t === 'log').length === 2 && rows.filter(r => r.t === 'log').every(r => r.own), '★★ 下載版也有日誌，理由標成學生寫的');
  ok(rows.filter(r => r.t === 'spec').every(r => !r.own), '   系統帶入的不上色');
  const many = { log: Array.from({ length: 8 }, (_, i) => ({ v: i + 1, value: String(10 + i), unit: '公分', ok: i === 7, why: '理由' + i })) };
  const r8 = J.cardLines(many, {});
  ok(r8.filter(r => r.t === 'log').length === J.LOG_SHOW && r8.some(r => r.t === 'note' && /前面還有 3 版/.test(r.v)),
     '★ 版本太多 ⇒ 只列最後 ' + J.LOG_SHOW + ' 版，註明前面還有幾版（PNG 放得下）');
  const dd = new JSDOM('<div>' + html + '</div>');
  const lis = [...dd.window.document.querySelectorAll('.pj-li')];
  ok(lis.length === 5 && lis.every(el => el.children.length === 2 && el.children[0].className === 'pj-no'),
     '★★ 每一條只有兩個 flex item（編號＋內容），不會被拆成橫排');
  ['problem', 'why', 'trouble', 'fix', 'learn'].forEach(k => {
    const w = Object.assign({}, v); w[k] = '<img src=x onerror=alert(1)>';
    ok(!/<img/.test(J.cardHtml(w, meta)), '★★ ' + k + ' 有跳脫');
  });
  {
    const w = Object.assign({}, v, { log: [Object.assign({}, log[0], { why: '<img src=x onerror=alert(1)>' }), log[1]] });
    ok(!/<img/.test(J.cardHtml(w, meta)), '★★ 日誌的理由也有跳脫');
  }
  ['scene', 'team', 'line'].forEach(k => {
    const m = Object.assign({}, meta); m[k] = '<img src=x onerror=alert(1)>';
    ok(!/<img/.test(J.cardHtml(v, m)), '★★ ' + k + ' 也要跳脫');
  });
  const all5 = read('shared/projlab.js').replace(/\/\*[\s\S]*?\*\//g, '');
  const src5 = all5.slice(all5.indexOf('function drawCard'), all5.indexOf('function downloadPng'));
  ok(/cardLines\(v, m\)\.forEach/.test(src5), '★★ PNG 版從 cardLines 畫（不另寫一份版面）');
  ok(/own \? C_OWN : C_TXT/.test(src5) && /row\('專題名稱', m\.scene, true\)/.test(src5) && /row\('研發人員', m\.team, false\)/.test(src5),
     '★★ PNG 版兩種顏色：學生填的藍、系統帶入的灰');
  ok(/藍色的字是研發人員自己填的/.test(src5), '★ PNG 版有圖例');
  ok(!/y > H - 150/.test(src5) && /Math\.max\(H0, Math\.ceil\(end/.test(src5) && /return end;/.test(src5),
     '★★ 內容放不下就把圖拉長（原本滿了就停，第四段「問題與解決」整段被切掉）');
  ok(!/jspdf|html2canvas|pdfmake/i.test(all5) && /toDataURL\('image\/png'\)/.test(all5), '★★ 不用 jsPDF（中文變豆腐字），canvas 自己畫 PNG');
  ok(J.fileName({ file: '二年3班/13*王<小>明' }) === '成果發表-二年3班13王小明.png' &&
     J.fileName({ scene: '玄關迎賓燈' }) === '成果發表-玄關迎賓燈.png' && J.fileName({}) === '成果發表-專題.png',
     '★★ 檔名：非法字元清掉、沒身分退回專題名稱');
  ok(/關機會還原/.test(all5), '★ 提醒電腦教室關機會還原');
}

section('★★ 研發人員：系統自動填入、唯讀');
{
  const go = o => { const m = mk(o); simToDone(m.b); m.a.show('show'); return m; };
  const m1 = go({ who: '二年三班　13 號　王小明', work: { team: '上次手打的別人' } });
  ok(!m1.b.querySelector('#pj-team') && /二年三班　13 號　王小明/.test(m1.b.textContent) && /不可修改/.test(m1.b.textContent),
     '★★ 那一格不是輸入框、顯示目前帳號');
  ok(!/上次手打的別人/.test(m1.b.textContent), '★★ 舊紀錄裡的名字不採用');
  const m2 = go({});
  ok(m2.a.whoState() === 'wait' && /正在讀/.test(m2.b.textContent), '★★ 還沒問到 ⇒ 「正在讀」');
  m2.a.setWho('二年三班　13 號　王小明', '二年三班_13_王小明');
  ok(/王小明/.test(m2.b.textContent) && m2.a.fname() === '成果發表-二年三班_13_王小明.png', '★ 問到之後補上，檔名也跟著換');
  let retried = 0;
  const m3 = go({ onRetryWho: () => { retried++; } });
  m3.a.setWho('');
  ok(m3.a.whoState() === 'miss' && /沒問到/.test(m3.b.textContent) && !!m3.b.querySelector('#pj-whoretry'), '★★ 問不到 ⇒ 講清楚、留一顆重新讀取');
  tap(m3.b, 'pj-whoretry');
  ok(retried === 1 && m3.a.whoState() === 'wait', '★★ 按下去真的再問一次');
  const src = read('shared/projlab.js').replace(/\/\*[\s\S]*?\*\//g, '');
  ok(!/f\.team/.test(src) && !/可能是沒登入|名冊還沒建/.test(src), '★★ 身分不放進作答；不亂猜原因');

  const page = read('11501/5016b.html');
  ok(/who: whoText\(\)/.test(page) && /whoFile: whoFile\(\)/.test(page) && /\n\s*fillWhoLater\(\);/.test(page),
     '★ 頁面：掛載時傳身分，快取沒有就去問名冊');
  ok(/return tell\(''\)/.test(page) && /catch\(function \(\) \{ tell\(''\); \}\)/.test(page), '★★ 問不到也要回報（不卡在「正在讀」）');
  ok(/\[me\.cls, me\.no, me\.name\]\.filter\(Boolean\)\.join\('_'\)/.test(page), '★ 檔名格式：班級_座號_姓名');
}

section('★★ AI 助教看一遍（AI 沒有否決權）');
{
  ok(J.AI_NEED.length === 3 && J.AI_NEED.every(g => g.tip && g.tip.length > 30), '三點、每點都有具體建議');
  ok(/門檻/.test(J.AI_NEED[1].name) && /情境/.test(J.AI_NEED[1].tip), '★★ ② 改成「門檻的理由講得出來」（第二句現在寫的是理由）');
  const v = { line: '如果 距離 < 50 …', problem: '玄關太暗', why: '人到門口三十公分', trouble: 'a', fix: 'b', learn: 'c' };
  ok(/玄關太暗/.test(J.aiText(v)) && /如果 距離 < 50/.test(J.aiText(v)) && /人到門口三十公分/.test(J.aiText(v)), '★ 送出去的有問題、設計那一句、理由');
  ok(J.sig(v) === J.sig(Object.assign({}, v, { log: [1, 2, 3] })), '★★ 指紋只算送出去的文字（日誌多一版不算內容變了）');
  ok(J.sig(v) !== J.sig(Object.assign({}, v, { why: '改了' })), '★★ 改一個字 ⇒ 指紋不同');
  const src = read('shared/projlab.js').replace(/\/\*[\s\S]*?\*\//g, '');
  ok(/\.catch\(function \(\) \{ return \{ skipped: true \}; \}\)/.test(src), '★★ AI 失敗一律當成沒看');
  ok(/if \(aiOn\(\) && !aiSeen\(\) && !aiBusy\)/.test(src) && /if \(a\.skipped\) return doShow\(\);/.test(src),
     '★★ 沒有 AI／失敗 ⇒ 直接出卡');
  ok(/names\.indexOf\(n\) >= 0/.test(src) && /slice\(0, 400\)/.test(src), '★ 只收列出的名稱、送出前截斷');
  ok(/if \(!a\.skipped\) \{ f\.aiSig = sig\(v\);/.test(src) && /opts\.onSave === 'function'/.test(src), '★★ 真的送過才記指紋，而且當下就存');
}

function asyncPart() {
  return new Promise(function (res) {
    section('★★ AI 走一遍：給建議不出卡，再按一次就出卡；內容沒改不再送');
    let done = null, calls = 0;
    W.ASKAI = { enabled: () => true,
                judge: () => { calls++; return Promise.resolve([{ i: 0, got: [J.AI_NEED[0].name, J.AI_NEED[2].name] }]); } };
    let saved = null;
    const m = mk({ onDone: i => { done = i; }, onSave: w => { saved = JSON.parse(JSON.stringify(w)); } });
    simToDone(m.b);
    m.a.show('show');
    ok(/送出前 AI 助教會先看一遍/.test(m.b.textContent), '★ 有 AI ⇒ 先講會看一遍');
    put(m.b, 'pj-problem', '晚上回家玄關太暗，開燈要摸半天');
    put(m.b, 'pj-why', '人走到門口大約三十公分，設五十才來得及');
    put(m.b, 'pj-trouble', '第一版門檻十五太晚亮'); put(m.b, 'pj-fix', '把門檻改成五十');
    put(m.b, 'pj-learn', '門檻要看人站在哪裡');
    tap(m.b, 'pj-make');
    ok(/AI 助教看一下/.test(m.b.textContent), '★ 等的時候按鈕會變');
    setTimeout(function () {
      ok(!done && /AI 助教的建議/.test(m.b.textContent) && /門檻的理由/.test(m.b.textContent) && /可以改，也可以不改/.test(m.b.textContent),
         '★★ 只列沒做到的那一點、講明不改也可以');
      /* ★★ 老師 2026-12-14：按鈕原本和第一次一模一樣，學生以為送出了就停在這裡 */
      ok(m.b.querySelector('#pj-make').textContent === '看完建議，產生成果卡' && /按了卡片才會出來/.test(m.b.textContent),
         '★★ 有建議 ⇒ 按鈕改寫「看完建議，產生成果卡」，並講明「按了卡片才會出來」');
      ok(saved && saved.aiSig, '★★ 看過就當下存指紋');
      tap(m.b, 'pj-make');
      ok(!!done && !!m.b.querySelector('#pj-card') && calls === 1, '★★ 再按一次 ⇒ 出卡，不再送');
      tap(m.b, 'pj-back');
      ok(m.b.querySelector('#pj-make').textContent === '產生成果卡', '   出過卡再回去改 ⇒ 按鈕恢復「產生成果卡」');
      /* 帶著指紋回來 ⇒ 不再送 */
      const m2 = mk({ work: saved });
      m2.a.show('show');
      ok(m2.a.aiSeen() && /AI 助教看過這一版了/.test(m2.b.textContent), '★★ 內容沒改 ⇒ 一進來就是「看過了」');
      const box = m2.b.querySelector('#pj-learn');
      put(m2.b, 'pj-learn', '我改了一個字');
      ok(!m2.a.aiSeen() && /會先看一遍/.test(m2.b.querySelector('#pj-ainote').textContent) && m2.b.querySelector('#pj-learn') === box,
         '★★ 改了字 ⇒ 提示當下換回來，輸入框不失焦');
      /* ★★ 老師 2026-12-14：AI 三點都通過 ⇒ 直接出卡，不必再按一次 */
      let done3 = null, calls3 = 0;
      W.ASKAI = { enabled: () => true,
                  judge: () => { calls3++; return Promise.resolve([{ i: 0, got: J.AI_NEED.map(g => g.name) }]); } };
      const m3 = mk({ onDone: i => { done3 = i; } });
      simToDone(m3.b);
      m3.a.show('show');
      put(m3.b, 'pj-problem', '晚上回家玄關太暗，開燈要摸半天');
      put(m3.b, 'pj-why', '人走到門口大約三十公分，設五十才來得及');
      put(m3.b, 'pj-trouble', '第一版門檻十五太晚亮'); put(m3.b, 'pj-fix', '把門檻改成五十');
      put(m3.b, 'pj-learn', '門檻要看人站在哪裡');
      tap(m3.b, 'pj-make');
      setTimeout(function () {
        ok(!!done3 && !!m3.b.querySelector('#pj-card') && calls3 === 1,
           '★★ AI 三點都通過 ⇒ **按一次就出卡**（不必再按第二次）');
        ok(/三點都做到了/.test(m3.b.textContent), '   卡片上方說一聲 AI 看過了、三點都做到了');
        delete W.ASKAI;
        res();
      }, 20);
    }, 20);
  });
}

section('★★ 錯誤訊息：哪一格、錯在哪、怎麼改、舉例（老師 2026-12-14）');
{
  const p = Object.assign({}, PLAN);
  /* 測試點：點名是哪一格 */
  ok(/「該做」/.test(P.sayTest(p, '', '150')) && /例如 30/.test(P.sayTest(p, '', '150')), '★★ 該做那格空的 ⇒ 點名＋例子');
  ok(/「不該做」/.test(P.sayTest(p, '30', '')) && /例如 150/.test(P.sayTest(p, '30', '')), '★★ 不該做那格空的 ⇒ 點名＋例子');
  ok(/不是數字/.test(P.sayTest(p, '30公分', '150')), '★ 打了單位 ⇒ 說「不是數字」');
  ok(/填了 300/.test(P.sayTest(p, '300', '30')), '★ 超出範圍 ⇒ 把他填的數字講出來');
  ok(/例如 80/.test(P.sayTest(Object.assign({}, p, { input: 'pot', value: '50' }), '', '10')), '★ 旋鈕的例子用 %（80），不是公分');
  ok(/都是 30/.test(P.sayTest(p, '30', '30')), '★ 兩格一樣 ⇒ 講出是哪個數字');
  /* 門檻：算出範圍、方向 */
  const r1 = P.checkRun(p, 30, 150);
  ok(/31～150/.test(r1.fix) && /太小/.test(r1.fix), '★★ 門檻 15 太小 ⇒ 算出要填 31～150（' + r1.fix + '）');
  const r2 = P.checkRun(Object.assign({}, p, { value: '50', dir: 'gt' }), 30, 150);
  ok(/選反了/.test(r2.fix) && /「\*\*小於\*\*」/.test(r2.fix), '★★ 大於／小於選反 ⇒ 直接說要選「小於」');
  const r3 = P.checkRun(Object.assign({}, p, { value: '200' }), 30, 150);
  ok(/太大/.test(r3.fix), '★ 門檻 200 ⇒ 太大');
  const pot = Object.assign({}, p, { input: 'pot', dir: 'lt', value: '50' });
  const r4 = P.checkRun(pot, 80, 10);
  ok(/選反了/.test(r4.fix) && /大於/.test(r4.fix) && /10～79/.test(r4.fix), '★★ 旋鈕：轉越大該做 ⇒ 要選大於，門檻 10～79');
  /* 否則 */
  const r5 = P.checkRun(Object.assign({}, p, { value: '50', els: P.ELSE_KEEP }), 30, 150);
  ok(/整條熄掉/.test(r5.fix) && /③/.test(r5.fails[0].msg), '★★ 不寫否則 ⇒ 建議改成「整條熄掉」');
  const r6 = P.checkRun(Object.assign({}, p, { value: '50', output: 'moto', act: '開始轉動', els: '開始轉動' }), 30, 150);
  ok(/停下來/.test(r6.fix), '★★ 那麼和否則一樣 ⇒ 建議否則改「停下來」');
  ok(P.checkRun(Object.assign({}, p, { value: '50' }), 30, 150).fix === '', '   通過 ⇒ 沒有建議');
  /* 設計單門檻 */
  ok(/例/.test(P.sayPlan(Object.assign({}, p, { value: '' }))), '★ 設計單門檻沒填 ⇒ 給例子');
  /* 成果發表 */
  ok(/還差 1 版/.test(J.sayShow(J.judgeShow({ log: [{ v: 1, ok: true }] }))), '★★ 日誌只有一版 ⇒ 講還差幾版');
  ok(/v2 還沒通過/.test(J.sayShow(J.judgeShow({ log: [{ v: 1, ok: true }, { v: 2, ok: false }] }))), '★★ 最新一版沒過 ⇒ 講是哪一版');
  const sh = J.sayShow(J.judgeShow({ log: [{ v: 1, ok: false }, { v: 2, ok: true }], problem: '玄關太暗看不到', why: '因為',
    trouble: '第一版門檻太小', fix: '改', learn: '門檻要看人站哪裡' }));
  ok(/門檻為什麼設在這裡\*\*：現在 2 個字/.test(sh) && /最後用…解決\*\*：現在 1 個字/.test(sh) && /例：/.test(sh),
     '★★ 太短 ⇒ 每一格講現在幾個字＋例子');
}

section('★★ 元件前後一致：提醒但不擋（老師 2026-12-14 選的）');
{
  ok(P.sceneFit({ scene: '玄關迎賓燈', input: 'us', output: 'strip' }) === '', '★ 照常配 ⇒ 不提醒');
  ok(/通常用/.test(P.sceneFit({ scene: '玄關迎賓燈', input: 'pot', output: 'strip' })), '★★ 玄關燈配旋鈕 ⇒ 提醒');
  ok(/通常用/.test(P.sceneFit({ scene: '玄關迎賓燈', input: 'us', output: 'moto' })), '★★ 玄關燈配馬達 ⇒ 提醒');
  ok(P.sceneFit({ scene: '房間自動電扇', input: 'pot', output: 'moto' }) === '' &&
     P.sceneFit({ scene: '房間自動電扇', input: 'us', output: 'moto' }) === '', '★ 電扇：旋鈕、超音波都可以');
  ok(P.sceneFit({ scene: '陽台植物缺水提醒燈', input: 'pot', output: 'moto' }) === '', '★ 自己寫的情境 ⇒ 不檢查');
  ok(/旋鈕/.test(J.mixWarn({ why: '旋鈕轉到一半' }, 'us', 'strip', ['超音波距離感測器', 'RGB 全彩燈條'])), '★★ 選超音波、理由寫旋鈕 ⇒ 提醒');
  ok(/馬達/.test(J.mixWarn({ learn: '馬達要停下來' }, 'us', 'strip', [])), '★★ 選燈條、寫馬達 ⇒ 提醒');
  ok(J.mixWarn({ problem: '晚上回家玄關太暗，開燈要摸半天', why: '人走到 30 公分' }, 'us', 'strip', []) === '', '★ 寫的是自己的元件 ⇒ 不提醒');
  ok(J.mixWarn({ problem: '晚上開燈要摸半天' }, 'pot', 'moto', []) === '', '★ 「燈」太常見，不抓（不誤報）');

  let done = null;
  const m = mk({ onDone: i => { done = i; } });
  simToDone(m.b);
  tap(m.b, 'pj-go-show');
  put(m.b, 'pj-why', '旋鈕轉到一半就會亮');
  ok(/旋鈕/.test(m.b.querySelector('#pj-mix').textContent) && !!m.b.querySelector('#pj-mix').querySelector('.pj-warn'), '★★ 打字的當下就跳提醒');
  put(m.b, 'pj-problem', '晚上回家玄關太暗，開燈要摸半天');
  put(m.b, 'pj-trouble', '第一版門檻十五，人到門口還不會亮'); put(m.b, 'pj-fix', '把門檻改成五十');
  put(m.b, 'pj-learn', '門檻要看人真的會站在哪裡');
  tap(m.b, 'pj-make');
  ok(!!done, '★★ 但不擋：照樣出卡');

  /* 設計單第三步：配得和情境不同 ⇒ 提醒 */
  const box = W.document.createElement('div'); W.document.body.appendChild(box);
  const pl = P.mount(box, {});
  pl.set('scene', '玄關迎賓燈'); pl.set('input', 'pot'); pl.set('output', 'strip'); pl.go(3);
  ok(/通常用/.test((box.querySelector('.pl-fit') || {}).textContent || ''), '★★ 設計單選完輸入輸出 ⇒ 當場提醒');
  pl.set('input', 'us');
  ok(!box.querySelector('.pl-fit'), '   改回超音波 ⇒ 提醒消失');
}

section('★ 規矩');
{
  const plan = read('shared/planlab.js'), proj = read('shared/projlab.js');
  ok(/if \(!global\.LABKIT\) throw new Error/.test(plan) &&
     /if \(!global\.LABKIT\) throw new Error/.test(proj),
     '★★ labkit 沒載到要明講（靜默半殘的症狀是「按了沒反應」）');
  /* ⚠️⚠️ 設計單在暖身、模擬在下面 —— 兩支不可以互相呼叫；模擬要用的規則由頁面用 kit 傳進去。 */
  ok(!/PLANLAB/.test(proj), '★★ projlab 不直接呼叫 PLANLAB（相依只能單向）');
  ok(!/PROJLAB/.test(plan), '★★ planlab 也不知道 projlab');
  ok(!/PLANLAB|PROJLAB/.test(read('shared/labkit.js')), '★★ labkit 不知道它們的存在');
  ok(!/stars/.test(plan) && !/stars/.test(proj), '★★ 不碰 stars —— 5016B 不計星');
  ok(/LK\(\)\.hueRgb\(/.test(plan) && /LK\(\)\.hueRgb\(/.test(read('shared/rgblab.js')),
     '★★ 色相換顏色走 labkit（第四、五節同一份）');
  ok(!/function hueRgb\(/.test(proj) && !/function hueRgb\(/.test(plan), '   兩支都沒有自己再寫一份');
  const src = proj.replace(/\/\*[\s\S]*?\*\//g, '');
  ok(!/MODES|thenL|elsM|data-pick/.test(src), '★★ 舊的「兩種模式」整段清掉（沒有留死碼）');
  ok(/'老師聽發表'/.test(read('shared/labscore.js')) && !/U5_NAME:[^\n]*實作驗收/.test(read('shared/labscore.js')),
     '★★ 第 5 節的通關叫「老師聽發表」（不接教具了）');
  const lp = read('shared/labpass.html');
  ok(/設計日誌/.test(lp) && /e\.why/.test(lp) && /plan\.els/.test(lp), '★★ 教師端點姓名看得到設計日誌和「否則」');
}

section('★★ 第五節接上頁面了');
{
  const page = read('11501/5016b.html');
  ok(/<script src="\.\.\/shared\/planlab\.js"><\/script>/.test(page) &&
     /<script src="\.\.\/shared\/projlab\.js"><\/script>/.test(page), '頁面載入兩支');
  ok(/warm: 'PLANLAB', checks: 'PROJLAB', gate: false/.test(page), '★★ 第五節不上鎖');
  ok(/checkTitle: '🧪 模擬測試 ＋ 成果發表'/.test(page), '★★ 那一塊叫「模擬測試 ＋ 成果發表」（老師 12-02）');
  ok(/kit: window\.PLANLAB/.test(page), '★★ 模擬的規則由頁面傳進去');
  ok(/rec\.work = \{ work: JSON\.parse/.test(page), '★★ 存的時候本機那一份也跟著換（回頭改設計單重掛時日誌還在）');
  ok(/id="warm-title"/.test(page) && /T\('warm-title', labCfg\.warmTitle\)/.test(page), '★ 暖身標題跟著單元走');
  ['距離怎麼換成亮度', '可變電阻怎麼接', '三盞燈怎麼混色', '專題設計單']
    .forEach(t => ok(page.indexOf(t) > 0, '   有「' + t + '」這個標題'));

  const u5 = page.slice(page.indexOf('title: "自己的專案'), page.indexOf('function openCourseDetail'))
    .replace(/\/\*[\s\S]*?\*\//g, '');
  ok(!/狀態機|State Machine/.test(u5) && !/0, 1023, 0, 255/.test(u5), '★★ 舊草稿那組已經清掉');
  ok(/超音波距離感測器、可變電阻（旋鈕）、RGB 全彩燈條、直流馬達/.test(u5), '★★ 元件清單就那四樣');
  ok(!/按鈕|單顆 LED/.test(u5), '★★ 不出現按鈕或單顆 LED');
  /* ★★ 老師 12-02：不寫程式、不接線 */
  ok(/不寫程式、不接線/.test(u5) && /不接教具/.test(u5), '★★ 教材講明這一節不寫程式、不接教具');
  ok(!/NKNU 5016B 教具模組|現場操作驗證|接腳|燒錄|基礎關|挑戰關|創意關|第二個輸出/.test(u5),
     '★★ 分層任務卡、接線、燒錄、第二個輸出都收掉了');
  ok(/1 個輸入＋1 個輸出/.test(u5), '★★ 規模：1 個輸入＋1 個輸出');
  ok(/想 → 測、改 → 寫 → 講/.test(u5) && /設計日誌/.test(u5) && /兩個測試點/.test(u5), '★★ 四步：想（設計單）→ 測、改（模擬測試＋設計日誌）→ 寫（成果卡）→ 講（舉手發表）');
  ok(/當綠旗被點擊/.test(u5) && /如果<\/span> <span class="text-sky-400">距離<\/span> &lt; /.test(u5) && /否則/.test(u5),
     '★★ 範例程式就是系統生成的那種（綠旗、如果…否則）');
  ok(/① 不該 → ② 該 → ③ 回到不該/.test(u5), '★★ 說清楚動畫怎麼判（三段）');
  ok(/我要解決的問題是/.test(u5) && /我把門檻設在＿＿，<b>因為<\/b>/.test(u5) &&
     /我遇到＿＿＿＿，最後用＿＿＿＿解決，<b>我學到<\/b>＿＿＿＿/.test(u5), '★★ 教材上的三句和模組一致（第二句改成門檻理由）');
  ok(/設計日誌/.test(u5.slice(u5.indexOf('第三句最容易寫壞'))), '★★ 第三句叫他翻設計日誌');
  ok(!/列印|另存 PDF/.test(u5) && /下載成圖片/.test(u5) && /成果發表-班級_座號_姓名/.test(u5), '★ 下載成圖片、檔名');
  ok(/越近數字越<b>小<\/b>/.test(u5) && /之間/.test(u5), '★★ 卡關檢查表改成「模擬沒過」那幾種（大於小於、門檻在中間）');
  ok(/data\.lab\.gate === false\s*\? '🙋 <b>第 4 步（最後一步）<\/b>：成果卡做好之後<b>舉手請老師聽你發表<\/b>/.test(page),
     '★★ 第 5 節程式碼上方那句不再叫學生燒錄，改成第 4 步：舉手發表');
  ok(/老師聽發表 15/.test(page) && !/第 5 節 40 分（設計單 10＋成果卡 15＋老師實作驗收/.test(page), '★★ 頁面上的配分寫「老師聽發表」');

  ok(/planRec = info\.plan/.test(page) && /save\.save\(UNIT, 'plan'/.test(page), '★★ 暖身做完把設計單存起來');
  ok(/save\.save\(UNIT, 'work'/.test(page), '★★ 模擬日誌和成果發表的內容都要存');
  /* ★★ 老師 2026-12-14：「課程排版有配合步驟卡流程嗎?」⇒ 第五節的教材拆到每一步上方 */
  {
    const a = page.indexOf('window.U5LAYOUT = function'), b = page.indexOf('window.U5STEPS = (function', a);
    ok(a > 0 && b > a, '★★ 頁面有 U5LAYOUT（第五節版面）');
    const body = page.slice(page.indexOf('<div id="detail-warm"') - 600, page.indexOf('<div id="demo-wrap">'));
    const D = new JSDOM('<body><div id="u5-pre" class="hidden"><div id="u5-overview"></div></div><div id="detail-warm"></div>' +
      '<div id="box"><div id="play-block"><span id="play-badge">動態實作體驗區</span><h3 id="play-title">硬體行為模擬</h3><p id="play-note">和 NKNU 5016B 模組上跑起來的行為一致</p><div id="interactive-playground"></div></div>' +
      '<div id="detail-lab"><div id="u5-guides" class="hidden"></div><div id="lab-checks"></div></div></div></body>');
    const PW = D.window, d = PW.document;
    new Function('window', 'document', page.slice(a, b))(PW, d);
    /* 拿真的第五節資料來排 */
    const u5src = page.slice(page.indexOf('u5Parts: {'), page.indexOf("demoHTML: '',", page.indexOf('u5Parts: {')));
    const parts = new Function('return {' + u5src.trim().replace(/,\s*$/, '') + '};')().u5Parts;
    ok(parts && /這一節的四步/.test(parts.overview) && /兩個測試點怎麼定/.test(parts.simGuide) && /模擬沒過/.test(parts.simGuide) &&
       /固定講這三句/.test(parts.showGuide) && /第三句最容易寫壞/.test(parts.showGuide), '   教材拆成三份：四步總覽、模擬測試要看的、成果發表要看的');
    const order = () => Array.from(d.body.querySelectorAll('#u5-overview, #play-block, #detail-warm, #u5-guides, #lab-checks')).map(e => e.id).join('>');
    PW.U5LAYOUT({ u5Parts: parts });
    ok(order() === 'u5-overview>play-block>detail-warm>u5-guides>lab-checks',
       '★★ 第五節順序：四步總覽 → 靈感牆 → 設計單 → 說明 → 模擬測試＋成果發表（' + order() + '）');
    ok(/靈感牆/.test(d.getElementById('play-title').textContent) && !/NKNU 5016B 模組/.test(d.getElementById('play-note').textContent),
       '★★ 那一塊的標題換成靈感牆（不再寫「和 5016B 模組行為一致」）');
    ok(!d.getElementById('u5-pre').classList.contains('hidden') && !d.getElementById('u5-guides').classList.contains('hidden'), '   兩塊都打開');
    PW.U5LAYOUT({ demoHTML: 'x' });
    ok(order() === 'u5-overview>detail-warm>play-block>u5-guides>lab-checks' &&
       d.getElementById('play-title').textContent === '硬體行為模擬' && /NKNU 5016B 模組/.test(d.getElementById('play-note').textContent),
       '★★ 換到別的單元 ⇒ 模擬區搬回原位、標題還原');
    ok(d.getElementById('u5-pre').classList.contains('hidden') && d.getElementById('u5-guides').classList.contains('hidden') &&
       d.getElementById('u5-guides').innerHTML === '', '   第五節那兩塊收起來、清空');
    ok(/if \(window\.U5LAYOUT\) window\.U5LAYOUT\(data\);/.test(page), '   開每一個單元都會跑一次（第五節排、別的還原）');
    ok(/<div id="u5-pre"[\s\S]*<div id="detail-warm"/.test(page) && /<div id="u5-guides"[^>]*><\/div>\s*<div id="lab-checks"/.test(page),
       '   頁面上有兩個插槽：設計單之前、模擬測試之前');
  }
  /* ★★ 老師 2026-12-14：第五節最上方的四步進度（設計單、模擬測試、成果卡、舉手發表） */
  {
    const a = page.indexOf('window.U5STEPS = (function'), b = page.indexOf('window.LABPROGRESS = (function', a);
    ok(a > 0 && b > a, '★★ 頁面有第五節的四步進度（U5STEPS）');
    ok(/id="u5-steps"/.test(page) && /id="u5-steps-lab"/.test(page), '   設計單上方、成果發表上方各掛一條');
    const D = new JSDOM('<body><div id="u5-steps" class="hidden"></div><div id="u5-steps-lab" class="hidden"></div></body>');
    const PW = D.window; let st = null;
    PW.PROJLAB = J; PW.LABSCORE = { passed: (info, u) => !!(info && info.ok && info.ok[u]) };
    PW.LABPROGRESS = { state: () => st };
    new Function('window', 'document', page.slice(a, b))(PW, PW.document);
    const U = PW.U5STEPS, box = PW.document.getElementById('u5-steps');
    const txt = () => box.textContent;
    ok(box.classList.contains('hidden'), '   還沒進第五節 ⇒ 不顯示');
    U.set({});
    ok(!box.classList.contains('hidden') && /👉 1\. 📋 設計單/.test(txt()) && /下一步：填完下面的📋 專題設計單/.test(txt()),
       '★★ 什麼都還沒做 ⇒ 第 1 步標 👉，下一步寫出要做什麼');
    const log1 = [{ v: 1, ok: false }], log2 = [{ v: 1, ok: false }, { v: 2, ok: true }];
    U.set({ warm: { at: 1 }, work: { work: { log: log1 } } });
    ok(/✅ 1\./.test(txt()) && /👉 2\. 🧪 模擬測試/.test(txt()) && /至少改 2 版/.test(txt()), '★ 設計單做完 ⇒ 第 2 步：模擬測試至少 2 版');
    U.set({ warm: { at: 1 }, work: { work: { log: log2 } } });
    ok(/✅ 2\./.test(txt()) && /👉 3\. 🖼️ 成果卡/.test(txt()) && /卡片出現才算完成/.test(txt()),
       '★★ 模擬測試 2 版、最新一版通過 ⇒ 第 3 步：按「產生成果卡」，卡片出現才算完成');
    U.set({ warm: { at: 1 }, work: { work: { log: log2 } }, checks: { at: 2 } });
    ok(/✅ 3\./.test(txt()) && /👉 4\. 🙋 舉手發表/.test(txt()) && /老師通關後這裡會打勾/.test(txt()),
       '★★ 成果卡記上了 ⇒ 第 4 步：舉手請老師聽發表');
    st = { info: { ok: { u5: { at: 3 } } } }; U.paint();
    ok(/✅ 4\./.test(txt()) && /第五節全部完成/.test(txt()), '★ 老師按了通關 ⇒ 四步都打勾');
    ok(PW.document.getElementById('u5-steps-lab').textContent === txt(), '   成果發表上方那一條和上面同一份');
    U.clear();
    ok(box.classList.contains('hidden'), '★ 換到別的單元 ⇒ 收起來');
    ok(/if \(window\.U5STEPS\) window\.U5STEPS\.clear\(\);/.test(page) && /UNIT === 'u5' && window\.U5STEPS\) window\.U5STEPS\.set\(rec\)/.test(page) &&
       /if \(window\.U5STEPS\) window\.U5STEPS\.paint\(\);\s+\/\/ ★ 老師剛按通關/.test(page),
       '   開單元時清掉、第五節載入後掛上、老師通關（重讀名冊）後重畫');
    ok(/rec\.checks = rec\.checks \|\| \{ at: Date\.now\(\) \}; if \(window\.U5STEPS\) window\.U5STEPS\.paint\(\);/.test(page) &&
       /rec\.warm = rec\.warm \|\| \{ at: Date\.now\(\) \}; if \(window\.U5STEPS\) window\.U5STEPS\.paint\(\);/.test(page),
       '   做完設計單、按出成果卡的當下就打勾（不必重新整理）');
  }
  /* ⚠️⚠️ 老師 2026-12-14：「第五課完成後教師端沒有顯示完成」。
     ★ 病根：成果卡回報 { work } 沒有 tries ⇒ 'checks' 寫成 { tries: undefined }，Firestore 整筆拒收，
       完成只留在學生那台電腦（sessionStorage）。 */
  {
    const fn = (page.match(/function clean\(o\) \{[^}]*\}/) || [])[0];
    ok(!!fn, '★★ LABSAVE 有一支 clean()（寫入前清掉 undefined）');
    const clean = fn ? new Function(fn + '; return clean;')() : (x => x);
    const r = clean({ at: 1, tries: undefined, startAt: 2, ms: 3 });
    ok(!('tries' in r) && r.ms === 3 && r.at === 1, '★★ { tries: undefined } 清掉之後 Firestore 收得下（其他欄位照留）');
    ok(/const rec = clean\(Object\.assign\(\{ at: Date\.now\(\) \}, info \|\| \{\}\)\);/.test(page),
       '★★ save() 寫入前一律 clean() —— 不靠每個呼叫端自己記得給 tries');
    ok(/const miss = Object\.keys\(mine\)\.filter\(function \(k\) \{ return !\(k in cloud\); \}\);/.test(page) &&
       /modules: \{ arduino: \{ \[unit\]: clean\(add\) \} \}/.test(page),
       '★★ 已經做完、但只存在本機的那幾格，下次打開會補寫到雲端（只補雲端沒有的）');
  }
}

asyncPart().then(function () {
  console.log('\n通過 ' + pass + '／失敗 ' + fail);
  process.exit(fail ? 1 : 0);
});
