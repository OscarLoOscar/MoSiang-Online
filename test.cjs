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
