/* =====================================================================
   Scratch 風積木模擬器（上下學期共用）
   ---------------------------------------------------------------------
   讓學生在網頁上直接把積木拖出一段程式，按執行看角色怎麼動，
   組對了就算通關 —— 不必離開頁面去 Scratch、也不必上傳作品。

   ★ 為什麼自己做而不是嵌 Scratch 官方編輯器：
     官方編輯器沒有「這一關只能用這幾塊積木」也沒有「答案對不對」的概念。
     這裡的重點是**限定積木**與**自動判定**，等於一道結構化的練習題，
     不是一個自由創作環境。自由創作仍然回 Scratch 做。

   ⚠️ 判定跑在瀏覽器裡，所以「通關」是學生的電腦說了算。
      會開 F12 的學生可以直接把自己標成通過。
      這是「取代 AI 批改」這個選擇的必然代價 ——
      安全規則擋得住「寫別人的進度」，擋不住「謊報自己的成績」。

   ---------------------------------------------------------------------
   用法：
     BLOCKS.mount(document.getElementById('sim'), {
       palette : ['motion.move', 'control.repeat', …],   // 這一關給哪些積木
       goal    : [ {id:'motion.move', args:[10]} ],      // 正確答案
       hint    : '把小貓往前移動 10 點',
       onPass  : () => { … }                             // 組對時呼叫
     });

   拖曳用 pointer events 自己實作，不用 HTML5 drag-and-drop ——
   後者在平板／觸控螢幕上不會觸發，而電腦教室有時會用觸控螢幕。
   ===================================================================== */
(function (global) {
  'use strict';

  /* ===== 積木定義 =====
     label 裡的 %n / %s 是參數欄位（數字／文字），順序對應 args。
     shape: 'stack' 一般積木｜'c' 可以包住其他積木｜'hat' 開頭帽子

     ★★ 積木名稱一律照 Scratch 官方繁體中文，一個字都不改 ★★
     來源：scratch-l10n（Scratch 官方翻譯庫）
       積木   https://github.com/scratchfoundation/scratch-l10n/blob/master/editor/blocks/zh-tw.json
       擴充   https://github.com/scratchfoundation/scratch-l10n/blob/master/editor/extensions/zh-tw.json
     學生在這裡練完回去打開 Scratch，看到的必須是同一個名字 ——
     自己取「落筆」「全部擦掉」這種聽起來比較白話的名字，等於逼學生
     學兩套詞彙，那是我們自己製造的障礙。
     每個積木後面都標了官方的訊息代號，之後要對照就從那裡查。
     check.py 會比對常用積木的名稱，改錯會被擋下來。

     下面標「★自訂」的幾塊在 Scratch 裡沒有對應積木（是為了避開
     「回報值積木」而做的簡化），只有那幾塊是我們自己命名的。 */
  /* 宣告順序＝調色盤的分類順序，刻意照真的 Scratch 排：
     動作 → 外觀 → 音效 → 事件 → 控制 → 變數 → 清單 → 函式積木 → 畫筆（擴充）
     顏色也用 Scratch 的原色，學生在這裡看到的藍色，回到 Scratch 還是同一個藍色。 */
  var CATS = {
    motion:  { name: '動作',   color: '#4c97ff', dark: '#3373cc' },  // CATEGORY_MOTION
    looks:   { name: '外觀',   color: '#9966ff', dark: '#774dcb' },  // CATEGORY_LOOKS
    sound:   { name: '音效',   color: '#cf63cf', dark: '#bd42bd' },  // CATEGORY_SOUND
    events:  { name: '事件',   color: '#ffbf00', dark: '#cc9900' },  // CATEGORY_EVENTS
    control: { name: '控制',   color: '#ffab19', dark: '#cf8b17' },  // CATEGORY_CONTROL
    data:    { name: '變數',   color: '#ff8c1a', dark: '#db6e00' },  // CATEGORY_VARIABLES
    list:    { name: '清單',   color: '#ff661a', dark: '#e64d00' },  // Scratch 把清單放在「變數」裡，顏色是這個
    operator:{ name: '運算',   color: '#59c059', dark: '#389438' },  // CATEGORY_OPERATORS
    sensing: { name: '偵測',   color: '#5cb1d6', dark: '#2e8eb8' },  // CATEGORY_SENSING
    my:      { name: '函式積木', color: '#ff6680', dark: '#ff3355' }, // CATEGORY_MYBLOCKS（不是「我的積木」）
    pen:     { name: '畫筆',   color: '#0fbd8c', dark: '#0b8e69' }   // pen.categoryName
  };

  /* ⚠️⚠️ 用詞規則（老師 2026-08-17 決定）：
     **一律用範例檔（.sb3）裡的清單與變數名稱**，不要自己另取一套。
       清單：原始資料／已排序資料　　變數：位置、開始位置、結束位置、
             資料位置、最小值位置、插入位置
     ★ 為什麼：學生在拼圖上看到的字，回到 Scratch 要找得到同一個東西。
       系統原本寫「數列」「二分位置」（那是課本 p.208 的講法），
       範例檔寫的是「原始資料」「位置」—— 兩套名字，學生得自己翻譯一次。
     ⚠️ 代價：課本用「二分位置」，這裡叫「位置」。
        指回課本的時候要說一句「課本上叫二分位置」。 */
  var DEFS = {
    // %flag 會畫成綠旗（就是 Scratch 的那面旗子），不是播放三角形
    'events.whenflag':  { cat:'events',  shape:'hat',   label:'當 %flag 被點擊' },              // EVENT_WHENFLAGCLICKED
    /* ★ 2026-08-17 加：老師的範例檔（單元七、八、九）主程式都是**當角色被點擊**——
       綠旗那一塊留給「建立資料」（隨機產生一列數字），
       點角色才開始排序／搜尋。那是刻意的：資料和演算法分成兩支，
       學生可以重跑演算法而不必重新亂數一組資料。
       ⚠️ 系統原本只有綠旗，於是拼圖教的和範例檔對不起來 ——
          學生照拼圖做完，回 Scratch 會發現帽子積木不一樣。 */
    'events.whenclicked':{cat:'events',  shape:'hat',   label:'當角色被點擊' },                    // EVENT_WHENTHISSPRITECLICKED
    'motion.move':      { cat:'motion',  shape:'stack', label:'移動 %n 點',        args:[10] }, // MOTION_MOVESTEPS
    // ↻ ↺ 是 Scratch 積木上真的有的箭頭圖示（MOTION_TURNRIGHT 的 %1）
    // 預設 15 度也照 Scratch —— 順便讓調色盤不會直接把答案（90）送給學生
    'motion.turnright': { cat:'motion',  shape:'stack', label:'右轉 ↻ %n 度',      args:[15] }, // MOTION_TURNRIGHT
    'motion.turnleft':  { cat:'motion',  shape:'stack', label:'左轉 ↺ %n 度',      args:[15] }, // MOTION_TURNLEFT
    'motion.goto':      { cat:'motion',  shape:'stack', label:'定位到 x:%n y:%n',  args:[0, 0] },// MOTION_GOTOXY（冒號後沒空格）
    'motion.point':     { cat:'motion',  shape:'stack', label:'面朝 %n 度',        args:[90] }, // MOTION_POINTINDIRECTION
    'motion.setx':      { cat:'motion',  shape:'stack', label:'x 設為 %n',         args:[0] },  // MOTION_SETX
    'motion.sety':      { cat:'motion',  shape:'stack', label:'y 設為 %n',         args:[0] },  // MOTION_SETY
    'motion.changex':   { cat:'motion',  shape:'stack', label:'x 改變 %n',         args:[10] }, // MOTION_CHANGEXBY
    'motion.changey':   { cat:'motion',  shape:'stack', label:'y 改變 %n',         args:[10] }, // MOTION_CHANGEYBY
    'looks.say':        { cat:'looks',   shape:'stack', label:'說出 %s',           args:['Hello!'] },     // LOOKS_SAY
    'looks.sayfor':     { cat:'looks',   shape:'stack', label:'說出 %s 持續 %n 秒', args:['Hello!', 2] }, // LOOKS_SAYFORSECS
    'looks.next':       { cat:'looks',   shape:'stack', label:'造型換成下一個' },                // LOOKS_NEXTCOSTUME
    'looks.change':     { cat:'looks',   shape:'stack', label:'尺寸改變 %n',       args:[10] }, // LOOKS_CHANGESIZEBY
    'sound.play':       { cat:'sound',   shape:'stack', label:'播放音效 %s',       args:['喵'] },// SOUND_PLAY
    'control.wait':     { cat:'control', shape:'stack', label:'等待 %n 秒',        args:[1] },  // CONTROL_WAIT
    'control.repeat':   { cat:'control', shape:'c',     label:'重複 %n 次',        args:[10] }, // CONTROL_REPEAT
    // 變數名稱也是學生自己取的 → idArgs
    'data.setvar':      { cat:'data',    shape:'stack', label:'變數 %s 設為 %n',   args:['我的變數', 0], idArgs:[0], idNs:['var'] }, // DATA_SETVARIABLETO（Scratch 新專案的預設變數就叫「我的變數」）
    'data.changevar':   { cat:'data',    shape:'stack', label:'變數 %s 改變 %n',   args:['我的變數', 1], idArgs:[0], idNs:['var'] }, // DATA_CHANGEVARIABLEBY

    /* 畫筆（擴充積木）：1～3 關畫正方形、正多邊形要用 */
    'pen.clear':        { cat:'pen',     shape:'stack', label:'筆跡全部清除' },                  // pen.clear
    'pen.down':         { cat:'pen',     shape:'stack', label:'下筆' },                          // pen.penDown
    'pen.up':           { cat:'pen',     shape:'stack', label:'停筆' },                          // pen.penUp
    'pen.color':        { cat:'pen',     shape:'stack', label:'筆跡顏色設為 %s', args:['紅'] },  // pen.setHue

    /* 函式積木（Scratch 的「函式積木」分類）：1～3 關的主角
       PROCEDURES_DEFINITION 是「定義 %1」，呼叫時就是積木自己的名字。
       參數支援 0～2 個。真正的 Scratch 要幾個都行，兩個已經夠課程用
       （「畫圖形 (邊數) (邊長)」同時決定形狀與大小）。 */
    // idArgs 標出「這一格是學生自己取的名字」，判定時只看定義與呼叫有沒有對上，
    // 不要求跟參考答案同名（詳見下面 canon()）。廣播積木加進來時也要標。
    'my.define':        { cat:'my',      shape:'c',     label:'定義 %s',       args:['畫正方形'], idArgs:[0], idNs:['proc'] },
    // 積木名和「參數名」都由學生自己取（Scratch 就是這樣），所以兩格都是 idArgs
    'my.definep':       { cat:'my',      shape:'c',     label:'定義 %s (%s)',  args:['畫正方形', '邊長'], idArgs:[0, 1], idNs:['proc', 'param'] },
    // 兩個參數（Scratch 的自訂積木要幾個參數都行；這裡做到兩個，
    // 因為課程用得到「畫圖形 (邊數) (邊長)」這種同時決定形狀與大小的積木）
    'my.definep2':      { cat:'my',      shape:'c',     label:'定義 %s (%s) (%s)', args:['畫圖形', 'N', '邊長'], idArgs:[0, 1, 2], idNs:['proc', 'param', 'param'] },
    'my.call':          { cat:'my',      shape:'stack', label:'%s',            args:['畫正方形'], idArgs:[0], idNs:['proc'] },
    // 呼叫時那一格可以填數字，也可以塞一顆橢圓積木（變數或參數）
    'my.callp':         { cat:'my',      shape:'stack', label:'%s %n',         args:['畫正方形', 50], idArgs:[0], idNs:['proc'] },
    'my.callp2':        { cat:'my',      shape:'stack', label:'%s %n %n',      args:['畫圖形', 4, 30], idArgs:[0], idNs:['proc'] },

    /* ===== 橢圓形的回報值積木 =====
       這幾塊可以被拖進別的積木的空格裡，就像真的 Scratch 一樣。

       ★ 為什麼值得做，而不是繼續用「移動 (邊長) 點」這種一體成形的假積木：
         在 Scratch 裡「移動 (邊長) 點」是**兩塊**—— 標準的「移動 ( ) 點」
         加上函式專用的參數「邊長」拖進去。做成一塊的話，學生在這裡
         按一下就完成，回到 Scratch 卻找不到那塊積木，也不知道
         「參數是可以拖進任何空格的東西」。那正是這一課的核心概念。

       ★ 顏色也照 Scratch 分：
         函式的參數是**函式積木的紅**，一般變數是**變數的橘**。
         兩者長得像但來源完全不同 —— 參數只在自己的定義裡有意義，
         變數則是整個程式共用。顏色是學生分辨這件事的第一個線索。 */
    'arg.param':        { cat:'my',       shape:'reporter', label:'%s', args:['邊長'],    idArgs:[0], idNs:['param'] }, // argument_reporter
    'data.var':         { cat:'data',     shape:'reporter', label:'%s', args:['我的變數'], idArgs:[0], idNs:['var'] },   // data_variable
    'op.div':           { cat:'operator', shape:'reporter', label:'%n / %n', args:[360, 4] },            // OPERATORS_DIVIDE

    /* 清單與判斷：5～10 關的排序、搜尋要用
       ★自訂 —— 這幾塊在 Scratch 裡是好幾塊積木組起來的（要用橢圓形的
       回報值積木塞進另一塊裡）。引擎還不支援巢狀的回報值，先做成單塊，
       名稱盡量沿用官方用詞（「清單 %1 的長度」「%2 的第 %1 項」）。
       等引擎補上回報值積木，這幾塊就該拆回真正的 Scratch 組合。 */
    'list.swap':        { cat:'list',    shape:'stack', label:'交換 原始資料 的第 %n 項和第 %n 項', args:[1, 2] }, // ★自訂
    'list.say':         { cat:'list',    shape:'stack', label:'說出 原始資料 的第 %n 項', args:[1] },              // ★自訂
    'list.setidx':      { cat:'list', tint:'data',    shape:'stack', label:'變數 %s 設為 %n',   args:['位置', 1], idArgs:[0], idNs:['var'] }, // DATA_SETVARIABLETO
    'list.changeidx':   { cat:'list', tint:'data',    shape:'stack', label:'變數 %s 改變 %n',   args:['位置', 1], idArgs:[0], idNs:['var'] }, // DATA_CHANGEVARIABLEBY
    'control.ifless':   { cat:'control', shape:'c',     label:'如果 原始資料 的第 %n 項 < 原始資料 的第 %n 項 那麼', args:[1, 2] }, // ★自訂
    'control.repeatlen':{ cat:'control', shape:'c',     label:'重複 清單 原始資料 的長度 次' },                     // ★自訂
    /* 二元搜尋（第 9 關）要的四塊。
       ★自訂 —— 在真的 Scratch 裡，「（開始＋結束）÷2 的整數部分」
       是「無條件捨去（( ) / ( )）」套「( ) + ( )」三塊橢圓積木疊起來的。
       引擎的巢狀回報值還只支援一層，硬拆出來學生會忙著卡積木，
       而這一關要學的是「每回合砍掉一半」——不是積木怎麼疊。
       ⚠️ 用詞照課本（開始位置／結束位置／二分位置），
          學生回課本第 208 頁要對得起來。 */
    'list.setlen':      { cat:'list', tint:'data',    shape:'stack', label:'變數 %s 設為 清單 已排序資料 的長度', args:['結束位置'], idArgs:[0], idNs:['var'] }, // ★自訂
    'list.setmid':      { cat:'list', tint:'data',    shape:'stack', label:'變數 位置 設為 無條件捨去 數值（（開始位置 + 結束位置）/ 2）' },                     // ★自訂
    'list.tolo':        { cat:'list', tint:'data',    shape:'stack', label:'變數 開始位置 設為 位置 ＋ 1' },                                            // ★自訂
    'list.tohi':        { cat:'list', tint:'data',    shape:'stack', label:'變數 結束位置 設為 位置 － 1' },                                            // ★自訂
    /* ⚠️ 寫法和範例檔對齊：範例是「如果 詢問的答案 > 第二分位置項」。
       「中間值 < 答案」和「答案 > 中間值」是同一件事，但學生回 Scratch
       是照著範例拼的 —— 兩邊長得一樣，他就不必在腦中翻一次。 */
    'control.ifmid':    { cat:'control', shape:'c2',    label:'如果 詢問的答案 > 已排序資料 的第 位置 項 那麼' },                            // ★自訂
    /* 第 9 關的停止條件與收尾（2026-08-17 依老師的範例檔 11502_單元九 改寫）。
       ★ 結構照範例：迴圈只負責砍一半，找到／沒有在**迴圈外**報告。
       ⚠️⚠️ 但收斂**不照**範例：範例是「開始位置 ← 位置」（不加減 1），
          配合「開始位置 = 位置」當停止條件 ——
          我把它接上範例檔自己那 50 筆資料跑過：
            50 個數字裡有 2 個找不到（第 25 項的 50、第 50 項的 100）。
          範圍縮到剩兩格時，(開始+結束)÷2 取整數永遠等於開始位置，
          於是停止條件立刻成立，**最後一項永遠輪不到被比較**。
          ⇒ 改成 ±1、停止條件用「開始位置 > 結束位置」。
            同一份資料重跑：50 個全部找得到，最多比 6 次（50 筆的上界就是 6）。
       ★ 老師 2026-08-17 知情並選擇這個版本，範例檔也會跟著改。 */
    'control.untilhalf':{ cat:'control', shape:'c',     label:'重複直到 開始位置 > 結束位置 或 詢問的答案 = 已排序資料 的第 位置 項' },         // ★自訂
    'control.iffoundmid':{cat:'control', shape:'c2',    label:'如果 詢問的答案 = 已排序資料 的第 位置 項 那麼' },                                // ★自訂
    'looks.saycomparemid':{cat:'looks',  shape:'stack', label:'說出「目前比對的數字是（已排序資料 的第 位置 項）」持續 0.5 秒' },                // ★自訂
    'looks.sayfoundmid':{ cat:'looks',   shape:'stack', label:'說出「找到了，位於第（位置）個數字」持續 2 秒' },                                    // ★自訂
    /* 第 10 關（搜尋法的程式應用，課本 6-3-3）要的四塊。
       ★ 這一關要補上第 8 關**故意留下**的那個洞：
         迴圈的停止條件其實有**兩個** —— 找到了，或位置已經超過資料量。
         只有一個的話，找不到時會一直往下讀空的項目。
         課本 p.215 的流程圖第一個判斷就是「位置大於原始資料數量？」。
       ⚠️ 詢問是真的 Scratch 積木（SENSING_ASKANDWAIT），用詞照官方。 */
    'sensing.ask':      { cat:'sensing', shape:'stack', label:'詢問 %s 並等待', args:['要搜尋的數字是？'] },                                   // SENSING_ASKANDWAIT
    'list.settarget':   { cat:'list', tint:'data',    shape:'stack', label:'變數 目標資料 設為 詢問的答案' },                                               // ★自訂
    /* ⚠️⚠️ 2026-08-17 依老師的範例檔（11502_單元八）改寫。
       原本寫「重複直到 找到目標 或 位置 > 長度」，而且把「說出找到了」
       放在迴圈**裡面** —— 那樣**找不到的時候什麼都不會說**。
       老師的做法（也是課本 p.215 的流程圖）是：
         迴圈只負責往下走，走完之後在**迴圈外**用「如果…否則」報告結果。
       ★ 條件的順序也照範例：先問「位置有沒有超過」，再問「是不是找到了」。
       ⚠️ 範例檔寫死「位置 > 50」，這裡用「數列的長度」——
          寫死的話資料筆數一改就壞，那不是要教給學生的習慣。 */
    'control.untilfound':{cat:'control', shape:'c',     label:'重複直到 位置 > 清單 原始資料 的長度 或 詢問的答案 = 原始資料 的第 位置 項' },              // ★自訂
    'control.ifover':   { cat:'control', shape:'c2',    label:'如果 位置 > 清單 原始資料 的長度 那麼' },                                                // ★自訂
    'looks.saycompare': { cat:'looks',   shape:'stack', label:'說出「目前比對的數字是（原始資料 的第 位置 項）」持續 0.5 秒' },                    // ★自訂
    'looks.saynone':    { cat:'looks',   shape:'stack', label:'說出「沒有符合的數字」持續 2 秒' },                                                      // ★自訂
    'control.iffound':  { cat:'control', shape:'c2',    label:'如果 原始資料 的第 位置 項 = 目標資料 那麼' },                                      // ★自訂
    'looks.sayfound':   { cat:'looks',   shape:'stack', label:'說出「找到了，位於第（位置）個數字」持續 2 秒' },                                        // ★自訂
    /* 第 6 關 選擇排序（課本 6-2-1、備課用書 p.198 的「找出最小值位置」副程式）。
       ★ 課本把「找最小值」單獨包成一個函式積木，理由寫在 p.198：
         那是每一回合都要做的同一件事 —— 正是副程式存在的意義。 */
    'control.ifsmaller':{ cat:'control', shape:'c',     label:'如果 原始資料 的第 資料位置 項 < 原始資料 的第 最小值位置 項 那麼' },                   // ★自訂
    'list.setmin':      { cat:'list', tint:'data',    shape:'stack', label:'變數 最小值位置 設為 資料位置' },                                               // ★自訂
    /* 第 7 關 插入排序（課本 6-2-2）。
       ★ 課本的規則：「遇到大於自己的元素就插入此元素之前；
         否則插入在已排序數列的最後一項」—— 所以停止條件有兩個，
         和第 10 關循序搜尋是同一個道理。 */
    'control.untilempty':{cat:'control', shape:'c',     label:'重複直到 原始資料 是空的' },                                                    // ★自訂
    'list.takenext':    { cat:'list',    shape:'stack', label:'取出 原始資料 的第 1 項當作 新牌（並從原始資料刪掉）' },                        // ★自訂
    /* ⚠️ 2026-08-17 依老師的範例檔（11502_單元七）改寫。
       原本用一塊「取出第 1 項當作新牌（並從原始資料刪掉）」把兩件事合成一塊，
       老師的做法是：**一路用「原始資料的第 1 項」比對，插入之後才刪掉它**。
       ⇒ 少了「新牌」這個中間變數，學生在真的 Scratch 裡也拼得出同一支程式。 */
    'control.untilspot':{ cat:'control', shape:'c',     label:'重複直到 已排序資料 的第 插入位置 項 > 原始資料 的第 1 項 或 插入位置 > 清單 已排序資料 的長度' }, // ★自訂
    'list.insertfirst': { cat:'list',    shape:'stack', label:'插入 原始資料 的第 1 項 到 已排序資料 的第 插入位置 項' },                          // ★自訂
    'list.delfirst':    { cat:'list',    shape:'stack', label:'刪除 原始資料 的第 1 項' },                                                     // ★自訂
    'looks.saytake':    { cat:'looks',   shape:'stack', label:'說出「目前取出的數字是（原始資料 的第 1 項）」持續 2 秒' },                     // ★自訂
    'list.insertcard':  { cat:'list',    shape:'stack', label:'把 新牌 插入 已排序資料 的第 插入位置 項' },                                        // ★自訂
    'control.until':    { cat:'control', shape:'c',     label:'重複直到 找到目標' },                           // ★自訂

    /* ===================================================================
       遊戲類的積木（第 4 關「小鳥吃蟲」起）
       -------------------------------------------------------------------
       ★ 為什麼一次加這麼多
         前三關是畫圖題，用到的都是動作與畫筆。第 4 關開始是遊戲：
         角色會隱藏、換造型、產生分身，還要判斷「碰到而且被按下」。
         這幾塊在第 6～10 關的排序與搜尋也躲不掉（如果…那麼、重複無限次、且），
         所以這是七關共同的地基，不是第 4 關專用。

       ⚠️ 模擬器（按綠旗會動的那個）**不會執行**這些積木。
         它是畫線用的，沒有角色、造型、分身、滑鼠事件的概念。
         第 4 關的拼圖只比對「結構對不對」——
         真的跑起來看，是「實作測試」那一步在 Scratch 裡做的事。
         ⇒ exec() 的 switch 遇到不認得的 id 就什麼都不做，
           所以不必為它們補執行邏輯，也不會壞掉。
       =================================================================== */

    /* ── 外觀 ───────────────────────────────────── */
    'looks.show':       { cat:'looks',   shape:'stack', label:'顯示' },                        // LOOKS_SHOW
    'looks.hide':       { cat:'looks',   shape:'stack', label:'隱藏' },                        // LOOKS_HIDE
    'looks.costume':    { cat:'looks',   shape:'stack', label:'造型換成 %s', args:['造型1'] }, // LOOKS_SWITCHCOSTUMETO

    /* ── 動作 ───────────────────────────────────── */
    /* ⚠️ Scratch 是一塊「定位到（隨機位置▾）」附下拉選單。
       引擎沒有下拉選單，所以拆成兩塊 —— 名稱照官方用詞，
       學生回 Scratch 找得到同一塊（只是要自己在下拉選單裡選）。 */
    'motion.gotorandom':{ cat:'motion',  shape:'stack', label:'定位到 隨機 位置' },            // MOTION_GOTO（隨機位置）
    'motion.gotomouse': { cat:'motion',  shape:'stack', label:'定位到 鼠標 位置' },            // MOTION_GOTO（鼠標）

    /* ── 控制 ───────────────────────────────────── */
    'control.forever':  { cat:'control', shape:'c',     label:'重複無限次' },                  // CONTROL_FOREVER
    /* 如果…那麼：條件那一格要塞得下一顆六角形的判斷積木
       （碰到顏色？／滑鼠鍵被按下？／兩個用「且」串起來）。 */
    'control.if':       { cat:'control', shape:'c',     label:'如果 %s 那麼', args:[''] },     // CONTROL_IF
    /* 如果…否則（雙向選擇結構）—— 課本明列的學習目標之一。
       ★ shape:'c2' 是**兩個**容器：children 是「那麼」，children2 是「否則」。
         引擎原本只支援一個容器，2026-08-11 為了這一塊改了九個地方
         （建節點／存檔／正規化／比對／畫面／摘除／差在哪／兩處 walk）。
       ⚠️ 比對一定要連「否則」那一格一起比。漏掉的話，
          學生把兩個造型放反（按下→站立、否則→彎腰）照樣判對 ——
          而那正是雙向選擇要他分清楚的事。 */
    'control.ifelse':   { cat:'control', shape:'c2',    label:'如果 %s 那麼', args:[''] },     // CONTROL_IF_ELSE
    'control.clone':    { cat:'control', shape:'stack', label:'建立 自己 的分身' },            // CONTROL_CREATECLONE
    'control.whenclone':{ cat:'control', shape:'hat',   label:'當分身產生' },                  // CONTROL_STARTASCLONE
    'control.delclone': { cat:'control', shape:'stack', label:'分身刪除' },                    // CONTROL_DELETETHISCLONE

    /* ── 偵測 ───────────────────────────────────── */
    /* ⚠️ Scratch 的判斷積木是**六角形**，而且不能打字進去。
       引擎目前只有橢圓形的回報值，所以先用 reporter ——
       形狀不一樣，但「可以拖進另一塊的空格裡」這個行為是對的。 */
    'sensing.touchcolor':{ cat:'sensing', shape:'reporter', label:'碰到顏色 %s？', args:['紅'] }, // SENSING_TOUCHINGCOLOR
    'sensing.mousedown': { cat:'sensing', shape:'reporter', label:'滑鼠鍵被按下？' },              // SENSING_MOUSEDOWN
    /* ★ 下面兩塊是「看起來也行，其實不對」的誘餌 ——
       課本備課用書把它們明列在「不須使用的積木」裡（p.157、p.158），
       因為學生真的會拿錯：
         碰到 蟲?      → 整隻鳥碰到就算吃到，翅膀擦過也算（要的是**嘴巴的顏色**）
         空白 鍵被按下? → 這一關是用滑鼠玩的
       ⚠️ 調色盤上沒有誘餌的話，「選對積木」就不是一個選擇，
          學生只是把唯一剩下的那塊拖進去。 */
    'sensing.touching':  { cat:'sensing', shape:'reporter', label:'碰到 %s？', args:['蟲'] },     // SENSING_TOUCHINGOBJECT
    'sensing.keydown':   { cat:'sensing', shape:'reporter', label:'%s 鍵被按下？', args:['空白'] },// SENSING_KEYPRESSED

    /* ── 運算 ───────────────────────────────────── */
    /* 「且」要能把兩顆判斷積木串起來 —— 這正是第 4 關（和邏輯實驗室）
       要學生看懂的東西：碰到蟲**而且**按下滑鼠，兩件事同時成立才算吃到。 */
    'op.and':           { cat:'operator', shape:'reporter', label:'%s 且 %s', args:['', ''] },  // OPERATORS_AND
    /* ★ 「或」也是課本點名的誘餌。兩塊長得幾乎一樣，差一個字，
       但拿錯的話：滑鼠一按就吃掉全場的蟲（沒碰到也算）。
       這一關要學生分的就是這個。 */
    'op.or':            { cat:'operator', shape:'reporter', label:'%s 或 %s', args:['', ''] },  // OPERATORS_OR

    /* ★ 2026-12-16 老師「一併調整」：第 6 關不再用合成積木，改成和 Scratch 一樣**一層一層嵌**。
       下面是真正的 Scratch 積木（文字照 scratch-l10n zh-tw）。
       ⚠️ 清單名稱那一格是下拉選單（listArgs），不是名字欄位 —— 判分照字面比。
       ⚠️ 判分（judge）本來就支援巢狀的橢圓積木（canon／eqOne 會一路比進去），
          後端 sim_judge 也是同一套，所以只要重匯出 blocks.judge.json，不必改 Colab。 */
    'op.gt':            { cat:'operator', shape:'reporter', label:'%s > %s', args:['', '50'] },    // OPERATORS_GT
    'op.lt':            { cat:'operator', shape:'reporter', label:'%s < %s', args:['', '50'] },    // OPERATORS_LT
    'op.eq':            { cat:'operator', shape:'reporter', label:'%s = %s', args:['', '50'] },    // OPERATORS_EQUALS
    'op.add':           { cat:'operator', shape:'reporter', label:'%n + %n', args:['', ''] },      // OPERATORS_ADD
    'op.sub':           { cat:'operator', shape:'reporter', label:'%n - %n', args:['', ''] },      // OPERATORS_SUBTRACT
    'op.mathop':        { cat:'operator', shape:'reporter', label:'%s 數值 %n', args:['絕對值', ''] },  // OPERATORS_MATHOP
    'op.join':          { cat:'operator', shape:'reporter', label:'字串組合 %s %s', args:['蘋果', '香蕉'] }, // OPERATORS_JOIN
    'sensing.answer':   { cat:'sensing',  shape:'reporter', label:'詢問的答案' },                   // SENSING_ANSWER
    'control.repeatuntil':{ cat:'control', shape:'c',     label:'重複直到 %s', args:[''] },          // CONTROL_REPEATUNTIL
    'list.item':        { cat:'list',     shape:'reporter', label:'%s 的第 %n 項', args:['原始資料', 1], listArgs:[0] },      // DATA_ITEMOFLIST
    'list.length':      { cat:'list',     shape:'reporter', label:'清單 %s 的長度', args:['原始資料'], listArgs:[0] },        // DATA_LENGTHOFLIST
    'list.contents':    { cat:'list',     shape:'reporter', label:'%s', args:['已排序資料'], listArgs:[0] },                  // data_listcontents
    'list.delete':      { cat:'list',     shape:'stack', label:'刪除 %s 的第 %n 項', args:['原始資料', 1], listArgs:[0] },     // DATA_DELETEOFLIST
    'list.insert':      { cat:'list',     shape:'stack', label:'插入 %s 到 %s 的第 %n 項', args:['thing', '已排序資料', 1], listArgs:[1] }, // DATA_INSERTATLIST
    'list.add':         { cat:'list',     shape:'stack', label:'添加 %s 到 %s', args:['thing', '已排序資料'], listArgs:[1] },  // DATA_ADDTOLIST
    'list.deleteall':   { cat:'list',     shape:'stack', label:'刪除 %s 的所有項目', args:['已排序資料'], listArgs:[0] },      // DATA_DELETEALLOFLIST
    /* 上學期（11501）拼圖用的（2026-12-24 新制試做）。文字照 scratch-l10n zh-tw */
    'list.replace':     { cat:'list',     shape:'stack', label:'替換 %s 的第 %n 項為 %s', args:['原始資料', 1, 'thing'], listArgs:[0] },   // DATA_REPLACEITEMOFLIST
    'list.contains':    { cat:'list',     shape:'reporter', label:'清單 %s 包含 %s？', args:['原始資料', 'thing'], listArgs:[0] },          // DATA_LISTCONTAINSITEM
    'list.indexof':     { cat:'list',     shape:'reporter', label:'%s 在 %s 裡的項目編號', args:['thing', '原始資料'], listArgs:[1] },      // DATA_ITEMNUMOFLIST
    'op.random':        { cat:'operator', shape:'reporter', label:'隨機取數 %n 到 %n', args:[1, 10] },                                      // OPERATORS_RANDOM
    'op.mul':           { cat:'operator', shape:'reporter', label:'%n * %n', args:['', ''] },                                               // OPERATORS_MULTIPLY
    'music.note':       { cat:'sound',    shape:'stack', label:'演奏音階 %n %n 拍', args:[60, 0.5] },                                       // music.playNoteForBeats
    'motion.pointto':   { cat:'motion',   shape:'stack', label:'面朝 %s 向', args:['鼠標'] },                                               // MOTION_POINTTOWARDS
    'motion.gotosprite':{ cat:'motion',   shape:'stack', label:'定位到 %s 位置', args:['鼠標'] }                                            // MOTION_GOTO（某個角色）
  };

  /* ===== 小工具 ===== */
  /* ===== 下拉選單與六角形（2026-12-14 下學期全面升級）=====
     ★ Scratch 這幾格是下拉選單，不能亂打字 —— 打成「紅色」「space」，程式就默默失效，畫面上看不出來。
     ★ 會回答「是／不是」的判斷積木在 Scratch 是**六角形**，放判斷的空格也是六角形：
       形狀本身就在說「這一格只能放判斷」。原本用橢圓代替，學生分不出「數字」和「判斷」。
     ⚠️ 只改「怎麼畫、怎麼選」：存起來的值還是同一個字串，判定（judge）完全不受影響。 */
  /* ★ 2026-12-16 第 6 關「合成積木」的畫法照 Scratch 一層包一層：
       ⟨…⟩ 綠色六角形（判斷）　⦅l…⦆ 清單積木橢圓　⦅v…⦆ 變數橢圓　⦅s…⦆ 偵測橢圓（詢問的答案）
       ⦅o…⦆ 運算橢圓　⦅j…⦆ 字串組合　⦅t…⦆ 白色的值　⟦l…⟧／⟦v…⟧／⟦o…⟧ 下拉選單　⁅…⁆ 藏起來的字
     ⚠️ 拿掉這些記號後必須和 label 一字不差（測試會檢查）—— 畫面上讀到的字、虛擬碼、判分都不受影響。
     ⚠️ 這裡只管「長什麼樣」；學生拼的仍是一整塊（拼圖的鷹架設計，判分也靠它）。 */
  var LOOKS = {
    'control.untilfound': '重複直到 ⟨⟨⦅v位置⦆ > ⦅l清單 ⟦l原始資料⟧ 的長度⦆⟩ 或 ⟨⦅s詢問的答案⦆ = ⦅l⟦l原始資料⟧ 的第 ⦅v位置⦆ 項⦆⟩⟩',
    'control.ifover':     '如果 ⟨⦅v位置⦆ > ⦅l清單 ⟦l原始資料⟧ 的長度⦆⟩ 那麼',
    'control.untilhalf':  '重複直到 ⟨⟨⦅v開始位置⦆ > ⦅v結束位置⦆⟩ 或 ⟨⦅s詢問的答案⦆ = ⦅l⟦l已排序資料⟧ 的第 ⦅v位置⦆ 項⦆⟩⟩',
    'control.ifmid':      '如果 ⟨⦅s詢問的答案⦆ > ⦅l⟦l已排序資料⟧ 的第 ⦅v位置⦆ 項⦆⟩ 那麼',
    'control.iffoundmid': '如果 ⟨⦅s詢問的答案⦆ = ⦅l⟦l已排序資料⟧ 的第 ⦅v位置⦆ 項⦆⟩ 那麼',
    'control.iffound':    '如果 ⟨⦅l⟦l原始資料⟧ 的第 ⦅v位置⦆ 項⦆ = ⦅v目標資料⦆⟩ 那麼',
    'control.ifsmaller':  '如果 ⟨⦅l⟦l原始資料⟧ 的第 ⦅v資料位置⦆ 項⦆ < ⦅l⟦l原始資料⟧ 的第 ⦅v最小值位置⦆ 項⦆⟩ 那麼',
    'control.ifless':     '如果 ⟨⦅l⟦l原始資料⟧ 的第 %n 項⦆ < ⦅l⟦l原始資料⟧ 的第 %n 項⦆⟩ 那麼',
    'control.untilspot':  '重複直到 ⟨⟨⦅l⟦l已排序資料⟧ 的第 ⦅v插入位置⦆ 項⦆ > ⦅l⟦l原始資料⟧ 的第 ⦅t1⦆ 項⦆⟩ 或 ⟨⦅v插入位置⦆ > ⦅l清單 ⟦l已排序資料⟧ 的長度⦆⟩⟩',
    'control.repeatlen':  '重複 ⦅l清單 ⟦l原始資料⟧ 的長度⦆ 次',
    'list.setlen':        '變數 %s 設為 ⦅l清單 ⟦l已排序資料⟧ 的長度⦆',
    'list.setmid':        '變數 ⟦v位置⟧ 設為 ⦅o⟦o無條件捨去⟧ 數值⁅（⁆⦅o⁅（⁆⦅o⦅v開始位置⦆ + ⦅v結束位置⦆⦆⁅）⁆/ ⦅t2⦆⦆⁅）⁆⦆',
    'list.tolo':          '變數 ⟦v開始位置⟧ 設為 ⦅o⦅v位置⦆ ＋ ⦅t1⦆⦆',
    'list.tohi':          '變數 ⟦v結束位置⟧ 設為 ⦅o⦅v位置⦆ － ⦅t1⦆⦆',
    'list.settarget':     '變數 ⟦v目標資料⟧ 設為 ⦅s詢問的答案⦆',
    'list.setmin':        '變數 ⟦v最小值位置⟧ 設為 ⦅v資料位置⦆',
    'list.insertfirst':   '插入 ⦅l⟦l原始資料⟧ 的第 ⦅t1⦆ 項⦆ 到 ⟦l已排序資料⟧ 的第 ⦅v插入位置⦆ 項',
    'list.delfirst':      '刪除 ⟦l原始資料⟧ 的第 ⦅t1⦆ 項',
    'list.say':           '說出 ⦅l⟦l原始資料⟧ 的第 %n 項⦆',
    'looks.saycompare':   '說出⁅「⁆⦅j⦅t目前比對的數字是⦆⁅（⁆⦅l⟦l原始資料⟧ 的第 ⦅v位置⦆ 項⦆⁅）⁆⦆⁅」⁆持續 ⦅t0.5⦆ 秒',
    'looks.saycomparemid':'說出⁅「⁆⦅j⦅t目前比對的數字是⦆⁅（⁆⦅l⟦l已排序資料⟧ 的第 ⦅v位置⦆ 項⦆⁅）⁆⦆⁅」⁆持續 ⦅t0.5⦆ 秒',
    'looks.sayfound':     '說出⁅「⁆⦅j⦅t找到了，位於第⦆⁅（⁆⦅j⦅v位置⦆⁅）⁆⦅t個數字⦆⦆⦆⁅」⁆持續 ⦅t2⦆ 秒',
    'looks.sayfoundmid':  '說出⁅「⁆⦅j⦅t找到了，位於第⦆⁅（⁆⦅j⦅v位置⦆⁅）⁆⦅t個數字⦆⦆⦆⁅」⁆持續 ⦅t2⦆ 秒',
    'looks.saynone':      '說出⁅「⁆⦅t沒有符合的數字⦆⁅」⁆持續 ⦅t2⦆ 秒',
    'looks.saytake':      '說出⁅「⁆⦅j⦅t目前取出的數字是⦆⁅（⁆⦅l⟦l原始資料⟧ 的第 ⦅t1⦆ 項⦆⁅）⁆⦆⁅」⁆持續 ⦅t2⦆ 秒'
  };
  Object.keys(LOOKS).forEach(function (k) { if (DEFS[k]) DEFS[k].look = LOOKS[k]; });
  /** 拿掉畫法記號（測試用：要和 label 一字不差） */
  function lookText(look) { return String(look).replace(/[⟨⟩⦆⟧⁅⁆]/g, '').replace(/⦅[lvsojt]|⟦[lvo]/g, ''); }

  var MENUS = {
    'pen.color':          { 0: ['紅', '橘', '藍', '綠', '黃', '紫', '黑'] },
    'sensing.touchcolor': { 0: ['紅', '橘', '藍', '綠', '黃', '紫', '黑'] },
    'sensing.keydown':    { 0: ['空白', '上', '下', '左', '右'] },
    'sensing.touching':   { 0: ['蟲', '小鳥', '滑鼠', '邊緣'] },
    'sound.play':         { 0: ['喵'] },
    'looks.costume':      { 0: ['造型1', '造型2'] },
    'op.mathop':          { 0: ['絕對值', '無條件捨去', '無條件進位', '平方根'] }
  };
  var BOOL = { 'list.contains': 1, 'sensing.touchcolor': 1, 'sensing.mousedown': 1, 'sensing.touching': 1,
               'sensing.keydown': 1, 'op.and': 1, 'op.or': 1, 'op.gt': 1, 'op.lt': 1, 'op.eq': 1 };
  var BOOL_ARGS = { 'control.if': [0], 'control.ifelse': [0], 'control.repeatuntil': [0], 'op.and': [0, 1], 'op.or': [0, 1] };

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }
  function uid() { return 'b' + Math.random().toString(36).slice(2, 9); }

  /**
   * 空格的寬度照內容長度算。
   *
   * ★ 為什麼不用固定寬度
   *   原本一律 42px。「-140」「0.2」「200」都塞不下 ——
   *   數字被切掉一半，而學生看到的是「我打的東西不見了」，
   *   他會以為自己打錯，然後刪掉重打一次。
   *   組合區右邊本來就空著一大片，沒有理由省那幾十像素。
   *
   * ★ 為什麼不乾脆全部放大
   *   積木要看得出長短。「移動 10 點」和「定位到 x:-140 y:-20」
   *   一樣寬的話，整段程式會變成一排一模一樣的長條，
   *   而 Scratch 的積木本來就是靠形狀和長度在幫人記路。
   *   ⇒ 短的維持小巧，長的才長出來。
   *
   * ⚠️ 上限要留：貼進一長串文字時，積木不可以被撐到跑出畫面。
   */
  function fitIn(input, inRep) {
    if (!input) return;
    var big = /(^| )s( |$)/.test(input.className);
    /* 中文字比數字寬（2026-12-24：「定義 畫正方形」的最後一個字被切掉一半） */
    var n = 0; String(input.value == null ? '' : input.value).split('').forEach(function (c) { n += c.charCodeAt(0) > 255 ? 1.6 : 1; });
    /* 橢圓（回報值）裡的空格用小一號 —— 它本來就該比一般積木秀氣。 */
    /* ★ 2026-12-16 空格縮小一點（Scratch 空的格子大約 40px）：第 6 關一層層嵌之後積木很長，格子太寬會擠到看不完 */
    var min = inRep ? (big ? 40 : 34) : (big ? 60 : 42);
    if (/bk-callname/.test(input.className)) {          // 名字（呼叫積木、變數橢圓）就是字：照字的寬度
      var w = 0; String(input.value || '').split('').forEach(function (c) { w += c.charCodeAt(0) > 255 ? 12.5 : 7.5; });
      input.style.width = Math.max(20, Math.ceil(w) + 8) + 'px';
      return;
    }
    var max = inRep ? (big ? 150 : 84) : (big ? 190 : 96);
    /* 12px 的字大約 8px 寬（數字比中文窄），再加左右內距。 */
    input.style.width = Math.max(min, Math.min(max, Math.ceil(n * 8) + 24)) + 'px';
  }

  /* 哪些積木是「定義」。散在五、六個地方各寫一次 id 比對，
     以後新增一種定義積木就一定會漏掉其中一處（而且不會報錯，
     只會變成「那塊積木放進函式區卻不被當成定義」）。集中在這裡。 */
  /* 定義／呼叫積木，以及它們各有幾個參數。
     數字＝參數個數，也就是「args 從第 1 格起有幾格是參數」。 */
  var DEFINE_IDS = { 'my.define': 0, 'my.definep': 1, 'my.definep2': 2 };
  var CALL_IDS   = { 'my.call': 0, 'my.callp': 1, 'my.callp2': 2 };
  function isDefine(id) { return Object.prototype.hasOwnProperty.call(DEFINE_IDS, id); }
  function isCall(id) { return Object.prototype.hasOwnProperty.call(CALL_IDS, id); }

  /* Scratch 的綠旗與紅色停止鈕。
     用 SVG 而不是 emoji：unicode 裡根本沒有「綠旗」這個字元
     （白旗、黑旗、格子旗都不是），而且 emoji 在不同系統長得不一樣。
     積木上的圖示應該到哪一台電腦都是同一面旗子。 */
  var FLAG_SVG =
    '<svg viewBox="0 0 32 32" width="15" height="15" aria-hidden="true" style="vertical-align:-2px">' +
    '<rect x="4" y="3" width="3" height="26" rx="1.5" fill="#4cbf56"/>' +
    '<path fill="#4cbf56" d="M8 4c6-3 12 3 19 0v12c-7 3-13-3-19 0z"/></svg>';
  var STOP_SVG =
    '<svg viewBox="0 0 32 32" width="15" height="15" aria-hidden="true" style="vertical-align:-2px">' +
    '<path fill="#ec5959" d="M10.5 3h11L29 10.5v11L21.5 29h-11L3 21.5v-11z"/></svg>';

  function svgSpan(svg) {
    var n = document.createElement('span');
    n.innerHTML = svg;
    n.style.cssText = 'display:inline-flex;align-items:center;margin:0 2px';
    return n;
  }

  /** 一次注入樣式（多個模擬器共用同一份） */
  /* ── 積木的外形（2026-12-28 老師：「繼續調整目前的積木，讓質感更好」）──
     照 Scratch（zelos）的曲線、縮成 0.75 倍：圓角、凸榫、帽子都是弧線，每一塊四周有 1px 深色邊線。
     ★ 只用 clip-path 的 polygon（曲線取點），不用 path()：path() 不能寫 calc(100% - …)，積木的寬度會隨字變。
     ★ 接點的位置、深度和以前一樣（左邊 9～36px、深 6px），所以吸附、間距都沒有變。
     每一塊畫兩層：底層是邊線的顏色（--d），上面一層往內縮 1px 是積木的顏色（--c）。 */
  var SHAPE = (function () {
    var N = function (v) { return Math.round(v * 100) / 100; };
    function bez(a, b, c, d, n) { var o = []; for (var i = 1; i <= n; i++) { var t = i / n, u = 1 - t; o.push([0, 1].map(function (k) { return u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]; })); } return o; }
    /* 凸榫的曲線：從 (9,0) 到 (36,0)，最深 6 */
    var TAB = [[9, 0]].concat(bez([9, 0], [10.5, 0], [11.25, .75], [12, 1.5], 4), [[15, 4.5]], bez([15, 4.5], [15.75, 5.25], [16.5, 6], [18, 6], 4),
      [[27, 6]], bez([27, 6], [28.5, 6], [29.25, 5.25], [30, 4.5], 4), [[33, 1.5]], bez([33, 1.5], [33.75, .75], [34.5, 0], [36, 0], 4));
    /* 缺角比凸榫淺 0.6：上一塊的凸榫會被蓋住一點點，任何縮放比例都不會漏出白線 */
    var NOTCH = TAB.map(function (q) { return [q[0], Math.max(0, q[1] - .6)]; });
    /* 折線往旁邊平移 w（w > 0 ＝ 往下、往內） */
    function off(L, w) {
      if (!w) return L;
      return L.map(function (q, i) { var a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.sqrt(dx * dx + dy * dy) || 1; return [q[0] - dy / m * w, q[1] + dx / m * w]; });
    }
    var X = function (v) { return N(v) + 'px'; }, XR = function (v) { return 'calc(100% - ' + N(v) + 'px)'; };
    function arc(r, w, n) { var o = []; for (var i = 0; i <= n; i++) { var t = Math.PI / 2 * i / n; o.push([r - (r - w) * Math.cos(t), r - (r - w) * Math.sin(t)]); } return o; }   // 左上角：由左往上
    /* 下緣的凸榫，由右往左；up ＝ 兩邊的底線在哪個高度 */
    function tabUp(b, up) {
      var L = off(TAB, -b).slice().reverse().map(function (q) { return [X(q[0]), XR(6 - q[1])]; });
      return up === 6 ? L : [['36px', XR(up)]].concat(L, [['9px', XR(up)]]);
    }
    /**
     * o.top：notch 缺角｜hat 帽子｜round 大圓角（定義）；o.bottom：tab 凸榫｜flat 平的；o.w：往內縮多少；
     * o.open：下緣不縮（下面還有接積木時，邊線由下一塊畫就好，不然會變成兩條）；o.wide：右邊不切（C 型：嘴巴裡的積木會往右凸出去）
     */
    function poly(o) {
      var w = o.w || 0, r = o.top === 'round' ? 14 : 4, y0 = o.top === 'hat' ? 14 : 0, P = [], wb = o.open ? 0 : w;
      if (o.top === 'hat') P = off([[0, 14]].concat(bez([0, 14], [18.75, -4.6], [53.25, -4.6], [72, 14], 14)), w).map(function (q, i) { return [X(Math.max(w, q[0])), X(q[1])]; });
      else {
        P = arc(r, w, r > 4 ? 7 : 4).map(function (q) { return [X(q[0]), X(q[1])]; });
        if (o.top === 'notch') off(NOTCH, w).forEach(function (q) { P.push([X(q[0]), X(q[1])]); });
      }
      arc(r, w, r > 4 ? 7 : 4).reverse().forEach(function (q) { P.push([XR(q[0]), X(y0 + q[1])]); });
      if (o.wide) P.push(['100%', '16px'], ['9999px', '16px'], ['9999px', XR(12)], ['100%', XR(12)]);
      var up = o.bottom === 'tab' ? (o.open ? 5 : 6) : 0;                          // 平的下緣在凸榫上面 6px；下面還有積木時多留 1px 給它蓋住，縮放時才不會有細縫
      var br = arc(4, w, 4).map(function (q) { return [q[0], wb ? q[1] : q[1] - w]; });
      br.forEach(function (q) { P.push([XR(q[0]), XR(Math.max(0, q[1]) + up)]); });
      if (o.bottom === 'tab') P = P.concat(tabUp(wb, up));
      br.reverse().forEach(function (q) { P.push([X(q[0]), XR(Math.max(0, q[1]) + up)]); });
      return 'polygon(' + P.map(function (q) { return q[0] + ' ' + q[1]; }).join(',') + ')';
    }
    /* 嘴巴上緣的凸榫：自己一小塊（左上角是凸榫的起點） */
    function lip(w) { return 'polygon(' + [[0, 0]].concat(off(TAB, -w).map(function (q) { return [q[0] - 9, Math.max(0, q[1])]; }), [[27, 0]]).map(function (q) { return X(q[0]) + ' ' + X(q[1]); }).join(',') + ')'; }
    /* ── 下學期互動裡的積木（editlab、paramlab、anglelab：只看不拖）用同一套外形 ──
       那三支的 C 型是三片拼起來的：上臂 ctop、左邊一條 mouth、下臂 cfoot。P ＝ 各自的 class 字首。 */
    function str(L) { return 'polygon(' + L.map(function (q) { return q[0] + ' ' + q[1]; }).join(',') + ')'; }
    function ctop(w) {
      var L = arc(4, w, 4).map(function (q) { return [X(q[0]), X(q[1])]; }).concat(off(NOTCH, w).map(function (q) { return [X(q[0]), X(q[1])]; }), arc(4, w, 4).reverse().map(function (q) { return [XR(q[0]), X(q[1])]; }));
      return str(L.concat([[XR(w), XR(w)], ['16px', XR(w)], ['16px', '100%'], [X(w), '100%']]));
    }
    function cfoot(w, open) {
      var b = open ? 0 : w, c = arc(4, w, 4).map(function (q) { return [q[0], b ? q[1] : q[1] - w]; }), up = open ? 5 : 6;
      return str([[X(w), '0px'], ['16px', '0px'], ['16px', X(w)], [XR(w), X(w)]].concat(c.map(function (q) { return [XR(q[0]), XR(q[1] + up)]; }),
        tabUp(b, up), c.slice().reverse().map(function (q) { return [X(q[0]), XR(q[1] + up)]; })));
    }
    function labCss(P) {
      var ln = '.' + P + '-ln', cb = '.' + P + '-cb', mo = '.' + P + '-mouth', st = '.' + P + '-stack', nx = function (x) { return x + ':has(+ ' + ln + '),' + x + ':has(+ ' + cb + ')'; };
      var both = function (sel, o, extra) { var q = JSON.parse(JSON.stringify(o)); q.w = 1; return sel + '{clip-path:' + poly(o) + '}' + sel.split(',').map(function (x) { return x + '::before'; }).join(',') + '{clip-path:' + poly(q) + '}'; };
      return [
        ln + '{position:relative;font-weight:500}',
        ln + '::before{content:"";position:absolute;left:0;top:0;right:0;bottom:0;background:var(--c);z-index:-1;pointer-events:none}',
        both(ln, { top: 'notch', bottom: 'tab' }), both(nx(ln), { top: 'notch', bottom: 'tab', open: 1 }),
        ln + '.hat{min-width:86px}' + both(ln + '.hat', { top: 'hat', bottom: 'tab' }), both(nx(ln + '.hat'), { top: 'hat', bottom: 'tab', open: 1 }),
        ln + '.ctop' + ln + '{clip-path:' + ctop(0) + '}' + ln + '.ctop' + ln + '::before{clip-path:' + ctop(1) + '}',
        ln + '.cfoot' + ln + '{clip-path:' + cfoot(0) + ';z-index:-1}' + ln + '.cfoot' + ln + '::before{clip-path:' + cfoot(1) + '}',
        nx(cb).split(',').map(function (x) { return x + '>' + ln + '.cfoot' + ln; }).join(',') + '{clip-path:' + cfoot(0, 1) + '}',
        nx(cb).split(',').map(function (x) { return x + '>' + ln + '.cfoot' + ln + '::before'; }).join(',') + '{clip-path:' + cfoot(1, 1) + '}',
        cb + '{position:relative;isolation:isolate;filter:none}',
        mo + '{position:relative;margin:-1px 0 -7px}',
        mo + '::before{content:"";position:absolute;left:9px;top:0;width:27px;height:6px;background:var(--c);clip-path:' + lip(0) + '}',
        mo + '::after{content:"";position:absolute;left:-16px;top:0;bottom:0;width:1px;background:var(--d)}'
      ].join('');
    }
    /* 一塊積木的顏色：底層邊線、上層積木色 */
    function skin(c) { var d = ''; Object.keys(CATS).forEach(function (k) { if (CATS[k].color === c) d = CATS[k].dark; }); d = d || c; return '--c:' + c + ';--d:' + d + ';background:' + d; }
    return { poly: poly, lip: lip, labCss: labCss, skin: skin };
  })();

  function ensureStyle() {
    if (document.getElementById('blocks-style')) return;
    var s = el('style');
    s.id = 'blocks-style';
    s.textContent = [
      /* ★ 積木形狀：用 clip-path 切出上凹下凸的榫頭。
         這是「像不像 Scratch」最關鍵的一件事 —— 圓角方塊排在一起
         看起來只是清單，有榫頭才看得出「它們是接在一起的」。
         盒子底部多留 4px 給凸榫，所以堆疊時不留任何縫隙。 */
      ':root{--bk-notch:6px}',
      /* ★ 2026-12-16 老師：「為什麼都要延伸到底？」—— Scratch 的積木是**照自己的字有多長就多寬**，
         一疊裡長短不齊。原本 display:block 會撐滿整個容器，看起來像一排色帶。 */
      '.bk{position:relative;display:block;width:max-content;min-width:48px;box-sizing:border-box;color:#fff;font-weight:500;',
      '    font-family:"Helvetica Neue",Helvetica,"Noto Sans TC","Microsoft JhengHei",sans-serif;',
      '    font-size:13px;line-height:1.25;padding:8px 12px 12px;margin:0;cursor:grab;',
      '    background:var(--d);user-select:none;touch-action:none;white-space:nowrap;clip-path:' + SHAPE.poly({ top: 'notch', bottom: 'tab' }) + '}',
      '.bk:not(.bk-def)::before{content:"";position:absolute;left:0;top:0;right:0;bottom:0;background:var(--c);pointer-events:none;z-index:-1;clip-path:' + SHAPE.poly({ top: 'notch', bottom: 'tab', w: 1 }) + '}',
      '.bk:not(.bk-def):has(+ .bk-drop + .bk){clip-path:' + SHAPE.poly({ top: 'notch', bottom: 'tab', open: 1 }) + '}',
      '.bk:not(.bk-def):has(+ .bk-drop + .bk)::before{clip-path:' + SHAPE.poly({ top: 'notch', bottom: 'tab', w: 1, open: 1 }) + '}',
      /* ★ 2026-12-16 對照 Scratch（Blockly zelos 渲染器）：下一塊往上疊 6px，上一塊的凸榫剛好填進下一塊的凹槽 */
      '.bk + .bk-drop + .bk{margin-top:-6px}',
      /* 帽子積木：上緣是圓弧，沒有凹槽 */
      '.bk.hat{padding-top:20px;clip-path:' + SHAPE.poly({ top: 'hat', bottom: 'tab' }) + '}',
      '.bk.hat::before{clip-path:' + SHAPE.poly({ top: 'hat', bottom: 'tab', w: 1 }) + ' !important}',
      '.bk.hat.hat:has(+ .bk-drop + .bk){clip-path:' + SHAPE.poly({ top: 'hat', bottom: 'tab', open: 1 }) + '}',
      '.bk.hat.hat:has(+ .bk-drop + .bk)::before{clip-path:' + SHAPE.poly({ top: 'hat', bottom: 'tab', w: 1, open: 1 }) + ' !important}',
      '.bk-row{display:flex;align-items:center;flex-wrap:wrap;gap:2px}',
      '.bk-ghost{position:fixed;z-index:9999;pointer-events:none;opacity:1;',
      '          filter:drop-shadow(0 1px 1px rgba(15,23,42,.25)) drop-shadow(0 8px 12px rgba(15,23,42,.28))}',
      /* 參數欄位：Scratch 是白色圓角膠囊 */
      /* ★ 空格的寬度是**照內容算**的（見 fitIn()），這裡只給預設值。
         ⚠️ 原本固定 42px：「-140」「0.2」「200」都塞不下，
            數字被切掉一半，學生會以為自己打錯。
            而組合區右邊本來就空著一大片 —— 沒有理由省那幾十像素。 */
      '.bk-in{width:42px;border:0;border-radius:12px;padding:3px 8px;margin:0 3px;',
      '       font:inherit;font-size:12px;font-weight:500;color:#575e75;text-align:center;',
      '       background:#fff;outline:0;box-shadow:0 0 0 1px var(--d,transparent)}',
      '.bk-in.s{width:82px}',
      /* 數字框的上下小箭頭吃掉一半空間，而且點下去很容易誤改數值 —— 拿掉。
         學生要改數字用打的就好。 */
      '.bk-in[type=number]{-moz-appearance:textfield;appearance:textfield}',
      '.bk-in[type=number]::-webkit-outer-spin-button,',
      '.bk-in[type=number]::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}',
      /* ★ 橢圓形的回報值積木（Scratch 的圓角膠囊） */
      '.bk-rep{display:inline-flex;align-items:center;gap:3px;background:var(--c);',
      '        color:#fff;border-radius:999px;padding:2px 4px;margin:0 3px;font-size:12px;',
      '        font-weight:500;line-height:1.6;box-shadow:inset 0 0 0 1px var(--d,rgba(0,0,0,.15));',
      '        cursor:grab;white-space:nowrap}',
      '.bk-rep .bk-in{width:38px;margin:0 1px;font-size:11px;padding:1px 6px}',
      '.bk-rep .bk-in.s{width:64px}',
      '.bk-rep>span{padding:0 4px}',
      '.bk-rep{font-family:"Helvetica Neue",Helvetica,"Noto Sans TC","Microsoft JhengHei",sans-serif;user-select:none;touch-action:none}',
      '.bk-rep>.bk-tok-ans{background:none;box-shadow:none;margin:0;padding:1px 5px}',      // 「詢問的答案」本身就是橢圓，裡面不用再一圈
      '.bk-name{padding:2px 5px;line-height:1.3;min-width:1em;text-align:center}',
      /* 空格（可以填數字，也可以塞一顆橢圓積木進來） */
      '.bk-hole{display:inline-flex;align-items:center;border-radius:999px}',
      /* 拖橢圓、六角形的時候：放得進去的格子亮起來，要放的那一格黃色 */
      'body.bk-rep-drag .bk-script .bk-hole.bk-ok:not(.bk-hole-b)>.bk-in{box-shadow:0 0 0 2px rgba(255,255,255,.85)}',
      'body.bk-rep-drag .bk-script .bk-hole.bk-ok>.bk-hb{background:rgba(255,255,255,.55)}',
      'body.bk-rep-drag .bk-script .bk-hole.bk-ok.on>.bk-in{background:#fff3a3;box-shadow:0 0 0 3px #ffd400}',
      'body.bk-rep-drag .bk-script .bk-hole.bk-ok.on>.bk-hb{background:#ffd400}',
      'body.bk-rep-drag .bk-script .bk-hole.bk-ok.on>.bk-rep{filter:brightness(1.12) saturate(1.1);--d:#ffd400 !important;box-shadow:inset 0 0 0 2px #ffd400}',
      '.bk-seg-r{min-width:0}',

      '.bk-in:focus{box-shadow:0 0 0 2px rgba(0,0,0,.25)}',

      /* ★ C 型積木：左側直條 ＋ 上下臂，中間的嘴巴露出程式區底色 */
      /* ★ 2026-12-24 老師：「函式積木接重複，無法完全吻合」⇒ C 型積木原本上緣是平的、沒有凹槽。
         ⚠️ 不能像一般積木整塊裁切：嘴巴裡比較長的積木會往右凸出去。
            這裡只挖掉上緣那一個凹槽，其他地方往外多留（框紅、選取的外框才看得到）。 */
      '.bk-c{padding-bottom:0;padding-right:0;clip-path:' + SHAPE.poly({ top: 'notch', bottom: 'tab', wide: 1 }) + '}',
      '.bk-c.bk-c:not(.bk-def):has(+ .bk-drop + .bk){clip-path:' + SHAPE.poly({ top: 'notch', bottom: 'tab', wide: 1, open: 1 }) + '}',
      '.bk-c.bk-cap{clip-path:' + SHAPE.poly({ top: 'notch', bottom: 'flat', wide: 1 }) + '}',
      /* 右邊不留邊：Scratch 的「嘴巴」右側是開口的，不是一圈框 */
      '.bk-c>.bk-row{padding-bottom:4px;padding-right:12px;position:relative}',
      /* 嘴巴上緣的凸榫（扣進裡面第一塊的缺角）：底層邊線、上層積木色 */
      '.bk-c:not(.bk-def)>.bk-row::before,.bk-c:not(.bk-def)>.bk-row::after,.bk-else::before,.bk-else::after{content:"";position:absolute;left:13px;top:100%;width:27px;height:6px;pointer-events:none;',
      '  background:var(--d);clip-path:' + SHAPE.lip(0) + '}',
      '.bk-c:not(.bk-def)>.bk-row::after,.bk-else::after{background:var(--c);clip-path:' + SHAPE.lip(1) + '}',
      '.bk-c:not(.bk-def)>.bk-row:has(+ .bk-slot.bk-has)::after,.bk-else:has(+ .bk-slot.bk-has)::after{clip-path:' + SHAPE.lip(0) + '}',
      '.bk-c>.bk-else{padding-left:0;padding-right:12px}',
      '.bk-c.bk-def{background:transparent;padding:0;border-radius:0;clip-path:none}',
      '.bk-def>.bk-row{position:relative;background:var(--d);padding:18px 12px 10px;clip-path:' + SHAPE.poly({ top: 'round', bottom: 'tab' }) + '}',
      '.bk-def>.bk-row::before{content:"";position:absolute;left:0;top:0;right:0;bottom:0;background:var(--c);pointer-events:none;z-index:-1;clip-path:' + SHAPE.poly({ top: 'round', bottom: 'tab', w: 1 }) + '}',
      '.bk-def>.bk-row:has(+ .bk-slot.bk-has){clip-path:' + SHAPE.poly({ top: 'round', bottom: 'tab', open: 1 }) + '}',
      '.bk-def>.bk-row:has(+ .bk-slot.bk-has)::before{clip-path:' + SHAPE.poly({ top: 'round', bottom: 'tab', w: 1, open: 1 }) + '}',
      '.bk-def>.bk-slot,.bk-def>.bk-slot.bk-has{margin:0;background:none;box-shadow:none;min-height:6px}',
      '.bk-def>.bk-slot>.bk-drop:first-child + .bk,.bk-def>.bk-slot>.bk-drop:first-child>.bk-shadow{margin-top:-6px}',   // 第一塊也要往上扣進「定義」的凸榫
      '.bk-def>.bk-foot{display:none}',
      '.bk.bk-cap:not(.bk-c){padding-bottom:8px;clip-path:' + SHAPE.poly({ top: 'notch', bottom: 'flat' }) + '}',
      '.bk.bk-cap::before{clip-path:' + SHAPE.poly({ top: 'notch', bottom: 'flat', w: 1 }) + ' !important}',
      '.bk-cap>.bk-foot{height:12px}',
      /* C 型積木的寬度只看上面那一條（和 Scratch 一樣），裡面包的積木比較長就往右凸出去 ——
         contain:inline-size 讓「嘴巴」裡的積木不會把整塊 C 型積木撐寬。 */
      '.bk-slot{min-height:24px;margin:0 0 0 4px;padding:0;contain:inline-size;',
      '         background:var(--bk-canvas);border-radius:4px 0 0 4px;box-shadow:inset 1px 1px 0 var(--d),inset 0 -1px 0 var(--d)}',
      /* 裡面有積木：下臂往上靠 6px（最後一塊的凸榫扣進下臂）。左邊墊一條同色的底，積木的圓角才不會露白；上下兩條邊線露在積木沒蓋到的地方 */
      '.bk-slot.bk-has{margin-bottom:-6px;border-radius:0;box-shadow:none;',
      '  background:linear-gradient(var(--c),var(--c)) 0 0/4px 100% no-repeat,linear-gradient(var(--d),var(--d)) 0 0/100% 1px no-repeat,',
      '             linear-gradient(var(--d),var(--d)) 0 calc(100% - 6.8px)/100% 1px no-repeat,linear-gradient(var(--bk-canvas),var(--bk-canvas)) 0 0/100% calc(100% - 7.8px) no-repeat}',
      '.bk-slot.bk-has + .bk-else{padding-top:10px}',
      /* 「否則」那一條：夾在兩個容器中間，用同一個積木色 ——
         要看得出是同一塊積木的一部分，不是兩塊疊在一起。 */
      '.bk-else{position:relative;color:#fff;font-size:13px;font-weight:500;',
      '        padding:4px 12px;line-height:1.4}',
      '.bk-foot{height:14px}',

      /* ★ 積木之間不留縫 —— 有榫頭又有縫會很怪 */
      '.bk-stack>.bk{margin:0}',
      '.bk-drop{height:0;margin:0;border-radius:3px;background:transparent}',
      /* ★ 2026-12-24 老師：「積木的拼接有點不順」⇒ 照 Scratch：要接的地方出現一塊灰色的影子，
         形狀、大小就是手上這一塊，放開就剛好落在那裡。（原本是開一條固定 30px 的縫，還帶動畫） */
      'body.bk-dragging .bk-drop.on{height:auto}',
      '.bk-shadow{pointer-events:none;filter:grayscale(1) brightness(.75);opacity:.38}',
      '.bk-shadow>.bk{margin:0}',
      '.bk + .bk-drop>.bk-shadow{margin-top:-6px}',
      /* ★ 2026-12-16 程式區改成 Scratch 那樣可以自由擺放：每一疊積木各自有位置 */
      '.bk-script.bk-free{position:relative;overflow-x:auto;overflow-y:hidden}',
      '.bk-seg{position:absolute;width:max-content;min-width:170px;filter:drop-shadow(0 1px 1px rgba(15,23,42,.2))}',
      '.bk-seg>.bk{margin:0}',

      /* ★ 調色盤：分類清單，積木直向排列（和真的 Scratch 一樣） */
      '.bk-cat{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:500;',
      '        color:#575e75;margin:10px 0 6px}',
      '.bk-cat:first-child{margin-top:0}',
      '.bk-dot{width:11px;height:11px;border-radius:50%;flex:0 0 auto}',
      '.bk-pal{display:flex;flex-direction:column;gap:8px;align-items:flex-start;filter:drop-shadow(0 1px 1px rgba(15,23,42,.2))}',
      /* ★ 2026-12-16 操作改善：刪除區、選取、框錯、縮放、座標、清單編輯 */
      '.bk-palbox.bk-trash{background:#fee2e2 !important;outline:2px dashed #ef4444;outline-offset:-2px}',
      '.bk-palbox.bk-trash::before{content:"🗑 放開就刪除";display:block;font-weight:800;color:#b91c1c;font-size:12px;padding:2px 4px 6px}',
      '.bk.bk-picked{--d:#1e293b !important}',      // 積木是切出來的形狀，外框（outline）會被切掉 ⇒ 換邊線的顏色
      '.bk-rep.bk-picked{outline:2px solid #2563eb;outline-offset:1px}',
      '@keyframes bkbad{50%{outline-color:transparent;filter:brightness(1.35)}}',
      '.bk-rep.bk-bad{outline:3px solid #ef4444;outline-offset:2px}','.bk.bk-bad,.bk-rep.bk-bad{animation:bkbad .5s 3}',
      '.bk-zoom{display:inline-flex;align-items:center;gap:2px;margin-left:auto;font-size:12px;color:#475569}',
      '.bk-zoom button{border:1px solid #cbd5e1;background:#fff;border-radius:6px;min-width:28px;height:28px;font-weight:800;cursor:pointer;color:#334155}',
      '.bk-zoom span{min-width:42px;text-align:center;font-variant-numeric:tabular-nums}',
      '.bk-coord{font-size:11px;color:#64748b;margin-top:4px;font-variant-numeric:tabular-nums;line-height:1.5;min-height:16px}',
      '.bk-lists.bk-edit .bk-cell{cursor:text}',
      '.bk-lists.bk-edit .bk-cell:hover{background:#fff7ed}',
      '.bk-cell input{width:36px;font-size:13px;font-weight:800;text-align:center;border:1px solid #f97316;border-radius:4px;padding:0}',
      '.bk-cell.bk-add{border-style:dashed;color:#f97316;font-weight:800;display:flex;align-items:center;justify-content:center;cursor:pointer;min-height:30px}',
      '.bk-list-tip{font-size:11px;color:#9a3412;opacity:.8}',
      /* ★ 2026-12-18 三欄（積木盒｜程式區｜舞台）在平板直拿、手機會擠爆：
         iPad 直拿時程式區只剩約 230px、積木盒的積木被切掉；手機上舞台疊到程式區上面、
         程式區被擠成一字寬（Playwright 實測）。
         ⇒ 860px 以下改成兩欄（積木盒｜程式區），舞台整列放到下面（限寬，不要大到一整片）。
         ⚠️ 寬螢幕的三欄一個像素都不動（電腦教室是主要場景）。 */
      '.bk-main{display:grid;grid-template-columns:minmax(150px,185px) minmax(0,1fr) 230px;gap:14px;align-items:start}',
      '@media (max-width:860px){',
      '  .bk-main{grid-template-columns:minmax(132px,170px) minmax(0,1fr);gap:10px}',
      '  .bk-main > .bk-right{grid-column:1 / -1}',
      '  .bk-main > .bk-right > div:nth-child(2){max-width:420px}',
      '}',
      /* 手機：積木盒再窄一點，程式區才有地方放（積木盒本來就能自己捲） */
      '@media (max-width:520px){ .bk-main{grid-template-columns:112px minmax(0,1fr);gap:8px} }',
      '.bk-palbox{background:#f9f9f9;border:1px solid #e5e7eb;border-radius:8px;',
      '           padding:10px;max-height:420px;overflow:auto}',

      /* ★ 程式區：Scratch 的淺灰格點底 */
      /* 角色標題（一關有兩個角色時才出現）。
         ⚠️ 要夠明顯 —— 它是在說「以下是另一份程式」，不是一個小標。 */
      /* 虛擬碼：縮排要看得出層次，所以用等寬字。
         ⚠️ 顏色不要太搶 —— 它是參考，主角是右邊的積木。 */
      '.bk-pseudo{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;',
      '  padding:8px 12px;margin-bottom:9px}',
      '.bk-pseudo summary{font-size:12.5px;font-weight:900;color:#475569;cursor:pointer;',
      '  list-style:none}',
      '.bk-pseudo summary::-webkit-details-marker{display:none}',
      '.bk-pseudo summary::before{content:"▾ ";color:#94a3b8}',
      '.bk-pseudo:not([open]) summary::before{content:"▸ "}',
      '.bk-pseudo pre{margin:7px 0 2px;font-family:ui-monospace,"Cascadia Code",',
      '  "Noto Sans TC",monospace;font-size:12.5px;line-height:1.85;color:#334155;',
      '  white-space:pre-wrap;overflow-wrap:anywhere}',
      '.bk-pseudo pre b{color:#4338ca}',
      '.bk-pseudo pre i{color:#94a3b8;font-style:normal}',
      '.bk-psnote{font-size:11.5px;color:#94a3b8;line-height:1.7;margin-top:5px}',
      '.bk-sphead{display:inline-flex;align-items:center;gap:6px;font-size:14px;',
      '  font-weight:900;color:#fff;background:#4c97ff;border-radius:9px;',
      '  padding:5px 13px;margin-bottom:8px}',
      '.bk-script{min-height:300px;padding:14px;border-radius:8px;background:#f9f9f9;',
      '           background-image:radial-gradient(#d9d9d9 1px, transparent 1px);',
      '           background-size:22px 22px;border:1px solid #e5e7eb}',
      'body.bk-dragging .bk-script{border-color:#4c97ff}',
      /* 2026-12-28：沒抓準積木、從空白處拖過去，整片文字會反白成藍色 ⇒ 積木盒和程式區不給選字（輸入格照常） */
      '.bk-palbox,.bk-script{user-select:none;-webkit-user-select:none}.bk-script input,.bk-palbox input{user-select:text;-webkit-user-select:text}',
      '.bk-defarea{min-height:120px}',
      '.bk-tagv{position:absolute;transform:translateX(-50%);background:#fff;border:1.5px solid #f59e0b;color:#92400e;border-radius:7px;font-size:11px;font-weight:900;padding:0 5px;white-space:nowrap;pointer-events:none}',
      '.bk-empty{color:#9aa0b4;font-size:13px;text-align:center;padding:34px 8px;pointer-events:none}',
      '.bk-parahint{color:#8d8fa6;font-size:11px;line-height:1.7;padding:2px 4px}',
      '.bk-goal{margin-top:10px;font-size:13px;line-height:1.75;color:#475569;' +
        'background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:9px 11px}',
      '.bk-goal-h{font-weight:700;color:#334155}',
      '.bk-goal-s{margin:7px 0 0;padding-left:18px}',
      '.bk-goal-s li{margin:3px 0}',
      '.bk-goal b{color:#4f46e5}',

      /* ★ 舞台：白底 ＋ 綠旗／停止列 */
      '.bk-stagebar{display:flex;align-items:center;gap:8px;background:#e6e9ef;',
      '             border:1px solid #d7dbe3;border-bottom:0;border-radius:8px 8px 0 0;padding:5px 9px}',
      '.bk-flag{background:none;border:0;font-size:15px;cursor:pointer;line-height:1;padding:2px}',
      '.bk-stage{background:#fff;border:1px solid #d7dbe3;border-radius:0 0 8px 8px;',
      '          position:relative;overflow:hidden}',
      /* opts.party（新制試做 2026-12-24，老師：「如果答對，舞台背景會有特效」）：
         夜空亮起來 → 要畫的圖一筆一筆發光 → 彩色碎片 → 留下安靜的星空。電腦設定「減少動畫」時只換背景、不動。 */
      '.bk-party{position:absolute;inset:0;overflow:hidden;pointer-events:none;background:radial-gradient(circle at 50% 45%,#4338ca 0,#1e1b4b 62%,#0f172a 100%);animation:bkpin .5s ease-out both}',
      '.bk-party svg{position:absolute;inset:0;width:100%;height:100%}',
      '.bk-party line{stroke-width:5;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:1;animation:bkpline .35s ease-out forwards;filter:drop-shadow(0 0 4px currentColor)}',
      '.bk-party i{position:absolute;display:block}',
      '.bk-party .st{width:3px;height:3px;border-radius:50%;background:#fff;opacity:.7;animation:bkptw 1.6s ease-in-out infinite alternate}',
      '.bk-party .cf{width:7px;height:10px;border-radius:2px;left:50%;top:46%;opacity:0;animation:bkpcf 1.7s cubic-bezier(.15,.7,.4,1) both}',
      '.bk-party b{position:absolute;left:0;right:0;bottom:9%;text-align:center;color:#fef08a;font-size:clamp(17px,8cqw,46px);font-weight:900;letter-spacing:.06em;text-shadow:0 2px 10px rgba(0,0,0,.55);animation:bkppop .5s 1s cubic-bezier(.3,1.6,.5,1) both}',
      '.bk-stage.bk-won{container-type:inline-size}',
      '.bk-stage.bk-won .bk-sprite svg{animation:bkphop .5s ease-in-out 1s 3}',
      '@keyframes bkpin{from{opacity:0}}@keyframes bkpline{to{stroke-dashoffset:0}}@keyframes bkptw{to{opacity:.15}}',
      '@keyframes bkpcf{0%{opacity:1;transform:translate(0,0) rotate(0)}70%{opacity:1}100%{opacity:0;transform:translate(var(--x),var(--y)) rotate(var(--r))}}',
      '@keyframes bkppop{from{opacity:0;transform:scale(.4)}}@keyframes bkphop{50%{transform:translateY(-35%)}}',
      '@media (prefers-reduced-motion:reduce){.bk-party,.bk-party *,.bk-stage.bk-won .bk-sprite svg{animation:none !important}.bk-party line{stroke-dashoffset:0}.bk-party .cf{display:none}}',
      '.bk-sprite.bk-nodrift{transition:none !important}',
      '.bk-sprite{position:absolute;font-size:34px;line-height:1;',
      '           transition:left .25s,top .25s,transform .25s}',
      '.bk-canclick .bk-sprite{cursor:pointer}',
      '@keyframes bkpoke{0%,100%{filter:none}50%{filter:drop-shadow(0 0 8px #f59e0b) drop-shadow(0 0 3px #f59e0b)}}',
      '.bk-sprite.bk-poke{animation:bkpoke .5s ease-in-out 4}',
      '.bk-bubble{position:absolute;background:#fff;border:1px solid #c8cbd6;border-radius:12px;',
      '           padding:5px 10px;font-size:12px;color:#1f2937;max-width:150px;z-index:5}',   // 要在清單面板（z-index 4）上面：第 8、9 關的答案原本被清單蓋住一半
      /* ===== 2026-12-14 下學期全面升級 ===== */
      /* 正在跑的那一塊：整塊變亮黃（積木是 clip-path 切的，外框和陰影都會被切掉，只能換底色） */
      '.bk.bk-run{--c:#ffd500 !important;--d:#c99a00 !important;color:#3a2e00}',
      '.bk.bk-run .bk-in,.bk.bk-run .bk-sel{box-shadow:0 0 0 2px #b38f00}',
      /* 檢查答案指出的那一塊（2026-12-24）：原本只畫紅外框，和上面同一個理由被切掉、看不到 ⇒ 整塊變紅 */
      '.bk-c.bk-bad{--d:#dc2626 !important}','.bk-c.bk-bad:not(.bk-def)::before,.bk-def.bk-bad>.bk-row::before{box-shadow:inset 7px 0 0 #dc2626,inset 0 3px 0 #dc2626}',
      '.bk.bk-bad:not(.bk-c){--c:#dc2626 !important;--d:#7f1d1d !important;color:#fff}',
      /* 外面包著它的迴圈／如果／定義：上下臂描黃邊 */
      '.bk.bk-act:not(.bk-def)::before,.bk-def.bk-act>.bk-row::before{box-shadow:inset 5px 0 0 #ffe34d}',   // 正在跑的迴圈：左邊一條亮黃（原本框在字的外面，看起來像破圖）
      '.bk.hat.bk-glowhat{--c:#ffd500 !important;--d:#c99a00 !important;color:#3a2e00}',
      /* 六角形判斷 */
      '.bk-rep.bk-bool{position:relative;border-radius:0;padding:2px 13px;box-shadow:none;background:var(--d);',
      '  clip-path:polygon(10px 0,calc(100% - 10px) 0,100% 50%,calc(100% - 10px) 100%,10px 100%,0 50%)}',
      '.bk-rep.bk-bool::before{content:"";position:absolute;left:0;top:0;right:0;bottom:0;background:var(--c);pointer-events:none;z-index:-1;',
      '  clip-path:polygon(10.4px 1px,calc(100% - 10.4px) 1px,calc(100% - 1.4px) 50%,calc(100% - 10.4px) calc(100% - 1px),10.4px calc(100% - 1px),1.4px 50%)}',
      '.bk-hb{display:inline-block;width:40px;height:21px;margin:0 3px;background:rgba(0,0,0,.2);',
      '  clip-path:polygon(10px 0,calc(100% - 10px) 0,100% 50%,calc(100% - 10px) 100%,10px 100%,0 50%)}',
      /* 下拉選單 */
      /* ★ 2026-12-16 下拉選單照 Scratch：積木色再深一點的圓角框、白字、右邊一個 ▾ ——
         一眼看得出「這格是用選的，不是打字的」（老師：變數有兩個就會變成可選擇，標示要清楚）。 */
      '.bk-sel{border:1px solid rgba(0,0,0,.22);border-radius:6px;padding:2px 16px 2px 6px;margin:0 3px;font:inherit;font-size:12px;',
      '  font-weight:500;color:#fff;background-color:rgba(0,0,0,.16);outline:0;cursor:pointer;-webkit-appearance:none;appearance:none;',
      '  background-image:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%278%27 height=%275%27%3E%3Cpath d=%27M0 0h8L4 5z%27 fill=%27white%27/%3E%3C/svg%3E");',
      '  background-repeat:no-repeat;background-position:right 6px center}',
      '.bk-sel option{color:#1f2937;background:#fff}',
      '.bk-seg.bk-glow{filter:drop-shadow(0 0 2px #fff200) drop-shadow(0 0 2px #fff200) drop-shadow(0 0 1px #fff200)}',
      '.bk-flag.bk-on{background:#e6f0ff;border-radius:4px}',
      /* 點橢圓／六角形積木 ⇒ 旁邊跳出它現在的值（Scratch 的 valueReportBox） */
      '.bk-report{position:fixed;z-index:9999;background:#fff;border:1px solid #aaa;border-radius:6px;padding:3px 10px;min-width:40px;',
      '  text-align:center;font-size:12px;color:#575e75;box-shadow:0 2px 6px rgba(0,0,0,.15);pointer-events:none}',
      /* 定義：裡面那一塊是「原型」（深一點的粉紅），參數是粉紅色橢圓；呼叫積木的名字就是字，不是白色格子 */
      '.bk-def>.bk-row .bk-in{background:#ff4d6a;color:#fff;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}',
      '.bk-def>.bk-row .bk-hole:first-of-type .bk-in{background:#ff3355;border-radius:4px}',
      '.bk-callname{box-shadow:none !important;background:transparent !important;color:#fff !important;padding:3px 2px !important;font-weight:500}',
      '.bk-rep .bk-sel{font-size:11px;padding:1px 16px 1px 5px}',
      '.bk-sel.bk-swatch{color:#fff;text-shadow:0 0 2px rgba(0,0,0,.5);border:2px solid #fff;border-radius:4px}',
      /* 積木上的固定字：變數（橘色橢圓）、清單名稱（下拉）、詢問的答案（淺藍橢圓）、數字與文字（白色橢圓） */
      '.bk-tok{display:inline-block;border-radius:999px;padding:1px 7px;margin:0 2px;font-size:12px;line-height:1.5;white-space:nowrap}',
      '.bk-tok-var{background:#ff8c1a;color:#fff;box-shadow:inset 0 0 0 1px rgba(0,0,0,.15)}',
      '.bk-tok-ans{background:#5cb1d6;color:#fff;box-shadow:inset 0 0 0 1px rgba(0,0,0,.15)}',
      '.bk-tok-lit{background:#fff;color:#575e75}',
      '.bk-tok-lit .bk-tok-var,.bk-tok-lit .bk-tok-ans{font-size:11px}',
      '.bk-tok-dd{border-radius:6px;background:rgba(0,0,0,.16);border:1px solid rgba(0,0,0,.22);color:#fff;padding:1px 6px}',
      '.bk-tok-dd::after{content:"▾";margin-left:4px;font-size:10px;opacity:.95}',
      '.bk-tok-list{background:#e64d00;border-color:rgba(0,0,0,.2)}',
      '.bk-tok-lit .bk-tok-list{font-size:11px}',
      '.bk-q{display:none}',
      /* 註解（Scratch 的黃色便條）*/
      '.bk-note{position:absolute;width:160px;background:#fef49c;border:1px solid #bcA837;border-radius:6px;box-shadow:0 2px 5px rgba(0,0,0,.15);z-index:3}',
      '.bk-note-h{display:flex;justify-content:space-between;align-items:center;height:18px;padding:0 4px;background:#feeb7a;border-radius:6px 6px 0 0;cursor:move;font-size:10px;color:#6b5d00}',
      '.bk-note-h button{border:0;background:none;cursor:pointer;color:#6b5d00;font-size:12px;line-height:1}',
      '.bk-note textarea{display:block;width:100%;box-sizing:border-box;min-height:46px;border:0;background:transparent;resize:vertical;font:inherit;font-size:12px;padding:4px 6px;outline:0;color:#575e75}',
      '.bk-note.bk-note-b::before{content:"";position:absolute;left:-14px;top:9px;width:14px;border-top:1px dashed #bcA837}',
      /* 積木盒上方的分類快捷列（Scratch 左邊那一排彩色圓點） */
      '.bk-cats{display:flex;flex-wrap:wrap;gap:4px 6px;margin:0 0 6px}',
      '.bk-cats button{display:flex;flex-direction:column;align-items:center;gap:1px;border:0;background:none;cursor:pointer;font-size:10px;color:#575e75;padding:0}',
      '.bk-cats i{width:16px;height:16px;border-radius:50%;border:1px solid rgba(0,0,0,.15)}',
      /* 舞台顯示勾選（Scratch：變數、清單旁邊的勾勾） */
      '.bk-show{margin-top:10px;border-top:1px dashed #d1d5db;padding-top:6px;font-size:11px;color:#575e75}',
      '.bk-show label{display:flex;align-items:center;gap:4px;margin:2px 0;cursor:pointer}',
      /* 舞台上的清單監看（Scratch 的清單面板） */
      '.bk-slists{position:absolute;right:4px;top:4px;display:flex;flex-direction:column;gap:4px;z-index:4;max-height:calc(100% - 8px);pointer-events:auto}',
      '.bk-slist{width:76px;background:#e6f0ff;border:1px solid #c7d2e3;border-radius:5px;font-size:9px;color:#575e75;overflow:hidden;display:flex;flex-direction:column;max-height:100%}',
      '.bk-slist-h{font-weight:700;text-align:center;padding:1px 2px;border-bottom:1px solid #c7d2e3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.bk-slist-b{overflow:auto;padding:2px;flex:1;min-height:0}',
      '.bk-slist-r{display:flex;align-items:center;gap:2px;margin:1px 0}',
      '.bk-slist-r span:first-child{width:12px;text-align:right}',
      '.bk-slist-r span:last-child{flex:1;background:#fc662c;color:#fff;border-radius:3px;padding:0 3px;min-height:11px}',
      '.bk-slist-f{text-align:center;border-top:1px solid #c7d2e3;padding:1px}',
      '.bk-full .bk-slist{width:130px;font-size:12px}',
      /* 觸控用數字鍵盤（Scratch 平板版） */
      '.bk-numpad{position:fixed;z-index:10000;background:#547ab2;border:1px solid #435f91;border-radius:8px;padding:4px;display:grid;grid-template-columns:repeat(3,44px);gap:4px}',
      '.bk-numpad button{height:40px;border:1px solid #435f91;border-radius:4px;background:#547ab2;color:#fff;font-size:16px;font-weight:600;cursor:pointer}',
      '.bk-script.bk-panning{cursor:grabbing}',
      /* LOOKS：一層包一層（Scratch 的六角形判斷、橢圓回報值） */
      '.bk-lk{display:inline-flex;align-items:center;gap:3px;padding:2px 7px;margin:0 1px;border-radius:999px;color:#fff;',
      '  white-space:nowrap;font-size:12px;line-height:1.45;box-shadow:inset 0 0 0 1px rgba(0,0,0,.14)}',
      '.bk-lk-l{background:#ff661a}',
      '.bk-lk-v{background:#ff8c1a}',
      '.bk-lk-s{background:#5cb1d6}',
      '.bk-lk-o,.bk-lk-j{background:#59c059}',
      '.bk-lk-j::before{content:"字串組合"}',
      '.bk-lk-t{background:#fff;color:#575e75;box-shadow:none}',
      '.bk-lk-hex{background:#59c059;border-radius:0;padding:3px 15px;box-shadow:none;',
      '  clip-path:polygon(11px 0,calc(100% - 11px) 0,100% 50%,calc(100% - 11px) 100%,11px 100%,0 50%)}',
      '.bk-lk-hex .bk-lk-hex{background:#4cae4c}',
      '.bk-lk .bk-tok-dd{font-size:11px;padding:0 5px}',
      '.bk-dd-l{background:#e64d00}',
      '.bk-dd-o{background:#389438}',
      /* 舞台：監看、詢問、分身、放大 */
      '.bk-gs{transition:none}',
      '.bk-spot{position:absolute;width:7px;height:7px;border-radius:50%;background:#e5484d;',
      '  box-shadow:0 0 0 1px #fff;pointer-events:none;z-index:2}',
      '.bk-mons{position:absolute;left:4px;top:4px;display:flex;flex-direction:column;gap:3px;z-index:4;',
      '  pointer-events:none;max-width:70%}',
      '.bk-mon{display:inline-flex;align-items:center;gap:4px;background:#e6f0ff;border:1px solid #c7d2e3;',
      '  border-radius:5px;padding:1px 4px;font-size:10.5px;color:#374151;width:max-content;max-width:100%}',
      '.bk-mon-k{font-weight:700}',
      '.bk-mon-v{background:#ff8c1a;color:#fff;border-radius:4px;padding:0 5px;font-weight:700;min-width:14px;text-align:center}',
      '.bk-ask{position:absolute;left:5px;right:5px;bottom:5px;gap:4px;background:#fff;border:2px solid #4c97ff;',
      '  border-radius:9px;padding:3px;z-index:5}',
      '.bk-ask-in{flex:1;min-width:0;border:0;outline:0;font:inherit;font-size:13px;padding:3px 6px}',
      '.bk-ask-ok{border:0;border-radius:6px;background:#4c97ff;color:#fff;font-weight:700;font-size:12px;padding:3px 9px;cursor:pointer}',
      '.bk-fullbtn{margin-left:auto;font-size:14px}',
      '.bk-full{position:fixed;z-index:9001;left:50%;top:50%;transform:translate(-50%,-50%);',
      '  width:min(94vw,calc(86vh * 4 / 3));background:#fff;border-radius:10px}',
      '.bk-fullback{position:fixed;inset:0;z-index:9000;background:rgba(15,23,42,.6)}',
      /* 清單監看 */
      '.bk-lists{margin-top:8px;display:flex;flex-direction:column;gap:7px}',
      '.bk-list{background:#fff7ed;border:1px solid #fed7aa;border-radius:9px;padding:6px 7px}',
      '.bk-list-h{font-size:12px;font-weight:800;color:#9a3412;margin-bottom:4px}',
      '.bk-list-row{display:flex;flex-wrap:wrap;gap:3px}',
      '.bk-list-empty{font-size:11px;color:#9ca3af}',
      '.bk-cell{position:relative;min-width:26px;text-align:center;background:#fff;border:1px solid #fdba74;',
      '  border-radius:6px;padding:1px 3px 2px;transition:opacity .2s}',
      '.bk-cell.out{opacity:.28}',
      '.bk-cell.on{border-color:#1f2937;box-shadow:0 0 0 1px #1f2937}',
      '.bk-cell-i{font-size:9px;color:#9ca3af;line-height:1.2}',
      '.bk-cell-v{font-size:13px;font-weight:800;color:#1f2937;line-height:1.2}',
      '.bk-cell-p{font-size:8.5px;color:#fff;border-radius:3px;padding:0 2px;margin-top:1px;line-height:1.35;white-space:nowrap}',
      '.bk-list-note{font-size:11px;color:#64748b;line-height:1.6}',
      '.bk-dice{align-self:flex-start;border:1px solid #fdba74;background:#fff;border-radius:8px;',
      '  font-size:12px;font-weight:700;color:#9a3412;padding:3px 9px;cursor:pointer}',
      '.bk-harness{margin-top:6px;font-size:12px;font-weight:700;color:#1d4ed8;background:#eff6ff;',
      '  border:1px solid #bfdbfe;border-radius:8px;padding:5px 8px;line-height:1.6}',
      /* 執行列：速度、一步一步、第幾圈 */
      '.bk-speed{border:1px solid #cbd5e1;border-radius:8px;padding:6px 8px;font:inherit;font-size:13px;',
      '  font-weight:700;color:#334155;background:#fff;cursor:pointer}',
      '.bk-looptag{display:inline-flex;align-items:center;font-size:12px;font-weight:800;color:#92400e;',
      '  background:#fef3c7;border-radius:8px;padding:0 8px;min-height:30px}',
      '.bk-looptag:empty{display:none}',
      '.bk-menu{position:fixed;z-index:9999;background:#fff;border:1px solid #cbd5e1;border-radius:9px;',
      '  box-shadow:0 8px 24px rgba(0,0,0,.18);padding:4px;display:flex;flex-direction:column}',
      '.bk-menu button{border:0;background:none;text-align:left;font:inherit;font-size:13px;padding:6px 12px;',
      '  border-radius:6px;cursor:pointer;white-space:nowrap}',
      '.bk-menu button:hover{background:#f1f5f9}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ===== 程式樹 =====
     node = { uid, id, args:[…], children:[node…] }（children 只有 C 型積木有） */
  function makeNode(id) {
    var d = DEFS[id];
    /* ★ c2 ＝ 兩個容器的 C 型（如果…否則）。
       children 是「那麼」那一格，children2 是「否則」那一格。
       ⚠️ 兩格都要建成陣列 —— 其中一格是 null 的話，
          學生把積木拖進去時會炸在 push()，而畫面上只看到積木彈回去。 */
    return { uid: uid(), id: id, args: (d.args || []).slice(),
             children:  (d.shape === 'c' || d.shape === 'c2') ? [] : null,
             children2: (d.shape === 'c2') ? [] : null };
  }

  /** 樹 → 可比對的純資料（丟掉 uid）。這是「原樣」，名稱不動 —— 存進資料庫用這個 */
  function plain(list) {
    function arg(v) {
      // 空格裡可能塞著一顆橢圓積木，不是單純的字串
      return (v && typeof v === 'object') ? { id: v.id, args: v.args.map(arg) } : String(v).trim();
    }
    return (list || []).map(function (n) {
      var o = { id: n.id, args: n.args.map(arg) };
      if (n.children) o.children = plain(n.children);
      if (n.children2) o.children2 = plain(n.children2);
      return o;
    });
  }

  /* ===== 判定用的正規化 =====
     ★ 自訂積木的名字、廣播訊息的名字，由學生自己取，不該影響對錯。

     學生把積木取名「正方形」而不是「畫正方形」，程式一模一樣，
     卻被判錯 —— 那是在考背名字，不是考程式。名字取得好不好可以講評，
     但不該是通不通關的條件。

     真正該檢查的是**對應關係**：定義的那個名字，和呼叫的那個名字，
     是不是同一個。所以這裡把每個名字換成出現順序的代號
     （第一個出現的叫「名稱#1」，第二個叫「名稱#2」…），再比對。
     · 定義 A、呼叫 A → #1、#1 ✔（不管 A 是什麼字）
     · 定義 A、呼叫 B → #1、#2 ✘（正確地判錯：呼叫了沒定義的積木）
     這在程式語言理論裡叫 alpha 等價，就是「換個變數名不算改程式」。

     哪些欄位算「名字」由 DEFS 的 idArgs 指定；沒標的欄位（數字、秒數）
     還是要一字不差。廣播積木之後加進來時，記得也標 idArgs。 */
  function canon(list) {
    /* 每一種名字各有自己的一份代號。
       ★ 為什麼不能全部共用一份：
         函式的參數和一般變數在 Scratch 是兩套不同的東西（顏色都不一樣）。
         若共用一份代號，學生把參數取名 n、變數取名 size，
         會拿到 #1 和 #2；而參考答案兩個剛好同名，兩個都是 #1 ——
         程式明明一模一樣卻被判錯。反過來也一樣糟。
         分成 proc（積木名）／param（參數）／var（變數）三套就沒有這個問題。 */
    var maps = {}, seqs = {};
    function nameKey(s, ns) {
      ns = ns || 'name';
      s = String(s).trim();
      // 沒取名字不是「另一種取法」，是還沒做完 —— 給一個永遠對不上的值
      if (s === '') return '(沒有取名字)';
      if (!maps[ns]) { maps[ns] = {}; seqs[ns] = 0; }
      if (!Object.prototype.hasOwnProperty.call(maps[ns], s)) maps[ns][s] = ns + '#' + (++seqs[ns]);
      return maps[ns][s];
    }
    function one(n) {
      var d = DEFS[n.id] || {};
      var args = (n.args != null ? n.args : (d.args || [])).map(function (v) {
        // 空格裡塞著橢圓積木時，整顆一起正規化（裡面的名字也要換代號）
        return (v && typeof v === 'object') ? one(v) : String(v).trim();
      });
      (d.idArgs || []).forEach(function (i, k) {
        if (typeof args[i] !== 'object') args[i] = nameKey(args[i], (d.idNs || [])[k]);
      });
      var o = { id: n.id, args: args };
      if (d.shape === 'c' || d.shape === 'c2') o.children = walk(n.children);
      if (d.shape === 'c2') o.children2 = walk(n.children2);
      return o;
    }
    function walk(l) { return (l || []).map(one); }
    return walk(list);
  }

  /** 兩棵樹是否一致（順序、參數、巢狀都要對；名字只看對應關係） */
  /**
   * 兩份程式是不是同一份。
   *
   * ★ loose：這些積木只看「有沒有」，不看裡面的數字。
   *   來由是課本（翰林 114 資科 2 下 4-2，課本 p.136）的教學叮嚀：
   *     「參考答案的『定位到 x:-140 y:-20』坐標數值不一定要一樣，
   *       加上此積木的目的是定出畫圖的起始位置，避免圖形超出畫面。」
   *   目的是「不要畫出畫面外」，不是那兩個特定數字。
   *   照數字比的話，學生從 x:-150 開始畫，圖一模一樣卻被判錯 ——
   *   而他其實完全懂了。
   *
   * ⚠️ 只有「位置不影響圖形長相」的關卡才寬鬆。
   *    第 3 關三列圖形的座標是互相咬合的（換列要回到起點那一欄），
   *    起點放寬會讓三列對不齊，所以那一關仍然照數字比。
   */
  function same(a, b, loose) {
    return eqList(canon(a), canon(b), loose || []);
  }
  function eqList(g, w, loose) {
    if (g.length !== w.length) return false;
    for (var i = 0; i < g.length; i++) if (!eqOne(g[i], w[i], loose)) return false;
    return true;
  }
  function eqOne(g, w, loose) {
    if (!g || !w || g.id !== w.id) return false;
    if (loose.indexOf(w.id) < 0) {
      var ga = g.args || [], wa = w.args || [];
      if (ga.length !== wa.length) return false;
      for (var i = 0; i < wa.length; i++) {
        var x = ga[i], y = wa[i];
        if (y && typeof y === 'object') { if (!eqOne(x, y, loose)) return false; }
        else if (x && typeof x === 'object') return false;
        else if (String(x) !== String(y)) return false;
      }
    }
    if (g.children || w.children) {
      if (!eqList(g.children || [], w.children || [], loose)) return false;
    }
    /* ⚠️ 「否則」那一格也要比。
       漏掉的話，學生把兩個造型放反（按下→站立、否則→彎腰）
       照樣判對 —— 而那正是雙向選擇要學生分清楚的事。 */
    if (g.children2 || w.children2) {
      if (!eqList(g.children2 || [], w.children2 || [], loose)) return false;
    }
    return true;
  }
  /** 這份程式和目標對上了幾塊（只看最外層，用來挑「差在哪」要拿誰來比） */
  function score(g, w, loose) {
    var n = 0;
    for (var i = 0; i < Math.min(g.length, w.length); i++) {
      if (eqOne(g[i], w[i], loose)) n++;
    }
    return n;
  }

  /* ===================================================================
     虛擬碼：把 goal 直接印成有縮排的文字
     -------------------------------------------------------------------
     ★ 2026-08-17 老師：「整個說明太長了，能夠簡介完功能後，
       使用 pseudo code 的文字描述來引導嗎？」
       原本每一關右邊都是幾條散文式的結構說明，讀完還是要自己在腦中排成程式。

     ★ 為什麼用**算的**、不用手寫
       手寫一份就等於同一件事寫兩遍：改了 goal 忘了改虛擬碼，
       學生照著虛擬碼拼卻被判錯 —— 而那是**不會報錯**的。
       ⇒ 直接從 goal 印出來，永遠對得上。
       關卡想寫旁註（← 先補一隻）時可以自己給 pseudo，覆寫這裡的結果。

     ⚠️ 名字（副程式名、參數名）印的是參考答案的取法。
        學生可以自己取名（判定用的是代號，不是字面），所以要在畫面上講一句。
     =================================================================== */
  var PAD = '    ';
  /**
   * 一塊積木印成一行字。
   * @param hide 要**挖空**的數字（關卡的 mustDerive）
   * ★ 為什麼要挖空
   *   前三關刻意不說「正方形有幾條邊、每次轉幾度、要重複幾次」——
   *   那正是那幾關要學生自己想出來的東西（見 mustDerive 的說明）。
   *   虛擬碼要是把它們一起印出來，等於一邊說「你自己想」、一邊把答案寫在旁邊。
   *   ⚠️ 規格（大小、間隔、位置、秒數）照印 —— 那是題目，不是他要學的東西。
   */
  function labelOf(node, hide) {
    var d = DEFS[node.id] || {};
    var args = (node.args != null ? node.args : (d.args || []));
    var i = 0;
    return String(d.label || node.id).replace(/%[a-z]+/g, function (tok) {
      if (tok === '%flag') return '綠旗';
      var v = args[i++];
      /* 判斷（六角形）用 〈 〉、其他橢圓用 ( ) —— 和 Scratch 社群寫積木的習慣一樣，一眼分得出是哪一種 */
      if (v && typeof v === 'object') return BOOL[v.id] ? '〈' + labelOf(v, hide) + '〉' : '(' + labelOf(v, hide) + ')';
      v = String(v == null ? '' : v);
      if (hide && hide.length && v !== '' && hide.indexOf(Number(v)) >= 0) return '？';
      return v === '' ? '（　）' : v;
    });
  }
  /** goal → 一行一行的虛擬碼（頂層每一塊之間空一行）
      ⚠️ 拼圖的資料結構裡，「當綠旗被點擊」和它下面那幾塊是**平行的頂層項目**，
         但在 Scratch 裡它們是接在帽子積木下面的一串。
         照著資料結構印的話，虛擬碼會變成一堆對齊的敘述，看不出誰帶著誰 ——
         所以帽子積木之後的頂層積木要縮一格。 */
  function pseudoFrom(list, depth, under, hide) {
    depth = depth || 0;
    var out = [];
    (list || []).forEach(function (n, i) {
      var d = DEFS[n.id] || {};
      var head = (d.shape === 'hat' || isDefine(n.id));
      if (depth === 0 && head) {
        if (i > 0) out.push('');          // 各自獨立的程式之間空一行
        under = true;
      }
      var dep = depth + (depth === 0 && !head && under ? 1 : 0);
      out.push(new Array(dep + 1).join(PAD) + esc(labelOf(n, hide)));
      if (n.children && n.children.length) out = out.concat(pseudoFrom(n.children, dep + 1, false, hide));
      if (d.shape === 'c2') {
        out.push(new Array(dep + 1).join(PAD) + '否則');
        out = out.concat(pseudoFrom(n.children2 || [], dep + 1, false, hide));
      }
    });
    return out;
  }
  function esc(t) {
    return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ===== 主體 ===== */
  function mount(host, opts) {
    ensureStyle();
    opts = opts || {};
    var program = [];
    var goal = opts.goal || [];
    var passed = false;

    host.innerHTML = '';
    var wrap = el('div', 'bk-main');     // 欄寬在 ensureStyle 的 .bk-main（窄螢幕改兩欄）

    /* ── 左：積木調色盤 ──
       依分類分組、直向排列，和真的 Scratch 一樣。
       原本是一團 flex-wrap 的色塊，看起來像標籤雲不像積木箱。 */
    var palBox = el('div');
    palBox.appendChild(tag('積木'));
    var palWrap = el('div', 'bk-palbox');
    palBox.appendChild(palWrap);

    /* 目前「定義」積木上宣告了哪些參數名（依出現順序、去重、不含空白）。
       兩個定義各自宣告的參數都算 —— 調色盤是一個，不分定義。 */
    function declaredParams() {
      var out = [];
      function walk(list) {
        (list || []).forEach(function (n) {
          if (isDefine(n.id)) {
            for (var i = 1; i <= DEFINE_IDS[n.id]; i++) {
              var nm = String(n.args[i] == null ? '' : n.args[i]).trim();
              if (nm && out.indexOf(nm) < 0) out.push(nm);
            }
          }
          walk(n.children);
          walk(n.children2);
        });
      }
      SP.forEach(function (sp) { walk(sp.defs); walk(sp.program); });
      return out;
    }

    /* 畫調色盤。
       ★ 參數橢圓不是固定的一顆，而是「你在定義上打了什麼名字，
         這裡就出現什麼」—— 和真的 Scratch 一樣。
         原本只給一顆通用的橢圓、要學生自己把名字打對，
         等於多考一件與概念無關的事（而且打錯字不會有任何提示）。
       每次程式結構有變動都會重畫，所以改一個字就會立刻反映。 */
    function drawPalette() {
      var keepTop = palWrap.scrollTop;
      palWrap.innerHTML = '';
      var groups = {};
      (opts.palette || []).forEach(function (p) {
        var id = typeof p === 'string' ? p : (p && p.id);
        if (!DEFS[id]) return;
        (groups[DEFS[id].cat] = groups[DEFS[id].cat] || []).push(p);
      });
      Object.keys(CATS).forEach(function (cat) {
        if (!groups[cat]) return;
        var head = el('div', 'bk-cat');
        var dot = el('span', 'bk-dot');
        dot.style.background = CATS[cat].color;
        head.appendChild(dot);
        head.appendChild(el('span', '', CATS[cat].name));
        palWrap.appendChild(head);
        var list = el('div', 'bk-pal');
        groups[cat].forEach(function (p) {
          var id = typeof p === 'string' ? p : p.id;
          if (id === 'arg.param') {
            var names = declaredParams();
            if (!names.length) {
              // 還沒定義任何參數 —— 說清楚，而不是給一顆空橢圓讓人亂猜
              var hint = el('div', 'bk-parahint',
                '先在「定義」積木上打好參數名稱，這裡就會出現對應的橢圓積木。');
              list.appendChild(hint);
              return;
            }
            names.forEach(function (nm) {
              var node = makeNode('arg.param');
              node.args[0] = nm;
              list.appendChild(renderBlock(node, true));
            });
            return;
          }
          var tn = makeNode(id);
          if (p && p.args) tn.args = revive([{ id: id, args: p.args }])[0].args;   // ★ 積木盒可以先填好（變數名、說出的字）
          list.appendChild(renderBlock(tn, true));
        });
        palWrap.appendChild(list);
      });
      /* ★ 2026-12-16 分類快捷列（Scratch 左邊那一排彩色圓點）：點了就捲到那一類 */
      var heads = [].slice.call(palWrap.querySelectorAll('.bk-cat'));
      if (heads.length > 2) {
        var bar2 = el('div', 'bk-cats');
        heads.forEach(function (h) {
          var nm = h.textContent, dotEl = h.querySelector('.bk-dot'), btn = el('button');
          var ic = el('i'); ic.style.background = dotEl ? dotEl.style.background : '#ccc';
          btn.appendChild(ic); btn.appendChild(el('span', '', nm));
          btn.addEventListener('click', function () { palWrap.scrollTop = h.offsetTop - palWrap.offsetTop - 4; });
          bar2.appendChild(btn);
        });
        palWrap.insertBefore(bar2, palWrap.firstChild);
      }
      /* ★ 舞台上顯示哪些變數、清單（Scratch：積木盒裡變數旁邊的勾勾） */
      var showList = levelVars().concat(Object.keys(LCFG && LCFG.lists || {}));
      if ((opts.palette || []).some(function (p) { return (typeof p === 'string' ? p : p && p.id) === 'sensing.answer'; })) showList.push('詢問的答案');
      if (showList.length) {
        var sh = el('div', 'bk-show');
        sh.appendChild(el('div', '', '在舞台上顯示 📺'));
        showList.forEach(function (k) {
          var lb = el('label'), cb = el('input');
          cb.type = 'checkbox'; cb.checked = !hiddenMon[k];
          cb.addEventListener('change', function () { if (cb.checked) delete hiddenMon[k]; else hiddenMon[k] = true; refreshMons(); renderLists(); });
          lb.appendChild(cb); lb.appendChild(el('span', '', k));
          sh.appendChild(lb);
        });
        palWrap.appendChild(sh);
      }
      palWrap.scrollTop = keepTop;
    }

    /* ── 中：程式區 ──
       ★ 有自訂積木的關卡會多切一個「函式區」。
         這不只是為了空間 —— 真實 Scratch 裡「定義」本來就是一段**獨立的腳本**，
         不會跟主程式接在一起。把它們疊成一長條反而不像。
         沒有自訂積木的關卡就不顯示，免得空著讓人困惑。 */
    var hasDefine = (opts.palette || []).some(function (id) {
      return isDefine(typeof id === 'string' ? id : (id && id.id));
    });

    /* ── 角色 ─────────────────────────────────────────
       ★ 第 4 關起，一關可能有**兩個角色**（蟲、小鳥）。
         在真的 Scratch 裡那是兩份各自獨立的程式：先點角色，再拼它的積木。
         全部堆在同一個程式區的話，畫面上會出現兩個「當綠旗被點擊」，
         看起來像同一個角色有兩個開頭 —— 那是錯的心智模型。
         而且判定是逐項比對的，等於還要求學生把兩個角色照指定的順序排，
         可是在 Scratch 裡這兩份程式根本沒有先後可言。
       ⇒ opts.sprites 有值就分區，每個角色**各自判定**。
       ★ 沒有 sprites 的關卡當成「一個沒有名字的角色」，走的是**同一套**程式碼 ——
         留兩條路徑的話，總有一條長期沒人走，而沒人走的那條遲早壞掉。
       ⚠️ 函式區要不要出現，是**課程作者**在 sprite 上指定的（hasDefine）。
          不去看那個角色的 goal 裡有沒有定義積木 —— 那等於把答案畫在畫面上。 */
    /* 過程紀錄（下學期模擬器通關要送給後端，2026-11-18）：按了幾次「檢查答案」、幾次「執行」、從打開到拼對幾秒 */
    var stats = { tries: 0, runs: 0, t0: Date.now() };
    var SPRITES = (opts.sprites && opts.sprites.length) ? opts.sprites
                : [{ name: '', goal: goal, hasDefine: hasDefine,
                     alts: opts.alts, pseudo: opts.pseudo }];
    var multi = SPRITES.length > 1;

    var midBox = el('div');
    var SP = SPRITES.map(function (sd, si) {
      var sp = { name: sd.name || '', icon: sd.icon || '',
                 goal: sd.goal || [], alts: sd.alts || [],
                 defs: [], program: [], defArea: null, script: null };
      var from0 = midBox.childNodes.length;
      if (multi) {
        var head = el('div', 'bk-sphead',
                      (sp.icon ? sp.icon + ' ' : '') + sp.name + '　角色');
        if (si) head.style.marginTop = '18px';
        midBox.appendChild(head);
      }
      /* 沒寫 pseudo 就從 goal 印一份 —— 每一關都該有，而且永遠對得上 */
      /* opts.guide（新制試做 2026-12-24）：不印解答，引導（流程圖／虛擬碼）改放在舞台下面 */
      var ps = opts.guide ? null : sd.pseudo || pseudoFrom(sd.goal || [], 0, false, opts.hide || []);
      if (ps && ps.length) midBox.appendChild(pseudoBox(ps));
      var wantDef = (sd.hasDefine == null) ? (hasDefine && !multi) : !!sd.hasDefine;
      if (wantDef) {
        midBox.appendChild(tag('函式區（定義副程式）'));
        sp.defArea = el('div', 'bk-script bk-defarea');
        sp.defArea._isDef = true;
        sp.defArea._sp = sp;
        midBox.appendChild(sp.defArea);
        var gap = el('div');
        gap.style.height = '14px';
        midBox.appendChild(gap);
      }
      midBox.appendChild(tag(sp.defArea ? '主程式' : '程式區'));
      sp.script = el('div', 'bk-script');
      sp.script._sp = sp;
      midBox.appendChild(sp.script);
      /* sd.given（新制試做 2026-12-24）：這個角色的程式系統已經寫好（例如戰車、子彈），不給學生改，也不佔畫面 */
      if (sd.given) { sp.given = sd.given; [].slice.call(midBox.childNodes, from0).forEach(function (x) { x.style.display = 'none'; }); }
      return sp;
    });

    var bar = el('div');
    bar.style.cssText = 'display:flex;gap:8px;margin-top:10px;flex-wrap:wrap';
    var runBtn = el('button');
    runBtn.innerHTML = FLAG_SVG + '<span style="margin-left:6px">執行</span>';
    runBtn.style.cssText = btnCss('#16a34a') + ';display:inline-flex;align-items:center';
    var checkBtn = el('button', '', '✓ 檢查答案');
    checkBtn.style.cssText = btnCss('#4f46e5');
    var clearBtn = el('button', '', '🗑 全部清除');
    clearBtn.style.cssText = btnCss('#64748b');
    bar.appendChild(runBtn); bar.appendChild(checkBtn); bar.appendChild(clearBtn);
    /* ★ 2026-12-14：復原、速度、一步一步 */
    var undoBtn = el('button', '', '↶ 復原');
    undoBtn.style.cssText = btnCss('#94a3b8');
    undoBtn.title = '復原上一步（Ctrl+Z）';
    bar.appendChild(undoBtn);
    var redoBtn = el('button', '', '↷ 重做');
    redoBtn.style.cssText = btnCss('#94a3b8');
    redoBtn.title = '把剛剛復原的做回來（Ctrl+Y）';
    bar.appendChild(redoBtn);
    var speedSel = el('select', 'bk-speed');
    [['normal', '▶ 正常速度'], ['slow', '🐢 慢慢看'], ['step', '👣 一步一步'], ['fast', '⚡ 直接看結果']].forEach(function (o) {
      var op = el('option', '', o[1]); op.value = o[0]; speedSel.appendChild(op);
    });
    speedSel.title = '執行速度';
    if (opts.stepMs == null) bar.appendChild(speedSel);
    var nextBtn = el('button', '', '下一步 ▶');
    nextBtn.style.cssText = btnCss('#d97706');
    nextBtn.style.display = 'none';
    bar.appendChild(nextBtn);
    var loopTag = el('span', 'bk-looptag');
    bar.appendChild(loopTag);
    /* ★ 2026-12-16 程式區放大縮小（Scratch 右下角的 ＋ − ＝）：投影給全班看、程式太長時看全貌 */
    var zoomBox = el('span', 'bk-zoom');
    var zOut = el('button', '', '−'), zPct = el('span', '', '100%'), zIn = el('button', '', '＋'), zReset = el('button', '', '＝');
    zOut.title = '程式區縮小'; zIn.title = '程式區放大'; zReset.title = '回到原本大小';
    var tidyBtn = el('button', '', '🧹');
    tidyBtn.title = '整理積木：每一疊由上往下排整齊（Scratch 右鍵的「整理積木」）';
    zoomBox.appendChild(tidyBtn);
    zoomBox.appendChild(el('span', '', '🔍')); zoomBox.appendChild(zOut); zoomBox.appendChild(zPct); zoomBox.appendChild(zIn); zoomBox.appendChild(zReset);
    bar.appendChild(zoomBox);
    midBox.appendChild(bar);

    var msg = el('div');
    msg.style.cssText = 'margin-top:10px;font-size:14px;font-weight:700;line-height:1.7';
    midBox.appendChild(msg);

    /* ── 右：舞台 ── */
    var rightBox = el('div', 'bk-right');
    rightBox.appendChild(tag('舞台'));
    var sbar = el('div', 'bk-stagebar');
    var flagBtn = el('button', 'bk-flag');
    flagBtn.innerHTML = FLAG_SVG;
    flagBtn.title = '執行';
    flagBtn.setAttribute('aria-label', '執行');
    var stopBtn = el('button', 'bk-flag');
    stopBtn.innerHTML = STOP_SVG;
    stopBtn.title = '停止';
    stopBtn.setAttribute('aria-label', '停止');
    sbar.appendChild(flagBtn); sbar.appendChild(stopBtn);
    var stageWrap = el('div');
    stageWrap.appendChild(sbar);
    rightBox.appendChild(stageWrap);
    var stage = el('div', 'bk-stage');
    stage.style.cssText += ';width:100%;aspect-ratio:4/3';
    /* 畫筆軌跡畫在 canvas 上。1～3 關要畫正方形、正多邊形，
       沒有這層的話按「執行」只看得到小貓亂跑，看不出畫了什麼。 */
    /* opts.target（新制試做 2026-12-24）：要畫出的樣子，用淡線印在舞台上。[{ x1,y1,x2,y2 }…]，第一個點是起點 */
    if (opts.target && opts.target.length) {
      var tg = el('div');
      tg.style.cssText = 'position:absolute;inset:0;pointer-events:none';
      tg.innerHTML = '<svg viewBox="-240 -180 480 360" style="width:100%;height:100%;display:block" aria-hidden="true"><g stroke="#cbd5e1" stroke-width="5" stroke-linecap="round">' +
        opts.target.map(function (s) { return '<line x1="' + s[0] + '" y1="' + -s[1] + '" x2="' + s[2] + '" y2="' + -s[3] + '"/>'; }).join('') +
        '</g></svg>';
      stage.appendChild(tg);
    }
    var pen = el('canvas');
    pen.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    stage.appendChild(pen);
    var sprite = el('div', 'bk-sprite', '🐱');
    /* opts.robot（新制試做 2026-12-24，老師：不要用小貓）：自己畫的機器人，永遠站直，旁邊的小箭頭指出現在面朝哪裡 */
    var dirEl = null;
    if (opts.robot) {
      sprite.innerHTML = '<svg viewBox="-22 -22 44 44" style="width:1.06em;height:1.06em;display:block;overflow:visible" aria-label="機器人">' +
        '<g class="bk-dir"><path d="M27 0L19 -5.5V5.5z" fill="#f97316"/></g>' +
        '<path d="M0 -12V-17" stroke="#334155" stroke-width="2"/><circle cx="0" cy="-18" r="2.6" fill="#22d3ee"/>' +
        '<rect x="-16" y="-5" width="4" height="8" rx="2" fill="#334155"/><rect x="12" y="-5" width="4" height="8" rx="2" fill="#334155"/>' +
        '<rect x="-13" y="-12" width="26" height="21" rx="7" fill="#e2e8f0" stroke="#334155" stroke-width="2"/>' +
        '<rect x="-9" y="-7" width="18" height="10" rx="5" fill="#1e293b"/><circle cx="-4" cy="-2" r="2" fill="#67e8f9"/><circle cx="4" cy="-2" r="2" fill="#67e8f9"/>' +
        '<rect x="-7" y="10" width="14" height="7" rx="3" fill="#94a3b8" stroke="#334155" stroke-width="2"/></svg>';
      dirEl = sprite.querySelector('.bk-dir');
    }
    var bubble = el('div', 'bk-bubble');
    bubble.style.display = 'none';
    stage.appendChild(sprite); stage.appendChild(bubble);
    stageWrap.appendChild(stage);
    /* ★ 2026-12-16 舞台下方顯示座標（Scratch 也有）：第 4 關一直在用「定位到 x: y:」，
       滑鼠移到想要的位置就知道要填多少，不必用猜的。 */
    var coordEl = el('div', 'bk-coord');
    stageWrap.appendChild(coordEl);
    var mouseIn = null;
    /* ── 這一關要做出什麼 ─────────────────────────────
       ⚠️ 2026-08-11：這裡本來用 el()（textContent），
          而 opts.hint 傳進來的是 lv.task —— 裡面有 <b>副程式</b>。
          結果畫面上直接印出「<b>副程式</b>」這一串標籤。
          ★ 這裡的內容是**課程作者寫的**，不是學生輸入的，
            所以可以用 innerHTML。學生的自由輸入一律走 el()／textContent，
            這條界線不要因為方便就模糊掉。

       ★ 為什麼要有第二段（steps）
          原本只有一句 task，學生看完還是不知道「要拼成什麼樣子」。
          第二段講**結構**（先定義、再主程式、各要放什麼），
          但不講積木的順序與參數 —— 那是這一關要他自己排出來的。 */
    if (opts.guide) rightBox.appendChild(opts.guide);
    if (opts.hint || opts.steps) {
      var h = el('div', 'bk-goal');
      h.innerHTML =
        (opts.hint ? '<div class="bk-goal-h">🎯 ' + opts.hint + '</div>' : '') +
        (opts.steps ? '<ul class="bk-goal-s">' +
          opts.steps.map(function (t) { return '<li>' + t + '</li>'; }).join('') +
          '</ul>' : '');
      rightBox.appendChild(h);
    }

    wrap.appendChild(palBox); wrap.appendChild(midBox); wrap.appendChild(rightBox);
    host.appendChild(wrap);

    function tag(t) {
      var n = el('div', '', t);
      n.style.cssText = 'font-size:12px;font-weight:900;color:#64748b;margin-bottom:7px';
      return n;
    }
    /* ── 虛擬碼 ───────────────────────────────────────
       ★ 2026-08-17 老師：「整個說明太長了，能夠簡介完功能後，
         使用 pseudo code 的文字描述來引導嗎？」
         原本第 4 關右邊塞了 1 句任務＋10 條散文式說明（466 字），
         讀完還是要自己在腦中把它排成程式。
       ⇒ 改成把**程式的形狀**直接畫出來：縮排看得出誰包著誰，
         一眼就知道有幾塊、每一塊裡面有什麼。
       ★ 放在**那個角色自己的程式區正上方** —— 對照的時候眼睛不必跑來跑去。
       ⚠️ 內容是課程作者寫的（要用 <b> 標重點），所以用 innerHTML。
          學生的自由輸入一律走 textContent，這條界線不要因為方便就模糊掉。
       ⚠️ 用 <details> 是為了可以收起來：拼到後面已經記得的人，
          不必一直被它佔著螢幕。 */
    function pseudoBox(lines) {
      var d = global.document.createElement('details');
      d.className = 'bk-pseudo';
      d.open = true;
      var sum = global.document.createElement('summary');
      sum.textContent = '📝 程式要長這樣';
      d.appendChild(sum);
      var pre = global.document.createElement('pre');
      pre.innerHTML = (typeof lines === 'string') ? lines : lines.join('\n');
      d.appendChild(pre);
      /* ★ 每一關都要講的兩件事，寫在模組裡 ——
         讓每一關自己在 build 裡寫一遍的話，總有幾關會忘記。 */
      var note = el('div', 'bk-psnote',
        '往右縮排＝包在上面那塊積木的肚子裡。名字（副程式、變數）可以自己取，'
        + '但兩邊要用同一個。'
        + (/？/.test(String(lines)) ? '　❓ 是這一關要你自己想出來的數字。' : ''));
      d.appendChild(note);
      return d;
    }
    function btnCss(bg) {
      return 'background:' + bg + ';color:#fff;border:0;border-radius:10px;padding:9px 15px;' +
             'font-weight:700;font-size:14px;cursor:pointer';
    }

    /* ── 畫積木 ── */
    function renderBlock(node, isTemplate) {
      var d = DEFS[node.id], c = CATS[d.tint || d.cat];
      if (d.shape === 'reporter') return renderReporter(node, isTemplate);
      /* ⚠️ 「如果…否則」（c2）也是 C 型：原本少了 bk-c，整塊被裁成一般積木的形狀 ——
         積木照字長變寬之後，嘴巴裡比較長的積木會被裁掉一截。 */
      var b = el('div', 'bk' + (d.shape === 'hat' ? ' hat' : '') + (d.shape === 'c' || d.shape === 'c2' ? ' bk-c' : ''));
      /* 「定義」在 Scratch 是一頂帽子，下面直接接積木（不是包起來的 C 型）—— 資料照舊是 C 型，只有畫法照 Scratch */
      if (isDefine(node.id)) b.classList.add('bk-def');
      /* 「重複無限次」「分身刪除」在 Scratch 底下是平的（後面接不了東西） */
      if (node.id === 'control.forever' || node.id === 'control.delclone') b.classList.add('bk-cap');
      b.style.setProperty('--c', c.color);
      b.style.setProperty('--d', c.dark || c.color);      // 邊線
      b.style.setProperty('--bk-canvas', '#f9f9f9');   // C 型積木「嘴巴」露出的底色
      /* ⚠️ 一定要關掉原生拖曳。瀏覽器看到「按住有文字的元素在移動」
         會自己啟動 HTML5 drag，而原生 drag 一開始，pointermove 就不再觸發 ——
         拖曳整個斷掉，放開時當然什麼也沒發生。
         user-select:none 擋不住這件事，要明確設 draggable=false。 */
      b.draggable = false;
      b.addEventListener('dragstart', function (ev) { ev.preventDefault(); });
      b.dataset.uid = node.uid;
      b.dataset.id = node.id;
      b._node = node;
      if (picked && node === picked && !isTemplate) b.classList.add('bk-picked');

      // label 裡的 %n / %s 換成輸入框
      var parts = d.look ? [] : d.label.split(/(%n|%s|%flag)/), ai = 0;
      var head = el('div', 'bk-row');
      if (d.look) head.appendChild(buildLook(d.look, node, isTemplate, { ai: 0 }));
      parts.forEach(function (p) {
        if (p === '%flag') {
          head.appendChild(svgSpan(FLAG_SVG));
        } else if (p === '%n' || p === '%s') {
          head.appendChild(renderHole(node, ai, p, isTemplate));
          ai++;
        } else if (p) {
          head.appendChild(decorate(p, node.id));
        }
      });
      b.appendChild(head);

      if (d.shape === 'c' || d.shape === 'c2') {
        var slot = el('div', 'bk-slot bk-stack');
        slot.dataset.slot = '1';
        b.appendChild(slot);
        /* c2（如果…否則）：中間插一條「否則」，再開第二個容器。
           ★ 中間那一條要看得出來是同一塊積木的一部分，不是兩塊疊在一起 ——
             所以用同一個 --c 顏色，只在文字上區分。 */
        if (d.shape === 'c2') {
          var mid = el('div', 'bk-else', '否則');
          b.appendChild(mid);
          var slot2 = el('div', 'bk-slot bk-stack');
          slot2.dataset.slot = '2';
          b.appendChild(slot2);
          if (!isTemplate) fill(slot2, node.children2);
        }
        var foot = el('div', 'bk-foot');
        b.appendChild(foot);
        if (!isTemplate) fill(slot, node.children);
      }

      b.addEventListener('pointerdown', function (e) { press(e, node, b, isTemplate); });
      if (!isTemplate) b.addEventListener('contextmenu', function (e) { e.preventDefault(); e.stopPropagation(); ctxMenu(e, node); });
      return b;
    }

    /* 一個「空格」：可以打字，也可以被拖一顆橢圓積木進來。
       DOM 上掛 _node/_idx，拖曳時才知道要塞進誰的第幾格。 */
    function renderHole(node, idx, kind, isTemplate, inRep) {
      var hole = el('span', 'bk-hole');
      hole._node = node; hole._idx = idx; hole._tpl = !!isTemplate;
      var v = node.args[idx];
      if (v && typeof v === 'object') {           // 裡面已經有一顆橢圓積木
        hole.appendChild(renderReporter(v, false, node, idx));
      } else if (menuOf(node.id, idx)) {
        hole.appendChild(renderSelect(node, idx, menuOf(node.id, idx), isTemplate));
      } else if ((node.id === 'data.var' || node.id === 'arg.param') && idx === 0) {
        /* ★ 2026-12-28 變數、參數的名字就是字，不是輸入框：原本是（唯讀的）輸入框，**抓著名字拖不動**，
           學生最自然就是抓名字。參數改名在「定義」上改，這裡會跟著變（renameParam）。 */
        hole.appendChild(el('span', 'bk-name', v == null || v === '' ? '　' : String(v)));
      } else if ((BOOL_ARGS[node.id] || []).indexOf(idx) >= 0) {
        hole.classList.add('bk-hole-b');                  // 空的判斷格：六角形、不能打字
        hole.appendChild(el('span', 'bk-hb'));
      } else {
        var i = el('input', 'bk-in' + (kind === '%s' ? ' s' : ''));
        i.value = v == null ? '' : v;
        if (CALL_IDS[node.id] != null && idx === 0) i.classList.add('bk-callname');   // 呼叫積木的名字在 Scratch 就是字
        if (kind === '%n' && !(typeof v === 'string' && v.trim() !== '' && isNaN(Number(v)))) i.type = 'number';     // 先填好文字的（例如 狀態 設為「搬運中」）就當文字格
        /* ⚠️ 橢圓（回報值）裡的空格要用小一號的尺寸。
           這裡不能靠 closest('.bk-rep') 判斷 —— 這個時候
           input 還沒被掛進 DOM，closest 一定回 null。
           所以由呼叫端明講「我在橢圓裡」。 */
        fitIn(i, inRep);
        i.addEventListener('input', function () {
          fitIn(i, inRep);
          if (!isTemplate && !i._rem) { remember(); i._rem = true; }   // 一次打字只記一筆復原
          var before = node.args[idx];
          node.args[idx] = i.value;
          /* 改的是「定義」上的參數名 → 定義裡面已經放好的橢圓要跟著改。
             不跟的話那些橢圓會突然指向一個不存在的參數，
             程式默默停止運作而畫面上完全看不出來 —— 最糟的一種壞法。
             真的 Scratch 也是這樣連動的。 */
          if (isDefine(node.id) && idx >= 1 && idx <= DEFINE_IDS[node.id]) {
            renameParam(node, String(before).trim(), i.value.trim());
            drawPalette();
          }
          if (!isTemplate) changed();
        });
        i.addEventListener('blur', function () { i._rem = false; });
        /* 正在打字的格子留給它選字；還沒在打字的格子，按著拖就是拖整塊積木、點一下才是打字（Scratch 也是）——見 press() */
        i.addEventListener('pointerdown', function (e) { if (document.activeElement === i) e.stopPropagation(); });
        hole.appendChild(i);
      }
      return hole;
    }

    /** 這一格有沒有下拉選單（這一關的設定優先，例如第 4 關的造型名稱） */
    function menuOf(id, idx) {
      var m = (opts.menus || {})[id] || MENUS[id];
      if (m && m[idx]) return m[idx];
      /* ★ 變數名稱那一格：Scratch 是下拉選單（從已經建立的變數裡挑），不是打字 */
      var d = DEFS[id] || {}, k = (d.idArgs || []).indexOf(idx);
      if ((d.listArgs || []).indexOf(idx) >= 0) { var LL = Object.keys((opts.stage || {}).lists || {}); return LL.length ? LL : ['原始資料', '已排序資料']; }
      if (id === 'data.var') return null;             // 變數橢圓本身是固定的名字（見 renderHole），不是選單
      if (k >= 0 && (d.idNs || [])[k] === 'var' && levelVars().length) return levelVars();
      return null;
    }
    /** 這一關有哪些變數：從參考答案、其他解法、積木盒、舞台監看設定收集 */
    var _lvVars = null;
    function levelVars() {
      if (_lvVars) return _lvVars;
      var out = (opts.vars || []).slice();
      function add(v) { v = String(v == null ? '' : v).trim(); if (v && out.indexOf(v) < 0) out.push(v); }
      function walk(list) {
        (list || []).forEach(function (n) {
          if (!n || typeof n !== 'object') return;
          var d = DEFS[n.id] || {};
          (d.idArgs || []).forEach(function (ai, k) { if ((d.idNs || [])[k] === 'var') add((n.args || [])[ai]); });
          (n.args || []).forEach(function (a) { if (a && typeof a === 'object') walk([a]); });
          walk(n.children); walk(n.children2);
        });
      }
      walk(opts.goal);
      (opts.palette || []).forEach(function (p) { if (p && typeof p === 'object') walk([p]); });
      (opts.sprites || []).forEach(function (sp) { walk(sp.goal); (sp.alts || []).forEach(function (a) { walk(a.goal); }); });
      (opts.alts || []).forEach(function (a) { walk(a.goal); });
      Object.keys((opts.stage || {}).pointers || {}).forEach(function (k) { (opts.stage.pointers[k] || []).forEach(add); });
      Object.keys((opts.stage || {}).range || {}).forEach(function (k) { (opts.stage.range[k] || []).forEach(add); });
      _lvVars = out;
      return out;
    }
    /* ★ 2026-12-16 積木上寫死的字，照 Scratch 標出它是什麼：
         變數 → 橘色橢圓；「變數 X 設為」的 X、清單名稱、隨機位置／鼠標位置／自己 → 下拉選單樣式（▾）；
         詢問的答案 → 淺藍橢圓；數字、「文字」 → 白色橢圓。
       ⚠️ 只改畫法：文字一個字都沒變（「」只是藏起來），判分、虛擬碼、測試讀到的字都一樣。 */
    var TOK_RE = /「[^」]*」|詢問的答案|原始資料|已排序資料|最小值位置|資料位置|插入位置|開始位置|結束位置|目標資料|新牌|位置|隨機 位置|鼠標 位置|自己|-?\d+(?:\.\d+)?/g;
    /** 照 LOOKS 的記號畫出一層包一層的積木（六角形、橢圓、下拉） */
    var OPEN = { '⟨': '⟩', '⦅': '⦆', '⟦': '⟧', '⁅': '⁆' };
    function buildLook(str, node, isTemplate, ctr) {
      var frag = document.createDocumentFragment(), i = 0, buf = '';
      function flush() { if (buf) { frag.appendChild(el('span', '', buf)); buf = ''; } }
      while (i < str.length) {
        var two = str.substr(i, 2), ch = str.charAt(i);
        if (two === '%n' || two === '%s') { flush(); frag.appendChild(renderHole(node, ctr.ai++, two, isTemplate, true)); i += 2; continue; }
        if (OPEN[ch]) {
          flush();
          var close = OPEN[ch], depth = 0, j = i;
          for (; j < str.length; j++) { var c2 = str.charAt(j); if (c2 === ch) depth++; else if (c2 === close && --depth === 0) break; }
          var inner = str.slice(i + 1, j), e2;
          if (ch === '⁅') e2 = el('span', 'bk-q', inner);
          else if (ch === '⟦') e2 = el('span', 'bk-tok bk-tok-dd bk-dd-' + inner.charAt(0), inner.slice(1));
          else if (ch === '⟨') { e2 = el('span', 'bk-lk bk-lk-hex'); e2.appendChild(buildLook(inner, node, isTemplate, ctr)); }
          else { e2 = el('span', 'bk-lk bk-lk-' + inner.charAt(0)); e2.appendChild(buildLook(inner.slice(1), node, isTemplate, ctr)); }
          frag.appendChild(e2);
          i = j + 1; continue;
        }
        buf += ch; i++;
      }
      flush();
      return frag;
    }
    var DD_FIXED = { '隨機 位置': 'motion.gotorandom', '鼠標 位置': 'motion.gotomouse', '自己': 'control.clone' };
    function decorate(text, id) {
      var frag = document.createDocumentFragment(), last = 0, m;
      var TOK = new RegExp(TOK_RE.source, 'g');          // 每次新的一份：「」裡面會遞迴呼叫，不能共用 lastIndex
      function plainText(t) { if (t) frag.appendChild(el('span', '', t)); }
      while ((m = TOK.exec(text))) {
        var t = m[0], before = text.slice(0, m.index), after = text.charAt(m.index + t.length);
        var node2 = null;
        if (t.charAt(0) === '「') {
          node2 = el('span', 'bk-tok bk-tok-lit');
          node2.appendChild(el('span', 'bk-q', '「'));
          node2.appendChild(decorate(t.slice(1, -1), id));
          node2.appendChild(el('span', 'bk-q', '」'));
        } else if (DD_FIXED[t]) {
          if (DD_FIXED[t] === id) node2 = el('span', 'bk-tok bk-tok-dd', t);
        } else if (t === '詢問的答案') node2 = el('span', 'bk-tok bk-tok-ans', t);
        else if (t === '原始資料' || t === '已排序資料') node2 = el('span', 'bk-tok bk-tok-dd bk-tok-list', t);
        else if (/^-?\d/.test(t)) {
          var pb = before.slice(-1), ok = (!pb || /[\s（(\/]/.test(pb)) && (!after || /[\s）)項秒個]/.test(after));
          if (ok) node2 = el('span', 'bk-tok bk-tok-lit', t);
        } else {
          node2 = /變數\s*$/.test(before) ? el('span', 'bk-tok bk-tok-dd', t) : el('span', 'bk-tok bk-tok-var', t);
        }
        if (!node2) continue;
        plainText(text.slice(last, m.index));
        frag.appendChild(node2);
        last = m.index + t.length;
      }
      plainText(text.slice(last));
      return frag;
    }
    function renderSelect(node, idx, list, isTemplate) {
      var sel = el('select', 'bk-sel');
      var SW = { '紅': '#e5484d', '橘': '#ff6b1e', '藍': '#0090ff', '綠': '#30a46c', '黃': '#ffb224', '紫': '#8e4ec6', '黑': '#333' };
      function paintSwatch() { if (node.id === 'sensing.touchcolor' || node.id === 'pen.color') { sel.classList.add('bk-swatch'); sel.style.backgroundColor = SW[sel.value] || ''; } }
      var v = node.args[idx] == null ? '' : String(node.args[idx]);
      /* 積木的預設值（例如「造型1」）不在這一關的選單裡 ⇒ 換成選單的第一項 */
      var dflt = (DEFS[node.id].args || [])[idx];
      if (list.indexOf(v) < 0 && v === String(dflt) && list.length) { v = list[0]; node.args[idx] = v; }
      var all = list.slice();
      if (v && all.indexOf(v) < 0) all.unshift(v);
      all.forEach(function (o) { var op = el('option', '', o); op.value = o; sel.appendChild(op); });
      sel.value = v;
      paintSwatch();
      sel.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      sel.addEventListener('change', function () {
        if (!isTemplate) remember();
        node.args[idx] = sel.value;
        paintSwatch();
        if (!isTemplate) changed();
      });
      return sel;
    }

    /** 橢圓形的回報值積木。owner/oidx 是「它現在被塞在誰的第幾格」 */
    function renderReporter(node, isTemplate, owner, oidx) {
      var d = DEFS[node.id], c = CATS[d.tint || d.cat];
      var r = el('span', 'bk-rep' + (BOOL[node.id] ? ' bk-bool' : ''));
      r.style.setProperty('--c', c.color);
      r.style.setProperty('--d', c.dark || c.color);
      r.draggable = false;
      r.addEventListener('dragstart', function (ev) { ev.preventDefault(); });
      r.dataset.uid = node.uid;
      r.dataset.id = node.id;
      if (picked && node === picked && !isTemplate) r.classList.add('bk-picked');
      var parts = d.label.split(/(%n|%s)/), ai = 0;
      parts.forEach(function (p) {
        if (p === '%n' || p === '%s') { r.appendChild(renderHole(node, ai, p, isTemplate, true)); ai++; }
        else if (p) r.appendChild(decorate(p, node.id));
      });
      r.addEventListener('pointerdown', function (e) {
        e.stopPropagation();                       // 不要連帶把外層的整塊積木拖走
        press(e, node, r, isTemplate, owner, oidx);
      });
      if (!isTemplate) r.addEventListener('contextmenu', function (e) { e.preventDefault(); e.stopPropagation(); ctxMenu(e, node); });
      return r;
    }

    /** 把定義內部所有指向 from 的參數橢圓改成 to */
    function renameParam(defNode, from, to) {
      if (!from || from === to) return;
      (function walk(list) {
        (list || []).forEach(function (n) {
          (n.args || []).forEach(function (a, i) {
            if (a && typeof a === 'object') {
              if (a.id === 'arg.param' && String(a.args[0]).trim() === from) a.args[0] = to;
              walk([a]);
            }
          });
          walk(n.children);
          walk(n.children2);
        });
      })(defNode.children);
    }

    /** 把一串 node 畫進容器，中間夾放置點 */
    /* ★ 2026-12-16 老師：「積木放置區應該要有一點可移動的自由度，Scratch 也是如此」
       程式區改成自由擺放：放在空白處就留在那裡，自成一疊；靠近別疊的接縫才吸上去。
       ⚠️ 資料還是同一條清單（判分、後端都不用改）：
          · 每一疊的第一塊記著位置（_pos），沒接帽子的那一疊另外標 _brk（自成一疊）；
          · 清單的順序 ＝ 畫面上由上而下（一樣高就由左而右）—— 判分照順序比，所以跟著畫面走。 */
    function isHead(list, i) {
      var n = list[i];
      return i === 0 || DEFS[n.id].shape === 'hat' || isDefine(n.id) || !!n._brk;
    }
    function segsOf(list) {
      var out = [];
      list.forEach(function (n, i) {
        if (isHead(list, i)) out.push({ start: i, end: i + 1 });
        else out[out.length - 1].end = i + 1;
      });
      return out;
    }
    /** 每一疊的頭：不是帽子、不是定義的就標 _brk；不是頭的拿掉位置記號 */
    function normalize(list) {
      list.forEach(function (n, i) {
        var head = isHead(list, i);
        if (!head) { delete n._brk; delete n._pos; return; }
        if (DEFS[n.id].shape !== 'hat' && !isDefine(n.id)) n._brk = true; else delete n._brk;
      });
    }
    /** 依畫面位置重新排清單（上 → 下，一樣高 → 左 → 右） */
    function sortSegs(list) {
      normalize(list);
      var segs = segsOf(list).map(function (g, k) { return { nodes: list.slice(g.start, g.end), k: k }; });
      segs.sort(function (a, b) {
        var pa = a.nodes[0]._pos, pb = b.nodes[0]._pos;
        if (!pa || !pb) return a.k - b.k;
        return (Math.abs(pa.y - pb.y) > 8 ? pa.y - pb.y : pa.x - pb.x) || a.k - b.k;
      });
      var flat = [];
      segs.forEach(function (g) { flat = flat.concat(g.nodes); });
      list.length = 0;
      Array.prototype.push.apply(list, flat);
    }
    /* ★ 2026-12-16 註解（Scratch 的黃色便條）：積木的註解貼在那一疊右邊；程式區的註解自己擺在任何地方 */
    function noteEl(text, onText, onDel) {
      var nt = el('div', 'bk-note'), h = el('div', 'bk-note-h'), x = el('button', '', '×'), ta = el('textarea');
      h.appendChild(el('span', '', '註解')); h.appendChild(x);
      ta.value = text || ''; ta.placeholder = '寫下你的想法…';
      ta.addEventListener('input', function () { onText(ta.value); changed(); });
      ta.addEventListener('keydown', function (ev) { ev.stopPropagation(); });
      x.addEventListener('click', function () { remember(); onDel(); redraw(); changed(); });
      nt.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
      nt.appendChild(h); nt.appendChild(ta);
      nt._ta = ta; nt._h = h;
      return nt;
    }
    function placeNotes(box) {
      var zl = zoomLv || 1, br = box.getBoundingClientRect();
      [].slice.call(box.querySelectorAll('.bk[data-uid]')).forEach(function (e) {
        var n = e._node;
        if (!n || n._cm == null) return;
        var seg = e.closest('.bk-seg'), er = e.getBoundingClientRect();
        var nt = noteEl(n._cm, function (v) { n._cm = v; }, function () { delete n._cm; });
        nt.classList.add('bk-note-b'); nt.dataset.for = n.uid;
        nt.style.left = ((seg ? seg.offsetLeft + seg.offsetWidth : 200) + 24) + 'px';
        nt.style.top = (br.height ? (er.top - br.top) / zl : (seg ? seg.offsetTop : 0)) + 'px';
        box.appendChild(nt);
      });
      (box._sp && box._isDef ? [] : (box._sp && box._sp.wsNotes) || []).forEach(function (w, wi) {
        var nt = noteEl(w.t, function (v) { w.t = v; }, function () { box._sp.wsNotes.splice(wi, 1); });
        nt.style.left = w.x + 'px'; nt.style.top = w.y + 'px';
        /* 程式區的註解可以拖著走（按住黃色那一條） */
        nt._h.addEventListener('pointerdown', function (ev) {
          ev.preventDefault();
          var sx = ev.clientX, sy = ev.clientY, x0 = w.x, y0 = w.y;
          function mv(e2) { w.x = Math.max(0, x0 + (e2.clientX - sx) / zl); w.y = Math.max(0, y0 + (e2.clientY - sy) / zl); nt.style.left = w.x + 'px'; nt.style.top = w.y + 'px'; }
          function up() { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); changed(); }
          document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
        });
        box.appendChild(nt);
      });
    }
    function focusNote(uid) {
      setTimeout(function () { var nt = midBox.querySelector('.bk-note[data-for="' + uid + '"] textarea'); if (nt) try { nt.focus({ preventScroll: true }); } catch (e) {} }, 0);
    }

    /** C 型積木的凹槽：照舊一塊接一塊（凹槽裡沒有自由擺放，Scratch 也是） */
    function fill(box, list) {
      box.innerHTML = '';
      box.classList.toggle('bk-has', !!list.length);
      box.appendChild(dropZone(list, 0));
      list.forEach(function (n, i) {
        box.appendChild(renderBlock(n, false));
        box.appendChild(dropZone(list, i + 1));
      });
    }
    /** 程式區、函式區：每一疊各自定位 */
    function fillArea(box, list) {
      var h0 = box.offsetHeight;
      box.innerHTML = '';
      box.classList.add('bk-free');
      normalize(list);
      var nextY = 10, maxB = 0;
      segsOf(list).forEach(function (g) {
        var head = list[g.start];
        var seg = el('div', 'bk-seg');
        seg._head = head;
        if (!head._pos) head._pos = { x: 10, y: nextY, auto: 1 };          // 還沒擺過（範例、舊草稿）⇒ 由上往下排
        else if (head._pos.auto) head._pos.y = nextY;                       // 系統排的那幾疊：上面那一疊變長，就跟著往下，不會疊在一起
        seg.style.left = head._pos.x + 'px';
        seg.style.top = head._pos.y + 'px';
        // 疊的最上面也可以接（帽子、定義上面不行）
        if (DEFS[head.id].shape === 'reporter') {                           // 單獨放著的橢圓、六角形：上下都不能接積木
          seg.classList.add('bk-seg-r'); seg.appendChild(renderBlock(head, false)); g.end = g.start;
        } else if (DEFS[head.id].shape !== 'hat' && !isDefine(head.id)) { var tz = dropZone(list, g.start); tz._top = head; seg.appendChild(tz); }
        for (var i = g.start; i < g.end; i++) {
          seg.appendChild(renderBlock(list[i], false));
          seg.appendChild(dropZone(list, i + 1));
        }
        box.appendChild(seg);
        var h = seg.offsetHeight || (g.end - g.start) * 44 + 20;
        nextY = Math.max(nextY, head._pos.y + h + 22);
        maxB = Math.max(maxB, head._pos.y + h);
      });
      if (!list.length) {
        box.appendChild(el('div', 'bk-empty', box._isDef
          ? '把「定義…」積木拖到這裡'
          : !opts.judge && box._sp && !(box._sp.goal || []).some(function (n) { return !isDefine(n.id); })
            ? '這一關只拼上面的「定義」，這裡不用放積木'
            : '把左邊的積木拖到這裡'));
      }
      placeNotes(box);
      /* 下面留一大片空白可以放新的一疊；拖曳中不縮小（不然拿起一大塊積木，空白處就不見了） */
      var hh = Math.max(box._isDef ? 120 : 300, maxB + 160);
      /* ⚠️ 2026-12-24 拖曳中高度完全不變：原本一拿起積木，空的函式區就從 120 長到 160，整個主程式往下跳 40px */
      box.style.height = drag && h0 ? h0 + 'px' : list.length ? hh + 'px' : '';
    }
    function dropZone(list, idx) {
      var z = el('div', 'bk-drop');
      z._list = list; z._idx = idx;
      return z;
    }
    function redraw() {
      SP.forEach(function (sp) {
        if (sp.defArea) { fillArea(sp.defArea, sp.defs); sp.defArea.classList.add('bk-stack'); }
        fillArea(sp.script, sp.program);
        sp.script.classList.add('bk-stack');
      });
      drawPalette();          // 定義上的參數名可能變了，調色盤要跟著換
      if (typeof fitZoom === 'function') fitZoom();
    }
    /** 所有程式區（判定與拖曳都要一起看） */
    function areas() {
      var out = [];
      SP.forEach(function (sp) { if (sp.defArea) out.push(sp.defArea); out.push(sp.script); });
      return out;
    }
    /** 一個角色的完整程式 = 它的函式區 ＋ 它的主程式 */
    function wholeOf(sp) { return sp.defs.concat(sp.program); }
    /** 全部角色串起來（給模擬器與 load 用；判定不走這裡 —— 判定是一個角色一份） */
    function whole() {
      var out = [];
      SP.forEach(function (sp) { out = out.concat(wholeOf(sp)); });
      return out;
    }
    function clearAll() { SP.forEach(function (sp) { sp.defs.length = 0; sp.program.length = 0; sp.wsNotes = []; if (sp.given) sp.program.push.apply(sp.program, revive(sp.given)); }); }

    /* ── 拖曳（pointer events：滑鼠、觸控、觸控筆都能用）── */
    var drag = null;
    var rejected = '';        // 這次拖曳被區域規則擋下的原因（放開時顯示）
    function startDrag(e, node, srcEl, isTemplate, owner, oidx, from) {
      if (!from && e.button != null && e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      remember();
      /* ★ 2026-12-24 抓哪裡，那裡就留在滑鼠底下（原本不管抓哪裡，積木都跳到「左上角再過去 30、16px」）。
         ⚠️ 要在重畫之前量，重畫之後原本那一塊就不在了。 */
      var at0 = from || { x: e.clientX, y: e.clientY }, sr = srcEl && srcEl.getBoundingClientRect(), zl = zoomLv || 1;
      var grab = sr && sr.width ? { x: at0.x - sr.left, y: at0.y - sr.top } : { x: 30, y: 16 };
      if (isTemplate) { grab.x *= zl; grab.y *= zl; }        // 積木盒不縮放，拿到程式區就照程式區的大小

      // 從調色盤拖 = 複製一塊新的；從程式區拖 = 搬移（先摘下來）
      var moving = isTemplate ? revive(plain([node]))[0] : node;      // 從積木盒拿：照積木盒上填好的值複製一塊
      /* ★ 2026-12-14：從程式區拖一塊，**接在它下面的積木一起走**（Scratch 就是這樣）。
         原本只拖走那一塊，下面的留在原地 —— 學生回 Scratch 會很不順手，
         而且想把一整段搬到別處時得一塊一塊搬。 */
      var moved = [moving];
      if (!isTemplate) {
        if (owner) {
          // 從別的積木的空格裡拉出來 → 那一格恢復成可以打字的欄位
          owner.args[oidx] = (DEFS[owner.id].args || [])[oidx];
          if (owner.args[oidx] == null) owner.args[oidx] = '';
        } else {
          /* ⚠️ 不知道它原本在哪一個角色的哪一區 —— 全部找一遍。
             找不到就當它已經被摘掉了（不要當成錯誤）。 */
          var holder = DEFS[node.id].shape === 'reporter' ? null : listHolding(node);
          if (holder) {
            var at = holder.indexOf(node);
            moved = holder.splice(at, tailOf(holder, at));
          } else {
            SP.some(function (sp) {
              return detach(sp.program, node) || detach(sp.defs, node);
            });
          }
        }
      }
      var isRep = DEFS[moving.id].shape === 'reporter';

      /* ⚠️ 縮放放在裡面那一層：zoom 加在外層的話，left／top 也會跟著被縮小，
         程式區縮到 80% 時，積木會飄到離滑鼠 50px 以外的地方（2026-12-24 實測）。 */
      var ghost = el('div', 'bk-ghost'), inner = el('div', 'bk-stack');
      moved.forEach(function (m, i) { if (i) inner.appendChild(el('div', 'bk-drop')); inner.appendChild(renderBlock(m, false)); });
      ghost.style.width = inner.style.width = 'max-content';   // 照積木自己的寬度（原本照抄來源寬度，字會被擠到第二行）
      if (zl !== 1) inner.style.zoom = zl;
      ghost.appendChild(inner);
      document.body.appendChild(ghost);

      drag = { node: moving, nodes: moved, ghost: ghost, inner: inner, grab: grab, zone: null, rep: isRep, tpl: !!isTemplate, h: 0 };
      drag.h = inner.getBoundingClientRect().height;
      scroller = scrollParent(host); lastPt = { x: e.clientX, y: e.clientY };
      if (autoTimer) clearInterval(autoTimer);
      autoTimer = setInterval(autoScroll, 30);
      rejected = '';
      document.body.classList.add('bk-dragging');   // 讓所有縫隙顯形
      if (isRep) document.body.classList.add('bk-rep-drag');   // 改成讓「空格」顯形
      document.addEventListener('dragstart', stopNativeDrag);
      moveGhost(e);
      if (!isTemplate) redraw();
      if (isRep) areas().forEach(function (a) { [].slice.call(a.querySelectorAll('.bk-hole')).forEach(function (h) { h.classList.toggle('bk-ok', fits(moving, h)); }); });
      if (from) onMove(e);            // 從「按下後移動」才開始拖：馬上找一次放置點（不必等下一次移動）

      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onUp);
      document.addEventListener('pointercancel', onUp);
    }
    function moveGhost(e) {
      drag.ghost.style.left = (e.clientX - drag.grab.x) + 'px';
      drag.ghost.style.top = (e.clientY - drag.grab.y) + 'px';
    }
    /* 找「該放到哪一道縫」。

       ⚠️ 前兩版都靠 document.elementFromPoint + closest() 去問
          「游標下面是誰」。那在瀏覽器裡很脆弱：只要有任何東西疊在上面
          （拖曳中的分身、transition 進行中的元素、瀏覽器自己的選取層），
          問到的就不是我們要的元素，於是判定成「沒有放置目標」，
          放開後積木就消失了 —— 也就是「拖不進去、放開不會停住」。

       改成純幾何：直接量所有縫隙的座標，挑離游標最近的一道。
       不問瀏覽器任何事，就沒有被誰擋住的問題。
       水平距離只給兩成權重，因為 C 型積木的凹槽是靠縮排區分的，
       主要仍看垂直位置。 */
    /* 橢圓、六角形積木要找的是「格子」，不是積木之間的縫。
       ★ 2026-12-28 老師：「組裝的完整度特別留意」「將變數放到判斷式內，或是條件的放置也都是重點」⇒ 照 Scratch 重寫：
         ① 形狀不合的格子不吸：橢圓（變數、數值）放不進六角形的條件格；下拉選單、積木的名字不是格子。
            （原本不分形狀，變數塞得進「如果」的條件格，也會把「變數〔位置▾〕設為」的選單換掉）
         ② 比「左端對左端」：手上那一塊的左端 ↔ 格子的左端。抓右邊、抓中間都一樣準。
            滑鼠直接指著格子也算，但分數差一點 —— 長的條件抓右邊時，滑鼠常常停在隔壁的格子上。
         ③ 一格套一格時選裡面那一格；空的格子優先（要換掉已經放好的，就對準它放）。
       ⚠️ 調色盤上的樣板不能放。 */
    function slotKind(n, idx) {
      if (menuOf(n.id, idx) || isDefine(n.id) || n.id === 'data.var' || n.id === 'arg.param') return '';
      var d = DEFS[n.id] || {};
      if ((d.idArgs || []).indexOf(idx) >= 0 || (d.listArgs || []).indexOf(idx) >= 0) return '';      // 積木、變數、清單的名字
      return (BOOL_ARGS[n.id] || []).indexOf(idx) >= 0 ? 'bool' : 'value';
    }
    function fits(node, h) {
      if (h._tpl) return false;
      var k = slotKind(h._node, h._idx);
      return k === 'value' || (k === 'bool' && !!BOOL[node.id]);
    }
    function nearestHole(x, y, node) {
      var best = null, bestD = Infinity, k = zoomLv || 1, gx = x - drag.grab.x, gy = y - drag.grab.y + drag.h / 2, bool = !!BOOL[node.id];
      areas().forEach(function (a) {
        [].slice.call(a.querySelectorAll('.bk-hole')).forEach(function (h) {
          if (!fits(node, h)) return;
          var b = h.getBoundingClientRect();
          if (!b.width) return;
          var cy = (b.top + b.bottom) / 2, full = typeof h._node.args[h._idx] === 'object' && !!h._node.args[h._idx];
          var dL = Math.sqrt(Math.pow(gx - b.left, 2) * 0.6 + Math.pow(gy - cy, 2));
          var ox = Math.max(b.left - x, 0, x - b.right), oy = Math.max(b.top - y, 0, y - b.bottom);
          var d = Math.min(dL, Math.sqrt(ox * ox + oy * oy) + 20 * k);
          if (full) {                                                            // 裡面還有合適的空格，就不要整個換掉
            var want = bool ? 'bool' : 'value';
            d += [].some.call(h.querySelectorAll('.bk-hole'), function (q) { return slotKind(q._node, q._idx) === want && typeof q._node.args[q._idx] !== 'object'; }) ? 34 * k : 24 * k;
          }
          if (bool && slotKind(h._node, h._idx) === 'value') d += 22 * k;      // 條件放進數值格：Scratch 可以，但多半是要放六角形那一格
          for (var up = h.parentNode; up && up !== a; up = up.parentNode) if (up.classList && up.classList.contains('bk-hole')) d -= 3 * k;   // 裡面那一格優先
          if (h === drag.zone) d -= 5 * k;                                      // 已經吸住的要離遠一點才放開，不會抖
          if (d < bestD) { bestD = d; best = h; }
        });
      });
      return bestD <= 46 * k ? best : null;
    }
    /** 格子裡原本有積木、又放了新的進去：能收進新積木唯一的空格就收進去（條件外面套「且／或」），不能就退到旁邊，不會不見 */
    function displace(old, neu, z) {
      if (!old || typeof old !== 'object') return '';
      var free = [];
      (neu.args || []).forEach(function (v, i) {
        var kd = slotKind(neu, i);
        if (v && typeof v === 'object') return;
        if (kd === 'bool' ? BOOL[old.id] : kd === 'value' && !BOOL[old.id]) free.push(i);
      });
      if (free.length === 1 || (free.length && BOOL[old.id])) { neu.args[free[0]] = old; return ''; }
      var box = z.closest('.bk-script'), sp = box && box._sp, r = z.getBoundingClientRect(), b = sp && sp.script.getBoundingClientRect(), k = zoomLv || 1;
      if (!sp) return '';
      /* 放在那一疊的右邊；右邊放不下就放下面 —— 不要壓在程式上 */
      var sg = z.closest('.bk-seg'), g = (sg || z).getBoundingClientRect();
      var gr = g.right + Math.max(0, drag.inner.getBoundingClientRect().width - r.width) + 20 * k, side = gr + 150 * k < b.right;      // 新的比較寬，那一疊會跟著變寬
      putLoose(sp, old, ((side ? gr : r.left) - b.left) / k + sp.script.scrollLeft, ((side ? r.top : g.bottom + 12 * k) - b.top) / k);
      return '原本那一塊移到旁邊了，還要用就拖回來，不用就拖回左邊的積木盒。';
    }
    /** 把橢圓、六角形積木單獨放在程式區 */
    function putLoose(sp, node, x, y) {
      node._pos = { x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)) }; node._brk = true;
      sp.program.push(node);
      sortSegs(sp.program);
    }

    function nearestZone(x, y, node) {
      var pad = 48;                                   // 邊緣外一點也算，手不必很準
      var box = null;
      areas().forEach(function (a) {
        var r = a.getBoundingClientRect();
        if (x >= r.left - pad && x <= r.right + pad &&
            y >= r.top - pad  && y <= r.bottom + pad) box = a;
      });
      if (!box) return null;

      /* 放置限制：定義積木只能放函式區的頂層，其他積木不能放函式區頂層。
         這不是刁難 —— 「定義」在真實 Scratch 也不能接在主程式下面，
         而且分開放才看得出「定義」與「呼叫」是兩件事。 */
      var isDef = node && isDefine(node.id);
      var all = [].slice.call(box.querySelectorAll('.bk-drop'));
      var zones = all.filter(function (z) {
        var top = z.parentNode === box;               // 頂層（不在 C 型積木的凹槽裡）
        if (!top) return true;                        // 凹槽裡一律可放
        return box._isDef ? isDef : !isDef;
      });
      if (!zones.length) {
        /* 游標在區域內但這塊積木不該放這裡。
           記下原因 —— 積木默默消失是最讓人困惑的失敗方式。 */
        rejected = box._isDef
          ? '函式區只放「定義…」積木，其他積木請放到下面的主程式。'
          : '「定義…」積木要放在上面的函式區，不能接在主程式裡。';
        return null;
      }

      /* ★ 自由擺放：帽子、定義那一疊不吸附（它們只能當一疊的頭）；
         其他的只有接頭靠近接縫才吸上去，否則就放在那裡自成一疊。 */
      var hd = drag && drag.nodes && drag.nodes[0];
      if (hd && (DEFS[hd.id].shape === 'hat' || isDefine(hd.id))) return null;
      /* ★ 2026-12-24 改成和 Scratch 一樣比「接頭對接頭」：手上那一塊的左上角 ↔ 接縫的左上角。
         原本比的是滑鼠的高度，看起來已經對齊了卻要再往下 16px 才吸得住。
         ⚠️ 接縫的位置在開始拖的時候量一次就好（影子出現會把下面推開，邊推邊量就會在兩道縫之間來回閃）。 */
      if (!drag.spots) drag.spots = measure();
      var gx = x - drag.grab.x, gy = y - drag.grab.y, k = zoomLv || 1;
      var br = box.getBoundingClientRect(), best = null, bestD = Infinity;
      drag.spots.forEach(function (p) {
        if (p.box !== box || zones.indexOf(p.z) < 0) return;
        if (box._isDef && p.z.parentNode && p.z.parentNode.classList.contains('bk-seg')) return;   // 函式區最外層只放「定義」
        var dx = gx - (p.x + br.left - box.scrollLeft), dy = gy - (p.y + br.top);
        if (p.z._top) dy = Math.min(Math.abs(dy), Math.abs(dy + drag.h));    // 接在一疊的最上面：手上那一塊的「下緣」靠近也算
        var d = Math.sqrt(dx * dx * 0.7 + dy * dy);                          // 左右寬鬆一點，上下決定接哪一道
        if (p.z === drag.zone) d -= 9 * k;                                    // 已經吸住的要離遠一點才放開，不會抖
        if (d < bestD) { bestD = d; best = p.z; }
      });
      return bestD <= 42 * k ? best : null;
    }
    /** 每一道接縫的位置（相對於它的程式區，捲動時不必重量） */
    function measure() {
      var out = [], k = zoomLv || 1;
      areas().forEach(function (a) {
        var ar = a.getBoundingClientRect();
        [].slice.call(a.querySelectorAll('.bk-drop')).forEach(function (z) {
          var r = z.getBoundingClientRect(), pv = z.previousElementSibling;
          out.push({ z: z, box: a, x: r.left - ar.left + a.scrollLeft, y: r.top - ar.top - ((pv ? pv.classList.contains('bk') : z.parentNode.parentNode && z.parentNode.parentNode.classList.contains('bk-def')) ? 6 * k : 0) });
        });
      });
      return out;
    }
    function mark(z, on) { if (drag.rep) z.classList.toggle('on', on); else showShadow(z, on); }
    /** 在要接的地方放一塊影子（和手上那一塊一樣大） */
    function showShadow(z, on) {
      z.classList.toggle('on', on);
      z.innerHTML = '';
      if (!on) return;
      var sh = drag.inner.cloneNode(true);
      sh.className = 'bk-stack bk-shadow'; sh.style.zoom = '';
      [].slice.call(sh.querySelectorAll('[data-uid]')).forEach(function (e) { e.removeAttribute('data-uid'); e.removeAttribute('data-id'); });
      z.appendChild(sh);
    }
    /** 游標在哪一個程式區裡（自由擺放用）；不在任何一區 ⇒ null */
    function areaAt(x, y) {
      var hit = null;
      areas().forEach(function (a) {
        var r = a.getBoundingClientRect();
        if (r.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) hit = a;
      });
      return hit;
    }
    /** 這一疊能不能自由放進這一區（函式區只放定義；主程式不放定義） */
    function freeOk(box, nodes) {
      var def = isDefine(nodes[0].id);
      if (box._isDef && !def) return '函式區只放「定義…」積木，其他積木請放到下面的主程式（或接進定義裡面）。';
      if (!box._isDef && def && SP.some(function (sp) { return sp.defArea; })) return '「定義…」積木要放在上面的函式區。';
      return '';
    }

    function onMove(e) {
      if (!drag) return;
      e.preventDefault();          // 順手擋掉行動裝置的捲動與長按選字
      moveGhost(e);
      lastPt = { x: e.clientX, y: e.clientY };
      findZone(e.clientX, e.clientY);
    }
    function findZone(x, y) {
      // 不再需要「先把分身藏起來再問瀏覽器」——現在只量座標，分身不影響
      rejected = '';
      var trash = !drag.tpl && overPal(x, y);
      palWrap.classList.toggle('bk-trash', trash);
      var z = trash ? null : (drag.rep ? nearestHole(x, y, drag.node) : nearestZone(x, y, drag.node));
      if (z === drag.zone) return;
      if (drag.zone) mark(drag.zone, false);
      drag.zone = z;
      if (z) mark(z, true);
    }
    /** 游標在左邊積木盒上 ＝ 刪除區（Scratch 就是把積木拖回積木盒來刪） */
    function overPal(x, y) {
      if (x == null) return false;
      var r = palWrap.getBoundingClientRect();
      return !!r.width && x >= r.left && x <= r.right && y >= r.top - 20 && y <= r.bottom + 20;
    }
    /* ★ 2026-12-16 拖到畫面上下邊緣就自動捲動 —— 4-2-3、6-3-2 的程式比畫面長，
       原本要先放下、捲一下、再拖一次。 */
    var scroller = null, lastPt = null, autoTimer = null;
    function scrollParent(n) {
      for (var p = n && n.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
        var oy = getComputedStyle(p).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 4) return p;
      }
      return null;                                   // null ＝ 整頁捲動
    }
    function autoScroll() {
      if (!drag || !lastPt) return;
      var top = 0, bottom = window.innerHeight || 0;
      if (scroller) { var r = scroller.getBoundingClientRect(); top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom); }
      var edge = 60, dy = 0;
      if (lastPt.y < top + edge) dy = -Math.ceil((top + edge - lastPt.y) / edge * 16);
      else if (lastPt.y > bottom - edge) dy = Math.ceil((lastPt.y - (bottom - edge)) / edge * 16);
      if (!dy) return;
      try { if (scroller) scroller.scrollTop += dy; else window.scrollBy(0, dy); } catch (e) { return; }
      findZone(lastPt.x, lastPt.y);                  // 底下的積木移動了，重新找放置點
    }
    function stopNativeDrag(ev) { ev.preventDefault(); }

    function onUp(e) {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
      document.removeEventListener('dragstart', stopNativeDrag);
      document.body.classList.remove('bk-dragging');
      document.body.classList.remove('bk-rep-drag');
      [].slice.call(midBox.querySelectorAll('.bk-hole.bk-ok')).forEach(function (h) { h.classList.remove('bk-ok'); });
      if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
      palWrap.classList.remove('bk-trash');
      if (!drag) return;
      var z = drag.zone;
      var cancel = e && e.type === 'pointercancel';
      var toPal = !cancel && !!e && !drag.tpl && overPal(e.clientX, e.clientY);
      if (toPal) z = null;
      /* ★ 2026-12-16 放在空白處 ⇒ 放回原位，不再直接刪掉（國中生很容易手滑）。
         要刪除：拖回左邊積木盒，或點一下積木再按 Delete。從積木盒拖出來沒放好的，就當作沒拿。 */
      /* 沒吸附到接縫、游標在程式區裡 ⇒ 放在那裡自成一疊（Scratch 就是這樣） */
      var fbox = (!z && !toPal && !cancel && e) ? areaAt(e.clientX, e.clientY) : null;
      var fwhy = fbox ? freeOk(fbox, drag.nodes) : '';
      if (fbox && !fwhy) {
        var r0 = fbox.getBoundingClientRect(), zl = zoomLv || 1;
        var head = drag.nodes[0];
        head._pos = { x: Math.max(0, Math.round((e.clientX - drag.grab.x - r0.left) / zl - (fbox.clientLeft || 0) + fbox.scrollLeft)),
                      y: Math.max(0, Math.round((e.clientY - drag.grab.y - r0.top) / zl - (fbox.clientTop || 0))) };
        if (DEFS[head.id].shape !== 'hat' && !isDefine(head.id)) head._brk = true;
        var flist = fbox._isDef ? fbox._sp.defs : fbox._sp.program;
        Array.prototype.push.apply(flist, drag.nodes);
        sortSegs(flist);
        drag.ghost.remove(); drag = null;
        redraw(); say(''); changed();
        return;
      }
      if (fwhy) rejected = fwhy;
      if (!z && !drag.tpl && !toPal) {
        var why0 = rejected;
        drag.ghost.remove(); drag = null;
        var back = undoStack.pop();
        if (back) restore(JSON.parse(back)); else redraw();
        say((why0 ? why0 + ' ' : '') + '↩ 積木放回原位了。要刪除，就把它拖回左邊的積木盒（或點一下再按 Delete）。');
        return;
      }
      if (toPal) rejected = '🗑 已刪除（按「↶ 復原」可以拿回來）。';
      if (z) {
        z.classList.remove('on');
        var moved0 = '';
        if (drag.rep) { var old = z._node.args[z._idx]; delete drag.node._brk; delete drag.node._pos; z._node.args[z._idx] = drag.node; moved0 = displace(old, drag.node, z); }    // 放進格子
        else {
          var h0 = drag.nodes[0];
          delete h0._brk; delete h0._pos;
          if (z._top) {                                    // 接在一疊的最上面：新的頭接手原本的位置
            h0._pos = z._top._pos; h0._brk = true;
            delete z._top._brk; delete z._top._pos;
          }
          Array.prototype.splice.apply(z._list, [z._idx, 0].concat(drag.nodes));   // 接進積木串（整串）
        }
      }
      // 沒放在任何放置點 = 丟掉（等於刪除積木）
      var why = z ? (moved0 || '') : rejected || (drag.rep && !toPal && !cancel ? '這一塊要放進格子裡，或先放在程式區的空白處。' : '');
      drag.ghost.remove();
      drag = null;
      redraw();
      say(why);
      changed();
    }
    /** 從樹裡把某個節點摘掉（可能在巢狀裡） */
    function detach(list, node) {
      for (var i = 0; i < list.length; i++) {
        if (list[i] === node) { list.splice(i, 1); return true; }
        if (list[i].children && detach(list[i].children, node)) return true;
        if (list[i].children2 && detach(list[i].children2, node)) return true;
      }
      return false;
    }

    /* ── 執行：在小舞台上跑一遍 ── */
    var st, ctx;
    var PEN_COLORS = { '紅':'#e5484d', '橘':'#ff6b1e', '藍':'#0090ff', '綠':'#30a46c',
                       '黃':'#ffb224', '紫':'#8e4ec6', '黑':'#333' };
    /** 答對的舞台特效；再按一次執行（resetStage）就收起來 */
    function party() {
      endParty();
      stopAll(true); resetStage();
      var COL = ['#f87171', '#fbbf24', '#34d399', '#38bdf8', '#a78bfa', '#f472b6'], T = opts.target || [], h = '', i;
      for (i = 0; i < 26; i++) h += '<i class="st" style="left:' + (i * 37 % 97 + 1) + '%;top:' + (i * 53 % 89 + 3) + '%;animation-delay:-' + (i % 8) * 0.2 + 's"></i>';
      var step = Math.min(0.09, 1 / Math.max(1, T.length));
      h += '<svg viewBox="-240 -180 480 360" aria-hidden="true">' + T.map(function (s, k) {
        var c = COL[(opts.party.group ? opts.party.group[k] : Math.floor(k / Math.max(1, opts.party.per || 4))) % COL.length];
        return '<line pathLength="1" x1="' + s[0] + '" y1="' + -s[1] + '" x2="' + s[2] + '" y2="' + -s[3] + '" stroke="' + c + '" color="' + c + '" style="animation-delay:' + (0.3 + k * step).toFixed(2) + 's"/>';
      }).join('') + '</svg>';
      for (i = 0; i < 34; i++) {
        var a = i / 34 * Math.PI * 2, d = 90 + i * 61 % 90;
        h += '<i class="cf" style="background:' + COL[i % 6] + ';animation-delay:' + (1.05 + i % 5 * 0.05).toFixed(2) + 's;--x:' + Math.round(Math.cos(a) * d * 1.35) + 'px;--y:' + Math.round(Math.sin(a) * d) + 'px;--r:' + (i * 97 % 720 - 360) + 'deg"></i>';
      }
      partyEl = el('div', 'bk-party');
      partyEl.innerHTML = h + '<b>' + (opts.party.text || '答對了！') + '</b>';
      stage.insertBefore(partyEl, pen);
      stage.classList.add('bk-won');
      previewGame();
    }
    var partyEl = null;
    function endParty() { if (partyEl) { partyEl.remove(); partyEl = null; } stage.classList.remove('bk-won'); }

    function resetStage() {
      endParty();
      sprite = mainA ? mainA.el : sprite; bubble = mainA ? mainA.bubble : bubble;
      actors.forEach(function (a) { [a.el, a.bubble].concat(a.dots, a.tag || []).forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); }); });
      actors = [];
      segs = [];
      sprite.style.display = GAME ? 'none' : '';
      st = { x: opts.start ? opts.start[0] : 0, y: opts.start ? opts.start[1] : 0, dir: 90, size: 1, down: false, color: '#0000ff' };   // opts.start：自動站在圖案的起點
      if (mainA) mainA.st = st;
      // canvas 的像素尺寸要跟著實際版面走，不然畫出來會糊掉或偏移
      var w = stage.clientWidth || 240, h = stage.clientHeight || 180;
      pen.width = w; pen.height = h;
      ctx = pen.getContext ? pen.getContext('2d') : null;
      if (ctx) { ctx.clearRect(0, 0, w, h); ctx.lineWidth = 3; ctx.lineCap = 'round'; }
      paint(); bubble.style.display = 'none';
    }
    /* Scratch 舞台就是 480×360、原點在正中央、y 向上。
       ★ 這裡一定要照抄，不能拿畫面上的像素當座標：
         我們的小舞台只有 230 像素寬，若把座標當像素用，x 只到 ±115，
         老師課堂檔案裡的「定位到 x:-140」就會畫到框外，
         學生在 Scratch 看到的圖和這裡看到的不一樣 —— 那比不畫還糟。 */
    var STAGE_W = 480, STAGE_H = 360;
    function sx() { return pen.width / STAGE_W; }
    function sy() { return pen.height / STAGE_H; }

    /** 舞台座標（中心為原點、y 向上）→ canvas 座標 */
    function toCanvas(x, y) {
      return [pen.width / 2 + x * sx(), pen.height / 2 - y * sy()];
    }
    function drawTo(x0, y0, x1, y1) {
      if (!st.down) return;
      segs.push([x0, y0, x1, y1, st.color]);
      if (!ctx) return;
      var a = toCanvas(x0, y0), b = toCanvas(x1, y1);
      ctx.strokeStyle = st.color;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    function paint() {
      var w = stage.clientWidth, h = stage.clientHeight;
      var px = w / STAGE_W, py = h / STAGE_H;          // 小貓也要用同一套換算，否則會和筆跡對不上
      /* ★ 2026-12-14：角色大小跟著舞台（放大舞台時角色也跟著變大，碰撞範圍才對得上）；
         遊戲關卡的角色小一點，不然幾隻蟲就塞滿舞台 */
      var fs = Math.max(GAME ? 12 : 16, Math.round((GAME ? 15 : opts.robot ? 24 : 34) * w / 240));
      sprite.style.fontSize = fs + 'px';
      var half = fs * 0.53;
      var cos = costumeOf(st);
      if (cos.emoji && sprite.textContent !== cos.emoji && st.costume) sprite.textContent = cos.emoji;
      sprite.style.display = st.visible === false || (GAME && mainA && sprite === mainA.el) ? 'none' : '';   // 遊戲關的角色是 actors，這一個不用出現
      sprite.style.left = (w / 2 + st.x * px - half) + 'px';
      sprite.style.top = (h / 2 - st.y * py - half) + 'px';
      sprite.style.transform = 'rotate(' + (st.dir - 90 + cos.tilt) + 'deg) scale(' + st.size + ')';   // 90 度＝朝右
      if (dirEl) { sprite.style.transform = 'scale(' + st.size + ')'; dirEl.setAttribute('transform', 'rotate(' + (st.dir - 90) + ')'); }
      if (bubble.style.display !== 'none') {
        bubble.style.left = Math.min(w - 160, w / 2 + st.x * px + 10) + 'px';
        bubble.style.top = Math.max(4, h / 2 - st.y * py - 52) + 'px';
      }
      if (sprite === (mainA && mainA.el)) showCoord();
    }
    /** 舞台下方那一行：角色在哪、面朝哪；滑鼠在舞台上時再加滑鼠座標 */
    function showCoord() {
      if (!coordEl) return;
      var t = '';
      if (!GAME && st) {
        var d = Math.round(st.dir) % 360; d = ((d + 179) % 360 + 360) % 360 - 179;   // Scratch 的方向是 -179～180
        t = (opts.robot ? '🤖' : '🐱') + ' x: ' + Math.round(st.x) + '　y: ' + Math.round(st.y) + '　方向: ' + d;
      }
      if (mouseIn) t += (t ? '　｜　' : '') + '🖱 x: ' + mouseIn.x + '　y: ' + mouseIn.y;
      coordEl.textContent = t;
    }
    function speak(t, ms) {
      var b = bubble, tok = (b._tok || 0) + 1;
      b._tok = tok; b.textContent = t; b.style.display = ''; paint();
      if (ms) setTimeout(function () { if (b._tok === tok) b.style.display = 'none'; }, ms);
    }

    /* ===================================================================
       執行引擎（2026-12-14 下學期全面升級）
       -------------------------------------------------------------------
       ★ 為什麼重寫：原本是「先把整支程式展開成一串動作，再照順序演」。
         那只適用畫圖題 —— 第 6～9 關的「重複直到…」要看清單**當下**的樣子才知道停不停，
         「詢問並等待」要等學生打字，第 4 關要兩個角色同時跑、跟著滑鼠動。
         ⇒ 改成一塊一塊**邊跑邊判斷**（generator：每跑一塊就停一下，交給排程器決定等多久）。
       ★ 跑到哪一塊，那一塊就亮黃色；外面包著它的迴圈／如果／呼叫亮邊框 ——
         學生看得到「現在第幾圈、在哪一個副程式裡」。
       ⚠️ 判定（check／judge）完全沒動：這裡只管「按下去會發生什麼」。
       ⚠️ 畫圖題的結果要和原本一模一樣（blocks.test.js 量線段）：
          重複最多 50 次、動作最多 400 步、副程式最多 8 層，都照舊。
       =================================================================== */
    var LCFG = opts.stage || {};                  // 這一關舞台的設定（清單、造型、遊戲、外圈代跑）
    var GAME = !!LCFG.game;
    var L0 = '原始資料', L1 = '已排序資料';
    /* MAX_ACT：一次最多跑幾塊（太長就停，畫圖題照舊快轉）；
       MAX_UNTIL：同一個「重複直到」最多轉幾圈 —— 轉到這裡還沒停，就是停止條件永遠不會成立（無窮迴圈）；
       MAX_REPEAT：「重複 N 次」最多 50 次（和原本一樣） */
    var MAX_ACT = 3000, MAX_ITER = 5000, MAX_UNTIL = 200, MAX_REPEAT = 50;
    var world = newWorld();
    var dataSet = null;                           // 這一組清單資料：每次執行都從這一組開始，🎲 才換
    var running = false, stopped = false, timer = null, frameTimer = null, waitingNext = null;
    var threads = [], actors = [], hl = [];
    var speedMode = opts.stepMs != null ? 'fixed' : 'normal';
    var DONE = { done: true }, TICK = { tick: true };
    var segs = [];                                // 畫過的線（舞台放大時重畫）

    function newWorld() {
      return { vars: {}, order: [], lists: {}, answer: null, mouse: { x: 0, y: 0, down: false },
               keys: {}, gone: 0 };
    }
    function listOf(name) { return world.lists[name] || (world.lists[name] = []); }
    function item(name, i) {
      var Lx = listOf(name); i = Math.floor(Number(i));      // 小數的項數：Scratch 是捨去，不是四捨五入
      return (i >= 1 && i <= Lx.length) ? Lx[i - 1] : '';
    }
    function V(name) { var v = world.vars[name]; return v == null ? 0 : v; }
    /* LCFG.local（新制試做 2026-12-24）：「僅適用當前角色」的變數名稱 —— 每個角色、每個分身各有一份 */
    function isLocal(name, T) { return !!(LCFG.local && T && T.actor && LCFG.local.indexOf(String(name).trim()) >= 0); }
    function VS(T) { return LCFG.local && T && T.actor && T.actor.vars ? Object.assign(Object.create(world.vars), T.actor.vars) : world.vars; }
    function setV(name, v, T) {
      name = String(name).trim();
      if (isLocal(name, T)) { (T.actor.vars = T.actor.vars || {})[name] = v; return; }
      if (!Object.prototype.hasOwnProperty.call(world.vars, name)) world.order.push(name);
      world.vars[name] = v;
    }
    function insertAt(name, i, v) {
      var Lx = listOf(name); i = Math.floor(Number(i));
      if (i >= 1 && i <= Lx.length + 1) Lx.splice(i - 1, 0, v);   // 和 Scratch 一樣：超過「長度＋1」什麼都不做
    }
    /* Scratch 的比較（Cast.compare）：兩邊都是數字才比大小，空白或文字就照字串比。
       ⚠️ 「詢問的答案」是學生打的字（字串），清單裡是數字 —— 不照這個規則的話「9」會大於「37」。 */
    function cmp(a, b) {
      var blank = function (x) { return x === '' || x == null || (typeof x === 'string' && x.trim() === ''); };
      var n1 = Number(a), n2 = Number(b);
      if (blank(a) || blank(b) || isNaN(n1) || isNaN(n2)) {
        var s1 = String(a == null ? '' : a).toLowerCase(), s2 = String(b == null ? '' : b).toLowerCase();
        return s1 < s2 ? -1 : (s1 > s2 ? 1 : 0);
      }
      return n1 < n2 ? -1 : (n1 > n2 ? 1 : 0);
    }

    /* ── 判斷（六角形積木）── */
    function evalBool(v, T) {
      if (!v || typeof v !== 'object') return false;     // 空的判斷格 ＝ 不成立（Scratch 也是）
      var a = v.args || [];
      switch (v.id) {
        case 'op.and': return evalBool(a[0], T) && evalBool(a[1], T);
        case 'op.or':  return evalBool(a[0], T) || evalBool(a[1], T);
        case 'sensing.mousedown': return !!world.mouse.down;
        case 'sensing.keydown':   return !!world.keys[String(a[0]).trim()];
        case 'sensing.touching':  return touching(T.actor, String(a[0]).trim());
        case 'sensing.touchcolor':return touchColor(T.actor, String(a[0]).trim());
        case 'op.gt': case 'op.lt': case 'op.eq': case 'list.contains': return evalArg(v, VS(T), T.params) === true;
      }
      return !!(parseFloat(evalArg(v, VS(T), T.params)) || 0);
    }
    /* 第 6～9 關的★自訂判斷積木：每一塊的意思就寫在它自己的字上 */
    function cond(n, T) {
      var a = n.args || [];
      switch (n.id) {
        case 'control.if': case 'control.ifelse': return evalBool(a[0], T);
        case 'control.ifless':    return cmp(item(L0, num1(a[0], T)), item(L0, num1(a[1], T))) < 0;
        case 'control.ifsmaller': return cmp(item(L0, V('資料位置')), item(L0, V('最小值位置'))) < 0;
        case 'control.ifmid':     return cmp(world.answer, item(L1, V('位置'))) > 0;
        case 'control.iffoundmid':return cmp(world.answer, item(L1, V('位置'))) === 0;
        case 'control.ifover':    return V('位置') > listOf(L0).length;
        case 'control.iffound':   return cmp(item(L0, V('位置')), V('目標資料')) === 0;
      }
      return false;
    }
    function untilCond(n) {
      switch (n.id) {
        case 'control.untilhalf':  return V('開始位置') > V('結束位置') || cmp(world.answer, item(L1, V('位置'))) === 0;
        case 'control.untilfound': return V('位置') > listOf(L0).length || cmp(world.answer, item(L0, V('位置'))) === 0;
        case 'control.untilempty': return listOf(L0).length === 0;
        case 'control.untilspot':  return cmp(item(L1, V('插入位置')), item(L0, 1)) > 0 || V('插入位置') > listOf(L1).length;
        /* 誘餌「重複直到 找到目標」只有一個條件：目標不在清單裡就永遠停不下來 —— 讓學生親眼看到 */
        case 'control.until':      return world.answer != null && cmp(world.answer, item(L0, V('位置'))) === 0;
      }
      return true;
    }
    function num1(v, T) { return parseFloat(evalArg(v, VS(T), T.params)) || 0; }

    /* ── 一條執行緒的狀態 ──
       sh：同一次執行共用（計數、停下來的原因、是不是遊戲）
       params／depth／ctx：每一層副程式自己的（ctx ＝ 外面包著它的積木，畫邊框用） */
    function newT(actor, defs, sh) {
      return { sh: sh || { act: 0, iter: 0, halt: '', game: GAME, loops: {} }, actor: actor, defs: defs || {},
               params: {}, depth: 0, ctx: [] };
    }
    function inside(T, n, params) {
      return { sh: T.sh, actor: T.actor, defs: T.defs, params: params || T.params,
               depth: T.depth + (params ? 1 : 0), ctx: T.ctx.concat([n]) };
    }
    function step(n, T, extra) {
      var o = { node: n, actor: T.actor, ctx: T.ctx, loops: T.sh.loops };
      if (extra) for (var k in extra) o[k] = extra[k];
      return o;
    }
    function loopGuard(T) {
      if (++T.sh.iter > MAX_ITER) { T.sh.halt = 'loop'; return true; }
      return false;
    }

    function* runList(list, T) {
      for (var i = 0; i < (list || []).length; i++) {
        if (T.sh.halt || stopped) return DONE;
        var r = yield* runNode(list[i], T);
        if (r === DONE) return DONE;
      }
    }
    function* runC(n, list, T) {                    // 跑 C 型積木裡面那一格
      return yield* runList(list, inside(T, n));
    }

    function* runNode(n, T) {
      if (!n || !DEFS[n.id] || isDefine(n.id)) return;     // 定義本身不執行
      var id = n.id, vals = evalArgs(n, VS(T), T.params), r, k;
      if (!T.sh.game && ++T.sh.act > MAX_ACT) { T.sh.halt = 'limit'; return DONE; }

      if (isCall(id)) {
        var d = T.defs[String(n.args[0]).trim()];
        yield step(n, T, { mark: true });                  // 先亮「呼叫」這一塊
        if (!d || T.depth >= 8) return;
        var np = {}, cnt = Math.min(CALL_IDS[id], DEFINE_IDS[d.id]);
        for (var q = 0; q < cnt; q++) np[String(d.args[q + 1]).trim()] = parseFloat(vals[q + 1]) || 0;
        return yield* runList(d.children, inside(T, d, np));
      }
      switch (id) {
        /* ── 迴圈 ── */
        case 'control.repeat': {
          var t = Math.max(0, Math.min(MAX_REPEAT, Math.round(parseFloat(vals[0])) || 0));
          for (k = 0; k < t; k++) {
            if (loopGuard(T)) return DONE;
            T.sh.loops[n.uid] = (k + 1) + '／' + t;
            yield step(n, T, { mark: true });
            r = yield* runC(n, n.children, T); if (r === DONE) return DONE;
            if (T.sh.game) yield TICK;
          }
          return;
        }
        case 'control.repeatlen': {
          var len = listOf(L0).length;                     // Scratch 在進迴圈時算一次
          for (k = 0; k < len; k++) {
            if (loopGuard(T)) return DONE;
            T.sh.loops[n.uid] = (k + 1) + '／' + len;
            yield step(n, T, { mark: true });
            r = yield* runC(n, n.children, T); if (r === DONE) return DONE;
            if (T.sh.game) yield TICK;
          }
          return;
        }
        case 'control.forever':
          for (var fv = 0; ; fv++) {
            if (!T.sh.game && (loopGuard(T) || fv > MAX_UNTIL)) { T.sh.halt = 'loop'; return DONE; }
            yield step(n, T, { mark: true });
            r = yield* runC(n, n.children, T); if (r === DONE) return DONE;
            yield TICK;
          }
        case 'control.untilhalf': case 'control.untilfound': case 'control.untilempty':
        case 'control.untilspot': case 'control.until':
          for (var it = 1; ; it++) {
            T.sh.loops[n.uid] = String(it);
            yield step(n, T, { mark: true });               // 每一圈開頭先「看一下停止條件」
            if (untilCond(n)) return;
            if (loopGuard(T)) return DONE;
            if (!T.sh.game && it > MAX_UNTIL) { T.sh.halt = 'loop'; return DONE; }
            r = yield* runC(n, n.children, T); if (r === DONE) return DONE;
            if (T.sh.game) yield TICK;
          }
        /* 真正的「重複直到 ⟨ ⟩」：每一圈開頭先看條件（和 Scratch 一樣，條件一開始就成立就一次都不跑） */
        case 'control.repeatuntil':
          for (var iu = 1; ; iu++) {
            T.sh.loops[n.uid] = String(iu);
            var stop = evalBool(n.args[0], T);
            yield step(n, T, { mark: true, yes: stop });
            if (stop) return;
            if (loopGuard(T)) return DONE;
            if (!T.sh.game && iu > MAX_UNTIL) { T.sh.halt = 'loop'; return DONE; }
            r = yield* runC(n, n.children, T); if (r === DONE) return DONE;
            if (T.sh.game) yield TICK;
          }
        /* ── 判斷 ── */
        case 'control.if': case 'control.ifless': case 'control.ifsmaller': {
          var ok1 = cond(n, T);
          yield step(n, T, { mark: true, yes: ok1 });
          if (ok1) return yield* runC(n, n.children, T);
          return;
        }
        case 'control.ifelse': case 'control.ifmid': case 'control.iffoundmid':
        case 'control.ifover': case 'control.iffound': {
          var ok2 = cond(n, T);
          yield step(n, T, { mark: true, yes: ok2 });
          return yield* runC(n, ok2 ? n.children : n.children2, T);
        }
        /* ── 變數（沒有畫面效果，但要亮給學生看） ── */
        case 'data.setvar': {
          /* Scratch 的變數可以放文字（例如「詢問的答案」）；看起來是數字的就存成數字 */
          var sv = vals[1], sn = Number(sv);
          setV(n.args[0], (sv === '' || sv == null) ? 0 : (typeof sv === 'boolean' ? String(sv) : (isNaN(sn) ? sv : sn)), T);
          break;
        }
        case 'list.delete': {
          var LD = listOf(String(n.args[0]).trim()), di = Math.floor(Number(vals[1]));
          if (di >= 1 && di <= LD.length) LD.splice(di - 1, 1);
          break;
        }
        case 'list.insert':    insertAt(String(n.args[1]).trim(), vals[2], vals[0]); break;
        case 'list.add':       listOf(String(n.args[1]).trim()).push(vals[0]); break;
        case 'list.deleteall': listOf(String(n.args[0]).trim()).length = 0; break;
        case 'data.changevar': setV(n.args[0], (parseFloat(VS(T)[String(n.args[0]).trim()]) || 0) + (parseFloat(vals[1]) || 0), T); break;
        case 'list.replace': {
          var LR = listOf(String(n.args[0]).trim()), ri = Math.floor(Number(vals[1]));
          if (ri >= 1 && ri <= LR.length) LR[ri - 1] = vals[2];
          break;
        }
        case 'list.setidx':    setV(n.args[0], parseFloat(vals[1]) || 0); break;
        case 'list.changeidx': setV(n.args[0], (parseFloat(V(String(n.args[0]).trim())) || 0) + (parseFloat(vals[1]) || 0)); break;
        case 'list.setlen':    setV(n.args[0], listOf(L1).length); break;
        case 'list.setmid':    setV('位置', Math.floor((V('開始位置') + V('結束位置')) / 2)); break;
        case 'list.tolo':      setV('開始位置', V('位置') + 1); break;
        case 'list.tohi':      setV('結束位置', V('位置') - 1); break;
        case 'list.settarget': setV('目標資料', world.answer == null ? '' : world.answer); break;
        case 'list.setmin':    setV('最小值位置', V('資料位置')); break;
        /* ── 清單 ── */
        case 'list.swap': {
          var A = listOf(L0), i1 = Math.round(parseFloat(vals[0])), i2 = Math.round(parseFloat(vals[1]));
          if (i1 >= 1 && i2 >= 1 && i1 <= A.length && i2 <= A.length) { var tmp = A[i1 - 1]; A[i1 - 1] = A[i2 - 1]; A[i2 - 1] = tmp; }
          break;
        }
        case 'list.takenext':  setV('新牌', item(L0, 1)); listOf(L0).shift(); break;
        case 'list.insertfirst': insertAt(L1, V('插入位置'), item(L0, 1)); break;
        case 'list.insertcard':  insertAt(L1, V('插入位置'), V('新牌')); break;
        case 'list.delfirst':  listOf(L0).shift(); break;
        /* ── 說話（內容要看清單當下的樣子）── */
        case 'list.say':            yield step(n, T, { say: String(item(L0, vals[0])) }); return;
        case 'looks.saycompare':    yield step(n, T, { say: '目前比對的數字是' + item(L0, V('位置')), secs: 0.5 }); return;
        case 'looks.saycomparemid': yield step(n, T, { say: '目前比對的數字是' + item(L1, V('位置')), secs: 0.5 }); return;
        case 'looks.saynone':       yield step(n, T, { say: '沒有符合的數字', secs: 2 }); return;
        case 'looks.sayfound': case 'looks.sayfoundmid':
                                    yield step(n, T, { say: '找到了，位於第' + V('位置') + '個數字', secs: 2 }); return;
        case 'looks.saytake':       yield step(n, T, { say: '目前取出的數字是' + item(L0, 1), secs: 2 }); return;
        case 'sensing.ask':
          yield step(n, T, { ask: String(vals[0] == null ? '' : vals[0]) });   // 排程器停下來等學生打字
          return;
        /* ── 分身（只有遊戲關卡真的會複製）── */
        case 'control.clone':
          if (T.sh.game) cloneActor(T.actor);
          break;
        case 'control.delclone':
          if (T.sh.game && T.actor && T.actor.clone) { killActor(T.actor); return DONE; }
          break;
      }
      yield step(n, T, { vals: vals });                     // 一般積木：交給 exec() 演
    }

    /* 第 6 關（選擇排序）只拼「找出最小值位置」這個副程式 ——
       外面那圈（挑出來 → 搬到已排序資料 → 從原始資料刪掉）由系統代跑，學生才看得到副程式真的在幫忙排序。 */
    function* harnessSel(T) {
      var d = null;
      whole().some(function (n) { if (isDefine(n.id)) { d = n; return true; } return false; });
      if (!d) { yield { harness: '先在函式區拼好「定義 找出最小值位置」，外圈才有東西可以呼叫。', actor: T.actor, ctx: [] }; return; }
      var name = String(d.args[0]).trim(), round = 0;
      while (listOf(L0).length && round < 30) {
        round++;
        yield { harness: '第 ' + round + ' 輪：呼叫「' + name + '」', actor: T.actor, ctx: [] };
        var r = yield* runNode({ uid: '_harness', id: 'my.call', args: [name] }, T);
        if (r === DONE || T.sh.halt) return;
        var p = V('最小值位置'), v = item(L0, p);
        if (v === '') {
          yield { harness: '⚠️ 最小值位置 是 ' + p + '，不在原始資料裡 —— 副程式哪裡記錯了？', actor: T.actor, ctx: [] };
          return;
        }
        yield { harness: '第 ' + round + ' 輪：說出找到的最小值', actor: T.actor, ctx: [], say: '目前從原始資料中找到的最小值是' + v, secs: 2 };
        listOf(L1).push(v); listOf(L0).splice(Math.round(p) - 1, 1);
        yield { harness: '第 ' + round + ' 輪：把第 ' + p + ' 項（' + v + '）搬到已排序資料', actor: T.actor, ctx: [], moved: true };
      }
      yield { harness: '說出排好的結果', actor: T.actor, ctx: [], say: '這' + round + '個數字由小排到大的順序是' + listOf(L1).join(' '), secs: 2 };
      var Ls = listOf(L1), up = Ls.every(function (v, i) { return !i || cmp(Ls[i - 1], v) <= 0; });
      yield { harness: up ? '✅ 原始資料空了 —— 已排序資料就是排好的結果。'
                          : '⚠️ 原始資料空了，可是已排序資料沒有由小到大 —— 副程式每一輪找到的不一定是最小的。', actor: T.actor, ctx: [] };
    }

    /* harness: 'once'（新制試做 2026-12-24）：點角色 ＝ 叫一次學生的副程式，再把結果念出來（LCFG.onceNote） */
    function* harnessOnce(T) {
      var d = null;
      whole().some(function (n) { if (isDefine(n.id)) { d = n; return true; } return false; });
      if (!d) { yield { harness: '先在函式區拼好副程式，才有東西可以叫。', actor: T.actor, ctx: [] }; return; }
      var name = String(d.args[0]).trim();
      yield { harness: '叫一次「' + name + '」', actor: T.actor, ctx: [] };
      var r = yield* runNode({ uid: '_harness', id: 'my.call', args: [name] }, T);
      if (T.sh.halt) return;
      var t = LCFG.onceNote ? LCFG.onceNote(V, item) : '跑完了';
      yield { harness: '跑完了', actor: T.actor, ctx: [], say: t, secs: 3 };
    }
    function harnessed() { return LCFG.harness === 'selection' || LCFG.harness === 'once'; }

    /** 某個角色（本尊）現在在哪；鼠標也可以 */
    function placeOf(name) {
      name = String(name).trim();
      if (name === '鼠標') return world.mouse;
      var o = actors.filter(function (x) { return x.name === name && x.alive && !x.clone; })[0];
      return o ? o.st : null;
    }
    /** 演奏一個音（60＝中央 Do，1 拍＝0.5 秒）。瀏覽器不給放聲音就只顯示音符 */
    var audio = null;
    function tone(note, sec) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC || !note || !sec || speedMode === 'fast') return;
        audio = audio || new AC();
        var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
        o.type = 'triangle'; o.frequency.value = 440 * Math.pow(2, (note - 69) / 12);
        g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + sec * 0.95);
        o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + sec);
      } catch (e) { /* 沒聲音不影響程式 */ }
    }

    /* ── 清單資料 ── */
    function genData() {
      var out = {};
      Object.keys(LCFG.lists || {}).forEach(function (name) {
        var sp = LCFG.lists[name] || {}, n = sp.data ? 0 : sp.n || 0, lo = sp.min || 1, hi = sp.max || 99, arr = sp.data ? sp.data.slice() : [];
        while (arr.length < n) {
          var x = lo + Math.floor(Math.random() * (hi - lo + 1));
          if (sp.unique === false || arr.indexOf(x) < 0) arr.push(x);
        }
        if (sp.sorted) arr.sort(function (a, b) { return sp.sorted === 'desc' ? b - a : a - b; });
        out[name] = arr;
      });
      dataSet = { lists: out };
    }
    function resetWorld() {
      var m = world.mouse, keys = world.keys;
      world = newWorld(); world.mouse = m; world.keys = keys;
      if (!dataSet && LCFG.lists) genData();
      if (dataSet) Object.keys(dataSet.lists).forEach(function (k) { world.lists[k] = dataSet.lists[k].slice(); });
      renderLists(); refreshMons();
    }

    /* ── 速度 ── */
    function stepFor(countFn) {
      if (speedMode === 'fixed') return Number(opts.stepMs) || 0;
      if (speedMode === 'fast') return 0;
      if (speedMode === 'step') return 0;
      var base;
      if (LCFG.pace) base = LCFG.pace;
      else {
        var n = countFn ? countFn() : 0;
        base = n ? Math.max(14, Math.min(280, 3000 / n)) : 280;   // 畫圖題：整段大約 3 秒（和原本一樣）
      }
      return speedMode === 'slow' ? Math.max(500, base * 2.5) : base;
    }
    function waitFactor() { return speedMode === 'fast' ? 0 : (speedMode === 'slow' ? 1.5 : 1); }
    /** 先「乾跑」一次數有幾步（不畫、不動清單本尊）—— 有「詢問」的程式數不出來，回 0 */
    function dryCount(make) {
      var saved = world, n = 0;
      world = newWorld();
      Object.keys(saved.lists).forEach(function (k) { world.lists[k] = saved.lists[k].slice(); });
      try {
        var g = make();
        for (;;) {
          var r = g.next();
          if (r.done) break;
          if (r.value.ask) { n = 0; break; }
          if (!r.value.tick) n++;
          if (n > 3000) break;
        }
      } catch (e) { n = 0; }
      world = saved;
      return n;
    }

    /* ── 亮起正在跑的積木 ── */
    function clearHL() {
      hl.forEach(function (e) { e.classList.remove('bk-run', 'bk-act'); }); hl = [];
      if (!running) [].slice.call(midBox.querySelectorAll('.bk-seg.bk-glow')).forEach(function (g) { g.classList.remove('bk-glow'); });
    }
    function byUid(uid) { return uid ? midBox.querySelector('[data-uid="' + uid + '"]') : null; }
    function highlight(s) {
      clearHL();
      /* Scratch：正在跑的那一疊整個發黃光 */
      [].slice.call(midBox.querySelectorAll('.bk-seg.bk-glow')).forEach(function (g) { g.classList.remove('bk-glow'); });
      var top0 = (s.ctx && s.ctx[0]) || s.node, te = top0 && byUid(top0.uid), sg = te && te.closest && te.closest('.bk-seg');
      if (sg) sg.classList.add('bk-glow');
      (s.ctx || []).forEach(function (c) { var e = byUid(c.uid); if (e) { e.classList.add('bk-act'); hl.push(e); } });
      var e = s.node && byUid(s.node.uid);
      if (e) { e.classList.add('bk-run'); hl.push(e); }
      /* 「第幾圈」看最裡面那一個迴圈（跑到迴圈裡面的積木時也還看得到）；判斷積木就講成不成立 */
      var lp = '', L2 = s.loops || {}, chain = (s.ctx || []).concat(s.node ? [s.node] : []);
      for (var q = chain.length - 1; q >= 0 && !lp; q--) if (chain[q] && L2[chain[q].uid]) lp = L2[chain[q].uid];
      if (loopTag) loopTag.textContent = (s.yes != null ? (s.yes ? '✔ 條件成立　' : '✘ 條件不成立　') : '') + (lp ? '🔁 第 ' + lp + ' 圈' : '');
    }

    /** 一步：亮積木、演動作、說話、更新監看；回傳要等幾毫秒 */
    function apply(s, ms) {
      highlight(s);
      if (s.actor) useActor(s.actor);
      var w = ms;
      if (s.harness) {
        harnessLine(s.harness); if (s.moved) renderLists(); w = Math.max(ms, speedMode === 'fast' ? 0 : 450 * waitFactor());
        if (s.say != null) { var h2 = (s.secs || 0) * 1000 * waitFactor(); speak(s.say, h2); w = Math.max(w, h2); }   // 外圈也會說話（範例檔 單元六）
      }
      else if (s.ask != null) speak(s.ask);
      else if (s.say != null) {
        var hold = s.secs ? s.secs * 1000 * waitFactor() : 0;
        speak(s.say, hold);
        w = Math.max(ms, hold);
      } else if (!s.mark && s.node) {
        w = exec(s, ms);
      }
      if (speedMode === 'fast') w = 0;
      refreshMons(); renderLists();
      return w;
    }

    /* ── 排程：一般關卡（一條執行緒，一步一步演）── */
    function startSeq(make, opt2) {
      opt2 = opt2 || {};
      stopAll(true);
      stopped = false; running = true; runBtn.disabled = true; flagBtn.classList.add('bk-on');
      if (!harnessed()) harnessLine('');
      var ms = stepFor(function () { return dryCount(make); });
      var gen = make(), T0 = gen.__T;
      say('');
      function finish() {
        running = false; runBtn.disabled = false; flagBtn.classList.remove('bk-on'); nextBtn.style.display = 'none'; waitingNext = null;
        setTimeout(clearHL, speedMode === 'fast' ? 0 : 400);
        if (loopTag) loopTag.textContent = '';
        var h = T0 && T0.sh.halt;
        if (h === 'loop') say('🔁 停不下來了：有一個迴圈一直沒有結束（停止條件可能永遠不會成立）。選「👣 一步一步」看看卡在哪裡。');
        else if (h === 'limit') say('⏹ 程式太長了，只演到第 ' + MAX_ACT + ' 步。');
        else if (!h && (LCFG.check === 'sorted' || LCFG.check === 'sortedDesc')) {
          /* 排序關卡：跑完幫忙看一下結果（排好了沒） */
          var dn = LCFG.check === 'sortedDesc', Ls = listOf(L1), up = Ls.every(function (v, i) { return !i || (dn ? cmp(v, Ls[i - 1]) <= 0 : cmp(Ls[i - 1], v) <= 0); });
          harnessLine(listOf(L0).length ? '⚠️ 原始資料還沒處理完。'
                     : (up ? '✅ 已排序資料' + (dn ? '由大到小' : '由小到大') + '排好了。' : '⚠️ 已排序資料沒有' + (dn ? '由大到小' : '由小到大') + ' —— 看看是哪一步放錯位置。'), true);
        }
        if (opt2.onEnd) opt2.onEnd();
      }
      function pump() {
        timer = null;
        for (var b = 0; b < 300; b++) {
          if (stopped) return finish();
          var r;
          try { r = gen.next(); } catch (e) { console.error(e); return finish(); }
          if (r.done) return finish();
          var s = r.value;
          if (s.tick) continue;
          var w = apply(s, ms);
          if (s.ask != null) {
            return askUser(function (ans) { world.answer = ans; refreshMons(); pump(); });
          }
          if (speedMode === 'step') { nextBtn.style.display = ''; waitingNext = pump; return; }
          if (w > 0) { timer = setTimeout(pump, w); return; }
        }
        timer = setTimeout(pump, 0);
      }
      pump();
    }
    /** 接在某一種帽子底下的積木（每個角色、每一頂這種帽子各一段，依序接起來）。
        ★ 2026-12-15 老師決定照 Scratch：沒接在帽子底下的積木，按綠旗不會跑。 */
    function scriptsFor(hat) {
      var out = [];
      /* 帽子也放進去：一步一步時先亮帽子（和 Scratch 一樣） */
      SP.forEach(function (sp) { scriptsOf(sp.program, hat).forEach(function (sc) { out = out.concat(sc); }); });
      return out;
    }
    function mainMaker(hat) {
      return function () {
        var T = newT(mainActor(), collectDefs(whole()));
        var g = harnessed() ? (LCFG.harness === 'once' ? harnessOnce(T) : harnessSel(T)) : runList(scriptsFor(hat || 'events.whenflag'), T);
        g.__T = T;
        return g;
      };
    }

    /* ── 排程：遊戲關卡（第 4 關）──
       和 Scratch 一樣：每一格畫面（約 30 次／秒），每條執行緒跑到「這一圈結束」就換下一條。
       綠旗 → 每個角色「當綠旗被點擊」底下那一段各開一條；建立分身 → 分身的「當分身產生」各開一條。 */
    function scriptsOf(list, hat) {
      var out = [], cur = null;
      (list || []).forEach(function (n) {
        if (isDefine(n.id) || n._brk) { cur = null; return; }   // 沒接帽子的那一疊不屬於上面那頂帽子
        if (DEFS[n.id] && DEFS[n.id].shape === 'hat') { cur = (n.id === hat) ? [n] : null; if (cur) out.push(cur); }
        else if (cur) cur.push(n);
      });
      return out;
    }
    function spawn(a, script) {
      var T = newT(a, collectDefs(wholeOf(SP[a.sp])), shGame);
      T.ctx = [script[0]];
      threads.push({ gen: runList(script.slice(1), T), actor: a, hat: script[0], wake: 0 });
    }
    var shGame = null;
    function makeActor(i, from) {
      var sd = SPRITES[i] || {}, nm = sd.name || '', icon = sd.icon || '🐱';
      var start = (LCFG.start || {})[nm] || {};
      var e = el('div', 'bk-sprite bk-gs', icon), bb = el('div', 'bk-bubble');
      bb.style.display = 'none';
      stage.appendChild(e); stage.appendChild(bb);
      var a = { sp: i, name: nm, icon: icon, el: e, bubble: bb, clone: !!from, alive: true, dots: [],
                st: from ? JSON.parse(JSON.stringify(from.st))
                          : { x: start.x || 0, y: start.y || 0, dir: 90, size: 1, down: false, color: '#0000ff',
                              visible: !(start.hidden && !running), costume: start.costume || '', emoji: icon } };
      a.vars = Object.assign({}, from && from.vars);
      if (LCFG.tag) { a.tag = el('div', 'bk-tagv'); a.tag.style.display = 'none'; stage.appendChild(a.tag); }
      ((LCFG.spots || {})[nm] || []).forEach(function () {
        var dt = el('div', 'bk-spot'); stage.appendChild(dt); a.dots.push(dt);
        var sc0 = ((LCFG.spots || {})[nm] || [])[a.dots.length - 1];
        if (sc0) dt.style.background = { '紅': '#e5484d', '橘': '#ff6b1e', '藍': '#0090ff', '綠': '#30a46c', '黃': '#ffb224', '紫': '#8e4ec6', '黑': '#333' }[sc0.color] || '';
      });
      return a;
    }
    function cloneActor(a) {
      if (actors.filter(function (x) { return x.alive; }).length > 80) return;   // 分身上限（Scratch 是 300）
      var c = makeActor(a.sp, a);
      actors.push(c);
      scriptsOf(SP[a.sp].program, 'control.whenclone').forEach(function (s) { spawn(c, s); });
    }
    function killActor(a) {
      a.alive = false;
      [a.el, a.bubble].concat(a.dots, a.tag || []).forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); });
      threads.forEach(function (t) { if (t.actor === a) t.dead = true; });
      world.gone++;
    }
    function startGame() {
      stopAll(true);
      stopped = false; running = true; runBtn.disabled = true; flagBtn.classList.add('bk-on');
      resetStage(); resetWorld();
      sprite.style.display = 'none';
      shGame = { act: 0, iter: 0, halt: '', game: true, loops: {} };
      actors = SPRITES.map(function (sd, i) { return makeActor(i, null); });
      actors.forEach(function (a) { scriptsOf(SP[a.sp].program, 'events.whenflag').forEach(function (s) { spawn(a, s); }); });
      paintAll();
      frameTimer = setInterval(frame, 33);
      say('');
    }
    function frame() {
      if (stopped) return;
      var now = Date.now();
      threads.slice().forEach(function (th) {
        if (th.dead || (th.wake && th.wake > now)) return;
        th.wake = 0;
        for (var ops = 0; ops < 600; ops++) {
          var r;
          try { r = th.gen.next(); } catch (e) { console.error(e); th.dead = true; break; }
          if (r.done) { th.dead = true; break; }
          var s = r.value;
          if (s.tick) break;
          if (s.mark || !s.node) continue;
          useActor(th.actor);
          var w = 0;
          if (s.say != null) { speak(s.say, s.secs ? s.secs * 1000 : 0); w = s.secs ? s.secs * 1000 : 0; }
          else if (s.ask == null) w = exec(s, 0);
          if (w > 0) { th.wake = now + w; break; }
        }
      });
      threads = threads.filter(function (t) { return !t.dead; });
      paintAll(); refreshMons(); glowHats();
      if (!threads.length && !clickable()) finishGame();
    }
    /** 有「當角色被點擊」的遊戲：程式跑完了也要繼續等人點 */
    function clickable() { return SP.some(function (sp) { return scriptsOf(sp.program, 'events.whenclicked').length; }); }
    function clickActor(p) {
      for (var i = actors.length - 1; i >= 0; i--) {
        var a = actors[i];
        if (!a.alive || a.st.visible === false || Math.hypot(a.st.x - p.x, a.st.y - p.y) > 34) continue;
        var ss = scriptsOf(SP[a.sp].program, 'events.whenclicked');
        if (ss.length) { ss.forEach(function (s) { spawn(a, s); }); return; }
      }
    }
    function finishGame() {
      if (frameTimer) clearInterval(frameTimer);
      frameTimer = null; running = false; runBtn.disabled = false; flagBtn.classList.remove('bk-on'); glowHats(true);
    }
    function paintAll() {
      var keep = { st: st, el: sprite, bb: bubble };
      var w = stage.clientWidth, h = stage.clientHeight;
      actors.forEach(function (a) {
        if (!a.alive) return;
        useActor(a); paint();
        /* LCFG.tag：角色頭上標出牠自己的變數（例如 ❤️ 3） */
        if (a.tag) {
          var tv = a.vars[LCFG.tag.name];
          a.tag.style.display = a.st.visible === false || tv == null || LCFG.tag.who && LCFG.tag.who !== a.name ? 'none' : '';
          a.tag.textContent = LCFG.tag.icon + ' ' + tv;
          a.tag.style.left = (w / 2 + a.st.x * w / STAGE_W) + 'px'; a.tag.style.top = (h / 2 - a.st.y * h / STAGE_H + 13) + 'px';
        }
        /* 顏色標記（小鳥的紅色嘴巴）畫成一個小紅點，學生看得到「碰到顏色 紅」指的是哪裡 */
        spotsOf(a).forEach(function (p, i) {
          var dt = a.dots[i]; if (!dt) return;
          dt.style.display = a.st.visible === false ? 'none' : '';
          dt.style.left = (w / 2 + p.x * w / STAGE_W - 3.5) + 'px';
          dt.style.top = (h / 2 - p.y * h / STAGE_H - 3.5) + 'px';
        });
      });
      st = keep.st; sprite = keep.el; bubble = keep.bb;
    }
    function glowHats(off) {
      [].slice.call(midBox.querySelectorAll('.bk-glowhat')).forEach(function (e) { e.classList.remove('bk-glowhat'); });
      if (off) return;
      threads.forEach(function (t) { var e = byUid(t.hat && t.hat.uid); if (e) e.classList.add('bk-glowhat'); });
    }
    /* 碰到：兩個角色的中心距離夠近（角色是表情符號，用一個圓近似）。 */
    function others(a) { return actors.filter(function (o) { return o.alive && o !== a && o.st.visible !== false; }); }
    function touching(a, name) {
      if (!a) return false;
      var R = (LCFG.radius || 16) * 2;
      if (name === '滑鼠') return Math.hypot(a.st.x - world.mouse.x, a.st.y - world.mouse.y) < R;
      if (name === '邊緣') return Math.abs(a.st.x) > 225 || Math.abs(a.st.y) > 165;
      return others(a).some(function (o) { return o.name === name && Math.hypot(a.st.x - o.st.x, a.st.y - o.st.y) < R; });
    }
    /* 碰到顏色：別的角色身上標了「這個顏色在哪裡」（例如小鳥的嘴巴是紅色）。
       那一點跟著角色轉 —— 小鳥彎腰時嘴巴會往下。 */
    function spotsOf(o) {
      var ang = -((o.st.dir - 90) + costumeOf(o.st).tilt) * Math.PI / 180;
      return ((LCFG.spots || {})[o.name] || []).map(function (sp) {
        return { color: sp.color, r: sp.r || 8,
                 x: o.st.x + sp.dx * Math.cos(ang) - sp.dy * Math.sin(ang),
                 y: o.st.y + sp.dx * Math.sin(ang) + sp.dy * Math.cos(ang) };
      });
    }
    function touchColor(a, color) {
      if (!a) return false;
      var R = LCFG.radius || 16;
      return others(a).some(function (o) {
        return spotsOf(o).some(function (p) { return p.color === color && Math.hypot(a.st.x - p.x, a.st.y - p.y) < p.r + R; });
      });
    }
    function costumeOf(s) {
      var c = (LCFG.costumes || {})[s.costume] || {};
      return { tilt: c.tilt || 0, emoji: c.emoji || s.emoji };
    }

    /* ── 停止 ── */
    /** 遊戲關還沒開始（或剛答對）時，先把角色擺在舞台上給學生看 */
    function previewGame() {
      if (!GAME || running || actors.length) return;
      actors = SPRITES.map(function (sd, i) { return makeActor(i, null); });
      paintAll();
    }
    function stopAll(quiet) {
      stopped = true;
      if (timer) clearTimeout(timer); timer = null;
      if (frameTimer) clearInterval(frameTimer); frameTimer = null;
      threads = []; waitingNext = null;
      running = false; runBtn.disabled = false; flagBtn.classList.remove('bk-on');
      nextBtn.style.display = 'none';
      askBar.style.display = 'none';
      clearHL(); glowHats(true);
      if (loopTag) loopTag.textContent = '';
      actors.forEach(function (a) { if (a.clone && a.alive) killActor(a); });
      actors = actors.filter(function (a) { return a.alive; });
      if (!quiet) say('');
    }

    /* ── 點一下程式區的積木 ＝ 只跑那一串（Scratch 就是這樣）──
       ★ 不清舞台、不重設資料：點「移動 10 點」小貓就從現在的位置再走 10 點。
       點積木區（左邊）的積木 ＝ 只跑那一塊。 */
    function stackOf(node) {
      var found = null;
      SP.some(function (sp) {
        return [sp.defs, sp.program].some(function (top) {
          var i = top.indexOf(node);
          if (i >= 0) { found = segment(top, i); return true; }
          for (var t = 0; t < top.length; t++) if (containsNode(top[t], node)) { found = segment(top, t); return true; }
          return false;
        });
      });
      return found;
    }
    function containsNode(root, node) {
      if (root === node) return true;
      return [root.children, root.children2].some(function (l) {
        return (l || []).some(function (c) { return containsNode(c, node); });
      });
    }
    /** 一串 ＝ 從這一塊往上找到帽子（或最上面），往下到下一頂帽子之前 */
    function segment(top, i) {
      if (isDefine(top[i].id)) return [top[i]];
      var a = i, b = i + 1;
      while (a > 0 && DEFS[top[a].id].shape !== 'hat' && !top[a]._brk && !isDefine(top[a - 1].id) && DEFS[top[a - 1].id].shape !== 'hat') a--;
      if (a > 0 && DEFS[top[a].id].shape !== 'hat' && !top[a]._brk && DEFS[top[a - 1].id].shape === 'hat') a--;
      while (b < top.length && DEFS[top[b].id].shape !== 'hat' && !isDefine(top[b].id) && !top[b]._brk) b++;
      return top.slice(a, b);
    }
    function clickRun(p) {
      if (DEFS[p.node.id].shape === 'reporter') { reportValue(p); return; }   // 點橢圓／六角形：跳出它現在的值（Scratch 也是）
      if (p.owner) return;
      if (GAME) { run(); return; }
      if (!st || (opts.start && !p.tpl)) resetStage();     // opts.start：單獨點一疊也從起點試跑（點「定義」＝在起點畫一個看看）
      if (!dataSet && LCFG.lists) resetWorld();
      var list;
      if (p.tpl) {
        list = [makeNode(p.node.id)];
        list[0].args = p.node.args.slice();
      } else {
        var seg = stackOf(p.node);
        if (!seg) return;
        list = isDefine(seg[0].id) ? seg[0].children : seg;
      }
      startSeq(function () {
        var T = newT(mainActor(), collectDefs(whole()));
        var g = runList(list, T); g.__T = T; return g;
      });
    }

    /* ★ 2026-12-15 照 Scratch 的帽子規則（老師決定）：
         綠旗（和「執行」按鈕）→ 只跑「當綠旗被點擊」底下的積木；
         點舞台上的角色      → 只跑「當角色被點擊」底下的積木（第 6 關搜尋、插入排序）；
         「定義」副程式        → 被呼叫才跑；6-2-1 照舊由系統外圈呼叫。
         沒接在帽子底下的那一疊，按綠旗不會動 —— 但直接點它還是可以試跑（Scratch 也是）。
       ⚠️ 判分（judge）完全沒動：這裡只管「按下去會不會動」。 */
    /* ★ 2026-12-15 對照老師的範例檔（11502/content/reference/*.sb3）再修一次，照 Scratch：
         · 舞台不會自己重設：位置、方向、下筆與否、畫過的線都留著 ——
           所以課本才要「筆跡全部清除」「定位到」「面朝」放在最前面（概念檢測也這樣問）。
         · 變數、清單也留著。清單關卡的綠旗 ＝ 範例檔綠旗那一段「建立資料」：
           重新產生原始資料、清空已排序資料；點角色才跑演算法，用的是清單「現在」的樣子。
         · 「當角色被點擊」跑到一半再點角色 ＝ 從頭重跑（Scratch 也是）。 */
    function run(kind) {
      stats.runs++; endParty();
      if (GAME) return startGame();
      var click = kind === 'click';
      stopAll(true);
      if (!st || (opts.start && kind !== 'click')) resetStage();     // opts.start：每次按綠旗都從起點、乾淨的舞台開始
      if (!click && LCFG.lists) newData();
      var tops = whole(), hat = click ? 'events.whenclicked' : 'events.whenflag';
      if (harnessed()) {
        if (!click) { say(dataMsg()); pokeSprite(); return; }
        if (!listOf(L0).length) { say(emptyMsg()); return; }
        return startSeq(mainMaker());
      }
      if (!tops.some(function (n) { return n.id === hat; })) {
        if (tops.length) say(noHatMsg(click, tops));
        else if (!click && LCFG.lists) say(dataMsg());
        return;
      }
      if (click && /^sorted/.test(LCFG.check || '') && !listOf(L0).length) { say(emptyMsg()); return; }
      startSeq(mainMaker(hat));
    }
    /** 清單關卡按綠旗：和範例檔一樣，綠旗那一段負責「建立資料」 */
    function newData() { genData(); Object.keys(dataSet.lists).forEach(function (k) { if (LCFG.lists[k].keep && world.lists[k]) return; world.lists[k] = dataSet.lists[k].slice(); }); renderLists(); refreshMons(); harnessLine(''); }
    function dataMsg() { return '🚩 綠旗：產生了一組新的數字（範例檔的綠旗就是在「建立資料」）。點舞台上的角色開始' + (LCFG.goWord || (LCFG.check === 'sorted' || LCFG.harness ? '排序' : '搜尋')) + '。'; }
    function emptyMsg() { return '📋 原始資料已經空了 —— 先按綠旗產生一組新的數字，再點角色。'; }
    /** 按了卻沒有任何積木會跑：告訴學生為什麼（不然看起來像壞掉） */
    function noHatMsg(click, tops) {
      if (!click && tops.some(function (n) { return n.id === 'events.whenclicked'; })) {
        pokeSprite();
        return (LCFG.lists ? '🚩 產生了一組新的數字。' : '') + '👆 這段程式接在「當角色被點擊」底下 —— 點舞台上的角色才會開始。';
      }
      return '🚩 積木要接在「當綠旗被點擊」底下，按綠旗才會動。（還沒接上的那一疊，可以直接點它試跑。）';
    }
    function pokeSprite() {
      if (!sprite) return;
      sprite.classList.remove('bk-poke'); void sprite.offsetWidth; sprite.classList.add('bk-poke');
    }

    /* ===================================================================
       舞台周邊（2026-12-14 下學期全面升級）：監看、清單、詢問、速度、放大
       =================================================================== */
    var mainA = { sp: 0, name: (SPRITES[0] || {}).name || '', icon: '🐱', el: sprite, bubble: bubble,
                  st: null, clone: false, alive: true, dots: [] };
    function mainActor() { mainA.st = st; mainA.el = sprite; mainA.bubble = bubble; return mainA; }
    function useActor(a) { st = a.st; sprite = a.el; bubble = a.bubble; }

    /* 變數監看（舞台左上角，和 Scratch 一樣是「名稱＋橘色數值」）——
       有用到變數的關卡，學生看得到「位置」「最小值位置」每一步怎麼變。 */
    var monBox = el('div', 'bk-mons');
    stage.appendChild(monBox);
    var sListBox = el('div', 'bk-slists');            // ★ 2026-12-16 舞台上的清單監看（Scratch 的清單面板）
    stage.appendChild(sListBox);
    var hiddenMon = {};                               // 積木盒「舞台上顯示」取消勾選的變數／清單
    function refreshMons() {
      var rows = world.order.filter(function (k) { return !hiddenMon[k]; }).map(function (k) { return [k, world.vars[k]]; });
      if (world.answer != null && !hiddenMon['詢問的答案']) rows.push(['詢問的答案', world.answer]);
      if (GAME && LCFG.counter) rows.push([LCFG.counter, world.gone]);
      monBox.innerHTML = '';
      rows.forEach(function (r) {
        var m = el('div', 'bk-mon');
        m.appendChild(el('span', 'bk-mon-k', r[0]));
        m.appendChild(el('span', 'bk-mon-v', String(r[1] === '' ? '（空）' : r[1])));
        monBox.appendChild(m);
      });
      monBox.style.display = rows.length ? '' : 'none';
    }

    /* 詢問並等待：舞台下方出現輸入框（Scratch 也是這樣），按 Enter 或「確定」才繼續 */
    var askBar = el('div', 'bk-ask');
    var askIn = el('input', 'bk-ask-in');
    askIn.placeholder = '在這裡輸入答案';
    var askOk = el('button', 'bk-ask-ok', '確定');
    askBar.appendChild(askIn); askBar.appendChild(askOk);
    askBar.style.display = 'none';
    stage.appendChild(askBar);
    var askCb = null;
    function askUser(cb) {
      askCb = cb; askIn.value = ''; askBar.style.display = 'flex';
      setTimeout(function () { try { askIn.focus(); } catch (e) {} }, 0);
    }
    function askDone() {
      if (!askCb) return;
      var f = askCb; askCb = null;
      askBar.style.display = 'none'; bubble.style.display = 'none';
      f(askIn.value.trim());
    }
    askOk.addEventListener('click', askDone);
    askIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); askDone(); } });
    askIn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });

    /* 清單監看：每一格是「第幾項＋數值」，指著它的變數標在下面；二元搜尋的範圍外變淡 */
    var listBox = el('div', 'bk-lists');
    var harnessEl = el('div', 'bk-harness');
    harnessEl.style.display = 'none';
    function harnessLine(t, plainNote) { harnessEl.textContent = t ? (plainNote ? t : '🔄 外圈（系統代跑）：' + t) : ''; harnessEl.style.display = t ? '' : 'none'; }
    var PCOL = ['#ef4444', '#2563eb', '#16a34a', '#a855f7', '#f59e0b'];
    function renderLists() {
      var names = Object.keys(LCFG.lists || {});
      if (!names.length) { listBox.style.display = 'none'; return; }
      listBox.style.display = '';
      listBox.innerHTML = '';
      names.forEach(function (name) {
        var Lx = listOf(name);
        var box = el('div', 'bk-list');
        box.appendChild(el('div', 'bk-list-h', '📋 ' + name + '（長度 ' + Lx.length + '）'));
        var row = el('div', 'bk-list-row');
        var ptr = ((LCFG.pointers || {})[name] || []).filter(function (v) { return Object.prototype.hasOwnProperty.call(world.vars, v); });
        var rg = (LCFG.range || {})[name];
        var hasRange = rg && Object.prototype.hasOwnProperty.call(world.vars, rg[0]) && Object.prototype.hasOwnProperty.call(world.vars, rg[1]);
        if (!Lx.length) row.appendChild(el('span', 'bk-list-empty', '（空的）'));
        var editable = !running && !GAME;
        listBox.classList.toggle('bk-edit', editable);
        Lx.forEach(function (v, i) {
          var c = el('div', 'bk-cell');
          if (editable) { c.title = '點一下可以改這個數字（清空＝刪掉這一格）'; c.addEventListener('click', function () { editCell(name, i, c); }); }
          if (hasRange && (i + 1 < V(rg[0]) || i + 1 > V(rg[1]))) c.classList.add('out');
          c.appendChild(el('div', 'bk-cell-i', String(i + 1)));
          c.appendChild(el('div', 'bk-cell-v', String(v)));
          ptr.forEach(function (pv) {
            if (Math.round(V(pv)) === i + 1) {
              var tg = el('div', 'bk-cell-p', pv);
              tg.style.background = PCOL[((LCFG.pointers || {})[name] || []).indexOf(pv) % PCOL.length];
              c.appendChild(tg);
              c.classList.add('on');
            }
          });
          row.appendChild(c);
        });
        if (editable) {
          var add = el('div', 'bk-cell bk-add', '＋');
          add.title = '在最後面加一格';
          add.addEventListener('click', function () { editCell(name, Lx.length, add); });
          row.appendChild(add);
        }
        box.appendChild(row);
        listBox.appendChild(box);
      });
      /* 舞台上的清單面板：和 Scratch 一樣直的一排、底下寫長度 */
      sListBox.innerHTML = '';
      names.forEach(function (name) {
        if (hiddenMon[name]) return;
        var Lx = listOf(name), b = el('div', 'bk-slist');
        b.appendChild(el('div', 'bk-slist-h', name));
        var body = el('div', 'bk-slist-b');
        if (!Lx.length) body.appendChild(el('div', 'bk-slist-r', '（empty）'));
        Lx.forEach(function (v, i) {
          var r = el('div', 'bk-slist-r');
          r.appendChild(el('span', '', String(i + 1))); r.appendChild(el('span', '', String(v)));
          body.appendChild(r);
        });
        b.appendChild(body);
        b.appendChild(el('div', 'bk-slist-f', '長度 ' + Lx.length));
        sListBox.appendChild(b);
      });
      if (LCFG.listNote) listBox.appendChild(el('div', 'bk-list-note', LCFG.listNote));
      if (!running && !GAME) listBox.appendChild(el('div', 'bk-list-tip', '✏️ 清單裡的數字可以點一下直接改，自己設計測試資料（清空＝刪掉、＋＝加一格）。'));
      var dice = el('button', 'bk-dice', '🎲 換一組數字');
      dice.addEventListener('click', function () { stopAll(true); newData(); });
      listBox.appendChild(dice);
    }

    /* ★ 2026-12-16 清單裡的數字點一下直接改（Scratch 的清單也可以）：
       學生可以自己設計測試資料 —— 目標放最後一格、放重複的數字、先排好再排一次。 */
    function editCell(name, i, c) {
      if (running) return;
      var Lx = listOf(name), inp = el('input');
      inp.value = i < Lx.length ? String(Lx[i]) : '';
      inp.setAttribute('inputmode', 'numeric');
      c.innerHTML = ''; c.appendChild(inp);
      var done = false;
      function commit(ok) {
        if (done) return; done = true;
        var v = inp.value.trim();
        if (ok) {
          var val = (v !== '' && isFinite(Number(v))) ? Number(v) : v;
          if (v === '') { if (i < Lx.length) Lx.splice(i, 1); }
          else if (i < Lx.length) Lx[i] = val;
          else Lx.push(val);
        }
        renderLists(); refreshMons();
      }
      inp.addEventListener('keydown', function (e) {
        e.stopPropagation();
        if (e.key === 'Enter') { e.preventDefault(); commit(true); }
        else if (e.key === 'Escape') { e.preventDefault(); commit(false); }
      });
      inp.addEventListener('blur', function () { commit(true); });
      inp.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      inp.addEventListener('click', function (e) { e.stopPropagation(); });
      try { inp.focus(); inp.select(); } catch (e) {}
    }

    /* 舞台放大（Scratch 的全螢幕）：第 4 關要用滑鼠玩，小舞台太擠 */
    var fullBtn = el('button', 'bk-flag bk-fullbtn', '⛶');
    fullBtn.title = '放大舞台'; fullBtn.setAttribute('aria-label', '放大舞台');
    sbar.appendChild(fullBtn);
    var fullBack = el('div', 'bk-fullback');
    fullBack.style.display = 'none';
    document.body.appendChild(fullBack);
    /* ★ 2026-12-24：放大時把舞台整個搬到 body 底下，縮回再搬回原位。
         原本留在白卡裡：白卡有進場動畫（transform）⇒ fixed 對不準畫面中央，還被壓在黑色遮罩下面，
         一點就變成點到遮罩、直接縮回去 —— 第 4 關放大了也玩不了。 */
    var fullHome = null;
    function setFull(on) {
      if (on && !fullHome) {
        fullHome = document.createComment('bk-stage');
        stageWrap.parentNode.insertBefore(fullHome, stageWrap);
        document.body.appendChild(stageWrap);
      } else if (!on && fullHome) {
        if (fullHome.parentNode) fullHome.parentNode.replaceChild(stageWrap, fullHome);
        fullHome = null;
      }
      stageWrap.classList.toggle('bk-full', on);
      fullBack.style.display = on ? '' : 'none';
      fullBtn.textContent = on ? '✕' : '⛶';
      fullBtn.title = on ? '縮回' : '放大舞台';
      setTimeout(function () { resizePen(); paint(); paintAll(); }, 30);
    }
    fullBtn.addEventListener('click', function () { setFull(!stageWrap.classList.contains('bk-full')); });
    fullBack.addEventListener('click', function () { setFull(false); });
    /** 畫布跟著舞台大小重設，再把畫過的線重畫一次（不然一放大就全部消失） */
    function resizePen() {
      var w = stage.clientWidth || 240, h = stage.clientHeight || 180;
      if (pen.width === w && pen.height === h) return;
      pen.width = w; pen.height = h;
      ctx = pen.getContext ? pen.getContext('2d') : null;
      if (!ctx) return;
      ctx.lineWidth = 3; ctx.lineCap = 'round';
      segs.forEach(function (sg) {
        var a = toCanvas(sg[0], sg[1]), b = toCanvas(sg[2], sg[3]);
        ctx.strokeStyle = sg[4]; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      });
    }

    /* 滑鼠／鍵盤（第 4 關：小鳥跟著滑鼠、按著滑鼠才吃得到） */
    function toStage(e) {
      var r = stage.getBoundingClientRect();
      if (!r.width) return { x: 0, y: 0 };
      return { x: Math.round((e.clientX - r.left) / r.width * STAGE_W - STAGE_W / 2),
               y: Math.round(STAGE_H / 2 - (e.clientY - r.top) / r.height * STAGE_H) };
    }
    function canClickSprite() { return harnessed() || whole().some(function (n) { return n.id === 'events.whenclicked'; }); }
    function onSprite(p) { return !GAME && st && st.visible !== false && Math.hypot(p.x - st.x, p.y - st.y) < 40; }
    stage.addEventListener('pointermove', function (e) {
      var p = toStage(e); world.mouse.x = p.x; world.mouse.y = p.y;
      mouseIn = p; showCoord();
      if (!sdrag) stage.style.cursor = onSprite(p) ? (canClickSprite() ? 'pointer' : 'grab') : '';
    });
    stage.addEventListener('pointerleave', function () { mouseIn = null; showCoord(); });
    /* ★ 2026-12-16 按住角色拖 ＝ 搬位置（Scratch 編輯器也可以）；沒移動就放開 ＝ 點角色（「當角色被點擊」） */
    var sdrag = null;
    stage.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('.bk-ask')) return;
      var p = toStage(e); world.mouse.x = p.x; world.mouse.y = p.y; world.mouse.down = true;
      if (GAME && running) { e.preventDefault(); clickActor(p); return; }
      if (!st && !running) resetStage();
      if (!onSprite(p)) return;
      e.preventDefault();
      sdrag = { cx: e.clientX, cy: e.clientY, p0: p, x0: st.x, y0: st.y, moved: false };
      document.addEventListener('pointermove', spMove);
      document.addEventListener('pointerup', spUp);
      document.addEventListener('pointercancel', spUp);
    });
    function spMove(e) {
      if (!sdrag) return;
      if (!sdrag.moved && Math.abs(e.clientX - sdrag.cx) + Math.abs(e.clientY - sdrag.cy) < 5) return;
      if (running) return;                           // 程式在跑的時候不給拖（位置會被程式蓋掉）
      if (!sdrag.moved) { sdrag.moved = true; sprite.classList.add('bk-nodrift'); stage.style.cursor = 'grabbing'; }
      var p = toStage(e);
      st.x = Math.max(-STAGE_W / 2, Math.min(STAGE_W / 2, sdrag.x0 + p.x - sdrag.p0.x));
      st.y = Math.max(-STAGE_H / 2, Math.min(STAGE_H / 2, sdrag.y0 + p.y - sdrag.p0.y));
      mouseIn = p; paint();
    }
    function spUp(e) {
      document.removeEventListener('pointermove', spMove);
      document.removeEventListener('pointerup', spUp);
      document.removeEventListener('pointercancel', spUp);
      var d = sdrag; sdrag = null;
      sprite.classList.remove('bk-nodrift'); stage.style.cursor = '';
      if (!d || d.moved || (e && e.type === 'pointercancel')) return;
      /* 點舞台上的角色 ＝「當角色被點擊」（第 6～9 關的主程式就是這樣開始的） */
      if (canClickSprite()) run('click');
    }
    /* 程式裡有「當角色被點擊」時，滑鼠移到角色上變成手指 —— 提示「這個可以點」 */
    stage.addEventListener('pointerover', function () {
      stage.classList.toggle('bk-canclick', !GAME && (harnessed() || whole().some(function (n) { return n.id === 'events.whenclicked'; })));
    });
    document.addEventListener('pointerup', function () { world.mouse.down = false; });
    var KEYMAP = { ' ': '空白', 'ArrowUp': '上', 'ArrowDown': '下', 'ArrowLeft': '左', 'ArrowRight': '右' };
    document.addEventListener('keydown', function (e) {
      if (GAME && running && KEYMAP[e.key]) { world.keys[KEYMAP[e.key]] = true; e.preventDefault(); }
    });
    document.addEventListener('keyup', function (e) { if (KEYMAP[e.key]) world.keys[KEYMAP[e.key]] = false; });

    /** ★ 2026-12-16 Scratch：點一下橢圓（回報值）或六角形（判斷）積木，旁邊跳出它現在的值 */
    var reportEl = null;
    function reportValue(p) {
      if (reportEl) { reportEl.remove(); reportEl = null; }
      var n = p.node, T = { actor: mainActor(), params: {} }, v;
      try {
        if (!st) resetStage();
        v = BOOL[n.id] ? String(evalBool(n, T)) : evalArg(n, world.vars, {});
        if (n.id === 'arg.param') v = '';                  // 參數不在呼叫裡就沒有值（Scratch 也是空白）
      } catch (e) { v = ''; }
      if (typeof v === 'number') v = Math.round(v * 1000) / 1000;
      var r = p.el.getBoundingClientRect();
      reportEl = el('div', 'bk-report', String(v));
      reportEl.style.left = r.left + 'px';
      reportEl.style.top = (r.bottom + 6) + 'px';
      document.body.appendChild(reportEl);
      var mine = reportEl;
      setTimeout(function () { if (reportEl === mine) { mine.remove(); reportEl = null; } }, 2500);
    }

    /* ===================================================================
       編輯：復原、右鍵選單、自動保存（2026-12-14）
       =================================================================== */
    var undoStack = [], redoStack = [];
    function snapshot() { return JSON.stringify(stateOf()); }
    /** 改動之前先記一份（Ctrl+Z／↶ 復原 用）；同時把正在跑的程式停下來 —— 程式改了，舞台上演的就不是這一份 */
    function remember() {
      if (running) stopAll(true);
      redoStack.length = 0;                          // 做了新的改動，「重做」就作廢（和一般軟體一樣）
      var s = snapshot();
      if (undoStack[undoStack.length - 1] !== s) undoStack.push(s);
      if (undoStack.length > 60) undoStack.shift();
    }
    var saveTimer = null;
    function changed() {
      if (!opts.onChange) return;
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(function () { saveTimer = null; opts.onChange(stateOf()); }, 1200);
    }
    /** 存檔格式：和 plain 一樣，只是每一疊的第一塊多記位置（x、y）與「自成一疊」（brk）。
        ⚠️ 送去判分的仍是 plain（沒有位置）—— 後端不必知道積木擺在哪。 */
    function withPos(list) {
      var pl = plain(list);
      list.forEach(function (n, i) {
        if (n._pos && n._pos.auto) pl[i].au = 1;
        if (n._pos) { pl[i].x = Math.round(n._pos.x); pl[i].y = Math.round(n._pos.y); }
        if (n._brk) pl[i].brk = 1;
      });
      (function cm(ns, ps) {                          // 註解（每一層都可能有）
        (ns || []).forEach(function (n, i) {
          if (!ps[i]) return;
          if (n._cm != null) ps[i].cm = String(n._cm);
          if (n.children) cm(n.children, ps[i].children || []);
          if (n.children2) cm(n.children2, ps[i].children2 || []);
        });
      })(list, pl);
      return pl;
    }
    function stateOf() {
      return SP.map(function (sp) {
        var o = { d: withPos(sp.defs), p: withPos(sp.program) };
        if (sp.wsNotes && sp.wsNotes.length) o.n = sp.wsNotes.map(function (w) { return { x: Math.round(w.x), y: Math.round(w.y), t: w.t }; });
        return o;
      });
    }
    /** 純資料 → 可以拖的積木（補上 uid）；不認得的積木丟掉 */
    function revive(list) {
      var out = [];
      (list || []).forEach(function (o) {
        if (!o || !DEFS[o.id]) return;
        var n = makeNode(o.id);
        n.args = (o.args || []).map(function (a) {
          if (a && typeof a === 'object') { var r = revive([a])[0]; return r || ''; }
          return a;
        });
        if (n.children) n.children = revive(o.children);
        if (n.children2) n.children2 = revive(o.children2);
        out.push(n);
      });
      return out;
    }
    function restore(state) {
      if (!state || !state.length) return;
      clearAll();
      function back(o) {                               // 一塊一塊放回去，順便帶回位置與註解
        var n = revive([o])[0];
        if (n && o && o.x != null && o.y != null) { n._pos = { x: Number(o.x) || 0, y: Number(o.y) || 0 }; if (o.au) n._pos.auto = 1; }
        if (n && o && o.brk) n._brk = true;
        (function cm(nn, oo) {
          if (!nn || !oo) return;
          if (oo.cm != null) nn._cm = String(oo.cm);
          (nn.children || []).forEach(function (c, k) { cm(c, (oo.children || [])[k]); });
          (nn.children2 || []).forEach(function (c, k) { cm(c, (oo.children2 || [])[k]); });
        })(n, o);
        return n;
      }
      state.forEach(function (s, i) {
        var sp = SP[i]; if (!sp || !s || sp.given) return;
        sp.wsNotes = (s.n || []).map(function (w) { return { x: Number(w.x) || 0, y: Number(w.y) || 0, t: String(w.t || '') }; });
        (s.d || []).forEach(function (o) { var n = back(o); if (n) (sp.defArea ? sp.defs : sp.program).push(n); });
        (s.p || []).forEach(function (o) { var n = back(o); if (n) sp.program.push(n); });
      });
      redraw();
    }
    function undo() {
      var cur = snapshot();
      while (undoStack.length && undoStack[undoStack.length - 1] === cur) undoStack.pop();
      if (!undoStack.length) { say('沒有可以復原的了。'); return; }
      if (running) stopAll(true);
      redoStack.push(cur);
      restore(JSON.parse(undoStack.pop()));
      changed();
      say('↶ 已復原上一步。');
    }
    /** ★ 2026-12-16 重做：把剛剛復原的做回來 */
    function redo() {
      if (!redoStack.length) { say('沒有可以重做的了。'); return; }
      if (running) stopAll(true);
      undoStack.push(snapshot());
      restore(JSON.parse(redoStack.pop()));
      changed();
      say('↷ 已重做。');
    }
    /* ★ 2026-12-16 點一下積木 ＝ 選取（藍框），按 Delete／Backspace 刪掉它 */
    var picked = null;
    function setPicked(n) {
      picked = n;
      [].slice.call(midBox.querySelectorAll('.bk-picked')).forEach(function (x) { x.classList.remove('bk-picked'); });
      var e2 = n && byUid(n.uid);
      if (e2) e2.classList.add('bk-picked');
    }
    document.addEventListener('pointerdown', function (e) {
      if (picked && !(e.target && e.target.closest && e.target.closest('.bk,.bk-rep'))) setPicked(null);
    });
    /** 從程式裡拿掉一塊（C 型連同裡面的；橢圓積木就把那一格清回空白） */
    function removeNode(node) {
      if (DEFS[node.id].shape === 'reporter') {
        var done = SP.some(function (sp) { var at0 = sp.program.indexOf(node); if (at0 >= 0) sp.program.splice(at0, 1); return at0 >= 0; });   // 單獨放著的
        if (done) return true;
        (function walk(list) {
          (list || []).forEach(function (n) {
            if (done) return;
            (n.args || []).forEach(function (a, i) {
              if (done) return;
              if (a === node) { var d0 = (DEFS[n.id].args || [])[i]; n.args[i] = d0 == null ? '' : d0; done = true; }
              else if (a && typeof a === 'object') walk([a]);
            });
            walk(n.children); walk(n.children2);
          });
        })(whole());
        return done;
      }
      var list = listHolding(node);
      if (!list) return false;
      var at = list.indexOf(node), nx = list[at + 1];
      if (node._pos && nx && !isHead(list, at + 1)) { nx._pos = node._pos; nx._brk = true; }
      list.splice(at, 1);
      return true;
    }
    function hostShown() { return host.isConnected && host.getClientRects().length; }
    document.addEventListener('keydown', function (e) {
      var a = document.activeElement;
      if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;       // 打字時的 Ctrl+Z、Backspace 留給輸入框自己
      if (!hostShown()) return;                                        // 這一頁沒有顯示模擬器
      var k = String(e.key || '').toLowerCase(), mod = e.ctrlKey || e.metaKey;
      if (mod && k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      else if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
      else if (!mod && (k === 'delete' || k === 'backspace') && picked) {
        e.preventDefault();
        remember();
        if (removeNode(picked)) { picked = null; redraw(); changed(); say('🗑 已刪除（按「↶ 復原」可以拿回來）。'); }
        else { undoStack.pop(); setPicked(null); }
      }
    });

    /* 右鍵選單：複製（連同下面接著的整串）／刪除這一塊 */
    var menuEl = null;
    function closeMenu() { if (menuEl && menuEl.parentNode) menuEl.parentNode.removeChild(menuEl); menuEl = null; }
    document.addEventListener('pointerdown', function (e) { if (menuEl && !menuEl.contains(e.target)) closeMenu(); });
    function listHolding(node) {
      var hit = null;
      function walk(list) {
        if (hit || !list) return;
        if (list.indexOf(node) >= 0) { hit = list; return; }
        list.forEach(function (n) { walk(n.children); walk(n.children2); });
      }
      SP.forEach(function (sp) { walk(sp.defs); walk(sp.program); });
      return hit;
    }
    function tailOf(list, i) {          // 這一塊＋下面接著的（到下一頂帽子或下一個定義之前）
      if (isDefine(list[i].id)) return 1;
      var j = i + 1;
      while (j < list.length && DEFS[list[j].id].shape !== 'hat' && !isDefine(list[j].id) && !list[j]._brk) j++;
      return j - i;
    }
    function ctxMenu(e, node) {
      closeMenu();
      menuEl = el('div', 'bk-menu');
      var isR = DEFS[node.id].shape === 'reporter';
      function item2(t, f) { var b = el('button', '', t); b.addEventListener('click', function () { closeMenu(); f(); }); menuEl.appendChild(b); }
      if (isR) item2('複製', function () {
        var bx = areaAt(e.clientX, e.clientY), sp0 = bx && bx._sp; if (!sp0) return;
        remember();
        var b0 = sp0.script.getBoundingClientRect(), k0 = zoomLv || 1;
        putLoose(sp0, revive(plain([node]))[0], (e.clientX - b0.left) / k0 + sp0.script.scrollLeft + 16, (e.clientY - b0.top) / k0 + 16);
        redraw(); changed();
      });
      else item2('複製', function () {
        var list = listHolding(node); if (!list) return;
        remember();
        var i = list.indexOf(node), k = tailOf(list, i);
        var copy = revive(plain(list.slice(i, i + k)));
        var top = SP.some(function (sp) { return sp.program === list || sp.defs === list; });
        if (top && node._pos) {                       // 整疊複製 ⇒ 新的一疊放在右下方一點（Scratch 也是）
          copy[0]._pos = { x: node._pos.x + 24, y: node._pos.y + 24 };
          if (node._brk) copy[0]._brk = true;
          Array.prototype.push.apply(list, copy);
          sortSegs(list);
        } else Array.prototype.splice.apply(list, [i + k, 0].concat(copy));
        redraw(); changed();
      });
      if (isR) { /* 註解只貼在積木上 */ }
      else if (node._cm == null) item2('添加註解', function () { remember(); node._cm = ''; redraw(); changed(); focusNote(node.uid); });
      else item2('刪除註解', function () { remember(); delete node._cm; redraw(); changed(); });
      item2('刪除積木', function () {
        if (!isR && !listHolding(node)) return;
        remember();
        removeNode(node);
        redraw(); changed();
      });
      menuEl.style.left = e.clientX + 'px'; menuEl.style.top = e.clientY + 'px';
      document.body.appendChild(menuEl);
    }

    /** 程式區空白處按右鍵（Scratch：復原、重做、整理積木） */
    function areaMenu(e) {
      if (e.target.closest && e.target.closest('.bk,.bk-rep')) return;
      e.preventDefault();
      closeMenu();
      menuEl = el('div', 'bk-menu');
      var box0 = e.currentTarget, r0 = box0.getBoundingClientRect(), zl0 = zoomLv || 1;
      var addWs = function () {
        remember();
        (box0._sp.wsNotes = box0._sp.wsNotes || []).push({ x: Math.max(0, Math.round((e.clientX - r0.left) / zl0)), y: Math.max(0, Math.round((e.clientY - r0.top) / zl0)), t: '' });
        redraw(); changed();
      };
      [['復原', undo], ['重做', redo], ['整理積木', function () { tidyBtn.click(); }], ['添加註解', addWs]].forEach(function (it) {
        var b = el('button', '', it[0]); b.addEventListener('click', function () { closeMenu(); it[1](); }); menuEl.appendChild(b);
      });
      menuEl.style.left = e.clientX + 'px'; menuEl.style.top = e.clientY + 'px';
      document.body.appendChild(menuEl);
    }
    areas().forEach(function (a) { a.addEventListener('contextmenu', areaMenu); });
    /* ★ 2026-12-16 按住程式區空白處拖動 ＝ 捲動畫面（Scratch 也是） */
    areas().forEach(function (a) {
      a.addEventListener('pointerdown', function (e) {
        if (e.button != null && e.button !== 0) return;
        if (e.target.closest && e.target.closest('.bk,.bk-rep,.bk-note,input,select,textarea,button')) return;
        var sx = e.clientX, sy = e.clientY, l0 = a.scrollLeft, sc = scrollParent(host), t0 = sc ? sc.scrollTop : window.scrollY, moved = false;
        function mv(e2) {
          var dx = e2.clientX - sx, dy = e2.clientY - sy;
          if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return;
          moved = true; a.classList.add('bk-panning');
          a.scrollLeft = l0 - dx;
          try { if (sc) sc.scrollTop = t0 - dy; else window.scrollTo(window.scrollX, t0 - dy); } catch (er) {}
        }
        function up() { a.classList.remove('bk-panning'); document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); }
        document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
      });
    });
    /* ★ 觸控裝置：點數字格跳出大的數字鍵盤（Scratch 平板版） */
    var numpad = null;
    function closePad() { if (numpad) { numpad.remove(); numpad = null; } }
    midBox.addEventListener('focusin', function (e) {
      var inp = e.target;
      if (!inp || inp.tagName !== 'INPUT' || inp.type !== 'number') return;
      var coarse = false; try { coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches; } catch (er) {}
      if (!coarse) return;
      closePad();
      numpad = el('div', 'bk-numpad');
      ['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', '-', '⌫', '✓'].forEach(function (k) {
        var bt = el('button', '', k);
        bt.addEventListener('pointerdown', function (ev) { ev.preventDefault(); });
        bt.addEventListener('click', function () {
          if (k === '✓') { closePad(); inp.blur(); return; }
          inp.value = k === '⌫' ? String(inp.value).slice(0, -1) : String(inp.value) + k;
          inp.dispatchEvent(new Event('input', { bubbles: true }));
        });
        numpad.appendChild(bt);
      });
      var r = inp.getBoundingClientRect();
      numpad.style.left = r.left + 'px'; numpad.style.top = (r.bottom + 6) + 'px';
      document.body.appendChild(numpad);
    });
    midBox.addEventListener('focusout', function () { setTimeout(function () { if (numpad && !numpad.contains(document.activeElement)) closePad(); }, 150); });

    /* 按下積木：還沒移動就放開 ＝ 點一下（執行那一串）；移動超過幾個像素才算拖曳 */
    var pressed = null;
    function press(e, node, srcEl, isTemplate, owner, oidx) {
      if (e.button != null && e.button !== 0) return;
      var inp = e.target && e.target.tagName === 'INPUT' ? e.target : null;
      if (!inp) e.preventDefault();                                     // 按在格子上：先不擋，放開時才知道是要打字還是要拖
      e.stopPropagation();
      closeMenu();
      pressed = { x: e.clientX, y: e.clientY, node: node, el: srcEl, tpl: isTemplate, owner: owner, oidx: oidx, inp: inp };
      document.addEventListener('pointermove', pressMove);
      document.addEventListener('pointerup', pressUp);
      document.addEventListener('pointercancel', pressCancel);
    }
    function endPress() {
      pressed = null;
      document.removeEventListener('pointermove', pressMove);
      document.removeEventListener('pointerup', pressUp);
      document.removeEventListener('pointercancel', pressCancel);
    }
    function pressMove(e) {
      if (!pressed) return;
      if (Math.abs(e.clientX - pressed.x) + Math.abs(e.clientY - pressed.y) < 5) return;
      var p = pressed; endPress();
      if (p.inp) { p.inp.blur(); try { window.getSelection().removeAllRanges(); } catch (er) {} }
      startDrag(e, p.node, p.el, p.tpl, p.owner, p.oidx, { x: p.x, y: p.y });
    }
    function pressUp() { if (!pressed) return; var p = pressed; endPress(); if (p.inp) return; if (!p.tpl) setPicked(p.node); clickRun(p); }
    function pressCancel() { endPress(); }

    /* 把樹展開成一串動作。
       · 重複 N 次 → 直接展開
       · 自訂積木 → 找到定義，把它的內容接進來（等於 inline），
         並把「定義時取的參數名」配上「呼叫時填的值」傳下去（params），
         橢圓的參數積木就是靠名字去 params 裡拿值。
       防呆：遞迴深度 8 層、總步數 400 步 —— 學生把自訂積木寫成自己呼叫自己
       是很常見的意外，沒有上限的話瀏覽器會直接當掉。 */
    function collectDefs(list) {
      var m = {};
      (list || []).forEach(function (n) {
        if (isDefine(n.id)) m[String(n.args[0]).trim()] = n;
      });
      return m;
    }
    /* vars 是一個共用的物件，整趟展開共用同一份。
       ★ 為什麼變數在「展開」時算，而不是在「執行」時算：
         展開本來就是照執行順序走的（重複已經被拆開成一次一次），
         所以走到某一塊時，變數的值就是那一刻該有的值。
         這樣「呼叫 畫正五邊形 (大小)」才能在每一次拿到不同的數字 ——
         九個五邊形會一個比一個大，就是靠這個。 */
    /* 把一個空格的內容算成數字。
       字串就是字串；橢圓積木要看它是哪一種：
         參數（arg.param）→ 這一次呼叫帶進來的值
         變數（data.var） → 變數目前的值
         除法（op.div）   → 左邊 ÷ 右邊（360 ÷ 邊數 就是這樣來的） */
    function evalArg(v, vars, params) {
      if (!v || typeof v !== 'object') return v;
      // 參數用「名字」找 —— 一個自訂積木可以有兩個參數（例如 N 和 邊長），
      // 靠名字才分得出橢圓積木指的是哪一個
      if (v.id === 'arg.param') return params[String(v.args[0]).trim()] || 0;
      if (v.id === 'data.var')  { var vv = vars[String(v.args[0]).trim()]; return vv == null ? 0 : vv; }
      var A0 = function () { return evalArg(v.args[0], vars, params); };
      var A1 = function () { return evalArg(v.args[1], vars, params); };
      var N = function (x) { return parseFloat(x) || 0; };
      switch (v.id) {
        case 'op.div': { var a = N(A0()), b = N(A1()); return b === 0 ? 0 : a / b; }   // 除以 0 就當 0，不要讓畫面炸掉
        case 'op.add': return N(A0()) + N(A1());
        case 'op.sub': return N(A0()) - N(A1());
        case 'op.mathop': {
          var x = N(A1()), f = String(v.args[0]).trim();
          return f === '無條件捨去' ? Math.floor(x) : f === '無條件進位' ? Math.ceil(x)
               : f === '平方根' ? Math.sqrt(x) : Math.abs(x);
        }
        case 'op.join': return String(A0() == null ? '' : A0()) + String(A1() == null ? '' : A1());
        case 'op.gt': return cmp(A0(), A1()) > 0;            // Scratch 的比較：兩邊都是數字才比大小
        case 'op.lt': return cmp(A0(), A1()) < 0;
        case 'op.eq': return cmp(A0(), A1()) === 0;
        case 'op.and': return evalArg(v.args[0], vars, params) === true && evalArg(v.args[1], vars, params) === true;
        case 'op.or':  return evalArg(v.args[0], vars, params) === true || evalArg(v.args[1], vars, params) === true;
        case 'sensing.answer': return world.answer == null ? '' : world.answer;
        case 'list.item': return item(String(v.args[0]).trim(), A1());
        case 'list.contains': { var hv = A1(); return listOf(String(v.args[0]).trim()).some(function (x) { return cmp(x, hv) === 0; }); }
        case 'list.indexof': { var iv = A0(), IL = listOf(String(v.args[1]).trim()); for (var ix = 0; ix < IL.length; ix++) if (cmp(IL[ix], iv) === 0) return ix + 1; return 0; }
        case 'op.mul': return N(A0()) * N(A1());
        case 'op.random': { var ra = N(A0()), rb = N(A1()), lo = Math.min(ra, rb), hi = Math.max(ra, rb); return lo % 1 || hi % 1 ? lo + Math.random() * (hi - lo) : lo + Math.floor(Math.random() * (hi - lo + 1)); }
        case 'list.length': return listOf(String(v.args[0]).trim()).length;
        case 'list.contents': return listOf(String(v.args[0]).trim()).join(' ');
      }
      return 0;
    }
    function evalArgs(n, vars, params) {
      return (n.args || []).map(function (v) { return evalArg(v, vars, params); });
    }

    function flatten(list, out, defs, params, depth, vars) {
      depth = depth || 0;
      vars = vars || {};
      params = params || {};
      if (depth > 8) return;
      (list || []).forEach(function (n) {
        if (out.length >= 400) return;
        if (isDefine(n.id)) return;                                  // 定義本身不執行
        var v = evalArgs(n, vars, params);            // 空格先算成數字
        if (n.id === 'data.setvar') {
          vars[String(n.args[0]).trim()] = parseFloat(v[1]) || 0;
          return;                                                    // 沒有畫面效果，不必排進動作
        }
        if (n.id === 'data.changevar') {
          var k = String(n.args[0]).trim();
          vars[k] = (vars[k] || 0) + (parseFloat(v[1]) || 0);
          return;
        }
        if (isCall(n.id)) {
          var d = defs[String(n.args[0]).trim()];
          if (!d) return;                                            // 呼叫了不存在的積木 → 略過
          /* 把「定義時取的參數名」配上「呼叫時填的值」。
             定義 畫圖形 (N) (邊長) ＋ 呼叫 畫圖形 4 30 → { N:4, 邊長:30 } */
          var np = {}, cnt = Math.min(CALL_IDS[n.id], DEFINE_IDS[d.id]);
          for (var q = 0; q < cnt; q++) {
            np[String(d.args[q + 1]).trim()] = parseFloat(v[q + 1]) || 0;
          }
          flatten(d.children, out, defs, np, depth + 1, vars);
          return;
        }
        if (n.id === 'control.repeat') {
          var t = Math.max(0, Math.min(50, Math.round(parseFloat(v[0])) || 0));
          for (var k2 = 0; k2 < t && out.length < 400; k2++) flatten(n.children, out, defs, params, depth + 1, vars);
          return;
        }
        out.push({ node: n, vals: v });
      });
    }
    function exec(step, stepMs) {
      if (stepMs == null) stepMs = 280;
      var n = step.node, a = step.vals || n.args;     // vals 是空格算完的值
      var num = function (i) { return parseFloat(a[i]) || 0; };
      var move = function (dist) {
        var x0 = st.x, y0 = st.y;
        // Scratch 的方向：90 = 右、0 = 上
        st.x += Math.sin(st.dir * Math.PI / 180) * dist;
        st.y += Math.cos(st.dir * Math.PI / 180) * dist;
        drawTo(x0, y0, st.x, st.y);
      };
      switch (n.id) {
        case 'motion.move':      move(num(0)); break;
        case 'pen.down':         st.down = true; break;
        case 'pen.up':           st.down = false; break;
        case 'pen.clear':        segs = []; if (ctx) ctx.clearRect(0, 0, pen.width, pen.height); break;
        case 'pen.color':        st.color = PEN_COLORS[String(a[0]).trim()] || '#e5484d'; break;
        case 'motion.turnright': st.dir += num(0); break;
        case 'motion.turnleft':  st.dir -= num(0); break;
        case 'motion.goto':      st.x = num(0); st.y = num(1); break;   // 定位不留筆跡
        case 'motion.point':     st.dir = num(0); break;
        case 'motion.setx': {
          var xs0 = st.x; st.x = num(0); drawTo(xs0, st.y, st.x, st.y); break;
        }
        case 'motion.sety': {
          var ys0 = st.y; st.y = num(0); drawTo(st.x, ys0, st.x, st.y); break;
        }
        case 'motion.changex': {
          var x0 = st.x; st.x += num(0); drawTo(x0, st.y, st.x, st.y); break;
        }
        case 'motion.changey': {
          var y0 = st.y; st.y += num(0); drawTo(st.x, y0, st.x, st.y); break;
        }
        case 'looks.say':        speak(a[0]); break;
        // 這兩塊的秒數是程式自己寫的，不受快轉影響 —— 它們就是在「等」
        case 'looks.sayfor':     speak(a[0], num(1) * 1000); return Math.max(200, num(1) * 1000);
        case 'looks.change':     st.size = Math.max(.3, Math.min(2.5, st.size + num(0) / 100)); break;
        case 'looks.next':       sprite.textContent = sprite.textContent === '🐱' ? '😺' : '🐱'; break;
        case 'sound.play':       speak('♪ ' + a[0], 700); break;
        case 'control.wait':     return Math.max(200, num(0) * 1000);
        /* ★ 2026-12-14：第 4 關的積木也會動了（原本這幾塊在舞台上什麼都不做） */
        case 'looks.show':       st.visible = true; break;
        case 'looks.hide':       st.visible = false; break;
        case 'looks.costume':    st.costume = String(a[0]).trim(); break;
        case 'motion.gotorandom':st.x = Math.round(Math.random() * 400 - 200); st.y = Math.round(Math.random() * 280 - 140); break;
        case 'motion.gotomouse': st.x = world.mouse.x; st.y = world.mouse.y; break;
        case 'motion.gotosprite': { var gp = placeOf(a[0]); if (gp) { st.x = gp.x; st.y = gp.y; } break; }
        case 'motion.pointto': { var pp = placeOf(a[0]); if (pp && (pp.x !== st.x || pp.y !== st.y)) st.dir = Math.atan2(pp.x - st.x, pp.y - st.y) * 180 / Math.PI; break; }
        case 'music.note': speak('🎵 ' + a[0]); tone(num(0), Math.max(0, num(1)) * 0.5); return Math.max(60, num(1) * 500);
      }
      paint();
      return stepMs;
    }

    /* ── 檢查答案 ── */
    function say(t, ok) {
      msg.textContent = t;
      msg.style.color = t ? (ok ? '#16a34a' : '#b45309') : '';
    }
    /* 可以接受的答案：第一份是參考解答，後面是課本認可的其他解法。
       ★ 為什麼要有這個
         課本（p.135 教學叮嚀）明講：學生把下筆與停筆放在重複積木中，
         「執行結果也正確」，並且「相同問題可以有不同的解法」。
         判定只認一種寫法的話，那句話就是假的 ——
         學生完全做對卻被說錯，比沒有回饋更糟。
       ★ 但也不是「畫出來一樣就算過」
         這一關要學的是模組化。六段一樣的積木也畫得出六個正方形，
         那不能算過。所以是「幾份指定的正確寫法」，不是「畫得像就好」。 */
    var loose = opts.loose || [];
    /** 這個角色可以接受的答案（第一份是參考解答） */
    function targetsOf(sp) { return [{ goal: sp.goal, note: '' }].concat(sp.alts || []); }
    /** 錯誤訊息前面標角色 —— 兩個角色的時候，不講是哪一個等於沒講 */
    function who(sp) {
      return multi ? '【' + (sp.icon ? sp.icon + ' ' : '') + sp.name + '】' : '';
    }

    /* ★ 2026-12-16 檢查答案沒過：把 diffHint 指的那一塊框紅（文字說「第 3 塊」，框起來省得一塊一塊數）。
       canon 和原本的程式一塊對一塊，所以 diffHint 走過的位置直接拿回原本的積木樹上找。 */
    var badPath = null;
    function markBad(all, path) {
      [].slice.call(midBox.querySelectorAll('.bk-bad')).forEach(function (x) { x.classList.remove('bk-bad'); });
      if (!path || !path.length) return;
      var list = all, node = null;
      for (var k = 0; k < path.length; k++) {
        var step = path[k];
        if (typeof step === 'number') { node = (list || [])[step]; if (!node) return; }
        else list = node[step];
      }
      var e2 = node && byUid(node.uid);
      if (!e2) return;
      e2.classList.add('bk-bad');
      try { e2.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
    }
    /* 單獨放著的橢圓、六角形不會跑（Scratch 也是）⇒ 判定、送出時都不算；答錯時才提醒 */
    function isRepNode(n) { return DEFS[n.id].shape === 'reporter'; }
    function solidOf(sp) { return wholeOf(sp).filter(function (n) { return !isRepNode(n); }); }
    function solid() { var out = []; SP.forEach(function (sp) { out = out.concat(solidOf(sp)); }); return out; }
    function check() {
      stats.tries++;
      markBad(null, null);
      if (!solid().length) { say('程式區還是空的，先從左邊拖幾塊積木過來。'); return; }

      /* opts.judge（新制試做 2026-12-24）：看跑出來的結果，不和標準答案逐塊比。
         回傳 { ok, msg }；沒給就照舊。 */
      if (opts.judge) {
        var strayAt = -1, allIn = solid();
        allIn.forEach(function (n, i) { if (strayAt < 0 && n._brk) strayAt = i; });
        var jr = strayAt >= 0 ? { ok: false, msg: '框起來的那一疊沒有接在帽子積木底下，按綠旗不會跑 —— 把它接上去，或拖回左邊積木盒刪掉。' }
                              : opts.judge(SP.map(function (sp) { return plain(solidOf(sp)); }), { tries: stats.tries, runs: stats.runs, secs: Math.round((Date.now() - stats.t0) / 1000) });
        if (!jr.ok && jr.lists) {                              // 出錯的那一組數字直接放上舞台，點角色就看得到哪裡錯
          stopAll(true); world.vars = {}; world.order = [];
          Object.keys(LCFG.lists || {}).forEach(function (k) { world.lists[k] = (jr.lists[k] || []).slice(); });
          renderLists(); refreshMons();
          jr.msg += '（這組數字已經放在舞台上，點機器人看看它怎麼跑。）';
        }
        var lone = !jr.ok && !jr.half && strayAt < 0 && SP.some(function (sp) { return sp.program.some(isRepNode); });
        say((jr.ok ? '✅ ' : jr.half ? '🚩 ' : '❌ ') + jr.msg + (lone ? '（程式區還有單獨放著的條件或數值，是不是忘了放進格子裡？）' : ''), jr.ok || jr.half);      // half＝基本題的前半段做到了（puzzleui.js）
        if (strayAt >= 0) markBad(allIn, [strayAt]);
        else if (!jr.ok) { try { msg.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} }
        if (!jr.ok) { if (!passed && !jr.half && opts.onWrong) opts.onWrong(stats.tries); return; }
        if (opts.party) {
          party();
          var pr = stage.getBoundingClientRect();              // 手機、平板直拿時舞台在下面：帶過去看
          if (pr.bottom < 80 || pr.top > (window.innerHeight || 0) - 80) { try { stage.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} }
        }
        if (!passed) { passed = true; if (opts.onPass) opts.onPass(plain(solid()), SP.map(function (sp) { return plain(solidOf(sp)); }),
                                                                    { tries: stats.tries, runs: stats.runs, secs: Math.round((Date.now() - stats.t0) / 1000) }); }
        return;
      }

      /* ★ 一個角色一份判定。
         ⚠️ 不可以把兩個角色串起來比 —— 那會變成「兩個角色的順序也要對」，
            而在真的 Scratch 裡它們根本沒有先後。 */
      var notes = [];
      for (var k = 0; k < SP.length; k++) {
        var sp = SP[k], all = solidOf(sp), ts = targetsOf(sp), hit = null;
        for (var i = 0; i < ts.length && !hit; i++) {
          if (same(all, ts[i].goal, loose)) hit = ts[i];
        }
        if (hit) { if (hit.note) notes.push(hit.note); continue; }
        /* 「差在哪」要拿最接近的那一份來比 —— 學生在拼另一種解法時，
           硬拿參考解答去比，會指著一個他根本沒打算寫的地方叫他改。 */
        var got = canon(all), best = canon(ts[0].goal), bs = -1;
        ts.forEach(function (t) {
          var w = canon(t.goal), sc = score(got, w, loose);
          if (sc > bs) { bs = sc; best = w; }
        });
        badPath = null;
        var looseAt = -1, wantHat = (sp.goal || []).some(function (n) { return DEFS[n.id] && DEFS[n.id].shape === 'hat'; });
        all.forEach(function (n, i) { if (looseAt < 0 && wantHat && n._brk) looseAt = i; });
        if (looseAt >= 0) {
          say('❌ ' + who(sp) + '框起來的那一疊沒有接在帽子積木底下，按綠旗不會跑 —— 把它接上去，或拖回左邊積木盒刪掉。');
          markBad(all, [looseAt]);
        } else {
          say('❌ ' + who(sp) + diffHint(got, best));
          markBad(all, badPath);
        }
        /* ★ 沒拼對（程式區不是空的）⇒ 告訴頁面。11502 關卡頁拿它拉長下一次「這一關要做出什麼」的閱讀時間
           （老師 2026-11-20：10 → 20 → 30 秒）。已經拼對過的關卡再試錯不算。 */
        if (!passed && opts.onWrong) opts.onWrong(stats.tries);
        return;
      }
      say(notes.length
            ? '✅ 這樣也對！' + notes.join(' ')
            : ('✅ 組對了！' + (passed ? '' : ' 這一關通過。')),
          true);
      /* 第二個參數：每個角色各一份程式（後端重新判定要用，見 judge）。
         第一個參數照舊（全部角色串起來），舊的呼叫端不受影響。 */
      /* 第三個參數：過程紀錄（檢查幾次、執行幾次、花幾秒）—— 後端記下來，教師端可疑紀錄頁用。 */
      if (!passed) { passed = true; if (opts.onPass) opts.onPass(plain(solid()), SP.map(function (sp) { return plain(solidOf(sp)); }),
                                                                  { tries: stats.tries, runs: stats.runs, secs: Math.round((Date.now() - stats.t0) / 1000) }); }
    }
    /** 給一句「差在哪」，不要只說錯 —— 學生看到「錯了」只會亂試。
        差別藏在 C 型積木裡面時要一路追進去講（「第 5 塊裡面的第 2 塊」）：
        只說「裡面包的積木不對」，等於叫學生自己一塊一塊試。 */
    function diffHint(got, want, where, path) {
      where = where || ''; path = path || [];
      /* 數量不對：在 C 型積木裡面 ⇒ 框那一塊 C 型積木；在最外層 ⇒ 不框（不知道是哪一塊） */
      if (got.length !== want.length) badPath = path.length ? path.slice(0, -1) : null;
      if (got.length < want.length) return where + '積木還不夠，再想想少了哪一步。';
      if (got.length > want.length) return where + '積木太多了，有幾塊是用不到的。';
      /* ★ 2026-12-24：畫面上分成「函式區」和「主程式」兩格，編號卻從定義開始連著數
           ⇒ 主程式的第 3 塊被說成「第 4 塊」，學生會去改錯的那一塊。最外層改成各數各的。 */
      var nDef = path.length ? 0 : want.filter(function (n) { return isDefine(n.id); }).length;
      for (var i = 0; i < want.length; i++) {
        var at = !nDef ? where + '第 ' + (i + 1) + ' 塊積木'
               : i < nDef ? '函式區的' + (nDef > 1 ? '第 ' + (i + 1) + ' 個' : '') + '「定義」'
               : '主程式的第 ' + (i + 1 - nDef) + ' 塊積木';
        badPath = path.concat([i]);
        if (got[i].id !== want[i].id) return at + '不對。';
        // 寬鬆的積木（例如定位座標）本來就不比數字，這裡也不能拿它來挑毛病
        if (loose.indexOf(want[i].id) < 0 &&
            JSON.stringify(got[i].args) !== JSON.stringify(want[i].args)) {
          /* 名字對不上要講清楚是「對不上」，不是「取錯字」——
             名字本來就可以自己取，說「文字要再改一下」會害學生
             回頭去猜參考答案到底叫什麼，那正是我們不想考的東西。 */
          var d = DEFS[want[i].id] || {};
          var bad = (d.idArgs || []).filter(function (k) { return got[i].args[k] !== want[i].args[k]; });
          if (bad.length) {
            return got[i].args[bad[0]] === '(沒有取名字)'
              ? at + '還沒取名字。'
              : at + '的名字，和你在別的地方寫的對不起來 —— '
                + '「定義」和「呼叫」要用同一個名字（叫什麼都可以）。';
          }
          /* ★ 2026-12-16 第 6 關改成一層層嵌之後，「格子裡放的積木」也要講得出來 */
          for (var ak = 0; ak < want[i].args.length; ak++) {
            var wa = want[i].args[ak], ga = got[i].args[ak];
            if (wa && typeof wa === 'object') {
              if (!ga || typeof ga !== 'object') return at + '的第 ' + (ak + 1) + ' 個格子還空著（或填了字）—— 要放一塊積木進去。';
              if (JSON.stringify(ga) !== JSON.stringify(wa)) return at + '的第 ' + (ak + 1) + ' 個格子裡，放的積木（或它裡面的東西）不太對。';
            } else if (ga && typeof ga === 'object') return at + '的第 ' + (ak + 1) + ' 個格子不必放積木，直接填字或數字。';
          }
          return at + '的數字或文字要再改一下。';
        }
        if (want[i].children && !eqList(got[i].children || [], want[i].children, loose))
          return diffHint(got[i].children, want[i].children, at + '裡面的', path.concat([i, 'children']));
        if (want[i].children2 && !eqList(got[i].children2 || [], want[i].children2, loose))
          return diffHint(got[i].children2, want[i].children2, at + '「否則」裡面的', path.concat([i, 'children2']));
      }
      badPath = path.length ? path.slice(0, -1) : null;
      return where ? where + '順序不太對。' : '順序好像不太對，再對照一次任務說明。';
    }

    flagBtn.addEventListener('click', run);
    stopBtn.addEventListener('click', function () { stopAll(); });
    runBtn.addEventListener('click', run);
    checkBtn.addEventListener('click', check);
    clearBtn.addEventListener('click', function () {
      /* ★ 2026-12-25：積木拼圖的變化題是「接著改」，積木盒裡沒有帽子積木 —— 真的清空就再也拼不回來。
           ⇒ opts.origin() 給了一開始的程式的話，回到那個樣子。 */
      remember(); stopAll(true);
      var st0 = opts.origin && opts.origin();
      clearAll(); if (st0) restore(st0); redraw(); resetStage(); say(''); changed();
    });
    if (opts.origin && opts.origin()) { clearBtn.textContent = '↺ 重新開始'; clearBtn.title = '回到這一題一開始的程式（按「復原」可以拿回來）'; }
    undoBtn.addEventListener('click', undo);
    redoBtn.addEventListener('click', redo);
    /* 縮放：記在這台電腦（下次打開還是同一個大小） */
    /* 縮放：沒自己調過 ⇒「自動」—— 積木比程式區寬就自動縮小到放得下（最小 70%），變窄了再放大回 100%。
       自己按過 ＋／− ⇒ 照自己的，記在這台電腦；按 ＝ 回到自動。 */
    var zoomLv = 1, zoomAuto = true;
    try { var zs = localStorage.getItem('bk-zoom'); if (zs) { zoomLv = Number(zs) || 1; zoomAuto = false; } } catch (e) {}
    function applyZoom(save) {
      zoomLv = Math.max(0.6, Math.min(1.6, Math.round(zoomLv * 10) / 10));
      areas().forEach(function (a) { a.style.zoom = zoomLv === 1 ? '' : String(zoomLv); });
      zPct.textContent = (zoomAuto ? '自動 ' : '') + Math.round(zoomLv * 100) + '%';
      if (save) { try { localStorage.setItem('bk-zoom', String(zoomLv)); } catch (e) {} }
    }
    function fitZoom() {
      if (!zoomAuto || drag) return;
      var need = 1, seen = false;
      areas().forEach(function (a) {
        var W = a.getBoundingClientRect().width, C = 0;
        if (!W) return;
        seen = true;
        [].slice.call(a.children).forEach(function (sg) {
          if (sg.classList.contains('bk-seg')) C = Math.max(C, sg.offsetLeft + sg.scrollWidth);
        });
        if (C) need = Math.min(need, W / (C + 18));
      });
      if (!seen) return;
      var z = Math.max(0.7, Math.min(1, Math.floor(need * 10) / 10));
      if (z !== zoomLv) { zoomLv = z; applyZoom(false); }
    }
    zIn.addEventListener('click', function () { zoomAuto = false; zoomLv += 0.2; applyZoom(true); });
    zOut.addEventListener('click', function () { zoomAuto = false; zoomLv -= 0.2; applyZoom(true); });
    zReset.addEventListener('click', function () {
      zoomAuto = true; zoomLv = 1;
      try { localStorage.removeItem('bk-zoom'); } catch (e) {}
      applyZoom(false); fitZoom();
    });
    zReset.title = '回到自動（積木太寬就自動縮小）';
    tidyBtn.addEventListener('click', function () {
      remember();
      SP.forEach(function (sp) { [sp.defs, sp.program].forEach(function (l) { l.forEach(function (n) { delete n._pos; }); }); });
      redraw(); changed(); say('🧹 積木排整齊了。');
    });
    applyZoom(false); setTimeout(fitZoom, 0);
    speedSel.addEventListener('change', function () {
      speedMode = speedSel.value;
      if (speedMode !== 'step' && waitingNext) { var f = waitingNext; waitingNext = null; nextBtn.style.display = 'none'; f(); }
    });
    nextBtn.addEventListener('click', function () { if (waitingNext) { var f = waitingNext; waitingNext = null; f(); } });
    rightBox.insertBefore(listBox, stageWrap.nextSibling);
    rightBox.insertBefore(harnessEl, listBox.nextSibling);
    if (LCFG.lists) { genData(); resetWorld(); }
    if (SP.some(function (sp) { return sp.given; })) clearAll();          // 系統寫好的角色先放進去
    if (opts.initial) { try { restore(opts.initial); } catch (e) { console.warn('草稿讀不回來', e); } }

    redraw();
    /* ⚠️ 掛上去之後馬上按執行的話，這一格會在執行**途中**（甚至執行完）才跑 —— 把小貓拉回原點、把畫好的線擦掉。
       原本一步一步慢慢演看不出來；新的引擎一口氣跑好幾步就會撞到。⇒ 已經執行過就不必再重設。 */
    setTimeout(function () { if (!running && !stats.runs && wrap.isConnected) { resetStage(); previewGame(); } }, 0);

    return {
      reset: function () { clearAll(); redraw(); resetStage(); say(''); },
      /* 載入：自動把「定義」放進函式區、其餘放進主程式 */
      load: function (list, which) {
        /* which：要載到第幾個角色（多角色關卡才需要，預設第 1 個）。
           ⚠️ 這支只有測試與「載入上次進度」在用 —— 學生是用拖的。 */
        clearAll();
        var sp = SP[which || 0] || SP[0];
        (list || []).forEach(function (n) {
          (isDefine(n.id) && sp.defArea ? sp.defs : sp.program).push(n);
        });
        redraw();
      },
      /* 多角色關卡：一次載入每個角色的程式（陣列的陣列） */
      loadAll: function (lists) {
        clearAll();
        (lists || []).forEach(function (list, i) {
          var sp = SP[i]; if (!sp || sp.given) return;
          (list || []).forEach(function (n) {
            (isDefine(n.id) && sp.defArea ? sp.defs : sp.program).push(n);
          });
        });
        redraw();
      },
      get sprites() { return SP.length; },
      /* ★ 2026-12-14：草稿（重新整理不必重拼）—— stateOf()／restore() 用的是 plain 格式 */
      get state() { return stateOf(); },
      restore: function (state) { restore(state); },
      /* 回到存檔點：按「復原」拿得回來（restore 是開檔用的，不進復原） */
      rewind: function (state, text) { remember(); stopAll(true); restore(state); redraw(); resetStage(); say(text || ''); changed(); },
      isEmpty: function () { return !whole().length; },
      stop: function () { stopAll(true); },
      /* 測試用（shared/tests/simup.test.js）：看舞台上的狀態、切速度 */
      _debug: { world: function () { return world; }, actors: function () { return actors; },
                stage: function () { return { st: st, segs: segs.length }; },
                speed: function (m) { speedMode = m; speedSel.value = m; } },
      get program() { return plain(solid()); }
    };
  }

  /**
   * 不碰畫面的判定：和 mount 裡的 check() 同一套規則（逐角色、參考解答或任一 alts、loose、名字只看對應）。
   * ★ 2026-11-18：下學期模擬器通關改由後端重新判定（防 F12 假造），
   *   後端的 Python 版（11502/backend.ipynb 的 sim_judge）必須和這一支**結果一模一樣** ——
   *   shared/tests/simjudge.test.js 用同一批程式兩邊各判一次對照。
   * @param level    關卡資料（goal／alts／sprites／loose）
   * @param programs 每個角色一份 plain 程式，順序同 level.sprites（沒有 sprites 就是一份）
   */
  function judge(level, programs) {
    level = level || {};
    var sprites = (level.sprites && level.sprites.length) ? level.sprites
                : [{ goal: level.goal || [], alts: level.alts || [] }];
    if (!programs || programs.length !== sprites.length) return false;
    var loose = level.loose || [];
    // 全部角色都沒有積木＝還沒做（和 check() 一樣是看「全部」，不是逐角色）
    if (!programs.some(function (p) { return p && p.length; })) return false;
    for (var k = 0; k < sprites.length; k++) {
      var p = programs[k] || [];
      var ts = [sprites[k].goal || []].concat((sprites[k].alts || []).map(function (a) { return a.goal || []; }));
      var hit = false;
      for (var i = 0; i < ts.length && !hit; i++) hit = same(p, ts[i], loose);
      if (!hit) return false;
    }
    return true;
  }

  /* ⚠️ 2026-12-25 模擬學生操作抓到：在數字格打完字，滑鼠還停在格子上就滾滾輪捲頁面 ⇒ 瀏覽器會把數字跟著加減
        （打 6 變成 14），學生不會發現 ⇒ 一滾就先離開那一格。整頁的數字格都適用（實驗室的「猜幾次」也是）。 */
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('wheel', function (e) { var t = e.target; if (t && t.type === 'number' && t === document.activeElement) t.blur(); }, { passive: true, capture: true });

  global.BLOCKS = {
    SHAPE: SHAPE,          // 積木外形：下學期互動裡的積木（editlab、paramlab、anglelab）也用這一份
    CATS: CATS,
    DEFS: DEFS,
    mount: mount,
    judge: judge,
    _plain: plain,
    _canon: canon,
    _same: same,
    _score: score,
    _pseudo: pseudoFrom
  };

})(window);
