import type {Rect} from '../types';
export const DUEL_FLOOR=520;
export const JUMP_POWER=13.5,GRAVITY=.59;
export type JumpState={height:number;velocity:number};
export const grounded=():JumpState=>({height:0,velocity:0});
export const jump=():JumpState=>({height:0,velocity:JUMP_POWER});
export function advanceJump(s:JumpState):JumpState{
 if(s.height===0&&s.velocity===0)return s;
 const height=s.height+s.velocity;
 return height<=0?grounded():{height,velocity:s.velocity-GRAVITY};
}
export type ArenaProp={x:number;kind:'crate'|'barrel';hp:number;maxHp:number;size:number;broken:number};
export function arenaProps(arena:number):ArenaProp[]{
 const kinds:('crate'|'barrel')[]=arena===2?['barrel','barrel']:arena===3||arena===4?['barrel','crate']:['crate','barrel'];
 return [230,780].map((x,i)=>({x,kind:kinds[i],hp:2,maxHp:2,size:68,broken:0}));
}
export function constrainProp(prop:ArenaProp,oldX:number,newX:number,height:number){
 if(!prop.hp||height>=prop.size+4)return newX;
 const radius=prop.size/2+25;
 if(oldX<=prop.x&&newX>prop.x-radius&&newX>oldX)return Math.max(oldX,prop.x-radius);
 if(oldX>=prop.x&&newX<prop.x+radius&&newX<oldX)return Math.min(oldX,prop.x+radius);
 return newX;
}
export function strikeProp(prop:ArenaProp,attack:Rect,actorHeight:number,heavy:boolean){
 if(!prop.hp||actorHeight>75||attack.x>=prop.x+prop.size/2||attack.x+attack.width<=prop.x-prop.size/2)return false;
 prop.hp=Math.max(0,prop.hp-(heavy?2:1));if(!prop.hp)prop.broken=1;return true;
}
export function drawProp(ctx:CanvasRenderingContext2D,p:ArenaProp,effects:boolean){
 const s=p.size,x=p.x,y=DUEL_FLOOR;
 ctx.save();ctx.translate(x,y);
 if(!p.hp){
  if(p.broken>36||!effects){ctx.restore();return;}
  ctx.globalAlpha=1-p.broken/36;
  for(let i=0;i<7;i++){const t=p.broken;ctx.save();ctx.translate((i-3)*t*1.4,-Math.max(0,Math.sin(t/36*Math.PI)*(25+i*6)));ctx.rotate(i+t*.12);ctx.fillStyle=p.kind==='crate'?'#9f663a':'#828e83';ctx.fillRect(-8,-5,16,10);ctx.restore();}
  ctx.restore();return;
 }
 ctx.fillStyle='#17130b66';ctx.beginPath();ctx.ellipse(0,2,s*.63,10,0,0,Math.PI*2);ctx.fill();
 const grad=ctx.createLinearGradient(-s/2,0,s/2,0);
 if(p.kind==='crate'){
  grad.addColorStop(0,'#56351e');grad.addColorStop(.25,'#bc8650');grad.addColorStop(.8,'#89542e');grad.addColorStop(1,'#56331c');ctx.fillStyle=grad;ctx.fillRect(-s/2,-s,s,s);
  ctx.strokeStyle='#472c20';ctx.lineWidth=3;ctx.strokeRect(-s/2,-s,s,s);
  for(let i=1;i<4;i++){ctx.beginPath();ctx.moveTo(-s/2+i*s/4,-s);ctx.lineTo(-s/2+i*s/4,0);ctx.stroke();}
  ctx.strokeStyle='#d0a066';ctx.lineWidth=8;ctx.strokeRect(-s/2+5,-s+5,s-10,s-10);ctx.beginPath();ctx.moveTo(-s/2+6,-5);ctx.lineTo(s/2-6,-s+5);ctx.stroke();
 }else{
  grad.addColorStop(0,'#2e403d');grad.addColorStop(.3,'#8e9b82');grad.addColorStop(.73,'#5e7268');grad.addColorStop(1,'#263b3c');ctx.fillStyle=grad;ctx.fillRect(-s/2,-s+9,s,s-9);
  ctx.fillStyle='#a7ad8d';ctx.beginPath();ctx.ellipse(0,-s+9,s/2,10,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#34443c';ctx.lineWidth=5;for(const pos of [-s*.68,-s*.24]){ctx.beginPath();ctx.moveTo(-s/2,pos);ctx.lineTo(s/2,pos);ctx.stroke();}
 }
 if(p.hp===1){ctx.strokeStyle='#35251e';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-10,-s+7);ctx.lineTo(4,-s*.65);ctx.lineTo(-7,-s*.42);ctx.lineTo(13,-s*.16);ctx.stroke();}
 ctx.restore();
}
