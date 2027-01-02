import {StoryPlayer} from '../story/StoryPlayer';
import {DrunkOpponent} from '../story/DrunkOpponent';
import {FightFeedback} from '../story/FightFeedback';
import {drawStoryFighter,preloadStoryArt} from '../story/StoryFighterArt';
import {STORY_FALLBACK} from '../story/StoryEngine';
import {STAGE_WIDTH,STAGE_HEIGHT,coverCrop} from '../game/viewport';
import {EntityState} from '../types';
import {Entity} from '../game/Entity';
import {specialFor,beginSpecial,stepSpecial,specialLocked,specialCharging,specialRadius,addEnergy,ENERGY_MAX} from './specials';
import type {SpecialCast} from './specials';
import type {Rect} from '../types';
import {resolveRound,ROUND_SECONDS} from './rules';
import type {RoundWinner} from './rules';
import {DEFAULT_DUEL,FIGHTERS,ARENAS} from './roster';
import type {DuelConfig} from './roster';
export type DuelPhase='intro'|'fight'|'roundEnd'|'matchEnd';
export interface DuelStats{hp:number;enemyHp:number;round:number;timer:number;playerWins:number;enemyWins:number;phase:DuelPhase;winner:RoundWinner|null;paused:boolean;guard:boolean;playerEnergy:number;enemyEnergy:number;playerSpecial:boolean;enemySpecial:boolean;}
const FLOOR=520,LOW=80,HIGH=STAGE_WIDTH-80;
const overlap=(a:Rect,b:Rect)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
const keyMap:Record<string,string>={ArrowLeft:'KeyA',ArrowRight:'KeyD',ArrowDown:'KeyS',ArrowUp:'KeyW'};
export const DUEL_INITIAL:DuelStats={hp:100,enemyHp:100,round:1,timer:ROUND_SECONDS,playerWins:0,enemyWins:0,phase:'intro',winner:null,paused:false,guard:false,playerEnergy:100,enemyEnergy:0,playerSpecial:false,enemySpecial:false};

export class DuelEngine{
  private player!:StoryPlayer;
  private enemy!:DrunkOpponent;
  private feedback=new FightFeedback();
  private keys=new Set<string>();private touch=new Set<string>();private taps=new Set<string>();
  private stats={...DUEL_INITIAL};
  private casts:[SpecialCast|null,SpecialCast|null]=[null,null];
  private energy:[number,number]=[0,0];
  private fightTicks=0;private specialHeld=false;
  private frames=ROUND_SECONDS*60;
  private phaseFrames=0;
  private frame=0;private last=0;private accumulator=0;private previous='';
  private bg=new Image();private ctx:CanvasRenderingContext2D;private onStats:(s:DuelStats)=>void;
  constructor(canvas:HTMLCanvasElement,onStats:(s:DuelStats)=>void,private config:DuelConfig=DEFAULT_DUEL){
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
    this.ctx=ctx;this.onStats=onStats;preloadStoryArt();
    this.bg.onerror=()=>{this.bg.onerror=null;this.bg.src=STORY_FALLBACK;};this.bg.src=ARENAS[this.config.arena]?.path??ARENAS[0].path;
    this.beginRound();
    window.addEventListener('keydown',this.down);window.addEventListener('keyup',this.up);window.addEventListener('blur',this.blur);
    document.addEventListener('visibilitychange',this.visibility);
    this.frame=requestAnimationFrame(this.loop);
  }
  private beginRound(){
    this.player=new StoryPlayer(340,FLOOR);this.enemy=new DrunkOpponent(748,FLOOR,this.player);
    for(const e of [this.player,this.enemy]){e.hp=e.maxHp=100;e.height=140;e.width=60;e.scale=1.38;}
    const profile=FIGHTERS[this.config.player],opponent=FIGHTERS[this.config.opponent];
    const difficulty={easy:.72,normal:1,hard:1.25}[this.config.difficulty];
    this.player.speed=profile.speed;this.enemy.speed=3.4*opponent.speed/FIGHTERS.drunk.speed*difficulty;this.enemy.facing=-1;
    this.enemy.pace=difficulty;this.enemy.stagger=this.config.opponent==='drunk';
    this.feedback=new FightFeedback(this.config.effects);
    this.casts=[null,null];this.energy=[specialFor(this.config.player)?100:0,specialFor(this.config.opponent)?100:0];this.fightTicks=0;this.specialHeld=false;
    this.stats={...this.stats,hp:100,enemyHp:100,timer:this.config.roundSeconds,phase:'intro',winner:null,guard:false,playerEnergy:this.energy[0],enemyEnergy:this.energy[1],playerSpecial:false,enemySpecial:false};
    this.frames=this.config.roundSeconds*60;this.phaseFrames=100;this.clear();
    this.feedback.announce('ROUND '+this.stats.round);this.publish();
  }
  private down=(e:KeyboardEvent)=>{
    const k=keyMap[e.code]||e.code;
    if(k==='Escape'||k==='KeyP'){if(!e.repeat)this.togglePause();return;}
    if(!this.stats.paused){if(!e.repeat)this.taps.add(k);this.keys.add(k);}
    if(keyMap[e.code])e.preventDefault();
  };
  private up=(e:KeyboardEvent)=>this.keys.delete(keyMap[e.code]||e.code);
  private clear=()=>{this.keys.clear();this.touch.clear();this.taps.clear();};
  private blur=()=>{this.clear();this.pause();};
  private visibility=()=>{if(document.hidden)this.blur();};
  setTouchKeys(keys:Set<string>){for(const k of keys)if(!this.touch.has(k))this.taps.add(k);this.touch=new Set(keys);}
  pause(){if(!this.stats.paused&&this.stats.phase!=='matchEnd')this.togglePause();}
  togglePause(){if(this.stats.phase==='matchEnd')return;this.stats.paused=!this.stats.paused;this.clear();this.publish();}
  private endRound(winner:RoundWinner){
    this.stats.winner=winner;
    if(winner==='player')this.stats.playerWins++;
    if(winner==='enemy')this.stats.enemyWins++;
    this.stats.phase='roundEnd';this.stats.guard=false;for(const actor of [this.player,this.enemy])if(actor.state===EntityState.WINDING_UP)actor.setState(EntityState.IDLE);this.casts=[null,null];this.stats.playerSpecial=this.stats.enemySpecial=false;this.phaseFrames=140;this.clear();
    this.feedback.announce(winner==='draw'?'EMPATE':winner==='player'?'ROUND VENCIDO':'ROUND PERDIDO');
  }
  private startSpecial(side:0|1){
    const profile=specialFor(side===0?this.config.player:this.config.opponent),actor=side===0?this.player:this.enemy;
    if(!profile||this.energy[side]<ENERGY_MAX||this.casts[side]||![EntityState.IDLE,EntityState.WALKING].includes(actor.state))return false;
    const target=side===0?this.enemy:this.player;
    actor.facing=target.x>=actor.x?1:-1;actor.vx=actor.vy=0;actor.setState(EntityState.WINDING_UP);
    this.energy[side]=0;this.casts[side]=beginSpecial(profile,actor.x,actor.facing);
    this.feedback.announce(profile.name.toUpperCase());return true;
  }
  private grantEnergy(attacker:0|1,damage:number){
    if(specialFor(attacker===0?this.config.player:this.config.opponent))this.energy[attacker]=addEnergy(this.energy[attacker],damage*1.5);
    const target=attacker===0?1:0;
    if(specialFor(target===0?this.config.player:this.config.opponent))this.energy[target]=addEnergy(this.energy[target],damage*.85);
  }
  private advanceCast(side:0|1,guard:boolean){
    const cast=this.casts[side];if(!cast)return;
    const actor=side===0?this.player:this.enemy,target=side===0?this.enemy:this.player;
    const locked=specialLocked(cast);
    const interrupted=actor.state===EntityState.HIT||actor.state===EntityState.DEAD;
    const next=stepSpecial(cast,target.x,interrupted);
    this.casts[side]=next.cast;
    if(next.released)this.feedback.swing(true,side===0);
    if(locked&&!specialLocked(next.cast)&&actor.state===EntityState.WINDING_UP)actor.setState(EntityState.IDLE);
    if(next.hits&&target.hp>0&&target.invincibleTimer<=0&&target.state!==EntityState.DODGING){
      const damage=Math.min(target.hp,guard?Math.ceil(cast.profile.damage*.24):cast.profile.damage);
      if(guard){target.hp=Math.max(0,target.hp-damage);target.invincibleTimer=15;this.feedback.block(target);if(target.hp<=0)target.setState(EntityState.DEAD);}
      else if(target.takeDamage(damage,target.x>=cast.x?1:-1))this.feedback.hit(actor,target,damage,side===0,false,true);
      if(specialFor(side===0?this.config.opponent:this.config.player))this.energy[side===0?1:0]=addEnergy(this.energy[side===0?1:0],damage*.65);
    }
  }
  private update(){
    if(this.stats.paused||this.stats.phase==='matchEnd')return;
    if(this.stats.phase==='intro'){
      this.player.update();this.enemy.update();
      if(--this.phaseFrames<=0){this.stats.phase='fight';this.feedback.announce('LUTE!');this.publish();}
      return;
    }
    if(this.stats.phase==='roundEnd'){
      this.player.update();this.enemy.update();
      if(--this.phaseFrames<=0){
        if(this.stats.playerWins>=this.config.winTarget||this.stats.enemyWins>=this.config.winTarget){this.stats.phase='matchEnd';this.publish();}
        else{this.stats.round++;this.beginRound();}
      }
      return;
    }
    const raw=new Set([...this.keys,...this.touch,...this.taps]);this.taps.clear();
    const keys=new Set([...raw].filter(k=>['KeyA','KeyD','KeyJ','KeyK','KeyL'].includes(k)));
    this.fightTicks++;
    const specialPressed=raw.has('KeyR')&&!this.specialHeld;this.specialHeld=raw.has('KeyR');
    for(const side of [0,1] as const)if(specialFor(side===0?this.config.player:this.config.opponent)&&!this.casts[side])this.energy[side]=addEnergy(this.energy[side],.035);
    if(specialPressed)this.startSpecial(0);
    const enemySpecial=specialFor(this.config.opponent),distance=Math.abs(this.player.x-this.enemy.x);
    if(enemySpecial&&this.fightTicks>180&&this.fightTicks%24===0&&this.player.hp>0&&
       (enemySpecial.kind==='orbs'?distance>42&&distance<520:distance<enemySpecial.radius*.78)&&this.player.state!==EntityState.DODGING)this.startSpecial(1);
    const guard=!specialLocked(this.casts[0])&&(raw.has('KeyS')||raw.has('KeyE'))&&[EntityState.IDLE,EntityState.WALKING].includes(this.player.state)&&!keys.has('KeyL')&&!keys.has('KeyJ')&&!keys.has('KeyK');
    this.stats.guard=guard;if(guard)keys.clear();
    const p=this.player,e=this.enemy;
    const facing=()=>{if(Math.abs(e.x-p.x)>1&&!([EntityState.ATTACKING_JAB,EntityState.ATTACKING_STRAIGHT,EntityState.DODGING].includes(p.state)))p.facing=e.x>p.x?1:-1;};
    if(specialLocked(this.casts[0]))Entity.prototype.update.call(p,1);
    else{facing();p.handleInput(keys,()=>{});p.update();facing();}
    if(specialLocked(this.casts[1]))Entity.prototype.update.call(e,1);
    else{e.updateAI();e.update();}
    p.y=e.y=FLOOR;
    p.x=Math.max(LOW,Math.min(HIGH,p.x));e.x=Math.max(LOW,Math.min(HIGH,e.x));
    // Preserve a readable 1v1 separation without forcing fighters to stay on one side.
    const delta=e.x-p.x,sep=Math.abs(delta);
    if(sep<40){const push=(40-sep)/2;const direction=delta>=0?1:-1;p.x=Math.max(LOW,Math.min(HIGH,p.x-direction*push));e.x=Math.max(LOW,Math.min(HIGH,e.x+direction*push));}
    this.feedback.observe(p,true);this.feedback.observe(e,false);
    const attack=p.getAttackHitbox();
    if(attack&&overlap(attack,e.getHitbox())){
      const damage=Math.round((p.state===EntityState.ATTACKING_STRAIGHT?18:9)*FIGHTERS[this.config.player].power);
      const counter=e.state===EntityState.WINDING_UP;
      if(e.takeDamage(damage,p.facing)){this.feedback.hit(p,e,damage,true,counter);this.grantEnergy(0,damage);}
    }
    const incoming=e.getAttackHitbox();
    if(incoming&&overlap(incoming,p.getHitbox())&&e.hp>0&&p.invincibleTimer<=0){
      const damage=guard?2:Math.round((e.state===EntityState.ATTACKING_STRAIGHT?13:8)*FIGHTERS[this.config.opponent].power/ FIGHTERS.drunk.power*({easy:.75,normal:1,hard:1.2}[this.config.difficulty]));
      if(guard){p.hp=Math.max(0,p.hp-damage);p.invincibleTimer=12;p.vx=e.facing*4;this.feedback.block(p);this.grantEnergy(1,damage);if(p.hp<=0)p.setState(EntityState.DEAD);}
      else if(p.takeDamage(damage,e.facing)){this.feedback.hit(e,p,damage,false);this.grantEnergy(1,damage);}
    }
    this.advanceCast(0,false);this.advanceCast(1,guard);
    this.stats.playerEnergy=Math.floor(this.energy[0]);this.stats.enemyEnergy=Math.floor(this.energy[1]);
    this.stats.playerSpecial=!!this.casts[0];this.stats.enemySpecial=!!this.casts[1];
    this.frames=Math.max(0,this.frames-1);this.stats.timer=Math.ceil(this.frames/60);
    this.stats.hp=p.hp;this.stats.enemyHp=e.hp;
    const result=resolveRound(p.hp,e.hp,this.frames);
    if(result)this.endRound(result);
    this.publish();
  }
  private publish(){const k=JSON.stringify(this.stats);if(k!==this.previous){this.previous=k;this.onStats({...this.stats});}}
  private draw(){
    const ctx=this.ctx;ctx.fillStyle='#171521';ctx.fillRect(0,0,STAGE_WIDTH,STAGE_HEIGHT);
    ctx.save();this.feedback.camera(ctx);
    if(this.bg.complete&&this.bg.naturalWidth){const c=coverCrop(this.bg.naturalWidth,this.bg.naturalHeight);ctx.drawImage(this.bg,c.x,c.y,c.w,c.h,-8,-8,STAGE_WIDTH+16,STAGE_HEIGHT+16);}
    else{ctx.fillStyle='#906b50';ctx.fillRect(-8,-8,STAGE_WIDTH+16,STAGE_HEIGHT+16);}
    // Draw both at a shared ground plane; larger atlas sprites for the duel.
    drawStoryFighter(ctx,this.player,this.config.player,false,false);drawStoryFighter(ctx,this.enemy,this.config.opponent,false,false);
    if(this.stats.guard){ctx.save();ctx.strokeStyle='#93c5fd';ctx.globalAlpha=.65;ctx.lineWidth=4;ctx.beginPath();const a=this.player.facing===1?0:Math.PI;ctx.arc(this.player.x,this.player.y-110,85,a-1.1,a+1.1);ctx.stroke();ctx.restore();}
    if(this.enemy.state===EntityState.WINDING_UP&&!this.casts[1]&&this.stats.phase==='fight'){ctx.save();ctx.textAlign='center';ctx.font='900 30px system-ui';ctx.fillStyle='#facc15';ctx.strokeStyle='#0f172a';ctx.lineWidth=5;ctx.strokeText('!',this.enemy.x,FLOOR-260);ctx.fillText('!',this.enemy.x,FLOOR-260);ctx.restore();}
    for(const cast of this.casts)if(cast)this.drawSpecial(ctx,cast);
    this.feedback.drawWorld(ctx);ctx.restore();this.feedback.drawScreen(ctx);
  }
  private drawSpecial(ctx:CanvasRenderingContext2D,cast:SpecialCast){
    const p=cast.profile,charging=specialCharging(cast);
    ctx.save();
    // Telegraph and projectile outlines remain visible even with optional graphic effects off.
    if(charging){
      ctx.strokeStyle=p.color;ctx.lineWidth=3;ctx.globalAlpha=.8;
      ctx.beginPath();ctx.ellipse(cast.x,FLOOR-7,45+cast.age*1.1,12+cast.age*.15,0,0,Math.PI*2);ctx.stroke();
      ctx.textAlign='center';ctx.font='900 25px system-ui';ctx.fillStyle=p.color;ctx.strokeStyle='#121017';ctx.lineWidth=5;
      ctx.strokeText('!',cast.x,FLOOR-270);ctx.fillText('!',cast.x,FLOOR-270);
      if(this.config.effects){ctx.globalAlpha=.42;ctx.beginPath();ctx.arc(cast.x,FLOOR-100,24+cast.age*.8,0,Math.PI*2);ctx.stroke();}
    }else if(!cast.cancelled&&p.kind!=='orbs'&&cast.age<p.charge+p.active){
      const radius=specialRadius(cast);ctx.globalAlpha=1-(cast.age-p.charge)/p.active*.65;
      ctx.fillStyle=p.color;ctx.strokeStyle=p.color;ctx.lineWidth=p.kind==='quake'?8:5;
      ctx.beginPath();ctx.ellipse(cast.x,FLOOR-10,Math.max(1,radius),Math.max(1,radius*.22),0,0,Math.PI*2);ctx.stroke();
      if(this.config.effects){
        ctx.globalAlpha*=.35;ctx.fill();
        ctx.globalAlpha=.65;ctx.strokeStyle='#fff7db';ctx.lineWidth=3;
        ctx.beginPath();ctx.ellipse(cast.x,FLOOR-55,Math.max(1,radius*.88),Math.max(1,radius*.36),0,0,Math.PI*2);ctx.stroke();
        if(p.kind==='quake')for(let i=-3;i<=3;i++){const x=cast.x+i*radius/3;ctx.beginPath();ctx.moveTo(x,FLOOR-4);ctx.lineTo(x+i*5,FLOOR-34);ctx.lineTo(x+i*10,FLOOR-12);ctx.stroke();}
      }
    }
    for(const orb of cast.orbs){
      const y=FLOOR-100;ctx.globalAlpha=1;ctx.fillStyle=p.color;ctx.strokeStyle='#f3e8ff';ctx.lineWidth=3;
      if(this.config.effects){ctx.shadowColor=p.color;ctx.shadowBlur=16;}
      ctx.beginPath();ctx.arc(orb.x,y,21,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.shadowBlur=0;ctx.fillStyle='#31105d';ctx.beginPath();ctx.arc(orb.x,y,10,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  private loop=(time:number)=>{
    if(!this.last)this.last=time;
    this.accumulator+=Math.min(3,Math.max(0,(time-this.last)/(1000/60)));this.last=time;
    while(this.accumulator>=1){if(!this.stats.paused&&this.stats.phase!=='matchEnd'){this.feedback.tick();if(this.feedback.freeze>0)this.feedback.freeze--;else this.update();}this.accumulator--;}
    this.draw();this.frame=requestAnimationFrame(this.loop);
  };
  cleanup(){cancelAnimationFrame(this.frame);this.clear();window.removeEventListener('keydown',this.down);window.removeEventListener('keyup',this.up);window.removeEventListener('blur',this.blur);document.removeEventListener('visibilitychange',this.visibility);}
}
