const fs=require('node:fs'),assert=require('node:assert/strict');
const data=JSON.parse(fs.readFileSync('world.js','utf8').slice(12));
const walls=Function(fs.readFileSync('collision.js','utf8')+';return collision')()(data.blocked);
assert(walls.clear(94,84));
const p={x:94,z:84};
walls.move(p,0,-26);
assert(Math.abs(p.z-58)<.01);
walls.move(p,0,26);
assert(Math.abs(p.z-84)<.01);
for(const x of [89,101]){
 const q={x,z:84};
 assert(walls.clear(x,84));
 walls.move(q,0,-26);
 assert(q.z>64&&q.z<72);
}
const q={x:89,z:84};
walls.move(q,0,-26);
walls.move(q,-1,-1);
assert(q.x<88.1&&q.z>69);
assert(!walls.clear(1,1));
const {visible,routeTo}=Function(fs.readFileSync('path.js','utf8')+';return {visible,routeTo}')();
function plan(start,goal){
 const search=routeTo(walls,start,goal);
 let step;
 do step=search.next();while(!step.done);
 let prev=start;
 for(const point of step.value){
  assert(visible(walls,prev,point));
  prev=point;
 }
 return step.value;
}
const spawn={x:94,z:84};
assert.deepEqual(plan(spawn,{x:1,z:1}),[]);
assert.equal(plan(spawn,{x:94,z:58}).length,1);
for(const goal of [{x:104,z:56},{x:125,z:60}]){
 for(const [a,b] of [[spawn,goal],[goal,spawn]]){
  assert(!visible(walls,a,b));
  const path=plan(a,b);
  assert(path.length>1);
  assert.deepEqual(path.at(-1),b);
 }
}
const islands={clear:(x,z)=>x>0&&x<5&&z>0&&z<5&&(x<2||x>3)};
assert.deepEqual(routeTo(islands,{x:1,z:1},{x:4,z:1}).next().value,[]);
const npc=Function(fs.readFileSync('npc-data.js','utf8')+';return npcData')();
assert.equal(npc.actors.length,11);
for(const actor of npc.actors){
 assert(actor.text[0]);
 const model=npc.models[actor.ref];
 assert(model.parts.some(part=>{
  const frames=Buffer.from(part.frames,'base64');
  const size=part.uv.length*6;
  assert.equal(frames.length,model.length*size);
  return !frames.subarray(0,size).equals(frames.subarray(size,2*size));
 }));
 const path=plan(spawn,actor);
 assert.deepEqual(path.at(-1),actor);
}
const {catalog,inventory}=Function(fs.readFileSync('items-data.js','utf8')+';'+fs.readFileSync('trade.js','utf8')+';return {catalog,inventory}')();
let save=null;
const storage=()=>({getItem:()=>save,setItem:(key,value)=>{save=value}});
const account=inventory(catalog,storage),change=account.change;
assert.equal(Object.keys(catalog).length,24);
for(const item of Object.values(catalog)){
 assert(item.icon.startsWith('data:image/png'));
 assert(item.buy>=item.sell&&item.sell>0);
 if(item.mesh)for(const encoded of Object.values(item.mesh.frames)){
  assert.equal(Buffer.from(encoded,'base64').length%(item.mesh.uv.length*6),0);
 }
}
assert(change('buy',11000,74));
const poor=inventory(catalog,()=>({getItem:()=>JSON.stringify({silver:1,bag:{},gear:{}})}));
assert.equal(poor.change('buy',29000,73),'銀兩不足');
assert(change('sell',8000,74));
assert.equal(change('buy',11000,71),'');
assert.equal(change('equip',11000),'');
assert(change('sell',11000,71));
assert.equal(change('buy',17000,71),'');
assert.equal(change('equip',17000),'');
assert.equal(change('sell',11000,71),'');
assert.equal(change('buy',23000,72),'');
assert.equal(change('equip',23000),'');
assert.equal(change('buy',8002,74),'');
assert.equal(change('buy',8002,74),'');
assert.equal(change('sell',8002,74),'');
const restored=inventory(catalog,storage);
assert.deepEqual(restored.state,account.state);
assert.equal(restored.state.silver,50000-1360+34-590-3000+375);
assert.deepEqual(restored.state.gear,{'武器':17000,'衣服':23000});
assert.equal(restored.state.bag[8002],1);
assert.equal(restored.change('equip',17000),'');
assert(!restored.state.gear['武器']);
const full=inventory(catalog,()=>({getItem:()=>save,setItem:()=>{throw Error()}}));
assert(full.change('buy',8000,74));
assert.deepEqual(full.state,restored.state);
const legacy={silver:148000,bag:{11000:1,23000:1},gear:{武器:11000,衣服:23000}};
save=JSON.stringify(legacy);
const hero=inventory(catalog,storage);
assert.deepEqual(hero.state,{...legacy,hp:800,mp:300,xp:0,encounters:{}});
const act=(op,id)=>assert.equal(hero.change(op,id,catalog[id].merchant),'');
for(const id of [23050,25000,25050,27000,27050]){
 act('buy',id);act('equip',id);
}
const stats=()=>hero.stats(hero.state.gear);
assert.equal(stats().defense,19);
assert.equal(stats().hp,1272);
assert.equal(stats().mp,684);
assert.equal(stats().min,19);
assert.equal(stats().stamina,114);
for(const id of [8000,8003,8006,8007,8008])act('buy',id);
act('use',8000);assert.equal(hero.state.hp,900);
act('use',8003);assert.equal(hero.state.hp,1272);
assert(hero.change('use',8006));assert.equal(hero.state.bag[8006],1);
act('use',8007);assert.equal(hero.state.mp,400);
act('use',8008);assert.equal(hero.state.mp,684);
assert.deepEqual(inventory(catalog,storage).state,hero.state);
for(const id of [23050,25050,27050])act('equip',id);
assert.equal(hero.state.hp,1200);assert.equal(hero.state.mp,600);
assert.equal(stats().defense,0);
assert.deepEqual(inventory(catalog,storage).state,hero.state);
const {beasts,spawns,exchange,health}=Function(fs.readFileSync('monster-data.js','utf8')+';'+fs.readFileSync('combat.js','utf8')+';return {beasts,spawns,exchange,health}')();
for(const mob of spawns){
 assert(plan(spawn,mob).length,'unreachable '+mob.kind);
 const spec=beasts[mob.kind]||beasts[1];
 for(const clip of Object.values(spec.actions)){
  clip.frames.forEach((f,i)=>assert.equal(Buffer.from(f,'base64').length,clip.length*6*spec.parts[i].uv.length));
 }
}
const mob=spawns[0],next=structuredClone(hero.state),attr=hero.stats(next.gear);
const hit=exchange(next,mob,attr,1000,()=>0);
assert(hit.taken>0&&hit.hit>0);
assert.equal(hero.commit(next),'');
const resume=inventory(catalog,storage);
assert.equal(health(resume.state,mob,1001),beasts[1].hp-hit.hit);
while(health(next,mob,1001))exchange(next,mob,attr,1001,()=>0);
assert.equal(next.xp,beasts[1].xp);
assert.equal(next.silver,hero.state.silver+beasts[1].coins);
assert.equal(next.bag[8000],1);
assert.equal(exchange(next,mob,attr,1002),null);
assert.equal(health(next,mob,31001),beasts[1].hp);
next.hp=1;
exchange(next,mob,attr,31002,()=>0);
assert.equal(next.hp,0);
assert.equal(exchange(next,mob,attr,31003),null);

// Quest engine: #24 uses *ENDOTHERSUB / *STARTSUB; MAPCHANGE + REGENMONSTER hooks.
{
 const store={};
 const localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)}};
 const bag={};
 const wallet={
  state:{silver:50000,bag,gear:{},hp:800,mp:300,xp:0,encounters:{}},
  commit(next){this.state=next;return ''},
  stats(){return {hp:800}}
 };
 const listeners={};
 global.window=global;
 global.document={
  getElementById:()=>null,
  querySelector:()=>({appendChild(){}}),
  createElement:()=>({style:{},classList:{add(){},remove(){}},appendChild(){}}),
  dispatchEvent(){},
  addEventListener(){}
 };
 global.localStorage=localStorage;
 global.wallet=wallet;
 global.CustomEvent=function(name,init){this.type=name;this.detail=init&&init.detail};
 global.spawns=spawns;
 global.structuredClone=structuredClone;
 Function(fs.readFileSync('moxiang-quests.js','utf8'))();
 Function(fs.readFileSync('quests.js','utf8'))();
 assert(MQuests.accept(24,{silent:true}));
 MQuests.onTalk(250);
 assert.equal(MQuests.state.active[24].sub,1);
 assert.equal(MQuests.state.active[24].items[146],1);
 MQuests.onTalk(72);
 assert.equal(MQuests.state.active[24].sub,1,'TAKEITEM 25000 must block without the hat');
 wallet.state.bag[25000]=1;
 MQuests.onTalk(72);
 assert.equal(MQuests.statusOf(24),'done');
 assert.equal(wallet.state.bag[25000],undefined);
 assert.equal(MQuests.state.active[27].sub,1);
 assert.equal(MQuests.state.active[27].items[146],1);
 const regen=spawns.find(s=>s.questRegen===1);
 assert(regen&&!regen.regenOn);
 MQuests.onMapChange(72);
 assert.equal(MQuests.state.mapId,72);
 const q23=MoxiangQuests.get(23);
 assert(q23.subquests.some(s=>(s.triggers||[]).some(t=>(t.conditions||[]).some(c=>c.cmd==='@MAPCHANGE'))));
 const q30=MoxiangQuests.get(30);
 assert(q30.subquests.some(s=>(s.triggers||[]).some(t=>(t.actions||[]).some(a=>a.cmd==='*REGENMONSTER'))));
 regen.regenOn=true;
 assert.equal(health({encounters:{}},regen,1), (beasts[regen.kind]||beasts[1]).hp);
}
