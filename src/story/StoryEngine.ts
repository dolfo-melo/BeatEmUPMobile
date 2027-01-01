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
export const REINFORCEMENT_TOTAL=6;
export type Encounter='guided'|'reinforcements';
export interface StoryStats {step:Step|'reinforcements'|'complete'; hp:number; enemyHp:number; enemyMax:number; lost:boolean; paused:boolean; defeated?:number; total?:number; wave?:number;}
const BOTTOM=FLOOR_BOTTOM-8;
const TOP=330;
const arrows:Record<string,string>={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD'};
const overlap=(a:Rect,b:Rect)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;

// Story-only encounters. Arcade GameEngine is not changed.
export class StoryEngine {
  private player=new Player(380,460);
  private enemy=new Enemy(570,460,'#ef4444',false,70);
  private encounter:Encounter;
  private waveEnemies:Enemy[]=[];
  private waveNumber=0;
  private defeated=0;
  private waveDelay=0;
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
  constructor(canvas:HTMLCanvasElement,onStats:(stats:StoryStats)=>void,encounter:Encounter='guided'){
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas indisponível');
    this.ctx=ctx;this.onStats=onStats;this.encounter=encounter;
    this.enemy.setTarget(this.player);this.enemy.facing=-1;this.enemy.speed=2.4;this.enemy.attackDamage=4;
    if(encounter==='reinforcements'){this.player.x=STAGE_WIDTH/2;this.player.y=460;this.spawnWave();}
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
    if(this.encounter==='reinforcements'){this.updateReinforcements();return;}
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
  private spawnWave(){
    this.waveNumber++;
    const positions=this.waveNumber===1?[[140,375],[920,440],[880,552]]:[[160,545],[180,355],[930,470]];
    this.waveEnemies=positions.map(([x,y],i)=>{
      const e=new Enemy(x,y,'#ef4444',false,27);
      e.setTarget(this.player);e.facing=x<this.player.x?1:-1;
      e.speed=1.9+i*.13;e.attackDamage=3;
      return e;
    });
    this.waveDelay=0;
  }
  private updateReinforcements(){
    const commands=new Set([...this.keys,...this.touch,...this.taps].filter(k=>allowedAction('fight',k)));
    this.taps.clear();
    this.player.handleInput(commands,()=>{});this.player.update();this.bounded(this.player);
    const living=this.waveEnemies.filter(e=>e.hp>0);
    // Brief recovery beat between groups; never spawn more than three at once.
    if(living.length===0){
      this.waveEnemies.forEach(e=>e.update());
      if(++this.waveDelay>=55){
        if(this.defeated>=REINFORCEMENT_TOTAL){this.finished=true;this.step='complete';this.clear();}
        else this.spawnWave();
      }
      this.publish();return;
    }
    for(const e of living){e.updateAI();e.update();this.bounded(e);}
    // Keep nearby enemies visually distinct and avoid a single overlapping pile.
    for(let i=0;i<living.length;i++)for(let j=i+1;j<living.length;j++){
      const a=living[i],b=living[j],dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy);
      if(dist<48){const push=(48-dist)*.08;const ux=dist>0?dx/dist:1,uy=dist>0?dy/dist:0;
        a.x-=ux*push;a.y-=uy*push;b.x+=ux*push;b.y+=uy*push;this.bounded(a);this.bounded(b);}
    }
    const hit=this.player.getAttackHitbox();
    for(const e of this.waveEnemies){
      if(e.hp<=0){e.update();continue;}
      if(hit&&overlap(hit,e.getHitbox())&&e.takeDamage(this.player.state===EntityState.ATTACKING_JAB?9:18,this.player.facing)){
        audioManager.playHit();if(e.hp<=0){this.defeated++;continue;}
      }
      const incoming=e.getAttackHitbox();
      if(incoming&&overlap(incoming,this.player.getHitbox())&&this.player.takeDamage(e.attackDamage,e.facing))audioManager.playHit();
      if(this.player.hp<=0){this.lost=true;this.clear();break;}
    }
    this.publish();
  }
  private publish(){
    const stats:StoryStats=this.encounter==='reinforcements'
      ?{step:this.finished?'complete':'reinforcements',hp:this.player.hp,enemyHp:this.waveEnemies.reduce((sum,e)=>sum+e.hp,0),enemyMax:81,lost:this.lost,paused:this.paused,defeated:this.defeated,total:REINFORCEMENT_TOTAL,wave:this.waveNumber}
      :{step:this.step,hp:this.player.hp,enemyHp:this.enemy.hp,enemyMax:this.enemy.maxHp,lost:this.lost,paused:this.paused};
    const signature=JSON.stringify(stats);if(signature!==this.previous){this.previous=signature;this.onStats(stats);}
  }
  private draw(){
    const ctx=this.ctx;
    if(this.bg.complete&&this.bg.naturalWidth){
      const c=coverCrop(this.bg.naturalWidth,this.bg.naturalHeight);ctx.drawImage(this.bg,c.x,c.y,c.w,c.h,0,0,STAGE_WIDTH,STAGE_HEIGHT);
    }else{ctx.fillStyle='#906b50';ctx.fillRect(0,0,STAGE_WIDTH,STAGE_HEIGHT);}
    [this.player,...(this.encounter==='reinforcements'?this.waveEnemies:[this.enemy])].sort((a,b)=>a.y-b.y).forEach(e=>e.draw(ctx));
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
