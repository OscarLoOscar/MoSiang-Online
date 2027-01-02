(function () {
  if (typeof catalog === 'undefined' || !catalog[8000]) return;
  var icon = catalog[8000].icon;
  var extra = [
    { id: 10000, name: '金鐘罩', merchant: 75, buy: 1500, sell: 250 },
    { id: 53159, name: '心怦怦跳箱子', merchant: 235, buy: 100, sell: 1 },
    { id: 53082, name: '麒麟香木袋子(20個)', merchant: 74, buy: 120900, sell: 7726 },
    { id: 53284, name: '彩虹糖果袋', merchant: 79, buy: 1000000, sell: 1 },
    { id: 50606, name: '下級詔書-龍門石窟下卷', merchant: 77, buy: 30001, sell: 232 }
  ];
  extra.forEach(function (it) {
    catalog[it.id] = { id: it.id, name: it.name, merchant: it.merchant, slot: null, buy: it.buy, sell: it.sell, icon: icon, bonus: {} };
  });
  var weapons = window.SCHOOL_WEAPONS || {};
  [['bow', 19000, 680, 34], ['bow', 19050, 5000, 250], ['dart', 21000, 680, 34], ['dart', 21050, 5000, 250]].forEach(function (row) {
    if (catalog[row[1]]) return;
    var pack = weapons[row[0]] && weapons[row[0]].weapons.find(function (w) { return w.id === row[1]; });
    catalog[row[1]] = { id: row[1], name: pack ? pack.name : ('#' + row[1]), merchant: 71, slot: '武器', buy: row[2], sell: row[3], icon: pack ? pack.icon : icon, bonus: { min: 1, max: 2 } };
  });
})();
