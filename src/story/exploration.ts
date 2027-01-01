export const WORLD_WIDTH=1836;
export const VIEW_WIDTH=1088;
export const GROUND=455;
export const KIOSK_X=1280;
export const EXIT_X=1725;
export const CHECKPOINT_KEY='sunset-story-v07';
export type Checkpoint='orla'|'kiosk'|'departure';
export const CHECKPOINTS:Checkpoint[]=['orla','kiosk','departure'];
export function readCheckpoint(storage:Pick<Storage,'getItem'>):Checkpoint|null{
  try{const value=storage.getItem(CHECKPOINT_KEY);return CHECKPOINTS.includes(value as Checkpoint)?value as Checkpoint:null;}catch{return null;}
}
export function saveCheckpoint(storage:Pick<Storage,'setItem'>,value:Checkpoint){try{storage.setItem(CHECKPOINT_KEY,value);}catch{/* private mode */}}
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
export const cameraFor=(x:number)=>clamp(x-VIEW_WIDTH*.48,0,WORLD_WIDTH-VIEW_WIDTH);
export const near=(x:number,y:number,target:number)=>Math.abs(x-target)<105&&Math.abs(y-GROUND)<45;
export type WalkState={x:number;y:number;vy:number;grounded:boolean;facing:1|-1};
export const BENCHES=[{left:100,right:275,y:306},{left:480,right:640,y:306},{left:845,right:1005,y:306}];
export function spawn(checkpoint:Checkpoint):WalkState{return {x:checkpoint==='orla'?130:checkpoint==='kiosk'?KIOSK_X-90:EXIT_X-90,y:GROUND,vy:0,grounded:true,facing:1};}
export function walkStep(s:WalkState,keys:ReadonlySet<string>,jump:boolean,dt:number):WalkState{
  dt=clamp(dt,0,.05);
  const direction=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
  const x=clamp(s.x+direction*300*dt,45,WORLD_WIDTH-45);
  let vy=s.vy,y=s.y,grounded=false;
  if(jump&&s.grounded)vy=-790;
  vy+=1600*dt;y+=vy*dt;
  const floors=[...BENCHES.filter(b=>x>=b.left&&x<=b.right).map(b=>b.y),GROUND].sort((a,b)=>a-b);
  if(vy>=0){const floor=floors.find(f=>s.y<=f+.1&&y>=f);if(floor!==undefined){y=floor;vy=0;grounded=true;}}
  return {x,y,vy,grounded,facing:direction===0?s.facing:direction>0?1:-1};
}
