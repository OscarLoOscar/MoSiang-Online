// Visit every mask cell crossed by the player's centre, including corner ties.
function visible(walls,a,b){
 let x=Math.floor(a.x*10),z=Math.floor(a.z*10);
 const X=Math.floor(b.x*10),Z=Math.floor(b.z*10);
 const dx=(b.x-a.x)*10,dz=(b.z-a.z)*10,s=Math.sign(dx),t=Math.sign(dz);
 const free=(i,j)=>walls.clear((i+.5)/10,(j+.5)/10);
 if(!free(x,z))return false;
 while(x!==X||z!==Z){
  const u=x===X?Infinity:(x+(s>0)-a.x*10)/dx;
  const v=z===Z?Infinity:(z+(t>0)-a.z*10)/dz;
  if(Math.abs(u-v)<1e-10&&(!free(x+s,z)||!free(x,z+t)))return false;
  if(u<=v)x+=s;
  if(v<=u)z+=t;
  if(!free(x,z))return false;
 }
 return true;
}

// A* on half-unit centres. Yield between batches so a new click can cancel.
function* routeTo(walls,start,goal){
 if(!walls.clear(goal.x,goal.z))return [];
 if(visible(walls,start,goal))return [goal];
 const heap=[],cost=new Map(),parent=new Map();
 function offer(p,prev,g){
  const id=Math.floor(p.z*2)*1230+Math.floor(p.x*2);
  cost.set(id,g);parent.set(id,prev);
  const node={p,id,g,f:g+Math.hypot(goal.x-p.x,goal.z-p.z)};
  let i=heap.length;
  while(i&&heap[(i-1)>>1].f>node.f){
   heap[i]=heap[(i-1)>>1];i=(i-1)>>1;
  }
  heap[i]=node;
 }
 function pop(){
  const top=heap[0],last=heap.pop();
  if(heap.length){
   let i=0;
   while(2*i+1<heap.length){
    let j=2*i+1;
    if(heap[j+1]?.f<heap[j].f)j++;
    if(heap[j].f>=last.f)break;
    heap[i]=heap[j];i=j;
   }
   heap[i]=last;
  }
  return top;
 }
 const offsets=[-1,0,1];
 for(const i of offsets)for(const j of offsets){
  const p={x:(Math.floor(start.x*2)+i+.5)/2,z:(Math.floor(start.z*2)+j+.5)/2};
  if(visible(walls,start,p))offer(p,null,Math.hypot(start.x-p.x,start.z-p.z));
 }
 let count=0;
 while(heap.length){
  if(++count%512===0)yield;
  const node=pop(),{p,g,id}=node;
  if(g!==cost.get(id))continue;
  if(Math.hypot(goal.x-p.x,goal.z-p.z)<.8&&visible(walls,p,goal)){
   const points=[goal];
   for(let n=node;n;n=parent.get(n.id))points.push(n.p);
   const result=[];
   let anchor=start;
   while(points.length){
    let next=points.pop();
    while(points.length&&visible(walls,anchor,points.at(-1)))next=points.pop();
    result.push(next);anchor=next;
   }
   return result;
  }
  for(const i of offsets)for(const j of offsets){
   if(!i&&!j)continue;
   const d=g+(i&&j?Math.SQRT1_2:.5);
   if(d>=(cost.get(id+i+j*1230)??Infinity))continue;
   const q={x:p.x+i*.5,z:p.z+j*.5};
   if(visible(walls,p,q))offer(q,node,d);
  }
 }
 return [];
}
