/* 傳送點（mapchange.bin 資料，蘭州 map 17 共 32 個）接入 3D／2D：
   - 3D：地面青色光圈＋光柱；2D：由 mode2d.js 讀 window.MPortals.list 畫菱形
   - 行近傳送點會提示目的地；MoxiangWorld overlay 世界頁有「傳送到此」掣
   - travel(id)：蘭州地圖快速移動到該傳送點位置（其他地圖 3D 場景未載入，只顯示目的地資訊） */
(function () {
  'use strict';
  var doc = document;
  if (!window.MoxiangWorld || typeof player === 'undefined') return;
  var W = window.MoxiangWorld;
  var list = W.portalsFrom(Number(window.LZ_MAP || 17)).map(function (p) {
    return { id: p.id, to: p.to_map, toId: p.to_map_id, x: p.from_xy[0] * 0.012, z: p.from_xy[1] * 0.012, sx: p.from_xy[0], sz: p.from_xy[1], toX: p.to_xy[0] * 0.012, toZ: p.to_xy[1] * 0.012 };
  });
  // 若座標落在牆內，搵最近可行格
  if (typeof walls !== 'undefined') {
    list.forEach(function (p) {
      if (walls.clear(p.x, p.z)) return;
      for (var r = 0.6; r <= 6; r += 0.6) {
        for (var a = 0; a < 12; a++) {
          var x = p.x + Math.cos(a * Math.PI / 6) * r, z = p.z + Math.sin(a * Math.PI / 6) * r;
          if (walls.clear(x, z)) { p.x = x; p.z = z; p.adjusted = true; return; }
        }
      }
    });
  }

  // 3D 標記
  try {
    if (typeof scene !== 'undefined' && typeof THREE !== 'undefined') {
      list.forEach(function (p) {
        var y = (typeof elevation === 'function' ? elevation(p.x, p.z) : 0) + 0.04;
        var ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.82, 28), new THREE.MeshBasicMaterial({ color: 0x62d8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
        ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, y, p.z); scene.add(ring);
        var core = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), new THREE.MeshBasicMaterial({ color: 0xbff1ff, side: THREE.DoubleSide, transparent: true, opacity: 0.65 }));
        core.rotation.x = -Math.PI / 2; core.position.set(p.x, y + 0.01, p.z); scene.add(core);
        var pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0x62d8ff, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }));
        pillar.position.set(p.x, y + 1.2, p.z); scene.add(pillar);
      });
    }
  } catch (e) {}

  function toast(msg) {
    var t = doc.getElementById('mhToast');
    if (!t) { t = doc.createElement('div'); t.id = 'mhToast'; (doc.querySelector('#stage') || doc.body).appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }
  function log(msg) { var b = doc.getElementById('battle'); if (b) b.textContent = msg; }

  function travel(id) {
    var p = list.find(function (x) { return x.id === Number(id); });
    if (!p) { toast('搵唔到傳送點'); return false; }
    if (!walls.clear(p.x, p.z)) { toast('傳送點位置被阻'); return false; }
    try { cancelRoute(); } catch (e) {}
    player.position.x = p.x; player.position.z = p.z; player.position.y = (typeof elevation === 'function' ? elevation(p.x, p.z) : 0);
    toast('已傳送到傳送點 #' + p.id + ' → ' + p.to + '（地圖 #' + p.toId + '）');
    try { if (window.MQuests && MQuests.onMapChange) MQuests.onMapChange(p.toId); } catch (e) {}
    loadMap(p.toId, p);
    return true;
  }
  function loadMap(mapId, portal) {
    mapId = Number(mapId);
    var here = Number(window.LZ_MAP || 17);
    if (mapId === here) return false;
    var baked = (window.LZ_MAPS || [17]).indexOf(mapId) !== -1;
    if (!baked) {
      log('傳送點目的地 ' + (portal && portal.to || '') + '（地圖 #' + mapId + '）未烘 3D');
      return false;
    }
    var x = portal && portal.toX != null ? portal.toX : 94;
    var z = portal && portal.toZ != null ? portal.toZ : 84;
    location.href = 'index.html?v=lz6&map=' + mapId + '&x=' + x + '&z=' + z;
    return true;
  }
  function near() {
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (Math.hypot(p.x - player.position.x, p.z - player.position.z) < 2.2) return p;
    }
    return null;
  }
  window.MPortals = { list: list, travel: travel, near: near, loadMap: loadMap };

  // overlay「世界」頁嘅「傳送到此」掣
  doc.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-travel]');
    if (b) { e.preventDefault(); travel(Number(b.getAttribute('data-travel'))); }
  });

  // 行近傳送點提示（每次進入範圍一次）
  var lastNear = null;
  setInterval(function () {
    try {
      var p = near();
      if (p && p !== lastNear) toast('傳送點 #' + p.id + ' → ' + p.to + '（地圖 #' + p.toId + ((window.LZ_MAPS||[]).indexOf(p.toId)!==-1?'，可傳送到此':'，3D 未烘') + '）');
      lastNear = p;
    } catch (e) {}
  }, 350);
})();
