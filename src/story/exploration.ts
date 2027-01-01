export const WORLD_WIDTH=1836;
export const VIEW_WIDTH=1088;
export const GROUND=455;
export const KIOSK_X=1280;
export const EXIT_X=1725;
export const CHECKPOINT_KEY='sunset-story-v07';
export type Checkpoint='orla'|'kiosk'|'departure'|'barra'|'mangue'|'sighting'|'complete';
export const CHECKPOINTS:Checkpoint[]=['orla','kiosk','departure','barra','mangue','sighting','complete'];
export function readCheckpoint(storage:Pick<Storage,'getItem'>):Checkpoint|null{
  try{const value=storage.getItem(CHECKPOINT_KEY);return CHECKPOINTS.includes(value as Checkpoint)?value as Checkpoint:null;}catch{return null;}
}
export function saveCheckpoint(storage:Pick<Storage,'setItem'>,value:Checkpoint){try{storage.setItem(CHECKPOINT_KEY,value);}catch{/* private mode */}}
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
export const cameraFor=(x:number,width=WORLD_WIDTH)=>clamp(x-VIEW_WIDTH*.48,0,Math.max(0,width-VIEW_WIDTH));
export const near=(x:number,y:number,target:number)=>Math.abs(x-target)<105&&Math.abs(y-GROUND)<45;
export const WALK_SPEED=175,ACCEL=950,DECEL=1250,JUMP_SPEED=450,GRAVITY=1450;
export type WalkState={x:number;y:number;vx:number;vy:number;grounded:boolean;facing:1|-1};
export type Platform={left:number;right:number;y:number};
export type Stage='orla'|'travel'|'barra'|'mangue';
export const STAGES={
 orla:{width:WORLD_WIDTH,goal:EXIT_X,platforms:[] as Platform[]},
 travel:{width:2800,goal:2650,platforms:[{left:760,right:930,y:GROUND-42},{left:1460,right:1650,y:GROUND-54},{left:2130,right:2280,y:GROUND-42}]},
 barra:{width:1530,goal:1110,platforms:[] as Platform[]},
 mangue:{width:2440,goal:2300,platforms:[] as Platform[]},
};
export const chapterScene=(c:Checkpoint)=>c==='departure'?'travel':c==='barra'?'barra':c==='mangue'?'mangue':c==='sighting'?'sighting':c==='complete'?'end':'explore';
export function spawn(checkpoint:Checkpoint):WalkState{return {x:checkpoint==='kiosk'?KIOSK_X-90:130,y:GROUND,vx:0,vy:0,grounded:true,facing:1};}
export function walkStep(s:WalkState,keys:ReadonlySet<string>,jump:boolean,dt:number,stage:Stage='orla'):WalkState{
  dt=clamp(dt,0,.05);
  const direction=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
  const target=direction*WALK_SPEED,change=(direction?ACCEL:DECEL)*dt;
  let vx=s.vx+clamp(target-s.vx,-change,change);
  if(Math.abs(vx)<.01)vx=0;
  let x=clamp(s.x+vx*dt,45,STAGES[stage].width-45);
  if(x===45||x===STAGES[stage].width-45)vx=0;
  let vy=s.vy,y=s.y,grounded=s.grounded;
  if(jump&&s.grounded){vy=-JUMP_SPEED;grounded=false;}
  // Low one-way ledges require a deliberate jump; their sides stop walking through.
  for(const p of STAGES[stage].platforms){
    if(s.y>p.y+4&&y>p.y+4&&x>=p.left-18&&x<=p.right+18){
      if(s.x<=p.left-18){x=p.left-18;vx=0;}else if(s.x>=p.right+18){x=p.right+18;vx=0;}
    }
  }
  vy+=GRAVITY*dt;y+=vy*dt;grounded=false;
  const floors=[...STAGES[stage].platforms.filter(b=>x>=b.left-18&&x<=b.right+18).map(b=>b.y),GROUND].sort((a,b)=>a-b);
  if(vy>=0){const floor=floors.find(f=>s.y<=f+.1&&y>=f);if(floor!==undefined){y=floor;vy=0;grounded=true;}}
  return {x,y,vx,vy,grounded,facing:direction===0?s.facing:direction>0?1:-1};
}
export type MangueEnemy={x:number;hp:number;wind:number;cooldown:number;hit:number};
export type MangueState={hp:number;enemies:MangueEnemy[];attack:number;attackKind:'jab'|'strong';dodge:number;dodgeHeld:boolean;hurt:number};
export const initialMangue=():MangueState=>({hp:100,enemies:[650,1130,1660,2040].map(x=>({x,hp:42,wind:0,cooldown:.4,hit:0})),attack:0,attackKind:'jab',dodge:0,dodgeHeld:false,hurt:0});
export function mangueStep(s:MangueState,player:WalkState,keys:ReadonlySet<string>,dt:number):MangueState{
 dt=clamp(dt,0,.05);
 let attack=Math.max(0,s.attack-dt),dodge=Math.max(0,s.dodge-dt),hurt=Math.max(0,s.hurt-dt),hp=s.hp,attackKind=s.attackKind;
 const start=attack===0&&(keys.has('KeyJ')||keys.has('KeyK'))&&hp>0&&dodge===0;
 if(start){attackKind=keys.has('KeyK')?'strong':'jab';attack=attackKind==='strong'?.55:.32;}
 const dodgeHeld=keys.has('KeyL');if(dodgeHeld&&!s.dodgeHeld&&dodge===0&&attack===0)dodge=.45;
 const enemies=s.enemies.map(e=>{
   if(e.hp<=0)return e;
   let {x,wind,cooldown,hit}=e,health=e.hp;hit=Math.max(0,hit-dt);cooldown=Math.max(0,cooldown-dt);
   const dx=player.x-x,dist=Math.abs(dx),facing=(x-player.x)*player.facing>=-10;
   if(start&&dist<(attackKind==='strong'?112:82)&&facing&&player.y>GROUND-55){health=Math.max(0,health-(attackKind==='strong'?24:13));hit=.25;x=clamp(x+player.facing*32,55,STAGES.mangue.width-55);wind=0;cooldown=.65;}
   if(health>0&&hit===0&&hp>0){
     if(wind>0){wind=Math.max(0,wind-dt);if(wind===0){if(dist<77&&player.y>GROUND-45&&dodge===0&&hurt===0){hp=Math.max(0,hp-12);hurt=.65;}cooldown=.85;}}
     else if(dist<78&&cooldown===0)wind=.5;
     else if(dist>65&&dist<460)x+=Math.sign(dx)*62*dt;
   }
   return {x,hp:health,wind,cooldown,hit};
 });
 return {hp,enemies,attack,attackKind,dodge,dodgeHeld,hurt};
}
export const clearedMangue=(s:MangueState)=>s.enemies.every(e=>e.hp<=0);
