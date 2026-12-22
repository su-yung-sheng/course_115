/* =====================================================================
   遊戲存檔（晨星勇者，11501 程式設計完成十關後開放）
   ---------------------------------------------------------------------
   ★ 老師 2026-10-09 的決定
     ‧ 存在學生自己的 {學期}-progress/{學號} 的 games.morningstar 欄位
       （**不在 modules 裡** —— report.js 的 totalStars 只加 modules，
        所以遊戲不會變成星星，也不會影響成績）。
     ‧ 只用雲端：不留本機備援。網路斷掉時，那一次的存檔就沒存進去，
       畫面會講出來（不安靜降級，見 5016b.html 那一次的教訓）。
     ‧ 不算星、教師端不顯示。
   ★ 開放條件：10 個單元都「通關」—— 和依序開放同一個判斷
     （GRADING.GATE.cleared：流程圖排對 ＋ 作品 ≥ 2⭐）。
     ⚠️ 老師手動開放的關卡**不算**：那是通行證、不是成就（grading.js 有寫）。
     ★ 備課模式（OPEN_ALL_UNITS）開著時一併開放，方便老師試玩。

   存檔內容（games.morningstar）：
     { v:1,
       trained: true/false,         新手訓練完成過（第一次不能跳過序章）
       save: {v:2, area, …} | null, 遊戲本身的 snapshot()（每章開頭一份）
       cards: { add:1, ins:1, … },  收集過的觀念卡（跨每一輪累積，只增不減）
       clears: [ {at, time, lv, kills, deaths, gold, maxHp, cards} … ]  最近 20 次通關
       clearCount: n,               總通關次數
       ── 2026-12-15 傳說模式、造型 ──
       carry: {lv, maxHp, gold, bag, equip} | null   最近一次通關時的勇者（傳說模式從這裡接著玩）
       best: { normal: 秒, legend: 秒 }              自己的最快通關時間（只跟自己比，不排行）
       skins: { hero:1, gold:1, … },  skin: 'hero'   解鎖的造型、現在穿哪一套
       updatedAt }
   ⚠️ 寫入一律用 mergeFields:['games.morningstar'] 整欄覆寫 ——
      用一般的 merge 的話，舊存檔的 talked／quests 會和新的一輪「合併」，
      重新開始的人會被當成已經跟 NPC 說過話。
   ===================================================================== */
(function (global) {
  'use strict';

  var VERSION = '2026-12-15-gamesave';
  var KEY = 'morningstar';
  var CLEARS_CAP = 20;
  // 2026-12-15 第三章鐘樓小鎮加了 4 張（單元 3 依序播放、單元 6 建立牌堆／洗牌／依序發牌），共 18 張。
  // ⚠️ 只能往後加、不能改順序或改名：舊存檔的 cards 是用這些名字記的。
  var CARD_KEYS = ['add', 'ins', 'replace', 'del', 'has', 'index', 'sum', 'judge',
                   'avg', 'random', 'scope', 'collide', 'clone', 'sync',
                   'play', 'deck', 'shuffle', 'deal'];

  // 造型（2026-12-15）：名字只能往後加，舊存檔用名字記
  var SKIN_KEYS = ['knight', 'hero', 'elf', 'mage', 'cat', 'robot', 'gold'];

  function blank() {
    return { v: 1, trained: false, save: null, cards: {}, clears: [], clearCount: 0,
             carry: null, best: {}, skins: { knight: 1 }, skin: 'knight' };
  }

  function num(x, d) { x = Number(x); return isFinite(x) ? x : (d || 0); }

  /** 從雲端讀回來的東西一律先整理過（欄位缺了、型別錯了都補成預設值）。 */
  function normalize(raw) {
    var r = blank();
    if (!raw || typeof raw !== 'object') return r;
    r.trained = raw.trained === true;
    r.save = (raw.save && typeof raw.save === 'object' && raw.save.v === 2) ? raw.save : null;
    if (raw.cards && typeof raw.cards === 'object') {
      CARD_KEYS.forEach(function (k) { if (raw.cards[k]) r.cards[k] = 1; });
    }
    if (Array.isArray(raw.clears)) {
      r.clears = raw.clears.filter(function (c) { return c && typeof c === 'object'; }).slice(-CLEARS_CAP);
    }
    r.clearCount = Math.max(num(raw.clearCount), r.clears.length);
    if (raw.carry && typeof raw.carry === 'object' && Array.isArray(raw.carry.bag)) r.carry = raw.carry;
    if (raw.best && typeof raw.best === 'object') {
      ['normal', 'legend'].forEach(function (m) { var t = Number(raw.best[m]); if (isFinite(t) && t > 0) r.best[m] = Math.round(t); });
    }
    if (raw.skins && typeof raw.skins === 'object') SKIN_KEYS.forEach(function (k) { if (raw.skins[k]) r.skins[k] = 1; });
    r.skins.knight = 1;
    r.skin = (typeof raw.skin === 'string' && r.skins[raw.skin]) ? raw.skin : 'knight';
    return r;
  }

  /** 最快通關時間：比原本快才換掉。回傳是不是新紀錄。 */
  function setBest(rec, mode, sec) {
    sec = Math.round(num(sec));
    if (!(sec > 0) || (mode !== 'normal' && mode !== 'legend')) return false;
    if (rec.best[mode] && rec.best[mode] <= sec) return false;
    rec.best[mode] = sec; return true;
  }
  /** 解鎖造型。回傳是不是第一次解鎖。 */
  function unlockSkin(rec, k) {
    if (SKIN_KEYS.indexOf(k) < 0 || rec.skins[k]) return false;
    rec.skins[k] = 1; return true;
  }

  /** 把這一輪拿到的卡併進收藏（只增不減）。回傳有沒有新卡。 */
  function addCards(rec, cards) {
    var added = false;
    CARD_KEYS.forEach(function (k) {
      if (cards && cards[k] && !rec.cards[k]) { rec.cards[k] = 1; added = true; }
    });
    return added;
  }

  /** 記一次通關（win() 裡呼叫）。 */
  function addClear(rec, P, now) {
    var c = {
      at: now || Date.now(),
      time: Math.round(num(P && P.time)),
      lv: num(P && P.lv, 1), kills: num(P && P.kills), deaths: num(P && P.deaths),
      gold: num(P && P.gold), maxHp: num(P && P.maxHp),
      cards: CARD_KEYS.filter(function (k) { return P && P.cards && P.cards[k]; }).length,
      mode: P && P.ng ? 'legend' : 'normal'
    };
    rec.clears = rec.clears.concat([c]).slice(-CLEARS_CAP);
    rec.clearCount = num(rec.clearCount) + 1;
    return c;
  }

  /**
   * 十關都通關了嗎（開放條件）。
   * @param units      FLOW_UNITS（要有 id）
   * @param flowDone   { 單元id: true }  流程圖排對的
   * @param unitStars  { 單元id: 星數 }  作品星
   * @param GATE       GRADING.GATE
   * @param openAll    備課模式
   * 回傳 { ok, done, total }
   */
  function unlocked(units, flowDone, unitStars, GATE, openAll) {
    units = units || [];
    var done = 0;
    for (var i = 0; i < units.length; i++) {
      /* ⚠️ 第五個參數（unlocked）刻意傳 null：老師手動開放的關卡不算數。 */
      if (GATE && GATE.cleared(units[i].id, flowDone || {}, unitStars || {}, null, null)) done++;
    }
    var total = units.length;
    return { ok: !!openAll || (total > 0 && done === total), done: done, total: total };
  }

  /**
   * 存檔管理：讀一次、之後每次改動延遲一下再整份寫回去。
   *   opts.load()        → Promise<原始資料 | undefined>（讀不到就丟例外）
   *   opts.write(rec)    → Promise（寫不進去就丟例外）
   *   opts.onState(s, why)  s = 'loading' | 'ok' | 'saving' | 'error'
   *   opts.normalize     存檔格式（預設晨星勇者；下學期的守護晨星燈塔傳 TOWERSAVE.normalize，2026-12-22）
   *   opts.delay         延遲毫秒（預設 800；同一段時間內的多次改動只寫一次）
   *   opts.timer         給測試換掉 setTimeout／clearTimeout 用
   */
  function createStore(opts) {
    opts = opts || {};
    var norm = opts.normalize || normalize;
    var rec = norm(null);
    var loaded = false, timer = null, pending = false, writing = null;
    var T = opts.timer || { set: function (f, ms) { return setTimeout(f, ms); }, clear: function (h) { clearTimeout(h); } };
    var delay = opts.delay == null ? 800 : opts.delay;
    function state(s, why) { try { if (opts.onState) opts.onState(s, why || ''); } catch (e) {} }

    function load() {
      state('loading');
      return Promise.resolve().then(function () { return opts.load(); }).then(function (raw) {
        rec = norm(raw); loaded = true; state('ok'); return rec;
      }, function (e) {
        loaded = false; state('error', '讀不到雲端存檔：' + ((e && (e.code || e.message)) || e));
        throw e;
      });
    }

    function flush() {
      if (timer) { T.clear(timer); timer = null; }
      if (!loaded || !pending) return writing || Promise.resolve();
      pending = false;
      var snap = JSON.parse(JSON.stringify(rec));
      snap.updatedAt = Date.now();
      state('saving');
      writing = Promise.resolve().then(function () { return opts.write(snap); }).then(function () {
        writing = null; if (!pending) state('ok');
      }, function (e) {
        writing = null; pending = true;      // 下一次改動時再試一次
        state('error', '存檔沒有存進雲端：' + ((e && (e.code || e.message)) || e));
      });
      return writing;
    }

    /** 改存檔：fn(rec) 直接改內容；改完延遲寫回。讀檔失敗時不寫（避免用空白存檔蓋掉雲端那份）。 */
    function update(fn) {
      if (!loaded) return false;
      fn(rec);
      pending = true;
      if (timer) T.clear(timer);
      timer = T.set(flush, delay);
      return true;
    }

    return {
      load: load, flush: flush, update: update,
      get: function () { return rec; },
      isLoaded: function () { return loaded; }
    };
  }

  global.GAMESAVE = {
    VERSION: VERSION, KEY: KEY, CLEARS_CAP: CLEARS_CAP, CARD_KEYS: CARD_KEYS, SKIN_KEYS: SKIN_KEYS,
    blank: blank, normalize: normalize, addCards: addCards, addClear: addClear, setBest: setBest, unlockSkin: unlockSkin,
    unlocked: unlocked, createStore: createStore
  };
})(typeof window !== 'undefined' ? window : this);
