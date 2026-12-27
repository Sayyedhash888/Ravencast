import { regionById } from './world/Regions.js';

export const CHAPTERS = [
  {
    numeral: 'I', title: 'The Bell That Went Silent', regionId: 'forest',
    relic: 'The shattered bell', encounter: 'Silence at the watchtower',
    briefing: ['Three nights ago the north watch stopped ringing its bell. The last scout spoke of a voice beneath the roots.',
      'Find the watchtower in Wildwood. Bring back whatever has taken its voice.'],
    discovery: 'The bell is split from within. A strange amber shard pulses between the fragments. Something is coming.',
    aftermath: ['So the stories were true. Each of our old watchfires was bound by a shard of the same seal.',
      'The next was buried in Emberwood. Find it before the ash swallows the road.'],
    enemies: ['imp','imp','imp'], type:'slay', target:3, gold:540, xp:200, color:0xdbc17c,
  },
  {
    numeral:'II', title:'What the Fire Remembers', regionId:'blight',
    relic:'The ember altar', encounter:'The firekeepers',
    briefing:['The shard is warm. The seal was built to hold something below the Sunscorch Flats.',
      'Go east to the ruined altar. We cannot let the firekeepers carry the second shard away.'],
    discovery:'A mural shows a crowned Warden beneath the sands. The firekeepers have already reached the altar.',
    aftermath:['The Warden was once our protector. The guild chained it to keep the walls safe.',
      'You hold two shards now. The third rests with the Warden itself. Make your own choice when you stand before it.'],
    enemies:['imp','puglin','imp','puglin'], type:'slay', target:4, gold:1000, xp:400, color:0xf0954e,
  },
  {
    numeral:'III', title:'Crown of Cinders', regionId:'desert',
    relic:'The broken seal', encounter:'The Hollow Warden',
    briefing:['Once the seal breaks, the city will hear the bell again. Or it will hear nothing ever after.',
      'Take the road to Sunscorch Flats. Face the Warden, then return to Maren.'],
    discovery:'The old seal trembles. The Warden rises, crowned in the light of a broken oath.',
    aftermath:['The last shard is yours. Ravenshold is safe, but you alone decide what its peace will cost.'],
    enemies:['warden','puglin','imp'], type:'elite', target:1, gold:1600, xp:650, color:0x91c7cd,
  },
];

const KEY='ravenshold.campaign.v1';
export class Story {
  constructor(data = {}) {
    const chapter = Number.isInteger(data.chapter) ? data.chapter : 0;
    this.chapter = Math.max(0, Math.min(CHAPTERS.length-1,chapter));
    this.phase = ['briefing','investigate','combat','return','choice','completed'].includes(data.phase) ? data.phase : 'briefing';
    this.ending = ['restore','release'].includes(data.ending) ? data.ending : null;
  }
  get current(){ return CHAPTERS[this.chapter]; }
  get finished(){ return this.phase==='completed'; }
  toJSON(){ return {chapter:this.chapter,phase:this.phase,ending:this.ending}; }
  createMission(){
    const c=this.current, r=regionById(c.regionId);
    return {id:'story-'+this.chapter,story:true, regionId:r.id,regionName:r.name,biome:r.biome,
      title:c.title,description:c.encounter,type:c.type,target:c.target,progress:0,
      difficulty:{skulls:this.chapter+1,label:'Story'},gold:c.gold,xp:c.xp,rewardLabel:c.gold+' gold'};
  }
}
export function readCheckpoint(){
  try { const d=JSON.parse(localStorage.getItem(KEY)); return d?.v===1&&d.story&&d.progression?d:null; } catch {return null;}
}
export function writeCheckpoint(data){
  try{localStorage.setItem(KEY,JSON.stringify(data));return true;}catch{return false;}
}
export function clearCheckpoint(){try{localStorage.removeItem(KEY);}catch{}}
