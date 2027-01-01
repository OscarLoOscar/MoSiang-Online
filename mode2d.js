/* 2D 版本（俯視 Canvas 2D），同 3D 共用同一個模擬：
   - 玩家座標：game.js 嘅 player.position（x,z），移動由 3D loop 用同一套 walls.move / routeTo 碰撞處理
   - 尋路：routeTo(walls, ...) 同 3D 一樣，所以 2D 一樣唔會穿牆
   - NPC / 怪物：直接用 npcs.meshes 入面嘅 actor，點擊呼叫同 3D 一樣嘅 visit(actor)
   - 戰鬥、任務、商城、背包、HUD 全部共用 */
(function () {
  'use strict';
  var doc = document;
  if (typeof player === 'undefined' || typeof walls === 'undefined' || typeof routeTo !== 'function' || typeof npcs === 'undefined') return;
  var stage = doc.querySelector('#stage');
  var hint = doc.querySelector('.hint');
  var origHint = hint ? hint.innerHTML : '';
  var canvas = doc.createElement('canvas');
  canvas.id = 'view2d';
  canvas.setAttribute('aria-label', '2D 世界：點擊地面移動、點人物對話、點怪物攻擊');
  stage.appendChild(canvas);
  var ctx = canvas.getContext('2d');
  var WORLD = 614.4;
  var mapImg = new Image(); var mapReady = false;
  mapImg.onload = function () { mapReady = true; };
  mapImg.src = 'mini.png';
  var faceImg = new Image(); var faceReady = false;
  faceImg.onload = function () { faceReady = true; };
  faceImg.src = 'assets/m_face01.png';

  var active = false, raf = 0, hover = null, zoom = 3.8;
  var W = 800, H = 500, DPR = 1;

  function resize() {
    var r = stage.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  }
  function w2s(wx, wz) { return [W / 2 + (wx - player.position.x) * zoom, H / 2 + (wz - player.position.z) * zoom]; }
  function s2w(sx, sy) { return { x: player.position.x + (sx - W / 2) / zoom, z: player.position.z + (sy - H / 2) / zoom }; }

  function actorList() {
    var seen = new Map();
    for (var i = 0; i < npcs.meshes.length; i++) {
      var a = npcs.meshes[i].userData && npcs.meshes[i].userData.actor;
      if (a && !seen.has(a)) seen.set(a, a);
    }
    return Array.from(seen.values());
  }
  function actorVisible(a) {
    if (a.monster) {
      var hp;
      try { hp = health(wallet.state, a, Date.now()); } catch (e) { hp = 1; }
      return hp > 0 || (a.motion === 'die' && performance.now() - a.since < 1500);
    }
    return true;
  }
  function portalAt(sx, sy) {
    if (!window.MPortals) return null;
    var list = window.MPortals.list;
    for (var i = 0; i < list.length; i++) {
      var p = w2s(list[i].x, list[i].z), d = Math.hypot(p[0] - sx, p[1] - sy);
      if (d < Math.max(14, 1.2 * zoom)) return list[i];
    }
    return null;
  }
  function actorAt(sx, sy) {
    var best = null, bestD = 30;
    var list = actorList();
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (!actorVisible(a)) continue;
      var p = w2s(a.x, a.z), d = Math.hypot(p[0] - sx, p[1] - sy);
      if (d < Math.max(22, 1.8 * zoom) && d < bestD) { best = a; bestD = d; }
    }
    return best;
  }

  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // 背景
    if (mapReady) {
      var o = w2s(0, 0), side = WORLD * zoom;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(mapImg, o[0], o[1], side, side);
      // 輕微壓暗＋邊緣暗角，令標記更突出
      ctx.fillStyle = 'rgba(240,225,190,0.10)'; ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = '#2d3a2c'; ctx.fillRect(0, 0, W, H);
    }
    // 目標點
    if (typeof destination !== 'undefined' && destination.visible) {
      var dp = w2s(destination.position.x, destination.position.z);
      var pulse = 6 + Math.sin(performance.now() / 180) * 2;
      ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(dp[0], dp[1], pulse + 4, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(dp[0], dp[1], 2.5, 0, Math.PI * 2); ctx.fillStyle = '#ffd98a'; ctx.fill();
    }
    // 傳送點
    if (window.MPortals) {
      var plist = window.MPortals.list;
      for (var pi = 0; pi < plist.length; pi++) {
        var po = plist[pi], ppos = w2s(po.x, po.z);
        if (ppos[0] < -30 || ppos[0] > W + 30 || ppos[1] < -30 || ppos[1] > H + 30) continue;
        ctx.save(); ctx.translate(ppos[0], ppos[1]); ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = '#62d8ff'; ctx.lineWidth = 2; ctx.strokeRect(-6, -6, 12, 12);
        ctx.fillStyle = 'rgba(98,216,255,.28)'; ctx.fillRect(-6, -6, 12, 12); ctx.restore();
        if (zoom >= 3) {
          ctx.font = '10px "PingFang TC",sans-serif'; ctx.textAlign = 'center';
          ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(po.to, ppos[0], ppos[1] + 21);
          ctx.fillStyle = '#bff1ff'; ctx.fillText(po.to, ppos[0], ppos[1] + 21);
        }
      }
    }
    // 路線提示（A* 路徑）
    try {
      if (typeof target !== 'undefined' && target) {
        var pts = [];
        pts.push(w2s(player.position.x, player.position.z));
        pts.push(w2s(target.x, target.z));
        if (typeof route !== 'undefined' && route) for (var ri = 0; ri < route.length; ri++) pts.push(w2s(route[ri].x, route[ri].z));
        if (pts.length > 1) {
          ctx.strokeStyle = 'rgba(255,220,140,.45)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]);
          ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
          for (var pi = 1; pi < pts.length; pi++) ctx.lineTo(pts[pi][0], pts[pi][1]);
          ctx.stroke(); ctx.setLineDash([]);
        }
      }
    } catch (e) {}

    // 角色（NPC / 怪物）
    var list = actorList();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (a.monster && !actorVisible(a)) continue;
      if (a.monster && a.group && a.group.visible === false) continue;
      var p = w2s(a.x, a.z);
      if (p[0] < -80 || p[0] > W + 80 || p[1] < -60 || p[1] > H + 60) continue;
      var isHover = hover === a;
      if (a.monster) {
        var hp = health(wallet.state, a, Date.now()), max = beasts[a.kind] ? beasts[a.kind].hp : 1;
        var r = Math.max(6, zoom * .9);
        ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
        ctx.fillStyle = isHover ? '#ff8a70' : '#c8442f'; ctx.fill();
        ctx.lineWidth = isHover ? 2.5 : 1.5; ctx.strokeStyle = '#ffd7b0'; ctx.stroke();
        // HP 條
        var bw = 38;
        ctx.fillStyle = '#1a0d0a'; ctx.fillRect(p[0] - bw / 2, p[1] - r - 12, bw, 5);
        ctx.fillStyle = '#e5483a'; ctx.fillRect(p[0] - bw / 2 + 1, p[1] - r - 11, Math.max(0, (bw - 2) * hp / max), 3);
        ctx.font = 'bold 12px "PingFang TC",sans-serif';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(a.name, p[0], p[1] - r - 15);
        ctx.fillStyle = '#ffb8a3'; ctx.fillText(a.name, p[0], p[1] - r - 15);
      } else {
        var r2 = Math.max(5.5, zoom * .8);
        ctx.beginPath(); ctx.arc(p[0], p[1], r2, 0, Math.PI * 2);
        ctx.fillStyle = isHover ? '#ffe8a8' : '#c9a45c'; ctx.fill();
        ctx.lineWidth = isHover ? 2.5 : 1.5; ctx.strokeStyle = '#fff3cf'; ctx.stroke();
        // 標記：商人最多
        if (a.id >= 71 && a.id <= 74) {
          ctx.font = 'bold 9px "PingFang TC",sans-serif';
          ctx.fillStyle = '#3a2414'; ctx.fillText('商', p[0], p[1] + 3.2);
        }
        ctx.font = 'bold 12px "PingFang TC",sans-serif';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(a.name, p[0], p[1] - r2 - 6);
        ctx.fillStyle = '#ffe3a3'; ctx.fillText(a.name, p[0], p[1] - r2 - 6);
      }
    }

    // 玩家（施放技能時有衝刺＋旋轉刀光）
    var pp = w2s(player.position.x, player.position.z);
    var pr = Math.max(11, zoom * 1.9);
    var sk = (window.mhSkillClip && performance.now() < window.mhSkillClip.until) ? window.mhSkillClip : null;
    var skT = 0;
    if (sk) {
      skT = Math.min(1, Math.max(0, (performance.now() - (sk.start || 0)) / Math.max(1, sk.until - (sk.start || 0))));
      var lunge = Math.sin(Math.PI * skT) * 1.4 * zoom;
      pp[0] += -Math.sin(player.rotation.y || 0) * lunge;
      pp[1] += -Math.cos(player.rotation.y || 0) * lunge;
    }
    ctx.save();
    ctx.beginPath(); ctx.arc(pp[0], pp[1], pr, 0, Math.PI * 2); ctx.closePath();
    ctx.fillStyle = '#1b2d27'; ctx.fill();
    ctx.clip();
    if (faceReady) ctx.drawImage(faceImg, pp[0] - pr, pp[1] - pr, pr * 2, pr * 2);
    ctx.restore();
    ctx.beginPath(); ctx.arc(pp[0], pp[1], pr, 0, Math.PI * 2);
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffd98a'; ctx.stroke();
    // 面向箭嘴
    var rot = player.rotation.y || 0;
    var fx = -Math.sin(rot), fz = -Math.cos(rot);
    ctx.beginPath();
    ctx.moveTo(pp[0] + fx * (pr + 9), pp[1] + fz * (pr + 9));
    ctx.lineTo(pp[0] + fx * (pr + 2) - fz * 5, pp[1] + fz * (pr + 2) + fx * 5);
    ctx.lineTo(pp[0] + fx * (pr + 2) + fz * 5, pp[1] + fz * (pr + 2) - fx * 5);
    ctx.closePath(); ctx.fillStyle = '#ffd98a'; ctx.fill();
    // 角色名
    ctx.font = 'bold 12px "PingFang TC",sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText('無名少俠', pp[0], pp[1] + pr + 15);
    ctx.fillStyle = '#fff3cf'; ctx.fillText('無名少俠', pp[0], pp[1] + pr + 15);
    if (sk) {
      // 2D 招式動作：三圈旋轉刀光＋招式動作名
      ctx.save(); ctx.translate(pp[0], pp[1]);
      ctx.globalAlpha = 0.9 * (1 - skT * 0.7);
      ctx.strokeStyle = sk.color || '#ffd98a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (var ai = 0; ai < 3; ai++) {
        var a0 = skT * 5.2 + ai * 2.094;
        ctx.beginPath(); ctx.arc(0, 0, pr + 10 + ai * 7, a0, a0 + 1.5); ctx.stroke();
      }
      ctx.restore();
      ctx.font = 'bold 10px "PingFang TC",sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(sk.name, pp[0], pp[1] - pr - 14);
      ctx.fillStyle = sk.color || '#ffd98a'; ctx.fillText(sk.name, pp[0], pp[1] - pr - 14);
    }

  }

  function loop() {
    if (!active) return;
    draw();
    raf = requestAnimationFrame(loop);
  }
  function setActive(on, persist) {
    active = !!on;
    doc.body.classList.toggle('mode-2d', active);
    var btn = doc.getElementById('modeToggle');
    if (btn) { btn.textContent = active ? '切換 3D' : '切換 2D'; btn.setAttribute('aria-pressed', String(active)); btn.title = active ? '而家係 2D 模式，按一下返 3D' : '而家係 3D 模式，按一下轉 2D'; }
    if (hint) {
      if (active) {
        hint.innerHTML = '<div><kbd>W A S D</kbd> / 方向鍵 / 左搖桿移動 <i></i><kbd>Shift</kbd> 快跑</div><div>左鍵點地面自動尋路（同一碰撞，唔穿牆）· 點人物對話 · 點怪物攻擊 · 滾輪縮放</div><span id="state">待機</span>';
      } else {
        hint.innerHTML = origHint;
      }
    }
    if (active) { resize(); cancelAnimationFrame(raf); loop(); } else cancelAnimationFrame(raf);
    if (persist) { try { localStorage.setItem('mh.viewMode', active ? '2d' : '3d'); } catch (e) {} }
  }

  function toast(msg) {
    var t = doc.getElementById('mhToast');
    if (t) { t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2000); }
  }

  // 同 3D 一樣嘅尋路入口（用同一 walls / routeTo，所以唔會穿牆）
  function startRoute(wx, wz) {
    if (!Number.isFinite(wx) || !Number.isFinite(wz) || wx < 2 || wz < 2 || wx > 612.4 || wz > 612.4 || !walls.clear(wx, wz)) {
      toast('呢度有牆／行唔到，請點空地');
      return false;
    }
    cancelRoute();
    search = routeTo(walls, player.position.clone(), { x: wx, z: wz });
    route = []; target = null; failedUntil = 0;
    destination.position.set(wx, 0.02, wz);
    destination.visible = true;
    return true;
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    if (doc.querySelector('dialog[open]')) return;
    e.preventDefault();
    var r = canvas.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
    var portal = portalAt(sx, sy);
    if (portal) { startRoute(portal.x, portal.z); toast('前往傳送點 → ' + portal.to); return; }
    var hit = actorAt(sx, sy);
    if (hit) { visit(hit); return; }
    var w = s2w(sx, sy);
    startRoute(w.x, w.z);
  });
  canvas.addEventListener('pointermove', function (e) {
    var r = canvas.getBoundingClientRect();
    var a = actorAt(e.clientX - r.left, e.clientY - r.top);
    hover = a;
    canvas.style.cursor = (a || portalAt(e.clientX - r.left, e.clientY - r.top)) ? 'pointer' : 'crosshair';
  });
  canvas.addEventListener('pointerleave', function () { hover = null; });
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    zoom = Math.max(2.2, Math.min(12, zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
  }, { passive: false });
  new ResizeObserver(function () { if (active) resize(); }).observe(stage);

  // header nav 加切換按鈕
  var nav = doc.querySelector('header nav');
  if (nav) {
    var btn = doc.createElement('button'); btn.id = 'modeToggle'; btn.type = 'button'; btn.textContent = '切換 2D';
    nav.insertBefore(btn, nav.firstChild);
    btn.addEventListener('click', function () { setActive(!active, true); });
  }
  var saved = '3d';
  try { saved = localStorage.getItem('mh.viewMode') || '3d'; } catch (e) {}
  setActive(saved === '2d', false);

  window.M2D = {
    isOn: function () { return active; },
    setActive: setActive,
    w2s: w2s, s2w: s2w,
    startRoute: startRoute,
    actorAt: actorAt,
    getZoom: function () { return zoom; },
    setZoom: function (z) { zoom = Math.max(2.2, Math.min(12, z)); }
  };
})();
