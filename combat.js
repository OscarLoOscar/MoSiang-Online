// Same-name field packs. 小呆呆 / 雙雙 / 大呆呆 each have two camps. None sit on city gates.
const FIELD_SPAWNS=[
 [1,216,220],[1,218.3,219.3],[1,208,227.4],[1,212.9,219.1],[1,215.3,216.9],[1,218.8,216.1],
 [1,83.1,480.9],[1,80,483.2],[1,77,481],[1,78.1,477.4],[1,81.8,477.4],
 [2,303.1,120.9],[2,300,123.2],[2,297,121],[2,298.1,117.4],[2,301.8,117.4],
 [3,343.1,260.9],[3,340.7,263.1],[3,337.7,262.2],[3,336.9,259.1],[3,339.3,256.9],[3,342.3,257.8],
 [3,483.1,140.9],[3,479.1,143.1],[3,476.9,139.1],[3,480.9,136.9],
 [4,232,374],[4,233.2,377],[4,230.4,376.8],[4,228.8,374.5],[4,229.7,371.8],[4,230.1,368.3],[4,227.1,370.5],
 [5,403.1,460.9],[5,400,463.2],[5,397,461],[5,398.1,457.4],[5,401.8,457.4],
 [5,507.1,380.9],[5,501.4,388.3],[5,504,380],[5,504.9,376.9]
];
const spawns=FIELD_SPAWNS.map(([kind,x,z],i)=>({
 id:90001+i,kind,x,z,scale:1,yaw:90,monster:true
}));
const QUEST_REGEN={1:163,2:162,3:164,4:165,5:179,6:180,7:179,8:180,9:399,10:399,11:399,12:400,13:400,14:400,15:400,16:400};
const QUEST_SPOTS=[[208.4,222.5],[208,220],[208.4,217.5],[209.5,215.3],[211.3,213.5],[213.5,212.4],[216,212],[218.5,212.4],[220.7,213.5],[207.1,226.5],[205.5,223.4],[205,220],[205.5,216.6],[207.1,213.5],[209.5,211.1],[212.6,209.5]];
for(const [rid,kind] of Object.entries(QUEST_REGEN)){
 const spot=QUEST_SPOTS[Number(rid)-1];
 spawns.push({id:91000+Number(rid),kind:Number(kind),x:spot[0],z:spot[1],scale:1,yaw:90,monster:true,questRegen:Number(rid),regenOn:false});
}
if(window.LZ_MAP&&window.LZ_MAP!==17)spawns.length=0;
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
