if(typeof npcData!=='undefined'&&!npcData.actors.some(a=>a.id===250)){
 const donor=npcData.actors.find(a=>a.id===79)||npcData.actors[0];
 npcData.actors.push({name:'香香',id:250,kind:22,x:103.2,z:115.2,yaw:315,scale:donor.scale,ref:donor.ref,text:['後生可畏。去成衣舖探訪袁裁縫，記得帶一件土布頭飾。']});
}
function createNPCs(){
 const meshes=[],people=[],menu=document.querySelector('#people');
 for(const actor of [...npcData.actors,...spawns]){
  if(actor.monster)actor.name=(beasts[actor.kind]||{}).name||('任務怪 '+actor.kind);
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
  actor.option=new Option(actor.monster?'討伐 · '+name:name,actor.id);
  menu.add(actor.option);
  people.push({actor,group,data,label,top:new THREE.Vector3(x,group.position.y+height*.012*scale+.28,z)});
 }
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
 return {meshes,update};
}
