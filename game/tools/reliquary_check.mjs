import assert from 'node:assert/strict';
import { Reliquary, HEROES } from '../src/game/Reliquary.js';
const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
const bag=new Reliquary(()=>.99);
assert.equal(bag.sigils,4);assert.equal(bag.hero.id,'rowan');assert.equal(HEROES.filter(h=>h.female).length,5);
for(let i=0;i<4;i++){const r=bag.draw();assert.equal(r.item.rarity,'common');}
assert.equal(bag.guaranteed,1);
assert.equal(bag.earn(2,'chapter-0'),true);assert.equal(bag.earn(2,'chapter-0'),false);
const rare=bag.draw();assert.equal(rare.item.rarity,'rare');assert.equal(bag.guaranteed,5);
assert.equal(bag.equip(rare.item.id),true);assert.equal(new Reliquary().owned.has(rare.item.id),true);
assert.equal(bag.equip('not-real'),false);
const legendary=new Reliquary(()=>.01);const pull=legendary.draw();assert.equal(pull.item.rarity,'legendary');assert(legendary.owned.has(pull.item.id));
legendary.sigils=0;assert.equal(legendary.draw(),null);
console.log('Reliquary: starter roster, odds, pity, earned rewards, equipment and persistence verified.');
assert.equal(HEROES.length,9);
for (const tier of ['rare','legendary']) {
  assert.equal(HEROES.filter(h=>h.rarity===tier&&h.female).length,2);
  assert.equal(HEROES.filter(h=>h.rarity===tier&&!h.female).length,1);
}
assert.equal(HEROES.filter(h=>h.rarity==='common').length,3);
store.clear();
const rankBag=new Reliquary(()=>.5);
rankBag.rng=()=>.31; // common pool, Kael
rankBag.earn(20);
for(let i=0;i<4;i++){const r=rankBag.draw();assert.equal(r.item.id,'kael');assert.equal(r.rank,i+2);assert.equal(r.rankUp,true);}
assert.equal(rankBag.equip('kael'),true);assert.equal(rankBag.rankBonus,4);assert.equal(new Reliquary().rank('kael'),5);
rankBag.draw(); // pity consumes its fifth draw
const repeat=rankBag.draw();assert.equal(repeat.rank,5);assert.equal(repeat.rankUp,false);
for(const [roll,expected] of [[.0499,'legendary'],[.05,'rare'],[.2999,'rare'],[.30,'common']]){
  store.clear();const rolls=[roll,0];const test=new Reliquary(()=>rolls.shift());assert.equal(test.draw().item.rarity,expected);
}
for(const [roll,expected] of [[.0499,'legendary'],[.05,'rare'],[.99,'rare']]) {
  store.clear();const rolls=[roll,0];const test=new Reliquary(()=>rolls.shift());test.pity=4;assert.equal(test.draw().item.rarity,expected);
}
console.log('Nine champions, 70/25/5 threshold boundaries, guaranteed draws and duplicate ranks verified.');
