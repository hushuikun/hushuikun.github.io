// The renderer, hints and route validator all use these same grid transitions.
function createRules(){
 const arrows='^>v<';
 function board(rows){
  const w=Math.max(...rows.map(s=>s.length)),tiles=rows.map(s=>s.padEnd(w,'#')).join('');
  const b=[],targets=[],gates={},first={};
  let p;
  for(let i=0;i<tiles.length;i++){
   const c=tiles[i];
   if('@+'.includes(c))p=i;
   if('$*r'.includes(c))b.push(i);
   if('.*+!o'.includes(c))targets.push(i);
   if(/[A-Z0-9]/.test(c)){
    if(first[c]!==undefined){gates[i]=first[c];gates[first[c]]=i}
    else first[c]=i;
   }
  }
  return {w,tiles,b,p,targets,gates,red:b.map(x=>tiles[x]==='r'),d:[-w,1,w,-1],switches:tiles.includes('!')};
 }
 const active=(g,b)=>g.switches&&b.some(x=>g.tiles[x]==='!');
 const fits=(g,x,i)=>g.red[i]?g.tiles[x]==='o':'.*+!'.includes(g.tiles[x]);
 const cleared=(g,b)=>b.every((x,i)=>fits(g,x,i));
 function move(g,p,b,d,trace){
  const {tiles:t,gates}=g,dx=g.d[d],n=p+dx;
  const free=x=>!!t[x]&&t[x]!=='#'&&(!'|='.includes(t[x])||active(g,b));
  if(!free(n)||(t[n]==='}'&&d!==1)||(t[n]==='{'&&d!==3))return null;
  const j=b.indexOf(n);
  let next=b,exit=n;
  if(j!==-1){
   let x=n+dx,k=d;
   const ok=y=>free(y)&&!b.includes(y)&&y!==n&&!(t[y]==='}'&&k!==1)&&!(t[y]==='{'&&k!==3);
   if(!ok(x))return null;
   for(let count=0; ;count++){
    if(count>=t.length)return null;
    if(trace)trace.push(x);
    const belt=arrows.indexOf(t[x]);
    if(belt>=0)k=belt;
    else if(t[x]!=='~')break;
    const y=x+g.d[k];
    if(!ok(y))break;
    x=y;
   }
   if(/[A-Z]/.test(t[x])&&gates[x]!==undefined&&!b.includes(gates[x])&&gates[x]!==n)x=gates[x];
   next=b.slice();next[j]=x;
   // A closed gate cannot trap an occupant.
   if(g.switches&&!active(g,next)&&next.some(y=>'|='.includes(t[y])))return null;
  }
  if(gates[n]!==undefined&&!next.includes(gates[n]))exit=gates[n];
  if(g.switches&&'|='.includes(t[exit])&&!active(g,next))return null;
  return {p:exit,b:next,j};
 }
 // Yield regularly for WebViews without worker support. A capped search is inconclusive.
 function* search(g,p,b,limit=300000){
  const colored=g.red.includes(true);
  const key=(p,b)=>{
   const a=colored?b:b.slice().sort((a,c)=>a-c);
   return a.reduce((n,x)=>n*256+x,p);
  };
  const q=[{p,b,prev:-1}],seen=new Set([key(p,b)]);
  for(let i=0;i<q.length;i++){
   if(i&&i%600===0)yield;
   const node=q[i];
   if(cleared(g,node.b)){
    let path='';
    for(let k=i;k>0;k=q[k].prev)path=q[k].d+path;
    return path;
   }
   if(seen.size>=limit)return null;
   for(let d=0;d<4;d++){
    const s=move(g,node.p,node.b,d);
    if(!s)continue;
    const id=key(s.p,s.b);
    if(seen.has(id))continue;
    seen.add(id);
    q.push({p:s.p,b:s.b,prev:i,d});
   }
  }
  return false;
 }
 function solve(...args){
  const it=search(...args);
  let r;do{r=it.next()}while(!r.done);
  return r.value;
 }
 return {board,active,fits,cleared,move,search,solve};
}
const Rules=createRules();
if(typeof module!=='undefined')module.exports=Rules;
