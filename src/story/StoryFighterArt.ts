import {Entity} from '../game/Entity';
import {EntityState} from '../types';

type Fighter='hero'|'drunk';
const SIZE=256;
const sheets=new Map<Fighter,HTMLImageElement>();
export function preloadStoryArt(){
  for(const kind of ['hero','drunk'] as const){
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
// Only story rendering uses this atlas. It never changes legacy animation timing or hitboxes.
export function drawStoryFighter(ctx:CanvasRenderingContext2D,entity:Entity,kind:Fighter,running=false,showHealth=true){
  const sheet=sheets.get(kind);
  if(!sheet?.complete||!sheet.naturalWidth){entity.draw(ctx);return;}
  const frame=storyFrame(entity.state,entity.currentFrame,running);
  const size=(kind==='hero'?202:198)*entity.scale;
  ctx.save();ctx.translate(entity.x,entity.y);
  // Contact shadow is independent of sprite cel, so every pose stays grounded.
  ctx.fillStyle='rgba(22,17,14,.30)';ctx.beginPath();ctx.ellipse(0,1,32*entity.scale,8*entity.scale,0,0,Math.PI*2);ctx.fill();
  ctx.scale(entity.facing,1);
  if(entity.state===EntityState.HIT)ctx.translate(Math.sin(entity.currentFrame*2)*2,0);
  if(entity.state===EntityState.DODGING)ctx.globalAlpha=.82;
  ctx.drawImage(sheet,(frame%4)*SIZE,Math.floor(frame/4)*SIZE,SIZE,SIZE,-size/2,-size*244/256,size,size);
  ctx.restore();
  if(showHealth&&entity.hp<entity.maxHp&&entity.hp>0&&kind==='drunk'){
    ctx.fillStyle='#0f172acc';ctx.fillRect(entity.x-29,entity.y-181,58,6);
    ctx.fillStyle='#fb7185';ctx.fillRect(entity.x-29,entity.y-181,58*entity.hp/entity.maxHp,6);
  }
}
