function collision(encoded){
 const mask=atob(encoded);
 function clear(x,z){
  const i=Math.floor(x*10),j=Math.floor(z*10);
  if(i<3||j<3||i>=6141||j>=6141)return false;
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
   const bit=(j+b)*6144+i+a;
   if(mask.charCodeAt(bit>>3)&(128>>(bit&7)))return false;
  }
  return true;
 }
 function move(p,dx,dz){
  const n=Math.ceil(Math.hypot(dx,dz)/.08);
  for(let i=0;i<n;i++){
   if(clear(p.x+dx/n,p.z))p.x+=dx/n;
   if(clear(p.x,p.z+dz/n))p.z+=dz/n;
  }
 }
 return {clear,move};
}
