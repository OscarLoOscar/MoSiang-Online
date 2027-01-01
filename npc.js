function createNPCs(){
 const meshes=[],people=[],menu=document.querySelector('#people');
 for(const actor of npcData.actors){
  const {x,z,name,scale,yaw,ref}=actor;
  const data=npcData.models[ref],group=new THREE.Group();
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
  for(const part of data.parts){
   const g=new THREE.BufferGeometry(),indices=[],frames=floats(part.frames);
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
   mesh.userData={frames,actor};mesh.castShadow=true;
   group.add(mesh);meshes.push(mesh);
  }
  const label=document.createElement('button');
  label.className='nameplate';label.textContent=name;label.hidden=true;
  label.onclick=()=>visit(actor);
  document.querySelector('#stage').append(label);
  menu.add(new Option(name,actor.id));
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
   const d=group.position.distanceTo(player.position);
   const p=top.clone().project(camera);
   label.hidden=d>30||p.z<0||p.z>1||Math.abs(p.x)>.94||Math.abs(p.y)>.96;
   if(!label.hidden){
    label.style.left=(1+p.x)*50+'%';label.style.top=(1-p.y)*50+'%';
   }
   if(d>55)continue;
   const f=now*.001*data.fps%data.length,i=Math.floor(f),t=f-i;
   for(const mesh of group.children){
    const g=mesh.geometry,attr=g.attributes.position,a=attr.array,n=a.length;
    const frames=mesh.userData.frames,j=(i+1)%data.length;
    for(let k=0;k<n;k++)a[k]=frames[i*n+k]*(1-t)+frames[j*n+k]*t;
    attr.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
   }
  }
 }
 return {meshes,update};
}
