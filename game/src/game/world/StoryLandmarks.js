import * as THREE from 'three';
import { buildPilgrimRoad } from './PilgrimRoad.js';
import { CHAPTERS } from '../Story.js';
import { regionById, terrainHeight } from './Regions.js';

// Distinct ruins are placed in open ground within each existing biome.
// Their low-profile base has a collision radius only around the central plinth,
// leaving the approach and surrounding combat arena clear.
export class StoryLandmarks {
  constructor(world){
    this.world=world;this.sites=[];this.t=0;
    const loader=new THREE.TextureLoader();
    const texture=loader.load('/assets/village/T_UnevenBrick_BaseColor.webp');texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(1,1);
    const normal=loader.load('/assets/village/T_UnevenBrick_Normal.webp');normal.wrapS=normal.wrapT=THREE.RepeatWrapping;
    const stone=new THREE.MeshStandardMaterial({color:0xc6c4b4,map:texture,normalMap:normal,roughness:.88,metalness:.04});
    const aged=new THREE.MeshStandardMaterial({color:0x8e9a85,map:texture,normalMap:normal,roughness:1});
    const bronze=new THREE.MeshStandardMaterial({color:0x94714b,roughness:.53,metalness:.7});
    const make=(g,m,x,y,z,root)=>{
      const mesh=new THREE.Mesh(g,m);mesh.position.set(x,y,z);mesh.receiveShadow=true;mesh.castShadow=true;root.add(mesh);return mesh;
    };
    for(let i=0;i<CHAPTERS.length;i++){
      const c=CHAPTERS[i],r=regionById(c.regionId);
      let [x,z]=r.center;
      // look for clear ground around the centre, stable across loads
      for(let n=0;n<140;n++){
        const a=n*2.39996323,d=2+Math.sqrt(n)*3.2;
        const px=r.center[0]+Math.cos(a)*d,pz=r.center[1]+Math.sin(a)*d;
        if(!world.worldColliders.blocked(px,pz,4.5)){x=px;z=pz;break;}
      }
      const root=new THREE.Group();root.position.set(x,terrainHeight(x,z),z);root.name='campaign-'+c.regionId;
      make(new THREE.CylinderGeometry(3.0,3.4,.28,12),aged,0,.12,0,root);
      make(new THREE.CylinderGeometry(1.85,2.2,.35,8),stone,0,.36,0,root);
      make(new THREE.CylinderGeometry(.72,1.05,.95,6),stone,0,.91,0,root);
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3;
        const h=1.8+(j%3)*.52+(i===2?.6:0);
        const px=Math.cos(a)*2.4,pz=Math.sin(a)*2.4;
        for(let block=0;block<4;block++){
          const hh=h/4-.025, m=make(new THREE.BoxGeometry(.72-block*.04,hh,.72-block*.04),j%2?aged:stone,px,.3+h/4*(block+.5),pz,root);
          m.rotation.y=a+Math.sin(block+j)*.035;m.rotation.z=Math.sin(j+block*2)*.035;
        }
        make(new THREE.BoxGeometry(.91,.20,.91),stone,px,h+.4,pz,root);
        if(j%2===0){const rubble=make(new THREE.DodecahedronGeometry(.31),aged,px*1.26,.22,pz*1.26,root);rubble.rotation.set(j*.8,j,0);}

      }
      if(i===0){
        const bell=make(new THREE.CylinderGeometry(.28,.65,.63,14,1,true),bronze,0,1.52,0,root);
        bell.rotation.z=.26;
      } else if(i===1){
        const plate=make(new THREE.TorusGeometry(.86,.12,8,30),bronze,0,1.5,0,root);
        plate.rotation.x=Math.PI/2;
      } else {
        const crown=make(new THREE.TorusGeometry(.64,.13,8,8),bronze,0,1.45,0,root);
        crown.rotation.x=Math.PI/2;
      }
      const jewelMat=new THREE.MeshStandardMaterial({color:c.color,emissive:c.color,emissiveIntensity:2.3,roughness:.24,metalness:.2});
      const jewel=make(new THREE.OctahedronGeometry(.33),jewelMat,0,2.2,0,root);
      const ring=new THREE.Mesh(new THREE.RingGeometry(2.05,2.12,64),new THREE.MeshBasicMaterial({color:c.color,side:THREE.DoubleSide,transparent:true,opacity:.62,depthWrite:false}));
      ring.rotation.x=-Math.PI/2;ring.position.y=.55;root.add(ring);
      const beam=new THREE.Mesh(new THREE.CylinderGeometry(.035,.48,11,16,1,true),new THREE.MeshBasicMaterial({color:c.color,transparent:true,opacity:.12,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));
      beam.position.y=6.2;root.add(beam);
      if(world.mobile)root.visible=false;
      world.scene.add(root);
      world.worldColliders.addCircle(x,z,1.15);
      for(let j=0;j<6;j++){const a=j*Math.PI/3;world.worldColliders.addCircle(x+Math.cos(a)*2.4,z+Math.sin(a)*2.4,.42);}
      const road=buildPilgrimRoad(world,{x,z},r);
      this.sites.push({x,z,root,jewel,ring,beam,road});
    }
  }
  current(story){return this.sites[story.chapter];}
  update(dt,story,playerPos){
    this.t+=dt;
    for(let i=0;i<this.sites.length;i++){
      const s=this.sites[i];
      s.road.group.visible=this.world.area==='world'&&(!playerPos||Math.hypot(playerPos.x-s.x,playerPos.z-s.z)<122);
      s.root.visible=this.world.area==='world'&&(!this.world.mobile||!playerPos||Math.hypot(s.x-playerPos.x,s.z-playerPos.z)<this.world.drawDistance+12);
      const active=story?.chapter===i&&['investigate','combat'].includes(story.phase);
      s.beam.visible=!!active;s.ring.visible=!!active;s.jewel.visible=!!active&&story.phase==='investigate';
      if(active){s.jewel.position.y=2.2+Math.sin(this.t*1.6)*.19;s.jewel.rotation.y+=dt*.8;s.ring.material.opacity=.43+Math.sin(this.t*2.1)*.2;}
    }
  }
}
