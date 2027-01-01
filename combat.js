// Provisional walkable locations beyond the east gate. One persistent record per spawn.
const spawns=[[186,76],[194,84],[205,72],[208,91],[221,80]].map(([x,z],i)=>({
 id:90001+i,kind:i+1,x,z,scale:1,yaw:90,monster:true
}));
function health(state,mob,now){
 const rec=state.encounters[mob.id];
 return !rec||rec.until&&rec.until<=now?beasts[mob.kind].hp:rec.hp;
}
function exchange(state,mob,stats,now,random=Math.random){
 const spec=beasts[mob.kind],hp=health(state,mob,now);
 if(!state.hp||!hp)return null;
 const roll=(a,b)=>a+Math.floor(random()*(b-a+1));
 const hit=Math.min(hp,roll(stats.min,stats.max)+Math.floor(stats.strength/5));
 const taken=hit===hp?0:Math.min(state.hp,Math.max(1,roll(spec.low,spec.high)-Math.floor(stats.defense/2)));
 state.hp-=taken;
 const rec=state.encounters[mob.id]={hp:hp-hit};
 if(rec.hp)return {hit,taken};
 rec.until=now+30000;
 const loot=roll(0,1)?8000:8007;
 state.bag[loot]=(state.bag[loot]||0)+1;
 state.xp+=spec.xp;state.silver+=spec.coins;
 return {hit,taken,loot};
}
let enemy=null,elapsed=0,struck=false;
function engage(mob){
 if(!health(wallet.state,mob,Date.now()))return;
 cancelRoute();enemy=mob;elapsed=0;struck=false;
}
function fight(dt){
 if(!enemy)return false;
 const mob=enemy,spec=beasts[mob.kind],s=wallet.state;
 const dx=mob.x-player.position.x,dz=mob.z-player.position.z;
 if(Math.hypot(dx,dz)>2.05||!visible(walls,player.position,mob)){cancelRoute();return false;}
 player.rotation.y=Math.atan2(-dx,-dz);
 mob.group.rotation.y=Math.atan2(dx,dz);
 elapsed+=dt;
 if(elapsed>=.5&&!struck){
  struck=true;
  const next=structuredClone(s);
  const result=exchange(next,mob,wallet.stats(s.gear),Date.now());
  if(!result){cancelRoute();return false;}
  const error=wallet.commit(next);
  if(error){notice.textContent=error;cancelRoute();return false;}
  refresh();
  mob.since=performance.now();
  mob.motion=result.loot?'die':'hurt';
  const log=document.querySelector('#battle');
  log.textContent=result.loot?
   '擊敗 '+spec.name+'　經驗 +'+spec.xp+'　銀兩 +'+spec.coins+'　拾取 '+catalog[result.loot].name:
   spec.name+' −'+result.hit+'　自身 HP −'+result.taken;
  if(result.loot||!s.hp){
   cancelRoute();
   if(!s.hp)showDeath();
   return false;
  }
 }
 if(elapsed>=1.1){elapsed-=1.1;struck=false;}
 return true;
}
function showDeath(){
 keys.clear();cancelRoute();
 const dialog=document.querySelector('#fallen');
 dialog.oncancel=e=>e.preventDefault();
 dialog.querySelector('button').onclick=()=>{
  const next=structuredClone(wallet.state);
  next.hp=wallet.stats(next.gear).hp;
  const error=wallet.commit(next);
  if(error){dialog.querySelector('p').textContent=error;return;}
  dialog.close();reset();refresh();canvas.focus();
 };
 dialog.showModal();
}
