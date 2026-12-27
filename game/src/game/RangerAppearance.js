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
    for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
      vertices.push(0,0,0);uv.push(x/nx,1-y/ny);
      const shade=.83+.17*Math.cos((x/nx-.5)*Math.PI);
      colors.push(shade,shade,shade);
      if(x<nx&&y<ny){const a=y*(nx+1)+x;indices.push(a,a+1,a+nx+1,a+1,a+nx+2,a+nx+1);}
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3).setUsage(THREE.DynamicDrawUsage));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);
    // An original raven insignia woven into the same cloth surface: layered
    // shoulder yoke, feather-shaped wingtips, gold stitching and a split hem.
    const fabric=document.createElement('canvas');fabric.width=256;fabric.height=384;
    const ctx=fabric.getContext('2d'),base=new THREE.Color(player.hero?.cloak||0x542c30);
    const fabricGrad=ctx.createLinearGradient(0,0,256,0);
    fabricGrad.addColorStop(0,'#30282a');fabricGrad.addColorStop(.19,'#'+base.clone().lerp(new THREE.Color(0xb28a78),.19).getHexString());
    fabricGrad.addColorStop(.47,'#'+base.getHexString());fabricGrad.addColorStop(.68,'#'+base.clone().lerp(new THREE.Color(0xb28a78),.12).getHexString());fabricGrad.addColorStop(1,'#302829');
    ctx.fillStyle=fabricGrad;ctx.fillRect(0,0,256,384);
    function path(points,fill){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
    for(let i=0;i<256;i+=4){ctx.fillStyle='rgba(242,211,172,.07)';ctx.fillRect(i,0,1,384);}
    for(let i=0;i<384;i+=4){ctx.fillStyle='rgba(24,14,16,.08)';ctx.fillRect(0,i,256,1);}
    path([[0,0],[256,0],[256,45],[192,69],[128,96],[64,69],[0,45]],'#574335');
    for(let row=0;row<3;row++)for(let x=0;x<256;x+=20){
      const y=18+row*13+14*(1-Math.abs(x-128)/128);
      path([[x-6,y],[x+12,y-7],[x+24,y],[x+11,y+11]],row===1?'#77604a':'#695342');
    }
    ctx.strokeStyle='#c3a16e';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(0,47);ctx.lineTo(128,94);ctx.lineTo(256,47);ctx.stroke();
    for(let side of [-1,1]){
      ctx.save();ctx.translate(128,145);ctx.scale(side,1);
      path([[0,28],[20,13],[85,-29],[74,-5],[49,16],[72,1],[62,18],[34,35],[51,27],[41,42],[13,53],[3,47]],'#d9bd82');
      path([[7,39],[56,0],[47,13],[18,39]],'#826144');ctx.restore();
      let x=side<0?10:246;ctx.strokeStyle='#b79361';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,53);ctx.lineTo(x,371);ctx.stroke();
    }
    path([[120,176],[125,153],[134,139],[146,141],[150,147],[142,150],[136,158],[136,178],[126,217],[123,200],[114,211]],'#edce91');
    ctx.strokeStyle='#ad8c60';ctx.lineWidth=3;ctx.strokeRect(8,352,240,19);ctx.fillStyle='#b89a70';
    for(let x=13;x<247;x+=14)path([[x,360],[x+4,356],[x+8,360],[x+4,364]],'#b89a70');
    const emblem=new THREE.CanvasTexture(fabric);emblem.colorSpace=THREE.SRGBColorSpace;
    const clothOptions={vertexColors:true,map:emblem,side:THREE.DoubleSide};
    const mat=player.world.mobile?new THREE.MeshLambertMaterial(clothOptions):new THREE.MeshStandardMaterial({...clothOptions,roughness:.94});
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
