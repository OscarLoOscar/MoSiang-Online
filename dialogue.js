/* 原版 NPC 多頁分支對話（npc_script #PAGE / #DIALOGUE / #HYPERLINK + npc_msg）
   取代原本只播兩段 actor.text 嘅簡單對話：
   - 每個 NPC 由 page 1 開始，每頁顯示原版文字＋可點選項（返回／繼續／告辭／話題）
   - 加埋遊戲功能選項：商人【交易】、張保【演武場修練】、戴震【武功一覽】、任務狀態提示＋任務日誌
   - 對話開啟時自動觸發 MQuests.onTalk(actor.id)（任務 #1：搵無情 → 老鐵匠…） */
(function () {
  'use strict';
  var doc = document;
  var D = window.NPC_DIALOGUE;
  var talk = doc.querySelector('#talk');
  if (!D || !talk || typeof cancelRoute !== 'function') return;
  var strong = talk.querySelector('strong'), pEl = talk.querySelector('p');
  var oldMore = talk.querySelector('#more'), oldTrade = talk.querySelector('#trade');
  if (oldMore) oldMore.hidden = true;
  if (oldTrade) oldTrade.hidden = true;
  var opts = doc.createElement('div'); opts.className = 'mh-npc-opts'; talk.appendChild(opts);
  var actor = null, pageNo = 1;

  function clean(s) { return String(s == null ? '' : s).replace(/\$[cC][sSeE]/g, '').replace(/\$[A-Za-z]+/g, '').trim(); }
  function toast(msg) {
    var t = doc.getElementById('mhToast');
    if (t) { t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2400); }
  }
  function closeTalk() { talk.hidden = true; actor = null; if (typeof canvas !== 'undefined' && canvas.focus) canvas.focus(); }
  talk.querySelector('#bye').onclick = closeTalk;

  function pageOf(data, n) { return data && data.pages && data.pages[String(n)] ? data.pages[String(n)] : null; }

  function render() {
    if (!actor) return;
    strong.textContent = actor.name;
    var data = D[String(actor.id)];
    var page = pageOf(data, pageNo);
    var text = page ? clean(page.d) : '';
    pEl.textContent = text || ((page && page.l && page.l.length) ? '（請選擇）' : '（呢位 NPC 暫時冇對白資料）');
    opts.innerHTML = '';

    // 原版頁面選項
    // t=0/5：跳去 target 頁；t=2：功能鍵（交易／組合／轉換武功…）；t=3：任務目錄；t=4：任務動態話題（冇對應頁就略過）
    var links = (page && page.l) || [];
    links.forEach(function (lk) {
      var t = lk.t, target = lk.p;
      var label = clean(lk.label);
      if (t === 2) {
        var b2 = doc.createElement('button');
        b2.type = 'button'; b2.className = 'mh-npc-opt extra'; b2.textContent = '【' + (label || '功能') + '】';
        b2.onclick = function () {
          if (label.indexOf('交易') !== -1 && typeof openShop === 'function') {
            talk.hidden = true; openShop(actor);
          } else {
            toast('「' + label + '」離線 demo 未開放');
          }
        };
        opts.appendChild(b2);
        return;
      }
      if (t === 3) {
        var b3 = doc.createElement('button');
        b3.type = 'button'; b3.className = 'mh-npc-opt extra'; b3.textContent = '【' + (label || '任務目錄') + '】';
        b3.onclick = function () {
          if (window.MHud && MHud.openQuestLog) { talk.hidden = true; MHud.openQuestLog(); }
          else closeTalk();
        };
        opts.appendChild(b3);
        return;
      }
      var exists = (target === 0 ? pageOf(data, 1) : pageOf(data, target));
      if (!exists) return; // t=4 任務動態話題 或 無目標頁
      var text = label || (t === 4 ? '' : (target === 0 ? '返回' : '繼續 →'));
      if (!text) return;
      var b = doc.createElement('button');
      b.type = 'button'; b.className = 'mh-npc-opt'; b.textContent = text;
      b.onclick = function () {
        var to = target === 0 ? 1 : target;
        if (pageOf(data, to)) { pageNo = to; render(); }
      };
      opts.appendChild(b);
    });

    // 遊戲功能選項
    var extras = [];
    var isMerchant = typeof catalog !== 'undefined' && Object.keys(catalog).some(function (id) { return catalog[id].merchant === actor.id; });
    if (isMerchant) extras.push(['【交易】買賣物品', function () { talk.hidden = true; if (typeof openShop === 'function') openShop(actor); }]);
    if (actor.id === 270 && window.MSkills) extras.push(['【演武場】修練武功／武功展示', function () { closeTalk(); MSkills.openShowcase(MSkills.activeSchool()); }]);
    if (actor.id === 270 && window.MTitan) extras.push(['【泰坦】召喚／收回', function () { if (MTitan.state()) MTitan.dismiss(); else MTitan.recall(1); }]);
    if (actor.id === 75 && window.MSkills) extras.push(['【武功祕笈】睇全部武功一覽', function () { closeTalk(); MSkills.openShowcase('sword'); }]);
    if (actor.id === 79 && window.MSys) extras.push(['【錢莊】存放／取出物品', function () { MSys.openBank(); }]);
    if (actor.id === 235 && window.MSys) extras.push(['【寵物】召喚寵物', function () { MSys.summonPet(1); }]);
    if (actor.id === 71 && window.MSys) extras.push(['【合成】用揹包材料合成', function () { MSys.mixFromBag(); }]);
    extras.push(['【擺攤】開設攤位', function () { if (window.MSys) MSys.openStall(); }]);
    if (window.MQuests && window.MHud && MHud.openQuestLog) extras.push(['【任務日誌】睇任務／接取', function () { talk.hidden = true; MHud.openQuestLog(); }]);
    extras.forEach(function (ex) {
      var b = doc.createElement('button');
      b.type = 'button'; b.className = 'mh-npc-opt extra'; b.textContent = ex[0];
      b.onclick = ex[1];
      opts.appendChild(b);
    });

    // 任務狀態提示行
    if (window.MQuests) {
      var tr = MQuests.tracker();
      if (tr && (actor.id === 77 || actor.id === 71 || actor.id === 270 || actor.id === 75)) {
        var info = doc.createElement('div');
        info.className = 'mh-npc-questinfo';
        info.textContent = '任務 #' + tr.id + '：' + tr.subTitle + (tr.progress ? '（' + tr.progress + '）' : '') + (tr.npcHint ? ' — ' + tr.npcHint : '');
        opts.appendChild(info);
      } else if (window.MQuests && actor.id === 77 && MQuests.state.completed[1]) {
        var done = doc.createElement('div'); done.className = 'mh-npc-questinfo';
        done.textContent = '任務 #1「收集蘭州城外石珠」已完成'; opts.appendChild(done);
      }
    }
  }

  function openDialog(a) {
    actor = a; pageNo = 1;
    var beforeSub = null;
    try { var t0 = window.MQuests && MQuests.tracker(); beforeSub = t0 ? t0.subN : null; } catch (e) {}
    if (window.MQuests && MQuests.onTalk) { try { MQuests.onTalk(a.id); } catch (e) {} }
    try {
      var t1 = window.MQuests && MQuests.tracker();
      if (t1 && beforeSub !== null && t1.subN !== beforeSub) toast('任務更新：' + t1.subTitle + (t1.progress ? '（' + t1.progress + '）' : ''));
    } catch (e) {}
    render();
    talk.hidden = false;
  }

  window.greet = function (a) {
    if (!a) return;
    cancelRoute();
    try { player.rotation.y = Math.atan2(player.position.x - a.x, player.position.z - a.z); } catch (e) {}
    if (a.warp && window.MPortals && MPortals.travel) { MPortals.travel(a.id); return; }
    openDialog(a);
  };
  // 對外 API（測試／其他模組）
  window.MDialogue = {
    open: function (actorId) {
      var a = null;
      try { for (var i = 0; i < npcs.meshes.length; i++) { var ac = npcs.meshes[i].userData && npcs.meshes[i].userData.actor; if (ac && ac.id === Number(actorId)) { a = ac; break; } } } catch (e) {}
      if (a) window.greet(a); return a;
    },
    goto: function (n) { if (pageOf(D[String(actor && actor.id)], n)) { pageNo = Number(n); render(); return true; } return false; },
    page: function () { return pageNo; },
    currentText: function () { return pEl.textContent; },
    options: function () { return Array.prototype.map.call(opts.querySelectorAll('.mh-npc-opt'), function (b) { return b.textContent; }); },
    clickOption: function (idx) { var b = opts.querySelectorAll('.mh-npc-opt')[idx]; if (b) { b.click(); return true; } return false; },
    close: closeTalk,
    pages: function (id) { return Object.keys((D[String(id)] || { pages: {} }).pages); }
  };
})();
