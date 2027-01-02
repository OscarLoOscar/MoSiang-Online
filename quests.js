/* 可遊玩任務引擎（questscript DSL 驅動）：
   - 數據：MoxiangQuests（238 任務／1,460 子任務／2,199 triggers）
   - 事件：greet() 對話、exchange()／skills.js 擊殺、使用道具
   - 動作：@TALKTONPC / @HUNT / @HUNTALL / @COUNT / @USEITEM / @MAPCHANGE；*STARTSUB / *TAKEQUESTITEM /
     *TAKEITEM / *GIVEQUESTITEM / *ADDCOUNT / *TAKEMONEY / *TAKEEXP / *TAKESEXP / *ENDQUEST /
     *ENDOTHERSUB / *REGENMONSTER / *MAPCHANGE
   - 例：任務 #1「收集蘭州城外石珠」；任務 #24「為江湖新手準備的旅行之一」用 *ENDOTHERSUB 接去任務 #27
   狀態存 localStorage['mh.questState.v1']；獎勵經 wallet.commit 寫入。 */
(function () {
  'use strict';
  var doc = document;
  if (!window.MoxiangQuests || typeof wallet === 'undefined') return;
  var Q = window.MoxiangQuests;
  var KEY = 'mh.questState.v1';
  var state = { active: {}, completed: {} };
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) { var s = JSON.parse(raw); if (s && s.active && s.completed) state = s; }
    if (state.mapId == null) state.mapId = 17;
  } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function toast(msg) {
    var t = doc.getElementById('mhToast');
    if (!t) { t = doc.createElement('div'); t.id = 'mhToast'; (doc.querySelector('#stage') || doc.body).appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2600);
  }
  function log(msg) { var b = doc.getElementById('battle'); if (b) b.textContent = msg; }

  function itemName(id) { var it = Q.item(id); return it ? it.name : ('#' + id); }

  function playerLevel() {
    try { return window.MProg ? MProg.info(wallet.state.xp || 0).level : 1; } catch (e) { return 1; }
  }
  function monsterLevel(kind) {
    try {
      var m = window.MoxiangWorld && MoxiangWorld.monster(kind);
      return m && m.row ? Number(m.row[3] || 1) : 1;
    } catch (e) { return 1; }
  }
  function limitsOk(q, subN) {
    var sub = (q.subquests || []).find(function (x) { return x.n === (subN == null ? 0 : subN); }) || q.subquests[0];
    var limits = (sub && sub.limits) || [];
    for (var i = 0; i < limits.length; i++) {
      var lim = limits[i], a = lim.args || [];
      if (lim.cmd === '&LEVEL') {
        var lv = playerLevel();
        if (lv < Number(a[0] || 1) || lv > Number(a[1] || 999)) return '等級不符（需要 ' + a[0] + '–' + a[1] + '，而家 ' + lv + '）';
      } else if (lim.cmd === '&QUEST') {
        if (!state.completed[Number(a[0])]) return '要先完成任務 #' + a[0];
      } else if (lim.cmd === '&STAGE') {
        var stg = Number(state.stage || 0);
        if (stg < Number(a[0] || 0) || stg > Number(a[1] || 0)) return '階段不符';
      }
    }
    return '';
  }
  function huntKindsOf(qid) {
    var q = Q.get(qid), kinds = [], huntAll = false;
    if (!q) return kinds;
    for (var i = 0; i < q.subquests.length; i++) {
      var trigs = q.subquests[i].triggers || [];
      for (var j = 0; j < trigs.length; j++) {
        var conds = trigs[j].conditions || [];
        for (var k = 0; k < conds.length; k++) {
          if (conds[k].cmd === '@HUNTALL') huntAll = true;
          if (conds[k].cmd === '@HUNT') {
            var kind = Number(conds[k].args[0]);
            if (kind > 0 && kinds.indexOf(kind) === -1) kinds.push(kind);
          }
        }
      }
    }
    if (huntAll) for (var n = 1; n <= 44; n++) if (kinds.indexOf(n) === -1) kinds.push(n);
    return kinds;
  }
  function huntSpot(kind) {
    var x = 186 + (kind % 12) * 2.4, z = 62 + Math.floor(kind / 12) * 2.2;
    if (typeof walls === 'undefined') return { x: x, z: z };
    if (walls.clear(x, z)) return { x: x, z: z };
    for (var r = 0.8; r <= 10; r += 0.8) for (var a = 0; a < 12; a++) {
      var nx = x + Math.cos(a * Math.PI / 6) * r, nz = z + Math.sin(a * Math.PI / 6) * r;
      if (walls.clear(nx, nz)) return { x: nx, z: nz };
    }
    return { x: 194, z: 84 };
  }
  function ensureHunt(qid) {
    if (typeof spawns === 'undefined') return;
    if (window.LZ_MAP && window.LZ_MAP !== 17) return;
    var kinds = huntKindsOf(qid);
    for (var i = 0; i < kinds.length; i++) {
      var kind = kinds[i];
      if (spawns.some(function (m) { return m.kind === kind && !m.questRegen; })) continue;
      var spot = huntSpot(kind);
      var mob = { id: 92000 + kind, kind: kind, x: spot.x, z: spot.z, scale: 1, yaw: 90, monster: true };
      spawns.push(mob);
      try { if (typeof npcs !== 'undefined' && npcs.add) npcs.add(mob); } catch (e) {}
    }
  }
  function accept(id, opts) {
    id = Number(id);
    var q = Q.get(id); if (!q) return false;
    if (state.completed[id]) { toast('任務 #' + id + ' 已完成'); return false; }
    if (state.active[id]) { toast('任務 #' + id + ' 已經進行中'); return false; }
    var blocked = limitsOk(q, 0);
    if (blocked) { toast('任務 #' + id + ' 未能接取：' + blocked); return false; }
    // 初始子任務：如果有 sub 0 但冇 trigger，就由第一個有 trigger 嘅子任務開始（例：任務 1 由 sub 1 搵老鐵匠開始）
    var startSub = 0;
    var first = q.subquests[0];
    if (first && (!first.triggers || !first.triggers.length)) {
      var withTrig = q.subquests.find(function (x) { return x.triggers && x.triggers.length; });
      if (withTrig) startSub = withTrig.n;
    }
    state.active[id] = { id: id, sub: startSub, subs: [startSub], counters: {}, items: {}, fired: [] };
    save();
    try { localStorage.setItem('mh.trackedQuest', String(id)); } catch (e) {}
    if (!opts || !opts.silent) {
      var t = trackerOf(id);
      toast('接取任務 #' + id + '：' + (t ? t.title : ''));
    }
    ensureHunt(id);
    notify();
    return true;
  }
  function abandon(id) { delete state.active[Number(id)]; save(); notify(); }

  // ---------- trigger matching ----------
  function condMatch(cond, evt) {
    var a = cond.args || [];
    switch (cond.cmd) {
      case '@TALKTONPC': return evt.type === 'talk' && String(evt.npcId) === String(a[0]);
      case '@HUNT': return evt.type === 'kill' && (String(a[0]) === '0' || String(a[0]) === String(evt.kind));
      case '@HUNTALL': return evt.type === 'kill';
      case '@USEITEM': return evt.type === 'use' && String(evt.itemId) === String(a[0]);
      case '@DIE': return evt.type === 'die';
      case '@MAPCHANGE':
        if (evt.type !== 'mapchange') return false;
        var want = a[1] != null ? a[1] : a[0];
        return String(want) === '0' || String(want) === String(evt.mapId);
      case '@GAMEENTER': return evt.type === 'gameenter';
      case '@COUNT': return false; // 由 checkCounts 處理
      default: return false;
    }
  }
  function countSatisfied(st, cond) {
    var a = cond.args || [];
    var n = String(a[0]), need = Number(a[1] || 0);
    var have = st.counters[n] || 0;
    if (n === '2' && st.items[121] != null) have = Math.max(have, st.items[121]); // 任務 1 石珠(121) 對應 @COUNT 2 10
    return have >= need;
  }

  var pending = { silver: 0, xp: 0 };
  var pendingMap = 0;

  function bagCount(id) {
    try { return Number((wallet.state.bag || {})[id] || 0); } catch (e) { return 0; }
  }
  function takeBag(id, cnt) {
    if (bagCount(id) < cnt) return false;
    var next = structuredClone(wallet.state);
    next.bag[id] = (next.bag[id] || 0) - cnt;
    if (!next.bag[id]) delete next.bag[id];
    return !wallet.commit(next);
  }
  function triggerReady(tr, st) {
    var acts = tr.actions || [];
    for (var i = 0; i < acts.length; i++) {
      var act = acts[i], a = act.args || [];
      var id = String(a[0] || ''), need = Number(a[1] || 1);
      if (act.cmd === '*TAKEITEM' && bagCount(id) < need) return false;
      if ((act.cmd === '*GIVEQUESTITEM' || act.cmd === '*GIVEITEM') && (st.items[id] || 0) < need) return false;
    }
    return true;
  }
  function startSub(qid, sub, carried) {
    qid = Number(qid); sub = Number(sub);
    if (state.completed[qid]) return false;
    if (!state.active[qid]) state.active[qid] = { id: qid, sub: sub, subs: [sub], counters: {}, items: {}, fired: [] };
    else {
      var cur = state.active[qid];
      cur.subs = cur.subs || [cur.sub];
      if (cur.subs.indexOf(sub) === -1) cur.subs.push(sub);
      cur.sub = sub;
    }
    if (carried) {
      var dst = state.active[qid].items;
      Object.keys(carried).forEach(function (k) { dst[k] = Math.max(dst[k] || 0, carried[k] || 0); });
    }
    ensureHunt(qid);
    return true;
  }

  function execAction(qid, st, act) {
    var a = (act.args || []).map(String);
    switch (act.cmd) {
      case '*STARTSUB':
        if (a.length < 2) return false;
        if (Number(a[0]) === Number(qid) && state.active[qid]) {
          var nextSub = Number(a[1]);
          st.subs = st.subs || [st.sub];
          if (st.subs.indexOf(nextSub) === -1) st.subs.push(nextSub);
          st.sub = nextSub;
          return true;
        }
        return startSub(a[0], a[1], st && st.items);
      case '*ENDSUB':
        st.subs = (st.subs || [st.sub]).filter(function (n) { return n !== st.runSub; });
        if (st.subs.length) st.sub = st.subs[st.subs.length - 1];
        return true;
      case '*ENDQUEST':
        state.completed[qid] = true; delete state.active[qid];
        var q = Q.get(qid);
        toast('完成任務 #' + qid + '：' + (q && q.subquests[0] ? q.subquests[0].title : ''));
        log('完成任務 #' + qid + '！');
        return true;
      case '*ENDOTHERSUB':
        state.endedSubs = state.endedSubs || {};
        state.endedSubs[String(a[0]) + ':' + String(a[1] || 0)] = true;
        return true;
      case '*GIVEQUESTITEM':
      case '*GIVEITEM':
        if (a[0]) st.items[a[0]] = Math.max(0, (st.items[a[0]] || 0) - Number(a[1] || 1));
        return true;
      case '*TAKEITEM': {
        var tid = a[0], tcnt = Number(a[1] || 1), tprob = a[2] != null ? Number(a[2]) : 10000;
        if (tprob > 0 && tprob < 10000 && Math.random() * 10000 >= tprob) return false;
        return takeBag(tid, tcnt);
      }
      case '*TAKEQUESTITEM':
      case '*RANDOMTAKEITEM': {
        var id = a[0], cnt = Number(a[1] || 1), prob = a[2] != null ? Number(a[2]) : 10000;
        if (prob > 0 && prob < 10000 && Math.random() * 10000 >= prob) return false;
        st.items[id] = (st.items[id] || 0) + cnt;
        if (String(id) === '121') st.counters['2'] = st.items[id];
        if (Number(id) === 121) toast('獲得 ' + itemName(id) + ' ×' + cnt + '（' + st.items[id] + '/10）');
        return true;
      }
      case '*ADDCOUNT':
        if (a[0]) st.counters[a[0]] = (st.counters[a[0]] || 0) + Number(a[1] || 1);
        return true;
      case '*ADDCOUNTLEVELGAP': {
        var gap = Math.abs(playerLevel() - monsterLevel(state.lastKillKind || 0));
        var chance = Number(a[1] || 100);
        if (gap < Number(a[2] || 0) || gap > Number(a[3] || 999)) return false;
        if (chance < 100 && Math.random() * 100 >= chance) return false;
        if (a[0]) st.counters[a[0]] = (st.counters[a[0]] || 0) + 1;
        return true;
      }
      case '*TAKEMONEY':
        pending.silver += Number(a[0] || 0); return Number(a[0] || 0) !== 0;
      case '*TAKEMONEYPERCOUNT': {
        var cid = String(a[0] || ''), rate = Number(a[1] || 0);
        var have = st.items[cid] || st.counters[cid] || 0;
        if (!have || !rate) return false;
        pending.silver += have * rate;
        if (st.items[cid]) st.items[cid] = 0;
        return true;
      }
      case '*ENDOTHERQUEST': {
        var oid = Number(a[0]);
        state.completed[oid] = true;
        delete state.active[oid];
        return true;
      }
      case '*SAVELOGINPOINT':
        state.loginMap = Number(a[0] || state.mapId || 17);
        return true;
      case '*REGISTTIME': {
        var typ = Number(a[0] || 0), day = Number(a[1] || 0), hour = Number(a[2] || 0), minute = Number(a[3] || 0);
        var until;
        if (typ === 3) until = Date.now() + Math.max(1, hour * 60 + minute) * 60000;
        else {
          var t = new Date();
          t.setDate(t.getDate() + day);
          t.setHours(hour, minute, 0, 0);
          until = t.getTime();
        }
        state.timers = state.timers || {};
        state.timers[String(qid)] = until;
        return true;
      }
      case '*TAKEEXP':
      case '*TAKESEXP':
        pending.xp += Number(a[0] || 0); return Number(a[0] || 0) !== 0;
      case '*REGENMONSTER': {
        var rid = Number(a[0]);
        if (typeof spawns !== 'undefined') {
          spawns.forEach(function (m) {
            if (m.questRegen === rid) {
              m.regenOn = true;
              try { if (wallet.state.encounters) delete wallet.state.encounters[m.id]; } catch (e) {}
            }
          });
        }
        toast('任務刷怪 #' + rid);
        return true;
      }
      case '*MAPCHANGE':
        pendingMap = Number(a[1] != null ? a[1] : a[0]);
        state.mapId = pendingMap;
        toast('傳送到地圖 #' + pendingMap);
        try { if (window.MPortals && MPortals.loadMap) MPortals.loadMap(pendingMap); } catch (e) {}
        return true;
      case '*CHANGESTAGE':
        state.stage = Number(a[0] || 0);
        return true;
      default:
        return false;
    }
  }

  function runQuest(qid, evt) {
    var q = Q.get(qid); if (!q) return;
    for (var guard = 0; guard < 12; guard++) {
      var st = state.active[qid]; if (!st) return;
      st.subs = st.subs && st.subs.length ? st.subs : [st.sub];
      var changed = false;
      var runList = st.subs.slice();
      for (var s = 0; s < runList.length; s++) {
        st = state.active[qid]; if (!st) return;
        st.runSub = runList[s];
        var sub = q.subquests.find(function (x) { return x.n === st.runSub; });
        if (!sub) continue;
        if (evt) {
          var trigs = sub.triggers || [];
          for (var i = 0; i < trigs.length; i++) {
            var tr = trigs[i];
            var key = st.runSub + ':' + i;
            if (st.fired.indexOf(key) !== -1) continue;
            var conds = tr.conditions || [];
            if (!conds.length) continue;
            if (conds.some(function (c) { return c.cmd === '@COUNT'; })) continue;
            if (!conds.every(function (c) { return condMatch(c, evt); })) continue;
            if (!triggerReady(tr, st)) continue;
            var repeatable = conds.every(function (c) { return c.cmd === '@HUNT' || c.cmd === '@HUNTALL'; });
            if (!repeatable) st.fired.push(key);
            for (var j = 0; j < (tr.actions || []).length; j++) {
              var r = execAction(qid, st, tr.actions[j]);
              if (r === 'end') { save(); notify(); return; }
              if (r) changed = true;
            }
          }
        }
        st = state.active[qid]; if (!st) { save(); notify(); return; }
        sub = q.subquests.find(function (x) { return x.n === runList[s]; });
        if (!sub) continue;
        var trigs2 = sub.triggers || [];
        for (var k = 0; k < trigs2.length; k++) {
          var key2 = runList[s] + ':' + k;
          var tr2 = trigs2[k];
          if (st.fired.indexOf(key2) !== -1) continue;
          var cc = (tr2.conditions || []).filter(function (c) { return c.cmd === '@COUNT'; });
          if (!cc.length) continue;
          if (!cc.every(function (c) { return countSatisfied(st, c); })) continue;
          if (!triggerReady(tr2, st)) continue;
          st.runSub = runList[s];
          st.fired.push(key2);
          for (var m = 0; m < (tr2.actions || []).length; m++) {
            var r2 = execAction(qid, st, tr2.actions[m]);
            if (r2 === 'end') { save(); notify(); return; }
            if (r2) changed = true;
          }
          changed = true;
        }
      }
      evt = null;
      if (!changed) break;
    }
  }

  function flushRewards() {
    if (!pending.silver && !pending.xp) return;
    var next = structuredClone(wallet.state);
    next.silver = Math.max(0, (next.silver || 0) + pending.silver);
    var oldInfo = window.MProg ? MProg.info(next.xp || 0) : null;
    next.xp = Math.max(0, (next.xp || 0) + pending.xp);
    var newInfo = window.MProg ? MProg.info(next.xp) : null;
    var msg = '任務獎勵：' + (pending.silver ? '銀兩 +' + pending.silver + '　' : '') + (pending.xp ? '經驗 +' + pending.xp : '');
    pending.silver = 0; pending.xp = 0;
    var err = wallet.commit(next);
    if (err) { toast(err); return; }
    try { refresh(); } catch (e) {}
    log(msg);
    toast(msg);
    if (oldInfo && newInfo && newInfo.level > oldInfo.level) setTimeout(function () { toast('升級！Lv.' + newInfo.level); log('升級！Lv.' + newInfo.level); }, 2300);
  }

  function process(evt) {
    var ids = Object.keys(state.active);
    for (var i = 0; i < ids.length; i++) runQuest(Number(ids[i]), evt);
    if (pendingMap) {
      var mid = pendingMap; pendingMap = 0;
      ids = Object.keys(state.active);
      for (var j = 0; j < ids.length; j++) runQuest(Number(ids[j]), { type: 'mapchange', mapId: mid });
    }
    flushRewards();
    save(); notify();
  }
  function onTalk(npcId) { process({ type: 'talk', npcId: Number(npcId) }); }
  function onKill(kind) { state.lastKillKind = Number(kind); process({ type: 'kill', kind: Number(kind) }); }
  function onGameEnter() { process({ type: 'gameenter' }); }
  function onUse(itemId) { process({ type: 'use', itemId: Number(itemId) }); }
  function onDie() { process({ type: 'die' }); }
  function onMapChange(mapId) { state.mapId = Number(mapId); process({ type: 'mapchange', mapId: Number(mapId) }); }

  // ---------- 追蹤資料（畀 HUD 用） ----------
  function trackerOf(id) {
    var q = Q.get(Number(id)); if (!q) return null;
    var st = state.active[id];
    if (!st) return null;
    var sub = q.subquests.find(function (x) { return x.n === st.sub; }) || q.subquests[0];
    var progress = '';
    if (Number(id) === 1 && st.sub === 2) progress = '石珠 ' + (st.items[121] || 0) + ' / 10';
    var npcHint = '';
    if (Number(id) === 1) {
      if (st.sub === 0) npcHint = '去搵「無情-刑部」對話接任務（蘭州城）';
      else if (st.sub === 1) npcHint = '去搵「老鐵匠-鐵匠」對話（蘭州城左邊，地圖金點「商」）';
      else if (st.sub === 2) npcHint = '去打東門外怪物（小呆呆／食人花／雙雙／大蝸牛／大呆呆）收集石珠';
      else if (st.sub === 3) npcHint = '返去搵「老鐵匠-鐵匠」交任務領獎';
    } else if (Number(id) === 24) {
      if (st.sub === 0) npcHint = '去搵「香香」對話（蘭州城）';
      else if (st.sub === 1) npcHint = '向袁裁縫買土布頭飾(25000)，再同佢對話交付';
    }
    return {
      id: q.id,
      title: q.subquests[0] ? q.subquests[0].title : ('任務 #' + q.id),
      subN: sub ? sub.n : 0,
      subTitle: sub ? (sub.title || ('子任務 ' + sub.n)) : '',
      desc: sub ? (sub.desc || '') : '',
      progress: progress,
      npcHint: npcHint,
      steps: q.subquests.map(function (x) { return { n: x.n, title: x.title || ('子任務 ' + x.n), done: (st.fired || []).length > 0 && x.n < st.sub }; }),
      state: st
    };
  }
  function currentTracker() {
    var tracked = 0;
    try { tracked = Number(localStorage.getItem('mh.trackedQuest') || 0); } catch (e) {}
    if (tracked && state.active[tracked]) return trackerOf(tracked);
    var first = Object.keys(state.active)[0];
    return first ? trackerOf(Number(first)) : null;
  }
  function statusOf(id) { id = Number(id); if (state.completed[id]) return 'done'; if (state.active[id]) return 'active'; return ''; }
  function setTracked(id) { try { localStorage.setItem('mh.trackedQuest', String(id)); } catch (e) {} notify(); }

  function notify() {
    try { doc.dispatchEvent(new CustomEvent('mh-quest', { detail: { active: Object.keys(state.active), completed: Object.keys(state.completed) } })); } catch (e) {}
  }

  // ---------- 接上現有事件 ----------
  if (typeof window.greet === 'function') {
    var origGreet = window.greet;
    window.greet = function (actor) { origGreet(actor); try { if (actor && !actor.monster) onTalk(actor.id); } catch (e) {} };
  }
  if (typeof window.exchange === 'function') {
    var origExchange = window.exchange;
    window.exchange = function (stateArg, mob, stats, now, random) {
      var res = origExchange(stateArg, mob, stats, now, random);
      try { if (res && res.loot) onKill(mob.kind); } catch (e) {}
      return res;
    };
  }
  if (typeof window.showDeath === 'function') {
    var origDeath = window.showDeath;
    window.showDeath = function () { origDeath(); try { onDie(); } catch (e) {} };
  }

  window.MQuests = {
    accept: accept, abandon: abandon, onTalk: onTalk, onKill: onKill, onUse: onUse, onDie: onDie, onMapChange: onMapChange, onGameEnter: onGameEnter,
    tracker: currentTracker, trackerOf: trackerOf, statusOf: statusOf, setTracked: setTracked,
    state: state, notify: notify
  };

  // 新玩家自動接任務 #1（如未接過亦未完成）
  setTimeout(function () {
    onGameEnter();
    Object.keys(state.active).forEach(function (id) { ensureHunt(Number(id)); });
    if (!Object.keys(state.active).length && !state.completed[1]) accept(1);
  }, 900);
})();
