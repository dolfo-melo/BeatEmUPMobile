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
export const WALK_SPEED=195,ACCEL=2400,DECEL=2900,JUMP_SPEED=450,GRAVITY=1450;
export type WalkState={x:number;y:number;vx:number;vy:number;grounded:boolean;facing:1|-1};
export type Platform={left:number;right:number;y:number};
export type Stage='orla'|'travel'|'barra'|'mangue';
export const STAGES={
 orla:{width:WORLD_WIDTH,goal:EXIT_X,platforms:[] as Platform[]},
 travel:{width:1088,goal:850,platforms:[] as Platform[]},
 barra:{width:1530,goal:1110,platforms:[] as Platform[]},
 mangue:{width:2440,goal:2300,platforms:[] as Platform[]},
};
export const chapterScene=(c:Checkpoint)=>c==='departure'?'travel':c==='barra'?'barra':c==='mangue'?'mangue':c==='sighting'?'sighting':c==='complete'?'end':'explore';
export function spawn(checkpoint:Checkpoint):WalkState{return {x:checkpoint==='kiosk'?KIOSK_X-90:checkpoint==='departure'?400:130,y:GROUND,vx:0,vy:0,grounded:true,facing:1};}
export function moveDirection(keys:ReadonlySet<string>,axis=0){
 const keyboard=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
 return keyboard||clamp(axis,-1,1);
}
export type MovementOptions={axis?:number;dodge?:number;dodgeDir?:number;hurt?:number;recoil?:number;attack?:number;attackKind?:'jab'|'strong'};
export function walkStep(s:WalkState,keys:ReadonlySet<string>,jump:boolean,dt:number,stage:Stage='orla',motion:MovementOptions={}):WalkState{
  dt=clamp(dt,0,.05);
  const direction=moveDirection(keys,motion.axis), dodging=!!motion.dodge, hurt=!!motion.hurt;
  const target=dodging?(motion.dodgeDir||-s.facing)*350:hurt?(motion.recoil||0)*160:direction*WALK_SPEED*(motion.attack?(motion.attackKind==='strong'?.72:.9):1);
  const change=(dodging?6500:hurt?4400:direction?ACCEL:DECEL)*dt;
  let vx=s.vx+clamp(target-s.vx,-change,change);
  if(Math.abs(vx)<.01)vx=0;
  const left=stage==='travel'?175:45,right=stage==='travel'?910:STAGES[stage].width-45;
  let x=clamp(s.x+vx*dt,left,right);
  if(x===left||x===right)vx=0;
  let vy=s.vy,y=s.y,grounded=s.grounded;
  if(jump&&s.grounded&&!dodging&&!hurt){vy=-JUMP_SPEED;grounded=false;}
  // Low one-way ledges require a deliberate jump; their sides stop walking through.
  for(const p of STAGES[stage].platforms){
    if(s.y>p.y+4&&y>p.y+4&&x>=p.left-18&&x<=p.right+18){
      if(s.x<=p.left-18){x=p.left-18;vx=0;}else if(s.x>=p.right+18){x=p.right+18;vx=0;}
    }
  }
  vy+=GRAVITY*dt;y+=vy*dt;grounded=false;
  const floors=[...STAGES[stage].platforms.filter(b=>x>=b.left-18&&x<=b.right+18).map(b=>b.y),GROUND].sort((a,b)=>a-b);
  if(vy>=0){const floor=floors.find(f=>s.y<=f+.1&&y>=f);if(floor!==undefined){y=floor;vy=0;grounded=true;}}
  return {x,y,vx,vy,grounded,facing:direction===0||dodging||hurt?s.facing:direction>0?1:-1};
}
export type EnemyKind='scout'|'brute';
export const ENEMY_STATS={
 scout:{hp:44,speed:132,damage:9,wind:.34,reach:82,rest:.58},
 brute:{hp:64,speed:91,damage:16,wind:.53,reach:100,rest:.90},
} as const;
export type MangueEnemy={x:number;home:number;vx:number;facing:1|-1;kind:EnemyKind;hp:number;wind:number;cooldown:number;hit:number;strike:number;strikeHit:boolean;patrol:1|-1};
export type CombatEvent={type:'swing'|'dodge'|'hit'|'defeat';enemy?:number;hero:boolean;heavy?:boolean;damage?:number;counter?:boolean};
export type MangueState={hp:number;enemies:MangueEnemy[];attack:number;attackKind:'jab'|'strong';attackHit:boolean;dodge:number;dodgeDir:1|-1;dodgeHeld:boolean;dodgeCooldown:number;hurt:number;invuln:number;recoil:1|-1;buffer:'jab'|'strong'|'dodge'|null;bufferTime:number;heldJ:boolean;heldK:boolean;events:CombatEvent[]};
// Soft aim only on a new neutral-stick strike. Directional input remains authoritative.
export function faceForAttack(player:WalkState,battle:MangueState,keys:ReadonlySet<string>,axis:number,dt:number):WalkState{
 if(moveDirection(keys,axis)!==0||battle.attack>dt||battle.hurt>dt||battle.dodge>dt||keys.has('KeyL')||battle.buffer==='dodge'||!(keys.has('KeyJ')||keys.has('KeyK')||battle.buffer==='jab'||battle.buffer==='strong'))return player;
 const closest=battle.enemies.filter(e=>e.hp>0&&Math.abs(e.x-player.x)<135).sort((a,b)=>Math.abs(a.x-player.x)-Math.abs(b.x-player.x))[0];
 return closest?{...player,facing:closest.x>=player.x?1:-1}:player;
}
export const ATTACK_TIME={jab:.28,strong:.48};
export const ATTACK_CONTACT={jab:.09,strong:.19};
export const DODGE_TIME=.28;
export const STRIKE_TIME=.26;
const makeEnemy=(x:number,i:number):MangueEnemy=>({x,home:x,vx:0,facing:-1,kind:i%2===0?'scout':'brute',hp:i%2===0?ENEMY_STATS.scout.hp:ENEMY_STATS.brute.hp,wind:0,cooldown:.25+i*.12,hit:0,strike:0,strikeHit:false,patrol:i%2===0?1:-1});
export const initialMangue=():MangueState=>({hp:100,enemies:[650,1130,1660,2040].map(makeEnemy),attack:0,attackKind:'jab',attackHit:false,dodge:0,dodgeDir:-1,dodgeHeld:false,dodgeCooldown:0,hurt:0,invuln:0,recoil:-1,buffer:null,bufferTime:0,heldJ:false,heldK:false,events:[]});
export const emptyCombat=():MangueState=>({...initialMangue(),enemies:[]});
export function attackPose(s:MangueState){
 const duration=ATTACK_TIME[s.attackKind],elapsed=duration-s.attack;
 return {progress:clamp(elapsed/duration,0,1),active:s.attack>0&&elapsed>=ATTACK_CONTACT[s.attackKind]&&elapsed<ATTACK_CONTACT[s.attackKind]+.10};
}
export function mangueStep(s:MangueState,player:WalkState,keys:ReadonlySet<string>,dt:number,stage:Stage='mangue',axis=0):MangueState{
 dt=clamp(dt,0,.05);
 const dec=(v:number)=>Math.max(0,v-dt);
 const events:CombatEvent[]=[];
 let attack=dec(s.attack),dodge=dec(s.dodge),hurt=dec(s.hurt),invuln=dec(s.invuln),dodgeCooldown=dec(s.dodgeCooldown),hp=s.hp,attackKind=s.attackKind,attackHit=s.attackHit,dodgeDir=s.dodgeDir,recoil=s.recoil;
 let bufferTime=dec(s.bufferTime),buffer=bufferTime?s.buffer:null;
 const heldJ=keys.has('KeyJ'),heldK=keys.has('KeyK'),dodgeHeld=keys.has('KeyL');
 if(heldJ&&!s.heldJ){buffer='jab';bufferTime=.20;}
 if(heldK&&!s.heldK){buffer='strong';bufferTime=.20;}
 if(dodgeHeld&&!s.dodgeHeld){buffer='dodge';bufferTime=.20;}
 // Cancel recovery (not wind-up) into dodge, then permit the next buffered attack.
 if(hp>0&&hurt===0&&dodge===0&&dodgeCooldown===0&&buffer==='dodge'&&player.grounded&&(attack===0||attackHit)){
   dodge=DODGE_TIME;dodgeCooldown=.55;dodgeDir=(Math.sign(moveDirection(keys,axis))||-player.facing) as 1|-1;attack=0;buffer=null;bufferTime=0;events.push({type:'dodge',hero:true});
 }
 const requested=buffer==='jab'||buffer==='strong'?buffer:heldK?'strong':heldJ?'jab':null;
 if(hp>0&&hurt===0&&dodge===0&&attack===0&&requested){attackKind=requested;attack=ATTACK_TIME[attackKind];attackHit=false;buffer=null;bufferTime=0;events.push({type:'swing',hero:true,heavy:attackKind==='strong'});}
 const hitNow=attack>0&&!attackHit&&ATTACK_TIME[attackKind]-attack>=ATTACK_CONTACT[attackKind];
 if(hitNow)attackHit=true;
 const min=stage==='travel'?180:55,max=stage==='travel'?907:STAGES[stage].width-55;
 // One attacker at a time; the other approaches or patrols instead of piling into the same spot.
 let occupied=s.enemies.some(e=>e.hp>0&&(e.wind>0||e.strike>0));
 const enemies=s.enemies.map((e,i)=>{
   if(e.hp<=0)return e;
   const stats=ENEMY_STATS[e.kind];
   let {x,vx,facing,patrol,strikeHit}=e,wind=dec(e.wind),cooldown=dec(e.cooldown),hit=dec(e.hit),strike=dec(e.strike),health=e.hp;
   const dx=player.x-x,dist=Math.abs(dx),toward=(dx>=0?1:-1) as 1|-1;
   if(hitNow&&dist<(attackKind==='strong'?114:86)&&(x-player.x)*player.facing>=-12&&player.y>GROUND-56){
     const damage=attackKind==='strong'?25:13;health=Math.max(0,health-damage);events.push({type:'hit',hero:true,enemy:i,damage:e.hp-health,heavy:attackKind==='strong',counter:e.wind>0});
     hit=attackKind==='strong'?.22:.12;vx=player.facing*(attackKind==='strong'?165:105);wind=0;strike=0;cooldown=Math.max(cooldown,.28);
     if(health===0)events.push({type:'defeat',hero:true,enemy:i});
   }
   if(health>0){
     let target=0;
     if(hit>0)target=vx*.65;
     else if(e.wind>0&&e.hit===0){
       if(wind===0){strike=STRIKE_TIME;strikeHit=false;events.push({type:'swing',hero:false,enemy:i,heavy:e.kind==='brute'});}
     }else if(e.strike>0){
       if(strike>STRIKE_TIME-.13)target=facing*(e.kind==='brute'?175:215);
       if(!strikeHit&&strike<=STRIKE_TIME-.12){
         strikeHit=true;
         if(Math.abs(player.x-x)<stats.reach&&(player.x-x)*facing>=-10&&player.y>GROUND-44&&dodge===0&&invuln===0&&hp>0){
           const damage=Math.min(hp,stats.damage);hp-=damage;hurt=.18;invuln=.48;recoil=facing;attack=0;buffer=null;bufferTime=0;events.push({type:'hit',hero:false,enemy:i,damage,heavy:e.kind==='brute'});if(hp===0)events.push({type:'defeat',hero:false,enemy:i});
         }
       }
       if(strike===0)cooldown=stats.rest;
     }else if(hp>0){
       const engaged=stage==='travel'||dist<470;
       if(engaged){
         facing=toward;
         const ally=s.enemies.some((other,j)=>j!==i&&other.hp>0&&Math.abs(other.x-x)<48&&Math.sign(other.x-x)===toward);
         if(!occupied&&cooldown===0&&dist<=stats.reach-10&&dist>=24&&player.y>GROUND-55){wind=stats.wind;occupied=true;}
         else if(ally)target=-toward*stats.speed*.48;
         else if(dist>stats.reach-18)target=toward*stats.speed;
         else if(dist<42)target=-toward*stats.speed*.65;
       }else{
         if(x>=Math.min(max,e.home+95))patrol=-1;if(x<=Math.max(min,e.home-95))patrol=1;
         target=patrol*stats.speed*.36;facing=patrol;
       }
     }
     vx+=clamp(target-vx,-850*dt,850*dt);x=clamp(x+vx*dt,min,max);if(x===min||x===max)vx=0;
   }else vx=0;
   return {...e,x,vx,facing,patrol,hp:health,wind,cooldown,hit,strike,strikeHit};
 });
 return {hp,enemies,attack,attackKind,attackHit,dodge,dodgeDir,dodgeHeld,dodgeCooldown,hurt,invuln,recoil,buffer,bufferTime,heldJ,heldK,events};
}
export const clearedMangue=(s:MangueState)=>s.enemies.every(e=>e.hp<=0);
export const RIVER_LENGTH=2600;
export const RIVER_WAVES=[{at:420,positions:[820,900]},{at:1450,positions:[190,880]}] as const;
export type RiverState={distance:number;wave:number;battle:MangueState};
export const initialRiver=():RiverState=>({distance:0,wave:0,battle:emptyCombat()});
export function riverStep(r:RiverState,player:WalkState,keys:ReadonlySet<string>,dt:number,axis=0):RiverState{
 dt=clamp(dt,0,.05);
 let distance=r.distance,wave=r.wave,battle=mangueStep(r.battle,player,keys,dt,'travel',axis);
 if(clearedMangue(battle)&&battle.hp>0){
   distance=Math.min(RIVER_LENGTH,distance+170*dt);
   const next=RIVER_WAVES[wave];
   if(next&&distance>=next.at){battle={...battle,enemies:[...battle.enemies,...next.positions.map((x,i)=>makeEnemy(x,wave*2+i))]};wave++;}
 }
 return {distance,wave,battle};
}
export const riverArrived=(r:RiverState)=>r.distance>=RIVER_LENGTH&&r.wave===RIVER_WAVES.length&&clearedMangue(r.battle)&&r.battle.hp>0;
