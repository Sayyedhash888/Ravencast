import * as THREE from 'three';
import { CITY, terrainHeight } from './Regions.js';

/** Architectural accents use the existing licensed stone material plus simple
 * geometry rather than extra high-poly kits. */
export class CityDressing {
  async build(world){
    this.world=world;this.root=new THREE.Group();world.scene.add(this.root);this.t=0;
    this.flames=[];
    const l=new THREE.TextureLoader();
    const map=await l.loadAsync('/assets/village/T_UnevenBrick_BaseColor.webp');
    const normal=await l.loadAsync('/assets/village/T_UnevenBrick_Normal.webp');
    map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=normal.wrapS=normal.wrapT=THREE.RepeatWrapping;
    map.repeat.set(3,2);normal.repeat.set(3,2);
    const stone=new THREE.MeshStandardMaterial({color:0xd7d1bf,map,normalMap:normal,roughness:.92});
    const brass=new THREE.MeshStandardMaterial({color:0x8d7655,roughness:.55,metalness:.55});
    const roof=new THREE.MeshStandardMaterial({color:0x32464b,roughness:.82,metalness:.08});
    const mesh=(geometry,material,x,y,z)=>{const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;this.root.add(m);return m;};
    // Bastions ring the city. Built behind the existing curtain, so no blocked gate.
    const towerGeo=new THREE.CylinderGeometry(3.2,3.7,10.2,12),capGeo=new THREE.CylinderGeometry(3.65,3.2,.7,12),merlonGeo=new THREE.BoxGeometry(.8,1,.65);
    for(let i=0;i<7;i++){
      const a=(i+1)*Math.PI/4,x=Math.sin(a)*(CITY.wallRadius-.3),z=Math.cos(a)*(CITY.wallRadius-.3),y=terrainHeight(x,z);
      mesh(towerGeo,stone,x,y+5.1,z);mesh(capGeo,stone,x,y+10.15,z);
      for(let j=0;j<10;j++){const a=j*Math.PI/5,m=mesh(merlonGeo,stone,x+Math.sin(a)*3.1,y+10.88,z+Math.cos(a)*3.1);m.rotation.y=a;}
      mesh(new THREE.ConeGeometry(2.55,3.4,12),roof,x,y+12.0,z);
      world.worldColliders.addCircle(x,z,3.65);
    }
    // A living central plaza: a shallow fountain, a sculpted stone raven and trees.
    let fx=-6,fz=-4;
    for(const [x,z] of [[-6,-4],[6,-4],[-5,6],[5,6]])if(!world.worldColliders.blocked(x,z,2.8)){fx=x;fz=z;break;}
    const fy=terrainHeight(fx,fz);
    if(!world.worldColliders.blocked(fx,fz,2.2)){
      mesh(new THREE.CylinderGeometry(2.25,2.45,.42,24),stone,fx,fy+.21,fz);
      const waterMat=new THREE.MeshPhysicalMaterial({color:0x427f87,metalness:.49,roughness:.23,clearcoat:1,clearcoatRoughness:.18,transparent:true,opacity:.9});
      this.water=mesh(new THREE.CircleGeometry(1.91,48),waterMat,fx,fy+.46,fz);this.water.rotation.x=-Math.PI/2;this.water.castShadow=false;
      const rim=mesh(new THREE.TorusGeometry(2.06,.16,8,48),stone,fx,fy+.55,fz);rim.rotation.x=Math.PI/2;
      mesh(new THREE.CylinderGeometry(.36,.64,1.25,8),stone,fx,fy+.9,fz);
      const bird=new THREE.Group();bird.position.set(fx,fy+1.8,fz);this.root.add(bird);
      const body=new THREE.Mesh(new THREE.SphereGeometry(.31,10,8),brass);body.scale.set(.72,1,1.65);bird.add(body);
      const head=new THREE.Mesh(new THREE.SphereGeometry(.19,8,8),brass);head.position.set(0,.35,.32);bird.add(head);
      const beak=new THREE.Mesh(new THREE.ConeGeometry(.085,.35,5),brass);beak.rotation.x=Math.PI/2;beak.position.set(0,.33,.52);bird.add(beak);
      for(const sign of [-1,1]){const w=new THREE.Mesh(new THREE.BoxGeometry(.95,.11,.37),brass);w.position.set(sign*.45,.1,-.05);w.rotation.z=sign*.31;bird.add(w);}
      world.worldColliders.addCircle(fx,fz,2.3);
    }
    const treeSource=await world.assets.kit('nature','CommonTree_1');
    for(const [x,z] of [[-11,-6],[11,-6],[-11,8],[11,8]]){
      if(world.worldColliders.blocked(x,z,1.8))continue;
      const y=terrainHeight(x,z);mesh(new THREE.CylinderGeometry(1.45,1.60,.35,12),stone,x,y+.16,z);
      const tree=treeSource.clone(true);const sz=new THREE.Box3().setFromObject(tree).getSize(new THREE.Vector3());tree.scale.setScalar(6.5/Math.max(sz.x,sz.y,sz.z));tree.position.set(x,y+.22,z);this.root.add(tree);
      world.worldColliders.addCircle(x,z,1.25);
    }
    // Warm gate braziers, bright wick and soft additive halo. No shadow-casting
    // per-flame lights; this is inexpensive on phones.
    const flameMat=new THREE.MeshStandardMaterial({color:0xf7c076,emissive:0xef7e2b,emissiveIntensity:2.6,roughness:.85});
    const haloCanvas=document.createElement('canvas');haloCanvas.width=haloCanvas.height=64;const ctx=haloCanvas.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,206,116,.75)');g.addColorStop(.3,'rgba(255,151,51,.3)');g.addColorStop(1,'rgba(255,118,21,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);const glow=new THREE.CanvasTexture(haloCanvas);
    for(const [x,z] of [[-3.9,-22.5],[3.9,-22.5],[-5.5,40],[5.5,40],[-8,0],[8,0]]){
      if(world.worldColliders.blocked(x,z,.7))continue;
      const y=terrainHeight(x,z);mesh(new THREE.CylinderGeometry(.24,.43,1.35,7),stone,x,y+.67,z);mesh(new THREE.CylinderGeometry(.48,.28,.24,10),brass,x,y+1.43,z);
      const flame=mesh(new THREE.ConeGeometry(.17,.52,8),flameMat,x,y+1.78,z);flame.castShadow=false;
      const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:0xffb96e}));halo.position.set(x,y+1.78,z);halo.scale.set(2.2,2.2,1);this.root.add(halo);this.flames.push({flame,halo});
      world.worldColliders.addCircle(x,z,.5);
    }
    // Clear landmark sign on the actual guild facade.
    const c=document.createElement('canvas');c.width=512;c.height=128;const cc=c.getContext('2d');cc.fillStyle='#1e2424';cc.fillRect(0,0,512,128);cc.strokeStyle='#c6a773';cc.lineWidth=5;cc.strokeRect(6,6,500,116);cc.font='38px Georgia';cc.textAlign='center';cc.textBaseline='middle';cc.fillStyle='#eadab9';cc.fillText('RAVENS GUILD',256,64);
    const signTex=new THREE.CanvasTexture(c);signTex.colorSpace=THREE.SRGBColorSpace;
    const sign=mesh(new THREE.PlaneGeometry(3.35,.84),new THREE.MeshStandardMaterial({map:signTex,roughness:.8,side:THREE.DoubleSide}),0,3.45,-23.78);sign.castShadow=false;
    return this;
  }
  update(dt,p){
    this.t+=dt;this.root.visible=this.world.area==='world'&&Math.hypot(p.x,p.z)<this.world.drawDistance+52;
    if(!this.root.visible)return;
    for(let i=0;i<this.flames.length;i++){const {flame,halo}=this.flames[i];const f=1+Math.sin(this.t*12+i*4)*.13+Math.sin(this.t*21+i)*.08;flame.scale.set(.92/f,f,.92/f);halo.scale.set(2.2*f,2.2*f,1);}
    if(this.water)this.water.material.roughness=.21+Math.sin(this.t*1.1)*.025;
  }
}
