import { Engine } from './engine/Engine.js';
import { Input } from './engine/Input.js';
import { Audio } from './engine/Audio.js';
import { Assets } from './game/Assets.js';
import { Game } from './game/Game.js';
import { GraphicsSettings } from './game/Graphics.js';
import { UI } from './ui/UI.js';
import { TouchControls } from './ui/TouchControls.js';

/**
 * Bootstrap: wire the engine, load the packs, build the world, then hand over
 * to the game loop.
 */

const canvas = document.getElementById('viewport');
const touchDevice = TouchControls.detect();
const ui = new UI();

const engine = new Engine(canvas,{mobile:touchDevice});
const input = new Input(canvas);
const audio = new Audio();
const assets = new Assets({mobile:touchDevice});
const graphics = new GraphicsSettings({ touchDevice });

// the preset owns the pixel ratio and shadow switch from the very first frame
graphics.applyRenderer(engine);

const game = new Game({ engine, input, audio, assets, ui });
const touchControls = new TouchControls(input);
if (touchDevice) {
  touchControls.enable();
  const portrait = window.matchMedia('(orientation: portrait)');
  const overlay = document.getElementById('rotate-device');
  const syncOrientation = () => {
    overlay.classList.toggle('hidden', !portrait.matches);
    if (portrait.matches && game.state === 'playing' && !game.blocked) game.pause();
  };
  portrait.addEventListener('change', syncOrientation);
  document.getElementById('btn-landscape').addEventListener('click', () => touchControls.enterFullscreen());
  syncOrientation();
}

// ---------------------------------------------------------------- main loop

let updateErrorLogged = false;

engine.onUpdate((dt, rawDt) => {
  input.tickTimers(rawDt);
  // a bad frame must not stop the render loop: log once and keep drawing
  try {
    game.update(dt, rawDt);
  } catch (err) {
    if (!updateErrorLogged) {
      updateErrorLogged = true;
      console.error('[Game] update failed:', err);
    }
  }
  input.endFrame();
});

// ------------------------------------------------------------------- input

/**
 * Chrome refuses a lock request that arrives too soon after an exit, and
 * reports it as an unhandled rejection. Swallow it — losing the lock simply
 * pauses the run, and the player can click to re-acquire.
 */
function requestLock() {
  // touch has no pointer lock; TouchControls keeps a virtual one instead
  if (touchDevice) return;
  try {
    const result = canvas.requestPointerLock?.();
    if (result && typeof result.catch === 'function') result.catch(() => {});
  } catch { /* ignore */ }
}

canvas.addEventListener('click', () => {
  if (game.state === 'playing' && !game.blocked && !input.locked) requestLock();
});

document.addEventListener('pointerlockchange', () => {
  if(document.pointerLockElement===canvas && (game.state!=='playing'||game.blocked)){document.exitPointerLock?.();return;}
  // Esc is swallowed by the browser while locked, so treat an unexpected
  // unlock during play as a pause request — but not while a panel or dialogue
  // is deliberately holding the pointer.
  if (!input.locked && game.state === 'playing' && !game.blocked) game.pause();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !document.getElementById('screen-cheats-title').classList.contains('hidden')) { closeTitleCheats(); return; }
  // never steal keys while the player is typing their name or a code
  if (e.target instanceof HTMLInputElement) return;
  if (e.code === 'KeyM' && e.ctrlKey) return;
  if (e.code === 'Escape') {
    if (game.cutscene?.active) { game.cutscene.skip(); return; }
    if (game.dialogue.active) { game.dialogue.skip(); return; }
    if(game.reliquaryOpen){game.closeReliquary();return;}
    if (game.ui.panelOpen) {
      if (game.state === 'paused') game.closeSavePanel();
      else game.closePanels();
      return;
    }
    if (game.state === 'playing') game.pause();
    else if (game.state === 'paused') game.resume();
  }

});

document.getElementById('dialogue-hint').addEventListener('click',()=>{if(game.dialogue.active&&!game.dialogue.isInput)game.dialogue.next();});
// dialogue text entry
ui.bindDialogueInput({
  onType: (value) => game.dialogue.setTyped(value),
  onSubmit: (value) => game.dialogue.submit(value),
});

// ------------------------------------------------------------------ wiring

document.getElementById('btn-start').addEventListener('click', () => {
  if(!document.getElementById('btn-continue').hidden && !confirm('Start a new story? This replaces your campaign checkpoint. Manual saves are retained.'))return;
  audio.init();
  audio.uiClick();
  game.startRun('story');
  if (touchDevice) touchControls.enterFullscreen();
});

document.getElementById('skip-intro').addEventListener('click',()=>{game.cutscene?.skip();requestLock();});
document.getElementById('btn-hunt').addEventListener('click',()=>{
  audio.init();audio.uiClick();game.startRun('hunt');if(touchDevice)touchControls.enterFullscreen();
});
document.getElementById('btn-continue').addEventListener('click',()=>{
  audio.init();audio.uiClick();game.continueStory();if(touchDevice)touchControls.enterFullscreen();requestLock();
});

document.getElementById('btn-resume').addEventListener('click', () => {
  audio.uiClick();
  if (touchDevice) touchControls.enterFullscreen();
  game.resume();
});

for(const id of ['btn-reliquary-title','btn-reliquary-pause']){
 document.getElementById(id).addEventListener('click',()=>{audio.init();audio.uiClick();game.openReliquary();});
}
document.getElementById('btn-journal').addEventListener('click',()=>{
  if(!game.story)return;
  game.openJournalFromPause();
});
document.getElementById('btn-saves').addEventListener('click', () => {
  audio.uiClick();
  game.openSaves();
});

// some players (and some remote-desktop / driver setups) get the opposite
// horizontal look direction; this flips it and remembers the choice
const invertBtn = document.getElementById('btn-invert');
const refreshInvert = () => {
  invertBtn.textContent = `Mouse look: ${input.invertX ? 'inverted' : 'normal'}`;
};
invertBtn.addEventListener('click', () => {
  audio.uiClick();
  input.toggleInvertX();
  refreshInvert();
});
refreshInvert();

const vol=document.getElementById('volume-slider');vol.value=String(Math.round(audio.volume*100));vol.addEventListener('input',()=>audio.setVolume(Number(vol.value)/100));
const motion=document.getElementById('btn-motion');const refreshMotion=()=>motion.textContent='Camera shake: '+(engine.reducedMotion?'off':'on');
motion.addEventListener('click',()=>{engine.reducedMotion=!engine.reducedMotion;try{localStorage.setItem('raven.reducedMotion',engine.reducedMotion?'1':'0');}catch{}refreshMotion();});refreshMotion();


// graphics preset buttons live on the pause screen
const qualityButtons = Array.from(document.querySelectorAll('.quality-btn'));
const refreshQuality = () => {
  for (const b of qualityButtons) {
    const active = b.dataset.quality === graphics.preset;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  }
  document.getElementById('quality-note').textContent = touchDevice
    ? 'Saved on this device. Adaptive resolution keeps gameplay responsive; mobile uses lightweight shadows and assets.'
    : 'Saved on this device. Resolution adjusts to maintain performance.';
};
for (const btn of qualityButtons) {
  btn.addEventListener('click', () => {
    audio.uiClick();
    graphics.set(btn.dataset.quality);
    graphics.applyRenderer(engine);
    if (game.world) graphics.applyWorld(engine, game.world, game.effects);
    refreshQuality();
  });
}
refreshQuality();

const cheatMessages = {
  money: '+10,000 gold', blood: 'Infinite health enabled', bolt: 'Infinite stamina enabled',
  tyson: '+50 attack damage enabled', hash: '+10,000 gold · Infinite health & stamina · +50 damage',
  char: '+1,000 sigils', actor: 'All nine characters unlocked', bonk: 'All five Reliquary weapons unlocked',
};
const collectionCodes = new Set(['char','actor','bonk']);
const titleCheats = document.getElementById('screen-cheats-title');
const titleCheatButton = document.getElementById('btn-cheats-title');
const titleCheatInput = document.getElementById('title-cheat-code');
const titleCheatStatus = document.getElementById('title-cheat-status');
function refreshTitleCheats() {
  const c=game.collection;
  const ownedHeroes=c.items.filter(x=>x.kind==='hero'&&c.owned.has(x.id)).length;
  const ownedWeapons=c.items.filter(x=>x.kind==='weapon'&&c.owned.has(x.id)).length;
  document.getElementById('title-cheat-summary').textContent=`${c.sigils.toLocaleString()} sigils · ${ownedHeroes}/9 characters · ${ownedWeapons}/5 relic weapons`;
}
function closeTitleCheats() {
  titleCheats.classList.add('hidden');
  document.getElementById('screen-title').inert=false;
  titleCheatButton.focus();
}
titleCheatButton.addEventListener('click',()=>{
  if(game.state!=='title')return;
  refreshTitleCheats();
  titleCheatStatus.textContent='';
  titleCheatInput.value='';
  document.getElementById('screen-title').inert=true;
  titleCheats.classList.remove('hidden');
  titleCheatInput.focus({preventScroll:true});
});
document.getElementById('btn-cheats-back').addEventListener('click',closeTitleCheats);
function bindCheatForm(formId,inputId,statusId,fromTitle=false){
  const form=document.getElementById(formId),input=document.getElementById(inputId),status=document.getElementById(statusId);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const code=game.redeemCheat(input.value);
    status.textContent=code ? (fromTitle&&!collectionCodes.has(code)?'Queued for next run: ':'')+cheatMessages[code] : 'Unknown cheat code';
    status.classList.toggle('invalid',!code);
    if(code)input.value='';
    if(fromTitle)refreshTitleCheats();
  });
}
bindCheatForm('cheat-form','cheat-code','cheat-status');
bindCheatForm('title-cheat-form','title-cheat-code','title-cheat-status',true);
document.getElementById('btn-resume').addEventListener('click',()=>{document.getElementById('cheat-status').textContent='';});

document.getElementById('btn-quit').addEventListener('click', () => {
  audio.uiClick();
  game.toTitle();
});

document.getElementById('btn-again').addEventListener('click', () => {
  audio.uiClick();
  if (!game.story || !game.continueStory()) game.startRun(game.story?'story':'hunt');
  requestLock();
});

// -------------------------------------------------------------------- boot

async function boot() {
  try {
    ui.setLoadProgress(0.02, 'Reading the packs…');
    await assets.load((p) => {
      ui.setLoadProgress(p * 0.2, 'Reading the packs…');
    });

    ui.setLoadProgress(0.2, 'Raising the walls of Ravenshold…');
    game.graphics = graphics;
    await game.init((p) => {
      ui.setLoadProgress(0.2 + p * 0.8, 'Raising the walls of Ravenshold…');
    });

    graphics.applyWorld(engine, game.world, game.effects);

    ui.setLoadProgress(1, 'Ready');
    ui.hideLoader();
    ui.showTitle();
    game._syncStoryHud();
    engine.rendering=false;
    engine.start();
  } catch (err) {
    console.error(err);
    ui.setLoadProgress(1, `Failed to load: ${err.message}`);
    document.getElementById('loader-text').style.color = '#e08a7a';
  }
}

boot();

// expose for debugging in the console
window.__wildwood = { engine, input, audio, assets, game, ui, graphics, touch: touchControls };
