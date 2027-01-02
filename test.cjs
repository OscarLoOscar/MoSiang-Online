const fs=require('node:fs'),assert=require('node:assert/strict');
global.window=global;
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
const {catalog,inventory}=Function('window', fs.readFileSync('items-data.js','utf8')+';'+fs.readFileSync('school-weapons.js','utf8')+';'+fs.readFileSync('quest-items.js','utf8')+';'+fs.readFileSync('drops-data.js','utf8')+';'+fs.readFileSync('mall-data.js','utf8')+';'+fs.readFileSync('mix-data.js','utf8')+';'+fs.readFileSync('pet-data.js','utf8')+';'+fs.readFileSync('catalog-extra.js','utf8')+';'+fs.readFileSync('trade.js','utf8')+';return {catalog,inventory}')(global);
let save=null;
const storage=()=>({getItem:()=>save,setItem:(key,value)=>{save=value}});
const account=inventory(catalog,storage),change=account.change;
assert(catalog[19000]&&catalog[19000].merchant===71);
assert.equal(catalog[19000].bonus.min,13);
assert.equal(catalog[19000].bonus.max,15);
assert(catalog[21000]&&catalog[21050]);
assert.equal(catalog[21000].bonus.min,11);
assert(Object.keys(catalog).length>=33);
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
hero.state.mp=100;hero.state.hp=1000;
assert.equal(hero.tickVitals(1,false),true);
assert.equal(hero.state.mp,103);
assert.equal(hero.state.hp,1000);
assert.equal(hero.tickVitals(1,true),true);
assert.equal(hero.state.mp,118);
assert.equal(hero.state.hp,1010);
hero.state.mp=600;hero.state.hp=1200;
assert.equal(hero.tickVitals(1,true),false);
assert.equal(stats().defense,0);
assert.deepEqual(inventory(catalog,storage).state,hero.state);
const {beasts,spawns,exchange,health}=Function('window', fs.readFileSync('monster-data.js','utf8')+';'+fs.readFileSync('drops-data.js','utf8')+';'+fs.readFileSync('combat.js','utf8')+';return {beasts,spawns,exchange,health}')(global);
const field=spawns.filter(s=>!s.questRegen);
assert.equal(field.length,42);
for(const kind of [1,2,3,4,5]){
 const n=field.filter(s=>s.kind===kind).length;
 assert(n>=4&&n<=14,'kind '+kind+' count '+n);
}
assert.equal(field.filter(s=>s.kind===1).length,11);
assert.equal(field.filter(s=>s.kind===3).length,10);
assert.equal(field.filter(s=>s.kind===5).length,9);
const gates=[[186,76],[121.3,244.6],[60.9,241.5],[188.5,55.9],[94,84]];
for(const mob of field){
 assert(gates.every(([x,z])=>Math.hypot(mob.x-x,mob.z-z)>=20),'gate spawn '+mob.id);
}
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
assert.equal(next.silver,hero.state.silver+MONSTER_INFO[1].coinsMin);
assert.equal(next.bag[8000]||0,0);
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
 Function(fs.readFileSync('moxiang-world.js','utf8'))();
 Function(fs.readFileSync('progression.js','utf8'))();
 assert.equal(MProg.table.length,105);
 assert.equal(MProg.info(0).level,1);
 assert.equal(MProg.info(24).level,2);
 Function(fs.readFileSync('quests.js','utf8'))();
 assert.equal(MQuests.accept(26,{silent:true}),false);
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
 MQuests.onTalk(79);
 assert.equal(MQuests.statusOf(27),'done');
 assert.equal(MQuests.state.active[28].sub,1);
 MQuests.onTalk(77);
 assert.equal(MQuests.statusOf(28),'done');
 assert.equal(MQuests.state.active[26].sub,1);
 MQuests.onTalk(74);
 assert.equal(MQuests.state.active[26].sub,1,'TAKEITEM 8000 x10 must block');
 wallet.state.bag[8000]=10;
 MQuests.onTalk(74);
 assert.equal(MQuests.statusOf(26),'done');
 assert.equal(wallet.state.bag[8000],undefined);
 wallet.state.xp=207164;
 assert(MQuests.accept(51,{silent:true}));
 MQuests.onTalk(235);
 assert.equal(MQuests.state.active[51].sub,1);
 MQuests.onKill(23);
 assert.equal(MQuests.state.active[51].counters[1],1);
 MQuests.state.active[21]={id:21,sub:4,counters:{},items:{138:2,139:1,140:1},fired:[]};
 const silver0=wallet.state.silver;
 MQuests.onTalk(18);
 assert.equal(wallet.state.silver,silver0+2*300+500+1000);
 MQuests.state.active[203]={id:203,sub:10,counters:{},items:{903:1,934:20,935:20,936:20,937:20,938:20,939:20,940:20,941:20},fired:[]};
 MQuests.onTalk(31);
 assert.equal(MQuests.statusOf(203),'done');
 assert.equal(MQuests.statusOf(200),'done');
 MQuests.state.active[502]={id:502,sub:4,counters:{},items:{},fired:[]};
 MQuests.onMapChange(17);
 assert.equal(MQuests.state.loginMap,17);
 MQuests.state.active[23]={id:23,sub:12,counters:{},items:{145:1},fired:[]};
 MQuests.onGameEnter();
 assert.equal(MQuests.statusOf(23),'done');
 wallet.state.xp=677;
 assert(MQuests.accept(3,{silent:true}));
 assert(spawns.some(s=>s.kind===8&&!s.questRegen));
 wallet.state.xp=398;
 assert(MQuests.accept(4,{silent:true}));
 MQuests.onTalk(79);
 MQuests.onTalk(77);
 assert.deepEqual(MQuests.state.active[4].subs.slice().sort((a,b)=>a-b),[2,3,4,5,6,7]);
 assert.equal(catalog[10000].name,'金鐘罩');
 assert.equal(catalog[53159].merchant,235);
 MQuests.state.active[51]={id:51,sub:0,subs:[0],counters:{},items:{},fired:[]};
 MQuests.onTalk(235);
 assert.equal(MQuests.state.active[51].sub,1);
 assert(MQuests.state.timers[51]>Date.now());

 const regen=spawns.find(s=>s.questRegen===1);
 assert(regen&&!regen.regenOn);
 MQuests.onMapChange(72);
 assert.equal(MQuests.state.mapId,72);
 const q23=MoxiangQuests.get(23);
 assert(q23.subquests.some(s=>(s.triggers||[]).some(t=>(t.conditions||[]).some(c=>c.cmd==='@MAPCHANGE'))));
 const q30=MoxiangQuests.get(30);
 assert(q30.subquests.some(s=>(s.triggers||[]).some(t=>(t.actions||[]).some(a=>a.cmd==='*REGENMONSTER'))));
 regen.regenOn=true;
 assert.equal(health({encounters:{}},regen,1), (MONSTER_INFO[regen.kind]||MONSTER_INFO[1]).hp);
}

{
 Function(fs.readFileSync('suryun-data.js','utf8'))();
 Function(fs.readFileSync('titan-data.js','utf8'))();
 Function(fs.readFileSync('titan-rule.js','utf8'))();
 Function(fs.readFileSync('titan-spell.js','utf8'))();
 assert.equal(SURYUN[100].stages[0].money,500);
 assert.equal(SURYUN[100].stages[1].money,3000);
 assert.equal(SURYUN[100].stages[2].money,5000);
 assert.equal(TITAN_LIST.length,57);
 assert.equal(TITAN_RULE.TITAN_MAINTAIN_TIME,600000);
 assert.equal(TITAN_SPELL[17],15);
 assert.equal(TITAN_SPELL[20],550);
 const store={};
 global.localStorage={getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
 global.wallet={state:{silver:1000},commit(next){this.state=next;return ''}};
 global.player={position:{x:94,z:84}};
 global.refresh=()=>{};
 Function(fs.readFileSync('titan.js','utf8'))();
 assert.equal(MTitan.spellCost(),15);
 global.LZ_MAP=99;
 assert.equal(MTitan.spellCost(),550);
 global.LZ_MAP=17;
 assert.equal(MTitan.recall(1),'');
 assert.equal(wallet.state.silver,985);
 assert.equal(MTitan.state().id,1);
 assert.equal(MTitan.state().fuel,100);
 MTitan.dismiss();
 assert.equal(MTitan.state(),null);
 const need=JSON.parse(fs.readFileSync('asset-need.json','utf8'));
 assert(need.ttbCopied.includes(17));
 assert(need.bgm.includes('bg_17.mp3'));
 assert.equal(need.skillWavs.length,22);
 assert(fs.existsSync('maps/client/17.ttb'));
 assert(fs.existsSync('audio/bgm/bg_field.mp3'));
}
{
 const html=fs.readFileSync('index.html','utf8');
 assert(!html.includes('three.min.js'));
 assert(!html.includes('fx3d.js'));
 assert(!html.includes('character.js'));
 assert(html.includes('class="mode-2d"'));
 assert(html.includes('mode2d.js'));
 assert(html.includes("raw.indexOf('?')"));
 assert(html.indexOf('moxiang-world.js') < html.indexOf('npc.js'));
}
{
 const combat=fs.readFileSync('combat.js','utf8');
 assert(combat.includes('window.LZ_MAP!==17)spawns.length=0'));
 const npc=fs.readFileSync('npc.js','utf8');
 assert(npc.includes('MoxiangWorld.npcsInMap'));
}
