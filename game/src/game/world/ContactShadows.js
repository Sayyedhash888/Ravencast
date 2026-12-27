import * as THREE from 'three';
/** A small ambient contact pass retained when dynamic shadow maps are off.
 * The instanced quads are dark at their centre and fade at the edge. */
export class ContactShadows {
  constructor(world){
    this.world=world;
    const c=document.createElement('canvas');c.width=c.height=64;
    const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'rgba(0,0,0,.66)');g.addColorStop(.4,'rgba(0,0,0,.38)');g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
    const tex=new THREE.CanvasTexture(c);
    const geo=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);
    const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,opacity:.72,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,toneMapped:false});
    const solids=world.worldColliders.all.filter(x=>Math.hypot(x.x,x.z)<44);
    this.fixed=new THREE.InstancedMesh(geo,mat,solids.length);
    this.dynamic=new THREE.InstancedMesh(geo,mat,40);this.dynamic.count=0;
    this.dynamic.frustumCulled=false;this.dynamic.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.o=new THREE.Object3D();
    solids.forEach((v,i)=>{const scale=v.r?[v.r+.3,v.r+.3]:[v.hw+.6,v.hd+.6];this.set(this.fixed,i,v.x,v.z,world.groundAt(v.x,v.z),scale[0],scale[1],v.yaw||0);});
    this.fixed.computeBoundingSphere();world.scene.add(this.fixed,this.dynamic);
  }
  set(inst,i,x,z,y,sx,sz,yaw=0){const o=this.o;o.position.set(x,y+.045,z);o.scale.set(sx,1,sz);o.rotation.set(0,yaw,0);o.updateMatrix();inst.setMatrixAt(i,o.matrix);}
  update(game){
    const inGuild=this.world.area==='guild',p=game.player.root.position;
    this.fixed.visible=!inGuild&&Math.hypot(p.x,p.z)<90;
    this.dynamic.material.opacity=game.engine.renderer.shadowMap.enabled?.35:.88;
    let i=0;
    for(const a of [game.player,...(inGuild?game.npcs:game.citizens),...(inGuild?[]:game.enemies)]){
      if(!a.root.visible||a.state==='dead'||i>=40)continue;
      const v=a.root.position;if(Math.hypot(v.x-p.x,v.z-p.z)>36)continue;
      const k=a.def?.scale||1;
      this.set(this.dynamic,i++,v.x,v.z,this.world.groundAt(v.x,v.z),.65*k,.48*k,a.root.rotation.y);
    }
    this.dynamic.count=i;this.dynamic.instanceMatrix.needsUpdate=true;
  }
}
