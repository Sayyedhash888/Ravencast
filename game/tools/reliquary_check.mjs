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
