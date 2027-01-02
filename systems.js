/* Offline bank / pet / party / stall / mix / mall. Data from decoded client tables. */
(function () {
  'use strict';
  if (typeof wallet === 'undefined' || typeof catalog === 'undefined') return;
  var BANK_KEY = 'mh.bank.v1', PET_KEY = 'mh.pet.v1', PARTY_KEY = 'mh.party.v1', STALL_KEY = 'mh.stall.v1';
  function load(key, fallback) { try { return JSON.parse(localStorage.getItem(key) || 'null') || fallback; } catch (e) { return fallback; } }
  function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }
  function toast(msg) {
    var t = document.getElementById('mhToast');
    if (!t) { t = document.createElement('div'); t.id = 'mhToast'; (document.querySelector('#stage') || document.body).appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }
  function ensureItem(id, extra) {
    if (catalog[id]) return catalog[id];
    var src = window.MoxiangData && MoxiangData.item(Number(id));
    catalog[id] = Object.assign({ id: Number(id), name: src ? src.n : ('#' + id), merchant: 0, slot: null, buy: src ? src.b : 1, sell: Math.max(1, src ? src.s : 1), icon: catalog[8000] ? catalog[8000].icon : '', bonus: {} }, extra || {});
    return catalog[id];
  }
  (window.MALL_ITEMS || []).forEach(function (it) { ensureItem(it.id, { name: it.name, buy: it.buy, sell: Math.max(1, it.sell), merchant: 0, mall: true }); });
  Object.keys(window.MONSTER_INFO || {}).forEach(function (k) {
    var drop = MONSTER_INFO[k].drop; if (drop) ensureItem(drop);
  });
  (window.ITEM_MIX || []).forEach(function (r) { ensureItem(r.to); (r.needs || []).forEach(function (n) { ensureItem(n[0]); }); });

  var bank = load(BANK_KEY, {});
  var pet = load(PET_KEY, null);
  var party = load(PARTY_KEY, { name: '', members: [] });
  var stall = load(STALL_KEY, { open: false, lots: [] });

  function bankPut(id, n) {
    id = Number(id); n = n || 1;
    var next = structuredClone(wallet.state);
    if ((next.bag[id] || 0) < n) return '揹包數量不足';
    if (next.gear && Object.values(next.gear).indexOf(id) !== -1 && next.bag[id] === n) return '請先卸下裝備';
    if (next.bag[id] === n) delete next.bag[id]; else next.bag[id] -= n;
    var err = wallet.commit(next); if (err) return err;
    bank[id] = (bank[id] || 0) + n; save(BANK_KEY, bank); return '';
  }
  function bankTake(id, n) {
    id = Number(id); n = n || 1;
    if ((bank[id] || 0) < n) return '錢莊冇呢件物品';
    var next = structuredClone(wallet.state);
    next.bag[id] = (next.bag[id] || 0) + n;
    var err = wallet.commit(next); if (err) return err;
    if (bank[id] === n) delete bank[id]; else bank[id] -= n;
    save(BANK_KEY, bank); return '';
  }
  function openBank() {
    var ids = Object.keys(wallet.state.bag);
    var msg = '錢莊庫存：' + (Object.keys(bank).map(function (id) { return (catalog[id] ? catalog[id].name : id) + '×' + bank[id]; }).join('、') || '空');
    var pick = ids[0];
    if (!pick && !Object.keys(bank).length) { toast('揹包同錢莊都係空'); return; }
    if (pick) { var err = bankPut(pick, 1); toast(err || ('存入 ' + catalog[pick].name + '。' + msg)); }
    else {
      var bid = Object.keys(bank)[0];
      var err2 = bankTake(bid, 1); toast(err2 || ('取出 ' + (catalog[bid] ? catalog[bid].name : bid)));
    }
  }
  function summonPet(id) {
    var spec = (window.PET_LIST || []).find(function (p) { return p.id === Number(id); }) || (window.PET_LIST || [])[0];
    if (!spec) { toast('冇寵物資料'); return; }
    pet = { id: spec.id, name: spec.name, x: player.position.x + 1.2, z: player.position.z };
    save(PET_KEY, pet); toast('召喚寵物「' + spec.name + '」');
  }
  function tickPet() {
    if (!pet || typeof player === 'undefined') return;
    pet.x += (player.position.x - 1.1 - pet.x) * 0.08;
    pet.z += (player.position.z - 1.1 - pet.z) * 0.08;
  }
  function makeParty() {
    party = { name: '蘭州小隊', members: ['你'] };
    save(PARTY_KEY, party); toast('已建立隊伍「蘭州小隊」（離線單人）');
  }
  function openStall() {
    stall.open = true; save(STALL_KEY, stall); toast('已擺攤。其他玩家未接入，攤位只作展示。');
  }
  function mixOnce(recipe) {
    var next = structuredClone(wallet.state);
    if (next.silver < recipe.cost) return '銀兩不足';
    for (var i = 0; i < recipe.needs.length; i++) {
      var id = recipe.needs[i][0], n = recipe.needs[i][1];
      if ((next.bag[id] || 0) < n) return '材料不足：' + (catalog[id] ? catalog[id].name : id);
    }
    next.silver -= recipe.cost;
    recipe.needs.forEach(function (pair) {
      if (next.bag[pair[0]] === pair[1]) delete next.bag[pair[0]]; else next.bag[pair[0]] -= pair[1];
    });
    ensureItem(recipe.to);
    next.bag[recipe.to] = (next.bag[recipe.to] || 0) + 1;
    return wallet.commit(next) || ('合成 ' + catalog[recipe.to].name);
  }
  function mixFromBag() {
    var recipes = window.ITEM_MIX || [];
    for (var i = 0; i < recipes.length; i++) {
      var r = recipes[i], ok = wallet.state.silver >= r.cost;
      for (var j = 0; ok && j < r.needs.length; j++) if ((wallet.state.bag[r.needs[j][0]] || 0) < r.needs[j][1]) ok = false;
      if (ok) { var msg = mixOnce(r); toast(msg); try { refresh(); } catch (e) {} return; }
    }
    toast('揹包材料未夠合成。可先買肉包／蘭花，老鐵匠可合成蒸餃／何首烏。');
  }
  function buyMall(id) {
    var item = catalog[id]; if (!item || !item.mall) return '商城冇呢件';
    var next = structuredClone(wallet.state);
    if (next.silver < item.buy) return '銀兩不足';
    next.silver -= item.buy; next.bag[id] = (next.bag[id] || 0) + 1;
    return wallet.commit(next);
  }

  window.MSys = {
    bank: bank, pet: function () { return pet; }, party: function () { return party; }, stall: function () { return stall; },
    openBank: openBank, bankPut: bankPut, bankTake: bankTake,
    summonPet: summonPet, tickPet: tickPet,
    makeParty: makeParty, openStall: openStall,
    mixFromBag: mixFromBag, mixOnce: mixOnce, buyMall: buyMall, ensureItem: ensureItem
  };
})();
