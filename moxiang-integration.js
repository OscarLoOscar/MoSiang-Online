/* 墨香資料庫整合層：把本 chat 解碼出嘅 world / quests / items / skills / beff / textures 接入 MoSiang-Online 3D app。
   依賴：moxiang-data.js、moxiang-world.js、moxiang-beff.js、moxiang-quests.js、textures-manifest.js */
(function () {
  'use strict';
  var doc = document;
  var M = window.MoxiangData, W = window.MoxiangWorld, E = window.MoxiangEffects, Q = window.MoxiangQuests, T = window.MOXIANG_TEXTURES;
  if (!M || !W || !E || !Q) { console.warn('moxiang integration: data scripts missing'); return; }
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); };
  var $ = function (id) { return doc.getElementById(id); };

  // 喺 header nav 注入按鈕
  var nav = doc.querySelector('header nav');
  if (nav) {
    var b = doc.createElement('button'); b.id = 'mxDataBtn'; b.type = 'button'; b.textContent = '資料庫';
    nav.appendChild(b);
    var a = doc.createElement('a'); a.id = 'mxProgressLink'; a.href = 'progress.html'; a.textContent = '進度檢查';
    nav.appendChild(a);
    b.addEventListener('click', open);
  }

  var ov = doc.createElement('div'); ov.id = 'mxOv';
  ov.innerHTML =
    '<header><span class="mx-title">墨香資料庫</span><div class="mx-tabs">' +
    '<button class="mx-tab" data-tab="world">世界</button>' +
    '<button class="mx-tab" data-tab="quests">任務</button>' +
    '<button class="mx-tab" data-tab="items">物品</button>' +
    '<button class="mx-tab" data-tab="skills">武功</button>' +
    '<button class="mx-tab" data-tab="beff">特效</button>' +
    '<button class="mx-tab" data-tab="tex">貼圖</button>' +
    '<a class="mx-tab mx-link" href="textures.html">貼圖庫 ↗</a>' +
    '<a class="mx-tab mx-link" href="demo.html">完整 demo ↗</a>' +
    '</div><button class="mx-close" type="button">關閉 (Esc)</button></header>' +
    '<main><input class="mx-q" id="mxQ" autocomplete="off"><div class="mx-hint" id="mxHint"></div><div id="mxBody"></div></main>';
  doc.body.appendChild(ov);
  var body = $('mxBody'), hint = $('mxHint'), qInput = $('mxQ');
  var tab = 'world';
  var search = { world: '', quests: '', items: '', beff: '', tex: '' };

  function open() { ov.classList.add('mx-on'); select(tab); if (window.getSelection) window.getSelection().removeAllRanges(); if (doc.activeElement && doc.activeElement.blur) doc.activeElement.blur(); qInput.focus(); }
  function close() { ov.classList.remove('mx-on'); }
  ov.querySelector('.mx-close').addEventListener('click', close);
  ov.querySelector('.mx-tabs').addEventListener('click', function (e) { var t = e.target.closest('[data-tab]'); if (t) select(t.getAttribute('data-tab')); });
  // 唔好俾遊戲嘅方向鍵／WASD handler 收到輸入
  ['keydown', 'keyup', 'keypress'].forEach(function (ev) {
    window.addEventListener(ev, function (e) { if (!ov.classList.contains('mx-on')) return; if (e.key === 'Escape') { close(); return; } e.stopPropagation(); }, true);
  });
  var timer = null;
  qInput.addEventListener('input', function () {
    clearTimeout(timer); timer = setTimeout(function () { search[tab] = qInput.value.trim(); render(); }, 100);
  });

  function select(t) {
    tab = t;
    Array.prototype.forEach.call(ov.querySelectorAll('.mx-tab[data-tab]'), function (x) { x.classList.toggle('on', x.getAttribute('data-tab') === t); });
    if (t === 'skills') { qInput.style.display = 'none'; } else { qInput.style.display = ''; qInput.value = search[t] || ''; qInput.placeholder = ph[t] || ''; }
    render();
  }
  var ph = {
    world: '搜尋地圖名或 ID，例如：北京、17、蘭州、泰山',
    quests: '輸入任務 ID、標題或說明關鍵字，例如：1、石珠、老鐵匠',
    items: '搜尋 18,157 件物品：名稱、ID 或說明，例如：桃木、11000、金創藥',
    beff: '搜尋 2,985 個 .beff 特效或特效物件，例如：combo_gum、eff_ex_chain1_3.chx',
    tex: '搜尋 7,378 張貼圖檔名，例如：turtl2、w25300、101-10'
  };

  function render() {
    try {
      if (tab === 'world') renderWorld(search.world);
      else if (tab === 'quests') renderQuests(search.quests);
      else if (tab === 'items') renderItems(search.items);
      else if (tab === 'skills') renderSkills();
      else if (tab === 'beff') renderBeff(search.beff);
      else if (tab === 'tex') renderTex(search.tex);
    } catch (err) { body.innerHTML = '<div class="mx-card"><h3>錯誤</h3><p>' + esc(err && err.message || err) + '</p></div>'; }
  }

  function renderWorld(q) {
    var maps = W.searchMaps(q);
    hint.textContent = '共 ' + maps.length + ' 張地圖 · ' + W.world.portals.length + ' 條傳送點 · ' + W.world.npcs.length + ' 個 NPC 擺位 · ' + W.monsters.length + ' 隻怪物';
    body.innerHTML = '<div class="mx-stack">' + maps.map(function (m) {
      var ps = W.portalsFrom(m.id), ns = W.npcsInMap(m.id);
      var plist = ps.map(function (p) { return '<div>→ ' + esc(p.to_map) + ' (#' + p.to_map_id + ') 由 (' + p.from_xy.join(',') + ') 去 (' + p.to_xy.join(',') + ') · 傳送點 #' + p.id + (p.from_map_id === 17 ? ' <button type="button" data-travel="' + p.id + '" style="padding:1px 8px;font-size:11px">傳送到此</button>' : '') + '</div>'; }).join('') || '<div class="mx-meta">冇出發傳送點</div>';
      var nlist = ns.map(function (n) { return '<div>' + esc(n.template_name || n.template_id) + ' · ' + esc(n.label || n.template_name) + ' @ (' + n.x + ',' + n.y + ')</div>'; }).join('') || '<div class="mx-meta">冇 NPC</div>';
      return '<details class="mx-card"><summary><b>' + esc(m.name || ('map ' + m.id)) + '</b> <span class="mx-meta">#' + m.id + ' · ' + esc(m.kind || '—') + ' · ' + ps.length + ' 傳送點 · ' + ns.length + ' NPC</span></summary><div class="mx-meta" style="margin-top:6px">傳送點</div>' + plist + '<div class="mx-meta" style="margin-top:6px">NPC</div>' + nlist + '</details>';
    }).join('') + '</div>';
  }

  function cmdText(c) { return c.cmd + (c.args && c.args.length ? ' ' + c.args.join(' ') : ''); }
  function renderQuests(q) {
    var list, h;
    if (!q) { list = Q.all().slice(0, 8); h = '顯示前 8 個任務（共 ' + Q.all().length + ' 個、1,460 個子任務）；輸入 ID 或關鍵字搜尋'; }
    else { list = Q.search(q, 30); h = '找到 ' + list.length + ' 個任務'; }
    hint.textContent = h;
    body.innerHTML = '<div class="mx-stack">' + (list.map(function (qq) {
      return '<div class="mx-card"><h3>任務 #' + qq.id + '</h3>' + (qq.subquests || []).map(function (s) {
        var limits = (s.limits || []).map(cmdText).join('；');
        var trigs = (s.triggers || []).map(function (t) { return '<div class="mx-tr">條件 ' + esc((t.conditions || []).map(cmdText).join(' ')) + ' ⇒ ' + esc((t.actions || []).map(cmdText).join(' → ')) + '</div>'; }).join('');
        var npcs = (s.npc_script || []).map(cmdText).join('；');
        return '<div class="mx-sub"><b>子任務 ' + esc(s.n) + (s.title ? ' · ' + esc(s.title) : '') + '</b>' + (s.desc ? '<p>' + esc(s.desc) + '</p>' : '') + (limits ? '<small>限制：' + esc(limits) + '</small>' : '') + trigs + (npcs ? '<small>NPC 腳本：' + esc(npcs) + '</small>' : '') + '</div>';
      }).join('') + '</div>';
    }).join('') || '<div class="mx-hint">冇結果</div>') + '</div>';
  }

  function renderItems(q) {
    if (!q) { hint.textContent = '輸入關鍵字搜尋 18,157 件物品（12,189 件有原版中文說明）'; body.innerHTML = ''; return; }
    var list = M.searchItems(q, 200);
    hint.textContent = '找到 ' + list.length + ' 件' + (list.length >= 200 ? '（顯示前 200）' : '');
    body.innerHTML = '<div class="mx-stack">' + list.map(function (i) {
      var meta = [i.id, '類別 ' + i.c, i.w ? '流派 ' + i.w : '', i.e ? '部位 ' + i.e : '', i.b != null ? '買價 ' + i.b : '', i.s != null ? '賣價 ' + i.s : '', i.t && i.t !== 9999 ? '期限 ' + i.t + ' 分鐘' : (i.t === 9999 ? '永久' : '')].filter(Boolean).join(' · ');
      return '<div class="mx-card"><h3>' + esc(i.n) + '</h3><div class="mx-meta">' + esc(meta) + '</div>' + (i.d ? '<p>' + esc(i.d) + '</p>' : '') + '</div>';
    }).join('') + '</div>';
  }

  function renderSkills() {
    hint.textContent = '6 流派 × 5 門武功（共 ' + M.schools.reduce(function (a, s) { return a + s.branches.length; }, 0) + ' 門，基礎＋真技能）';
    function card(s) { if (!s) return ''; return '<div class="mx-tech' + (s.n.indexOf('真') === 0 ? ' mx-true' : '') + '"><b>' + esc(s.n) + '</b> <small style="display:inline">#' + s.id + (s.a ? ' · ' + esc(s.a) : '') + '</small>' + (s.d ? '<p>' + esc(s.d) + '</p>' : '') + '</div>'; }
    body.innerHTML = M.schools.map(function (sc) {
      return '<div class="mx-school"><h2>' + esc(sc.name) + '</h2>' + sc.branches.map(function (b) {
        return '<div class="mx-branch"><div class="mx-kr">' + esc(b.kr) + '（#' + b.base + ' / #' + b.true + '）</div>' + card(M.skill(b.base)) + card(M.skill(b.true)) + '</div>';
      }).join('') + '</div>';
    }).join('');
  }

  function renderBeff(q) {
    if (!q) { hint.textContent = '輸入特效檔名或特效物件搜尋（2,988 個 .beff，2,719 個有內容；' + Object.keys(E.objects).length + ' 個特效物件）'; body.innerHTML = ''; return; }
    var names = E.search(q, 10), objs = E.searchByObject(q, 10);
    hint.textContent = '特效 ' + names.length + ' 個 · 特效物件 ' + objs.length + ' 個';
    body.innerHTML = '<div class="mx-stack">' + names.map(function (k) {
      var e = E.get(k);
      if (!e || e.empty) return '<div class="mx-card"><h3>' + esc(k) + '</h3><div class="mx-meta">' + (e && e.comment ? '註解：' + esc(e.comment) : '空檔') + '</div></div>';
      var uc = {}; (e.units || []).forEach(function (u) { uc[u.type] = (uc[u.type] || 0) + 1; });
      var units = (e.units || []).map(function (u) { return '<div><b>#' + u.id + ' ' + esc(u.type) + '</b>' + (u.arg ? ' arg ' + esc(u.arg) : '') + ' ' + esc(Object.keys(u.props || {}).map(function (a) { return a + '=' + (Array.isArray(u.props[a]) ? u.props[a].join('/') : u.props[a]); }).join(' ')) + '</div>'; }).join('');
      var tr = (e.triggers || []).map(function (t) { return esc(t.time) + '→#' + t.unit + ':' + esc(t.action); }).join(' · ');
      return '<div class="mx-card"><h3>' + esc(k) + '</h3><div class="mx-meta">' + esc(Object.keys(uc).map(function (a) { return a + ' ' + uc[a]; }).join(' · ')) + (e.end_time ? ' · 結束 ' + esc(e.end_time) : '') + '</div>' + units + (tr ? '<p>' + tr + '</p>' : '') + '</div>';
    }).join('') + objs.map(function (o) {
      var r = E.objectRef(o);
      return '<div class="mx-card"><h3>特效物件 ' + esc(o) + '</h3><div class="mx-meta">被引用 ' + r.count + ' 次 · PAK: ' + esc((r.paks || []).join(', ') || '（唔在 6 個 PAK）') + '</div><p>' + esc((r.effects || []).slice(0, 12).join(', ')) + '</p></div>';
    }).join('') + '</div>';
  }

  function renderTex(q) {
    if (!T) { hint.textContent = '未載入 textures-manifest.js'; return; }
    var out = [], ql = q.toLowerCase();
    if (!ql) { hint.textContent = '共 ' + T.total + ' 張 PNG；輸入關鍵字睇縮圖，或去「貼圖庫 ↗」瀏覽全部'; body.innerHTML = ''; return; }
    for (var pak in T.paks) { var arr = T.paks[pak]; for (var i = 0; i < arr.length && out.length < 60; i++) { if (arr[i].toLowerCase().indexOf(ql) !== -1) out.push({ pak: pak, name: arr[i] }); } }
    hint.textContent = '顯示 ' + out.length + ' 張（最多 60）';
    body.innerHTML = '<div class="mx-thumbs">' + out.map(function (x) {
      var src = 'textures-png/' + x.pak + '/' + encodeURIComponent(x.name);
      return '<a href="' + src + '" target="_blank" rel="noopener"><img loading="lazy" src="' + src + '" alt=""><small>' + esc(x.name.replace(/\.png$/i, '')) + '</small></a>';
    }).join('') + '</div>';
  }
})();
