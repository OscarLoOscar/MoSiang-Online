function inventory(catalog,storage){
 const key='mosiang.lanzhou.inventory.v1';
 const initial={hp:800,mp:300,xp:0,encounters:{}};
 function stats(gear){
  const values={hp:1200,mp:600,stamina:100,min:5,max:8,defense:0,strength:10,agility:10,vitality:10};
  for(const id of Object.values(gear)){
   for(const [key,value] of Object.entries(catalog[id].bonus))values[key]+=value;
  }
  return values;
 }
 let state={silver:50000,bag:{},gear:{},...initial};
 try{
  const raw=storage().getItem(key);
  if(raw){
   const saved=JSON.parse(raw);
   if(!Number.isSafeInteger(saved.silver)||saved.silver<0||
      !Object.entries(saved.bag).every(([id,n])=>catalog[id]?.id===Number(id)&&Number.isSafeInteger(n)&&n>0)||
      !Object.entries(saved.gear).every(([slot,id])=>catalog[id]?.slot===slot&&saved.bag[id]))throw Error();
   const limits=stats(saved.gear);
   for(const pool of ['hp','mp']){
    if(!(pool in saved))saved[pool]=initial[pool];
    if(!Number.isSafeInteger(saved[pool])||saved[pool]<0||saved[pool]>limits[pool])throw Error();
   }
   saved.xp??=0;saved.encounters??={};
   if(!Number.isSafeInteger(saved.xp)||saved.xp<0||typeof saved.encounters!=='object'||Array.isArray(saved.encounters))throw Error();
   state=saved;
  }
 }catch{return {state,stats,error:'無法讀取存檔，已暫停交易以保留原檔。'};}
 function change(op,id,merchant){
  const item=catalog[id],next=structuredClone(state);
  const {bag,gear}=next,n=bag[id]||0;
  const worn=gear[item.slot]===id;
  if(op==='buy'){
   if(item.merchant!==merchant)return '此店沒有出售這件物品';
   if(next.silver<item.buy)return '銀兩不足';
   next.silver-=item.buy;bag[id]=n+1;
  }else if(!n)return '揹包沒有這件物品';
  else if(op==='sell'){
   if(![71,72,73,74].includes(merchant))return '請先找商人';
   if(worn&&n===1)return '請先卸下裝備';
   if(n===1)delete bag[id];else bag[id]--;
   next.silver+=item.sell;
  }else if(op==='equip'&&item.slot){
   if(worn)delete gear[item.slot];else gear[item.slot]=id;
   const limits=stats(gear);
   for(const pool of ['hp','mp'])next[pool]=Math.min(next[pool],limits[pool]);
  }else if(op==='use'&&item.restore){
   const {pool,flat,ratio}=item.restore,limit=stats(gear)[pool];
   if(next[pool]>=limit)return pool.toUpperCase()+' 已滿，未消耗物品';
   next[pool]=Math.min(limit,next[pool]+flat+Math.round(limit*ratio));
   if(n===1)delete bag[id];else bag[id]--;
  }else return '無法使用';
  return commit(next);
 }
 function commit(next){
  try{storage().setItem(key,JSON.stringify(next));}
  catch{return '存檔失敗，本次操作已取消';}
  Object.assign(state,next);
  return '';
 }
 const regenAcc={hp:0,mp:0};
 function tickVitals(dt,sit){
  if(!(dt>0)||!state.hp)return false;
  const limits=stats(state.gear);
  const mpRate=sit?15:3,hpRate=sit?10:0;
  let changed=false;
  regenAcc.mp+=mpRate*dt; regenAcc.hp+=hpRate*dt;
  const addMp=Math.floor(regenAcc.mp), addHp=Math.floor(regenAcc.hp);
  if(addMp){regenAcc.mp-=addMp; const next=Math.min(limits.mp,state.mp+addMp); if(next!==state.mp){state.mp=next; changed=true;}}
  if(addHp){regenAcc.hp-=addHp; const next=Math.min(limits.hp,state.hp+addHp); if(next!==state.hp){state.hp=next; changed=true;}}
  if(state.mp>=limits.mp)regenAcc.mp=0;
  if(state.hp>=limits.hp)regenAcc.hp=0;
  return changed;
 }
 return {state,stats,change,commit,tickVitals};
}
