'use strict';
const canvas=document.querySelector('#view'),notice=document.querySelector('#notice');
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});}catch(error){notice.textContent='無法啟動 WebGL，請用支援 3D 的 Chrome 或 Safari 開啟。';throw error;}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.background=new THREE.Color('#bacbc7');scene.fog=new THREE.Fog('#bacbc7',36,145);
const camera=new THREE.PerspectiveCamera(43,1,.05,150);
scene.add(new THREE.HemisphereLight('#eee8d4','#435a53',2.1));
const sun=new THREE.DirectionalLight('#ffe8ba',2.1);sun.position.set(-7,14,8);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-18,right:18,top:18,bottom:-18,near:1,far:60});sun.shadow.normalBias=.03;scene.add(sun);scene.add(sun.target);
const floats=s=>new Float32Array(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
const h=floats(world.height),stepSize=1.2,edge=614.4;
const loader=new THREE.TextureLoader(),surfaces=[],floors=[];
function surface(g,url,isFloor){
 const map=url?loader.load(url,undefined,undefined,()=>notice.textContent='部分場景貼圖載入失敗'):null;
 if(map){map.flipY=false;map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=4}
 g.computeVertexNormals();
 const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide,alphaTest:.45}));
 m.receiveShadow=true;scene.add(m);surfaces.push(m);if(isFloor)floors.push(m);
}
const land=new THREE.PlaneGeometry(edge,edge,512,512);
land.rotateX(-Math.PI/2);land.translate(edge/2,0,edge/2);
for(let i=0;i<h.length;i++){land.attributes.position.setY(i,h[i]*.012);land.attributes.uv.setY(i,Math.floor(i/513)/512)}
surface(land,world.ground,false);
for(const [name,url,raw] of world.groups){
 const v=floats(raw),g=new THREE.BufferGeometry(),pos=[],uv=[];
 for(let i=0;i<v.length;i+=5){pos.push(v[i]*.012,v[i+1]*.012,v[i+2]*.012);uv.push(v[i+3],v[i+4])}
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 surface(g,url,/floor|road|ground|bridge|stair|step|stone|wood|street|way/i.test(name));
}
const down=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,1.6);
function elevation(x,z){
 const a=x/1.2,b=z/1.2,i=Math.floor(b)*513+Math.floor(a),s=a%1,t=b%1;
 let y=.012*(s+t<=1?h[i]*(1-s-t)+s*h[i+1]+t*h[i+513]:h[i+514]*(s+t-1)+(1-t)*h[i+1]+(1-s)*h[i+513]);
 down.ray.origin.set(x,y+1.6,z);
 return (down.intersectObjects(floors,false)[0]?.point.y??y)+.014;
}
const walls=collision(world.blocked);
const pin=document.querySelector('#pin');
document.querySelector('#mini').onclick=e=>{
 const r=e.currentTarget.getBoundingClientRect();
 const x=1+(e.clientX-r.left)/r.width*612,z=1+(e.clientY-r.top)/r.height*612;
 if(!walls.clear(x,z))return;
 player.position.set(x,0,z);
 cancelRoute();canvas.focus();
};
const player=new THREE.Group();scene.add(player);const model=new THREE.Group();model.scale.setScalar(.012);player.add(model);
const originalMeshes=[],textures=[];let loaded=0,failed=false;
const textureTotal=ORIGINAL_CHARACTER.parts.reduce((n,p)=>n+p.materials.length,0);
function textureDone(){loaded++;if(loaded===textureTotal&&!failed)notice.textContent='';}
for(const part of ORIGINAL_CHARACTER.parts){const materials=part.materials.map(spec=>{const texture=new THREE.Texture();const img=new Image();textures.push(texture);texture.flipY=false;texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());img.onload=()=>{texture.image=img;texture.needsUpdate=true;textureDone();};img.onerror=()=>{failed=true;notice.textContent='有角色貼圖未能載入，請重新開啟完整原型資料夾。';};img.src=spec.image;return new THREE.MeshStandardMaterial({map:texture,side:THREE.DoubleSide,roughness:1,metalness:0,alphaTest:.35});});
for(const source of part.meshes){const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(source.positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(source.uv,2));const indices=[];for(const group of source.groups){geometry.addGroup(indices.length,group.indices.length,group.material);indices.push(...group.indices);}geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();const mesh=new THREE.Mesh(geometry,materials);mesh.name=source.name;mesh.castShadow=true;mesh.receiveShadow=true;model.add(mesh);originalMeshes.push(mesh);}}
const ring=new THREE.Mesh(new THREE.RingGeometry(.42,.45,64),new THREE.MeshBasicMaterial({color:'#dbd2a3',side:THREE.DoubleSide,transparent:true,opacity:.8}));ring.rotation.x=-Math.PI/2;ring.position.y=.015;player.add(ring);
const destination=new THREE.Mesh(new THREE.RingGeometry(.2,.23,32),new THREE.MeshBasicMaterial({color:'#f5dca2',side:THREE.DoubleSide}));destination.rotation.x=-Math.PI/2;destination.position.y=.02;destination.visible=false;scene.add(destination);
let yaw=-.22,pitch=.14,distance=7.5,last=0,target=null,drag=null,moving=false,sitting=false,regenSaveAt=0;
function setSit(on){sitting=!!on&&!moving&&!(typeof enemy!=='undefined'&&enemy);if(sitting)cancelRoute();return sitting;}
window.MSit={toggle:()=>setSit(!sitting),isOn:()=>sitting,stop:()=>setSit(false)};
const keys=new Set(),raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
const controlKeys=['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Shift'];
function reset(){const sp=window.LZ_SPAWN;player.position.set(sp?sp.x:94,0,sp?sp.z:84);player.rotation.y=0;cancelRoute();keys.clear();sitting=false;yaw=-.22;pitch=.14;distance=7.5;last=0;}
window.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]'))return;if(e.target instanceof Element&&e.target.matches('button,input,select'))return;const key=e.key.length===1?e.key.toLowerCase():e.key;if(key==='r'){e.preventDefault();setSit(!sitting);return;}if(controlKeys.includes(key)){e.preventDefault();keys.add(key);if(key!=='Shift'){sitting=false;cancelRoute();}}});
window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));
window.addEventListener('blur',()=>{keys.clear();drag=null;});document.addEventListener('visibilitychange',()=>{keys.clear();last=0;});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{canvas.focus();if(e.button===2){drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);return;}if(e.button!==0)return;const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);raycaster.setFromCamera(pointer,camera);const hit=new THREE.Vector3();const pick=raycaster.intersectObjects(surfaces,false)[0];
 const person=raycaster.intersectObjects(npcs.meshes.filter(m=>m.parent.visible&&!m.userData.actor.option.disabled),false)[0];
 if(person&&(!pick||person.distance<pick.distance)){visit(person.object.userData.actor);return;}
 if(pick&&hit.copy(pick.point)){cancelRoute();
 const goal={x:hit.x,z:hit.z};
 search=routeTo(walls,player.position.clone(),goal);
 destination.position.set(goal.x,elevation(goal.x,goal.z)+.02,goal.z);
 destination.visible=true;}});
canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;yaw-=(e.clientX-drag.x)*.006;pitch=THREE.MathUtils.clamp(pitch+(e.clientY-drag.y)*.004,.05,1.15);drag.x=e.clientX;drag.y=e.clientY;});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>drag=null);
canvas.addEventListener('wheel',e=>{e.preventDefault();distance=THREE.MathUtils.clamp(distance+e.deltaY*.008,2.4,16);},{passive:false});
for(const button of document.querySelectorAll('[data-key]')){button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);keys.add(button.dataset.key);if(button.dataset.key!=='Shift')cancelRoute();});for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,()=>keys.delete(button.dataset.key));}
document.querySelector('#reset').onclick=()=>{reset();canvas.focus();};document.querySelector('#wire').onclick=e=>{const enabled=e.currentTarget.getAttribute('aria-pressed')!=='true';for(const mesh of originalMeshes)for(const material of mesh.material)material.wireframe=enabled;e.currentTarget.setAttribute('aria-pressed',String(enabled));canvas.focus();};
document.querySelector('#fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{notice.textContent='此瀏覽器未支援全螢幕，仍可繼續操作。';}};
function resize(){const r=canvas.getBoundingClientRect();renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();}
new ResizeObserver(resize).observe(canvas);resize();
for(const clip of Object.values(clips)){
 for(const [name,data] of Object.entries(clip.parts)){
  clip.parts[name]=new Float32Array(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer);
 }
}
let action='',frame=0,blend=1;
function animateActor(dt,next){
 if(action!==next){
  for(const mesh of originalMeshes) mesh.previous=mesh.geometry.attributes.position.array.slice();
  blend=action?0:1;
  action=next;
  frame=0;
 }
 const clip=clips[action];
 blend=Math.min(1,blend+dt*8);
 frame=(frame+dt*clip.fps)%(clip.length-1);
 const index=Math.floor(frame),t=frame-index;
 for(const mesh of originalMeshes){
  const data=clip.parts[mesh.name];
  if(!data)continue; // 裝備部件（武器／衣服／鞋／頭飾）冇烘焙入招式 clip：保持原本姿勢，避免出技時拋錯令 render loop 停擺（畫面 hold 住）
  const attr=mesh.geometry.attributes.position,arr=attr.array,n=arr.length;
  for(let i=0;i<n;i++){
   const j=index*n+i;
   arr[i]=mesh.previous[i]*(1-blend)+blend*(data[j]*(1-t)+data[j+n]*t);
  }
  attr.needsUpdate=true;
  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingSphere();
 }
}
let search=null,route=[],failedUntil=0;
const npcs=createNPCs(),talk=document.querySelector('#talk');window.npcs=npcs;
let visitor=null;
function visit(actor){
 if(actor.monster&&(wallet.error||!health(wallet.state,actor,Date.now())))return;
 cancelRoute();canvas.focus();visitor=actor;
 search=routeTo(walls,player.position.clone(),actor);
 destination.position.set(actor.x,elevation(actor.x,actor.z)+.02,actor.z);
 destination.visible=true;
}
function greet(actor){
 cancelRoute();
 player.rotation.y=Math.atan2(player.position.x-actor.x,player.position.z-actor.z);
 talk.querySelector('strong').textContent=actor.name;
 const trade=talk.querySelector('#trade');
 trade.hidden=!Object.values(catalog).some(item=>item.merchant===actor.id);
 trade.onclick=()=>openShop(actor);
 const more=talk.querySelector('#more');
 function page(i){
  talk.querySelector('p').textContent=actor.text[i];
  more.hidden=!actor.text[i+1];
  more.onclick=()=>page(i+1);
 }
 page(0);talk.hidden=false;
}
document.querySelector('#bye').onclick=()=>{talk.hidden=true;canvas.focus();};
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('#shop').open)cancelRoute();});
function cancelRoute(){
 enemy=null;visitor=null;talk.hidden=true;
 search=null;route=[];target=null;destination.visible=false;failedUntil=0;
}
function advanceSearch(now){
 if(!search)return;
 const end=performance.now()+5;
 do{
  const step=search.next();
  if(step.done){
   search=null;route=step.value;target=route.shift();
   if(!target){cancelRoute();failedUntil=now+1800;}
   return;
  }
 }while(performance.now()<end);
}
function render(now){const oldX=player.position.x,oldZ=player.position.z;const dt=last?Math.min((now-last)/1000,.05):0;last=now;const right=Number(keys.has('d')||keys.has('ArrowRight'))-Number(keys.has('a')||keys.has('ArrowLeft')),forward=Number(keys.has('w')||keys.has('ArrowUp'))-Number(keys.has('s')||keys.has('ArrowDown'));const mode2d=document.body.classList.contains('mode-2d');let dx=mode2d?right:right*Math.cos(yaw)-forward*Math.sin(yaw),dz=mode2d?forward:(-right*Math.sin(yaw)-forward*Math.cos(yaw)),remaining=Infinity;if(right||forward)cancelRoute();
if(visitor&&Math.hypot(visitor.x-player.position.x,visitor.z-player.position.z)<=1.85&&visible(walls,player.position,visitor)){if(visitor.monster)engage(visitor);else greet(visitor);}
advanceSearch(now);
if(target){dx=target.x-player.position.x;dz=target.z-player.position.z;remaining=Math.hypot(dx,dz);}const length=Math.hypot(dx,dz);
const walk=mode2d&&window.M2D&&M2D.walkSpeed?M2D.walkSpeed():1.95;const step=Math.min(dt*(keys.has('Shift')?walk*5/1.95:walk),remaining);
if(target){
 // Each straight segment was checked against the same static collision mask.
 const fraction=remaining<=step?1:step/remaining;
 player.position.x+=dx*fraction;
 player.position.z+=dz*fraction;
 if(fraction===1){
  target=route.shift();
  if(!target&&!visitor)cancelRoute();
 }
}else if(length){
 walls.move(player.position,dx/length*step,dz/length*step);
}
moving=oldX!==player.position.x||oldZ!==player.position.z;
if(moving)player.rotation.y=Math.atan2(-dx,-dz);
if(typeof tickAI==='function')tickAI(dt);
if(window.MSys&&MSys.tickPet)MSys.tickPet();
if(window.MTitan&&MTitan.tick)MTitan.tick(dt);
const fighting=fight(dt);
if(moving||fighting)sitting=false;
if(wallet.tickVitals&&wallet.tickVitals(dt,sitting)){
 if(now>=regenSaveAt){wallet.commit(structuredClone(wallet.state));regenSaveAt=now+1000;}
 try{refresh();}catch(e){}
}
const skillClip=window.mhSkillClip&&now<window.mhSkillClip.until?window.mhSkillClip.name:null;
const atk=window.MSkills&&MSkills.attackClip?MSkills.attackClip():'m_gum_02.anm';
animateActor(dt,skillClip||(fighting?atk:moving?(keys.has('Shift')?'m003.anm':'m002.anm'):'m001.anm'));
player.position.y=elevation(player.position.x,player.position.z);pin.style.left=player.position.x/6.144+"%";pin.style.top=player.position.z/6.144+"%";const focus=player.position.clone().add(new THREE.Vector3(0,1.12,0));camera.position.copy(focus).add(new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch)*distance,Math.sin(pitch)*distance,Math.cos(yaw)*Math.cos(pitch)*distance));camera.lookAt(focus);sun.position.set(player.position.x-7,player.position.y+14,player.position.z+8);sun.target.position.copy(player.position);document.querySelector('#position').textContent=`X ${player.position.x.toFixed(1)} · Z ${player.position.z.toFixed(1)}`;document.querySelector('#state').textContent=fighting?'戰鬥':sitting?'打坐':search?'尋路中':now<failedUntil?'無法到達':moving?(keys.has('Shift')?'跑步':'行走'):'待機';document.querySelector('#heading').textContent=['北','東','南','西'][((Math.round(yaw/(Math.PI/2))%4)+4)%4];npcs.update(now);renderer.render(scene,camera);requestAnimationFrame(render);}
reset();
