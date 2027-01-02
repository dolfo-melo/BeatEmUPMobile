import {DrunkOpponent} from '../story/DrunkOpponent';
import {Entity} from '../game/Entity';
import {EntityState as S} from '../types';
import type {DuelConfig} from './roster';

const TUNING={
 easy:{reaction:15,windup:21,recovery:35,guard:16,defenseGap:105,dodge:0,jump:0},
 normal:{reaction:8,windup:10,recovery:16,guard:21,defenseGap:67,dodge:1,jump:1},
 hard:{reaction:5,windup:7,recovery:10,guard:24,defenseGap:42,dodge:1,jump:1},
};
const free=(s:S)=>s===S.IDLE||s===S.WALKING;
export class DuelOpponent extends DrunkOpponent{
 private tuning:TUNINGType;
 private age=0;private cooldown=15;private defendCooldown=0;private defendTicks=0;
 private observed:S=S.IDLE;private observedTicks=0;private strikeCount=0;private pending:S=S.ATTACKING_JAB;
 private dodgeTicks=0;private dodgeDirection=1;
 public guarding=false;public wantsJump=false;public airborne=false;public obstacleAhead=false;
 public specialThreat=false;public targetGuard=false;
 constructor(x:number,y:number,private rival:Entity,private difficulty:DuelConfig['difficulty']){
  super(x,y,rival);this.tuning=TUNING[difficulty];
  // Combat-specific timing, shared contact/animation integration; no changes to story AI.
  const fast=difficulty!=='easy';
  this.spriteStateMap.set(S.ATTACKING_JAB,{spriteKey:'jab',frameCount:12,speed:fast?1:2,activeFrames:[4,5,6]});
  this.spriteStateMap.set(S.ATTACKING_STRAIGHT,{spriteKey:'straight',frameCount:14,speed:2,activeFrames:[5,6,7,8]});
 }
 updateAI(){
  this.age++;this.cooldown=Math.max(0,this.cooldown-1);this.defendCooldown=Math.max(0,this.defendCooldown-1);
  this.wantsJump=false;this.guarding=false;
  const dx=this.rival.x-this.x,d=Math.abs(dx);
  if(this.observed===this.rival.state)this.observedTicks++;else{this.observed=this.rival.state;this.observedTicks=1;}
  if(this.state===S.DODGING){this.x+=this.dodgeDirection*9;return;}
  if(!free(this.state)){this.defendTicks=0;return;}
  this.facing=dx>=0?1:-1;
  if(this.defendTicks>0){this.defendTicks--;this.guarding=true;this.setState(S.IDLE);return;}
  const attacking=this.observed===S.ATTACKING_JAB||this.observed===S.ATTACKING_STRAIGHT||this.specialThreat;
  if(!this.airborne&&this.defendCooldown===0&&attacking&&this.observedTicks>=this.tuning.reaction&&d<(this.specialThreat?260:128)){
   this.defendCooldown=this.tuning.defenseGap;this.strikeCount++;
   if(this.specialThreat&&this.tuning.jump){this.wantsJump=true;return;}
   if(this.tuning.dodge&&this.strikeCount%3===0){
    this.dodgeTicks=13;this.dodgeDirection=-this.facing;this.invincibleTimer=14;this.setState(S.DODGING);return;
   }
   this.defendTicks=this.tuning.guard;this.guarding=true;this.setState(S.IDLE);return;
  }
  if(this.obstacleAhead&&!this.airborne){this.wantsJump=true;}
  if(d>72){
   this.setState(S.WALKING);this.x+=this.facing*this.speed*(this.stagger?.88+.12*Math.sin(this.age*.18):1);
   return;
  }
  this.setState(S.IDLE);
  if(this.cooldown>0)return;
  // Punish visible recovery with a quick jab; heavy attacks break passive defense by chipping.
  const vulnerable=this.rival.state===S.HIT||(attacking&&this.observedTicks>16);
  const heavy=this.targetGuard||(!vulnerable&&++this.strikeCount%3===0);
  this.pending=heavy?S.ATTACKING_STRAIGHT:S.ATTACKING_JAB;
  this.windup=this.tuning.windup+(heavy?5:0);this.setState(S.WINDING_UP);
 }
 update(timeScale=1){
  if(this.state===S.WINDING_UP&&this.windup>0){
   this.windup-=timeScale;
   if(this.windup<=0){this.setState(this.pending);this.cooldown=this.tuning.recovery+(this.pending===S.ATTACKING_STRAIGHT?28:18);}
  }else if(this.state===S.DODGING){
   if(--this.dodgeTicks<=0)this.setState(S.IDLE);
  }else if(this.state===S.HIT||this.state===S.DEAD){this.windup=0;this.guarding=false;this.defendTicks=0;this.cooldown=Math.max(this.cooldown,8);}
  Entity.prototype.update.call(this,timeScale);
 }
}
type TUNINGType=typeof TUNING[keyof typeof TUNING];
