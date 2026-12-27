/** An offline, play-earned collection. No real-money payment, timer, or
 * external service. Weapons keep the forged tier and add a small bonus. */
export const HEROES = [
  {id:'rowan',name:'Rowan',role:'Wildwood Ranger · balanced',rarity:'common',outfit:'rangerF',female:true,style:'long',hairColor:0x392a23,skinTint:0xffe4d1,cloak:0x542c30,portrait:0},
  {id:'seris',name:'Seris',role:'Frost Sentinel · 10% lighter attacks',attackCost:.9,rarity:'rare',outfit:'rangerF',female:true,style:'long',hairColor:0xcbd4df,skinTint:0xf1dfd6,cloak:0x344b68,portrait:1},
  {id:'nyra',name:'Nyra',role:'Ember Vanguard · +4 heavy damage',heavyBonus:4,rarity:'legendary',outfit:'rangerF',female:true,style:'buns',hairColor:0x33241f,skinTint:0xbc8a63,cloak:0x9b492d,portrait:2},
  {id:'mira',name:'Mira',role:'Greenwood Scout · 35% cheaper rolls',dodgeCost:.65,rarity:'rare',outfit:'peasantF',female:true,style:'buns',hairColor:0x943e28,skinTint:0xf8d3b2,cloak:0x4d6540,portrait:3},
  {id:'kael',name:'Kael',role:'Iron Watch · +6% guard mitigation',guardBonus:.06,rarity:'common',outfit:'ranger',female:false,style:'parted',hairColor:0x9a7545,skinTint:0xffe4d1,cloak:0x3c4952,portrait:4},
  {id:'dain',name:'Dain',role:'Forgeguard · +12% guard mitigation',guardBonus:.12,rarity:'rare',outfit:'ranger',female:false,style:'buzzed',beard:true,hairColor:0x211b17,skinTint:0xb6875f,cloak:0x713926,portrait:0,sheet:'male',outfitTint:0xd7b08e},
  {id:'lucan',name:'Lucan',role:'Warden of Ash · 8% lighter attacks',attackCost:.92,rarity:'common',outfit:'peasantM',female:false,style:'long',beard:true,hairColor:0xb4b7b3,skinTint:0xffdfca,cloak:0x344c38,portrait:1,sheet:'male',outfitTint:0xbccbb5},
  {id:'alaric',name:'Alaric',role:'Royal Aegis · +3 attack damage',damageBonus:3,rarity:'legendary',outfit:'ranger',female:false,style:'buzzed',hairColor:0x211c18,skinTint:0x9a6849,cloak:0x253e69,portrait:2,sheet:'male',outfitTint:0xa8b3d4},
  {id:'vesper',name:'Vesper',role:'Duskblade · 22% critical chance',crit:.22,rarity:'legendary',outfit:'rangerF',female:true,style:'long',hairColor:0x171820,skinTint:0xf1d5bb,cloak:0x302a52,portrait:5},
];
export const RELIC_WEAPONS=[
  {id:'roadsteel',name:'Roadsteel',role:'Forged blade · +1 damage',rarity:'common',metal:0xb6bcbc,guard:0x9d7c4d,bonus:1,width:.98,length:1.0},
  {id:'thornbound',name:'Thornbound',role:'Jade blade · +2 damage',rarity:'rare',metal:0x9bb3a0,guard:0x526f49,bonus:2,width:1.13,length:1.06},
  {id:'moonsteel',name:'Moonsteel',role:'Frost blade · +2 damage',rarity:'rare',metal:0x9abce7,guard:0x7d91a8,bonus:2,width:.91,length:1.12},
  {id:'emberglass',name:'Emberglass',role:'Flame blade · +3 damage',rarity:'legendary',metal:0xf5ae64,guard:0x9f6c34,emissive:0x5b230b,bonus:3,width:1.19,length:1.08},
  {id:'oathkeeper',name:'Oathkeeper',role:'Royal blade · +3 damage',rarity:'legendary',metal:0xf4e5bb,guard:0xc9a05a,emissive:0x403015,bonus:3,width:1.1,length:1.12},
];
const ITEMS=[...HEROES.map(x=>({...x,kind:'hero'})),...RELIC_WEAPONS.map(x=>({...x,kind:'weapon'}))];
export const RELIQUARY_ODDS=Object.freeze({common:70,rare:25,legendary:5});
const KEY='ravenshold.reliquary.v1', PITY=5, MAX_RANK=5;
export class Reliquary{
  constructor(rng=Math.random){
    this.rng=rng;let saved=null;try{saved=JSON.parse(localStorage.getItem(KEY));}catch{}
    const d=saved||{};
    this.sigils=Number.isInteger(d.sigils)&&d.sigils>=0?d.sigils:4;
    this.essence=Number.isInteger(d.essence)&&d.essence>=0?d.essence:0;
    this.pity=Number.isInteger(d.pity)?Math.max(0,Math.min(4,d.pity)):0;
    this.owned=new Set(['rowan','kael',...(Array.isArray(d.owned)?d.owned.filter(id=>ITEMS.some(x=>x.id===id)):[])]);
    this.ranks=Object.fromEntries([...this.owned].map(id=>[id,Math.max(1,Math.min(MAX_RANK,Number.isInteger(d.ranks?.[id])?d.ranks[id]:1))]));
    this.awarded=new Set(Array.isArray(d.awarded)?d.awarded.filter(x=>typeof x==='string'):[]);
    this.heroId=HEROES.some(x=>x.id===d.heroId)&&this.owned.has(d.heroId)?d.heroId:'rowan';
    this.weaponId=RELIC_WEAPONS.some(x=>x.id===d.weaponId)&&this.owned.has(d.weaponId)?d.weaponId:null;
  }
  get hero(){return HEROES.find(x=>x.id===this.heroId)||HEROES[0];}
  get weapon(){return RELIC_WEAPONS.find(x=>x.id===this.weaponId)||null;}
  get guaranteed(){return PITY-this.pity;}
  get items(){return ITEMS;}
  rank(id){return this.owned.has(id)?this.ranks[id]||1:0;}
  get rankBonus(){return Math.max(0,this.rank(this.heroId)-1)+Math.max(0,this.rank(this.weaponId)-1);}
  save(){try{localStorage.setItem(KEY,JSON.stringify({sigils:this.sigils,essence:this.essence,pity:this.pity,owned:[...this.owned],ranks:this.ranks,awarded:[...this.awarded],heroId:this.heroId,weaponId:this.weaponId}));}catch{}}
  earn(amount,id=null){
    if(id&&this.awarded.has(id))return false;
    if(id)this.awarded.add(id);this.sigils+=Math.max(0,Math.floor(amount));this.save();return true;
  }
  /** Collection-only cheats; unlocking preserves earned ranks and equipment. */
  redeemCheat(raw){
    const code=String(raw??'').trim().toLowerCase();
    if(code==='char'){this.earn(1000);return code;}
    if(code!=='actor'&&code!=='bonk')return null;
    const pool=code==='actor'?HEROES:RELIC_WEAPONS;
    for(const item of pool){
      if(!this.owned.has(item.id)){this.owned.add(item.id);this.ranks[item.id]=1;}
    }
    this.save();return code;
  }
  draw(){
    if(this.sigils<1)return null;this.sigils--;
    const roll=this.rng();
    const rarity=roll<RELIQUARY_ODDS.legendary/100?'legendary':this.pity>=PITY-1||roll<(RELIQUARY_ODDS.legendary+RELIQUARY_ODDS.rare)/100?'rare':'common';
    const pool=ITEMS.filter(x=>x.rarity===rarity),item=pool[Math.min(pool.length-1,Math.floor(this.rng()*pool.length))];
    const duplicate=this.owned.has(item.id),previousRank=this.rank(item.id);this.owned.add(item.id);
    this.ranks[item.id]=Math.min(MAX_RANK,previousRank+1);
    const rank=this.rank(item.id),rankUp=duplicate&&rank>previousRank;
    this.pity=rarity==='common'?this.pity+1:0;
    if(duplicate){this.essence++;if(this.essence>=3){this.essence-=3;this.sigils++;}}
    this.save();return {item,duplicate,rank,rankUp};
  }
  equip(id){
    if(id===null){this.weaponId=null;this.save();return true;}
    if(!this.owned.has(id))return false;
    const item=ITEMS.find(x=>x.id===id);if(!item)return false;
    if(item.kind==='hero')this.heroId=id;else this.weaponId=id;this.save();return true;
  }
}
