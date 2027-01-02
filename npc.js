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
if(typeof npcData!=='undefined'&&window.LZ_MAP&&window.LZ_MAP!==17)npcData.actors=[];
if(typeof spawns!=='undefined'&&window.LZ_MAP&&window.LZ_MAP!==17)spawns.length=0;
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
  const {x,z,name,scale,yaw,ref}=actor;
  const data=actor.monster?(beasts[actor.kind]||beasts[1]):npcData.models[ref],group=new THREE.Group();
  group.position.set(x,elevation(x,z),z);
  group.rotation.y=-yaw*Math.PI/180;
  group.scale.setScalar(.012*scale);
  scene.add(group);
  const materials=data.textures.map(src=>{
   const map=loader.load(src);
   map.flipY=false;map.colorSpace=THREE.SRGBColorSpace;
   map.wrapS=map.wrapT=THREE.RepeatWrapping;
   return new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide,alphaTest:.35});
  });
  let height=0;
  actor.group=group;
  if(actor.monster&&!data._framesReady){
   for(const clip of Object.values(data.actions))clip.frames=clip.frames.map(floats);
   data._framesReady=true;
  }
  for(const [index,part] of data.parts.entries()){
   const g=new THREE.BufferGeometry(),indices=[],frames=actor.monster?data.actions.idle.frames[index]:floats(part.frames);
   const n=part.uv.length*1.5;
   g.setAttribute('uv',new THREE.Float32BufferAttribute(part.uv,2));
   g.setAttribute('position',new THREE.BufferAttribute(frames.slice(0,n),3));
   for(const [mat,ids] of part.groups){
    g.addGroup(indices.length,ids.length,mat);
    indices.push(...ids);
   }
   g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();
   height=Math.max(height,g.boundingBox.max.y);
   const mesh=new THREE.Mesh(g,materials);
   mesh.userData={frames,actor,index};mesh.castShadow=true;
   group.add(mesh);meshes.push(mesh);
  }
  const label=document.createElement('button');
  label.className='nameplate';label.textContent=name;label.hidden=true;
  if(actor.monster)label.classList.add('beast');
  label.onclick=()=>visit(actor);
  document.querySelector('#stage').append(label);
  actor.option=new Option(actor.monster?'討伐 · '+name:name,actor.monster?actor.id:actor.id);
  menu.add(actor.option);
  people.push({actor,group,data,label,top:new THREE.Vector3(x,group.position.y+height*.012*scale+.28,z)});
  return actor;
 }
 for(const actor of [...npcData.actors,...spawns])add(actor);
 menu.onchange=()=>{
  const chosen=people.find(p=>p.actor.id===Number(menu.value));
  if(chosen)visit(chosen.actor);
  menu.selectedIndex=0;
 };
 function update(now){
  camera.updateMatrixWorld();
  for(const {actor,group,data,label,top} of people){
   let clip=data,clock=now;
   if(actor.monster){
    const hp=health(wallet.state,actor,Date.now());
    actor.option.disabled=!hp;
    const age=now-actor.since;
    group.visible=(!actor.questRegen||actor.regenOn)&&(!!hp||actor.motion==='die'&&age<1500);
    if(!group.visible){label.hidden=true;continue;}
    const action=!hp?'die':actor.motion==='hurt'&&age<250?'hurt':enemy===actor?'attack':'idle';
    clip=data.actions[action];
    clock=action==='idle'?now:action==='attack'?elapsed*1000:age;
    label.textContent=actor.name+'  '+hp+'/'+(data.hp||beastOf(actor).hp);
   }
   const d=group.position.distanceTo(player.position);
   const p=top.clone().project(camera);
   label.hidden=!group.visible||actor.option.disabled||d>30||p.z<0||p.z>1||Math.abs(p.x)>.94||Math.abs(p.y)>.96;
   if(!label.hidden){
    label.style.left=(1+p.x)*50+'%';label.style.top=(1-p.y)*50+'%';
   }
   if(d>55)continue;
   const f=actor.option.disabled?Math.min(clock*.001*clip.fps,clip.length-1):clock*.001*clip.fps%clip.length,i=Math.floor(f),t=f-i;
   for(const mesh of group.children){
    const g=mesh.geometry,attr=g.attributes.position,a=attr.array,n=a.length;
    const frames=actor.monster?clip.frames[mesh.userData.index]:mesh.userData.frames,j=(i+1)%clip.length;
    for(let k=0;k<n;k++)a[k]=frames[i*n+k]*(1-t)+frames[j*n+k]*t;
    attr.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
   }
  }
 }
 return {meshes,update,add};
}
