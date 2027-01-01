// Provisional walkable locations beyond the east gate. One persistent record per spawn.
const spawns=[[186,76],[194,84],[205,72],[208,91],[221,80]].map(([x,z],i)=>({
 id:90001+i,kind:i+1,x,z,scale:1,yaw:90,monster:true
}));
const QUEST_REGEN={1:163,2:162,3:164,4:165,5:179,6:180,7:179,8:180,9:399,10:399,11:399,12:400,13:400,14:400,15:400,16:400};
for(const [rid,kind] of Object.entries(QUEST_REGEN)){
 spawns.push({id:91000+Number(rid),kind:Number(kind),x:188+Number(rid)*1.4,z:70,scale:1,yaw:90,monster:true,questRegen:Number(rid),regenOn:false});
}
function monsterInfo(kind){return (typeof MONSTER_INFO!=='undefined'&&MONSTER_INFO[kind])||(typeof window!=='undefined'&&window.MONSTER_INFO&&window.MONSTER_INFO[kind])||null;}
function beastOf(mob){
 const baked=typeof beasts!=='undefined'?(beasts[mob.kind]||null):null;
 const info=monsterInfo(mob.kind);
 if(baked&&info)return Object.assign({},baked,{xp:info.xp,low:info.low,high:info.high,coins:info.coinsMin,hp:info.hp,name:baked.name||info.name});
 return baked||info||(typeof beasts!=='undefined'?beasts[1]:{hp:53,xp:14,low:11,high:14,coins:21,name:'小呆呆'});
}
function health(state,mob,now){
 if(mob.questRegen&&!mob.regenOn)return 0;
 const rec=state.encounters[mob.id];
 return !rec||rec.until&&rec.until<=now?beastOf(mob).hp:rec.hp;
}
function rollLoot(mob,random=Math.random){
 const info=monsterInfo(mob.kind);
 if(!info||!info.drop)return 0;
 if(info.dropRate>0&&info.dropRate<10000&&random()*10000>=info.dropRate)return 0;
 return info.drop;
}
function rollCoins(mob,random=Math.random){
 const info=monsterInfo(mob.kind),spec=beastOf(mob);
 const a=info?info.coinsMin:spec.coins,b=info?Math.max(info.coinsMin,info.coinsMax):spec.coins;
 return a+Math.floor(random()*(b-a+1));
}
function exchange(state,mob,stats,now,random=Math.random){
 const spec=beastOf(mob),hp=health(state,mob,now);
 if(!state.hp||!hp)return null;
 const roll=(a,b)=>a+Math.floor(random()*(b-a+1));
 const hit=Math.min(hp,roll(stats.min,stats.max)+Math.floor(stats.strength/5));
 const taken=hit===hp?0:Math.min(state.hp,Math.max(1,roll(spec.low,spec.high)-Math.floor(stats.defense/2)));
 state.hp-=taken;
 const rec=state.encounters[mob.id]={hp:hp-hit};
 if(rec.hp)return {hit,taken};
 rec.until=now+30000;
 const loot=rollLoot(mob,random);
 if(loot)state.bag[loot]=(state.bag[loot]||0)+1;
 const coins=rollCoins(mob,random);
 state.xp+=spec.xp;state.silver+=coins;
 if(mob.aggro)mob.aggro=false;
 return {hit,taken,loot,coins};
}
let enemy=null,elapsed=0,struck=false;
function engage(mob){
 if(!health(wallet.state,mob,Date.now()))return;
 cancelRoute();enemy=mob;elapsed=0;struck=false;mob.aggro=true;
}
function fight(dt){
 if(!enemy)return false;
 const mob=enemy,spec=beastOf(mob),s=wallet.state;
 const dx=mob.x-player.position.x,dz=mob.z-player.position.z;
 if(Math.hypot(dx,dz)>2.05||!visible(walls,player.position,mob)){cancelRoute();return false;}
 player.rotation.y=Math.atan2(-dx,-dz);
 if(mob.group)mob.group.rotation.y=Math.atan2(dx,dz);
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
  const dead=!health(next,mob,Date.now());
  mob.motion=dead?'die':'hurt';
  const log=document.querySelector('#battle');
  const lootName=result.loot&&catalog[result.loot]?catalog[result.loot].name:'';
  log.textContent=dead?
   '擊敗 '+spec.name+'　經驗 +'+spec.xp+'　銀兩 +'+(result.coins||0)+(lootName?'　拾取 '+lootName:''):
   spec.name+' −'+result.hit+'　自身 HP −'+result.taken;
  if(dead||!next.hp){
   cancelRoute();
   if(!next.hp)showDeath();
   if(dead&&window.MQuests&&MQuests.onKill)try{MQuests.onKill(mob.kind)}catch(e){}
   return false;
  }
 }
 if(elapsed>=1.1){elapsed-=1.1;struck=false;}
 return true;
}
function tickAI(dt){
 if(typeof player==='undefined'||typeof spawns==='undefined'||!(dt>0))return;
 const px=player.position.x,pz=player.position.z;
 let nearest=null,nearestD=Infinity;
 for(const mob of spawns){
  if(!mob.monster)continue;
  if(mob.questRegen&&!mob.regenOn)continue;
  if(!health(wallet.state,mob,Date.now()))continue;
  if(mob.homeX==null){mob.homeX=mob.x;mob.homeZ=mob.z;}
  const info=monsterInfo(mob.kind)||{sight:200,leash:400};
  // ponytail: original sight units are small after *0.012, floor at 8 so野外怪會追
  const aggro=Math.max(8,info.sight*0.012),leash=Math.max(16,info.leash*0.012);
  const dist=Math.hypot(px-mob.x,pz-mob.z),home=Math.hypot(mob.x-mob.homeX,mob.z-mob.homeZ);
  const canSee=typeof visible==='function'?visible(walls,player.position,mob):true;
  if(!mob.aggro&&dist<=aggro&&canSee&&wallet.state.hp)mob.aggro=true;
  if(mob.aggro&&(dist>leash||!wallet.state.hp))mob.aggro=false;
  let tx=mob.homeX,tz=mob.homeZ,speed=1.35;
  if(mob.aggro){tx=px;tz=pz;speed=1.7;}
  else if(home>0.4){tx=mob.homeX;tz=mob.homeZ;}
  else{
   mob.patrol=(mob.patrol||0)+dt;
   tx=mob.homeX+Math.cos(mob.patrol*0.7+mob.id)*1.2;
   tz=mob.homeZ+Math.sin(mob.patrol*0.7+mob.id)*1.2;
   speed=0.55;
  }
  const dx=tx-mob.x,dz=tz-mob.z,len=Math.hypot(dx,dz);
  if(len>0.08&&typeof walls!=='undefined'){
   const step=Math.min(len,speed*dt);
   const p={x:mob.x,z:mob.z};
   walls.move(p,dx/len*step,dz/len*step);
   mob.x=p.x;mob.z=p.z;
   if(mob.group){
    mob.group.position.x=mob.x;mob.group.position.z=mob.z;
    if(typeof elevation==='function')mob.group.position.y=elevation(mob.x,mob.z);
    mob.group.rotation.y=Math.atan2(dx,dz);
   }
  }
  if(mob.aggro&&dist<nearestD){nearest=mob;nearestD=dist;}
 }
 if(nearest&&nearestD<=2.05&&!enemy&&wallet.state.hp)engage(nearest);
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
