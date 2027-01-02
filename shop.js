const wallet=inventory(catalog,()=>localStorage);
const panel=document.querySelector('#shop'),bagButton=document.querySelector('#bag');
function updateSlot(){}
const labels={hp:'HP',mp:'MP',stamina:'體力',min:'最低攻擊',max:'最高攻擊',defense:'防禦',strength:'力量',agility:'敏捷',vitality:'體質'};
function effect(item){
 if(item.restore){
  const {pool,flat,ratio}=item.restore;
  return labels[pool]+' +'+(ratio?Math.round(ratio*100)+'%':flat);
 }
 return Object.entries(item.bonus).map(([k,v])=>labels[k]+' +'+v).join(' · ');
}
function refresh(){
 for(const [slot,base] of Object.entries({'武器':null,'衣服':'m_nude','鞋':'m_foots','頭飾':null}))updateSlot(slot,base);
 const s=wallet.state,stats=wallet.stats(s.gear);
 const pools='EXP '+s.xp+'　'+['hp','mp'].map(k=>labels[k]+' '+s[k]+'/'+stats[k]).join('　');
 document.querySelector('#vitals').textContent=pools;
 panel.querySelector('#stats').textContent=pools+'　攻擊 '+stats.min+'–'+stats.max+'　防禦 '+stats.defense+
  '　體力 '+stats.stamina+'　力量 '+stats.strength+'　敏捷 '+stats.agility+'　體質 '+stats.vitality;
 const amount=wallet.state.silver.toLocaleString('en-US')+' 兩';
 bagButton.textContent='揹包 · '+amount;
 panel.querySelector('output').textContent=amount;
}
function openShop(actor){
 keys.clear();
 const merchant=actor?.id;
 panel.querySelector('strong').textContent=actor?.name||'隨身揹包';
 const stock=panel.querySelector('#stock'),bag=panel.querySelector('#contents');
 stock.hidden=!merchant;
 const message=panel.querySelector('p');
 message.textContent=wallet.error||'交易及裝備變更會自動存檔';
 function render(){
  refresh();
  const {gear,bag:counts}=wallet.state;
  stock.innerHTML='<h3>店舖貨品</h3>';
  bag.innerHTML='<h3>揹包 · '+Object.keys(counts).length+' 種</h3>';
  if(!Object.keys(counts).length)bag.append('揹包暫時空置');
  function row(item,buy){
   const {id,slot,name,icon}=item,worn=gear[slot]===id;
   const line=document.createElement('div'),img=new Image(),label=document.createElement('span');
   img.src=icon;img.alt='';
   label.textContent=name+(buy?'':' × '+counts[id]);
   const sub=document.createElement('small');
   sub.textContent=(slot||'補給')+' · '+effect(item)+(!buy&&worn?' · 已裝備':'');
   const desc=window.MoxiangData&&MoxiangData.item(id)?MoxiangData.item(id).d:'';
   if(desc){const ds=document.createElement('small');ds.className='desc';ds.textContent=desc;label.append(ds)}
   label.append(sub);line.append(img,label);
   function button(op,title){
    const b=document.createElement('button');b.textContent=title;
    b.disabled=!!wallet.error;
    b.onclick=()=>{
     const error=wallet.change(op,id,merchant);
     message.textContent=error||name+' · '+title+' · 已存檔';
     if(!error)render();
    };
    line.append(b);
   }
   if(buy)button('buy','買入 '+item.buy+' 兩');
   else{
    if(slot)button('equip',worn?'卸下':'裝備');
    else button('use','服用');
    if(merchant)button('sell','出售 '+item.sell+' 兩');
   }
   (buy?stock:bag).append(line);
  }
  for(const item of Object.values(catalog)){
   if(item.merchant===merchant)row(item,true);
   if(counts[item.id])row(item,false);
  }
 }
 render();panel.showModal();
}
bagButton.onclick=()=>{cancelRoute();openShop();};
panel.querySelector('header button').onclick=()=>panel.close();
panel.onclose=()=>{if(canvas&&canvas.focus)canvas.focus();};
refresh();

if(wallet.state.hp===0)showDeath();
requestAnimationFrame(render);
