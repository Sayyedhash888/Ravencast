import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Original Ravenshold house geometry and hand-authored procedural surface
// textures. The same geometry is used at both desktop and mobile quality.
const caches=new Map();
function makeTexture(kind){
  const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');
  let a=17379;const r=()=>((a=(a*1664525+1013904223)>>>0)/4294967296);
  if(kind==='stone'){
    x.fillStyle='#827a6b';x.fillRect(0,0,256,256);
    for(let row=0;row<9;row++)for(let col=-1;col<7;col++){
      const px=col*44+(row%2)*22,py=row*29;
      const shade=142+Math.floor(r()*37);x.fillStyle=`rgb(${shade+9},${shade+4},${shade-6})`;
      x.beginPath();x.roundRect(px+2,py+2,40,25,4);x.fill();x.strokeStyle='#b8ab8c66';x.stroke();
      x.fillStyle='#26251e28';x.fillRect(px+4,py+24,36,2);
    }
  }else if(kind==='roof'){
    x.fillStyle='#302a27';x.fillRect(0,0,256,256);
    for(let row=0;row<12;row++)for(let col=-1;col<10;col++){
      const px=col*28+(row%2)*14,py=row*22;const shade=55+Math.floor(r()*30);
      x.fillStyle=`rgb(${shade+16},${shade-2},${shade-8})`;x.fillRect(px+1,py+1,26,20);
      x.fillStyle='#c0a78b39';x.fillRect(px+2,py+2,24,1);x.fillStyle='#140e0e80';x.fillRect(px+1,py+19,26,2);
    }
  }else if(kind==='wood'){
    x.fillStyle='#564031';x.fillRect(0,0,256,256);
    for(let i=0;i<140;i++){const q=r()*256;x.fillStyle=r()>.5?'#aa876c33':'#23130935';x.fillRect(q,0,1+r()*3,256);}
  }else{
    x.fillStyle='#c8b79a';x.fillRect(0,0,256,256);
    for(let i=0;i<1600;i++){x.fillStyle=r()>.5?'#e2d3b518':'#64574715';x.fillRect(r()*256,r()*256,1+r()*10,1+r()*7);}
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=1;return t;
}
function materials(mobile){
  const key=mobile?'mobile':'desktop';if(caches.has(key))return caches.get(key);
  const Mat=mobile?THREE.MeshLambertMaterial:THREE.MeshStandardMaterial;
  const mat=(color,map=null)=>new Mat({color,map});
  const m={stone:mat(0xe3d8c2,makeTexture('stone')),plaster:mat(0xe0cfab,makeTexture('plaster')),
    timber:mat(0xba9880,makeTexture('wood')),roof:mat(0xd3a18b,makeTexture('roof')),
    door:mat(0x8a6750,makeTexture('wood')),trim:mat(0x8a8876),
    glass:new THREE.MeshBasicMaterial({color:0x29302d}),glint:new THREE.MeshBasicMaterial({color:0x886d48})};
  caches.set(key,m);return m;
}

export function originalHouse({span,length,floors,doorModule,chimney,quoins,mobile}){
  const mats=materials(mobile),root=new THREE.Group(),buckets=new Map(),h=floors*3.12,hw=span/2,hd=length/2,ridge=Math.max(1.35,span*.32);
  const add=(geometry,material,x,y,z,ry=0,rz=0)=>{
    const o=new THREE.Object3D();o.position.set(x,y,z);o.rotation.set(0,ry,rz);o.updateMatrix();geometry.applyMatrix4(o.matrix);
    if(!buckets.has(material))buckets.set(material,[]);buckets.get(material).push(geometry);
  };
  const box=(w,y,d,mat,x,cy,z,ry=0,rz=0)=>add(new THREE.BoxGeometry(w,y,d),mat,x,cy,z,ry,rz);
  // Stone plinth and clean sealed building body: no visible holes behind trim.
  box(span+.12,.30,length+.12,mats.stone,0,.15,0);
  for(let f=0;f<floors;f++)box(span,3.08,length,f===0?mats.stone:mats.plaster,0,f*3.12+1.56,0);
  for(const sign of [-1,1]){
    const gable=new THREE.Shape();gable.moveTo(-hw,0);gable.lineTo(hw,0);gable.lineTo(0,ridge);gable.closePath();
    add(new THREE.ShapeGeometry(gable),mats.plaster,0,h,sign*hd,sign<0?Math.PI:0);
    const side=Math.hypot(hw+.40,ridge+.12);
    box(side,.17,length+.75,mats.roof,sign*(hw+.2)/2,h+(ridge-.12)/2,0,0,-sign*Math.atan2(ridge+.12,hw+.40));
    box(.15,.19,length+.77,mats.timber,sign*(hw+.36),h-.04,0);
  }
  box(.25,.20,length+.82,mats.roof,0,h+ridge+.04,0);
  // Decorated timber frame, with continuous horizontal beams at every floor.
  for(let f=0;f<=floors;f++){
    const y=Math.max(.16,Math.min(h-.08,f*3.12));
    for(const side of [-1,1]){
      box(span+.12,.16,.13,mats.timber,0,y,side*(hd+.04));
      box(.13,.16,length+.12,mats.timber,side*(hw+.04),y,0);
    }
  }
  for(const sx of [-1,1])for(const sz of [-1,1])box(.21,h,.21,mats.timber,sx*hw,h/2,sz*hd);
  // Every façade has inset glass, a sill, mullions and framing.
  const window=(px,py,pz,yaw)=>{
    box(.84,.99,.075,mats.timber,px,py,pz,yaw);
    const nx=Math.sin(yaw)*.052,nz=Math.cos(yaw)*.052;
    box(.65,.78,.035,mats.glass,px+nx,py,pz+nz,yaw);
    box(.71,.08,.085,mats.trim,px+nx,py-.47,pz+nz,yaw);
    box(.056,.78,.055,mats.timber,px+nx,py,pz+nz,yaw);
    box(.65,.055,.055,mats.timber,px+nx,py+.02,pz+nz,yaw);
    box(.21,.19,.047,mats.glint,px+nx+Math.cos(yaw)*.15,py+.18,pz+nz-Math.sin(yaw)*.15,yaw);
  };
  for(let f=0;f<floors;f++){
    let py=f*3.12+1.70;
    for(const s of [-1,1]){
      for(let i=0;i<Math.round(span/2);i++){
        const px=-hw+1+i*2;if(!(f===0&&s===1&&i===doorModule))window(px,py,s*(hd+.065),s===1?0:Math.PI);
        if(i>0)box(.105,2.94,.095,mats.timber,px-1,f*3.12+1.56,s*(hd+.045));
      }
      for(let i=0;i<Math.round(length/2);i+=2)window(s*(hw+.065),py,-hd+1+i*2,s*Math.PI/2);
    }
  }
  // Deep wood door with stone surround, handle and step, precisely on the
  // existing interaction point used by the guild entrance.
  const dx=-hw+1+doorModule*2;
  if(doorModule>=0){
    box(1.72,2.54,.18,mats.trim,dx,1.27,hd+.06);
    box(1.32,2.21,.08,mats.door,dx,1.20,hd+.18);
    box(1.42,.11,.12,mats.timber,dx,1.88,hd+.24);
    box(.10,.11,.14,mats.glint,dx+.41,1.13,hd+.25);
    box(1.82,.17,.63,mats.stone,dx,.085,hd+.35);
  }
  if(chimney){
    const cx=hw*.56,cz=-hd*.40;
    box(.58,1.8,.64,mats.stone,cx,h+ridge*.67+.42,cz);
    box(.78,.18,.84,mats.trim,cx,h+ridge*.67+1.35,cz);
  }
  if(quoins)for(const s of [-1,1]){
    box(.30,h,.32,mats.stone,s*(hw-.15),h/2,hd+.11);
    box(.30,.37,.32,mats.trim,s*(hw-.15),h-.1,hd+.11);
  }
  // One mesh per surface, not dozens of per-board draw calls.
  for(const [mat,parts] of buckets){
    const geo=mergeGeometries(parts);parts.forEach(g=>g.dispose());if(!geo)continue;
    const mesh=new THREE.Mesh(geo,mat);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  }
  return root;
}

/** Continuous lightweight backdrop just outside the existing solid curtain.
 * It protects the city's skyline when the detailed near sectors are culled.
 * The original wall colliders and gate opening remain authoritative.
 */
export function originalCurtainWall({radius=46.45,mobile=false}={}){
  const mat=materials(mobile).stone,segments=72,parts=[];
  for(let i=0;i<segments;i++){
    const a=i*Math.PI*2/segments,along=Math.atan2(Math.sin(a),Math.cos(a))*radius;
    if(Math.abs(along)<5.3)continue;
    const geo=new THREE.BoxGeometry(2*Math.PI*radius/segments+.10,6.8,.65);
    geo.rotateY(a);geo.translate(Math.sin(a)*radius,3.4,Math.cos(a)*radius);parts.push(geo);
  }
  const geo=mergeGeometries(parts);parts.forEach(g=>g.dispose());
  const mesh=new THREE.Mesh(geo,mat);mesh.name='Ravenshold continuous curtain';mesh.castShadow=false;mesh.receiveShadow=true;return mesh;
}
