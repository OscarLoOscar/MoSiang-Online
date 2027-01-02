if(typeof npcData!=='undefined'&&!npcData.actors.some(a=>a.id===250)){
 const donor=npcData.actors.find(a=>a.id===79)||npcData.actors[0];
 npcData.actors.push({name:'香香',id:250,kind:22,x:103.2,z:115.2,yaw:315,scale:donor.scale,ref:donor.ref,text:['後生可畏。去成衣舖探訪袁裁縫，記得帶一件土布頭飾。']});
}
if(typeof npcData!=='undefined'){
 const donor=npcData.actors.find(a=>a.id===81)||npcData.actors[0];
 const extras=[
  [2017,'蘭州',30,8303,9403,0],[1032,'山河譜-玉門關',31,10108,20387,0],[1033,'山河譜-鳴沙山',31,5073,20124,165],
  [1034,'山河譜-塔爾寺',31,15709,4660,135],[1091,'山河譜-長安',31,6941,10675,45],[1106,'山河譜-敦煌',31,8400,41900,0],
  [225,'旗幟',68,10500,8680,250],[258,'旗幟',65,4950,10170,55],[289,'演武場牌匾',38,5013,10321,270],
  [157,'旗幟點',66,4950,10170,55],[162,'旗幟點',67,4950,10170,55],[167,'旗幟點',69,10500,8680,250],[172,'旗幟點',70,10500,8680,250],
  [622,'南戴河-戰爭A區',31,11000,7700,0],[624,'南戴河-戰爭B區',31,11500,7700,0],[626,'南戴河-戰爭C區',31,12000,7700,0],
  [1169,'次元的迷路',88,13200,8000,350]
 ];
 for(const [id,name,kind,sx,sz,yaw] of extras){
  if(npcData.actors.some(a=>a.id===id))continue;
  npcData.actors.push({name,id,kind,x:sx*0.012,z:sz*0.012,yaw,scale:kind===31||kind===88?1.1:0.7,ref:donor.ref,prop:true,warp:kind===31||kind===88,text:[name]});
 }
}
if(typeof npcData!=='undefined'&&window.LZ_MAP&&window.LZ_MAP!==17){
 const rows=(window.MoxiangWorld&&MoxiangWorld.npcsInMap)?MoxiangWorld.npcsInMap(window.LZ_MAP):[];
 npcData.actors=rows.filter(n=>n.label&&n.label!=='0').map(n=>({name:n.label,id:Number(n.placement_id),kind:Number(n.template_id),x:n.x*0.012,z:n.y*0.012,yaw:Number(n.dir)||0,scale:1,ref:'n001.chx',prop:Number(n.template_id)===30||Number(n.template_id)===31,warp:Number(n.template_id)===31,text:[n.label]}));
}
if(typeof npcData!=='undefined'&&(!window.LZ_MAP||window.LZ_MAP===17)){
 const keep=new Set([71,72,73,74,75,77,79,81,235,250,251,289]);
 const changan=npcData.actors.find(a=>a.id===1091);
 const zhang=npcData.actors.find(a=>a.id===270);
 if(changan&&zhang){zhang.x=6941*0.012;zhang.z=10675*0.012;}
 const warp=new Set([1032,1033,1034,1091,1106,622,624,626]);
 const others=npcData.actors.filter(a=>!keep.has(a.id)&&a.id!==270&&!warp.has(a.id));
 const col=[],row=[];
 for(let z=188;z<=248;z+=4)if(z!==216)col.push([204,z]);
 for(let x=174;x<=202;x+=4)row.push([x,216]);
 others.forEach((a,i)=>{
  const slot=i%2===0?col[Math.floor(i/2)]:row[Math.floor(i/2)];
  if(!slot)return;
  a.x=slot[0];a.z=slot[1];
 });
}
function placeWarpActors(){
 if(typeof npcData==='undefined'||typeof walls==='undefined')return;
 const ids=[1032,1033,1034,1091,1106,622,624,626];
 const key='mh.warpSpots.v1';
 let saved={};
 try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch(e){saved={};}
 const used=[];
 for(const id of ids){
  const actor=npcData.actors.find(a=>a.id===id);
  if(!actor)continue;
  const prev=saved[id];
  if(prev&&walls.clear(prev.x,prev.z)){actor.x=prev.x;actor.z=prev.z;}
  else{
   let placed=null;
   for(let n=0;n<120&&!placed;n++){
    const x=28+Math.random()*556,z=28+Math.random()*556;
    if(!walls.clear(x,z))continue;
    if(used.some(p=>Math.hypot(p.x-x,p.z-z)<10))continue;
    placed={x:+x.toFixed(2),z:+z.toFixed(2)};
   }
   if(placed){actor.x=placed.x;actor.z=placed.z;saved[id]=placed;}
  }
  used.push({x:actor.x,z:actor.z});
 }
 try{localStorage.setItem(key,JSON.stringify(saved));}catch(e){}
}
function createNPCs(){
 placeWarpActors();
 const meshes=[],people=[],menu=document.querySelector('#people');
 function nudge(actor){
  if(typeof walls==='undefined'||walls.clear(actor.x,actor.z))return;
  for(let r=0.6;r<=6;r+=0.6)for(let a=0;a<12;a++){
   const x=actor.x+Math.cos(a*Math.PI/6)*r,z=actor.z+Math.sin(a*Math.PI/6)*r;
   if(walls.clear(x,z)){actor.x=x;actor.z=z;return;}
  }
 }
 function add(actor){
  if(people.some(p=>p.actor===actor||(actor.monster&&p.actor.monster&&p.actor.id===actor.id)))return actor;
  if(actor.prop)nudge(actor);
  if(actor.monster){
   const spec=(typeof MoxiangWorld!=='undefined'&&MoxiangWorld.monster)?MoxiangWorld.monster(actor.kind):null;
   actor.name=(spec&&spec.n)||(beasts[actor.kind]||{}).name||('任務怪 '+actor.kind);
  }
  actor.group={visible:true,position:{x:actor.x,y:0,z:actor.z},rotation:{y:0}};
  actor.option=new Option(actor.monster?'討伐 · '+actor.name:actor.name,actor.id);
  menu.add(actor.option);
  meshes.push({userData:{actor}});
  people.push({actor});
  return actor;
 }
 for(const actor of [...npcData.actors,...spawns])add(actor);
 menu.onchange=()=>{
  const chosen=people.find(p=>p.actor.id===Number(menu.value));
  if(chosen)visit(chosen.actor);
  menu.selectedIndex=0;
 };
 function update(now){
  for(const {actor} of people){
   if(actor.group){actor.group.position.x=actor.x;actor.group.position.z=actor.z;}
   if(!actor.monster)continue;
   const hp=health(wallet.state,actor,Date.now());
   actor.option.disabled=!hp;
   const age=now-(actor.since||0);
   actor.group.visible=(!actor.questRegen||actor.regenOn)&&(!!hp||actor.motion==='die'&&age<1500);
  }
 }
 return {meshes,update,add};
}
