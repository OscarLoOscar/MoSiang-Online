function inventory(catalog,storage){
 const key='mosiang.lanzhou.inventory.v1';
 let state={silver:50000,bag:{},gear:{}};
 try{
  const raw=storage().getItem(key);
  if(raw){
   const saved=JSON.parse(raw);
   if(!Number.isSafeInteger(saved.silver)||saved.silver<0||
      !Object.entries(saved.bag).every(([id,n])=>catalog[id]?.id===Number(id)&&Number.isSafeInteger(n)&&n>0)||
      !Object.entries(saved.gear).every(([slot,id])=>catalog[id]?.slot===slot&&saved.bag[id]))throw Error();
   state=saved;
  }
 }catch{return {state,error:'無法讀取存檔，已暫停交易以保留原檔。'};}
 function change(op,id,merchant){
  const item=catalog[id],next=structuredClone(state);
  const {bag,gear}=next,n=bag[id]||0;
  const worn=gear[item.slot]===id;
  if(op==='buy'){
   if(item.merchant!==merchant)return '此店沒有出售這件物品';
   if(next.silver<item.buy)return '銀兩不足';
   next.silver-=item.buy;bag[id]=n+1;
  }else if(!n)return '背包沒有這件物品';
  else if(op==='sell'){
   if(![71,72,73,74].includes(merchant))return '請先找商人';
   if(worn&&n===1)return '請先卸下裝備';
   if(n===1)delete bag[id];else bag[id]--;
   next.silver+=item.sell;
  }else if(op==='equip'&&item.slot){
   if(worn)delete gear[item.slot];else gear[item.slot]=id;
  }else return '無法使用';
  try{storage().setItem(key,JSON.stringify(next));}
  catch{return '存檔失敗，本次操作已取消';}
  Object.assign(state,next);
  return '';
 }
 return {state,change};
}
