import {StoryPlayer} from '../story/StoryPlayer';
import {DuelOpponent} from './DuelOpponent';
import {DUEL_FLOOR,grounded,jump,advanceJump,arenaProps,constrainProp,strikeProp,drawProp} from './arenaInteraction';
import type {JumpState,ArenaProp} from './arenaInteraction';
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
const FLOOR=DUEL_FLOOR,LOW=80,HIGH=STAGE_WIDTH-80;
const overlap=(a:Rect,b:Rect)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
const keyMap:Record<string,string>={ArrowLeft:'KeyA',ArrowRight:'KeyD',ArrowDown:'KeyS',ArrowUp:'KeyW'};
export const DUEL_INITIAL:DuelStats={hp:100,enemyHp:100,round:1,timer:ROUND_SECONDS,playerWins:0,enemyWins:0,phase:'intro',winner:null,paused:false,guard:false,playerEnergy:100,enemyEnergy:0,playerSpecial:false,enemySpecial:false};

export class DuelEngine{
  private player!:StoryPlayer;
  private enemy!:DuelOpponent;
  private jumps:[JumpState,JumpState]=[grounded(),grounded()];
  private jumpHeld=false;private props:ArenaProp[]=[];private hitProps=[new Set<ArenaProp>(),new Set<ArenaProp>()];
  private lastStrike=[-1,-1];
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
    this.player=new StoryPlayer(340,FLOOR);this.enemy=new DuelOpponent(700,FLOOR,this.player,this.config.difficulty);
    for(const e of [this.player,this.enemy]){e.hp=e.maxHp=100;e.height=140;e.width=60;e.scale=1.38;}
    const profile=FIGHTERS[this.config.player],opponent=FIGHTERS[this.config.opponent];
    const difficulty={easy:.72,normal:1,hard:1.25}[this.config.difficulty];
    this.player.speed=profile.speed;this.enemy.speed=4.15*opponent.speed/FIGHTERS.drunk.speed*difficulty;this.enemy.facing=-1;
    this.enemy.pace=difficulty;this.enemy.stagger=this.config.opponent==='drunk';
    this.feedback=new FightFeedback(this.config.effects);
    this.jumps=[grounded(),grounded()];this.jumpHeld=false;this.props=arenaProps(this.config.arena);this.hitProps=[new Set(),new Set()];this.lastStrike=[-1,-1];
    this.casts=[null,null];this.energy=[specialFor(this.config.player)?100:0,specialFor(this.config.opponent)?100:0];this.fightTicks=0;this.specialHeld=false;
    this.stats={...this.stats,hp:100,enemyHp:100,timer:this.config.roundSeconds,phase:'intro',winner:null,guard:false,playerEnergy:this.energy[0],enemyEnergy:this.energy[1],playerSpecial:false,enemySpecial:false};
    this.frames=this.config.roundSeconds*60;this.phaseFrames=100;this.clear();
    this.feedback.announce('ROUND '+this.stats.round);this.publish();
  }
  private down=(e:KeyboardEvent)=>{
    const k=keyMap[e.code]||e.code;
    if(k==='Escape'||k==='KeyP'){if(!e.repeat)this.togglePause();return;}
    if(!this.stats.paused){if(!e.repeat)this.taps.add(k);this.keys.add(k);}
    if(keyMap[e.code]||e.code==='Space')e.preventDefault();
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
    this.stats.phase='roundEnd';this.stats.guard=false;this.enemy.guarding=false;for(const actor of [this.player,this.enemy])if(actor.state===EntityState.WINDING_UP)actor.setState(EntityState.IDLE);this.casts=[null,null];this.stats.playerSpecial=this.stats.enemySpecial=false;this.phaseFrames=140;this.clear();
    this.feedback.announce(winner==='draw'?'EMPATE':winner==='player'?'ROUND VENCIDO':'ROUND PERDIDO');
  }
  private startSpecial(side:0|1){
    const profile=specialFor(side===0?this.config.player:this.config.opponent),actor=side===0?this.player:this.enemy;
    if(this.jumps[side].height>0||this.jumps[side].velocity>0||!profile||this.energy[side]<ENERGY_MAX||this.casts[side]||![EntityState.IDLE,EntityState.WALKING].includes(actor.state))return false;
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
    const next=stepSpecial(cast,target.x,interrupted,this.jumps[side===0?1:0].height);
    this.casts[side]=next.cast;
    if(next.released)this.feedback.swing(true,side===0);
    if(next.cast&&!next.cast.cancelled&&cast.profile.kind!=='orbs'&&next.cast.age>=cast.profile.charge&&next.cast.age<cast.profile.charge+cast.profile.active){
      for(const prop of this.props)if(prop.hp&&Math.abs(prop.x-cast.x)<=specialRadius(next.cast)+prop.size/2){
        prop.hp=0;prop.broken=1;this.feedback.propImpact(prop.x,FLOOR-prop.size/2,true,side===0,actor.facing);
      }
    }
    if(locked&&!specialLocked(next.cast)&&actor.state===EntityState.WINDING_UP)actor.setState(EntityState.IDLE);
    if(next.hits&&target.hp>0&&target.invincibleTimer<=0&&target.state!==EntityState.DODGING){
      const damage=Math.min(target.hp,guard?Math.ceil(cast.profile.damage*.24):cast.profile.damage);
      if(guard){target.hp=Math.max(0,target.hp-damage);target.invincibleTimer=15;this.feedback.block(target);if(target.hp<=0)target.setState(EntityState.DEAD);}
      else if(target.takeDamage(damage,target.x>=cast.x?1:-1))this.feedback.hit(actor,target,damage,side===0,false,true);
      if(specialFor(side===0?this.config.opponent:this.config.player))this.energy[side===0?1:0]=addEnergy(this.energy[side===0?1:0],damage*.65);
    }
  }
  private tryJump(side:0|1){
    const actor=side===0?this.player:this.enemy;
    if(this.jumps[side].height||this.jumps[side].velocity||specialLocked(this.casts[side])||
       ![EntityState.IDLE,EntityState.WALKING].includes(actor.state))return false;
    this.jumps[side]=jump();this.feedback.motion(actor,'jump',side===0);return true;
  }
  private advanceAir(side:0|1){
    const actor=side===0?this.player:this.enemy,old=this.jumps[side];
    this.jumps[side]=advanceJump(old);actor.y=FLOOR-this.jumps[side].height;
    if(old.height>0&&this.jumps[side].height===0)this.feedback.motion(actor,'land',side===0);
  }
  private collideProps(side:0|1,oldX:number){
    const actor=side===0?this.player:this.enemy,h=this.jumps[side].height;
    for(const prop of this.props){
      actor.x=constrainProp(prop,oldX,actor.x,h);
      if(prop.hp&&h<prop.size+4&&Math.abs(actor.x-prop.x)<prop.size/2+24){
        const dir=oldX<=prop.x?-1:1;actor.x=prop.x+dir*(prop.size/2+25);
      }
    }
  }
  private attackProps(side:0|1,attack:Rect|null){
    const actor=side===0?this.player:this.enemy;
    // Clear once per animation (including separate consecutive attacks).
    if(actor.currentFrame<this.lastStrike[side]||![EntityState.ATTACKING_JAB,EntityState.ATTACKING_STRAIGHT].includes(actor.state))this.hitProps[side].clear();
    this.lastStrike[side]=actor.currentFrame;
    if(!attack)return;
    for(const prop of this.props){
      if(this.hitProps[side].has(prop))continue;
      if(strikeProp(prop,attack,this.jumps[side].height,actor.state===EntityState.ATTACKING_STRAIGHT)){
        this.hitProps[side].add(prop);this.feedback.propImpact(prop.x,FLOOR-prop.size/2,!prop.hp,side===0,actor.facing);
      }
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
      this.player.update();this.enemy.update();this.advanceAir(0);this.advanceAir(1);
      if(--this.phaseFrames<=0){
        if(this.stats.playerWins>=this.config.winTarget||this.stats.enemyWins>=this.config.winTarget){this.stats.phase='matchEnd';this.publish();}
        else{this.stats.round++;this.beginRound();}
      }
      return;
    }
    const raw=new Set([...this.keys,...this.touch,...this.taps]);this.taps.clear();
    const keys=new Set([...raw].filter(k=>['KeyA','KeyD','KeyJ','KeyK','KeyL'].includes(k)));
    this.fightTicks++;
    const wantsJump=raw.has('Space')||raw.has('KeyW'),jumpPressed=wantsJump&&!this.jumpHeld;this.jumpHeld=wantsJump;
    const specialPressed=raw.has('KeyR')&&!this.specialHeld;this.specialHeld=raw.has('KeyR');
    for(const side of [0,1] as const)if(specialFor(side===0?this.config.player:this.config.opponent)&&!this.casts[side])this.energy[side]=addEnergy(this.energy[side],.035);
    if(jumpPressed)this.tryJump(0);
    if(specialPressed)this.startSpecial(0);
    const enemySpecial=specialFor(this.config.opponent),distance=Math.abs(this.player.x-this.enemy.x);
    if(enemySpecial&&this.fightTicks>180&&this.fightTicks%24===0&&this.player.hp>0&&
       (enemySpecial.kind==='orbs'?distance>42&&distance<520:distance<enemySpecial.radius*.78)&&this.player.state!==EntityState.DODGING&&this.jumps[0].height<30&&!this.enemy.guarding)this.startSpecial(1);
    const guard=this.jumps[0].height===0&&this.jumps[0].velocity===0&&!specialLocked(this.casts[0])&&(raw.has('KeyS')||raw.has('KeyE'))&&[EntityState.IDLE,EntityState.WALKING].includes(this.player.state)&&!keys.has('KeyL')&&!keys.has('KeyJ')&&!keys.has('KeyK');
    this.stats.guard=guard;if(guard)keys.clear();
    const p=this.player,e=this.enemy,oldP=p.x,oldE=e.x;
    if(this.jumps[0].velocity||this.jumps[0].height)keys.delete('KeyL');
    const facing=()=>{if(![EntityState.ATTACKING_JAB,EntityState.ATTACKING_STRAIGHT,EntityState.DODGING].includes(p.state)){const direction=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));if(direction)p.facing=direction>0?1:-1;else if(Math.abs(e.x-p.x)>1)p.facing=e.x>p.x?1:-1;}};
    if(specialLocked(this.casts[0]))Entity.prototype.update.call(p,1);
    else{facing();p.handleInput(keys,()=>{});p.update();facing();}
    if(specialLocked(this.casts[1]))Entity.prototype.update.call(e,1);
    else{
      e.airborne=!!(this.jumps[1].height||this.jumps[1].velocity);
      e.obstacleAhead=this.props.some(prop=>prop.hp&&Math.sign(prop.x-e.x)===Math.sign(p.x-e.x)&&Math.abs(prop.x-e.x)<104&&Math.abs(prop.x-e.x)<Math.abs(p.x-e.x));
      e.specialThreat=!!this.casts[0]&&!this.casts[0].cancelled&&specialLocked(this.casts[0]);e.targetGuard=guard;
      e.updateAI();if(e.wantsJump)this.tryJump(1);e.update();
    }
    this.advanceAir(0);this.advanceAir(1);
    this.collideProps(0,oldP);this.collideProps(1,oldE);
    for(const prop of this.props)if(prop.broken)prop.broken++;
    p.x=Math.max(LOW,Math.min(HIGH,p.x));e.x=Math.max(LOW,Math.min(HIGH,e.x));
    // Preserve a readable 1v1 separation without forcing fighters to stay on one side.
    const delta=e.x-p.x,sep=Math.abs(delta);
    if(sep<40&&Math.abs(p.y-e.y)<100){const push=(40-sep)/2;const direction=delta>=0?1:-1;p.x=Math.max(LOW,Math.min(HIGH,p.x-direction*push));e.x=Math.max(LOW,Math.min(HIGH,e.x+direction*push));}
    this.collideProps(0,oldP);this.collideProps(1,oldE);
    this.feedback.observe(p,true,!this.jumps[0].height);this.feedback.observe(e,false,!this.jumps[1].height);
    const attack=p.getAttackHitbox();
    this.attackProps(0,attack);
    if(attack&&overlap(attack,e.getHitbox())){
      const damage=Math.round((p.state===EntityState.ATTACKING_STRAIGHT?18:9)*FIGHTERS[this.config.player].power);
      const counter=e.state===EntityState.WINDING_UP;
      if(e.guarding&&!specialLocked(this.casts[1])&&e.invincibleTimer<=0&&e.hp>0&&this.jumps[1].height===0){
        const chip=Math.max(1,Math.ceil(damage*.18));e.hp=Math.max(0,e.hp-chip);e.invincibleTimer=14;e.vx=p.facing*3;this.feedback.block(e);this.grantEnergy(0,chip);if(e.hp===0)e.setState(EntityState.DEAD);
      }else if(e.takeDamage(damage,p.facing)){this.feedback.hit(p,e,damage,true,counter);this.grantEnergy(0,damage);}
    }
    const incoming=e.getAttackHitbox();
    this.attackProps(1,incoming);
    if(incoming&&overlap(incoming,p.getHitbox())&&e.hp>0&&p.invincibleTimer<=0){
      const damage=guard?2:Math.round((e.state===EntityState.ATTACKING_STRAIGHT?16:10)*FIGHTERS[this.config.opponent].power/ FIGHTERS.drunk.power*({easy:.70,normal:1,hard:1.4}[this.config.difficulty]));
      if(guard){p.hp=Math.max(0,p.hp-damage);p.invincibleTimer=12;p.vx=e.facing*4;this.feedback.block(p);this.grantEnergy(1,damage);if(p.hp<=0)p.setState(EntityState.DEAD);}
      else if(p.takeDamage(damage,e.facing)){this.feedback.hit(e,p,damage,false);this.grantEnergy(1,damage);}
    }
    this.advanceCast(0,e.guarding&&!specialLocked(this.casts[1])&&this.jumps[1].height===0);this.advanceCast(1,guard);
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
    for(const prop of this.props)drawProp(ctx,prop,this.config.effects);
    const render=(actor:Entity,id:typeof this.config.player,j:JumpState)=>drawStoryFighter(ctx,actor,id,false,false,true,{progress:actor.visualProgress,active:!!actor.getAttackHitbox(),airborne:j.height>0,groundY:FLOOR},undefined,STAGE_WIDTH);
    render(this.player,this.config.player,this.jumps[0]);render(this.enemy,this.config.opponent,this.jumps[1]);
    for(const actor of [this.player,this.enemy])if(actor===this.player?this.stats.guard:this.enemy.guarding&&!specialLocked(this.casts[1])&&this.jumps[1].height===0){ctx.save();ctx.strokeStyle='#93c5fd';ctx.globalAlpha=.65;ctx.lineWidth=4;ctx.beginPath();const a=actor.facing===1?0:Math.PI;ctx.arc(actor.x,actor.y-110,85,a-1.1,a+1.1);ctx.stroke();ctx.restore();}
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
