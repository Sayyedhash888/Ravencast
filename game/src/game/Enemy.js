import * as THREE from 'three';
import { Character } from './Character.js';
import { computeFacingOffset, measureHeight } from './Assets.js';

/**
 * Monsters. None of the bestiary exports ship their own animation, so every
 * state is driven by clips from the Universal Animation Library retargeted by
 * bone name — `Zombie_Scratch` for a claw swipe, `Death01` for the fall.
 *
 * AI is a small explicit state machine: spawn -> chase -> windup -> strike ->
 * recover, with hurt and dead interrupts.
 */

export const ENEMY_TYPES = {
  imp: {
    id: 'imp',
    label: 'Imp',
    model: 'imp',
    health: 44,
    speed: 4.9,
    damage: 9,
    scale: 1.0,
    mass: 1.0,
    radius: 0.62,
    attackRange: 2.3,
    attackCooldown: 1.15,
    windup: 0.46,
    strike: 0.14,
    recover: 0.52,
    turnSpeed: 8,
    knockback: 1.0,
    score: 100,
    gore: 0x7a2f4a,
    deathColor: 0x9a5a7a,
    clip: {
      idle: ['UAL2', 'Zombie_Idle_Loop'],
      walk: ['UAL2', 'Zombie_Walk_Fwd_Loop'],
      attack: ['UAL2', 'Zombie_Scratch'],
      hurt: ['UAL1', 'Hit_Chest'],
      death: ['UAL1', 'Death01'],
    },
    walkRate: 1.5,
  },

  puglin: {
    id: 'puglin',
    label: 'Puglin',
    model: 'puglin',
    health: 108,
    speed: 3.1,
    damage: 17,
    scale: 1.0,
    mass: 2.6,
    radius: 0.72,
    attackRange: 2.4,
    attackCooldown: 1.9,
    windup: 0.62,
    strike: 0.16,
    recover: 0.85,
    turnSpeed: 4.6,
    knockback: 0.42,
    score: 240,
    gore: 0x5d6b2a,
    deathColor: 0x86a04a,
    clip: {
      idle: ['UAL1', 'Idle_Loop'],
      walk: ['UAL1', 'Jog_Fwd_Loop'],
      attack: ['UAL1', 'Punch_Cross'],
      hurt: ['UAL1', 'Hit_Head'],
      death: ['UAL1', 'Death01'],
    },
    walkRate: 1.15,
  },

  warden: {
    id: 'warden',
    label: 'Glade Warden',
    model: 'imp',
    health: 420,
    speed: 3.9,
    damage: 27,
    scale: 2.1,
    mass: 9,
    radius: 1.35,
    attackRange: 4.0,
    attackCooldown: 2.3,
    windup: 0.78,
    strike: 0.2,
    recover: 1.0,
    turnSpeed: 3.2,
    knockback: 0.1,
    score: 1500,
    boss: true,
    gore: 0x8a2f3a,
    deathColor: 0xc06a5a,
    clip: {
      idle: ['UAL2', 'Zombie_Idle_Loop'],
      walk: ['UAL1', 'Sprint_Loop'],
      attack: ['UAL2', 'Sword_Heavy_Combo'],
      hurt: ['UAL2', 'Hit_Knockback'],
      death: ['UAL1', 'Death01'],
    },
    walkRate: 0.85,
  },
};

const STATE = {
  SPAWN: 'spawn',
  IDLE: 'idle',
  CHASE: 'chase',
  WINDUP: 'windup',
  STRIKE: 'strike',
  RECOVER: 'recover',
  HURT: 'hurt',
  DEAD: 'dead',
};

export class Enemy extends Character {
  constructor({ assets, world, game, type }) {
    const def = ENEMY_TYPES[type];
    const model = assets.instantiate(def.model);
    super({
      model,
      assets,
      facingOffset: computeFacingOffset(model),
      height: measureHeight(model).height,
    });

    this.def = def;
    this.type = type;
    this.world = world;
    this.game = game;
    this.effects = game.effects;
    this.audio = game.audio;

    this.root.scale.setScalar(def.scale);

    this.materials = [];
    model.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
        if (!this.materials.includes(m)) {
          this.materials.push(m);
          m.userData.baseColor = m.color?.clone();
          m.userData.baseEmissiveIntensity = m.emissiveIntensity ?? 1;
        }
      }
    });

    this.velocity = new THREE.Vector3();
    this.impulse = new THREE.Vector3();
    this.wander = Math.random() * Math.PI * 2;
    this.maxHealth = def.health;
    this.active = false;
    // Purely cosmetic telegraph; actual reach is still checked by _strike.
    this.warning=new THREE.Mesh(new THREE.RingGeometry(.91,1,48),new THREE.MeshBasicMaterial({color:def.boss?0xf15c32:0xf0b86a,transparent:true,opacity:.5,side:THREE.DoubleSide,depthWrite:false}));
    this.warning.rotation.x=-Math.PI/2;this.warning.visible=false;this.warning.renderOrder=4;
    game.scene.add(this.warning);
    // A small, depth-tested threat marker makes packs readable among dark
    // foliage. Only nearby active enemies get one extra six-triangle draw.
    if(!def.boss){this.threat=makeThreatMarker();this.threat.position.y=this.height+.12;this.threat.visible=false;this.root.add(this.threat);}

    if(def.boss){
      const crown=new THREE.Group();
      const gold=new THREE.MeshStandardMaterial({color:0x8b6c3f,metalness:.8,roughness:.45});
      const ember=new THREE.MeshStandardMaterial({color:0xe6a356,emissive:0xc65a24,emissiveIntensity:1.4,metalness:.25,roughness:.6});
      const rim=new THREE.Mesh(new THREE.TorusGeometry(.28,.055,6,12),gold);rim.rotation.x=Math.PI/2;crown.add(rim);
      for(let i=0;i<7;i++){const a=i*Math.PI*2/7;const horn=new THREE.Mesh(new THREE.ConeGeometry(.08,.25,5),i===0?ember:gold);horn.position.set(Math.cos(a)*.28,.11,Math.sin(a)*.28);horn.rotation.z=Math.sin(a)*.22;horn.rotation.x=Math.cos(a)*.22;crown.add(horn);}
      crown.position.y=this.height*.98;this.root.add(crown);crown.name='warden crown';
      this.crown=crown;
      const armor=new THREE.MeshStandardMaterial({color:0x3f4446,roughness:.64,metalness:.7});
      for(const side of [-1,1]){
        const mantle=new THREE.Mesh(new THREE.SphereGeometry(.29,10,7),armor);mantle.scale.set(1.1,.5,.9);mantle.position.set(side*.43,this.height*.67,0);this.root.add(mantle);
        const spike=new THREE.Mesh(new THREE.ConeGeometry(.085,.4,5),gold);spike.position.set(side*.54,this.height*.76,0);spike.rotation.z=side*-.7;this.root.add(spike);
        const horn=new THREE.Mesh(new THREE.ConeGeometry(.09,.48,6),armor);horn.position.set(side*.25,this.height*1.04,0);horn.rotation.z=side*-.48;this.root.add(horn);
      }
      const core=new THREE.Mesh(new THREE.OctahedronGeometry(.12),ember);core.position.set(0,this.height*.55,.25);this.root.add(core);this.core=core;
    }
  }

  get radius() { return this.def.radius; }
  get healthFraction() { return this.health / (this.maxHealth || this.def.health); }
  get attackRange() { return this.def.attackRange; }

  spawn(x, z) {
    const d = this.def;
    this.maxHealth = d.health;
    this.enraged = false;
    this.attackTempo = 1;
    this.strikeCount=0;this.slam=false;
    this.health = this.maxHealth;
    if(this.threat)updateThreatHealth(this.threat,1);
    this.state = STATE.SPAWN;
    this.stateTime = 0;
    this.cooldown = 0.35 + Math.random() * 0.5;
    this.flash = 0;
    this.deathTimer = 0;
    this.velocity.set(0, 0, 0);
    this.impulse.set(0, 0, 0);
    this.wander = Math.random() * Math.PI * 2;
    this.active = true;

    this.root.position.set(x, this.world.groundAt(x, z), z);
    this.root.rotation.y = Math.atan2(-x, -z); // face the middle of the glade
    this.root.visible = true;
    this.setOpacity(1);
    this._tintAmount=0;this._windupTint=0;this.setCombatTint();

    const clip = this.assets.clip(...d.clip.idle);
    this.play('idle', { clip, fade: 0.2, restart: true, speed: 1 });
    this.effects.dust(x, this.root.position.y, z, 12, d.deathColor);
  }

  despawn() {
    this.active = false;
    this.root.visible = false;
    if(this.warning) this.warning.visible=false;
    if(this.threat)this.threat.visible=false;
  }

  setOpacity(v) {
    for (const m of this.materials) {
      m.transparent = v < 0.999;
      m.opacity = v;
      m.depthWrite = v > 0.5;
    }
  }

  /** Bounded hit/windup tint. Keep texture detail in every state; only
   * the already-masked luminous regions receive an emission accent. */
  setCombatTint(hit=0,windup=0) {
    hit=THREE.MathUtils.clamp(hit,0,1);windup=THREE.MathUtils.clamp(windup,0,1);
    for(const m of this.materials){
      const color=m.userData.baseColor;
      if(color&&m.color){
        m.color.copy(color);
        // Warm, readable brief hurt accent, without a full white silhouette.
        m.color.r=color.r+(1-color.r)*(.24*hit+.07*windup);
        m.color.g=color.g*(1-.24*hit-.06*windup);
        m.color.b=color.b*(1-.24*hit-.09*windup);
      }
      if(m.emissiveMap)m.emissiveIntensity=m.userData.baseEmissiveIntensity*(1+.20*hit+.16*windup);
    }
  }

  // --------------------------------------------------------------- damage

  takeDamage(amount, sourceX, sourceZ, knockback = 2, isCrit = false) {
    if (!this.active || this.state === STATE.DEAD || this.state === STATE.SPAWN) return false;

    this.health -= amount;
    if(this.threat)updateThreatHealth(this.threat,this.healthFraction);
    this.flash = 1;
    this._tintAmount=1;this.setCombatTint(1);

    const dx = this.root.position.x - sourceX;
    const dz = this.root.position.z - sourceZ;
    const len = Math.hypot(dx, dz) || 1;
    const push = (knockback / this.def.mass) * this.def.knockback;
    this.impulse.x += (dx / len) * push;
    this.impulse.z += (dz / len) * push;

    this.effects.gore(
      this.root.position.x + (dx / len) * 0.4,
      this.root.position.y + this.height * 0.55 * this.def.scale,
      this.root.position.z + (dz / len) * 0.4,
      dx / len, dz / len,
      this.def.gore,
    );

    if (this.health <= 0) {
      this._die(sourceX, sourceZ);
      return true;
    }

    if (this.def.boss && !this.enraged && this.healthFraction < 0.48) {
      this.enraged = true; this.attackTempo = 1.32;
      this.game.onBossEnrage?.(this);
    }

    // bosses shrug off staggers
    if (this.def.boss || Math.random() < 0.35) return false;

    this.state = STATE.HURT;
    this.stateTime = 0;
    this.hurtDuration = 0.34;
    const clip = this.assets.clip(...this.def.clip.hurt);
    this.play('hurt', { clip, fade: 0.06, loop: false, speed: 1.5, restart: true });
    return false;
  }

  _die(sourceX, sourceZ) {
    this.state = STATE.DEAD;
    this.warning.visible=false;
    if(this.threat)this.threat.visible=false;
    this.stateTime = 0;
    this.deathTimer = 0;
    this.velocity.set(0, 0, 0);

    const dx = this.root.position.x - sourceX;
    const dz = this.root.position.z - sourceZ;
    const len = Math.hypot(dx, dz) || 1;
    this.impulse.x += (dx / len) * (4.5 / this.def.mass);
    this.impulse.z += (dz / len) * (4.5 / this.def.mass);

    const clip = this.assets.clip(...this.def.clip.death);
    this.play('death', { clip, fade: 0.1, loop: false, speed: this.def.boss ? 0.8 : 1.1, restart: true });

    this.effects.dissipate(
      this.root.position.x,
      this.root.position.y + this.height * 0.4,
      this.root.position.z,
      this.def.deathColor,
      this.def.scale,
    );
    this.audio.enemyDeath(!!this.def.boss);
  }

  // --------------------------------------------------------------- update

  update(dt) {
    if (!this.active) return;

    this.stateTime += dt;
    if(this.core)this.core.rotation.y+=dt*(this.enraged?2.8:1);
    // hit flash: ramp back down, and make sure we land exactly on the base
    // emissive once it expires
    this.flash = Math.max(0, this.flash - dt * 7);
    const windup=this.state===STATE.WINDUP?.35+.28*Math.sin(this.stateTime*11):0;
    if(this._tintAmount!==this.flash||this._windupTint!==windup){
      this.setCombatTint(this.flash,windup);this._tintAmount=this.flash;this._windupTint=windup;
    }

    if (this.state === STATE.DEAD) {
      this.deathTimer += dt;
      this._applyPhysics(dt, 0.6);
      // sink into the ground as the corpse fades
      if (this.deathTimer > 0.9) {
        const t = Math.min(1, (this.deathTimer - 0.9) / 1.3);
        this.setOpacity(1 - t);
        this.root.position.y -= dt * 0.35 * this.def.scale;
        if (t >= 1) {
          this.despawn();
          this.game.onEnemyRemoved(this);
        }
      }
      super.update(dt);
      return;
    }

    if (this.state === STATE.SPAWN) {
      if (this.stateTime >= 0.55) {
        this.state = STATE.CHASE;
        this.stateTime = 0;
      }
      this._applyPhysics(dt, 0.2);
      super.update(dt);
      return;
    }

    const player = this.game.player;
    const px = player.root.position.x;
    const pz = player.root.position.z;
    const dx = px - this.root.position.x;
    const dz = pz - this.root.position.z;
    const dist = Math.hypot(dx, dz);

    this.cooldown = Math.max(0, this.cooldown - dt);

    switch (this.state) {
      case STATE.HURT:
        if (this.stateTime >= (this.hurtDuration ?? 0.34)) {
          this.state = STATE.CHASE;
          this.stateTime = 0;
        }
        this._steer(dt, 0);
        break;

      case STATE.WINDUP:
        this._steer(dt, 0.15);
        if (this.stateTime >= this.def.windup / this.attackTempo) {
          this.state = STATE.STRIKE;
          this.stateTime = 0;
          this._strike();
        }
        break;

      case STATE.STRIKE:
        this._steer(dt, 0.1);
        if (this.stateTime >= this.def.strike) {
          this.state = STATE.RECOVER;
          this.stateTime = 0;
        }
        break;

      case STATE.RECOVER:
        this._steer(dt, 0.35);
        if (this.stateTime >= this.def.recover / this.attackTempo) {
          this.state = STATE.CHASE;
          this.stateTime = 0;
        }
        break;

      default: {
        // chase / idle: close the gap, then attack
        if (dist <= this.attackRange && this.cooldown <= 0 && player.canAct !== false && !player.dead) {
          this.state = STATE.WINDUP;
          this.stateTime = 0;
          this.strikeCount++;this.slam=!!(this.def.boss&&this.enraged&&this.strikeCount%3===0);
          if(this.slam)this.game.ui.banner('Groundbreaker','Roll clear of the circle');
          const clip = this.assets.clip(...this.def.clip.attack);
          this.play('attack', { clip, fade: 0.1, loop: false, speed: 1 / Math.max(0.35, this.def.windup + this.def.strike) * 0.55 + 0.6, restart: true });
          this.audio.swing(0.7);
        } else {
          this.state = STATE.CHASE;
          this._steer(dt, dist > this.attackRange ? 1 : 0.25);
        }
      }
    }

    // face the player while engaged
    if (dist > 0.01 && this.state !== STATE.STRIKE && !(this.state === STATE.WINDUP && this.stateTime > this.def.windup * 0.45 / this.attackTempo)) this.turnToward(dx, dz, this.def.turnSpeed * dt);

    if(this.threat){
      this.threat.visible=dist<13&&this.root.visible;
      if(this.threat.visible)this.threat.quaternion.copy(this.root.quaternion).invert().multiply(this.game.engine.camera.quaternion);
    }

    this.warning.visible=this.state===STATE.WINDUP && dist<18 && this.root.visible;
    if(this.warning.visible){const r=this.slam?this.attackRange+2.1:this.attackRange+.25;this.warning.scale.set(r,r,1);this.warning.position.set(this.root.position.x,this.world.groundAt(this.root.position.x,this.root.position.z)+.11,this.root.position.z);this.warning.material.opacity=.24+.65*Math.min(1,this.stateTime/(this.def.windup/this.attackTempo));}
    this._animate(dt, dist);
    super.update(dt);
  }

  /** Move toward the player, keeping clear of neighbours. */
  _steer(dt, throttle) {
    const player = this.game.player;
    const px = player.root.position.x;
    const pz = player.root.position.z;

    let dirX = px - this.root.position.x;
    let dirZ = pz - this.root.position.z;
    const dist = Math.hypot(dirX, dirZ) || 1;
    dirX /= dist;
    dirZ /= dist;

    // separation so packs do not merge into one silhouette
    let sepX = 0;
    let sepZ = 0;
    const others = this.game.enemies;
    for (let i = 0; i < others.length; i++) {
      const o = others[i];
      if (o === this || !o.active || o.state === STATE.DEAD) continue;
      const ox = this.root.position.x - o.root.position.x;
      const oz = this.root.position.z - o.root.position.z;
      const d2 = ox * ox + oz * oz;
      const minD = (this.radius + o.radius) * 1.35;
      if (d2 < minD * minD && d2 > 1e-5) {
        const d = Math.sqrt(d2);
        const w = (1 - d / minD) * 1.6;
        sepX += (ox / d) * w;
        sepZ += (oz / d) * w;
      }
    }

    // stand-off: stop crowding into the player's centre
    const stopAt = this.attackRange * 0.72;
    if (dist < stopAt) {
      const back = (stopAt - dist) / stopAt;
      dirX -= dirX * back * 1.4;
      dirZ -= dirZ * back * 1.4;
    }

    let wishX = dirX * throttle + sepX;
    let wishZ = dirZ * throttle + sepZ;
    const len = Math.hypot(wishX, wishZ);
    if (len > 1e-4) {
      wishX /= len;
      wishZ /= len;
      const speed = this.def.speed * Math.min(1, len);
      const a = Math.min(1, 14 * dt);
      this.velocity.x += (wishX * speed - this.velocity.x) * a;
      this.velocity.z += (wishZ * speed - this.velocity.z) * a;
    } else {
      this.velocity.x -= this.velocity.x * Math.min(1, 10 * dt);
      this.velocity.z -= this.velocity.z * Math.min(1, 10 * dt);
    }

    this._applyPhysics(dt, 1);
  }

  _strike() {
    const player = this.game.player;
    const px = player.root.position.x;
    const pz = player.root.position.z;
    const dx = px - this.root.position.x;
    const dz = pz - this.root.position.z;
    const dist = Math.hypot(dx, dz);

    this.cooldown = this.def.attackCooldown / this.attackTempo * (0.85 + Math.random() * 0.35);

    const reach = this.attackRange + (this.slam?2.1:.7);
    if (dist > reach) return;

    // must be roughly in front
    const facing = this.root.rotation.y;
    const toPlayer = Math.atan2(dx, dz);
    let diff = toPlayer - facing;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (!this.slam && Math.abs(diff) > 1.5) return;

    const hitX = this.root.position.x + (dx / (dist || 1)) * this.radius;
    const hitZ = this.root.position.z + (dz / (dist || 1)) * this.radius;
    if(this.slam){this.effects.dust(this.root.position.x,this.root.position.y,this.root.position.z,22,0xd39c66);this.game.engine.addShake(.45);}
    const blocked = player.takeDamage(this.def.damage * (this.slam?1.42:this.enraged ? 1.18 : 1), this.root.position.x, this.root.position.z);

    if(blocked==='parried'){
      this.state=STATE.RECOVER;this.stateTime=-.5;this.cooldown=1.8;
      return;
    }
    if (!blocked) {
      // dodged — show the miss so the player can read it
      this.effects.dust(hitX, this.world.groundAt(hitX, hitZ), hitZ, 6);
    }
  }

  _applyPhysics(dt, controlScale) {
    const p = this.root.position;
    p.x += (this.velocity.x + this.impulse.x) * dt * controlScale;
    p.z += (this.velocity.z + this.impulse.z) * dt * controlScale;

    const decay = Math.max(0, 1 - 6 * dt);
    this.impulse.x *= decay;
    this.impulse.z *= decay;

    this.world.colliders.resolve(p, this.radius);
    this.world.clampToWorld(p, this.radius);
    p.y = this.world.groundAt(p.x, p.z);
  }

  dispose(){if(this.threat){this.threat.geometry.dispose();this.threat.material.dispose();} this.warning.geometry.dispose();this.warning.material.dispose();this.game.scene.remove(this.warning);super.dispose(); }

  _animate(dt, dist) {
    const d = this.def;
    if (this.state === STATE.WINDUP || this.state === STATE.STRIKE || this.state === STATE.RECOVER) return;

    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.state === STATE.HURT) return;

    if (speed > 0.35) {
      const clip = this.assets.clip(...d.clip.walk);
      const rate = THREE.MathUtils.clamp(speed / d.speed, 0.6, 1.4) * d.walkRate;
      this.play('walk', { clip, fade: 0.24, sync: true, speed: rate });
    } else {
      const clip = this.assets.clip(...d.clip.idle);
      this.play('idle', { clip, fade: 0.3 });
    }
  }
}


// Threat marker, one vertex-coloured opaque surface. Background and inset
// red health strip share one geometry and one draw. No always-on HUD clutter.
function makeThreatMarker(){
  const p=[
    -.29,.042,0, .29,.042,0, .29,-.042,0, -.29,-.042,0,
    -.26,.018,.003, .26,.018,.003, .26,-.018,.003, -.26,-.018,.003,
    0,-.072,.001, -.048,-.042,.001, .048,-.042,.001
  ],c=[],colors=[0x392724,0xddb986,0xcd6851];
  for(let i=0;i<11;i++){const v=new THREE.Color(colors[i>=8?1:i>=4?2:0]);c.push(v.r,v.g,v.b);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex([0,1,2,0,2,3,4,5,6,4,6,7,8,9,10]);
  g.computeBoundingSphere();
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false,depthTest:true}));m.name='threat-indicator';return m;
}
function updateThreatHealth(marker,value){
  const p=marker.geometry.attributes.position,x=-.26+.52*THREE.MathUtils.clamp(value,0,1);
  p.setX(5,x);p.setX(6,x);p.needsUpdate=true;
}
