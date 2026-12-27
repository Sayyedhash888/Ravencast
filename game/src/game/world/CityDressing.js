import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import { CITY, terrainHeight } from './Regions.js';
import {originalCurtainWall} from './Architecture.js';

/** Architectural accents use the existing licensed stone material plus simple
 * geometry rather than extra high-poly kits. */
export class CityDressing {
  async build(world){
    this.world=world;this.root=new THREE.Group();world.scene.add(this.root);this.t=0;
    this.flames=[];this.flags=[];this.root.add(originalCurtainWall({mobile:world.mobile}));
    const l=new THREE.TextureLoader();
    const map=await l.loadAsync('/assets/village/T_UnevenBrick_BaseColor.webp');
    const normal=world.mobile?null:await l.loadAsync('/assets/village/T_UnevenBrick_Normal.webp');
    map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;if(normal)normal.wrapS=normal.wrapT=THREE.RepeatWrapping;
    map.repeat.set(3,2);if(normal)normal.repeat.set(3,2);
    const Mat=world.mobile?THREE.MeshLambertMaterial:THREE.MeshStandardMaterial;
    const stone=new Mat(world.mobile?{color:0xd7d1bf,map}:{color:0xd7d1bf,map,normalMap:normal,roughness:.92});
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
    // The tall bell keep gives the guild approach a dramatic silhouette.
    const keepX=0,keepZ=-41,ky=terrainHeight(keepX,keepZ);
    mesh(new THREE.BoxGeometry(6,18,5),stone,keepX,ky+9,keepZ);
    mesh(new THREE.BoxGeometry(6.8,.8,5.8),stone,keepX,ky+18.2,keepZ);
    for(const sign of [-1,1])for(let i=-2;i<=2;i++)mesh(new THREE.BoxGeometry(.8,1,.8),stone,keepX+i*1.25,ky+19.05,keepZ+sign*2.5);
    mesh(new THREE.ConeGeometry(3.1,5,4),roof,keepX,ky+21.5,keepZ).rotation.y=Math.PI/4;
    const pennantMat=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true,roughness:1});
    const threadMat=new THREE.MeshStandardMaterial({color:0x615447,roughness:1});
    const flagColors=[0x70313a,0xc5af7b,0x32565d,0x743b41];
    for(const z of [-7,-16]){
      const y=3.65, start=-5.1,end=5.1;
      for(const x of [start,end]){mesh(new THREE.CylinderGeometry(.078,.125,y,8),brass,x,y*.5,z);mesh(new THREE.SphereGeometry(.16,8,6),brass,x,y,z);world.worldColliders.addCircle(x,z,.16);}
      const line=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,10.2,5),threadMat);line.rotation.z=Math.PI/2;line.position.set(0,y,z);this.root.add(line);
      for(let j=0;j<11;j++){
        const x=-4.6+j*.92,geo=new THREE.BufferGeometry(),base=new THREE.Color(flagColors[j%4]);
        geo.setAttribute('position',new THREE.Float32BufferAttribute([-.32,0,0,.32,0,0,0,-.52,0],3).setUsage(THREE.DynamicDrawUsage));geo.setAttribute('color',new THREE.Float32BufferAttribute([...base.toArray(),...base.toArray(),...base.clone().multiplyScalar(.78).toArray()],3));geo.computeVertexNormals();
        const f=new THREE.Mesh(geo,pennantMat);f.position.set(x,y-.03,z);f.castShadow=true;this.root.add(f);this.flags.push(f);
      }
    }
    // A living central plaza: a shallow fountain, a sculpted stone raven and trees.
    let fx=-6,fz=-4;
    for(const [x,z] of [[-6,-4],[6,-4],[-5,6],[5,6]])if(!world.worldColliders.blocked(x,z,2.8)){fx=x;fz=z;break;}
    const fy=terrainHeight(fx,fz);
    if(!world.worldColliders.blocked(fx,fz,2.2)){
      mesh(new THREE.CylinderGeometry(2.25,2.45,.42,24),stone,fx,fy+.21,fz);
      const waterMat=world.mobile?new THREE.MeshLambertMaterial({color:0x427f87}):new THREE.MeshPhysicalMaterial({color:0x427f87,metalness:.49,roughness:.23,clearcoat:1,clearcoatRoughness:.18,transparent:true,opacity:.9});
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
    this.lamp=new THREE.PointLight(0xffaf62,11,9,2);this.lamp.castShadow=false;this.lamp.visible=false;this.root.add(this.lamp);
    // Clear landmark sign on the actual guild facade.
    const c=document.createElement('canvas');c.width=512;c.height=128;const cc=c.getContext('2d');cc.fillStyle='#1e2424';cc.fillRect(0,0,512,128);cc.strokeStyle='#c6a773';cc.lineWidth=5;cc.strokeRect(6,6,500,116);cc.font='38px Georgia';cc.textAlign='center';cc.textBaseline='middle';cc.fillStyle='#eadab9';cc.fillText('RAVENS GUILD',256,64);
    const signTex=new THREE.CanvasTexture(c);signTex.colorSpace=THREE.SRGBColorSpace;
    const sign=mesh(new THREE.PlaneGeometry(3.35,.84),new THREE.MeshStandardMaterial({map:signTex,roughness:.8,side:THREE.DoubleSide}),0,3.45,-23.78);sign.castShadow=false;
    if(world.mobile){
      // Group static ornaments sharing material and vertex layout. Flags are
      // static in Lite mode. This consolidates battlements, poles, the statue
      // and banners without changing their silhouette.
      const batches=new Map(),skip=new Set([this.water,...this.flames.map(f=>f.flame)]);
      for(const o of this.root.children){if(!o.isMesh||skip.has(o)||Array.isArray(o.material))continue;
        const geo=o.geometry,key=o.material.uuid+'/'+Object.keys(geo.attributes).sort().join(',')+'/'+!!geo.index;
        if(!batches.has(key))batches.set(key,[]);batches.get(key).push(o);}
      for(const list of batches.values()){if(list.length<3)continue;
        const pieces=list.map(o=>{o.updateMatrix();return o.geometry.clone().applyMatrix4(o.matrix);});
        const combined=mergeGeometries(pieces);pieces.forEach(g=>g.dispose());if(!combined)continue;
        list.forEach(o=>o.removeFromParent());const merged=new THREE.Mesh(combined,list[0].material);this.root.add(merged);
      }
      world.assets._liteMaterials(this.root);
    }
    return this;
  }
  update(dt,p){
    this.t+=dt;this.root.visible=this.world.area==='world'&&Math.hypot(p.x,p.z)<this.world.drawDistance+52;
    if(!this.root.visible)return;
    for(let i=0;i<this.flames.length;i++){const {flame,halo}=this.flames[i];const f=1+Math.sin(this.t*12+i*4)*.13+Math.sin(this.t*21+i)*.08;flame.scale.set(.92/f,f,.92/f);halo.scale.set(2.2*f,2.2*f,1);}
    if(this.water&&!this.world.mobile)this.water.material.roughness=.21+Math.sin(this.t*1.1)*.025;
    for(let i=0;i<this.flags.length&&!this.world.mobile;i++){const f=this.flags[i],a=f.geometry.attributes.position.array;a[8]=Math.sin(this.t*2.7+i*.8)*.12;f.geometry.attributes.position.needsUpdate=true;f.geometry.computeVertexNormals();}
    let nearest=null,distance=16;
    for(const f of this.flames){const d=Math.hypot(f.flame.position.x-p.x,f.flame.position.z-p.z);if(d<distance){distance=d;nearest=f.flame.position;}}
    if(this.lamp){this.lamp.visible=!!nearest&&this.world.detailScale>.65;if(nearest){this.lamp.position.copy(nearest);this.lamp.intensity=10+Math.sin(this.t*8)*1.1;}}

  }
}
