/* 可遊玩任務引擎（questscript DSL 驅動）：
   - 數據：MoxiangQuests（238 任務／1,460 子任務／2,199 triggers）
   - 事件：greet() 對話、exchange()／skills.js 擊殺、使用道具
   - 動作：@TALKTONPC / @HUNT / @HUNTALL / @COUNT / @USEITEM；*STARTSUB / *TAKEQUESTITEM /
     *GIVEQUESTITEM / *ADDCOUNT / *TAKEMONEY / *TAKEEXP / *TAKESEXP / *ENDQUEST
   - 例：任務 #1「收集蘭州城外石珠」：接取 → 搵老鐵匠(71) → 打怪儲 10 粒石珠(121) → 返去交任拎 7000 兩＋60 經驗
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

  function accept(id, opts) {
    id = Number(id);
    var q = Q.get(id); if (!q) return false;
    if (state.completed[id]) { toast('任務 #' + id + ' 已完成'); return false; }
    if (state.active[id]) { toast('任務 #' + id + ' 已經進行中'); return false; }
    // 初始子任務：如果有 sub 0 但冇 trigger，就由第一個有 trigger 嘅子任務開始（例：任務 1 由 sub 1 搵老鐵匠開始）
    var startSub = 0;
    var first = q.subquests[0];
    if (first && (!first.triggers || !first.triggers.length)) {
      var withTrig = q.subquests.find(function (x) { return x.triggers && x.triggers.length; });
      if (withTrig) startSub = withTrig.n;
    }
    state.active[id] = { id: id, sub: startSub, counters: {}, items: {}, fired: [] };
    save();
    try { localStorage.setItem('mh.trackedQuest', String(id)); } catch (e) {}
    if (!opts || !opts.silent) {
      var t = trackerOf(id);
      toast('接取任務 #' + id + '：' + (t ? t.title : ''));
    }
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
      case '@MAPCHANGE': return evt.type === 'mapchange';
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

  function execAction(qid, st, act) {
    var a = (act.args || []).map(String);
    switch (act.cmd) {
      case '*STARTSUB':
        if (a.length >= 2 && Number(a[0]) === Number(qid)) { st.sub = Number(a[1]); return true; }
        return false;
      case '*ENDSUB': return false;
      case '*ENDQUEST':
        state.completed[qid] = true; delete state.active[qid];
        var q = Q.get(qid);
        toast('完成任務 #' + qid + '：' + (q && q.subquests[0] ? q.subquests[0].title : ''));
        log('完成任務 #' + qid + '！');
        return 'end';
      case '*GIVEQUESTITEM':
      case '*GIVEITEM':
        if (a[0]) st.items[a[0]] = Math.max(0, (st.items[a[0]] || 0) - Number(a[1] || 1));
        return true;
      case '*TAKEQUESTITEM':
      case '*TAKEITEM':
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
      case '*TAKEMONEY':
        pending.silver += Number(a[0] || 0); return Number(a[0] || 0) !== 0;
      case '*TAKEEXP':
      case '*TAKESEXP':
        pending.xp += Number(a[0] || 0); return Number(a[0] || 0) !== 0;
      default:
        return false; // *MAPCHANGE / *REGENMONSTER / *ENDOTHERSUB / *ADDCOUNTLEVELGAP … 未實作
    }
  }

  function runQuest(qid, evt) {
    var q = Q.get(qid); if (!q) return;
    for (var guard = 0; guard < 12; guard++) {
      var st = state.active[qid]; if (!st) return;
      var sub = q.subquests.find(function (x) { return x.n === st.sub; });
      if (!sub) return;
      var changed = false;
      // 一般事件 trigger
      if (evt) {
        var trigs = sub.triggers || [];
        for (var i = 0; i < trigs.length; i++) {
          var tr = trigs[i];
          var key = st.sub + ':' + i;
          if (st.fired.indexOf(key) !== -1) continue;
          var conds = tr.conditions || [];
          if (!conds.length) continue;
          if (conds.some(function (c) { return c.cmd === '@COUNT'; })) continue;
          if (!conds.every(function (c) { return condMatch(c, evt); })) continue;
          var repeatable = conds.every(function (c) { return c.cmd === '@HUNT' || c.cmd === '@HUNTALL'; });
          if (!repeatable) st.fired.push(key);
          for (var j = 0; j < (tr.actions || []).length; j++) {
            var r = execAction(qid, st, tr.actions[j]);
            if (r === 'end') { save(); notify(); return; }
            if (r) changed = true;
          }
        }
      }
      // @COUNT triggers（每輪都檢查）
      var st2 = state.active[qid]; if (!st2) { save(); notify(); return; }
      sub = q.subquests.find(function (x) { return x.n === st2.sub; });
      if (!sub) { save(); notify(); return; }
      var trigs2 = sub.triggers || [];
      for (var k = 0; k < trigs2.length; k++) {
        var key2 = st2.sub + ':' + k;
        var tr2 = trigs2[k];
        if (st2.fired.indexOf(key2) !== -1) continue;
        var cc = (tr2.conditions || []).filter(function (c) { return c.cmd === '@COUNT'; });
        if (!cc.length) continue;
        if (!cc.every(function (c) { return countSatisfied(st2, c); })) continue;
        st2.fired.push(key2);
        for (var m = 0; m < (tr2.actions || []).length; m++) {
          var r2 = execAction(qid, st2, tr2.actions[m]);
          if (r2 === 'end') { save(); notify(); return; }
          if (r2) changed = true;
        }
        changed = true;
      }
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
    flushRewards();
    save(); notify();
  }
  function onTalk(npcId) { process({ type: 'talk', npcId: Number(npcId) }); }
  function onKill(kind) { process({ type: 'kill', kind: Number(kind) }); }
  function onUse(itemId) { process({ type: 'use', itemId: Number(itemId) }); }
  function onDie() { process({ type: 'die' }); }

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
    accept: accept, abandon: abandon, onTalk: onTalk, onKill: onKill, onUse: onUse, onDie: onDie,
    tracker: currentTracker, trackerOf: trackerOf, statusOf: statusOf, setTracked: setTracked,
    state: state, notify: notify
  };

  // 新玩家自動接任務 #1（如未接過亦未完成）
  setTimeout(function () {
    if (!Object.keys(state.active).length && !state.completed[1]) accept(1);
  }, 900);
})();
