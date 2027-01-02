(function () {
  if (typeof catalog === 'undefined' || !catalog[8000]) return;
  var icon = catalog[8000].icon;
  function ensure(id, extra) {
    id = Number(id); if (!id || catalog[id]) return;
    var src = window.MoxiangData && MoxiangData.item(id);
    catalog[id] = Object.assign({ id: id, name: src ? src.n : ('#' + id), merchant: 0, slot: null, buy: src ? src.b || 1 : 1, sell: Math.max(1, src ? src.s || 1 : 1), icon: icon, bonus: {} }, extra || {});
  }
  (window.MALL_ITEMS || []).forEach(function (it) { ensure(it.id, { name: it.name, buy: it.buy, sell: Math.max(1, it.sell), mall: true }); });
  Object.keys(window.MONSTER_INFO || {}).forEach(function (k) { if (MONSTER_INFO[k].drop) ensure(MONSTER_INFO[k].drop); });
  (window.ITEM_MIX || []).forEach(function (r) { ensure(r.to); (r.needs || []).forEach(function (n) { ensure(n[0]); }); });
  (window.PET_LIST || []).forEach(function (p) { if (p.item) ensure(p.item); });
})();
