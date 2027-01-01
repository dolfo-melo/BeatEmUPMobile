import {Player} from '../game/Player';
import {EntityState} from '../types';

// A short directional evasive step instead of the original long screen-wide roll.
export class StoryPlayer extends Player{
  private dodgeHeld=false;
  private dodgeFrames=0;
  private dodgeCooldown=0;
  private dodgeX=0;
  private dodgeY=0;
  handleInput(keys:Set<string>,onSpecial:()=>void){
    const wants=keys.has('KeyL'),pressed=wants&&!this.dodgeHeld;
    this.dodgeHeld=wants;
    if(this.state===EntityState.DODGING){
      this.x+=this.dodgeX;this.y+=this.dodgeY;return;
    }
    if(pressed&&this.dodgeCooldown===0&&this.state!==EntityState.HIT&&this.state!==EntityState.DEAD){
      let x=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
      const y=Number(keys.has('KeyS'))-Number(keys.has('KeyW'));
      if(!x&&!y)x=-this.facing;
      const distance=Math.hypot(x,y);
      this.dodgeX=x/distance*11;this.dodgeY=y/distance*11;
      this.dodgeFrames=14;this.dodgeCooldown=32;this.invincibleTimer=16;
      this.setState(EntityState.DODGING);return;
    }
    const filtered=new Set(keys);filtered.delete('KeyL');super.handleInput(filtered,onSpecial);
  }
  update(timeScale=1){
    super.update(timeScale);
    this.dodgeCooldown=Math.max(0,this.dodgeCooldown-timeScale);
    if(this.state===EntityState.DODGING){
      this.dodgeFrames-=timeScale;
      if(this.dodgeFrames<=0)this.setState(EntityState.IDLE);
    }
  }
}
