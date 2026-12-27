// Walk normally in sub-threshold increments. A per-poll reference reset
// previously left the entire mobile scenery selection stuck at fast travel.
import assert from 'node:assert/strict';
import { Vector3, Sphere, PlaneGeometry, PerspectiveCamera } from 'three';
import { World } from '../src/game/world/World.js';
const distant=()=>({visible:true,boundingSphere:new Sphere(new Vector3(40,0,0),1)});
const oak=distant(),house=distant(),world={
 area:'world',mobile:true,drawDistance:30,_chunksDirty:true,_chunkPos:new Vector3(1000,0,1000),
 biomes:{regions:[{center:[30,0],radius:80,meshes:[oak]}]},city:{meshes:[house]}
};
const move=x=>World.prototype._updateChunks.call(world,new Vector3(x,0,0),false);
move(0);assert.equal(oak.visible,false);assert.equal(house.visible,false);
for(let x=1.5;x<=12;x+=1.5)move(x);
assert.equal(oak.visible,true,'nearby biome appeared after accumulated steps');
assert.equal(house.visible,true,'nearby city chunk appeared on foot');
assert.equal(world._chunkPos.x,12);
for(let x=10.5;x>=0;x-=1.5)move(x);
assert.equal(oak.visible,false);assert.equal(house.visible,false);
console.log('PASS: city and biome chunks appear and disappear on ordinary 1.5 m walking updates');


const { enableGroundWindow }=await import('../src/game/world/Regions.js');
const grid=new PlaneGeometry(660,660,108,108);grid.rotateX(-Math.PI/2);
const update=enableGroundWindow(grid,108),cam=new PerspectiveCamera(49,2.12,.1,700);
cam.position.set(0,5,0);cam.lookAt(0,0,-50);update(cam);
const first=grid.drawRange.count,front=grid.index.array.slice(0,first);
assert.ok(first>0&&first<108*108*6);
cam.lookAt(0,0,50);update(cam);
assert.ok(grid.drawRange.count>0&&grid.drawRange.count<108*108*6);
assert.notDeepEqual(grid.index.array.slice(0,grid.drawRange.count),front);
console.log('PASS: rotating camera switches exactly one indexed surface to a new visible sector');
