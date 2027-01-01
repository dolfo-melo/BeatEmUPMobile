import {Enemy} from '../game/Enemy';
import {Entity} from '../game/Entity';
import {EntityState} from '../types';

// Story-only opponent: a loose, staggered approach with readable attacks and recovery.
export class DrunkOpponent extends Enemy{
  private opponent:Entity;
  public windup=0;
  public pace=1;
  public stagger=true;
  private recovery=25;
  private tempo=0;
  private attackIndex=0;
  constructor(x:number,y:number,target:Entity){
    super(x,y,'#ef4444',false,70);
    this.opponent=target;this.setTarget(target);this.speed=2.4;this.attackDamage=4;
  }
  updateAI(timeScale=1){
    this.tempo+=timeScale;
    this.recovery=Math.max(0,this.recovery-timeScale);
    if([EntityState.HIT,EntityState.DEAD,EntityState.DODGING,EntityState.WINDING_UP,EntityState.ATTACKING_JAB,EntityState.ATTACKING_STRAIGHT].includes(this.state))return;
    const dx=this.opponent.x-this.x,dy=this.opponent.y-this.y,dist=Math.hypot(dx,dy);
    if(Math.abs(dx)>4)this.facing=dx>0?1:-1;
    if(dist>63){
      this.setState(EntityState.WALKING);
      const stagger=this.stagger?.78+.22*Math.sin(this.tempo*.15):1;
      this.x+=dx/dist*this.speed*stagger*timeScale;
      this.y+=(dy/dist*this.speed*stagger+Math.sin(this.tempo*.21)*.44)*timeScale;
    }else{
      this.setState(EntityState.IDLE);
      if(this.recovery<=0){
        this.windup=(this.attackIndex%2===0?32:44)/this.pace;
        this.setState(EntityState.WINDING_UP);
      }
    }
  }
  update(timeScale=1){
    if(this.state===EntityState.WINDING_UP){
      if(this.windup<=0)this.windup=32;
      this.windup-=timeScale;
      if(this.windup<=0){
        const strong=this.attackIndex++%2===1;
        this.attackDamage=strong?7:4;
        this.setState(strong?EntityState.ATTACKING_STRAIGHT:EntityState.ATTACKING_JAB);
        this.recovery=58/this.pace;
      }else{Entity.prototype.update.call(this,timeScale);return;}
    }else if(this.state===EntityState.HIT||this.state===EntityState.DEAD){
      this.windup=0;this.recovery=Math.max(this.recovery,22);
    }
    super.update(timeScale);
  }
}
