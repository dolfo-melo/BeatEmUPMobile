import {Entity} from '../game/Entity';
import {EntityState} from '../types';

import {FIGHTER_IDS,FIGHTERS} from '../duel/roster';
import type {FighterId as Fighter} from '../duel/roster';
const SIZE=256;
const sheets=new Map<Fighter,HTMLImageElement>();
export function preloadStoryArt(){
  for(const kind of FIGHTER_IDS){
    if(sheets.has(kind))continue;
    const image=new Image();image.src=`/story/fighters/${kind}.webp`;sheets.set(kind,image);
  }
}
export function storyFrame(state:EntityState,frame:number,running=false){
  switch(state){
    case EntityState.IDLE:return Math.floor(frame/8)%2;
    case EntityState.WALKING:return running?4+Math.floor(frame/5)%4:2+Math.floor(frame/10)%2;
    case EntityState.ATTACKING_JAB:return frame<6?8:frame<=10?9:frame<16?8:0;
    case EntityState.ATTACKING_STRAIGHT:return frame<8?10:frame<=13?11:frame<17?10:0;
    case EntityState.DODGING:return frame<7?12:13;
    case EntityState.HIT:return 14;
    case EntityState.DEAD:return frame<3?14:15;
    case EntityState.WINDING_UP:return 10;
    default:return 0;
  }
}
// Sample visual motion at 24 Hz; collision and input remain on the 60 Hz simulation.
export const VISUAL_FPS=24;
export const visualSample=(ticks:number)=>Math.floor(ticks*VISUAL_FPS/60)*60/VISUAL_FPS;
export function visualPose(state:EntityState,ticks:number,progress:number,active:boolean,running:boolean){
  const t=visualSample(ticks);
  const phase=t/(running?28:42)*Math.PI*2;
  let frame=0,lean=0,bob=0,squash=1;
  switch(state){
    case EntityState.IDLE:frame=Math.floor(t/30)%2;bob=Math.sin(t/60*Math.PI*2)*.9;squash=1+Math.sin(t/60*Math.PI*2)*.009;break;
    case EntityState.WALKING:frame=running?4+Math.floor(t/7.5)%4:[2,3,2,3][Math.floor(t/10)%4];bob=-Math.abs(Math.sin(phase))*2.1;lean=running?.018:0;break;
    case EntityState.ATTACKING_JAB:frame=active?9:progress<.76?8:0;lean=active?.035:0;break;
    case EntityState.ATTACKING_STRAIGHT:frame=active?11:progress<.78?10:0;lean=active?.04:0;break;
    case EntityState.DODGING:frame=progress<.45?12:13;lean=-.035;break;
    case EntityState.HIT:frame=14;lean=Math.sin(t*.8)*.018;break;
    case EntityState.DEAD:frame=t<7.5?14:15;break;
    case EntityState.WINDING_UP:frame=10;lean=-.035;break;
  }
  return {frame,lean,bob,squash};
}
// A KO cel is much wider than an upright pose. Keep the complete fallen body
// inside fixed arenas without altering physics or the fighter's logical x.
export function fitKnockoutX(x:number,size:number,width:number){
  const margin=Math.min(width/2,size/2+4);
  return Math.max(margin,Math.min(width-margin,x));
}
export function drawStoryFighter(ctx:CanvasRenderingContext2D,entity:Entity,kind:Fighter,running=false,showHealth=true,fallback=true,pose?:{progress:number;active:boolean;airborne?:boolean;groundY?:number},renderScale?:number,arenaWidth?:number):boolean{
  const sheet=sheets.get(kind);
  if(!sheet?.complete||!sheet.naturalWidth){if(fallback)entity.draw(ctx);return false;}
  const {frame:cel,bob,lean,squash}=visualPose(entity.state,entity.visualTime,pose?.progress??entity.visualProgress,pose?.active??!!entity.getAttackHitbox(),running);
  const frame=pose?.airborne&&(entity.state===EntityState.IDLE||entity.state===EntityState.WALKING)?6:cel;
  const artScale=Math.min(renderScale??entity.scale,kind==='crab'||kind==='boss1'?1.5:1.65);
  const size=FIGHTERS[kind].size*artScale;
  const drawX=frame===15&&arenaWidth?fitKnockoutX(entity.x,size,arenaWidth):entity.x;
  ctx.save();ctx.translate(drawX,entity.y);
  ctx.fillStyle='rgba(22,17,14,.30)';ctx.beginPath();ctx.ellipse(0,1+(pose?.groundY??entity.y)-entity.y,32*artScale,8*artScale,0,0,Math.PI*2);ctx.fill();
  ctx.scale(entity.facing,1);ctx.translate(0,bob*artScale);ctx.rotate(lean);ctx.scale(1,squash);
  if(entity.state===EntityState.DODGING)ctx.globalAlpha=.82;
  ctx.drawImage(sheet,(frame%4)*SIZE,Math.floor(frame/4)*SIZE,SIZE,SIZE,-size/2,-size*244/256,size,size);
  ctx.restore();
  if(showHealth&&entity.hp<entity.maxHp&&entity.hp>0&&kind!=='hero'){
    const y=entity.y-size*.91,w=Math.min(105,58*artScale);
    ctx.fillStyle='#0f172acc';ctx.fillRect(entity.x-w/2,y,w,6);
    ctx.fillStyle='#fb7185';ctx.fillRect(entity.x-w/2,y,w*entity.hp/entity.maxHp,6);
  }
  return true;
}
