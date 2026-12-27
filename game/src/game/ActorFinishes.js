import * as THREE from 'three';

/** One authored colour grade per shared UV atlas, not per actor or frame.
 * Preserves the original seams, painted shading, alpha and texture resolution.
 * A cooler forged-steel uniform remains readable against both woods and sand;
 * beast palettes distinguish imp flesh from the ochre-hide puglin.
 */
const FINISH = {
  ranger:'ranger', rangerF:'ranger', peasantM:'peasant', peasantF:'peasant',
  imp:'imp', puglin:'puglin'
};
const graded=new WeakMap();
const clamp=v=>Math.max(0,Math.min(255,v));
export function finishActorMaterials(key,scene,mobile){
  const style=FINISH[key];if(!style)return;
  const seen=new Set();
  scene.traverse(o=>{
    if(!o.isMesh||!o.material)return;
    for(const m of (Array.isArray(o.material)?o.material:[o.material])){
      if(seen.has(m))continue;seen.add(m);
      const enemy=style==='imp'||style==='puglin';
      const atlas=enemy||/MI_(Ranger|Peasant)/i.test(m.name||'');
      if(atlas&&m.map)m.map=finishAtlas(m.map,style,mobile);
      if(enemy){
        // Keep the source's eye/mark emission; cap radiance even on HDR.
        if(m.emissive){if(!m.emissiveMap)m.emissive.setHex(0);m.emissiveIntensity=Math.min(.68,m.emissiveIntensity??1);}
        if('metalness' in m)m.metalness=Math.min(.34,m.metalness);
        if('roughness' in m)m.roughness=Math.max(.75,m.roughness);
      }else if(atlas){
        if('roughness' in m)m.roughness=Math.max(.7,m.roughness);
        if('metalness' in m)m.metalness=Math.min(.55,m.metalness);
      }
    }
  });
}

function finishAtlas(texture,style,mobile){
  let byStyle=graded.get(texture);
  if(!byStyle){byStyle=new Map();graded.set(texture,byStyle);}
  const key=style+(mobile?':lite':':full');if(byStyle.has(key))return byStyle.get(key);
  const img=texture.image,w=img?.width,h=img?.height;if(!w||!h)return texture;
  const bound=mobile?512:1024,scale=Math.min(1,bound/Math.max(w,h));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
  try{
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const image=ctx.getImageData(0,0,canvas.width,canvas.height),d=image.data;
    for(let i=0;i<d.length;i+=4){
      if(!d[i+3])continue;
      const r=d[i],g=d[i+1],b=d[i+2],l=.299*r+.587*g+.114*b;
      let rr=r,gg=g,bb=b;
      if(style==='ranger'&&g>r*1.07&&g>b*1.08){
        // Emerald tunic -> slate-blue wool, preserving the baked dark folds.
        rr=l*.82+17;gg=l*.94+21;bb=l*1.18+29;
      }else if((style==='ranger'||style==='peasant')&&r>g&&g>b&&l<146){
        // Oiled leather: highlight the material rather than painting over it.
        rr=r*1.08+10;gg=g*1.1+8;bb=b*1.12+5;
      }else if(style==='imp'&&r>g*1.23&&r>b*1.02){
        rr=l*1.48+18;gg=l*.64+12;bb=l*.61+13;
      }else if(style==='puglin'&&g>r*.9&&g>b*1.12){
        rr=l*1.20+17;gg=l*.90+10;bb=l*.64+7;
      }else if(style==='ranger'){
        // Distinguish cool steel hardware and catch light at the edges.
        rr=r*1.03+5;gg=g*1.04+7;bb=b*1.05+11;
      }
      // Subtle original weave/grain, sub-pixel at gameplay distance. No
      // additional render pass, normal map, geometry or texture fetch.
      const x=(i/4)%canvas.width,y=Math.floor(i/4/canvas.width);
      const fleck=style==='ranger'||style==='peasant'?((x*13+y*17)%11-5)*.38:0;
      d[i]=clamp(rr+fleck);d[i+1]=clamp(gg+fleck);d[i+2]=clamp(bb+fleck);
    }
    ctx.putImageData(image,0,0);
    const t=texture.clone();t.source=new THREE.Source(canvas);t.anisotropy=mobile?1:Math.min(4,t.anisotropy||1);t.needsUpdate=true;
    byStyle.set(key,t);return t;
  }catch{return texture;}
}
