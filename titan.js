/* Offline Titan recall. Data from titanlist / titanrule / titanspellcostpermap. */
(function () {
  'use strict';
  if (typeof wallet === 'undefined') return;
  var KEY = 'mh.titan.v1';
  var titan = null;
  try { titan = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { titan = null; }
  function save() {
    try {
      if (!titan) { localStorage.removeItem(KEY); return; }
      localStorage.setItem(KEY, JSON.stringify({ id: titan.id, kind: titan.kind, model: titan.model, fuel: titan.fuel, until: titan.until, x: titan.x, z: titan.z }));
    } catch (e) {}
  }
  function toast(msg) {
    var t = document.getElementById('mhToast');
    if (!t) { t = document.createElement('div'); t.id = 'mhToast'; (document.querySelector('#stage') || document.body).appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }
  function specOf(id) {
    return (window.TITAN_LIST || []).find(function (x) { return x.id === Number(id); }) || (window.TITAN_LIST || [])[0];
  }
  function spellCost() {
    var map = Number(window.LZ_MAP || 17);
    var table = window.TITAN_SPELL || {};
    return table[map] != null ? table[map] : 550;
  }
  function maintainMs() {
    return (window.TITAN_RULE && TITAN_RULE.TITAN_MAINTAIN_TIME) || 600000;
  }
  function recall(id) {
    var spec = specOf(id || 1);
    if (!spec) { toast('冇泰坦資料'); return '冇泰坦資料'; }
    var cost = spellCost();
    if (wallet.state.silver < cost) { toast('銀兩不足，召喚泰坦需要 ' + cost + ' 兩'); return '銀兩不足'; }
    var next = structuredClone(wallet.state);
    next.silver -= cost;
    var err = wallet.commit(next); if (err) { toast(err); return err; }
    var px = (typeof player !== 'undefined' && player.position) ? player.position.x : 94;
    var pz = (typeof player !== 'undefined' && player.position) ? player.position.z : 84;
    titan = { id: spec.id, kind: spec.kind, model: spec.model, fuel: 100, until: Date.now() + maintainMs(), x: px + 1.6, z: pz };
    save();
    try { refresh(); } catch (e) {}
    toast('召喚泰坦 ' + spec.kind + '，燃料 100，消耗 ' + cost + ' 兩');
    return '';
  }
  function dismiss() {
    if (!titan) return;
    if (titan.mesh && typeof scene !== 'undefined') scene.remove(titan.mesh);
    titan = null; save(); toast('泰坦已收回');
  }
  function tick(dt) {
    if (!titan || typeof player === 'undefined') return;
    if (Date.now() >= titan.until || titan.fuel <= 0) {
      if (titan.mesh && typeof scene !== 'undefined') scene.remove(titan.mesh);
      titan = null; save(); toast('泰坦燃料耗盡'); return;
    }
    titan.fuel = Math.max(0, 100 * (titan.until - Date.now()) / maintainMs());
    titan.x += (player.position.x - 1.6 - titan.x) * 0.08;
    titan.z += (player.position.z - 1.6 - titan.z) * 0.08;
    if (titan.mesh) {
      titan.mesh.position.x = titan.x;
      titan.mesh.position.z = titan.z;
      if (typeof elevation === 'function') titan.mesh.position.y = elevation(titan.x, titan.z);
    } else if (typeof scene !== 'undefined' && typeof THREE !== 'undefined') {
      var mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.8, 10), new THREE.MeshLambertMaterial({ color: 0x6a7f99 }));
      mesh.position.set(titan.x, (typeof elevation === 'function' ? elevation(titan.x, titan.z) : 0) + 0.9, titan.z);
      scene.add(mesh);
      titan.mesh = mesh;
    }
  }
  window.MTitan = {
    state: function () { return titan; },
    recall: recall,
    dismiss: dismiss,
    tick: tick,
    spellCost: spellCost
  };
})();
