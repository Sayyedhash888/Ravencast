import * as THREE from 'three';
import { mulberry32, fbm } from './Placement.js';
import { terrainHeight } from './Regions.js';

/** A lightweight landscape horizon and drifting motes; no extra lights or
 * per-frame allocations. The silhouettes live beyond the playable boundary. */
export class Atmosphere {
  constructor(world){
    this.world=world;this.clock=0;const rng=mulberry32(65413);
    const scene=world.scene;
    this.horizon=new THREE.Group();this.horizon.name='distant mountain range';
    for(let layer=0;layer<3;layer++){
      const count=148,radius=344+layer*34;
      const positions=[],indices=[],colors=[];
      const base=new THREE.Color([0x495d5b,0x637981,0x869398][layer]);
      for(let j=0;j<=count;j++){
        const a=j/count*Math.PI*2;
        const nois=fbm(Math.cos(a)*3+layer*8,Math.sin(a)*3,layer+13,4);
        const ridge=8+nois*42+Math.pow(Math.abs(Math.sin(a*(5+layer)+layer)),3)*(15+layer*14);
        const rr=radius+Math.sin(a*7+layer)*8;
        const x=Math.cos(a)*rr,z=Math.sin(a)*rr;
        const lower=base.clone().multiplyScalar(.75), upper=base.clone().lerp(new THREE.Color(0xa6b0a8),.08+ridge/480);
        positions.push(x,-12,z,x,ridge,z);colors.push(lower.r,lower.g,lower.b,upper.r,upper.g,upper.b);
        if(j<count){const k=j*2;indices.push(k,k+1,k+2,k+2,k+1,k+3);}
      }
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
      const mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false,toneMapped:false});
      const mesh=new THREE.Mesh(geo,mat);mesh.frustumCulled=false;this.horizon.add(mesh);
    }
    scene.add(this.horizon);
    // local luminous motes, drifting near the view without maintaining thousands of particles
    this.count=110;const p=new Float32Array(this.count*3);this.seeds=[];
    for(let i=0;i<this.count;i++){this.seeds.push([rng()*2-1,rng()*2-1,rng(),rng()]);}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(p,3).setUsage(THREE.DynamicDrawUsage));
    const c=document.createElement('canvas');c.width=c.height=32;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'rgba(255,255,235,1)');g.addColorStop(.2,'rgba(255,238,186,.75)');g.addColorStop(1,'rgba(255,225,155,0)');ctx.fillStyle=g;ctx.fillRect(0,0,32,32);
    const map=new THREE.CanvasTexture(c);
    this.motes=new THREE.Points(geo,new THREE.PointsMaterial({map,color:0xf1ddab,size:.105,transparent:true,opacity:.65,depthWrite:false,blending:THREE.AdditiveBlending}));this.motes.frustumCulled=false;
    scene.add(this.motes);
  }
  update(dt,p){
    this.clock+=dt;const t=this.clock;
    const outside=this.world.area==='world';
    this.horizon.visible=outside;this.motes.visible=outside&&this.world.detailScale>.65;
    if(!this.motes.visible)return;
    const array=this.motes.geometry.attributes.position.array;
    for(let i=0;i<this.count;i++){
      const [a,b,c,d]=this.seeds[i],x=p.x+a*24+Math.sin(t*.35+d*6)*2.5,z=p.z+b*24+Math.cos(t*.28+d*6)*2.5;
      array[i*3]=x;array[i*3+1]=terrainHeight(x,z)+.7+c*6+Math.sin(t*.7+d*9)*.35;array[i*3+2]=z;
    }
    this.motes.geometry.attributes.position.needsUpdate=true;
  }
}
