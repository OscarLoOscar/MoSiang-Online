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
