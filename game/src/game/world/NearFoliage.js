import * as THREE from 'three';
import { biomeAt, terrainHeight, CITY } from './Regions.js';
import { mulberry32, valueNoise } from './Placement.js';

/** Animated tufts near the player; fewer than 30k tiny triangles on Low.
 * Deterministic world-space scatter, no collision or extra textures. */
export class NearFoliage {
  constructor(world){
    this.world=world;this.grid=0;this.lastX=1e9;this.lastZ=1e9;this.lastDetail=-1;this.time={value:0};
    const positions=[],colors=[];
    const color0=new THREE.Color(0x50623d),color1=new THREE.Color(0xc5c18a);
    for(let j=0;j<7;j++){
      const a=j*2.399,dx=Math.cos(a),dz=Math.sin(a),w=.056, h=.37+j%3*.11,bend=.14+j*.019;
      const ox=dx*.13,oz=dz*.13;
      positions.push(ox-dz*w,0,oz+dx*w,ox+dz*w,0,oz-dx*w,ox+dx*bend,h,oz+dz*bend);
      colors.push(color0.r,color0.g,color0.b,color0.r,color0.g,color0.b,color1.r,color1.g,color1.b);
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
    const mat=new THREE.MeshStandardMaterial({vertexColors:true,color:0xffffff,roughness:1,side:THREE.DoubleSide});
    mat.onBeforeCompile=shader=>{
      shader.uniforms.uWind=this.time;
      shader.vertexShader='uniform float uWind;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 seed=instanceMatrix[3].xz;
        float wind=sin(uWind*1.5+seed.x*.12+seed.y*.18)*.09+sin(uWind*2.5+seed.x*.33)*.035;
        transformed.x += wind*pow(position.y,1.7);
        transformed.z += wind*.6*position.y;`);
    };
    const max=world.mobile?1200:8500;this.mesh=new THREE.InstancedMesh(geo,mat,max);this.mesh.count=0;this.mesh.castShadow=false;this.mesh.receiveShadow=true;this.mesh.frustumCulled=false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);world.scene.add(this.mesh);
    this.o=new THREE.Object3D();this.color=new THREE.Color();
  }
  update(dt,p){
    this.time.value+=dt;
    const outside=this.world.area==='world'&&Math.hypot(p.x,p.z)>CITY.wallRadius+5;
    this.mesh.visible=outside;if(!outside)return;
    const gx=Math.floor(p.x/8),gz=Math.floor(p.z/8),detail=this.world.detailScale;
    if(gx===this.lastX&&gz===this.lastZ&&detail===this.lastDetail)return;
    this.lastX=gx;this.lastZ=gz;this.lastDetail=detail;
    let count=0;
    const tiles=[];for(let iz=worldMobileMin(this.world);iz<=-worldMobileMin(this.world);iz++)for(let ix=worldMobileMin(this.world);ix<=-worldMobileMin(this.world);ix++)tiles.push([ix,iz]);tiles.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b));
    for(const [ix,iz] of tiles){
      const xx=gx+ix,zz=gz+iz;
      const rng=mulberry32((xx*73856093)^(zz*19349663)^0x045d9f3b);
      const range=Math.hypot(ix,iz);const n=Math.round((range<1.5?250+detail*180:range<2.9?100+detail*90:38+detail*35)*(this.world.mobile?.28:1));
      for(let k=0;k<n;k++){
        const x=xx*8+rng()*8,z=zz*8+rng()*8;
        if(Math.hypot(x,z)<CITY.wallRadius+5||Math.hypot(x,z)>297||valueNoise(x*.15,z*.15,8)<.34)continue;
        const biome=biomeAt(x,z);if(biome==='desert'&&rng()>.23)continue;
        // Don't put long grass on the central roads or under the watch altars.
        let nearRoad=false;
        for(const [vx,vz] of [[0,-168],[146,84],[-146,84]]){const f=(x*vx+z*vz)/(vx*vx+vz*vz);if(f>.27&&f<1 && Math.hypot(x-vx*f,z-vz*f)<3){nearRoad=true;break;}}
        if(nearRoad)continue;
        const v=biome==='blight'?[.74,.57,.43]:biome==='desert'?[.88,.75,.49]:[.71,.85,.56];
        const shade=.78+rng()*.36;
        this.color.setRGB(v[0]*shade,v[1]*shade,v[2]*shade);
        const o=this.o;o.position.set(x,terrainHeight(x,z)-.035,z);o.rotation.set(0,rng()*Math.PI*2,0);o.scale.setScalar(.65+rng()*.85);o.updateMatrix();
        if(count>=this.mesh.instanceMatrix.count)break;
        this.mesh.setMatrixAt(count,o.matrix);this.mesh.setColorAt(count,this.color);count++;
      }
    }
    this.mesh.count=count;this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
  }
}

function worldMobileMin(world){return world.mobile?-1:-3;}
