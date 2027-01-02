'use strict';
const canvas=document.querySelector('#view'),notice=document.querySelector('#notice');
const walls=collision(world.blocked);
function elevation(){return 0;}
function vec(x=0,y=0,z=0){
 return {x,y,z,set(nx,ny,nz){this.x=nx;this.y=ny;this.z=nz;return this;},clone(){return vec(this.x,this.y,this.z);}};
}
const pin=document.querySelector('#pin');
const player={position:vec(94,0,84),rotation:{y:0}};
const destination={position:vec(),visible:false};
document.querySelector('#mini').onclick=e=>{
 const r=e.currentTarget.getBoundingClientRect();
 const x=1+(e.clientX-r.left)/r.width*612,z=1+(e.clientY-r.top)/r.height*612;
 if(!walls.clear(x,z))return;
 player.position.set(x,0,z);
 cancelRoute();
};
let last=0,target=null,moving=false,sitting=false,regenSaveAt=0;
function setSit(on){sitting=!!on&&!moving&&!(typeof enemy!=='undefined'&&enemy);if(sitting)cancelRoute();return sitting;}
window.MSit={toggle:()=>setSit(!sitting),isOn:()=>sitting,stop:()=>setSit(false)};
const keys=new Set();
const controlKeys=['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Shift'];
function reset(){const sp=window.LZ_SPAWN;player.position.set(sp?sp.x:94,0,sp?sp.z:84);player.rotation.y=0;cancelRoute();keys.clear();sitting=false;last=0;}
window.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]'))return;if(e.target instanceof Element&&e.target.matches('button,input,select'))return;const key=e.key.length===1?e.key.toLowerCase():e.key;if(key==='r'){e.preventDefault();setSit(!sitting);return;}if(controlKeys.includes(key)){e.preventDefault();keys.add(key);if(key!=='Shift'){sitting=false;cancelRoute();}}});
window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));
window.addEventListener('blur',()=>keys.clear());document.addEventListener('visibilitychange',()=>{keys.clear();last=0;});
for(const button of document.querySelectorAll('[data-key]')){button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);keys.add(button.dataset.key);if(button.dataset.key!=='Shift')cancelRoute();});for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,()=>keys.delete(button.dataset.key));}
document.querySelector('#reset').onclick=()=>{reset();};
document.querySelector('#fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{notice.textContent='此瀏覽器未支援全螢幕，仍可繼續操作。';}};
let search=null,route=[],failedUntil=0;
const npcs=createNPCs(),talk=document.querySelector('#talk');window.npcs=npcs;
let visitor=null;
function visit(actor){
 if(actor.monster&&(wallet.error||!health(wallet.state,actor,Date.now())))return;
 cancelRoute();visitor=actor;
 search=routeTo(walls,player.position.clone(),actor);
 destination.position.set(actor.x,0.02,actor.z);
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
document.querySelector('#bye').onclick=()=>{talk.hidden=true;};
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
function render(now){
 const oldX=player.position.x,oldZ=player.position.z;const dt=last?Math.min((now-last)/1000,.05):0;last=now;
 const right=Number(keys.has('d')||keys.has('ArrowRight'))-Number(keys.has('a')||keys.has('ArrowLeft')),forward=Number(keys.has('w')||keys.has('ArrowUp'))-Number(keys.has('s')||keys.has('ArrowDown'));
 let dx=right,dz=forward,remaining=Infinity;if(right||forward)cancelRoute();
 if(visitor&&Math.hypot(visitor.x-player.position.x,visitor.z-player.position.z)<=1.85&&visible(walls,player.position,visitor)){if(visitor.monster)engage(visitor);else greet(visitor);}
 advanceSearch(now);
 if(target){dx=target.x-player.position.x;dz=target.z-player.position.z;remaining=Math.hypot(dx,dz);}const length=Math.hypot(dx,dz);
 const walk=window.M2D&&M2D.walkSpeed?M2D.walkSpeed():1.95;const step=Math.min(dt*(keys.has('Shift')?walk*5/1.95:walk),remaining);
 if(target){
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
 pin.style.left=player.position.x/6.144+"%";pin.style.top=player.position.z/6.144+"%";
 document.querySelector('#position').textContent=`X ${player.position.x.toFixed(1)} · Z ${player.position.z.toFixed(1)}`;
 document.querySelector('#state').textContent=fighting?'戰鬥':sitting?'打坐':search?'尋路中':now<failedUntil?'無法到達':moving?(keys.has('Shift')?'跑步':'行走'):'待機';
 npcs.update(now);requestAnimationFrame(render);
}
if(notice)notice.textContent='';
reset();
