/* 技能施放 + 武功技能展示（30 門基礎武功 + 30 真武功，6 流派）
   共用 3D / 2D：目標用 3D loop 嘅 enemy / 怪物記錄；傷害寫入 wallet.state（encounters / bag / xp / silver / mp）；
   特效用 DOM overlay，座標喺 3D 用 camera project、喺 2D 用 M2D.w2s。 */
(function () {
  'use strict';
  var doc = document;
  if (typeof wallet === 'undefined' || typeof catalog === 'undefined' || typeof player === 'undefined' || !window.MoxiangData) return;
  var $ = function (id) { return doc.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); };
  var stage = doc.querySelector('#stage');
  var M = window.MoxiangData;

  var SCHOOLS = {
    sword: { name: '劍術', color: '#8fd0ff', vfx: 'slash', text: '劍' },
    fist: { name: '拳術', color: '#ffb46b', vfx: 'impact', text: '拳' },
    saber: { name: '刀術', color: '#ff8f6b', vfx: 'slash', text: '刀' },
    spear: { name: '槍術', color: '#ffd76b', vfx: 'thrust', text: '槍' },
    bow: { name: '弓術', color: '#9be89b', vfx: 'bolt', text: '弓' },
    dart: { name: '暗器術', color: '#d3a0ff', vfx: 'bolt', text: '暗' }
  };
  var ORDER = ['sword', 'fist', 'saber', 'spear', 'bow', 'dart'];
  // 每流派 5 招：[內力消耗, 冷卻秒, 威力倍率, 射程(世界單位)]
  var PARAMS = {
    sword: [[14, 6, 1.65, 4.6], [16, 5, 1.85, 4.6], [15, 4, 1.55, 4.6], [16, 5, 1.75, 4.6], [20, 6, 1.95, 5.2]],
    fist: [[13, 4, 1.55, 3.4], [15, 5, 1.70, 3.4], [14, 4, 1.66, 3.4], [17, 6, 1.80, 3.6], [16, 5, 1.62, 3.4]],
    saber: [[18, 5, 1.90, 4.2], [20, 6, 2.10, 4.4], [19, 5, 1.80, 4.6], [20, 5, 1.85, 5.0], [18, 6, 1.72, 3.8]],
    spear: [[16, 4, 1.75, 5.4], [20, 6, 1.90, 6.0], [18, 5, 1.80, 5.2], [17, 5, 1.85, 5.6], [22, 6, 2.00, 5.2]],
    bow: [[14, 4, 1.60, 11], [18, 6, 1.85, 12], [16, 5, 1.70, 11], [20, 7, 2.00, 12], [19, 5, 1.85, 11]],
    dart: [[12, 4, 1.50, 10], [16, 5, 1.70, 10], [19, 6, 1.90, 11], [15, 4, 1.60, 10], [18, 6, 1.80, 10]]
  };

  // 已烘好嘅原版招式 ANM（motions.py 由 character.pak 抽出）：劍＝M_gum_01..04、拳＝M_kwon_01..04；
  // 其餘武器流派暫時借用劍／拳動作。第 5 招重用第 4 段。
  var SKILL_CLIPS = {
    sword: ['m_gum_01.anm', 'm_gum_02.anm', 'm_gum_03.anm', 'm_gum_04.anm', 'm_gum_04.anm'],
    fist: ['m_kwon_01.anm', 'm_kwon_02.anm', 'm_kwon_03.anm', 'm_kwon_04.anm', 'm_kwon_04.anm'],
    saber: ['m_do_01.anm', 'm_do_02.anm', 'm_do_03.anm', 'm_do_04.anm', 'm_do_04.anm'],
    spear: ['m_chang_01.anm', 'm_chang_02.anm', 'm_chang_03.anm', 'm_chang_04.anm', 'm_chang_04.anm'],
    bow: ['m_gung_01.anm', 'm_gung_02.anm', 'm_gung_03.anm', 'm_gung_04.anm', 'm_gung_04.anm'],
    dart: ['m_amki_01.anm', 'm_amki_02.anm', 'm_amki_03.anm', 'm_amki_04.anm', 'm_amki_04.anm']
  };
  function clipOf(def) {
    var list = SKILL_CLIPS[def.school] || SKILL_CLIPS.sword;
    var name = list[Math.min(def.branch || 0, list.length - 1)];
    if (typeof clips !== 'undefined' && clips[name]) return name;
    var fallback = SKILL_CLIPS.sword[Math.min(def.branch || 0, 4)];
    return (typeof clips !== 'undefined' && clips[fallback]) ? fallback : name;
  }
  function weaponSchool() {
    var s = wallet.state, wid = s.gear && s.gear['武器'];
    var it = wid != null && M.item(Number(wid));
    var map = { '劍': 'sword', '拳': 'fist', '刀': 'saber', '槍': 'spear', '弓': 'bow', '暗器': 'dart' };
    return it && map[it.w] ? map[it.w] : 'sword';
  }
  var activeSchool = weaponSchool();
  try { var saved = localStorage.getItem('mh.skillSchool'); if (saved && SCHOOLS[saved]) activeSchool = saved; } catch (e) {}

  // 熟練度（每施放一次 +1；每 5 次升一層，最多 12 層）
  var prog = {};
  try { prog = JSON.parse(localStorage.getItem('mh.skills') || '{}') || {}; } catch (e) { prog = {}; }
  function saveProg() { try { localStorage.setItem('mh.skills', JSON.stringify(prog)); } catch (e) {} }
  function layerOf(id) { var p = prog[id]; return p ? Math.max(1, Math.min(12, p.layer || 1)) : 1; }
  function xpOf(id) { var p = prog[id]; return p ? (p.xp || 0) : 0; }
  function addXp(id) {
    var p = prog[id] || (prog[id] = { xp: 0, layer: 1 });
    p.xp++;
    if (p.layer < 12 && p.xp % 5 === 0) {
      p.layer++;
      var nm = skillIndex[id] ? skillIndex[id].n : id;
      toast('「' + nm + '」熟練度提升！第 ' + p.layer + ' 層');
      if (p.layer === 12 && skillIndex[id] && !skillIndex[id].isTrue) {
        var tr = schoolBranches[skillIndex[id].school] && schoolBranches[skillIndex[id].school][skillIndex[id].branch];
        setTimeout(function () { toast('「' + nm + '」已達 12 層滿層 — 領悟真技「真·' + nm + '」！'); }, 2000);
      }
    }
    saveProg();
  }

  var skillIndex = {};   // id -> {id,name,desc,anim,isTrue,school,branch,kr}
  var schoolBranches = {}; // key -> [{kr, baseId, trueId, params}]
  ORDER.forEach(function (key) {
    var sc = M.schools.find(function (x) { return x.key === key; });
    if (!sc) return;
    schoolBranches[key] = sc.branches.map(function (b, i) {
      var base = M.skill(b.base), tru = M.skill(b.true);
      var p = PARAMS[key][i];
      var meta = function (s, isTrue, baseId) {
        var row = s.row || [];
        var cost = [], mul = [];
        for (var k = 0; k < 12; k++) {
          var c = Number(row[43 + k]), m = Number(row[70 + k]);
          cost.push(c > 0 ? c : p[0]);
          mul.push(m > 0 ? m : p[2] * (isTrue ? 1.3 : 1));
        }
        // 原版 skilllist：c43–c54 = 每層內力消耗、c70–c81 = 每層威力倍率
        var o = { id: s.id, name: s.n, desc: s.d || '', anim: s.a || null, isTrue: !!isTrue, baseId: baseId, school: key, branch: i, kr: b.kr,
          cost: cost, mul: mul, mp: cost[0], cd: p[1], power: +(mul[0] * 0.6).toFixed(2), range: p[3], clip: SKILL_CLIPS[key][Math.min(i, 4)] };
        skillIndex[s.id] = o; return o;
      };
      return { kr: b.kr, baseId: b.base, trueId: b.true, params: p, base: meta(base, false, b.base), true: meta(tru, true, b.base) };
    });
  });
  function defOf(id) { return skillIndex[id] || null; }

  // ---------- Toast ----------
  function toast(msg) {
    var t = $('mhToast');
    if (!t) { t = doc.createElement('div'); t.id = 'mhToast'; stage.appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  // ---------- 目標 ----------
  function monsters() {
    var out = [], seen = new Set();
    if (typeof npcs !== 'undefined' && npcs.meshes) for (var i = 0; i < npcs.meshes.length; i++) {
      var a = npcs.meshes[i].userData && npcs.meshes[i].userData.actor;
      if (a && a.monster && !seen.has(a)) { seen.add(a); out.push(a); }
    }
    return out;
  }
  function pickTarget(range) {
    var cand = [];
    var e = typeof enemy !== 'undefined' ? enemy : null;
    if (e && monsters().indexOf(e) !== -1) cand.push(e);
    monsters().forEach(function (m) { if (m !== e) cand.push(m); });
    var best = null, bestD = Infinity;
    for (var i = 0; i < cand.length; i++) {
      var m = cand[i];
      var hp; try { hp = health(wallet.state, m, Date.now()); } catch (err) { hp = 0; }
      if (!hp) continue;
      var d = Math.hypot(m.x - player.position.x, m.z - player.position.z);
      if (d > range) continue;
      if (!visible(walls, player.position, m)) continue;
      if (d < bestD) { best = m; bestD = d; }
    }
    return best;
  }

  // ---------- 特效（DOM overlay，3D / 2D 通用） ----------
  var fxLayer = $('mhFx');
  if (!fxLayer) { fxLayer = doc.createElement('div'); fxLayer.id = 'mhFx'; stage.appendChild(fxLayer); }
  function screenPos(x, z) {
    if (window.M2D && M2D.isOn()) { var p = M2D.w2s(x, z); return { x: p[0], y: p[1] }; }
    try {
      var r = stage.getBoundingClientRect();
      var y = (typeof elevation === 'function') ? elevation(x, z) : 0;
      var v = new THREE.Vector3(x, y + 1.15, z).project(camera);
      return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height };
    } catch (e) { return { x: stage.clientWidth / 2, y: stage.clientHeight / 2 }; }
  }
  function spawnFx(cls, x, z, text, opts) {
    opts = opts || {};
    var p = screenPos(x, z);
    var el = doc.createElement('div');
    el.className = 'mh-fx ' + cls;
    el.style.left = (p.x + (opts.dx || 0)) + 'px';
    el.style.top = (p.y + (opts.dy || 0)) + 'px';
    if (opts.color) el.style.setProperty('--c', opts.color);
    if (opts.angle != null) el.style.setProperty('--a', opts.angle + 'deg');
    if (text != null) el.textContent = text;
    fxLayer.appendChild(el);
    setTimeout(function () { el.remove(); }, opts.life || 1100);
  }
  function triggerFx(def, result, mob) {
    var col = SCHOOLS[def.school].color, vfx = SCHOOLS[def.school].vfx;
    var tx = mob ? mob.x : player.position.x - Math.sin(player.rotation.y) * 1.2;
    var tz = mob ? mob.z : player.position.z - Math.cos(player.rotation.y) * 1.2;
    // 技能名浮字
    spawnFx('mh-fx-name', tx, tz, (def.isTrue ? '真·' : '') + def.name, { color: col, dy: -26, life: 1000 });
    // 招式特效
    if (def.range > 7 && mob) {
      // 遠程：由玩家指向目標
      var pp = screenPos(player.position.x, player.position.z), tp = screenPos(tx, tz);
      var ang = Math.atan2(tp.y - pp.y, tp.x - pp.x) * 180 / Math.PI;
      spawnFx('mh-fx-' + vfx, (player.position.x + tx) / 2, (player.position.z + tz) / 2, null, { color: col, angle: ang, life: 450 });
      spawnFx('mh-fx-ring', tx, tz, null, { color: col, life: 480 });
    } else {
      spawnFx('mh-fx-' + vfx, tx, tz, null, { color: col, life: 480 });
      if (def.range > 4.8) spawnFx('mh-fx-ring', tx, tz, null, { color: col, life: 450 });
    }
    if (result) {
      spawnFx('mh-fx-dmg', result.mob.x, result.mob.z, '-' + result.dmg, { dy: -8, life: 1000 });
      if (result.killed) {
        var lootName = catalog[result.loot] ? catalog[result.loot].name : ('#' + result.loot);
        spawnFx('mh-fx-dmg kill', result.mob.x, result.mob.z, '擊敗！+經驗 ' + result.xp + ' · +銀兩 ' + result.coins + ' · 拾取 ' + lootName, { dy: 12, life: 1400 });
      }
    }
  }

  // ---------- 施放 ----------
  var cd = {}; // id -> 結束時間 (performance.now)
  function cast(id, opts) {
    opts = opts || {};
    var def = defOf(id);
    if (!def) { toast('冇呢個技能'); return false; }
    var now = performance.now();
    if (cd[id] && cd[id] > now) { toast('「' + def.name + '」冷卻中（' + ((cd[id] - now) / 1000).toFixed(1) + '秒）'); return false; }
    var s = wallet.state;
    var layer = layerOf(id);
    if (def.isTrue && layerOf(def.baseId) < 12) {
      var bdef = defOf(def.baseId);
      toast('「真·' + def.name.replace(/^真/, '') + '」未領悟：要將「' + (bdef ? bdef.name : '') + '」修練到第 12 層（而家第 ' + layerOf(def.baseId) + ' 層）');
      return false;
    }
    var cost = def.cost[Math.min(11, Math.max(0, layer - 1))];
    if (s.mp < cost) { toast('內力不足（需要 ' + cost + '，得 ' + s.mp + '）— 可買「蘭花／何首烏」回 MP'); return false; }
    var st = wallet.stats(s.gear);
    var power = def.mul[Math.min(11, Math.max(0, layer - 1))] * 0.6; // 原版 skilllist 威力倍率 × 0.6 校準
    var mob = pickTarget(def.range);
    var next = structuredClone(s);
    next.mp = Math.max(0, s.mp - cost);
    var result = null;
    if (mob) {
      var spec = typeof beastOf === 'function' ? beastOf(mob) : beasts[mob.kind];
      var hp = health(next, mob, Date.now());
      var base = (st.min + st.max) / 2 + st.strength * 1.2;
      var dmg = Math.max(1, Math.round(base * power));
      var nhp = Math.max(0, hp - dmg);
      if (nhp > 0) {
        next.encounters[mob.id] = { hp: nhp };
        result = { mob: mob, dmg: dmg, hp: nhp, killed: false };
      } else {
        next.encounters[mob.id] = { hp: 0, until: Date.now() + 30000 };
        var loot = typeof rollLoot === 'function' ? rollLoot(mob) : 0;
        if (loot) next.bag[loot] = (next.bag[loot] || 0) + 1;
        var coins = typeof rollCoins === 'function' ? rollCoins(mob) : spec.coins;
        next.xp = (next.xp || 0) + spec.xp;
        next.silver += coins;
        result = { mob: mob, dmg: dmg, hp: 0, killed: true, loot: loot, xp: spec.xp, coins: coins };
      }
    }
    var err = wallet.commit(next);
    if (err) { toast(err); return false; }
    cd[id] = now + def.cd * 1000;
    addXp(id);
    if (result) {
      result.mob.motion = result.killed ? 'die' : 'hurt';
      result.mob.since = performance.now();
      if (result.killed && typeof enemy !== 'undefined' && enemy === result.mob) { try { cancelRoute(); } catch (e) {} }
    }
    // 面向目標
    if (mob) player.rotation.y = Math.atan2(-(mob.x - player.position.x), -(mob.z - player.position.z));
    // 播原版招式動作（3D loop 會用 window.mhSkillClip 覆蓋動作）
    var clipName = clipOf(def), clipData = (typeof clips !== 'undefined' && clips) ? clips[clipName] : null;
    if (clipData) {
      var durMs = Math.max(260, Math.min(2000, clipData.length / clipData.fps * 1000));
      window.mhSkillClip = { name: clipName, until: performance.now() + durMs, start: performance.now(), color: SCHOOLS[def.school].color };
    }
    playSkillSound(def);
    triggerFx(def, result, mob);
    if (result && result.killed && window.MQuests && MQuests.onKill) { try { MQuests.onKill(result.mob.kind); } catch (e) {} }
    try { refresh(); } catch (e) {}
    var battle = $('battle');
    if (battle) {
      battle.textContent = result
        ? (result.killed
          ? '「' + (def.isTrue ? '真·' : '') + def.name + '」擊敗 ' + result.mob.name + '！經驗 +' + result.xp + '　銀兩 +' + result.coins + '　拾取 ' + (catalog[result.loot] ? catalog[result.loot].name : result.loot)
          : '「' + (def.isTrue ? '真·' : '') + def.name + '」命中 ' + result.mob.name + ' −' + result.dmg + '（剩 ' + result.hp + ' HP）　內力 −' + cost)
        : '施展「' + (def.isTrue ? '真·' : '') + def.name + '」（附近冇怪物，示範施放）　內力 −' + cost;
    }
    lastResult = battle ? battle.textContent : '';
    updateBar();
    if (showcaseOpen) renderShowcase();
    return true;
  }
  var lastResult = '';

  // ---------- 技能快捷欄 ----------
  var bar = doc.createElement('div'); bar.id = 'mhSkillBar';
  bar.innerHTML = '<div class="mh-sb-info"><span class="mh-sb-school" id="mhSbSchool"></span><button type="button" class="mh-sb-show" data-show>武功展示</button></div>' +
    [0, 1, 2, 3, 4].map(function (i) {
      return '<button type="button" class="mh-slot" data-slot="' + i + '"><b>' + (i + 1) + '</b><span class="nm"></span><span class="sm"></span><span class="cdmask"></span></button>';
    }).join('');
  stage.appendChild(bar);
  bar.addEventListener('click', function (e) {
    if (e.target.closest('[data-show]')) { openShowcase(activeSchool); return; }
    var b = e.target.closest('[data-slot]'); if (!b) return;
    var br = schoolBranches[activeSchool][Number(b.getAttribute('data-slot'))];
    if (br) cast(br.baseId);
  });
  function playSkillSound(def) {
    try {
      var fx = window.SKILL_FX && window.SKILL_FX[def.anim];
      if (!fx || !fx.sounds || !fx.sounds.length) return;
      fx.sounds.slice(0, 3).forEach(function (src, i) {
        setTimeout(function () { var a = new Audio(src); a.volume = .45; a.play().catch(function () {}); }, i * 110);
      });
    } catch (e) {}
  }
  function trainFee(id) {
    var layer = layerOf(id);
    var row = window.SURYUN && SURYUN[id];
    if (!row || !row.stages || !row.stages.length) return 100;
    if (layer < 7) return row.stages[0].money;
    if (layer < 12) return row.stages[1].money;
    return row.stages[2].money;
  }
  function train(id) {
    id = Number(id);
    var def = defOf(id); if (!def) return false;
    if (def.isTrue) { toast('真技唔可以修練，要將基礎招式練到 12 層領悟'); return false; }
    var s = wallet.state;
    if (layerOf(id) >= 12) { toast('「' + def.name + '」已 12 層滿層'); return false; }
    var fee = trainFee(id);
    if (s.silver < fee) { toast('銀兩不足（演武場修練一次需要 ' + fee + ' 兩）'); return false; }
    var next = structuredClone(s);
    next.silver -= fee;
    var err = wallet.commit(next); if (err) { toast(err); return false; }
    var p = prog[id] || (prog[id] = { xp: 0, layer: 1 });
    p.xp += 5; p.layer = Math.min(12, 1 + Math.floor(p.xp / 5)); saveProg();
    try { refresh(); } catch (e) {}
    var nm = def.name;
    toast('演武場修練「' + nm + '」：第 ' + p.layer + ' 層（−' + fee + ' 兩）');
    if (p.layer === 12) setTimeout(function () { toast('「' + nm + '」已達 12 層滿層 — 領悟真技「真·' + nm + '」！'); }, 1800);
    updateBar(); if (showcaseOpen) renderShowcase();
    return true;
  }
  function updateBar() {
    var sc = SCHOOLS[activeSchool];
    var schoolEl = $('mhSbSchool');
    if (schoolEl) schoolEl.textContent = sc.text + ' ' + sc.name + '（快捷鍵 1–5）';
    var branches = schoolBranches[activeSchool] || [];
    var now = performance.now(), s = wallet.state;
    Array.prototype.forEach.call(bar.querySelectorAll('.mh-slot'), function (b, i) {
      var br = branches[i]; if (!br) return;
      var def = br.base;
      b.querySelector('.nm').textContent = def.name;
      var ly = layerOf(def.id), curCost = def.cost[Math.min(11, ly - 1)], curMul = def.mul[Math.min(11, ly - 1)];
      b.querySelector('.sm').textContent = 'MP ' + curCost + ' · ' + def.cd + 's';
      b.title = def.name + '（' + def.kr + '）\n' + (def.desc || '') + '\n第 ' + ly + ' 層：內力 ' + curCost + ' · 威力 ×' + curMul + '（×0.6 校準）· 冷卻 ' + def.cd + '秒 · 射程 ' + def.range + '\n動作：' + def.clip + (def.anim ? ' · 特效：' + def.anim : '');
      var left = cd[def.id] ? (cd[def.id] - now) / 1000 : 0;
      b.classList.toggle('cooling', left > 0);
      b.classList.toggle('nomp', s.mp < curCost);
      b.querySelector('.cdmask').textContent = left > 0 ? left.toFixed(1) : '';
    });
  }
  setInterval(function () { try { updateBar(); } catch (e) {} }, 120);
  window.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    if (e.target instanceof Element && e.target.matches('input,textarea,select')) return;
    if (doc.querySelector('dialog[open]') || doc.querySelector('#mxOv.mx-on')) return;
    if (e.key >= '1' && e.key <= '5') {
      var br = schoolBranches[activeSchool] && schoolBranches[activeSchool][Number(e.key) - 1];
      if (br) { e.preventDefault(); cast(br.baseId); }
    }
  });

  // ---------- 武功技能展示 dialog ----------
  var showcaseOpen = false, showcaseSchool = activeSchool, showcaseEl = null;
  function openShowcase(schoolKey) {
    showcaseSchool = schoolKey && SCHOOLS[schoolKey] ? schoolKey : activeSchool;
    if (typeof cancelRoute === 'function') try { cancelRoute(); } catch (e) {}
    if (!showcaseEl) {
      showcaseEl = doc.createElement('dialog'); showcaseEl.id = 'mx_skillshow'; showcaseEl.className = 'mh-dialog';
      showcaseEl.innerHTML = '<div class="mh-head"><h3>武功技能展示</h3><span class="mh-silver" style="font-size:12px;color:#a9b8ab"></span><button type="button" data-close>關閉</button></div><div class="mh-body"></div>';
      doc.body.appendChild(showcaseEl);
      showcaseEl.addEventListener('click', function (e) {
        if (e.target.closest('[data-close]')) { showcaseEl.close(); return; }
        var t = e.target.closest('[data-school]');
        if (t) { setSchool(t.getAttribute('data-school')); renderShowcase(); return; }
        var c = e.target.closest('[data-cast]');
        if (c) { cast(Number(c.getAttribute('data-cast'))); return; }
        var tr = e.target.closest('[data-train]');
        if (tr) { train(Number(tr.getAttribute('data-train'))); }
      });
      showcaseEl.addEventListener('close', function () { showcaseOpen = false; });
      showcaseEl.addEventListener('keydown', function (e) { if (e.key === 'Escape') return; e.stopPropagation(); }, true);
    }
    showcaseOpen = true;
    renderShowcase();
    if (!showcaseEl.open) showcaseEl.showModal();
  }
  function setSchool(key) {
    if (!SCHOOLS[key]) return;
    activeSchool = key; showcaseSchool = key;
    try { localStorage.setItem('mh.skillSchool', key); } catch (e) {}
    updateBar();
  }
  function clipDataExists(name) { return typeof clips !== 'undefined' && !!(clips && clips[name]); }
  function renderShowcase() {
    if (!showcaseEl) return;
    var eq = weaponSchool();
    var sc = SCHOOLS[showcaseSchool];
    var body = showcaseEl.querySelector('.mh-body');
    showcaseEl.querySelector('.mh-silver').textContent = '目前武器流派：' + SCHOOLS[eq].name + ' · 快捷欄：' + SCHOOLS[activeSchool].name;
    var html = '<div class="mh-skill-result">' + esc(lastResult || '揀流派 → 按「施放」；3D／2D 都會播特效。附近冇怪物會喺角色前方示範施放；有怪物（或在戰鬥中）就會扣血、擊殺、掉寶。快捷鍵 1–5 對應目前流派 5 招。') + '</div>';
    html += '<div class="mh-skill-schools">' + ORDER.map(function (k) {
      return '<button type="button" data-school="' + k + '" class="' + (k === showcaseSchool ? 'on' : '') + (k === eq ? ' equipped' : '') + '">' + SCHOOLS[k].name + '</button>';
    }).join('') + '</div>';
    var sw = window.SCHOOL_WEAPONS && window.SCHOOL_WEAPONS[showcaseSchool];
    if (sw) {
      html += '<div class="mh-school-weapons"><div class="mh-sec">' + esc(sc.name) + ' 武器（itemlist 原版圖示／名稱）</div><div class="mh-sw-list">' +
        (sw.weapons || []).map(function (w) {
          return '<div class="mh-sw-item">' + (w.icon ? '<img src="' + w.icon + '" alt="">' : '') +
            '<div><b>' + esc(w.name) + '</b> <span class="mh-sk-meta">#' + w.id +
            (w.mod ? ' · 有 3D 武器模型' : '') + ((w.fxAssets && w.fxAssets.length) || (w.charFxAssets && w.charFxAssets.length) ? ' · 有武器特效資產' : '') + '</span>' +
            (w.desc ? '<div class="mh-sw-desc">' + esc(w.desc) + '</div>' : '') + '</div></div>';
        }).join('') + '</div>' +
        (sw.hasFx ? '<div class="mh-sk-meta">武器特效：effect.pak m_' + esc(sw.alias) + '+10 / w_' + esc(sw.alias) + '+10（mod/chx/anm 存在）' +
          ((sw.weapons && sw.weapons[0] && sw.weapons[0].charFxAssets && sw.weapons[0].charFxAssets.length) ? '；character.pak w_weapon_0x_' + esc(sw.alias) + ' 系列' : '') +
          '；角色骨架動作：' + (showcaseSchool === 'sword' ? 'M_gum_01–04' : showcaseSchool === 'fist' ? 'M_kwon_01–04' : '暫時借用劍／拳 clips') + '</div>' : '') +
        '</div>';
    }
    html += '<div class="mh-sec">' + sc.name + ' — 5 門武功（基礎＋真）</div>';
    (schoolBranches[showcaseSchool] || []).forEach(function (br, i) {
      function card(def) {
        var layer = layerOf(def.id), xp = xpOf(def.id);
        var locked = def.isTrue && layerOf(def.baseId) < 12;
        var curCost = def.cost[Math.min(11, layer - 1)], curMul = def.mul[Math.min(11, layer - 1)];
        var fx = (window.SKILL_FX && window.SKILL_FX[def.anim]) || null;
        var fxText = fx ? ((fx.objects && fx.objects.length ? '特效模型：' + fx.objects.slice(0, 3).join('／') + (fx.objects.length > 3 ? '…' : '') + '　' : '') + (fx.sounds && fx.sounds.length ? '音效：' + fx.sounds.length + ' 個' : '')) : '';
        return '<div class="mh-skill-card' + (def.isTrue ? ' true' : '') + (locked ? ' locked' : '') + '">' +
          '<div class="mh-sk-top"><span class="mh-sk-name">' + (def.isTrue ? '真·' : '') + esc(def.name) + '</span>' +
          '<span class="mh-sk-meta">#' + def.id + '</span></div>' +
          '<div class="mh-sk-meta">第 ' + layer + ' 層：內力 ' + curCost + ' · 威力 ×' + curMul + ' · 冷卻 ' + def.cd + '秒 · 射程 ' + def.range + (def.anim ? ' · ' + esc(def.anim) : '') + '</div>' +
          '<div class="mh-sk-meta">3D 動作：' + esc(def.clip) + (clipDataExists(def.clip) ? '（已烘 clips）' : '（未烘，重用 m_gum_02）') + (fxText ? '　' + esc(fxText) : '') + '</div>' +
          (def.desc ? '<div class="mh-sk-desc">' + esc(def.desc) + '</div>' : '') +
          '<div class="mh-sk-foot">' +
          (locked
            ? '<button type="button" disabled>未領悟</button><span class="mh-sk-layer" style="color:#d9a0a0">要將「' + esc(defOf(def.baseId) ? defOf(def.baseId).name : '') + '」練到 12 層（而家 ' + layerOf(def.baseId) + ' 層）</span>'
            : '<button type="button" data-cast="' + def.id + '">施放</button><span class="mh-sk-layer">' + (def.isTrue ? '已領悟真技' : '第 ' + layer + ' 層' + (layer < 12 ? '（熟練 ' + (xp % 5) + '/5）' : '（滿層）')) + '</span>') +
          (!def.isTrue && layer < 12 ? '<button type="button" data-train="' + def.id + '" title="演武場修練：' + trainFee(def.id) + ' 兩 +1 層">演武場修練 ' + trainFee(def.id) + '兩</button>' : '') +
          '</div></div>';
      }
      html += '<div class="mh-skill-branch"><h4>第 ' + (i + 1) + ' 招 · <b>' + esc(br.base.name) + '</b> <span style="color:#a9b8ab">（韓文原名：' + esc(br.kr) + '；快捷鍵 ' + (i + 1) + '）</span></h4>' +
        '<div class="mh-skill-pair">' + card(br.base) + card(br.true) + '</div></div>';
    });
    body.innerHTML = html;
  }

  window.MSkills = {
    cast: cast,
    train: train,
    trainFee: trainFee,
    openShowcase: openShowcase,
    setSchool: setSchool,
    activeSchool: function () { return activeSchool; },
    weaponSchool: weaponSchool,
    attackClip: function () {
      var map = { sword: 'm_gum_02.anm', fist: 'm_kwon_02.anm', saber: 'm_do_02.anm', spear: 'm_chang_02.anm', bow: 'm_gung_02.anm', dart: 'm_amki_02.anm' };
      var name = map[weaponSchool()] || 'm_gum_02.anm';
      return (typeof clips !== 'undefined' && clips[name]) ? name : 'm_gum_02.anm';
    },
    castHotbar: function (n) {
      var br = schoolBranches[activeSchool] && schoolBranches[activeSchool][Math.max(0, (n || 1) - 1)];
      return br ? cast(br.baseId) : false;
    },
    defOf: defOf,
    pickTarget: pickTarget,
    schoolBranches: schoolBranches,
    updateBar: updateBar
  };
  updateBar();
})();
