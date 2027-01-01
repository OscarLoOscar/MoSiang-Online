/* 墨香風格 HUD：角色狀態、任務追蹤、商城／背包／任務日誌、技能輪盤。 */
(function () {
  'use strict';
  var doc = document;
  if (typeof wallet === 'undefined' || typeof catalog === 'undefined') return;
  var $ = function (id) { return doc.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); };
  var stage = doc.querySelector('#stage');
  var M = window.MoxiangData || null;
  var Q = window.MoxiangQuests || null;

  var MERCHANTS = [
    { id: 71, short: '老鐵匠', full: '老鐵匠 · 神兵堂', kind: '武器（劍／刀／槍）' },
    { id: 72, short: '袁裁縫', full: '袁裁縫 · 成衣', kind: '衣服／頭飾／鞋' },
    { id: 73, short: '袁大娘', full: '袁大娘 · 首飾', kind: '護腕／腰帶／戒指' },
    { id: 74, short: '許善人', full: '許善人 · 佛慈堂', kind: '藥品／食物' }
  ];
  var SLOT_LABEL = { hp: 'HP', mp: 'MP', stamina: '體力', min: '最低攻擊', max: '最高攻擊', defense: '防禦', strength: '力量', agility: '敏捷', vitality: '體質' };
  function descOf(id) { var it = M && M.item(Number(id)); return it && it.d ? it.d : ''; }
  function effectText(item) {
    if (item.restore) { var r = item.restore; return SLOT_LABEL[r.pool] + ' +' + (r.ratio ? Math.round(r.ratio * 100) + '%' : r.flat); }
    return Object.keys(item.bonus || {}).map(function (k) { return SLOT_LABEL[k] + ' +' + item.bonus[k]; }).join(' · ');
  }
  function merchantOf(id) { for (var i = 0; i < MERCHANTS.length; i++) if (MERCHANTS[i].id === id) return MERCHANTS[i]; return null; }

  // ---------- Toast ----------
  var toastEl = doc.createElement('div'); toastEl.id = 'mhToast'; stage.appendChild(toastEl);
  var toastTimer = null;
  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, 2200); }

  // ---------- HUD DOM ----------
  var hud = doc.createElement('div'); hud.id = 'mhHud';
  hud.innerHTML =
    '<div class="mh-status">' +
      '<div class="mh-portrait"><img src="assets/m_face01.png" alt="角色頭像"></div>' +
      '<div class="mh-info">' +
        '<div class="mh-row1"><span class="mh-power">戰鬥力 <b id="mhPower">0</b></span><span class="mh-silver" id="mhSilver">0 兩</span></div>' +
        '<div class="mh-bar hp"><i id="mhHpBar"></i><span id="mhHpText"></span></div>' +
        '<div class="mh-bar mp"><i id="mhMpBar"></i><span id="mhMpText"></span></div>' +
        '<div class="mh-badges"><span class="mh-lv" id="mhLv">Lv.1</span><span class="mh-peace">和平</span><span class="mh-vip">VIP</span><span class="mh-buff">BUFF X0</span></div>' +
      '</div>' +
    '</div>' +
    '<div class="mh-quest"><div class="mh-qtabs"><button type="button" class="on" data-mhq="quest">任務</button><button type="button" data-mhq="team">組隊</button></div><div id="mhQuestBody"></div></div>' +
    '<div class="mh-side">' +
      '<button type="button" class="mh-ic mh-ic-mall" data-mh="mall" title="商城：買入／賣出物品"><span>商</span><small>商城</small></button>' +
      '<button type="button" class="mh-ic" data-mh="bag" title="背包：睇自己擁有嘅物品"><span>包</span><small>背包</small></button>' +
      '<button type="button" class="mh-ic" data-mh="quest" title="任務日誌"><span>務</span><small>任務</small></button>' +
      '<button type="button" class="mh-ic" data-mh="skills" title="武功招式一覽（6 流派）"><span>武</span><small>武功</small></button>' +
      '<button type="button" class="mh-ic" data-mh="world" title="世界地圖／傳送點"><span>圖</span><small>世界</small></button>' +
      '<a class="mh-ic" href="textures.html" title="7,378 張原版貼圖"><span>貼</span><small>貼圖</small></a>' +
      '<a class="mh-ic" href="progress.html" title="合併進度檢查"><span>檢</span><small>進度</small></a>' +
    '</div>' +
    '<div class="mh-skills">' +
      '<button type="button" class="mh-sk mh-sk-main" data-mh="attack" title="攻擊：左鍵點擊怪物"><b>攻</b><small>左鍵點怪</small></button>' +
      '<button type="button" class="mh-sk" data-mh="potion" title="服用背包中嘅回復藥"><b>藥</b><small id="mhPotionCount">×0</small></button>' +
      '<button type="button" class="mh-sk" data-mh="skills" title="武功招式"><b>技</b><small>武功</small></button>' +
      '<button type="button" class="mh-sk" data-mh="bag" title="背包"><b>包</b><small>背包</small></button>' +
    '</div>';
  stage.appendChild(hud);

  var WHEEL_ORDER = ['武器', '衣服', '頭飾', '鞋', '護腕', '腰帶', '戒指'];
  var trackedQuest = 1, trackedSub = 0;
  try { var savedQ = Number(localStorage.getItem('mh.trackedQuest')); if (savedQ > 0) trackedQuest = savedQ; } catch (e) {}

  function statsOf() { var s = wallet.state; return { s: s, st: wallet.stats(s.gear) }; }
  function powerOf(st) { return Math.round(st.hp * 0.2 + st.mp * 0.1 + st.min + st.max + st.defense * 2 + st.strength + st.agility + st.vitality); }
  function levelOf(s) { return 1 + Math.floor((s.xp || 0) / 100); }

  function updateHud() {
    var o = statsOf(), s = o.s, st = o.st;
    $('mhPower').textContent = powerOf(st);
    $('mhSilver').textContent = s.silver.toLocaleString('en-US') + ' 兩';
    $('mhHpBar').style.width = Math.max(0, Math.min(100, s.hp / st.hp * 100)) + '%';
    $('mhHpText').textContent = 'HP ' + s.hp + ' / ' + st.hp;
    $('mhMpBar').style.width = Math.max(0, Math.min(100, s.mp / st.mp * 100)) + '%';
    $('mhMpText').textContent = 'MP ' + s.mp + ' / ' + st.mp;
    $('mhLv').textContent = 'Lv.' + levelOf(s);
    var potions = 0;
    for (var id in s.bag) { if (catalog[id] && catalog[id].restore) potions += s.bag[id]; }
    var pc = $('mhPotionCount'); if (pc) pc.textContent = '×' + potions;
  }

  // ---------- 任務追蹤 ----------
  var questTab = 'quest';
  function renderQuestTracker() {
    var body = $('mhQuestBody');
    if (questTab === 'team') {
      body.innerHTML = '<div class="mh-qname">組隊</div>離線示範未開放組隊。<br>可以同NPC對話（點角色或左上「人物與討伐」）。';
      return;
    }
    if (!Q) { body.innerHTML = '<div class="mh-qname">任務</div>未載入任務資料。'; return; }
    var q = Q.get(trackedQuest);
    if (!q || !q.subquests || !q.subquests.length) { body.innerHTML = '<div class="mh-qname">任務</div>暫無追蹤任務，按「任務」揀一個。'; return; }
    if (trackedSub >= q.subquests.length) trackedSub = 0;
    var sub = q.subquests[trackedSub];
    var list = q.subquests.map(function (s, i) {
      return '<div class="mh-qsub' + (i === trackedSub ? ' on' : '') + '" data-sub="' + i + '">' + (i === trackedSub ? '▸ ' : '· ') + esc(s.title || ('子任務 ' + s.n)) + '</div>';
    }).join('');
    body.innerHTML = '<div class="mh-qname">任務 #' + q.id + ' · ' + esc(q.subquests[0].title || '') + '</div>' + list +
      (sub && sub.desc ? '<div class="mh-qdesc">' + esc(sub.desc) + '</div>' : '') +
      '<button type="button" class="mh-qmore" data-mh="quest">任務日誌（全部 ' + Q.all().length + ' 個）</button>';
  }
  hud.querySelector('.mh-qtabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-mhq]'); if (!b) return;
    questTab = b.getAttribute('data-mhq');
    Array.prototype.forEach.call(hud.querySelectorAll('.mh-qtabs button'), function (x) { x.classList.toggle('on', x === b); });
    renderQuestTracker();
  });
  hud.querySelector('.mh-quest').addEventListener('click', function (e) {
    var s = e.target.closest('[data-sub]');
    if (s) { trackedSub = Number(s.getAttribute('data-sub')); renderQuestTracker(); return; }
    var m = e.target.closest('[data-mh]'); if (m) handleAction(m.getAttribute('data-mh'));
  });

  // ---------- 通用 item 區塊 ----------
  function itemRow(id, opts) {
    opts = opts || {};
    var item = catalog[id]; if (!item) return '';
    var s = wallet.state, n = s.bag[id] || 0, worn = s.gear[item.slot] === Number(id);
    var meta = [(item.slot || '補給'), effectText(item)];
    if (opts.showStock) meta.push('買價 ' + item.buy + ' 兩', '賣價 ' + item.sell + ' 兩');
    else meta.push('賣價 ' + item.sell + ' 兩');
    if (worn) meta.push('已裝備');
    if (opts.showStock) meta.push('庫存 ×' + n);
    var desc = descOf(id);
    var acts = '';
    if (opts.buy) acts += '<button type="button" data-op="buy" data-id="' + id + '">買入 ' + item.buy + ' 兩</button>';
    if (opts.bag && n) {
      if (item.slot) acts += '<button type="button" data-op="equip" data-id="' + id + '">' + (worn ? '卸下' : '裝備') + '</button>';
      if (item.restore) acts += '<button type="button" data-op="use" data-id="' + id + '">服用</button>';
      if (opts.sell) acts += '<button type="button" data-op="sell" data-id="' + id + '">出售 ' + item.sell + ' 兩</button>';
    }
    return '<div class="mh-item">' +
      '<img src="' + esc(item.icon) + '" alt="">' +
      '<div class="mh-txt"><div class="mh-name">' + esc(item.name) + (opts.bag ? '<span class="mh-qty">× ' + n + '</span>' : '') + '</div>' +
      '<div class="mh-meta">#' + id + ' · ' + esc(meta.join(' · ')) + '</div>' +
      (desc ? '<div class="mh-desc">' + esc(desc) + '</div>' : '') +
      '</div><div class="mh-acts">' + acts + '</div></div>';
  }

  function doOp(op, id) {
    var merchant = op === 'buy' || op === 'sell' ? catalog[id].merchant : undefined;
    var error = wallet.change(op, Number(id), merchant);
    var name = catalog[id].name;
    if (error) { toast(name + '：' + error); return false; }
    refresh();
    updateHud();
    var label = { buy: '買入', sell: '出售', equip: '裝備／卸下', use: '服用' }[op] || op;
    toast(name + ' · ' + label + ' 成功 · 已存檔');
    return true;
  }

  // ---------- 對話框 factory ----------
  function makeDialog(id, title) {
    var d = $('mx_' + id);
    if (d) return d;
    d = doc.createElement('dialog'); d.id = 'mx_' + id; d.className = 'mh-dialog';
    d.innerHTML = '<div class="mh-head"><h3>' + title + '</h3><span class="mh-silver"></span><button type="button" data-close>關閉</button></div><div class="mh-body"></div>';
    doc.body.appendChild(d);
    d.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) d.close(); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') return; e.stopPropagation(); }, true);
    return d;
  }
  function fillHead(d, title, extra) {
    d.querySelector('h3').innerHTML = title;
    d.querySelector('.mh-silver').innerHTML = '銀兩 ' + wallet.state.silver.toLocaleString('en-US') + ' 兩' + (extra || '');
  }
  function statsBar() {
    var o = statsOf(), s = o.s, st = o.st;
    return '<div class="mh-stats">HP ' + s.hp + ' / ' + st.hp + '　MP ' + s.mp + ' / ' + st.mp +
      '　攻擊 ' + st.min + '–' + st.max + '　防禦 ' + st.defense + '　力量 ' + st.strength + '　敏捷 ' + st.agility + '　體質 ' + st.vitality + '　體力 ' + st.stamina +
      '<br>EXP ' + (s.xp || 0) + ' · 戰鬥力 ' + powerOf(st) + ' · 怪物掉落：肉包(8000)／蘭花(8007)</div>';
  }

  // ---------- 背包 ----------
  function openBag() {
    if (typeof cancelRoute === 'function') cancelRoute();
    var d = makeDialog('bag', '背包');
    function render() {
      fillHead(d, '背包 · 自己擁有嘅物品', '');
      var s = wallet.state, body = d.querySelector('.mh-body');
      var gearList = Object.keys(s.gear).map(function (slot) { var it = catalog[s.gear[slot]]; return slot + '：' + (it ? it.name : s.gear[slot]); });
      var ids = Object.keys(s.bag).filter(function (id) { return s.bag[id] > 0; });
      var html = statsBar();
      html += '<div class="mh-sec">裝備中</div>' + (gearList.length ? '<div class="mh-meta" style="font-size:12px;color:#cfc8b2">' + esc(gearList.join('　·　')) + '</div>' : '<div class="mh-empty" style="padding:8px">未裝備任何物品</div>');
      html += '<div class="mh-sec">背包物品（' + ids.length + ' 種）</div>';
      if (!ids.length) {
        html += '<div class="mh-empty">背包暫時係空嘅。<br>按「商城」用銀兩買嘢（例如許善人：肉包 25 兩、金創藥 1,500 兩；老鐵匠：桃木 680 兩）。<br><button type="button" data-open-mall>開啟商城</button></div>';
      } else {
        // 依類型排序：裝備 → 藥品
        ids.sort(function (a, b) { return (catalog[a].slot ? 0 : 1) - (catalog[b].slot ? 0 : 1) || Number(a) - Number(b); });
        html += '<div class="mh-items">' + ids.map(function (id) { return itemRow(id, { bag: true, sell: true }); }).join('') + '</div>';
      }
      body.innerHTML = html;
    }
    d.querySelector('.mh-body').onclick = function (e) {
      if (e.target.closest('[data-open-mall]')) { d.close(); openMall(); return; }
      var b = e.target.closest('[data-op]'); if (!b) return;
      if (doOp(b.getAttribute('data-op'), b.getAttribute('data-id'))) render();
    };
    render();
    if (!d.open) d.showModal();
  }

  // ---------- 商城（買入／賣出） ----------
  var mallMerchant = 71, mallTab = 'buy';
  function openMall() {
    if (typeof cancelRoute === 'function') cancelRoute();
    var d = makeDialog('mall', '商城');
    function render() {
      fillHead(d, '商城 · 買入／賣出', '');
      var s = wallet.state, body = d.querySelector('.mh-body');
      var html = statsBar();
      html += '<div class="mh-tabs">' +
        '<button type="button" data-mtab="buy" class="' + (mallTab === 'buy' ? 'on' : '') + '">買入（4 間店）</button>' +
        '<button type="button" data-mtab="sell" class="' + (mallTab === 'sell' ? 'on' : '') + '">賣出（自己背包）</button>' +
        '<button type="button" data-open-bag>打開完整背包</button></div>';
      if (mallTab === 'buy') {
        html += '<div class="mh-tabs">' + MERCHANTS.map(function (m) {
          return '<button type="button" data-merch="' + m.id + '" class="' + (mallMerchant === m.id ? 'on' : '') + '">' + esc(m.short) + ' · ' + esc(m.kind) + '</button>';
        }).join('') + '</div>';
        var m = merchantOf(mallMerchant);
        html += '<div class="mh-sec">' + esc(m.full) + ' — 貨品（買入即時存檔；左鍵買入）</div>';
        var rows = Object.keys(catalog).filter(function (id) { return catalog[id].merchant === mallMerchant; }).map(function (id) { return itemRow(id, { buy: true, showStock: true }); }).join('');
        html += '<div class="mh-items">' + rows + '</div>';
      } else {
        var ids = Object.keys(s.bag).filter(function (id) { return s.bag[id] > 0; });
        html += '<div class="mh-sec">自己背包 — 按「出售」賣返銀兩（售價＝原價約 5%）</div>';
        html += ids.length ? '<div class="mh-items">' + ids.map(function (id) { return itemRow(id, { bag: true, sell: true }); }).join('') + '</div>'
          : '<div class="mh-empty">背包冇嘢可以賣。先去「買入」買啲嘢，或者打東門外怪物執肉包／蘭花。</div>';
      }
      body.innerHTML = html;
    }
    d.querySelector('.mh-body').onclick = function (e) {
      var t = e.target.closest('[data-mtab]'); if (t) { mallTab = t.getAttribute('data-mtab'); render(); return; }
      var m = e.target.closest('[data-merch]'); if (m) { mallMerchant = Number(m.getAttribute('data-merch')); mallTab = 'buy'; render(); return; }
      if (e.target.closest('[data-open-bag]')) { d.close(); openBag(); return; }
      var b = e.target.closest('[data-op]'); if (!b) return;
      if (doOp(b.getAttribute('data-op'), b.getAttribute('data-id'))) render();
    };
    render();
    if (!d.open) d.showModal();
  }

  // ---------- 任務日誌 ----------
  function openQuestLog() {
    if (typeof cancelRoute === 'function') cancelRoute();
    var d = makeDialog('quest', '任務日誌');
    function cardsHtml(q) {
      var list = q ? Q.search(q, 30) : Q.all().slice(0, 12);
      var cards = list.map(function (qq) {
        var subs = qq.subquests.map(function (s) {
          return '<div class="mh-sub">子任務 ' + s.n + '：' + esc(s.title || '—') + (s.desc ? '<br><span style="color:#cfc8b2">' + esc(s.desc) + '</span>' : '') + '</div>';
        }).join('');
        return '<div class="mh-quest-card"><h4>任務 #' + qq.id + ' · ' + esc(qq.subquests[0] && qq.subquests[0].title || '') +
          ' <button type="button" data-track="' + qq.id + '" style="float:right;padding:2px 8px;font-size:11px">追蹤</button></h4>' + subs + '</div>';
      }).join('');
      return { html: cards || '<div class="mh-empty">搵唔到任務</div>', list: list };
    }
    function render(q) {
      fillHead(d, '任務日誌 · 原版任務資料', '');
      var body = d.querySelector('.mh-body');
      if (!Q) { body.innerHTML = '<div class="mh-empty">未載入 moxiang-quests.js</div>'; return; }
      var c = cardsHtml(q);
      body.innerHTML = '<input class="mh-search" placeholder="輸入任務 ID 或關鍵字（例：1、石珠、兰州、老铁匠）" value="' + esc(q || '') + '">' +
        '<div class="mh-meta" style="font-size:12px;color:#a9b8ab;margin-bottom:8px">' + (q ? '搵到 ' + c.list.length + ' 個任務' : '顯示前 12 個（共 ' + Q.all().length + ' 個任務、1,460 個子任務）') + '</div>' +
        '<div class="mh-quest-list">' + c.html + '</div>';
    }
    var body = d.querySelector('.mh-body');
    body.oninput = function (e) {
      if (!e.target.classList.contains('mh-search')) return;
      var q = e.target.value.trim();
      if (!Q) return;
      var c = cardsHtml(q);
      var listEl = body.querySelector('.mh-quest-list'); if (listEl) listEl.innerHTML = c.html;
      var meta = body.querySelector('.mh-meta');
      if (meta) meta.textContent = q ? '搵到 ' + c.list.length + ' 個任務' : '顯示前 12 個（共 ' + Q.all().length + ' 個任務、1,460 個子任務）';
    };
    body.onclick = function (e) {
      var b = e.target.closest('[data-track]'); if (!b) return;
      trackedQuest = Number(b.getAttribute('data-track')); trackedSub = 0;
      try { localStorage.setItem('mh.trackedQuest', String(trackedQuest)); } catch (err) {}
      renderQuestTracker(); d.close(); toast('已追蹤任務 #' + trackedQuest);
    };
    render('');
    if (!d.open) d.showModal();
  }

  // ---------- 動作分派 ----------
  function usePotion() {
    var s = wallet.state, st = wallet.stats(s.gear);
    var candidates = Object.keys(s.bag).filter(function (id) { return s.bag[id] > 0 && catalog[id] && catalog[id].restore; });
    if (!candidates.length) { toast('背包冇藥品 — 去「商城」→許善人買金創藥／肉包'); return; }
    candidates.sort(function (a, b) { return Number(a) - Number(b); });
    var pick = candidates[0];
    for (var i = 0; i < candidates.length; i++) {
      var c = catalog[candidates[i]].restore;
      if (c.pool === 'hp' && s.hp < st.hp) { pick = candidates[i]; break; }
      if (c.pool === 'mp' && s.mp < st.mp) { pick = candidates[i]; break; }
    }
    if (doOp('use', pick)) { renderQuestTracker(); }
  }
  function openIntegrationTab(tab) {
    var btn = $('mxDataBtn');
    if (!btn) { toast('資料 overlay 未載入'); return; }
    if (!doc.getElementById('mxOv').classList.contains('mx-on')) btn.click();
    var t = doc.querySelector('#mxOv .mx-tab[data-tab="' + tab + '"]');
    if (t) t.click();
  }
  function handleAction(a) {
    if (a === 'mall') openMall();
    else if (a === 'bag') openBag();
    else if (a === 'quest') openQuestLog();
    else if (a === 'skills') { if (window.MSkills && MSkills.openShowcase) MSkills.openShowcase(MSkills.activeSchool()); else openIntegrationTab('skills'); }
    else if (a === 'world') openIntegrationTab('world');
    else if (a === 'potion') usePotion();
    else if (a === 'attack') { toast('左鍵點擊東門外怪物（或左上「人物與討伐」揀討伐）就會自動追擊攻擊'); if (typeof canvas !== 'undefined' && canvas.focus) canvas.focus(); }
  }
  hud.addEventListener('click', function (e) {
    if (e.target.closest('#mxOv')) return;
    var b = e.target.closest('[data-mh]'); if (!b) return;
    e.preventDefault(); handleAction(b.getAttribute('data-mh'));
  });

  // 快捷鍵：B 背包、M 商城、J 任務（輸入框聚焦時唔觸發）
  window.addEventListener('keydown', function (e) {
    if (e.target instanceof Element && e.target.matches('input,textarea,select')) return;
    if (doc.querySelector('dialog[open]') || doc.querySelector('#mxOv.mx-on')) return;
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'b') { e.preventDefault(); openBag(); }
    else if (k === 'm') { e.preventDefault(); openMall(); }
    else if (k === 'j') { e.preventDefault(); openQuestLog(); }
  });

  // 定期同步 HUD（wallet.state 會喺買賣／戰鬥／裝備後變）
  setInterval(function () { try { updateHud(); } catch (e) {} }, 350);
  updateHud();
  renderQuestTracker();
  // 對外（progress / tests 可查）
  window.MHud = { updateHud: updateHud, openBag: openBag, openMall: openMall, openQuestLog: openQuestLog, powerOf: powerOf, MERCHANTS: MERCHANTS };
})();
