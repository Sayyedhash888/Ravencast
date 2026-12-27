// Standalone campaign state verification using the production game methods.
// Run: node tools/campaign_check.mjs
import assert from 'node:assert/strict';
import { Story, CHAPTERS, readCheckpoint, writeCheckpoint, clearCheckpoint } from '../src/game/Story.js';
import { MissionSystem } from '../src/game/Missions.js';
import { Progression } from '../src/game/Progression.js';
import { Game } from '../src/game/Game.js';
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
let assertions=0;
const check=(a,b)=>{assert.deepEqual(a,b);assertions++;};
for(const ending of ['restore','release']){
  const progression=new Progression(false);
  const g={
    story:new Story(),progression,missions:new MissionSystem(progression),_registered:false,collection:{earn(){return true;}},
    player:{health:100,heal(){this.health=100;},root:{position:{}}},
    ui:{chapter(){},banner(){},setGold(){},closePanel(){}},audio:{waveClear(){}},
    dialogue:{start(lines,opts={}){this.done=opts.onComplete;}},
    applyEquipment(){},_checkpoint(){writeCheckpoint({v:1,story:this.story.toJSON(),progression:progression.toJSON()});},
    _storyObjective(){},_refreshObjective(){},_storyChoice(){this.choice=true;},
  };
  g._storyBriefing=Game.prototype._storyBriefing.bind(g);
  g._storyTurnIn=Game.prototype._storyTurnIn.bind(g);
  for(let i=0;i<CHAPTERS.length;i++){
    check(g.story.chapter,i);check(g.story.phase,'briefing');g._storyBriefing();
    check(g.story.phase,'investigate');check(readCheckpoint().story.chapter,i);
    check(g.missions.active.story,true);check(g.missions.active.regionId,CHAPTERS[i].regionId);
    g.story.phase='combat';
    check(g.missions.onKill('imp','wrong-region'),false);
    if(CHAPTERS[i].type==='elite')check(g.missions.onKill('imp',CHAPTERS[i].regionId),false);
    for(let j=0;j<CHAPTERS[i].target;j++)check(g.missions.onKill(CHAPTERS[i].type==='elite'?'warden':'imp',CHAPTERS[i].regionId),true);
    check(g.missions.isComplete,true);
    g.story.phase='return';g._storyTurnIn();
    check(g.story.phase,i===2?'choice':'briefing');
    check(g.missions.active,null);
  }
  Game.prototype._finishStory.call(g,ending);
  check(g.story.finished,true);check(readCheckpoint().story.ending,ending);
  check(new Story(readCheckpoint().story).finished,true);
  check(store.has('wildwood.save.v2'),false);
  clearCheckpoint();check(readCheckpoint(),null);
}
console.log('Campaign state:',assertions,'assertions passed across both endings.');
