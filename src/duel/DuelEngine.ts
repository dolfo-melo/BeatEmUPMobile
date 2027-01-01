import {StoryPlayer} from '../story/StoryPlayer';
import {DrunkOpponent} from '../story/DrunkOpponent';
import {FightFeedback} from '../story/FightFeedback';
import {drawStoryFighter,preloadStoryArt} from '../story/StoryFighterArt';
import {STORY_FALLBACK} from '../story/StoryEngine';
import {STAGE_WIDTH,STAGE_HEIGHT,coverCrop} from '../game/viewport';
import {EntityState} from '../types';
import type {Rect} from '../types';
import {resolveRound,ROUND_SECONDS} from './rules';
import type {RoundWinner} from './rules';
import {DEFAULT_DUEL,FIGHTERS,ARENAS} from './roster';
import type {DuelConfig} from './roster';
export type DuelPhase='intro'|'fight'|'roundEnd'|'matchEnd';
export interface DuelStats{hp:number;enemyHp:number;round:number;timer:number;playerWins:number;enemyWins:number;phase:DuelPhase;winner:RoundWinner|null;paused:boolean;guard:boolean;}
const FLOOR=520,LOW=80,HIGH=STAGE_WIDTH-80;
const overlap=(a:Rect,b:Rect)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
const keyMap:Record<string,string>={ArrowLeft:'KeyA',ArrowRight:'KeyD',ArrowDown:'KeyS',ArrowUp:'KeyW'};
export const DUEL_INITIAL:DuelStats={hp:100,enemyHp:100,round:1,timer:ROUND_SECONDS,playerWins:0,enemyWins:0,phase:'intro',winner:null,paused:false,guard:false};

export class DuelEngine{
  private player!:StoryPlayer;
  private enemy!:DrunkOpponent;
  private feedback=new FightFeedback();
  private keys=new Set<string>();private touch=new Set<string>();private taps=new Set<string>();
  private stats={...DUEL_INITIAL};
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
    this.stats={...this.stats,hp:100,enemyHp:100,timer:this.config.roundSeconds,phase:'intro',winner:null,guard:false};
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
    this.stats.phase='roundEnd';this.stats.guard=false;this.phaseFrames=140;this.clear();
    this.feedback.announce(winner==='draw'?'EMPATE':winner==='player'?'ROUND VENCIDO':'ROUND PERDIDO');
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
    const guard=(raw.has('KeyS')||raw.has('KeyE'))&&[EntityState.IDLE,EntityState.WALKING].includes(this.player.state)&&!keys.has('KeyL')&&!keys.has('KeyJ')&&!keys.has('KeyK');
    this.stats.guard=guard;if(guard)keys.clear();
    const p=this.player,e=this.enemy;
    const facing=()=>{if(Math.abs(e.x-p.x)>1&&!([EntityState.ATTACKING_JAB,EntityState.ATTACKING_STRAIGHT,EntityState.DODGING].includes(p.state)))p.facing=e.x>p.x?1:-1;};
    facing();p.handleInput(keys,()=>{});p.update();facing();
    e.updateAI();e.update();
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
      if(e.takeDamage(damage,p.facing))this.feedback.hit(p,e,damage,true,counter);
    }
    const incoming=e.getAttackHitbox();
    if(incoming&&overlap(incoming,p.getHitbox())&&e.hp>0&&p.invincibleTimer<=0){
      const damage=guard?2:Math.round((e.state===EntityState.ATTACKING_STRAIGHT?13:8)*FIGHTERS[this.config.opponent].power/ FIGHTERS.drunk.power*({easy:.75,normal:1,hard:1.2}[this.config.difficulty]));
      if(guard){p.hp=Math.max(0,p.hp-damage);p.invincibleTimer=12;p.vx=e.facing*4;this.feedback.block(p);if(p.hp<=0)p.setState(EntityState.DEAD);}
      else if(p.takeDamage(damage,e.facing))this.feedback.hit(e,p,damage,false);
    }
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
    if(this.enemy.state===EntityState.WINDING_UP&&this.stats.phase==='fight'){ctx.save();ctx.textAlign='center';ctx.font='900 30px system-ui';ctx.fillStyle='#facc15';ctx.strokeStyle='#0f172a';ctx.lineWidth=5;ctx.strokeText('!',this.enemy.x,FLOOR-260);ctx.fillText('!',this.enemy.x,FLOOR-260);ctx.restore();}
    this.feedback.drawWorld(ctx);ctx.restore();this.feedback.drawScreen(ctx);
  }
  private loop=(time:number)=>{
    if(!this.last)this.last=time;
    this.accumulator+=Math.min(3,Math.max(0,(time-this.last)/(1000/60)));this.last=time;
    while(this.accumulator>=1){if(!this.stats.paused&&this.stats.phase!=='matchEnd'){this.feedback.tick();if(this.feedback.freeze>0)this.feedback.freeze--;else this.update();}this.accumulator--;}
    this.draw();this.frame=requestAnimationFrame(this.loop);
  };
  cleanup(){cancelAnimationFrame(this.frame);this.clear();window.removeEventListener('keydown',this.down);window.removeEventListener('keyup',this.up);window.removeEventListener('blur',this.blur);document.removeEventListener('visibilitychange',this.visibility);}
}
