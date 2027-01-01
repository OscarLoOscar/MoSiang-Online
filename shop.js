const wallet=inventory(catalog,()=>localStorage);
const panel=document.querySelector('#shop'),bagButton=document.querySelector('#bag');
let held=null;
function updateWeapon(){
 const id=wallet.state.gear['武器'];
 if(held?.item===id)return;
 if(held){
  originalMeshes.splice(originalMeshes.indexOf(held),1);
  model.remove(held);held.geometry.dispose();
  held.material[0].map.dispose();held.material[0].dispose();held=null;
 }
 if(!id)return;
 const spec=catalog[id].mesh,g=new THREE.BufferGeometry();
 for(const [name,data] of Object.entries(spec.frames))clips[name].parts.weapon=floats(data);
 const positions=clips['m001.anm'].parts.weapon.slice(0,spec.uv.length*1.5);
 g.setAttribute('position',new THREE.BufferAttribute(positions,3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute(spec.uv,2));
 g.setIndex(spec.ids);g.addGroup(0,spec.ids.length,0);
 const map=loader.load(spec.texture);map.flipY=false;map.colorSpace=THREE.SRGBColorSpace;
 map.wrapS=map.wrapT=THREE.RepeatWrapping;
 held=new THREE.Mesh(g,[new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide,alphaTest:.35})]);
 held.item=id;held.name='weapon';held.previous=positions.slice();held.castShadow=true;
 model.add(held);originalMeshes.push(held);
}
function balance(){
 const amount=wallet.state.silver.toLocaleString('en-US')+' 兩';
 bagButton.textContent='背包 · '+amount;
 panel.querySelector('output').textContent=amount;
}
function openShop(actor){
 keys.clear();
 const merchant=actor?.id;
 panel.querySelector('strong').textContent=actor?.name||'隨身背包';
 const stock=panel.querySelector('#stock'),bag=panel.querySelector('#contents');
 stock.hidden=!merchant;
 const message=panel.querySelector('p');
 message.textContent=wallet.error||'交易及裝備變更會自動存檔';
 function render(){
  balance();updateWeapon();
  const {gear,bag:counts}=wallet.state;
  stock.innerHTML='<h3>店舖貨品</h3>';
  bag.innerHTML='<h3>背包 · '+Object.keys(counts).length+' 種</h3>';
  if(!Object.keys(counts).length)bag.append('背包暫時空置');
  function row(item,buy){
   const {id,slot,name,icon}=item,worn=gear[slot]===id;
   const line=document.createElement('div'),img=new Image(),label=document.createElement('span');
   img.src=icon;img.alt='';
   label.textContent=name+(buy?'':' × '+counts[id]);
   const sub=document.createElement('small');
   sub.textContent=(slot||'補給')+(!buy&&worn?' · 已裝備':'');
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
panel.onclose=()=>canvas.focus();
balance();updateWeapon();
