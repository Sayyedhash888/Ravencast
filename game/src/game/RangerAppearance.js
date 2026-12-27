import * as THREE from 'three';

/** Original lightweight cloth and armor, bound to the animated torso rather
 * than requiring a second rigid character model. The silhouette stays readable
 * against dark forests and bright courtyards. */
export class RangerAppearance{
  constructor(player){
    this.player=player;this.root=player.root;
    this.spine=player.model.getObjectByName('spine_03')||player.model.getObjectByName('spine_02');
    this.anchor=new THREE.Vector3();this.phase=0;
    const nx=14,ny=20,vertices=[],uv=[],colors=[],indices=[];
    this.nx=nx;this.ny=ny;
    const cloth=new THREE.Color(player.hero?.cloak||0x4e262f),edge=new THREE.Color(0xbba16e),seam=new THREE.Color(0x7c4340);
    for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
      vertices.push(0,0,0);uv.push(x/nx,y/ny);
      const u=x/nx*2-1,v=y/ny;
      const chevron=Math.abs(v-(.40+Math.abs(u)*.15))<.026&&Math.abs(u)<.54;
      const tail=Math.abs(u)<.08&&v>.40&&v<.59;
      const tint=x===0||x===nx||y===ny||chevron||tail?edge:x===1||x===nx-1||y===ny-1?seam:cloth;
      colors.push(tint.r,tint.g,tint.b);
      if(x<nx&&y<ny){const a=y*(nx+1)+x;indices.push(a,a+1,a+nx+1,a+1,a+nx+2,a+nx+1);}
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3).setUsage(THREE.DynamicDrawUsage));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);
    const fabric=document.createElement('canvas');fabric.width=fabric.height=128;const ctx=fabric.getContext('2d');ctx.fillStyle='#ded9ce';ctx.fillRect(0,0,128,128);
    for(let j=0;j<128;j+=3){ctx.fillStyle=j%2?'#c1b9af':'#e5e0d6';ctx.fillRect(j,0,1,128);ctx.fillRect(0,j,128,1);}
    const bump=new THREE.CanvasTexture(fabric);bump.wrapS=bump.wrapT=THREE.RepeatWrapping;bump.repeat.set(7,9);
    const mat=new THREE.MeshStandardMaterial({vertexColors:true,map:bump,roughness:1,side:THREE.DoubleSide,bumpMap:bump,bumpScale:.015});
    this.cape=new THREE.Mesh(geo,mat);this.cape.frustumCulled=false;this.cape.castShadow=true;this.cape.receiveShadow=true;this.root.add(this.cape);
    // Layered upper-back plate, understated forged metal trim.
    this.plates=new THREE.Group();this.root.add(this.plates);
    const metal=new THREE.MeshStandardMaterial({color:0x746d60,metalness:.46,roughness:.64});
    const trim=new THREE.MeshStandardMaterial({color:0x98805b,metalness:.68,roughness:.5});
    for(const side of [-1,1]){
      const shoulder=new THREE.Mesh(new THREE.SphereGeometry(.115,12,7,0,Math.PI*2,0,Math.PI*.66),metal);
      shoulder.scale.set(1.12,.72,1.0);shoulder.position.set(side*.215,-.05,-.012);shoulder.rotation.z=side*.23;shoulder.castShadow=true;this.plates.add(shoulder);
      const clasp=new THREE.Mesh(new THREE.SphereGeometry(.043,8,6),trim);clasp.position.set(side*.16,-.10,-.11);this.plates.add(clasp);
    }
    this.update(0);
  }
  update(dt){
    const p=this.player;this.phase+=dt;
    // Animate the cape anchor in local player space. A sensible fallback
    // covers custom character models without a named upper spine.
    if(this.spine){this.spine.updateWorldMatrix(true,false);this.spine.getWorldPosition(this.anchor);p.root.worldToLocal(this.anchor);}
    else this.anchor.set(0,p.height*.78,0);
    const ay=Math.max(p.height*.58,Math.min(p.height*.89,this.anchor.y+.09));
    this.plates.position.set(this.anchor.x,ay+.025,this.anchor.z);
    const speed=Math.hypot(p.velocity.x,p.velocity.z),motion=Math.min(1,speed/8);
    const active=p.state!=='dodge'&&p.state!=='dead';
    this.cape.visible=active;this.plates.visible=active&&this.player.hero?.outfit==="peasantF";
    if(!active)return;
    const arr=this.cape.geometry.attributes.position.array;
    const len=p.height*.61;
    for(let y=0;y<=this.ny;y++)for(let x=0;x<=this.nx;x++){
      const u=x/this.nx*2-1,v=y/this.ny,i=(y*(this.nx+1)+x)*3;
      const width=.215+.105*v;
      arr[i]=this.anchor.x+u*width+Math.sin(v*4+this.phase*4)*v*.023;
      arr[i+1]=ay-v*len+motion*v*v*.38+Math.sin(u*5+this.phase*3)*v*.016+v*v*Math.abs(u)*.045;
      arr[i+2]=this.anchor.z-.16-v*.1-motion*v*v*.42+Math.cos(u*9+this.phase*3)*v*.035;
    }
    this.cape.geometry.attributes.position.needsUpdate=true;this.cape.geometry.computeVertexNormals();
  }
}
