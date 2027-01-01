import {Player} from '../game/Player';
import {Enemy} from '../game/Enemy';
import {audioManager} from '../game/AudioManager';
import {STAGE_WIDTH,STAGE_HEIGHT,ACTOR_MARGIN,FLOOR_BOTTOM,coverCrop} from '../game/viewport';
import {EntityState} from '../types';
import type {Rect} from '../types';
import {advance,allowedAction,MOVEMENT_GOAL} from './tutorial';
import type {Step,TutorialEvent} from './tutorial';

export const STORY_BACKGROUND='/story/chapter-1/plaza.webp';
export const STORY_FALLBACK='/background/mobile/phase-3.webp';
export interface StoryStats {step:Step|'complete'; hp:number; enemyHp:number; enemyMax:number; lost:boolean; paused:boolean;}
const BOTTOM=FLOOR_BOTTOM-8;
const TOP=330;
const arrows:Record<string,string>={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD'};
const overlap=(a:Rect,b:Rect)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;

// Independent, single-encounter story engine. Arcade GameEngine is not changed.
export class StoryEngine {
  private player=new Player(380,460);
  private enemy=new Enemy(570,460,'#ef4444',false,70);
  private keys=new Set<string>();
  private touch=new Set<string>();
  private taps=new Set<string>();
  private step:Step|'complete'='move';
  private moved=0;
  private dodgeStart:number|null=null;
  private paused=false;
  private lost=false;
  private finished=false;
  private deathFrames=0;
  private enemyDefeated=false;
  private frame=0;
  private lastTime=0;
  private accumulator=0;
  private previous='';
  private bg=new Image();
  private ctx:CanvasRenderingContext2D;
  private onStats:(stats:StoryStats)=>void;
  constructor(canvas:HTMLCanvasElement,onStats:(stats:StoryStats)=>void){
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas indisponível');
    this.ctx=ctx;this.onStats=onStats;
    this.enemy.setTarget(this.player);this.enemy.facing=-1;this.enemy.speed=2.4;this.enemy.attackDamage=4;
    this.bg.onerror=()=>{this.bg.onerror=null;this.bg.src=STORY_FALLBACK;};this.bg.src=STORY_BACKGROUND;
    window.addEventListener('keydown',this.down);window.addEventListener('keyup',this.up);
    window.addEventListener('blur',this.handleBlur);
    document.addEventListener('visibilitychange',this.visibility);
    this.publish();this.frame=requestAnimationFrame(this.loop);
  }
  private down=(e:KeyboardEvent)=>{
    const code=arrows[e.code]||e.code;
    if(code==='Escape'||code==='KeyP'){if(!e.repeat)this.togglePause();return;}
    if(!this.paused){if(!e.repeat)this.taps.add(code);this.keys.add(code);}
    if(arrows[e.code])e.preventDefault();
  };
  private up=(e:KeyboardEvent)=>this.keys.delete(arrows[e.code]||e.code);
  private clear=()=>{this.keys.clear();this.touch.clear();this.taps.clear();};
  private handleBlur=()=>{this.clear();this.pause();};
  private visibility=()=>{if(document.hidden)this.handleBlur();};
  setTouchKeys(next:Set<string>){
    for(const k of next)if(!this.touch.has(k))this.taps.add(k);
    this.touch=new Set(next);
  }
  pause(){if(!this.paused&&!this.finished&&!this.lost)this.togglePause();}
  togglePause(){if(this.finished||this.lost)return;this.paused=!this.paused;this.clear();this.accumulator=0;this.publish();}
  private next(event:TutorialEvent){
    if(this.step==='complete')return;
    const next=advance(this.step,event);
    if(next===this.step)return;
    this.step=next;this.taps.clear();
    if(next==='dodge')this.dodgeStart=null;
    if(next==='complete'){this.finished=true;this.clear();}
    this.publish();
  }
  private bounded(entity:Player|Enemy){
    entity.x=Math.max(ACTOR_MARGIN+15,Math.min(STAGE_WIDTH-ACTOR_MARGIN-15,entity.x));
    entity.y=Math.max(TOP,Math.min(BOTTOM,entity.y));
  }
  private update(){
    if(this.paused||this.finished||this.lost||this.step==='complete')return;
    if(this.enemyDefeated){
      this.enemy.update();this.player.update();
      if(++this.deathFrames>=55)this.next('defeated');
      return;
    }
    const step=this.step;
    const commands=new Set([...this.keys,...this.touch,...this.taps].filter(k=>allowedAction(step,k)));this.taps.clear();
    const x=this.player.x,y=this.player.y;
    this.player.handleInput(commands,()=>{});this.player.update();this.bounded(this.player);
    if(step==='move'){
      this.moved+=Math.hypot(this.player.x-x,this.player.y-y);
      if(this.moved>=MOVEMENT_GOAL)this.next('moved');
    }
    // For the two practice blows the capanga remains passive; damage only counts on actual hitboxes.
    if(step==='fight')this.enemy.updateAI();
    else if(this.enemy.state!==EntityState.HIT&&this.enemy.state!==EntityState.DEAD){
      this.enemy.facing=this.player.x>this.enemy.x?1:-1;
      if(step==='dodge'&&this.enemy.state===EntityState.IDLE)this.enemy.setState(EntityState.WINDING_UP);
    }
    this.enemy.update();this.bounded(this.enemy);
    const hit=this.player.getAttackHitbox();
    const isJab=this.player.state===EntityState.ATTACKING_JAB;
    const valid=step==='fight'||(step==='jab'&&isJab)||(step==='strong'&&this.player.state===EntityState.ATTACKING_STRAIGHT);
    if(valid&&hit&&overlap(hit,this.enemy.getHitbox())&&this.enemy.takeDamage(isJab?9:18,this.player.facing)){
      audioManager.playHit();
      if(step==='jab')this.next('jab-hit');
      if(step==='strong')this.next('strong-hit');
      if(this.enemy.hp<=0){this.enemyDefeated=true;this.clear();}
    }
    if(step==='dodge'){
      if(this.player.state===EntityState.DODGING&&this.dodgeStart===null)this.dodgeStart=this.player.x;
      if(this.dodgeStart!==null&&(Math.abs(this.player.x-this.dodgeStart)>15||this.player.state!==EntityState.DODGING))this.next('dodged');
    }
    // No player damage during the guided steps. Free combat starts after dodge.
    if(step==='fight'&&!this.enemyDefeated){
      const incoming=this.enemy.getAttackHitbox();
      if(incoming&&overlap(incoming,this.player.getHitbox())&&this.player.takeDamage(this.enemy.attackDamage,this.enemy.facing))audioManager.playHit();
      if(this.player.hp<=0){this.lost=true;this.clear();}
    }
    this.publish();
  }
  private publish(){
    const stats:StoryStats={step:this.step,hp:this.player.hp,enemyHp:this.enemy.hp,enemyMax:this.enemy.maxHp,lost:this.lost,paused:this.paused};
    const signature=JSON.stringify(stats);if(signature!==this.previous){this.previous=signature;this.onStats(stats);}
  }
  private draw(){
    const ctx=this.ctx;
    if(this.bg.complete&&this.bg.naturalWidth){
      const c=coverCrop(this.bg.naturalWidth,this.bg.naturalHeight);ctx.drawImage(this.bg,c.x,c.y,c.w,c.h,0,0,STAGE_WIDTH,STAGE_HEIGHT);
    }else{ctx.fillStyle='#906b50';ctx.fillRect(0,0,STAGE_WIDTH,STAGE_HEIGHT);}
    [this.player,this.enemy].sort((a,b)=>a.y-b.y).forEach(e=>e.draw(ctx));
    if(this.step==='dodge'&&!this.paused){
      ctx.save();ctx.font='bold 24px system-ui';ctx.textAlign='center';ctx.strokeStyle='#0f172a';ctx.lineWidth=5;ctx.strokeText('!',this.enemy.x,this.enemy.y-175);ctx.fillStyle='#facc15';ctx.fillText('!',this.enemy.x,this.enemy.y-175);ctx.restore();
    }
  }
  private loop=(time:number)=>{
    if(!this.lastTime)this.lastTime=time;
    this.accumulator+=Math.min(3,Math.max(0,(time-this.lastTime)/(1000/60)));this.lastTime=time;
    while(this.accumulator>=1){this.update();this.accumulator--;}
    this.draw();this.frame=requestAnimationFrame(this.loop);
  };
  cleanup(){
    cancelAnimationFrame(this.frame);this.clear();
    window.removeEventListener('keydown',this.down);window.removeEventListener('keyup',this.up);
    window.removeEventListener('blur',this.handleBlur);document.removeEventListener('visibilitychange',this.visibility);
  }
}
