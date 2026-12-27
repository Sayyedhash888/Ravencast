import * as THREE from 'three';
import { terrainHeight } from './Regions.js';
import { mulberry32 } from './Placement.js';

// One indexed surface for the stonework, vegetation and terrain details and
// one for their illuminated inlays. Lighting still comes from the game world.
// No tree updates, extra textures, point lights, transparent layers or actors.
const TAU = Math.PI * 2;
let strata,leafMask;
function mineral(){
  if(!strata){
    strata=new THREE.TextureLoader().load('/assets/art/pilgrim-schist.webp');
    strata.colorSpace=THREE.SRGBColorSpace;strata.wrapS=strata.wrapT=THREE.RepeatWrapping;strata.anisotropy=2;
  }
  return strata;
}
function leaves(){
  if(leafMask)return leafMask;
  const rng=mulberry32(91231),canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d');
  for(let j=0;j<310;j++){
    const a=rng()*TAU,r=Math.sqrt(rng()),x=64+Math.cos(a)*51*r,y=64+Math.sin(a)*39*r;
    const tone=Math.round(118+rng()*80+(74-y)*.54);
    c.fillStyle='rgb('+tone+','+tone+','+Math.floor(tone*.96)+')';
    c.beginPath();c.ellipse(x,y,2.4+rng()*7.3,1.4+rng()*3.7,rng()*TAU,0,TAU);c.fill();
  }
  leafMask=new THREE.CanvasTexture(canvas);leafMask.colorSpace=THREE.SRGBColorSpace;return leafMask;
}
class Boughs{
  constructor(){this.p=[];this.uv=[];this.c=[];this.i=[]}
  add(center,r,h,col,phase){
    const tint=new THREE.Color(col);
    for(let j=0;j<3;j++){
      const a=phase+j*Math.PI/3,dx=Math.cos(a)*r,dz=Math.sin(a)*r,k=this.p.length/3;
      for(const [w,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        this.p.push(center[0]+dx*w+dz*t*.14,center[1]+h*t,center[2]+dz*w-dx*t*.14);
        const light=.87+.11*t;this.c.push(tint.r*light,tint.g*light,tint.b*light);this.uv.push((w+1)/2,(t+1)/2);
      }this.i.push(k,k+1,k+2,k,k+2,k+3);
    }
  }
  mesh(){
    const g=new THREE.BufferGeometry();
    for(const [name,v,n] of [['position',this.p,3],['color',this.c,3],['uv',this.uv,2]])g.setAttribute(name,new THREE.Float32BufferAttribute(v,n));
    g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere();
    const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,map:leaves(),side:THREE.DoubleSide,alphaTest:.42,color:0xfff4df}));m.name='leaf-sprays';return m;
  }
}
class Batch {
  constructor() { this.p=[]; this.c=[]; this.idx=[]; this.ink=new THREE.Color(); }
  vertex(p,color,k=1) {
    this.p.push(...p); this.ink.setHex(color);
    this.c.push(this.ink.r*k,this.ink.g*k,this.ink.b*k);
    return this.p.length/3-1;
  }
  quad(a,b,c,d,color,k=1) {
    const i=this.vertex(a,color,k);
    this.vertex(b,color,k*.97); this.vertex(c,color,k); this.vertex(d,color,k*1.025);
    this.idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  tube(a,b,r0,r1,color,n=7,angle=0,top=true) {
    const d=new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize();
    const u=new THREE.Vector3().crossVectors(Math.abs(d.y)<.85?new THREE.Vector3(0,1,0):new THREE.Vector3(0,0,1),d).normalize();
    const v=new THREE.Vector3().crossVectors(d,u);
    const ring=(i,p,r)=>{const q=angle+i*TAU/n,co=r*Math.cos(q),si=r*Math.sin(q);return [p[0]+u.x*co+v.x*si,p[1]+u.y*co+v.y*si,p[2]+u.z*co+v.z*si];};
    for(let i=0;i<n;i++){
      const e=ring(i,a,r0),f=ring(i+1,a,r0),g=ring(i+1,b,r1),h=ring(i,b,r1);
      this.quad(e,f,g,h,color,.83+.17*(.5+.5*Math.cos(i*2.4)));
      if(top&&r1>0){const k=this.vertex(h,color,1.1);this.vertex(g,color,1.08);this.vertex(b,color,1.12);this.idx.push(k,k+1,k+2);}
    }
  }
  // Non-axis-aligned, asymmetrically stepped crags, ash trees and kilns.
  mass(x,y,z,r,w,h,col,phase,sides=7,tilt=.16) {
    const levels=[[-.06,.88],[.18,1],[.72,.85],[1,.62]];
    const rings=levels.map(([e,m],j)=>Array.from({length:sides},(_,i)=>{
      const a=phase+i*TAU/sides,fac=.88+.13*Math.sin(3.7*i+phase);
      return [x+Math.cos(a)*r*m*fac+tilt*r*e,y+h*e+h*.045*Math.sin(i*3+j+phase)*e,z+Math.sin(a)*w*m*fac];
    }));
    for(let j=0;j<3;j++) for(let i=0;i<sides;i++) {
      const k=(i+1)%sides;
      this.quad(rings[j][k],rings[j][i],rings[j+1][i],rings[j+1][k],col,(.78+.13*j)*(.92+.07*Math.sin(i+phase)));
    }
    for(let i=0;i<sides;i++){const k=this.vertex(rings[3][(i+1)%sides],col,1.16);this.vertex(rings[3][i],col,1.12);this.vertex([x+tilt*r,y+h*1.04,z],col,1.24);this.idx.push(k,k+1,k+2);}
  }
  mesh(material,name) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));
    g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingSphere();
    if(material.map){
      const norm=g.attributes.normal,uv=[];
      for(let i=0;i<this.p.length/3;i++){
        const x=this.p[i*3],y=this.p[i*3+1],z=this.p[i*3+2];
        const ax=Math.abs(norm.getX(i)),ay=Math.abs(norm.getY(i)),az=Math.abs(norm.getZ(i));
        const xy=ay>ax&&ay>az?[x,z]:ax>az?[z,y]:[x,y];uv.push(xy[0]*.37,xy[1]*.37);
      }g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    }
    const m=new THREE.Mesh(g,material);m.name=name;m.receiveShadow=true;return m;
  }
}

const LOOKS={
  forest:{rock:0xb3a695,stone:0xcdc2a8,trail:0xc0ab83,bark:0x554b35,crown:[0x647e48,0x809456,0xa4a163],flag:0x295345,lamp:0xffdd9a},
  blight:{rock:0xb0a8a5,stone:0xe5c9ac,trail:0xbaab99,bark:0x504140,crown:[0x914d3c,0xb36540,0xd39553],flag:0x8f3b32,lamp:0xffae53},
  desert:{rock:0xe5ad7d,stone:0xffdcad,trail:0xebcaa9,bark:0x705940,crown:[0x849164,0x999152,0xaa995f],flag:0x285760,lamp:0xbdf9e5}
};
export function buildPilgrimRoad(world,site,region) {
  const id=region.id,L=LOOKS[id],rng=mulberry32({forest:131,blight:627,desert:342}[id]);
  const solid=new Batch(),light=new Batch(),leavesBatch=new Boughs(),a=region.center,r=Math.hypot(...a),start=[a[0]*88/r,a[1]*88/r];
  const dx=site.x-start[0],dz=site.z-start[1],length=Math.hypot(dx,dz);
  const ux=dx/length,uz=dz/length,rx=uz,rz=-ux;
  function coord(t,v=0,h=0) {
    const f=THREE.MathUtils.clamp(t/length,0,1);
    const bend=Math.sin(Math.PI*f)*Math.sin(1.1+f*4)*2.3;
    const x=start[0]+ux*t+rx*(v+bend),z=start[1]+uz*t+rz*(v+bend);
    return [x,terrainHeight(x,z)+h,z];
  }
  const A=(p,x,y,z)=>[p[0]+rx*x+ux*z,p[1]+y,p[2]+rz*x+uz*z];
  const palette=(arr)=>arr[Math.floor(rng()*arr.length)];
  const meshStone=(p,r,w,h,c=L.rock)=>solid.mass(...p,r,w,h,c,rng()*TAU,7,.12);

  // An irregularly edged old pilgrim road, not a rectangle on the ground.
  for(let t=-8;t<length-5;t+=1.15){
    const n=Math.sin(t*.23),u=t+1.15,l=-1.4+n*.30,b=1.45-n*.24;
    const h=.14;
    solid.quad(coord(t,l,h),coord(t,b,h),coord(u,b+.1*Math.sin(u),h),coord(u,l-.1*Math.sin(u),h),L.trail,.87+.11*rng());
    for(let i=0;i<(rng()>.55?2:1);i++){
      const off=(rng()-.5)*2.65,pt=coord(t+.3+rng()*.35,off,.20);
      solid.mass(...pt,.24+rng()*.26,.16+rng()*.25,.05+rng()*.06,L.stone,rng()*TAU,5,.17);
    }
  }
  // Rim banks carry visible silhouettes even before local prop chunks are in
  // range. Keep accent rocks out of the clear four-metre travel corridor.
  for(let i=0;i<83;i++){
    const t=-8+rng()*(length+25),side=i%2?1:-1;
    const v=side*(3.25+Math.pow(rng(),1.4)*27),p=coord(t,v);
    const far=Math.abs(v)>11;
    const h=far?.85+rng()*(id==='desert'?6.2:3.8):.22+rng()*.65;
    if(t>length-13&&Math.abs(v)<11)continue;
    meshStone(p,h*(.58+rng()*.6),h*(.55+rng()*.72),h);
    if(h>1.5)world.worldColliders.addCircle(p[0],p[2],h*.43);
    if(far&&h>2.8)meshStone(A(p,h*.55,.03,-.4),h*.54,h*.65,h*.57);
  }
  // Thorned, forked ash trees with sculpted crowns, old-growth woodland
  // or narrow date palms; purpose-built low-poly forms, never alpha cards.
  for(let i=0;i<(id==='desert'?20:49);i++){
    const t=-6+rng()*(length+25),v=(i%2?1:-1)*(6+rng()*26);
    if(t>length-13&&Math.abs(v)<13)continue;
    const p=coord(t,v),h=(id==='desert'?4.1:4.6)+rng()*5,lean=(rng()-.5)*1.6;
    world.worldColliders.addCircle(p[0],p[2],h*.045);
    const q=A(p,lean*.4,h*.45,.25),tip=A(p,lean,h,.5);
    solid.tube(p,q,h*.064,h*.042,L.bark,7);
    solid.tube(q,tip,h*.044,.05,L.bark,6);
    const bare=id==='blight'&&rng()<.59;
    for(let j=0;j<4;j++){
      const ang=(j+rng()*.28)*TAU/4,tier=.47+.082*j;
      const branch=A(p,lean*tier,h*tier,.5*tier);
      const span=h*(.20+rng()*.13),ox=Math.cos(ang)*span,oz=Math.sin(ang)*span;
      const joint=A(branch,ox*.63,h*.105,oz*.63),end=A(branch,ox,h*(id==='desert'?.15:.27),oz);
      solid.tube(branch,joint,h*.029,h*.016,L.bark,5);solid.tube(joint,end,h*.016,.018,L.bark,5);
      if(!bare) {
        if(id==='desert'){
          for(let k=-1;k<=1;k++){
            const e=A(end,ox*.75,k*.16-.7,oz*.75),s=.26;
            solid.quad(A(joint,-s,0,0),end,e,A(joint,s,0,0),palette(L.crown));
          }
        }else leavesBatch.add(end,h*(.23+rng()*.15),h*(.11+rng()*.08),palette(L.crown),ang);
      }
    }
  }
  // Human-scale waystones, trail litter and heraldic streamers establish
  // foreground / middle ground / destination at the arrival frame.
  const ward=(t,v,tall=false)=>{
    const p=coord(t,v),h=tall?3.8:2.05;
    world.worldColliders.addCircle(p[0],p[2],.38);
    meshStone(p,.7,.64,.36);solid.tube(A(p,0,.22,0),A(p,0,h,0),.40,.22,L.stone,5,.25);
    solid.tube(A(p,0,h-.21,0),A(p,0,h,0),.39,.45,0x70543d,8);
    solid.tube(A(p,0,h,0),A(p,0,h+.13,0),.39,.34,0x67554b,8);
    light.tube(A(p,0,h+.13,0),A(p,.06,h+.40,.03),.145,.075,L.lamp,7);
    light.tube(A(p,.06,h+.40,.03),A(p,-.03,h+.62,0),.075,0,0xff983e,6);
    for(const side of [-1,1])light.tube(A(p,side*.12,h+.13,.02),A(p,side*.14,h+.38,.01),.075,0,0xffb653,5);
    if(tall){
      solid.tube(A(p,0,h+.16,0),A(p,0,h+1.25,0),.06,.05,0x64513b,6);
      const s=Math.sign(v);solid.tube(A(p,-s*.16,h+1,0),A(p,s*1.34,h+1,0),.07,.06,0x64513b,6);
      const tl=A(p,s*.1,h+.98,0),tr=A(p,s*1.22,h+.98,0);
      const bl=A(p,s*.18,h-.53,.24),br=A(p,s*1.34,h-.24,.21);
      solid.quad(tl,tr,br,bl,L.flag);solid.quad(A(p,s*.24,h+.82,.012),A(p,s*1.1,h+.82,.012),A(p,s*1.12,h+.71,.032),A(p,s*.25,h+.71,.032),L.stone);
    }
  };
  for(const [t,v,tall] of [[6.3,-3.4,true],[7.6,3.6,false],[21,3.7,false],[35,-3.8,true],[49,3.4,false],[length-14,-3.8,true]])ward(t,v,tall);

  // A regional signature seen through the approach: broken fire-wheel,
  // split green bell-tower or desert astronomical gates. Their feet are
  // behind the interactable plinth and outside the campaign combat circle.
  const focus=coord(length+9,0),sigilR=id==='blight'?5.7:4.6;
  const pillar=(v,z,h)=>{
    const p=coord(length+z,v);
    world.worldColliders.addCircle(p[0],p[2],.9);
    solid.mass(...p,1.35,1.45,.8,L.rock,.6,6);
    solid.tube(A(p,0,.55,0),A(p,0,h,0),.85,.64,L.stone,6,.3);
    for(const n of [.22,.53,.88])solid.tube(A(p,0,h*n,0),A(p,0,h*n+.18,0),.88,.87,0x756659,6,.3);
    return A(p,0,h,0);
  };
  const ring=(p,R,thickness,startA,endA,col,batch)=>{
    for(let j=0;j<39;j++){
      const a=startA+(endA-startA)*j/39,b=startA+(endA-startA)*(j+1)/39;
      const point=(q,rr,off=0)=>A(p,Math.cos(q)*rr,Math.sin(q)*rr,off);
      batch.quad(point(a,R),point(b,R),point(b,R-thickness),point(a,R-thickness),col,.91+.07*(j%3));
      if(batch===solid)batch.quad(point(b,R),point(a,R),point(a,R,.42),point(b,R,.42),col,.79);
    }
  };
  if(id==='blight'){
    const core=A(focus,0,9.45,0);
    for(const side of [-1,1]){
      pillar(side*4.05,9.2,8.6);pillar(side*5.8,10.8,5.1);
      const ang=side>0?-.60:2.55;
      ring(core,sigilR,.72,ang,ang+2.70,0xad7c51,solid);
      ring(A(core,0,0,-.035),sigilR-.23,.085,ang+.045,ang+2.64,0xffb75a,light);
    }
    solid.tube(A(core,0,4.4,0),A(core,0,.4,0),.055,.04,0x76583e,6);
    light.tube(A(core,0,1,0),A(core,0,1.65,0),.40,0,0xffd18b,6);
    light.tube(A(core,0,-.2,0),A(core,0,1,0),.01,.40,0xffbe69,6);
  }else if(id==='forest'){
    const l=pillar(-3.7,9,10.1),r=pillar(3.7,9,10.1);
    solid.tube(l,r,.50,.50,L.stone,4,Math.PI/4);
    solid.tube(A(focus,0,10.35,0),A(focus,0,8.6,0),.12,.12,0x715d46);
    solid.tube(A(focus,0,7.35,0),A(focus,0,8.65,0),1.28,.48,0xae8b5e,12);
    light.tube(A(focus,0,7.26,0),A(focus,0,7.40,0),1.25,1.25,L.lamp,12);
  }else{
    for(const side of [-1,1]){
      const head=pillar(side*4.65,8,7.4+side*1.2);
      solid.tube(head,A(head,-side*1.2,4,0),.7,.03,L.stone,5);
    }
    const core=A(focus,0,6.8,0);ring(core,3.9,.46,0,TAU,0xa5814b,solid);ring(A(core,0,0,-.025),3.72,.08,0,TAU,L.lamp,light);
  }
  const group=new THREE.Group();group.name='pilgrim-road-'+id;
  if(leavesBatch.i.length)group.add(leavesBatch.mesh());
  group.add(solid.mesh(new THREE.MeshLambertMaterial({map:mineral(),vertexColors:true,side:THREE.DoubleSide}),id+'-architecture'));
  group.add(light.mesh(new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}),id+'-wayfire'));
  world.scene.add(group);return {group,region,entry:start,length};
}
