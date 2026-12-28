/* =====================================================================
   小鳥試驗場（第 4 關 4-3-1 小鳥吃蟲）
   ---------------------------------------------------------------------
   ★ 老師 2026-12-17：參考 5016B，用「一定要手動才能完成」的操作教概念，不要全是選擇題。
   ⇒ 三段，全部要親手做：
     ① 預測：把 🍽️（吃得到）／❌（吃不到）卡片**拖到**四種情況上
        （沒按／按著 × 嘴巴沒碰到／碰到）。
     ② 做出來：在舞台上**移動小鳥、按住滑鼠**，親手做出那四種情況。
        做到的那一張自己打勾，旁邊對照「你預測的」和「實際的」。
     ③ 找反例：做出「按著滑鼠、小鳥的**身體**碰到蟲，卻吃不到」。
        —— 這一關的條件是「碰到顏色 橘」（嘴巴），不是「碰到小鳥」。

   ★ 和條件判斷實驗室（logiclab.js）的分工
     那一個用數字練「且／或／不成立」；這一個把「且」放回這一關自己的遊戲裡，
     條件的兩邊**現場亮給他看**（✔／✘），不是用讀的。

   ★ 操作方式（照 Scratch 的遊戲：小鳥跟著鼠標、按下滑鼠鍵＝彎腰吃）
     · 滑鼠：在舞台上移動＝小鳥跟著跑；在舞台上按住＝滑鼠鍵被按下。
     · 手指／觸控筆：拖小鳥移動；「滑鼠鍵」用舞台下方的按鈕切換（按住中／放開）。
       ⚠️ 手指一碰就算「按下」的話，平板上永遠做不出「沒按但碰到」那一種。
     · 那顆按鈕滑鼠也能用 —— 拖不順的時候的退路（5016B 原則 4）。

   ⚠️ 體驗不算星、不影響通關；badge（1～3，看預測對幾個）只存給老師看。

   用法：
     BIRDLAB.mount(host, { big: true, onPass: fn })
   ===================================================================== */
(function (global) {
  'use strict';

  var VERSION = '2026-12-17-birdlab';

  /* ── 規則（純函式，沒有畫面，可以單獨測）───────────── */

  /* 舞台大小（單位就是 px，畫面上再等比例縮放） */
  var W = 400, H = 240;
  /* ⚠️ 嘴巴離身體中心要夠遠 —— 太近的話「身體碰到、嘴巴沒碰到」幾乎做不出來。
     嘴巴在左邊（🐦 面向左），彎腰時跟著轉 −35 度（和這一關舞台的「小鳥彎腰」一樣）。 */
  var BODY_R = 22, MOUTH = { dx: -24, dy: 2, r: 8 }, WORM_R = 13, TILT = -35;

  function mouthOf(b) {
    var a = (b.pressed ? TILT : 0) * Math.PI / 180;
    var x = MOUTH.dx, y = MOUTH.dy;
    return { x: b.x + x * Math.cos(a) - y * Math.sin(a), y: b.y + x * Math.sin(a) + y * Math.cos(a) };
  }
  function dist(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)); }
  /** 現在這一刻：條件兩邊各成不成立 */
  function senseOf(b, worm, up) {
    var m = mouthOf(b);
    var mouth = dist(m, worm) < MOUTH.r + WORM_R;
    var body = dist(b, worm) < BODY_R + WORM_R;
    return { mouth: mouth, body: body || mouth, press: !!b.pressed, eat: mouth && !!b.pressed === !up };
  }
  /* 四種情況。⚠️ 判斷用的是「嘴巴」—— 和這一關的程式一樣（碰到顏色 橘）。 */
  var CASES = [
    { key: 'nn', press: false, mouth: false, t: '<b>沒按</b>滑鼠<br>嘴巴<b>沒碰到</b>蟲' },
    { key: 'ny', press: false, mouth: true,  t: '<b>沒按</b>滑鼠<br>嘴巴<b>碰到</b>蟲' },
    { key: 'yn', press: true,  mouth: false, t: '<b>按著</b>滑鼠<br>嘴巴<b>沒碰到</b>蟲' },
    { key: 'yy', press: true,  mouth: true,  t: '<b>按著</b>滑鼠<br>嘴巴<b>碰到</b>蟲' }
  ];
  function caseOf(s) {
    for (var i = 0; i < CASES.length; i++) if (CASES[i].press === s.press && CASES[i].mouth === s.mouth) return CASES[i].key;
    return '';
  }
  /* up＝這一次的規則是「放開滑鼠」才吃得到（每次打開不一定，不能背答案） */
  function eatOf(key, up) { return key === (up ? 'ny' : 'yy'); }
  /** 預測錯的時候講為什麼 */
  function whyOf(key, up) {
    if (up) return {
      nn: '滑鼠放開了，但<b>嘴巴沒碰到</b>。兩件事要<b>都做到</b>才算 —— 所以吃不到。',
      ny: '嘴巴碰到<b>而且</b>放開滑鼠 —— 兩件都做到，吃得到。',
      yn: '兩件都沒做到 —— 當然吃不到。',
      yy: '嘴巴碰到了，但<b>還按著滑鼠</b>。兩件事要<b>都做到</b>才算 —— 所以吃不到。'
    }[key];
    return {
      nn: '兩件都沒做到 —— 當然吃不到。',
      ny: '嘴巴碰到了，但<b>沒按滑鼠</b>。兩件事要<b>都做到</b>才算 —— 所以吃不到。',
      yn: '按著滑鼠，但<b>嘴巴沒碰到</b>。少一件就不算 —— 所以吃不到。',
      yy: '嘴巴碰到<b>而且</b>按著滑鼠 —— 兩件都做到，吃得到。'
    }[key];
  }
  /** 反例：按著、身體碰到、嘴巴沒碰到 */
  function isCounter(s, up) { return s.press === !up && s.body && !s.mouth; }
  function badgeOf(right) { return right >= 4 ? 3 : (right >= 3 ? 2 : 1); }

  /* ── 畫面 ─────────────────────────────────────── */
  var CSS = [
    '.bd{font-size:13.5px;line-height:1.8;color:#1e293b}',
    /* ★ 2026-12-21 配色統一（整體檢查第 7 項）：親手操作的任務框一律橘色（#fff7ed／#fdba74，粗框），
       規則說明框一律靛色（#eef2ff／#c7d2fe，細框）—— 同一關兩個實驗室不會再各是一種顏色。 */
    '.bd-tip{background:#fff7ed;border:2px solid #fdba74;border-radius:12px;padding:11px 14px;margin-bottom:11px;min-height:96px}',
    '.bd-tip .ph{font-size:15px;font-weight:900;color:#9a3412}',
    '.bd-toks{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:9px}',
    '.bd-tok{touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;font-weight:900;font-size:16px;',
    '  border-radius:12px;padding:6px 14px;border:3px solid;background:#fff}',
    '.bd-tok.eat{border-color:#16a34a;color:#166534}.bd-tok.no{border-color:#dc2626;color:#991b1b}',
    '.bd-tok.held{outline:4px solid #f97316;outline-offset:3px}',
    '.bd-ghost{position:fixed;z-index:9999;pointer-events:none;font-weight:900;font-size:16px;border-radius:12px;',
    '  padding:6px 14px;border:3px solid #64748b;background:#fff;opacity:.9}',
    '.bd-cases{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:11px}',
    '@media (max-width:640px){.bd-cases{grid-template-columns:repeat(2,1fr)}}',
    '.bd-case{border:2px dashed #94a3b8;border-radius:12px;padding:8px;background:#f8fafc;text-align:center;font-size:13px;cursor:pointer}',
    '.bd-case.hot{border-color:#f97316;background:#fff7ed}',
    '.bd-case.done{border-style:solid;border-color:#16a34a;background:#f0fdf4}',
    '.bd-case.miss{border-style:solid;border-color:#f59e0b;background:#fffbeb}',
    '.bd-case .pred{display:block;margin-top:5px;font-weight:900;min-height:24px}',
    '.bd-case .res{display:block;margin-top:4px;font-size:12px;line-height:1.6;text-align:left}',
    '.bd-cond{background:#0f172a;color:#e2e8f0;border-radius:11px;padding:9px 13px;font-size:14px;margin-bottom:8px}',
    '.bd-cond .y{color:#86efac;font-weight:900}.bd-cond .n{color:#fca5a5;font-weight:900}',
    '.bd-cond .c{color:#c4b5fd;font-weight:700}',
    '.bd-stage{position:relative;width:100%;max-width:520px;aspect-ratio:400/240;background:linear-gradient(#e0f2fe,#dcfce7);',
    '  border:2px solid #cbd5e1;border-radius:12px;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;cursor:none}',
    '.bd-stage.lock{filter:grayscale(.8);opacity:.45;cursor:not-allowed}',
    '.bd-o{position:absolute;transform:translate(-50%,-50%);pointer-events:none;line-height:1}',
    '.bd-bird{font-size:44px}',
    '.bd-worm{font-size:26px}',
    '.bd-mouth{width:12px;height:12px;border-radius:50%;background:#ff6b1e;box-shadow:0 0 0 2px #fff}',
    '.bd-row{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin-top:8px}',
    '.bd-press{background:#fff;border:3px solid #64748b;color:#334155;border-radius:12px;padding:7px 16px;',
    '  font-size:14px;font-weight:900;cursor:pointer;font-family:inherit;touch-action:manipulation}',
    '.bd-press.on{background:#fde68a;border-color:#b45309;color:#78350f}',
    '.bd-msg{font-size:13.5px;line-height:1.85;padding:9px 12px;border-radius:9px;margin-top:10px}',
    '.bd-msg.good{background:#dcfce7;color:#166534}.bd-msg.bad{background:#fee2e2;color:#991b1b}.bd-msg.info{background:#eff6ff;color:#1e3a8a}',
    '.bd-goal{margin-top:10px;background:#fff7ed;border:2px solid #fdba74;border-radius:12px;padding:9px 13px;font-weight:700}',
    '.bd-goal.done{background:#f0fdf4;border-color:#86efac}',
    '.bd-next{background:#7c3aed;color:#fff;border:0;border-radius:10px;padding:9px 18px;font-size:14.5px;',
    '  font-weight:800;cursor:pointer;font-family:inherit;margin-top:8px}',
    /* ── 放大版 ── */
    '.bd-big .bd-tip{font-size:14.5px;padding:14px 17px}',
    '.bd-big .bd-tip .ph{font-size:16.5px}',
    '.bd-big .bd-case{font-size:14px;padding:10px}',
    '.bd-big .bd-cond{font-size:16px;padding:12px 16px}',
    '.bd-big .bd-msg{font-size:15px;padding:12px 15px}'
  ].join('');
  function ensureStyle() {
    if (document.getElementById('bd-style')) return;
    var s = document.createElement('style');
    s.id = 'bd-style'; s.textContent = CSS;
    document.head.appendChild(s);
  }

  function mount(host, opts) {
    ensureStyle();
    opts = opts || {};
    var up = !!opts.up, CS = opts.shell ? CASES.slice().sort(function () { return Math.random() - 0.5; }) : CASES;       // 四張卡的排法也換
    var HOLD = up ? '放開滑鼠' : '按著滑鼠';
    var bird = { x: 200, y: 205, pressed: false };
    var worm = { x: 200, y: 80 };
    var pred = {}, done = {}, right = 0, eaten = 0, moved = 0;
    var counter = false, passed = false, held = null, msg = null;
    var phase = function () { return Object.keys(pred).length < 4 ? 1 : (Object.keys(done).length < 4 ? 2 : 3); };

    host.className = 'bd' + (opts.big ? ' bd-big' : '');
    render();

    function tok(k) { return k === 'eat' ? '🍽️ 吃得到' : '❌ 吃不到'; }
    function casesHtml() {
      return '<div class="bd-cases">' + CS.map(function (c) {
        var d = done[c.key], p = pred[c.key];
        var cls = d ? (d.ok ? ' done' : ' miss') : '';
        return '<div class="bd-case' + cls + '" data-case="' + c.key + '">' + c.t +
          '<span class="pred">' + (p ? '我預測：' + tok(p) : '（拖一張卡片到這裡）') + '</span>' +
          (d ? '<span class="res">' + (d.ok ? '✅ 預測對了 —— ' : '❗ 實際是<b>' + tok(eatOf(c.key, up) ? 'eat' : 'no') + '</b>：') + whyOf(c.key, up) + '</span>'
             : (phase() === 2 ? '<span class="res" style="color:#64748b">⬜ 到舞台上親手做出這個情況</span>' : '')) +
          '</div>';
      }).join('') + '</div>';
    }
    function condHtml(s) {
      var yn = function (v) { return v ? '<span class="y">✔ 做到了</span>' : '<span class="n">✘ 還沒</span>'; };
      return '<div class="bd-cond">📜 <span class="c">🟠 嘴巴碰到蟲</span> ' + yn(s.mouth) + '　<span class="c">而且</span>　<span class="c">' + HOLD + '</span> ' +
        yn(s.press === !up) + ' ⇒ ' +
        (s.eat ? '<span class="y">吃掉！</span>' : '<span class="n">吃不到</span>') +
        (s.body && !s.mouth ? '　<span style="color:#fde68a">（身體碰到了，但嘴巴沒有）</span>' : '') + '</div>';
    }
    function stageInner() {
      var m = mouthOf(bird);
      var pc = function (v, max) { return (v / max * 100) + '%'; };
      return '<div class="bd-o bd-worm" style="left:' + pc(worm.x, W) + ';top:' + pc(worm.y, H) + '">🐛</div>' +
        '<div class="bd-o bd-bird" style="left:' + pc(bird.x, W) + ';top:' + pc(bird.y, H) +
          ';transform:translate(-50%,-50%) rotate(' + (bird.pressed ? TILT : 0) + 'deg)">🐦</div>' +
        '<div class="bd-o bd-mouth" style="left:' + pc(m.x, W) + ';top:' + pc(m.y, H) + '"></div>';
    }
    function render() {
      var ph = phase(), s = senseOf(bird, worm, up);
      var tip = ph === 1
        ? '<div class="ph">① 先預測：這四種情況，小鳥吃不吃得到蟲？</div>' +
          '📜 這一次的規則：<b>🟠 嘴巴碰到蟲，而且' + HOLD + '</b>，才吃得到。<br>' +
          '把 <b>🍽️ 吃得到</b> 或 <b>❌ 吃不到</b> 卡片<b>拖到</b>每一種情況上（拖不順：先點卡片、再點情況）。四種都預測了，舞台才會打開。'
        : ph === 2
        ? '<div class="ph">② 到舞台上親手做出這四種情況</div>' +
          '滑鼠：在舞台上<b>移動</b>＝小鳥跟著跑，在舞台上<b>按住</b>＝滑鼠鍵被按下。' +
          '手指：<b>拖</b>小鳥移動，用下面的「滑鼠鍵」按鈕切換按住／放開。橘色小點是<b>嘴巴</b>。'
        : '<div class="ph">③ 最後一關：找反例</div>' +
          '做出這個情況：<b>' + HOLD + '、小鳥的身體碰到蟲，卻吃不到</b>。';
      /* ⚠️ 第 2、3 段：舞台排在卡片**上面**。
         卡片做到時會多一段說明、變高 —— 舞台在下面的話會被往下推，
         正在移動的小鳥就從滑鼠底下跑掉了（用 Playwright 實際移動時抓到的）。 */
      var toks = ph === 1 ? '<div class="bd-toks"><span class="bd-tok eat' + (held === 'eat' ? ' held' : '') + '" data-tok="eat">🍽️ 吃得到</span>' +
          '<span class="bd-tok no' + (held === 'no' ? ' held' : '') + '" data-tok="no">❌ 吃不到</span>' +
          '<span style="color:#64748b;font-weight:700">' + (held ? '👉 現在點一個情況' : '← 拖我（或點我）') + '</span></div>' : '';
      var stage = (ph >= 2 ? condHtml(s) : '') +
        '<div class="bd-stage' + (ph === 1 ? ' lock' : '') + '" id="bd-stage">' + stageInner() + '</div>' +
        '<div class="bd-row"><button class="bd-press' + (bird.pressed ? ' on' : '') + '" id="bd-press"' + (ph === 1 ? ' disabled' : '') + '>🖱️ 滑鼠鍵：' +
          (bird.pressed ? '按住中' : '放開') + '</button><span style="font-weight:700;color:#475569">🐛 吃掉 ' + eaten + ' 隻</span></div>';
      var goalBox = ph === 3 ? '<div class="bd-goal' + (counter ? ' done' : '') + '">' + (counter
          ? '✅ 找到了！' + HOLD + '、身體也碰到了，但嘴巴沒碰到 —— <b>吃不到</b>。<br>' +
            '★ 規則說的是<b>嘴巴</b>，不是<b>身體</b> —— 要把話說清楚，才不會算錯。' +
            '<br><button class="bd-next" id="bd-next">看懂了，下一步 →</button>'
          : '🎯 ' + HOLD + '、用<b>身體</b>（不是嘴巴）去碰蟲 —— 例如從蟲的<b>下面</b>或<b>左邊</b>靠過去（嘴巴在小鳥的左邊，從右邊過去會先被嘴巴碰到）。') + '</div>' : '';
      var msgBox = msg ? '<div class="bd-msg ' + msg.c + '" id="bd-msg">' + msg.t + '</div>' : '';
      /* ⚠️ 舞台元素**沿用舊的那一個**：手指拖曳時瀏覽器把後續的觸控事件綁在原本那個元素上，
         整頁重畫把它換掉的話，每做到一種情況拖曳就斷一次（要放開再重按）。 */
      var keep = host.querySelector('#bd-stage');
      host.innerHTML = '<div class="bd-tip">' + tip + '</div>' +
        (ph === 1 ? toks + casesHtml() + msgBox + stage : stage + goalBox + msgBox + casesHtml());
      var fresh = host.querySelector('#bd-stage');
      if (keep && fresh) { keep.className = fresh.className; keep.innerHTML = fresh.innerHTML; fresh.parentNode.replaceChild(keep, fresh); }
      bind();
    }
    /* 舞台只換裡面的東西，不整頁重畫（移動時每秒幾十次，整頁重畫會閃、也會斷掉拖曳） */
    function paintStage() {
      var st = host.querySelector('#bd-stage'); if (st) st.innerHTML = stageInner();
      var c = host.querySelector('.bd-cond');
      if (c) c.outerHTML = condHtml(senseOf(bird, worm, up));
      var b = host.querySelector('#bd-press');
      if (b) { b.className = 'bd-press' + (bird.pressed ? ' on' : ''); b.textContent = '🖱️ 滑鼠鍵：' + (bird.pressed ? '按住中' : '放開'); }
    }
    function say(t, c) { msg = { t: t, c: c || 'info' }; if (c === 'bad' && opts.onMiss) opts.onMiss(); }

    /* 每一次位置或按鍵改變之後：看做到了哪一種情況、有沒有吃到、有沒有找到反例 */
    function update() {
      if (phase() === 1 || passed) return paintStage();
      var s = senseOf(bird, worm, up), ph = phase(), changed = false;
      /* ⚠️ 至少要真的動過一段 —— 不然一打開舞台，「沒按、沒碰到」就自己打勾了 */
      if (ph === 2 && moved > 40) {
        var k = caseOf(s);
        if (k && !done[k]) {
          var okp = (pred[k] === 'eat') === eatOf(k, up);
          done[k] = { ok: okp };
          if (okp) right++;
          say(okp ? '✅ 做出了一種情況，和你預測的一樣。' : '❗ 和你預測的不一樣 —— 看那一張卡片上的說明。', okp ? 'good' : 'bad');
          changed = true;
        }
      }
      if (s.eat) {
        eaten++;
        /* 吃掉 ⇒ 補一隻（和這一關的程式一樣），補在離小鳥遠一點的地方 */
        var spots = [{ x: 80, y: 70 }, { x: 320, y: 70 }, { x: 90, y: 160 }, { x: 310, y: 170 }, { x: 200, y: 60 }];
        spots.sort(function (a, b) { return dist(b, bird) - dist(a, bird); });
        worm = spots[Math.floor(Math.random() * 2)];
        changed = true;
      }
      if (ph === 3 && !counter && isCounter(s, up)) { counter = true; msg = null; changed = true; }
      if (changed) render(); else paintStage();
    }
    function moveTo(x, y) {
      x = Math.max(0, Math.min(W, x)); y = Math.max(0, Math.min(H, y));
      moved += Math.abs(x - bird.x) + Math.abs(y - bird.y);
      bird.x = x; bird.y = y;
      update();
    }
    function setPress(v) { if (bird.pressed === v) return; bird.pressed = v; update(); }

    /* ── 卡片：拖曳（純幾何找目標）或點一下 ── */
    var drag = null;
    function caseAt(x, y) {
      var hit = null;
      [].forEach.call(host.querySelectorAll('[data-case]'), function (c) {
        var b = c.getBoundingClientRect();
        if (b.width && x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) hit = c;
      });
      return hit;
    }
    function putPred(key, t) {
      if (phase() !== 1 || !key || !t) return;
      pred[key] = t;
      say(Object.keys(pred).length < 4 ? '已預測 ' + Object.keys(pred).length + '／4 種。' : '四種都預測了 —— 舞台打開了，去親手做做看。', 'info');
      render();
    }
    function tokDown(e) {
      var t = e.currentTarget.getAttribute('data-tok');
      drag = { t: t, x: e.clientX, y: e.clientY, moved: false, ghost: null };
      document.addEventListener('pointermove', tokMove);
      document.addEventListener('pointerup', tokUp);
      document.addEventListener('pointercancel', tokUp);
    }
    function tokMove(e) {
      if (!drag) return;
      if (!drag.moved && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 6) return;
      if (!drag.moved) {
        drag.moved = true;
        drag.ghost = document.createElement('div');
        drag.ghost.className = 'bd-ghost'; drag.ghost.textContent = tok(drag.t);
        document.body.appendChild(drag.ghost);
      }
      drag.ghost.style.left = (e.clientX - 40) + 'px'; drag.ghost.style.top = (e.clientY - 18) + 'px';
      var c = caseAt(e.clientX, e.clientY);
      [].forEach.call(host.querySelectorAll('.bd-case.hot'), function (x) { if (x !== c) x.classList.remove('hot'); });
      if (c) c.classList.add('hot');
    }
    function tokUp(e) {
      document.removeEventListener('pointermove', tokMove);
      document.removeEventListener('pointerup', tokUp);
      document.removeEventListener('pointercancel', tokUp);
      var d = drag; drag = null;
      if (!d) return;
      if (d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
      if (!d.moved) { held = held === d.t ? null : d.t; msg = null; return render(); }
      held = null;
      var c = e.type === 'pointercancel' ? null : caseAt(e.clientX, e.clientY);
      if (c) putPred(c.getAttribute('data-case'), d.t);
      else { say('卡片要放在四種情況的<b>格子</b>上。', 'info'); render(); }
    }

    /* ── 舞台：滑鼠＝跟著跑＋按住；手指／觸控筆＝拖曳 ── */
    function stagePoint(e) {
      var st = host.querySelector('#bd-stage'), b = st.getBoundingClientRect();
      if (!b.width) return null;
      return { x: (e.clientX - b.left) / b.width * W, y: (e.clientY - b.top) / b.height * H };
    }
    var touchDrag = false;
    function isMouse(e) { return !e.pointerType || e.pointerType === 'mouse'; }
    function stDown(e) {
      if (phase() === 1 || passed) return;
      var p = stagePoint(e);
      if (isMouse(e)) { if (p) moveTo(p.x, p.y); setPress(true); }
      else { touchDrag = true; if (p) moveTo(p.x, p.y); }
      if (e.preventDefault) e.preventDefault();
    }
    function stMove(e) {
      if (phase() === 1 || passed) return;
      if (!isMouse(e) && !touchDrag) return;
      var p = stagePoint(e); if (p) moveTo(p.x, p.y);
    }
    function stUp(e) {
      if (isMouse(e)) setPress(false);
      touchDrag = false;
    }

    function bind() {
      [].forEach.call(host.querySelectorAll('[data-tok]'), function (t) { t.addEventListener('pointerdown', tokDown); });
      [].forEach.call(host.querySelectorAll('[data-case]'), function (c) {
        c.addEventListener('click', function () {
          if (phase() !== 1) return;
          if (!held) { say('先點上面的 <b>🍽️ 吃得到</b> 或 <b>❌ 吃不到</b> 卡片（或直接拖過來），再點這個情況。', 'info'); return render(); }
          var t = held; held = null;
          putPred(c.getAttribute('data-case'), t);
        });
      });
      var st = host.querySelector('#bd-stage');
      if (st && !st._bd) {
        st._bd = true;                          // 沿用的舞台不要重複綁
        st.addEventListener('pointerdown', stDown);
        st.addEventListener('pointermove', stMove);
        st.addEventListener('pointerup', stUp);
        st.addEventListener('pointerleave', stUp);
        st.addEventListener('pointercancel', stUp);
      }
      var pb = host.querySelector('#bd-press');
      if (pb) pb.addEventListener('click', function () { if (phase() !== 1) setPress(!bird.pressed); });
      var nx = host.querySelector('#bd-next');
      if (nx) nx.addEventListener('click', function () {
        if (passed || !counter) return;
        passed = true;
        if (opts.onPass) opts.onPass(badgeOf(right));
      });
    }

    return {
      destroy: function () { host.innerHTML = ''; },
      /* 測試用：jsdom 量不到版面，直接把小鳥放到某個位置（等同滑鼠移過去） */
      _moveTo: moveTo, _press: setPress,
      _worm: function () { return { x: worm.x, y: worm.y }; },
      _state: function () {
        return { pred: Object.assign({}, pred), done: Object.assign({}, done), right: right, eaten: eaten,
                 counter: counter, passed: passed, phase: phase(), bird: Object.assign({}, bird), msg: msg && msg.t };
      }
    };
  }

  /* 給概念檢測引用的一句規則（quiz.js 的 refBox） */
  var RULE = '這一關的條件是「碰到顏色 橘？」<b>且</b>「滑鼠鍵被按下？」—— 兩邊都成立才吃得到；碰到的要是<b>嘴巴</b>，不是身體。';

  /** 這一步的目標與過關標準（說明見 searchlab.js 的同名函式）。 */
  function goal() {
    return {
      why: '把「且」放回這一關自己的遊戲：條件的<b>兩邊</b>各成不成立，舞台上即時亮給你看。' +
           '先預測、再親手做出來，猜錯的地方就是要學的地方。',
      pass: '① 四種情況都<b>拖卡片預測</b> ② 在舞台上<b>親手做出全部 4 種</b> ' +
            '③ 找到反例：規則要的滑鼠動作有做、<b>身體</b>碰到蟲，卻吃不到。'
    };
  }

  global.BIRDLAB = {
    vary: function () { return { up: Math.random() < 0.5, seed: Math.random() }; }, STAY: true, LIVES: 2,
    goal: goal,
    VERSION: VERSION,
    RULE: RULE,
    CASES: CASES,
    INFO: { bird: { icon: '🐦', name: '小鳥試驗場', rule: RULE } },
    mount: mount,
    _senseOf: senseOf,
    _mouthOf: mouthOf,
    _caseOf: caseOf,
    _whyOf: whyOf,
    _isCounter: isCounter,
    _badgeOf: badgeOf,
    W: W, H: H
  };
})(typeof window !== 'undefined' ? window : this);
