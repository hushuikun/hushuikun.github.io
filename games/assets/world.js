// Low-poly scenery. Geometry and textures are shared across puzzles, scenery instances
// and weather belong to the current room only.
function createWorld(scene,hemisphere,sun,torch,renderer){
 const T=THREE,pi=Math.PI;
 const instancing=!renderer.extensions||renderer.capabilities.isWebGL2||renderer.extensions.has('ANGLE_instanced_arrays');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const themes=[
  // wall, floor, trim, cornice, trees / ornament, sky
  [0xffe2bc,0xfff0d2,0xad695a,0xffefd4,0x77b680,'#3897dc'],
  [0xf2c3bd,0xffe6d5,0x9b5868,0xffeedf,0xf17e9e,'#9588d6'],
  [0xb2a6db,0xddd7f2,0x514888,0xd8d4fd,0x8b66ee,'#554eb3'],
  [0xc6d6e9,0xe7edf8,0x435678,0xf5fbff,0x397e88,'#2489cc'],
  [0xe0a482,0xffddbb,0x614859,0xffbc79,0x54959a,'#517a9c'],
  [0x8796c3,0xd1def5,0x37345f,0xf7c679,0x8389ff,'#373285']
 ];
 const times=['Daylight','Dusk','Moonlight'];
 let seed,root,theme,phase,puffs=[],spin=[],drift=[],snow,targets=[],batches,owned=[];
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const m=(color=0xffffff)=>new T.MeshLambertMaterial({color});
 const lit=color=>new T.MeshBasicMaterial({color});
 const polish=color=>new T.MeshPhongMaterial({color,specular:0x73685a,shininess:22});
 const box=new T.BoxGeometry(),plane=new T.PlaneGeometry(),cone=new T.ConeGeometry(1,1,8);
 const sphere=new T.IcosahedronGeometry(1,0),jewel=new T.OctahedronGeometry(1);
 const barrel=new T.CylinderGeometry(1,1,1,10);
 const wheel=new T.TorusGeometry(.38,.068,6,20);
 const steam=new T.MeshBasicMaterial({color:0xffebd7,transparent:true,opacity:.22,depthWrite:false});
 const golden=polish(0xf6b861),dark=m(0x193957),trim=m(),cap=m(),leaf=m(),cream=m(0xffefd9);
 const petal=m(0xffc2d2),bark=m(0x885169),glint=lit(0xffdd8e),rose=lit(0xff689a);
 const crystal=lit(0xc3f5ff),midnight=lit(0x9185ed);
 const wall=m(),floor=m(),body=polish(0x349e99),roseBody=polish(0xf04b7d),onBody=polish(0xfbb32e);
 const inset=m(0x15425b),outline=m(0x81dfd7),ivory=lit(0xfff6cb);
 function texture(draw){
  const c=document.createElement('canvas');c.width=c.height=512;
  draw(c.getContext('2d'));
  const t=new T.CanvasTexture(c);t.anisotropy=Math.min(4,renderer.capabilities?.getMaxAnisotropy?.()||1);
  return t;
 }
 function gradient(g,...colors){
  const gr=g.createLinearGradient(0,0,0,512);
  colors.forEach((c,i)=>gr.addColorStop(i/(colors.length-1),c));
  g.fillStyle=gr;g.fillRect(0,0,512,512);
 }
 function line(g,c,w,...path){
  g.lineWidth=w;g.strokeStyle=c;g.beginPath();for(const p of path)g.lineTo(...p);g.stroke();
 }
 function disc(g,x,y,r,c){
  g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,pi*2);g.fill();
 }
 const glow=texture(g=>{
  const gr=g.createRadialGradient(256,256,0,256,256,256);
  gr.addColorStop(0,'white');gr.addColorStop(.33,'#ffffff70');gr.addColorStop(1,'#ffffff00');
  g.fillStyle=gr;g.fillRect(0,0,512,512);
 });
 const petals=texture(g=>{
  g.fillStyle='white';g.beginPath();g.ellipse(256,256,214,102,-.7,0,2*pi);g.fill();
 });
 const shade=new T.MeshBasicMaterial({color:0x25223e,map:glow,transparent:true,opacity:.64,depthWrite:false});
 const aura=color=>new T.SpriteMaterial({color,map:glow,opacity:.53,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 const warm=aura(0xffad48),pink=aura(0xff589d);
 wall.map=texture(g=>{
  gradient(g,'#adb2ca','#fffefe','#e6e6ea','#a3acc0');
  for(let i=1;i<=6;i++){
   const y=i*512/6;
   line(g,'#58638252',4,[0,y],[512,y]);line(g,'#ffffff8c',3,[0,y+4],[512,y+4]);
   for(let x=i%2*128;x<512;x+=256)line(g,'#5664824f',4,[x,y-85],[x,y]);
  }
 });
 floor.map=texture(g=>{
  gradient(g,'#e4e6ed','#ffffff','#edf0fb');
  g.lineWidth=8;g.strokeStyle='#8992a6';g.strokeRect(0,0,512,512);
  g.lineWidth=4;g.strokeStyle='white';g.strokeRect(7,7,498,498);
 });
 const ice=m(0xffffff);
 ice.map=texture(g=>{
  gradient(g,'#139dc8','#5ae2ed','#29b9ef');g.strokeStyle='#cbffff';g.lineWidth=12;g.strokeRect(2,2,508,508);
  for(let x=65;x<1000;x+=125)line(g,'#ffffff36',24,[x,0],[x-512,512]);
  g.translate(256,256);
  for(let i=0;i<6;i++){
   line(g,'#efffffeb',12,[0,0],[0,-130]);line(g,'#efffffeb',10,[-40,-101],[0,-64],[40,-101]);g.rotate(pi/3);
  }
 });
 // A sky sphere follows the player's position while its compass orientation stays fixed.
 const skyMat=new T.MeshBasicMaterial({side:T.BackSide,fog:false,depthWrite:false});
 const sky=new T.Mesh(new T.SphereGeometry(65,64,32),skyMat);
 sky.renderOrder=-10;
 scene.add(sky);
 function skyTexture(){
  const c=document.createElement('canvas');c.width=2048;c.height=1024;
  const g=c.getContext('2d'),high=theme===5||theme===2;
  const colors=phase===2?['#10102b','#151d46','#565f9b','#e4a0a3']:
    phase===1?['#302a62','#804793','#e87a8c','#ffce8a']:
    [high?'#241b52':'#2352b0',themes[theme][5],high?'#908deb':'#74ceee','#ffeed8'];
  const gr=g.createLinearGradient(0,125,0,586);
  colors.forEach((col,i)=>gr.addColorStop(i/3,col));
  g.fillStyle=gr;g.fillRect(0,0,2048,1024);
  if(phase===2||high){
   for(let i=0;i<1750;i++)disc(g,rand()*2048,rand()*490,rand()*1.12,'#fffbd8ba');
   if(theme===5)for(let i=0;i<25;i++){
    const x=36+rand()*2010,y=240+rand()*196;
    line(g,'#baf2ff91',1,[x-24,y+14],[x,y]);disc(g,x-24,y+14,1.2,'#edf9ff');
   }
  }
  if(phase===2){
   g.save();g.translate(1610,394);
   g.fillStyle='#fff1b6';g.beginPath();g.arc(0,0,18,-1.53,.91,true);
   g.bezierCurveTo(-6,12,-10,-8,1,-18);g.fill();g.restore();
  }else if(phase===1){
   disc(g,1585,406,24,'#ffbb7d6c');disc(g,1585,406,18,'#ffe6a5');
  }
  if(!high&&phase!==2)for(let i=0;i<26;i++){
   const x=25+rand()*1878,y=rand()*110+341;
   g.fillStyle='#fff5d953';g.beginPath();
   for(let j=0;j<6;j++){g.moveTo(x+j*12+19,y);g.ellipse(x+j*12,y,19,3+rand()*7,0,0,pi*2)}
   g.fill();
  }
  const t=new T.CanvasTexture(c);t.generateMipmaps=false;t.minFilter=T.LinearFilter;return t;
 }
 function mesh(geo,mat,x,y,z,parent=root){
  const a=new T.Mesh(geo,mat);a.position.set(x,y,z);parent.add(a);return a;
 }
 function halo(x,y,z,size,mat,parent=root){
  const a=new T.Sprite(mat);a.position.set(x,y,z);a.scale.setScalar(size);parent.add(a);return a;
 }
 // Batch repeated scenery by geometry and material, with a fallback for older WebViews.
 function put(geo,mat,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0){
  const id=geo.id+'-'+mat.id;
  if(!batches.has(id))batches.set(id,{geo,mat,matrices:[]});
  const o=new T.Object3D();o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,ry,rz);o.updateMatrix();
  batches.get(id).matrices.push(o.matrix);
 }
 function flush(){
  for(const {geo,mat,matrices} of batches.values()){
   if(instancing&&matrices.length>1){
    const a=new T.InstancedMesh(geo,mat,matrices.length);
    a.frustumCulled=false;
    matrices.forEach((v,i)=>a.setMatrixAt(i,v));root.add(a);owned.push(a);
   }else for(const v of matrices){
    const a=mesh(geo,mat,0,0,0);a.matrix.copy(v);a.matrixAutoUpdate=false;
   }
  }
  batches.clear();
 }
 function begin(index,parent,skin){
  for(const a of owned)a.dispose?.();
  owned=[];puffs=[];spin=[];drift=[];targets=[];snow=null;root=parent;batches=new Map();
  theme=Math.floor(index/10);phase=index%10<4?0:index%10<7?1:2;
  seed=712+index*51;
  const t=themes[theme];
  [wall,floor,trim,cap,leaf].forEach((a,i)=>a.color.setHex(t[i]));
  body.color.setHex(skin||0x349e99);
  if(skyMat.map)skyMat.map.dispose();
  skyMat.map=skyTexture();
  scene.fog=new T.Fog([0xcadff7,0xedb19c,0x6472ab][phase],3.5,14);
  hemisphere.color.setHex([0xf3f8ff,0xffdfde,0xb0bdff][phase]);
  hemisphere.groundColor.setHex([0xaaa4c7,0xb893bb,0x656ab1][phase]);
  hemisphere.intensity=[.69,.61,.55][phase];
  sun.color.setHex([0xffedd5,0xffb274,0x94dfff][phase]);sun.position.set(-3,phase===1?3:7,-4);
  sun.intensity=[.6,.59,.44][phase];torch.intensity=[.13,.17,.25][phase];
  torch.color.setHex(phase===2?0xc3dcff:0xffe6c0);
  return times[phase];
 }
 function rotor(x,y,z,angle,gear){
  const hub=new T.Group();hub.position.set(x,y,z);hub.rotation.y=angle;root.add(hub);
  const rotor=new T.Group();hub.add(rotor);spin.push(rotor);
  if(gear)mesh(wheel,golden,0,0,0,rotor);
  const n=gear?10:4;
  for(let j=0;j<n;j++){
   const a=2*pi*j/n;
   const blade=mesh(box,gear?golden:cream,.41*Math.sin(a),.41*Math.cos(a),0,rotor);
   blade.scale.set(.108,gear?.18:.74,.07);blade.rotation.z=-a;
  }
  mesh(sphere,trim,0,0,.02,rotor).scale.setScalar(.12);
  if(gear)for(let j=0;j<3;j++){
   const bar=mesh(box,golden,0,0,0,rotor);bar.scale.set(.07,.72,.04);bar.rotation.z=j*pi/3;
  }
 }
 function landmark(x,z,y,angle,index){
  const nx=Math.sin(angle),nz=Math.cos(angle);
  switch(theme){
   case 0: // Windmills and grassy floating islets
    put(cone,bark,x,y-.52,z,.79,.98,.79,pi);
    put(barrel,leaf,x,y,z,.8,.2,.8);
    if(index%3===0){
     put(cone,cream,x,y+.57,z,.56,2.6,.56);
     put(cone,trim,x,y+1.39,z,.46,.61,.46);
     rotor(x+nx*.43,y+1.05,z+nz*.43,angle,false);
    }else{
     put(barrel,bark,x,y+.32,z,.08,.72,.08);
     put(sphere,leaf,x,y+.87,z,.49,.62,.49);
    }
    break;
   case 1:
    put(barrel,bark,x,y+.18,z,.11,1.6,.11);
    for(let j=0;j<7;j++){
     const a=j*pi/3;
     put(sphere,j%2?petal:leaf,x+Math.sin(a)*.58,y+.72+rand()*.64,z+Math.cos(a)*.51,.71,.6,.7,0,a);
    }
    break;
   case 2:
    put(barrel,trim,x,y+.1,z,.45,2,.45);
    put(cone,leaf,x,y+1.56,z,.62,1.15,.62);
    put(jewel,glint,x,y+2.19,z,.09,.21,.09);
    for(let j=0;j<6;j++){
     const a=j*pi/3;
     put(box,midnight,x+.44*Math.sin(a),y+.65,z+.44*Math.cos(a),.14,.36,.05,0,a);
    }
    put(jewel,crystal,x+.7*nx,y+.42,z+.7*nz,.19,.56,.19);
    break;
   case 3:
    for(let j=0;j<3;j++){
     const h=y+.42*j,r=.77-.14*j;
     put(cone,leaf,x,h,z,r,1.31,r);
     put(cone,cap,x,h+.13,z,r*.92,1.17,r*.92);
    }
    break;
   case 4:
    put(barrel,trim,x,y+.23,z,.36,2.8,.36);
    for(let j=0;j<3;j++){
     const puff=mesh(sphere,steam,x,y+1.76,z);
     puffs.push([puff,y+1.64,j*.33+index*.2]);
    }
    for(let j=0;j<3;j++)put(barrel,golden,x,y+.34+j*.59,z,.41,.115,.41);
    if(index%3===0)rotor(x+nx*.5,y+.8,z+nz*.5,angle,true);
    else put(barrel,leaf,x+.47,y+.12,z,.16,2,.16);
    break;
   case 5:{
    put(barrel,trim,x,y+.17,z,.23,2,.23);
    put(barrel,cap,x,y+1.12,z,.34,.16,.34);
    put(wheel,golden,x,y+1.72,z,1.14,1.14,.6,0,angle);
    const star=mesh(jewel,crystal,x,y+1.72,z);
    star.scale.set(.16,.34,.16);drift.push([star,y+1.72]);
    put(jewel,leaf,x+.62,y+.69,z+.42,.23,.48,.23,.1,0,.21);
    break;
   }
  }
 }
 function build(walls,floorCells,tiles){
  const h=walls.length,w=walls[0].length;
  const pass=(x,z)=>floorCells[z]?.[x];
  for(let z=0;z<h;z++)for(let x=0;x<w;x++){
   if(floorCells[z][x]&&!'~!^v<>{}='.includes(tiles[z*w+x])){
    put(plane,floor,x,0,z,1,1,1,-pi/2);
   }
   if(!walls[z][x])continue;
   const outer=!x||!z||x===w-1||z===h-1;
   const height=outer?1.27:1.77;
   put(box,wall,x,height/2,z,1,height,1);
   put(box,trim,x,.071,z,1.025,.142,1.025);
   put(box,trim,x,height,z,1.036,.105,1.036);
   put(box,cap,x,height+.088,z,1.057,.092,1.057);
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    if(!pass(x+dx,z+dz))continue;
    put(plane,shade,x+dx*.53,.006,z+dz*.53,dx?1.36:2.12,dx?2.12:1.36,1,-pi/2);
    const px=x+(dx||1)*.49,pz=z+(dz||1)*.49;
    put(box,cap,px,height/2,pz,.092,height,.092);
    if(theme===1){
     for(let j=0;j<6;j++)put(sphere,j%3?petal:leaf,px+dx*.09+rand()*.12,height-j*.074,pz+dz*.09+rand()*.12,.076);
    }
    if(theme===2||theme===5){
     const mx=x+dx*.51,mz=z+dz*.51;
     if(theme===2)put(jewel,midnight,mx,1.06,mz,.052,.142,.052);
     else{
      put(jewel,midnight,mx,1.08,mz,.032,.109,.032);
      put(jewel,midnight,mx,1.08,mz,dx?.026:.085,.028,dz?.026:.085);
      put(sphere,crystal,mx+dz*.13,1.14,mz+dx*.13,.015);
      put(sphere,crystal,mx-dz*.085,.987,mz-dx*.085,.012);
     }
    }
    if(theme===4)put(barrel,golden,px,height*.48,pz,.068,height*.92,.068);
   }
   if(outer&&(x+z)%3===1){
    put(barrel,trim,x,height+.25,z,.068,.32,.068);
    put(barrel,glint,x,height+.43,z,.097,.21,.097);
    put(cone,trim,x,height+.61,z,.172,.158,.172);
    halo(x,height+.43,z,.93,warm);
   }
  }
  let index=0;
  for(let side=0;side<4;side++){
   const len=side%2?h:w;
   for(let i=0;i<len;i+=theme===3?1:2){
    const x=[i,w+.51,i,-1.51][side],z=[-1.51,i,h+.51,i][side];
    landmark(x,z,1.12+rand()*.81,-side*pi/2,index++);
   }
  }
  flush();
  // A single point cloud per room. All effects stay clear of the player's face.
  const n=theme===3?114:56,coords=new Float32Array(n*3);
  for(let i=0;i<n;i++){
   coords[3*i]=rand()*(w-1);coords[3*i+1]=rand()*3.6+.33;coords[3*i+2]=rand()*(h-1);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(coords,3));
  const mat=new T.PointsMaterial({map:theme===1?petals:glow,color:[0xffe9ac,0xff89b4,0xb99dff,0xffffff,0xffc17c,0xd5edff][theme],
   size:theme===1?.052:.044,transparent:true,opacity:.86,depthWrite:false});
  snow=new T.Points(geo,mat);snow.frustumCulled=false;root.add(snow);owned.push(geo,mat);
 }
 function target(x,z,isRose){
  const aura=halo(x,.77,z,1.18,isRose?pink:warm);
  const ring=mesh(wheel,isRose?rose:glint,x,.075,z);
  ring.rotation.x=pi/2;ring.scale.set(.95,.95,.28);
  targets.push({aura,ring});
 }
 function frame(now,dt,camera){
  sky.position.copy(camera.position);
  if(reduced)return;
  for(const [puff,y,offset] of puffs){
   const t=(now/3200+offset)%1;
   puff.position.y=y+t*1.19;
   puff.scale.setScalar(.32*Math.sin(pi*t));
  }
  for(const o of spin)o.rotation.z=now*(theme===4?.00032:.00057);
  for(const [o,y] of drift){o.position.y=y+.075*Math.sin(now/600);o.rotation.y=now/700}
  for(const {aura} of targets)aura.scale.setScalar(1.1+.11*Math.sin(now/390));
  const pos=snow.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
   const speed=theme===3||theme===1?-.29:.15;
   const y=pos.getY(i)+speed*dt*(1+i%4*.27);
   pos.setY(i,y<.28?4:y>4?.28:y);
  }
  pos.needsUpdate=true;
 }
 // Round the outside edges once, then reuse the model on every load.
 function rounded(w,h,d,r){
  const geo=new T.BoxGeometry(w,h,d,4,4,4),p=geo.attributes.position,n=geo.attributes.normal;
  const lim=new T.Vector3(w/2-r,h/2-r,d/2-r),neg=lim.clone().negate();
  for(let i=0;i<p.count;i++){
   const v=new T.Vector3().fromBufferAttribute(p,i);
   for(const k of ['x','y','z'])if(v[k])v[k]=Math.sign(v[k])*(lim[k]+(Math.abs(v[k])>(lim[k]+r)*.75?r:0));
   const q=v.clone().clamp(neg,lim);
   v.sub(q);
   if(v.lengthSq()<1e-12)v.fromBufferAttribute(n,i);
   v.normalize();n.setXYZ(i,v.x,v.y,v.z);q.addScaledVector(v,r);p.setXYZ(i,q.x,q.y,q.z);
  }
  return geo;
 }
 const core=rounded(.73,.73,.73,.062),rail=rounded(.082,.73,.082,.024),corner=rounded(.12,.12,.12,.024);
 // One indexed mesh per material for the rigid frame and repeated face details.
 function combine(parts){
  const pos=[],normal=[],indices=[];
  for(const [g,x,y,z,rx=0,ry=0,rz=0] of parts){
   const v=new T.Vector3(),e=new T.Euler(rx,ry,rz),offset=pos.length/3;
   for(let i=0;i<g.attributes.position.count;i++){
    v.fromBufferAttribute(g.attributes.position,i).applyEuler(e);pos.push(v.x+x,v.y+y,v.z+z);
    v.fromBufferAttribute(g.attributes.normal,i).applyEuler(e);normal.push(v.x,v.y,v.z);
   }
   if(g.index)for(const k of g.index.array)indices.push(k+offset);
   else for(let k=0;k<g.attributes.position.count;k++)indices.push(k+offset);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  geo.setIndex(indices);return geo;
 }
 const bars=[],corners=[],plates=[],edges=[],studs=[];
 const rivet=new T.CylinderGeometry(.021,.021,.017,8);
 const plate=rounded(.276,.276,.033,.014),edge=rounded(.221,.221,.027,.011),stud=new T.OctahedronGeometry(.108);
 for(const a of [-.343,.343])for(const b of [-.343,.343]){
  bars.push([rail,a,0,b],[rail,0,a,b,0,0,pi/2],[rail,a,b,0,pi/2]);
  for(const c of [-.343,.343]){
   corners.push([corner,a,b,c]);
   bars.push([rivet,Math.sign(a)*.407,b,c,0,0,pi/2],[rivet,a,b,Math.sign(c)*.407,pi/2]);
  }
  bars.push([rivet,a,.407,b]);
 }
 for(let i=0;i<5;i++){
  const rx=i===4?-pi/2:0,ry=i===4?0:i*pi/2;
  for(const [parts,g,d] of [[plates,plate,.368],[edges,edge,.387],[studs,stud,.414]]){
   const v=new T.Vector3(0,0,d).applyEuler(new T.Euler(rx,ry,0));
   parts.push([g,v.x,v.y,v.z,rx,ry,g===stud?0:pi/4]);
  }
 }
 const frameParts=[[bars,golden],[corners,dark],[plates,inset],[edges,outline],[studs,glint]].map(([parts,mat])=>[combine(parts),mat]);
 function crate(){
  const o=new T.Group();o.scale.setScalar(.84);
  o.userData.body=mesh(core,body,0,0,0,o);
  for(const [g,mat] of frameParts)o.userData.emblem=mesh(g,mat,0,0,0,o);
  const shadow=mesh(plane,shade,0,-.39,0,o);shadow.scale.set(1.97,1.88,1);shadow.rotation.x=-pi/2;
  return o;
 }
 function state(o,on,red){
  o.userData.body.material=on?onBody:red?roseBody:body;
  o.userData.emblem.material=on?ivory:red?rose:glint;
 }
 return {begin,build,frame,target,crate,state,ice,floor,skin:c=>body.color.setHex(c||0x349e99)};
}
