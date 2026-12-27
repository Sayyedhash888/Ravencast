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
    // Low 3D foothills overlap the distant painted Marches. Irregular
    // gullies give camera translation parallax. One draw; no vertical bands.
    const pos=[],col=[];const count=95,levels=3,TAU=Math.PI*2;
    const palettes=[[0x535b62,0x8a8179,0xb2a799],[0x859296,0x9da5a3,0xc1beb2]];
    const sun=new THREE.Vector3(-.55,.51,-.43).normalize(),v0=new THREE.Vector3(),v1=new THREE.Vector3(),norm=new THREE.Vector3();
    for(let layer=0;layer<2;layer++){
      const cs=palettes[layer].map(x=>new THREE.Color(x)),grid=[];
      for(let j=0;j<count;j++){
        const a=j/count*TAU,c=Math.cos(a),s=Math.sin(a);
        const peaks=Math.pow(.50+.50*Math.sin(9*a+layer*1.71+2.7*Math.sin(3*a+.8)),1.86);
        const crown=1+2*layer+peaks*(5+4*layer)+5*fbm(c*9+8,s*9,layer+5,3);
        const row=[];
        for(let k=0;k<levels;k++){
          const t=k/(levels-1),u=t*.96+.04,n=fbm(c*(6+t*6),s*(6+t*6)+k*.67,13+layer,3);
          const radius=281+layer*72+t*76+10*Math.sin(13*a+t*3)+13*n;
          row.push([c*radius,-9+(crown+10)*Math.pow(u,1.27)+Math.sin(a*23+t*3)*u*1.6+(n-.5)*3*u,s*radius]);
        }grid.push(row);
      }
      const tri=(a,b,c)=>{
        v0.fromArray(b).sub(v1.fromArray(a));v1.fromArray(c).sub(norm.fromArray(a));norm.crossVectors(v0,v1).normalize();
        if(norm.y<0)norm.negate();
        const lit=Math.max(0,norm.dot(sun)),alt=(a[1]+b[1]+c[1])/3;
        const tint=cs[0].clone().lerp(cs[1],.19+.70*lit);
        if(alt>52+layer*13&&norm.y>.38)tint.lerp(cs[2],Math.min(.52,(alt-44-layer*13)*.014)*(.28+lit));
        for(const pt of [a,b,c]){pos.push(...pt);col.push(tint.r,tint.g,tint.b);}
      };
      for(let j=0;j<count;j++)for(let k=0;k<levels-1;k++){
        const x=grid[j],y=grid[(j+1)%count];tri(x[k],y[k],x[k+1]);tri(y[k],y[k+1],x[k+1]);
      }
    }
    const range=new THREE.BufferGeometry();range.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));range.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    this.horizon.add(new THREE.Mesh(range,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false})));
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
    // The emergency 3D skyline must not obscure the painted foothills.
    this.horizon.visible=outside&&!this.world.hasPaintedHorizon;this.motes.visible=outside&&this.world.detailScale>.65;
    if(!this.motes.visible)return;
    const array=this.motes.geometry.attributes.position.array;
    for(let i=0;i<this.count;i++){
      const [a,b,c,d]=this.seeds[i],x=p.x+a*24+Math.sin(t*.35+d*6)*2.5,z=p.z+b*24+Math.cos(t*.28+d*6)*2.5;
      array[i*3]=x;array[i*3+1]=terrainHeight(x,z)+.7+c*6+Math.sin(t*.7+d*9)*.35;array[i*3+2]=z;
    }
    this.motes.geometry.attributes.position.needsUpdate=true;
  }
}
