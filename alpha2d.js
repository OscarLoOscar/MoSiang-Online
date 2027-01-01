/* 2D 模式 Alpha 風格介面（對照 moying-jianghu-alpha.validcarrot128.chatgpt.site）
   - 只在 body.mode-2d 顯示；3D 模式完全唔受影響
   - 左上：Lv／名／生命／護體／內力／經驗 條
   - 右上：小地圖、座標、怪物數、任務、鎖定／自動練功、頁籤 1–4＋2 欄技能格
   - 左下：訊息記錄（全部／系統／戰鬥／掉落、清除、收合）＋單機模式狀態
   - 右下：8 個圓圖示按鈕（角色／行囊／裝備／任務／武功／地圖／全畫面／設定）
   所有按鈕都接返現有 logic（MSkills／MHud／MQuests／M2D／visit），冇改其他玩法。 */
(function () {
  'use strict';
  var doc = document;
  var stage = doc.querySelector('#stage');
  if (!stage || typeof wallet === 'undefined') return;
  var $ = function (id) { return doc.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); };
  var SCHOOL_TEXT = { sword: '劍', fist: '拳', saber: '刀', spear: '槍', bow: '弓', dart: '暗' };
  var SCHOOL_NAME = { sword: '劍術', fist: '拳術', saber: '刀術', spear: '槍術', bow: '弓術', dart: '暗器術' };

  function toast(msg) {
    var t = $('mhToast');
    if (t) { t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2000); }
  }
  function progOf(id) { try { var p = JSON.parse(localStorage.getItem('mh.skills') || '{}')[String(id)]; return p ? p.layer || 1 : 1; } catch (e) { return 1; } }
  function actors() {
    var out = [], seen = new Set();
    try { for (var i = 0; i < npcs.meshes.length; i++) { var a = npcs.meshes[i].userData && npcs.meshes[i].userData.actor; if (a && !seen.has(a)) { seen.add(a); out.push(a); } } } catch (e) {}
    return out;
  }
  function aliveMonsters() {
    return actors().filter(function (a) {
      if (!a.monster) return false;
      if (a.group && a.group.visible === false) return false;
      try { return health(wallet.state, a, Date.now()) > 0; } catch (e) { return false; }
    });
  }
  function nearestMonster() {
    var list = aliveMonsters(), best = null, bd = 1e9;
    for (var i = 0; i < list.length; i++) {
      var d = Math.hypot(list[i].x - player.position.x, list[i].z - player.position.z);
      if (d < bd) { bd = d; best = list[i]; }
    }
    return best;
  }
  function lockNearest() {
    var m = nearestMonster();
    if (!m) { toast('附近冇怪物'); return; }
    try { visit(m); toast('鎖定：' + m.name); } catch (e) {}
  }
  function openWorldOverlay() {
    var btn = $('mxDataBtn');
    if (!btn) { toast('資料庫未載入'); return; }
    if (!$('mxOv').classList.contains('mx-on')) btn.click();
    var t = doc.querySelector('#mxOv .mx-tab[data-tab="world"]');
    if (t) t.click();
  }

  // ---------- DOM ----------
  var hud = doc.createElement('div'); hud.id = 'a2dHud';
  hud.innerHTML =
    '<div id="a2dStatus" class="a2d-plate" title="打開角色／背包面板">' +
      '<div class="a2d-status-head a2d-titlebar"><span id="a2dLv">Lv.1</span><strong id="a2dName">無名少俠</strong></div>' +
      '<div class="a2d-vital"><span>生命</span><div class="a2d-track"><i id="a2dHp" class="hp"></i><b id="a2dHpV"></b></div></div>' +
      '<div class="a2d-vital"><span>護體</span><div class="a2d-track"><i id="a2dSt" class="ap"></i><b id="a2dStV"></b></div></div>' +
      '<div class="a2d-vital"><span>內力</span><div class="a2d-track"><i id="a2dMp" class="mp"></i><b id="a2dMpV"></b></div></div>' +
      '<div class="a2d-vital"><span>經驗</span><div class="a2d-track"><i id="a2dXp" class="xp"></i><b id="a2dXpV"></b></div></div>' +
      '<div class="a2d-foot"><span id="a2dSilver">銀兩 0</span>　<span id="a2dSchool">劍術</span></div>' +
    '</div>' +
    '<div id="a2dRight" class="a2d-plate">' +
      '<div class="a2d-mini-title a2d-titlebar">蘭州</div>' +
      '<canvas id="a2dMini" width="160" height="96"></canvas>' +
      '<div class="a2d-row" id="a2dLoc">蘭州城內 · 0, 0</div>' +
      '<div class="a2d-row" id="a2dMobs">怪物 0/0</div>' +
      '<div class="a2d-row" id="a2dQuest">任務：未接取</div>' +
      '<div class="a2d-tools"><button type="button" class="a2d-btn" id="a2dLock">◎ 鎖定</button><button type="button" class="a2d-btn" id="a2dAuto">⟳ 自動練功</button></div>' +
      '<div class="a2d-pages" id="a2dPages"></div>' +
      '<div class="a2d-grid" id="a2dGrid"></div>' +
    '</div>' +
    '<div id="a2dLog">' +
      '<div class="a2d-log-body" id="a2dLogBody"></div>' +
      '<div class="a2d-log-tabs" id="a2dLogTabs">' +
        '<button type="button" data-lf="all" class="on">全部</button><button type="button" data-lf="sys">系統</button>' +
        '<button type="button" data-lf="fight">戰鬥</button><button type="button" data-lf="drop">掉落</button>' +
        '<span class="sp"></span><button type="button" id="a2dLogClear">清除</button><button type="button" id="a2dLogToggle">−</button>' +
      '</div>' +
    '</div>' +
    '<div id="a2dStatusline">單機模式　已儲存 · <span id="a2dClock"></span></div>' +
    '<div id="a2dActions">' +
      '<button type="button" data-act="char"><i class="person"></i>角色</button>' +
      '<button type="button" data-act="bag"><i class="chest"></i>行囊</button>' +
      '<button type="button" data-act="equip"><i class="equip"></i>裝備</button>' +
      '<button type="button" data-act="quest"><i class="quest"></i>任務</button>' +
      '<button type="button" data-act="skills"><i class="book"></i>武功</button>' +
      '<button type="button" data-act="map"><i class="map"></i>地圖</button>' +
      '<button type="button" data-act="full"><i class="full">⛶</i>全畫面</button>' +
      '<button type="button" data-act="settings"><i class="gear"></i>設定</button>' +
    '</div>';
  stage.appendChild(hud);

  // ---------- 狀態條 ----------
  function updateStatus() {
    var s = wallet.state, st = wallet.stats(s.gear);
    var info = window.MProg ? MProg.info(s.xp || 0) : { level: 1, into: 0, need: 1, progress: 0 };
    $('a2dLv').textContent = 'Lv.' + info.level;
    $('a2dHp').style.width = Math.max(0, Math.min(100, s.hp / st.hp * 100)) + '%';
    $('a2dHpV').textContent = s.hp + ' / ' + st.hp;
    var stam = st.stamina || 100;
    $('a2dSt').style.width = '100%';
    $('a2dStV').textContent = stam + ' / ' + stam;
    $('a2dMp').style.width = Math.max(0, Math.min(100, s.mp / st.mp * 100)) + '%';
    $('a2dMpV').textContent = s.mp + ' / ' + st.mp;
    $('a2dXp').style.width = Math.round(info.progress * 100) + '%';
    $('a2dXpV').textContent = (info.progress * 100).toFixed(2) + '%';
    $('a2dSilver').textContent = '銀兩 ' + s.silver.toLocaleString('en-US');
    var schoolEl = $('a2dSchool');
    if (schoolEl && window.MSkills) schoolEl.textContent = SCHOOL_NAME[MSkills.activeSchool()] || '';
    var mon = $('a2dMobs');
    if (mon) mon.textContent = '怪物 ' + aliveMonsters().length + '/' + (typeof spawns !== 'undefined' ? spawns.length : 5);
    var qEl = $('a2dQuest');
    if (qEl) {
      var tr = window.MQuests ? MQuests.tracker() : null;
      if (tr) qEl.textContent = '任務 ' + tr.id + '：' + tr.subTitle + (tr.progress ? '（' + tr.progress + '）' : '');
      else qEl.textContent = '任務：未有進行中任務';
    }
    var loc = $('a2dLoc');
    if (loc) loc.textContent = ((window.LZ_MAP && window.LZ_MAP !== 17) ? ('地圖 ' + window.LZ_MAP) : '蘭州城內') + ' · ' + Math.round(player.position.x) + ', ' + Math.round(player.position.z);
    var save = doc.querySelector('#a2dStatusline');
    var now = new Date();
    var hh = now.getHours(), mm = now.getMinutes();
    var am = hh < 12 ? '上午' : '下午';
    var h12 = hh % 12; if (h12 === 0) h12 = 12;
    var clock = $('a2dClock');
    if (clock) clock.textContent = am + (h12 < 10 ? '0' : '') + h12 + ':' + (mm < 10 ? '0' : '') + mm;
  }

  // ---------- 小地圖 ----------
  var miniImg = new Image(); var miniReady = false;
  miniImg.onload = function () { miniReady = true; };
  miniImg.src = 'background_lao.jpeg';
  function drawMini() {
    var cv = $('a2dMini'); if (!cv) return;
    var ctx = cv.getContext('2d'), w = cv.width, h = cv.height;
    ctx.clearRect(0, 0, w, h);
    if (miniReady) { ctx.imageSmoothingEnabled = true; ctx.drawImage(miniImg, 0, 0, w, h); }
    else { ctx.fillStyle = '#6e5b3a'; ctx.fillRect(0, 0, w, h); }
    var sc = 614.4;
    actors().forEach(function (a) {
      var x = a.x / sc * w, y = (1 - a.z / sc) * h;
      if (a.monster) {
        var hp = 0; try { hp = health(wallet.state, a, Date.now()); } catch (e) {}
        if (hp <= 0) return;
        ctx.fillStyle = '#e5483a'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
      }
    });
    var px = player.position.x / sc * w, py = (1 - player.position.z / sc) * h;
    ctx.fillStyle = '#62d8ff'; ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
  }

  // ---------- 技能格（頁籤 1–4）----------
  var page = 0, cd = {};
  function potionCount() {
    var n = 0, bag = wallet.state.bag || {};
    for (var id in bag) { if (catalog[id] && catalog[id].restore) n += bag[id]; }
    return n;
  }
  function usePotion() {
    var btn = doc.querySelector('#mhHud [data-mh="potion"]');
    if (btn) btn.click(); else toast('背包冇藥品');
  }
  function pageItems(p) {
    var items = [];
    if (p === 0) {
      items.push({ g: '⚔', nm: '普攻', sub: '左鍵點怪', act: function () { toast('左鍵點擊怪物攻擊，或開「自動練功」'); } });
      if (window.MSkills) {
        var key = MSkills.activeSchool();
        var brs = MSkills.schoolBranches[key] || [];
        brs.forEach(function (br, i) {
          var def = MSkills.defOf(br.baseId);
          if (!def) return;
          items.push({ g: SCHOOL_TEXT[key] || '技', nm: def.name, sub: '第' + progOf(def.id) + '層', hk: String(i + 1), skillId: def.id, act: function () {
            var ok = MSkills.cast(def.id);
            if (ok) cd[def.id] = performance.now() + def.cd * 1000;
            updateGrid();
          } });
        });
      }
      items.push({ g: '🧪', nm: '金創藥', sub: '×' + potionCount(), potion: true, act: usePotion });
      items.push({ g: '坐', nm: '打坐', sub: window.MSit && MSit.isOn() ? '回復中' : '回內力', act: function () { if (!window.MSit) return; var on = MSit.toggle(); toast(on ? '打坐：內力同生命回復加快' : '打坐：已停止'); updateGrid(); } });
      items.push({ g: '幣', nm: '商城', sub: '買賣', act: function () { if (window.MHud) MHud.openMall(); } });
      items.push({ g: '包', nm: '背包', sub: '物品', act: function () { if (window.MHud) MHud.openBag(); } });
      items.push({ g: '◎', nm: '鎖定', sub: '最近怪', act: lockNearest });
    } else if (p === 1) {
      var cur = window.MSkills ? MSkills.activeSchool() : '';
      ['sword', 'fist', 'saber', 'spear', 'bow', 'dart'].forEach(function (k) {
        items.push({ g: SCHOOL_TEXT[k], nm: SCHOOL_NAME[k], sub: k === cur ? '使用中' : '切換流派', active: k === cur, act: function () { if (window.MSkills) { MSkills.setSchool(k); toast('流派：' + SCHOOL_NAME[k]); updateGrid(); updateStatus(); } } });
      });
      items.push({ g: '武', nm: '武功展示', sub: '60 招', act: function () { if (window.MSkills) MSkills.openShowcase(MSkills.activeSchool()); } });
      items.push({ g: '幣', nm: '商城', sub: '買賣', act: function () { if (window.MHud) MHud.openMall(); } });
      items.push({ g: '包', nm: '背包', sub: '物品', act: function () { if (window.MHud) MHud.openBag(); } });
      items.push({ g: '卷', nm: '任務', sub: '日誌', act: function () { if (window.MHud) MHud.openQuestLog(); } });
    } else if (p === 2) {
      items.push({ g: '衣', nm: '造型', sub: '切換', act: function () { if (window.M2D) { M2D.cycleSkin(); toast('造型已切換'); } } });
      items.push({ g: '景', nm: '背景', sub: '切換', act: function () { if (window.M2D) { M2D.cycleBg(); toast('背景已切換'); } } });
      items.push({ g: '鑑', nm: '2D 圖鑑', sub: '72 圖', act: function () { if (window.M2D) M2D.openDex('monsters'); } });
      items.push({ g: '畫', nm: '原畫集', sub: '全部圖', act: function () { window.open('art-gallery.html', '_blank'); } });
      items.push({ g: '典', nm: '資料庫', sub: '世界／物品', act: function () { var b = $('mxDataBtn'); if (b) b.click(); } });
      items.push({ g: '圖', nm: '世界地圖', sub: '傳送點', act: openWorldOverlay });
      items.push({ g: '檢', nm: '進度檢查', sub: 'progress', act: function () { location.href = 'progress.html'; } });
      items.push({ g: '貼', nm: '貼圖庫', sub: '7,378', act: function () { location.href = 'textures.html'; } });
      items.push({ g: '幣', nm: '商城', sub: '買賣', act: function () { if (window.MHud) MHud.openMall(); } });
      items.push({ g: '卷', nm: '任務', sub: '日誌', act: function () { if (window.MHud) MHud.openQuestLog(); } });
    } else {
      items.push({ g: '3D', nm: '切換 3D', sub: '回 3D 模式', act: function () { if (window.M2D) M2D.setActive(false, true); } });
      items.push({ g: '⛶', nm: '全畫面', sub: 'Fullscreen', act: function () { var b = $('fullscreen'); if (b) b.click(); } });
      items.push({ g: '↺', nm: '回起點', sub: '重設位置', act: function () { var b = $('reset'); if (b) b.click(); toast('已回到起點'); } });
      items.push({ g: '⟳', nm: '自動練功', sub: autoHunt ? '開' : '關', act: function () { toggleAuto(); updateGrid(); } });
      items.push({ g: '◎', nm: '鎖定', sub: '最近怪', act: lockNearest });
      items.push({ g: '衣', nm: '造型', sub: '切換', act: function () { if (window.M2D) M2D.cycleSkin(); } });
      items.push({ g: '景', nm: '背景', sub: '切換', act: function () { if (window.M2D) M2D.cycleBg(); } });
      items.push({ g: '鑑', nm: '2D 圖鑑', sub: '72 圖', act: function () { if (window.M2D) M2D.openDex('monsters'); } });
      items.push({ g: '畫', nm: '原畫集', sub: '全部圖', act: function () { window.open('art-gallery.html', '_blank'); } });
      items.push({ g: '檢', nm: '進度檢查', sub: 'progress', act: function () { location.href = 'progress.html'; } });
    }
    return items;
  }
  var gridItems = [];
  function buildGrid() {
    var pages = $('a2dPages');
    pages.innerHTML = [0, 1, 2, 3].map(function (i) { return '<button type="button" data-page="' + i + '" class="' + (i === page ? 'on' : '') + '">' + (i + 1) + '</button>'; }).join('');
    gridItems = pageItems(page);
    var grid = $('a2dGrid');
    grid.innerHTML = gridItems.map(function (it, idx) {
      return '<button type="button" class="a2d-cell' + (it.active ? ' active' : '') + '" data-ci="' + idx + '">' +
        (it.hk ? '<span class="hk">' + it.hk + '</span>' : '') +
        '<span class="g">' + esc(it.g) + '</span><span class="nm">' + esc(it.nm) + '</span><span class="sub">' + esc(it.sub || '') + '</span>' +
        (it.skillId ? '<span class="cdmask"></span>' : '') + '</button>';
    }).join('');
    updateGrid();
  }
  function updateGrid() {
    var grid = $('a2dGrid'); if (!grid) return;
    var now = performance.now(), mp = wallet.state.mp;
    Array.prototype.forEach.call(grid.querySelectorAll('.a2d-cell'), function (b) {
      var it = gridItems[Number(b.getAttribute('data-ci'))]; if (!it) return;
      if (it.skillId) {
        var def = MSkills.defOf(it.skillId);
        var layer = progOf(it.skillId);
        var cost = def && def.cost ? def.cost[Math.min(11, layer - 1)] : 0;
        var left = cd[it.skillId] ? (cd[it.skillId] - now) / 1000 : 0;
        b.classList.toggle('cooling', left > 0);
        b.classList.toggle('nomp', mp < cost);
        var mask = b.querySelector('.cdmask'); if (mask) mask.textContent = left > 0 ? left.toFixed(1) : '';
        var sub = b.querySelector('.sub'); if (sub) sub.textContent = 'MP ' + cost + ' · 第' + layer + '層';
      } else if (it.potion) {
        var sub2 = b.querySelector('.sub'); if (sub2) sub2.textContent = '×' + potionCount();
      }
    });
  }
  $('a2dPages').addEventListener('click', function (e) {
    var b = e.target.closest('[data-page]'); if (!b) return;
    page = Number(b.getAttribute('data-page')); buildGrid();
  });
  $('a2dGrid').addEventListener('click', function (e) {
    var b = e.target.closest('[data-ci]'); if (!b) return;
    var it = gridItems[Number(b.getAttribute('data-ci'))]; if (it && it.act) it.act();
  });

  // ---------- 自動練功 ----------
  var autoHunt = false, autoTimer = null;
  function toggleAuto(on) {
    autoHunt = typeof on === 'boolean' ? on : !autoHunt;
    var b = $('a2dAuto');
    if (b) { b.classList.toggle('on', autoHunt); b.textContent = autoHunt ? '⟳ 自動練功中' : '⟳ 自動練功'; }
    toast(autoHunt ? '自動練功：已開啟（自動搵最近怪物攻擊）' : '自動練功：已關閉');
  }
  $('a2dAuto').addEventListener('click', function () { toggleAuto(); });
  $('a2dLock').addEventListener('click', lockNearest);
  setInterval(function () {
    if (!autoHunt || !doc.body.classList.contains('mode-2d')) return;
    try {
      if (doc.querySelector('dialog[open]') || doc.querySelector('#mxOv.mx-on')) return;
      var talk = doc.getElementById('talk');
      if (talk && !talk.hidden) return;
      if (wallet.state.hp <= 0) return;
      var e = (typeof enemy !== 'undefined') ? enemy : null;
      if (e && aliveMonsters().indexOf(e) !== -1) return;
      var v = (typeof visitor !== 'undefined') ? visitor : null;
      var target = nearestMonster();
      if (!target) return;
      if (v === target) return;
      visit(target);
    } catch (err) {}
  }, 1000);

  // ---------- 訊息記錄 ----------
  var logs = [], logFilter = 'all';
  function pushLog(text) {
    text = String(text || '').trim(); if (!text) return;
    var type = 'sys';
    if (/拾取|獲得|掉落/.test(text)) type = 'drop';
    else if (/命中|擊敗|施展|受到|反擊|戰鬥|HP|−\d|經驗 \+|銀兩 \+/.test(text)) type = 'fight';
    var now = new Date();
    var hh = now.getHours(), mm = now.getMinutes();
    var t = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
    logs.push({ t: t, type: type, text: text });
    if (logs.length > 100) logs.shift();
    renderLog();
  }
  function renderLog() {
    var body = $('a2dLogBody'); if (!body) return;
    var list = logs.filter(function (l) { return logFilter === 'all' || l.type === logFilter; }).slice(-7);
    body.innerHTML = list.map(function (l) { return '<div class="a2d-log-line ' + l.type + '"><span class="t">[' + l.t + ']</span>' + esc(l.text) + '</div>'; }).join('');
  }
  $('a2dLogTabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-lf]');
    if (b) {
      logFilter = b.getAttribute('data-lf');
      Array.prototype.forEach.call($('a2dLogTabs').querySelectorAll('[data-lf]'), function (x) { x.classList.toggle('on', x === b); });
      renderLog(); return;
    }
    if (e.target.closest('#a2dLogClear')) { logs = []; renderLog(); return; }
    if (e.target.closest('#a2dLogToggle')) {
      var box = $('a2dLog'); var collapsed = box.classList.toggle('collapsed');
      $('a2dLogToggle').textContent = collapsed ? '+' : '−';
    }
  });
  // 監聽現有 #battle 同 #mhToast 文字變化 → 寫入記錄
  function observeText(id) {
    var el = $(id); if (!el) return;
    var last = el.textContent;
    var mo = new MutationObserver(function () {
      var txt = el.textContent;
      if (txt && txt !== last) { last = txt; pushLog(txt); }
    });
    mo.observe(el, { childList: true, characterData: true, subtree: true });
  }
  observeText('battle');
  observeText('mhToast');
  pushLog('系統 歡迎來到墨影江湖。點擊怪物戰鬥，或開啟自動練功。');

  // ---------- 右側／底部按鈕 ----------
  $('a2dStatus').addEventListener('click', function () { if (window.MHud) MHud.openBag(); });
  $('a2dActions').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.getAttribute('data-act');
    if (act === 'bag') { if (window.MHud) MHud.openBag(); }
    else if (act === 'char') { openCharPanel(); }
    else if (act === 'equip') { openEquipPanel(); }
    else if (act === 'quest') { if (window.MHud) MHud.openQuestLog(); }
    else if (act === 'skills') { if (window.MSkills) MSkills.openShowcase(MSkills.activeSchool()); }
    else if (act === 'map') { openWorldOverlay(); }
    else if (act === 'full') { var fb = $('fullscreen'); if (fb) fb.click(); }
    else if (act === 'settings') { openSettings(); }
  });

  // 角色資料面板（Alpha 分工：角色／行囊／裝備分開）
  function mkDlg(id, title) {
    var d = $(id);
    if (!d) {
      d = doc.createElement('dialog'); d.id = id; d.className = 'mh-dialog';
      d.innerHTML = '<div class="mh-head"><h3>' + title + '</h3><span></span><button type="button" data-close>關閉</button></div><div class="mh-body"></div>';
      doc.body.appendChild(d);
      d.addEventListener('click', function (e) {
        if (e.target.closest('[data-close]')) { d.close(); return; }
        var op = e.target.closest('[data-equip]'); if (op) {
          var iid = op.getAttribute('data-equip'); var err = wallet.change('equip', Number(iid));
          if (err) toast(err); try { refresh(); } catch (er) {}
          render(d, function (e2) { d.querySelector('.mh-body').onclick = e2; });
        }
      });
      d.addEventListener('keydown', function (e) { if (e.key === 'Escape') return; e.stopPropagation(); }, true);
    }
    var wire = function (e) {
      var op = e.target.closest('[data-equip]'); if (!op) return;
      var iid = op.getAttribute('data-equip'); var err = wallet.change('equip', Number(iid));
      if (err) toast(err); try { refresh(); } catch (er) {}
      d.querySelector('.mh-body').onclick = wire; render();
    };
    function render() {
      d.querySelector('.mh-body').innerHTML = '';
      d.querySelector('.mh-body').appendChild(document.createRange().createContextualFragment(renderHtml()));
      d.querySelector('.mh-body').onclick = wire;
    }
    var renderHtml = function () { return ''; };
    d.__open = function (html) { renderHtml = function () { return html; }; render(); if (!d.open) d.showModal(); };
    return d;
  }
  function openCharPanel() {
    var d = mkDlg('a2dChar', '人物資料');
    var s = wallet.state, st = wallet.stats(s.gear), info = window.MProg ? MProg.info(s.xp || 0) : { level: 1, into: 0, need: 1 };
    var html = '<div class="mh-stats">無名少俠 · Lv.' + info.level + ' · ' + (SCHOOL_NAME[window.MSkills ? MSkills.activeSchool() : 'sword'] || '') +
      '<br>生命 ' + s.hp + ' / ' + st.hp + '　護體 ' + (st.stamina || 100) + '　內力 ' + s.mp + ' / ' + st.mp + '　經驗 ' + info.into + ' / ' + info.need + '（' + Math.round(info.progress * 100) + '%）' +
      '<br>戰鬥力 ' + (window.MHud ? MHud.powerOf(st) : 0) + '　最低攻擊 ' + st.min + '　最高攻擊 ' + st.max + '　防禦 ' + st.defense +
      '<br>力量 ' + st.strength + '　敏捷 ' + st.agility + '　體質 ' + st.vitality + '　體力 ' + st.stamina + '　銀兩 ' + s.silver.toLocaleString('en-US') + '</div>' +
      '<div class="mh-sec">裝備中</div>' + (Object.keys(s.gear).length ? Object.keys(s.gear).map(function (k) { var it = catalog[s.gear[k]]; return '<div class="mh-item">' + (it ? '<img src="' + it.icon + '" alt="">' : '') + '<div class="mh-txt"><div class="mh-name">' + k + '：' + (it ? it.name : s.gear[k]) + '</div></div></div>'; }).join('') : '<div class="mh-empty">未裝備任何物品</div>');
    d.__open(html);
  }
  function openEquipPanel() {
    var d = mkDlg('a2dEquip', '裝備');
    var s = wallet.state, ids = Object.keys(s.bag).filter(function (id) { return catalog[id] && catalog[id].slot && s.bag[id] > 0; });
    var html = '<div class="mh-sec">身上裝備</div><div class="mh-stats">' + (Object.keys(s.gear).length ? Object.keys(s.gear).map(function (k) { var it = catalog[s.gear[k]]; return k + '：' + (it ? it.name : s.gear[k]); }).join('　·　') : '未有裝備') + '</div>' +
      '<div class="mh-sec">背包中可裝備物品（' + ids.length + '）</div>' + (ids.length ? '<div class="mh-items">' + ids.map(function (id) {
        var it = catalog[id], worn = s.gear[it.slot] === Number(id);
        return '<div class="mh-item"><img src="' + it.icon + '" alt=""><div class="mh-txt"><div class="mh-name">' + it.name + ' <span class="mh-qty">× ' + s.bag[id] + '</span></div><div class="mh-meta">' + it.slot + ' · ' + (it.bonus ? Object.keys(it.bonus).map(function (b) { return b + ' +' + it.bonus[b]; }).join(' · ') : '') + '</div></div><div class="mh-acts"><button type="button" data-equip="' + id + '">' + (worn ? '卸下' : '裝備') + '</button></div></div>';
      }).join('') + '</div>' : '<div class="mh-empty">背包冇可裝備物品 — 去商城買武器／衣服／鞋／頭飾</div>');
    d.__open(html);
  }

  // 設定選單
  var setEl = null;
  function openSettings() {
    if (!setEl) {
      setEl = doc.createElement('dialog'); setEl.id = 'a2dSettings'; setEl.className = 'mh-dialog';
      setEl.innerHTML = '<div class="mh-head"><h3>設定</h3><span></span><button type="button" data-close>關閉</button></div>' +
        '<div class="mh-body"><div class="a2d-set-grid">' +
        '<button type="button" data-set="3d">切換 3D 模式</button>' +
        '<button type="button" data-set="dex">2D 圖鑑</button>' +
        '<button type="button" data-set="gallery">原畫集</button>' +
        '<button type="button" data-set="db">資料庫</button>' +
        '<button type="button" data-set="progress">進度檢查</button>' +
        '<button type="button" data-set="reset">回到起點</button>' +
        '</div></div>';
      doc.body.appendChild(setEl);
      setEl.addEventListener('click', function (e) {
        if (e.target.closest('[data-close]')) { setEl.close(); return; }
        var b = e.target.closest('[data-set]'); if (!b) return;
        var k = b.getAttribute('data-set');
        setEl.close();
        if (k === '3d') { if (window.M2D) M2D.setActive(false, true); }
        else if (k === 'dex') { if (window.M2D) M2D.openDex('monsters'); }
        else if (k === 'gallery') window.open('art-gallery.html', '_blank');
        else if (k === 'db') { var mb = $('mxDataBtn'); if (mb) mb.click(); }
        else if (k === 'progress') location.href = 'progress.html';
        else if (k === 'reset') { var rb = $('reset'); if (rb) rb.click(); toast('已回到起點'); }
      });
      setEl.addEventListener('keydown', function (e) { if (e.key === 'Escape') return; e.stopPropagation(); }, true);
    }
    if (!setEl.open) setEl.showModal();
  }

  // ---------- 定期更新 ----------
  setInterval(function () {
    if (!doc.body.classList.contains('mode-2d')) return;
    try { updateStatus(); drawMini(); updateGrid(); } catch (e) {}
  }, 160);
  doc.addEventListener('mh-quest', function () { try { updateStatus(); } catch (e) {} });
  window.MAlpha2D = { refresh: function () { updateStatus(); drawMini(); updateGrid(); }, lockNearest: lockNearest, toggleAuto: toggleAuto, page: function (p) { page = p; buildGrid(); }, isAuto: function () { return autoHunt; } };
  buildGrid();
})();
