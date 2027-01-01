/* 2D 版本（俯視／2.5D 手繪風 Canvas 2D），同 3D 共用同一個模擬：
   - 玩家座標：game.js 嘅 player.position（x,z），移動由 3D loop 用同一套 walls.move / routeTo 碰撞處理
   - 尋路：routeTo(walls, ...) 同 3D 一樣，所以 2D 一樣唔會穿牆
   - NPC / 怪物：直接用 npcs.meshes 入面嘅 actor，點擊呼叫同 3D 一樣嘅 visit(actor)
   - 戰鬥、任務、商城、背包、HUD 全部共用
   美術：gpt_2D_picture/generated_2D_mode_art（透過 2d-art symlink）
   - 背景：01_蘭州（遊玩）＋ 02_鳴沙山 / 04_塔爾寺（背景預覽）
   - 角色 3 個造型可切換；5 種出沒怪物用原圖 sprite；11 個蘭州 NPC 用對應／替代 sprite；
     其餘 monster/NPC/背景 同 17 張原始圖集放喺「2D 圖鑑」同 art-gallery.html */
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
  var ART = window.ART2D || null;

  // ---------- 世界座標 → 背景圖像素（background_lao.jpeg，Z 反轉令城／出生點喺左下）----------
  var WORLD = 614.4;
  function bgSize() {
    var bg = bgImgs[0];
    return { w: ready(bg) ? bg.naturalWidth : 4096, h: ready(bg) ? bg.naturalHeight : 4096 };
  }
  function worldToBg(wx, wz) {
    var s = bgSize();
    return { x: wx / WORLD * s.w, y: (1 - wz / WORLD) * s.h };
  }
  function bgToWorld(bx, by) {
    var s = bgSize();
    return { x: bx / s.w * WORLD, z: (1 - by / s.h) * WORLD };
  }
  var PLAYER_H = 18, NPC_H = 15.2, MOB_H = 12.4;
  function pxPerWorld() { return bgSize().w / WORLD * zoom; }
  function spritePx(worldH) { return Math.max(worldH * pxPerWorld(), worldH / PLAYER_H * 56); }
  function walkSpeed() { return 160 / Math.max(1, pxPerWorld()); }

  var active = false, raf = 0, hover = null, zoom = 1.15;
  var W = 800, H = 500, DPR = 1;
  var skinIdx = 0, bgIdx = 0;
  try { skinIdx = Math.max(0, Number(localStorage.getItem('mh.2dSkin')) || 0); } catch (e) {}
  try { bgIdx = Math.max(0, Number(localStorage.getItem('mh.2dBg')) || 0); } catch (e) {}

  // ---------- 圖片載入 ----------
  function load(src) { var im = new Image(); if (src) im.src = src; return im; }
  function ready(im) { return im && im.complete && im.naturalWidth > 0; }
  var bgImgs = [], skinImgs = [], monImgs = [], npcImgs = [], portalImg = load(null);
  if (ART) {
    bgImgs = (ART.backgrounds || []).map(function (b) { return load(b.src); });
    skinImgs = (ART.characters || []).map(function (c) { return load(c.src); });
    var mons = ART.monsters || [];
    for (var i = 0; i < mons.length; i++) monImgs.push(mons[i] ? load(mons[i].src) : null);
    var npcsArt = ART.npcs || [];
    npcImgs = npcsArt.map(function (n) { return load(n.src); });
    var ref = (ART.reference || []).find(function (r) { return r.name && r.name.indexOf('傳送門圖示_放大') !== -1; });
    if (ref) portalImg = load(ref.src);
  }
  // 蘭州 NPC（actor.id）→ ART2D.npcs index（部分用同角色類型替代 sprite）
  var NPC_ART = { 71: 0, 72: 2, 73: 5, 74: 4, 75: 1, 77: 9, 79: 3, 81: 10, 235: 14, 251: 12, 270: 11 };
  // 背景用 background_lao.jpeg；角色／NPC／怪物用 generated_2D_mode_art sprites
  bgImgs = [load('background_lao.jpeg')];
  var LZ_BG = 0;
  if (ART && ART.backgrounds) { var bi = ART.backgrounds.findIndex(function (b) { return b.name === '蘭州'; }); if (bi >= 0) LZ_BG = bi; }
  bgIdx = 0;
  if (skinIdx >= (ART ? ART.characters.length : 0)) skinIdx = 0;

  function resize() {
    var r = stage.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  }
  function cam() {
    var bg = bgImgs[bgIdx];
    var nw = ready(bg) ? bg.naturalWidth : 512, nh = ready(bg) ? bg.naturalHeight : 512;
    var bw = nw * zoom, bh = nh * zoom;
    var pb = worldToBg(player.position.x, player.position.z);
    var ox = W / 2 - pb.x * zoom, oy = H / 2 - pb.y * zoom;
    if (bw <= W) ox = (W - bw) / 2; else ox = Math.max(W - bw, Math.min(0, ox));
    if (bh <= H) oy = (H - bh) / 2; else oy = Math.max(H - bh, Math.min(0, oy));
    return { ox: ox, oy: oy, bw: bw, bh: bh };
  }
  function w2s(wx, wz) {
    var c = cam(), bg = worldToBg(wx, wz);
    return [c.ox + bg.x * zoom, c.oy + bg.y * zoom];
  }
  function s2w(sx, sy) {
    var c = cam();
    return bgToWorld((sx - c.ox) / zoom, (sy - c.oy) / zoom);
  }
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
  function spriteBox(a) {
    var p = w2s(a.x, a.z);
    var h = spritePx(a.monster ? MOB_H : NPC_H);
    var src = a.monster ? monImgs[a.kind - 1] : (NPC_ART[a.id] != null ? npcImgs[NPC_ART[a.id]] : null);
    var w = (ready(src) ? h * src.naturalWidth / src.naturalHeight : h * 0.6);
    return { x: p[0], y: p[1], w: w, h: h, img: src };
  }
  function actorAt(sx, sy) {
    var best = null, bestD = 1e9;
    var list = actorList();
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (!actorVisible(a)) continue;
      var b = spriteBox(a);
      var cx = b.x, cy = b.y - b.h * 0.45, hw = Math.max(22, b.w * 0.5), hh = Math.max(30, b.h * 0.55);
      var dx = Math.max(0, Math.abs(sx - cx) - hw), dy = Math.max(0, Math.abs(sy - cy) - hh);
      var d = Math.hypot(dx, dy);
      if (d <= 0) {
        var cd = Math.hypot(sx - cx, sy - cy);
        if (cd < bestD) { best = a; bestD = cd; }
      } else if (!best && d < 26 && d < bestD) { best = a; bestD = d; }
    }
    return best;
  }
  function portalAt(sx, sy) {
    if (!window.MPortals) return null;
    var list = window.MPortals.list;
    for (var i = 0; i < list.length; i++) {
      var p = w2s(list[i].x, list[i].z), d = Math.hypot(p[0] - sx, p[1] - sy);
      if (d < Math.max(18, 12 * zoom)) return list[i];
    }
    return null;
  }

  // ---------- 繪圖 ----------
  function drawSprite(img, sx, sy, h, opts) {
    opts = opts || {};
    var w = ready(img) ? h * img.naturalWidth / img.naturalHeight : Math.max(14, h * 0.55);
    ctx.fillStyle = 'rgba(0,0,0,.32)';
    ctx.beginPath(); ctx.ellipse(sx, sy, w * 0.30, Math.max(3, h * 0.055), 0, 0, Math.PI * 2); ctx.fill();
    if (ready(img)) {
      ctx.save();
      if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
      var bob = opts.bob || 0, sxS = opts.sx || 1, syS = opts.sy || 1;
      ctx.translate(sx, sy - bob);
      ctx.scale(opts.flip ? -sxS : sxS, syS);
      ctx.drawImage(img, -w / 2, -h, w, h);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(sx, sy - h * 0.35, Math.max(8, h * 0.22), 0, Math.PI * 2);
      ctx.fillStyle = opts.color || '#c9a45c'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#fff3cf'; ctx.stroke();
    }
    return { w: w, h: h, top: sy - h };
  }
  function spritePose(now, movingNow, run, fight, sit) {
    if (sit) return { bob: 0, sx: 1.08, sy: 0.72 };
    if (fight) return { bob: Math.abs(Math.sin(now / 80)) * 6, sx: 1, sy: 1 };
    if (movingNow) return { bob: Math.abs(Math.sin(now / (run ? 70 : 110))) * (run ? 12 : 9), sx: 1, sy: 1 };
    return { bob: Math.sin(now / 420) * 3.4, sx: 1, sy: 1 };
  }
  function label(text, x, y, color, font) {
    ctx.font = font || 'bold 12px "PingFang TC","Microsoft JhengHei",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(text, x, y);
    ctx.fillStyle = color || '#ffe3a3'; ctx.fillText(text, x, y);
  }

  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var c0 = cam();
    // --- 背景圖 ---
    var bg = bgImgs[bgIdx];
    var x0 = c0.ox, y0 = c0.oy;
    if (ready(bg)) {
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bg, x0, y0, c0.bw, c0.bh);
    } else {
      ctx.fillStyle = '#2a2318'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#a6967e'; ctx.font = '14px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('正在載入 2D 背景…', W / 2, H / 2);
    }
    // 暗角
    try {
      var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,6,2,.45)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    } catch (e) {}
    // 背景預覽水印
    if (bgIdx !== LZ_BG) {
      var bname = ART && ART.backgrounds[bgIdx] ? ART.backgrounds[bgIdx].name : '';
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(W / 2 - 190, 12, 380, 24);
      ctx.fillStyle = '#ffd98a'; ctx.font = '12px "PingFang TC",sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('背景預覽：' + bname + '（未開放地圖；玩法位置仍為蘭州）', W / 2, 28);
    }
    // --- 目的地標記 ---
    if (typeof destination !== 'undefined' && destination.visible) {
      var dp = w2s(destination.position.x, destination.position.z);
      var pulse = 8 + Math.sin(performance.now() / 180) * 3;
      ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(dp[0], dp[1], pulse + 8, (pulse + 8) * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(dp[0], dp[1], 4, 2.2, 0, 0, Math.PI * 2); ctx.fillStyle = '#ffd98a'; ctx.fill();
    }
    // --- 路線提示 ---
    try {
      if (typeof target !== 'undefined' && target) {
        var pts = [w2s(player.position.x, player.position.z), w2s(target.x, target.z)];
        if (typeof route !== 'undefined' && route) for (var ri = 0; ri < route.length; ri++) pts.push(w2s(route[ri].x, route[ri].z));
        if (pts.length > 1) {
          ctx.strokeStyle = 'rgba(255,220,140,.5)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
          ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
          for (var pi = 1; pi < pts.length; pi++) ctx.lineTo(pts[pi][0], pts[pi][1]);
          ctx.stroke(); ctx.setLineDash([]);
        }
      }
    } catch (e) {}
    // --- 傳送點 ---
    if (window.MPortals) {
      var plist = window.MPortals.list;
      for (var pi2 = 0; pi2 < plist.length; pi2++) {
        var po = plist[pi2], pp2 = w2s(po.x, po.z);
        if (pp2[0] < -40 || pp2[0] > W + 40 || pp2[1] < -40 || pp2[1] > H + 40) continue;
        var iconH = 16 * zoom;
        if (ready(portalImg)) {
          var iw = iconH * portalImg.naturalWidth / portalImg.naturalHeight;
          var bob = Math.sin(performance.now() / 420 + pi2) * 3;
          ctx.save(); ctx.globalAlpha = 0.85;
          ctx.beginPath(); ctx.ellipse(pp2[0], pp2[1], iw * 0.32, iw * 0.14, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(98,216,255,.35)'; ctx.fill();
          ctx.drawImage(portalImg, pp2[0] - iw / 2, pp2[1] - iconH + bob, iw, iconH);
          ctx.restore();
        } else {
          ctx.save(); ctx.translate(pp2[0], pp2[1]); ctx.rotate(Math.PI / 4);
          ctx.strokeStyle = '#62d8ff'; ctx.lineWidth = 2; ctx.strokeRect(-6, -6, 12, 12);
          ctx.fillStyle = 'rgba(98,216,255,.28)'; ctx.fillRect(-6, -6, 12, 12); ctx.restore();
        }
        var nearP = Math.hypot(po.x - player.position.x, po.z - player.position.z) < 55;
        if (zoom >= 1.3 || nearP) label(po.to, pp2[0], pp2[1] + 10, '#bff1ff', '9px "PingFang TC",sans-serif');
      }
    }

    // --- 角色／怪物／玩家：按 screen y 排序 ---
    var draws = [];
    var list = actorList();
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (a.monster && !actorVisible(a)) continue;
      if (a.monster && a.group && a.group.visible === false) continue;
      var p = w2s(a.x, a.z);
      if (p[0] < -160 || p[0] > W + 160 || p[1] < -40 || p[1] > H + 180) continue;
      draws.push({ kind: a.monster ? 'monster' : 'npc', a: a, x: p[0], y: p[1] });
    }
    var pp = w2s(player.position.x, player.position.z);
    var sk = (window.mhSkillClip && performance.now() < window.mhSkillClip.until) ? window.mhSkillClip : null;
    var skT = 0;
    if (sk) {
      skT = Math.min(1, Math.max(0, (performance.now() - (sk.start || 0)) / Math.max(1, sk.until - (sk.start || 0))));
      var s = bgSize();
      var lunge = Math.sin(Math.PI * skT) * 1.6 * (s.w / WORLD) * zoom;
      pp[0] += -Math.sin(player.rotation.y || 0) * lunge;
      pp[1] += Math.cos(player.rotation.y || 0) * lunge * (s.h / s.w) * 0.9;
    }
    draws.push({ kind: 'player', x: pp[0], y: pp[1] });
    draws.sort(function (a, b) { return a.y - b.y; });

    for (var di = 0; di < draws.length; di++) {
      var d = draws[di];
      if (d.kind === 'player') {
        var skin = skinImgs[skinIdx];
        var ph = spritePx(PLAYER_H);
        var flip = Math.sin(player.rotation.y || 0) > 0.35;
        var pose = spritePose(performance.now(), typeof moving !== 'undefined' && moving, typeof keys !== 'undefined' && keys.has('Shift'), typeof enemy !== 'undefined' && !!enemy, window.MSit && MSit.isOn());
        drawSprite(skin, d.x, d.y, ph, { flip: flip, color: '#4a8fd8', bob: pose.bob, sx: pose.sx, sy: pose.sy });
        if (sk) {
          ctx.save(); ctx.translate(d.x, d.y - ph * 0.5);
          ctx.globalAlpha = 0.9 * (1 - skT * 0.7);
          ctx.strokeStyle = sk.color || '#ffd98a'; ctx.lineWidth = 4.5 * zoom; ctx.lineCap = 'round';
          for (var ai = 0; ai < 3; ai++) {
            var a0 = skT * 5.2 + ai * 2.094;
            ctx.beginPath(); ctx.arc(0, 0, ph * 0.40 + ai * 7, a0, a0 + 1.5); ctx.stroke();
          }
          ctx.restore();
        }
        label('無名少俠', d.x, d.y - ph - 6, '#fff3cf');
        if (sk) label(sk.name, d.x, d.y - ph - 22, sk.color || '#ffd98a', 'bold 11px "PingFang TC",sans-serif');
        continue;
      }
      var a2 = d.a;
      var box = spriteBox(a2), hov = hover === a2;
      if (a2.monster) {
        var hp = health(wallet.state, a2, Date.now()), max = beasts[a2.kind] ? beasts[a2.kind].hp : 1;
        var monImg = monImgs[a2.kind - 1];
        var mh = box.h * (hov ? 1.06 : 1);
        var dying = a2.motion === 'die' && performance.now() - a2.since < 1500;
        var monPose = spritePose(performance.now() + a2.id * 17, false, false, a2.motion === 'hurt' || a2.motion === 'attack', false);
        var d2 = drawSprite(monImg, d.x, d.y, mh, { alpha: dying ? 0.35 : 1, color: '#c8442f', bob: dying ? 0 : monPose.bob, sx: monPose.sx, sy: monPose.sy });
        if (a2.motion === 'hurt' && performance.now() - a2.since < 220) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35;
          if (ready(monImg)) ctx.drawImage(monImg, d.x - d2.w / 2, d.y - d2.h, d2.w, d2.h);
          ctx.restore();
        }
        var off = (a2.kind - 1) * 10;
        var bw = Math.max(36, d2.w * 0.55), by = d.y - d2.h - 12 - off;
        ctx.fillStyle = '#1a0d0a'; ctx.fillRect(d.x - bw / 2, by, bw, 5);
        ctx.fillStyle = '#e5483a'; ctx.fillRect(d.x - bw / 2 + 1, by + 1, Math.max(0, (bw - 2) * hp / max), 3);
        label(a2.name + '  ' + hp + '/' + max, d.x, by - 3, '#ffb8a3', 'bold 11px "PingFang TC",sans-serif');
        if (hov) { ctx.strokeStyle = '#ffcf6b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(d.x, d.y, d2.w * 0.36, d2.w * 0.14, 0, 0, Math.PI * 2); ctx.stroke(); }
      } else {
        var npcH = box.h * (hov ? 1.05 : 1);
        var npcPose = spritePose(performance.now() + a2.id * 13, false, false, false, false);
        var d3 = drawSprite(box.img, d.x, d.y, npcH, { color: '#c9a45c', bob: npcPose.bob, sx: npcPose.sx, sy: npcPose.sy });
        var merchant = a2.id >= 71 && a2.id <= 74;
        label(a2.name, d.x, d.y - d3.h - 6, hov ? '#fff1c8' : '#ffe3a3');
        if (merchant) {
          var ms = Math.max(0.7, d3.h / 76);
          ctx.beginPath(); ctx.arc(d.x + 18 * ms, d.y - d3.h + 4 * ms, 9 * ms, 0, Math.PI * 2);
          ctx.fillStyle = '#3a2414'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffd98a'; ctx.stroke();
          ctx.fillStyle = '#ffd98a'; ctx.font = 'bold ' + Math.round(10 * ms) + 'px "PingFang TC",sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('商', d.x + 18 * ms, d.y - d3.h + 7.5 * ms);
        }
        if (hov) { ctx.strokeStyle = '#ffcf6b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(d.x, d.y, d3.w * 0.34, d3.w * 0.13, 0, 0, Math.PI * 2); ctx.stroke(); }
      }
    }
  }

  function loop() {
    if (!active) return;
    draw();
    raf = requestAnimationFrame(loop);
  }

  // ---------- 2D 工具列（造型／背景／圖鑑／原畫集）----------
  var bar = doc.createElement('div'); bar.id = 'm2dBar';
  bar.hidden = true;
  bar.innerHTML =
    '<button type="button" data-2d="skin" title="切換無名少俠 2D 造型">造型：藍衣</button>' +
    '<button type="button" data-2d="bg" title="切換 2D 背景（鳴沙山／塔爾寺為未開放地圖預覽）">背景：蘭州</button>' +
    '<button type="button" data-2d="dex" title="2D 圖鑑：角色／怪物／NPC／背景">2D 圖鑑</button>' +
    '<a href="art-gallery.html" title="gpt_2D_picture 全部美術圖">原畫集 ↗</a>';
  stage.appendChild(bar);
  function refreshBar() {
    var sb = bar.querySelector('[data-2d="skin"]'), bb = bar.querySelector('[data-2d="bg"]');
    if (sb) sb.textContent = '造型：' + (ART && ART.characters[skinIdx] ? ART.characters[skinIdx].variant.split('・').pop() : '藍衣');
    if (bb) bb.textContent = '地圖：蘭州';
  }
  function toast(msg) {
    var t = doc.getElementById('mhToast');
    if (t) { t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2000); }
  }
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('[data-2d]'); if (!b) return;
    e.preventDefault();
    var act = b.getAttribute('data-2d');
    if (act === 'skin') {
      if (!ART || !ART.characters.length) return;
      skinIdx = (skinIdx + 1) % ART.characters.length;
      try { localStorage.setItem('mh.2dSkin', String(skinIdx)); } catch (err) {}
      refreshBar(); toast('造型：' + ART.characters[skinIdx].name + ' · ' + ART.characters[skinIdx].variant);
    } else if (act === 'bg') {
      if (!ART || !ART.backgrounds.length) return;
      bgIdx = (bgIdx + 1) % ART.backgrounds.length;
      try { localStorage.setItem('mh.2dBg', String(bgIdx)); } catch (err) {}
      refreshBar(); toast('背景：' + ART.backgrounds[bgIdx].name + (bgIdx !== LZ_BG ? '（預覽，玩法仍為蘭州）' : '（遊玩地圖）'));
    } else if (act === 'dex') {
      openDex('monsters');
    }
  });

  // ---------- 2D 圖鑑 ----------
  var dexEl = null, dexTab = 'monsters', dexActive = false;
  function openDex(tab) {
    if (!ART) { toast('未載入 2D 美術資料'); return; }
    if (tab) dexTab = tab;
    if (!dexEl) {
      dexEl = doc.createElement('dialog'); dexEl.id = 'm2dDex'; dexEl.className = 'mh-dialog m2d-dex';
      dexEl.innerHTML = '<div class="mh-head"><h3>2D 圖鑑</h3><span style="font-size:12px;color:#a9b8ab" id="m2dDexInfo"></span><button type="button" data-close>關閉</button></div><div class="mh-body"><div class="mh-tabs" id="m2dDexTabs"></div><div id="m2dDexBody"></div></div>';
      doc.body.appendChild(dexEl);
      dexEl.addEventListener('click', function (e) {
        if (e.target.closest('[data-close]')) { dexEl.close(); return; }
        var t = e.target.closest('[data-dextab]');
        if (t) { dexTab = t.getAttribute('data-dextab'); renderDex(); }
      });
      dexEl.addEventListener('keydown', function (e) { if (e.key === 'Escape') return; e.stopPropagation(); }, true);
      dexEl.addEventListener('close', function () { dexActive = false; });
      dexEl.addEventListener('show', function () { dexActive = true; });
    }
    renderDex();
    if (!dexEl.open) dexEl.showModal();
  }
  window.addEventListener('keydown', function (e) {
    if (!dexActive) return;
    if (e.key >= '1' && e.key <= '5') { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  function renderDex() {
    var tabs = [['characters', '角色 ' + ART.characters.length], ['monsters', '怪物 ' + ART.monsters.length], ['npcs', 'NPC ' + ART.npcs.length], ['backgrounds', '背景 ' + ART.backgrounds.length + '／待生成 ' + (ART.pending || []).length], ['original', '原始圖集 ' + ART.original.length]];
    dexEl.querySelector('#m2dDexTabs').innerHTML = tabs.map(function (t) { return '<button type="button" data-dextab="' + t[0] + '" class="' + (dexTab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '<a href="art-gallery.html" target="_blank" style="margin-left:auto;color:#8fc7a2;align-self:center;text-decoration:none;font-size:12px">原畫集頁 ↗</a>';
    var info = '', cards = [];
    if (dexTab === 'characters') {
      info = '點工具列「造型」掣可喺 2D 模式切換';
      cards = ART.characters.map(function (c) { return '<figure><img loading="lazy" src="' + c.src + '" alt=""><figcaption><b>' + c.name + '</b><small>' + c.variant + '</small></figcaption></figure>'; });
    } else if (dexTab === 'monsters') {
      info = '頭 5 隻係蘭州東門外出沒怪物（會出現喺 2D 地圖）；其餘為其他區域怪物';
      cards = ART.monsters.map(function (m, i) { return '<figure><img loading="lazy" src="' + m.src + '" alt=""><figcaption><b>' + m.name + '</b><small>' + (m.level ? 'Lv.' + m.level : '') + (m.region ? ' · ' + m.region : '') + (i < 5 ? ' · 蘭州出沒' : '') + '</small></figcaption></figure>'; });
    } else if (dexTab === 'npcs') {
      info = '蘭州 11 個 NPC 已用對應／替代 sprite 顯示喺 2D 地圖；其餘為洛陽／開封 NPC';
      cards = ART.npcs.map(function (n) { return '<figure><img loading="lazy" src="' + n.src + '" alt=""><figcaption><b>' + n.name + '</b><small>' + (n.city || '') + (n.shop ? ' · ' + n.shop : '') + '</small></figcaption></figure>'; });
    } else if (dexTab === 'backgrounds') {
      info = '01_蘭州 係遊玩地圖；其餘可喺「背景」掣預覽';
      cards = ART.backgrounds.map(function (b) { return '<figure class="wide"><img loading="lazy" src="' + b.src + '" alt=""><figcaption><b>' + b.name + '</b></figcaption></figure>'; });
      (ART.pending || []).forEach(function (p) {
        cards.push('<figure class="wide pending"><div class="ph">未生成（usage limit）</div><figcaption><b>' + p.replace('backgrounds/', '') + '</b></figcaption></figure>');
      });
    } else if (dexTab === 'original') {
      info = 'gpt_2D_picture 根目錄 17 張 ChatGPT 2D 圖＋reference＋overview';
      cards = ART.original.map(function (o) { return '<figure class="wide"><img loading="lazy" src="' + o.src + '" alt=""><figcaption><b>' + o.n + ' · ' + o.title + '</b><small>' + o.width + '×' + o.height + '</small></figcaption></figure>'; });
      (ART.reference || []).forEach(function (r) { cards.push('<figure><img loading="lazy" src="' + r.src + '" alt=""><figcaption><b>' + r.name + '</b></figcaption></figure>'); });
      (ART.overview || []).forEach(function (o) { cards.push('<figure class="wide"><img loading="lazy" src="' + o.src + '" alt=""><figcaption><b>' + o.name + '</b></figcaption></figure>'); });
    }
    dexEl.querySelector('#m2dDexInfo').textContent = info;
    dexEl.querySelector('#m2dDexBody').innerHTML = '<div class="m2d-dex-grid">' + cards.join('') + '</div>';
  }

  function setActive(on, persist) {
    active = !!on;
    doc.body.classList.toggle('mode-2d', active);
    bar.hidden = !active;
    var btn = doc.getElementById('modeToggle');
    if (btn) { btn.textContent = active ? '切換 3D' : '切換 2D'; btn.setAttribute('aria-pressed', String(active)); btn.title = active ? '而家係 2D 模式，按一下返 3D' : '而家係 3D 模式，按一下轉 2D'; }
    if (hint) {
      if (active) {
        hint.innerHTML = '<div><kbd>W A S D</kbd> / 方向鍵 / 左搖桿移動 <i></i><kbd>Shift</kbd> 快跑</div><div>左鍵點地面自動尋路（同一碰撞，唔穿牆）· 點人物對話 · 點怪物攻擊 · 滾輪縮放</div><span id="state">待機</span>';
      } else {
        hint.innerHTML = origHint;
      }
    }
    refreshBar();
    if (active) { resize(); cancelAnimationFrame(raf); loop(); } else cancelAnimationFrame(raf);
    if (persist) { try { localStorage.setItem('mh.viewMode', active ? '2d' : '3d'); } catch (e) {} }
  }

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
    zoom = Math.max(0.35, Math.min(4.2, zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
  }, { passive: false });
  new ResizeObserver(function () { if (active) resize(); }).observe(stage);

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
    w2s: w2s, s2w: s2w, worldToBg: worldToBg,
    startRoute: startRoute,
    actorAt: actorAt,
    getZoom: function () { return zoom; },
    setZoom: function (z) { zoom = Math.max(0.35, Math.min(4.2, z)); },
    walkSpeed: walkSpeed,
    spritePx: spritePx,
    cycleSkin: function () { skinIdx = (skinIdx + 1) % Math.max(1, ART ? ART.characters.length : 1); try { localStorage.setItem('mh.2dSkin', String(skinIdx)); } catch (e) {} refreshBar(); return skinIdx; },
    cycleBg: function () { bgIdx = (bgIdx + 1) % Math.max(1, ART ? ART.backgrounds.length : 1); try { localStorage.setItem('mh.2dBg', String(bgIdx)); } catch (e) {} refreshBar(); return bgIdx; },
    openDex: openDex,
    getSkin: function () { return skinIdx; },
    getBg: function () { return bgIdx; }
  };
})();
