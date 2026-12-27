// Create compact, textured LODs of the existing licensed static kits.
// Run with npm ci and node tools/build-mobile-packs.mjs.
import {Document,NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup,mergeDocuments,prune,simplifyPrimitive,weld,meshopt} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptSimplifier,MeshoptDecoder} from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import {CITY_VILLAGE_MODELS,CITY_PROP_MODELS} from '../src/game/world/City.js';
import {GUILD_VILLAGE_MODELS,GUILD_PROP_MODELS} from '../src/game/world/GuildInterior.js';
import {BIOME_MODELS} from '../src/game/world/Biomes.js';
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready, MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const kits={village:[...CITY_VILLAGE_MODELS,...GUILD_VILLAGE_MODELS],props:[...CITY_PROP_MODELS,...GUILD_PROP_MODELS],nature:BIOME_MODELS};
const out='public/assets/mobile';await fs.mkdir(out,{recursive:true});
for(const [kit,names] of Object.entries(kits)){
  const target=new Document();const main=target.createScene('Mobile kit '+kit);
  let before=0,after=0;
  for(const name of new Set(names)){
    const src=await io.read('public/assets/'+kit+'/'+name+'.gltf');
    for(const m of src.getRoot().listMaterials()){
      m.setNormalTexture(null).setOcclusionTexture(null).setMetallicRoughnessTexture(null).setMetallicFactor(0).setRoughnessFactor(1);
    }
    await src.transform(weld({overwrite:false}),prune());
    for(const m of src.getRoot().listMeshes())for(const prim of m.listPrimitives()){
      const n=prim.getIndices()?.getCount()||prim.getAttribute('POSITION')?.getCount()||0;before+=n/3;
      if(n>480 && prim.getIndices()){
        const isTree=/Tree|Pine/i.test(name),isRoof=/Roof/i.test(name);
        const ratio=isTree?.12:isRoof?.12:.24;
        const simplifier=kit==='nature'?{...MeshoptSimplifier,simplify:(indices,positions,stride,target,error,flags)=>{
          const regular=MeshoptSimplifier.simplify(indices,positions,stride,target,error,flags);
          if(regular[0].length<=target*1.5||indices.length<1000)return regular;
          const loose=MeshoptSimplifier.simplifySloppy(indices,positions,stride,null,target,.18);
          return loose[0].length>=12&&loose[0].length<regular[0].length?loose:regular;
        }}:MeshoptSimplifier;
        simplifyPrimitive(prim,{simplifier,ratio:kit==='nature'?.14:ratio,error:isTree?.065:.035,lockBorder:false});
      }
      after+=(prim.getIndices()?.getCount()||prim.getAttribute('POSITION')?.getCount()||0)/3;
    }
    await src.transform(prune());
    const mapping=mergeDocuments(target,src);
    const wrapper=target.createNode(name);
    for(const sc of src.getRoot().listScenes()){
      const copied=mapping.get(sc);
      for(const node of [...copied.listChildren()]){copied.removeChild(node);wrapper.addChild(node);}
      copied.dispose();
    }
    main.addChild(wrapper);
  }
  target.getRoot().setDefaultScene(main);
  await target.transform(dedup(),prune());
  for(const t of target.getRoot().listTextures()){
    const im=t.getImage();if(!im)continue;
    const pipeline=sharp(im).resize({width:384,height:384,fit:'inside',withoutEnlargement:true});
    const meta=await pipeline.metadata();
    const encode=meta.hasAlpha?pipeline.png({compressionLevel:9,palette:true,quality:85}):pipeline.jpeg({quality:75,mozjpeg:true});
    const data=await encode.toBuffer();
    t.setImage(new Uint8Array(data)).setMimeType(meta.hasAlpha?'image/png':'image/jpeg').setURI('');
  }
  // Compress buffers (positions, indices and UVs), not textures.
  await target.transform(meshopt({encoder:MeshoptEncoder,level:'medium'}));
  const buffer=target.getRoot().listBuffers()[0]||target.createBuffer();
  for(const a of target.getRoot().listAccessors())a.setBuffer(buffer);
  for(const b of target.getRoot().listBuffers())if(b!==buffer)b.dispose();
  await io.write(out+'/'+kit+'.glb',target);
  console.log(kit,new Set(names).size,'unique items',Math.round(before),'->',Math.round(after),'triangles',Math.round((await fs.stat(out+'/'+kit+'.glb')).size/1024)+' KiB');
}
