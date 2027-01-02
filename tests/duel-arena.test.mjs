import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {arenaProps,advanceJump,jump,grounded,constrainProp,strikeProp} from '../src/duel/arenaInteraction.ts';
import {SPECIALS,beginSpecial,stepSpecial} from '../src/duel/specials.ts';

test('jump has controlled arc; obstacles stop movement on the ground but can be vaulted or destroyed',()=>{
 let state=jump(),peak=0,frames=0;
 do{state=advanceJump(state);peak=Math.max(peak,state.height);frames++;}while(state.height>0&&frames<120);
 assert.ok(peak>145&&peak<170);assert.ok(frames>=40&&frames<55);assert.deepEqual(state,grounded());
 for(let i=0;i<6;i++){
  const [p,q]=arenaProps(i);assert.ok(p.x<q.x&&p.hp===2&&q.hp===2);
  assert.equal(constrainProp(p,100,180,0),p.x-p.size/2-25);
  assert.equal(constrainProp(p,100,180,100),180);
  assert.equal(strikeProp(p,{x:p.x-40,y:300,width:80,height:50},100,true),false);
  assert.equal(strikeProp(p,{x:p.x-40,y:300,width:80,height:50},0,false),true);assert.equal(p.hp,1);
  assert.equal(strikeProp(p,{x:p.x-40,y:300,width:80,height:50},0,false),true);assert.equal(p.hp,0);
  assert.equal(constrainProp(p,100,180,0),180);
 }
});
test('airborne fighters can avoid floor attacks and low projectiles; landing restores vulnerability',()=>{
 for(const p of Object.values(SPECIALS)){
  let cast=beginSpecial(p,400,1),hits=0;
  for(let i=0;cast&&i<240;i++){const s=stepSpecial(cast,500,false,155);cast=s.cast;hits+=s.hits;}
  assert.equal(hits,0);
 }
 let cast=beginSpecial(SPECIALS.boss1,400,1),hits=0;
 for(let i=0;cast&&i<100;i++){const s=stepSpecial(cast,500,false,i<50?140:0);cast=s.cast;hits+=s.hits;}
 assert.equal(hits,1);
});
const bundle=await build({stdin:{contents:"export {DuelEngine} from './src/duel/DuelEngine'; export {DEFAULT_DUEL} from './src/duel/roster';",resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,platform:'node',format:'esm'});
const {DuelEngine,DEFAULT_DUEL}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
globalThis.window={addEventListener(){},removeEventListener(){}};globalThis.document={addEventListener(){},removeEventListener(){},hidden:false};globalThis.Image=class{set src(v){this._src=v;}};
globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
function create(config={}){
 let stats;const e=new DuelEngine({getContext:()=>({})},s=>stats=s,{...DEFAULT_DUEL,winTarget:1,...config});
 for(let i=0;i<100;i++)e.update();return {e,stats:()=>stats};
}
test('touch jump is edge-triggered, supports directional attacks, lands, and can be repeated only after release',()=>{
 const {e}=create();
 try{
  e.enemy.updateAI=()=>{};e.enemy.x=800;e.player.x=300;
  e.setTouchKeys(new Set(['Space','KeyD']));
  let peak=0;for(let i=0;i<100;i++){e.update();peak=Math.max(peak,e.jumps[0].height);}
  assert.ok(peak>145);assert.equal(e.player.y,520);assert.equal(e.jumps[0].height,0);
  e.setTouchKeys(new Set());e.update();e.setTouchKeys(new Set(['Space','KeyA','KeyJ']));e.update();
  assert.ok(e.jumps[0].height>0);assert.equal(e.player.state,'ATTACKING_JAB');assert.equal(e.player.facing,-1);
 }finally{e.cleanup();}
});
test('both fighters can break props and props respawn on the next round',()=>{
 const {e}=create();
 try{
  e.enemy.updateAI=()=>{};e.enemy.x=690;e.player.x=e.props[0].x+65;
  const prop=e.props[0];e.setTouchKeys(new Set(['KeyA','KeyJ']));
  for(let i=0;i<18;i++)e.update();assert.equal(prop.hp,1);
  e.setTouchKeys(new Set());for(let i=0;i<40;i++)e.update();
  e.setTouchKeys(new Set(['KeyA','KeyK']));for(let i=0;i<20;i++)e.update();assert.equal(prop.hp,0);
  // CPU's attack hitbox uses the same destruction path.
  e.enemy.x=e.props[1].x-65;e.enemy.facing=1;e.enemy.setState('ATTACKING_STRAIGHT');for(let i=0;i<16;i++)e.update();assert.equal(e.props[1].hp,0);
  e.beginRound();assert.equal(e.props[0].hp,2);assert.equal(e.props[1].hp,2);
 }finally{e.cleanup();}
});
test('difficulty progression punishes blind heavy-attack spam, with hard rivals winning against it',()=>{
 for(const opponent of ['drunk','rival','boss1','crab']){
  const results=[];
  for(const difficulty of ['easy','normal','hard']){
   const {e,stats}=create({difficulty,opponent});let defended=0;
   try{
    for(let i=0;i<3700&&stats().phase==='fight';i++){
     const dx=e.enemy.x-e.player.x;e.setTouchKeys(new Set(Math.abs(dx)>76?[dx>0?'KeyD':'KeyA']:['KeyK']));e.update();
     if(e.enemy.guarding||e.enemy.state==='DODGING')defended++;
    }
    results.push({winner:stats().winner,hp:stats().hp,defended});
   }finally{e.cleanup();}
  }
  assert.equal(results[0].winner,'player');assert.ok(results[1].hp<results[0].hp);assert.equal(results[2].winner,'enemy');assert.ok(results[2].defended>0);
 }
});
test('hard mode remains beatable using defense until a visible recovery window',()=>{
 for(const opponent of ['drunk','rival','boss1','crab']){
  const {e,stats}=create({difficulty:'hard',opponent});let previous='IDLE',window=0;
  try{
   for(let i=0;i<3700&&stats().phase==='fight';i++){
    const dx=e.enemy.x-e.player.x,st=e.enemy.state;
    if(previous.startsWith('ATTACKING')&&!st.startsWith('ATTACKING'))window=12;
    previous=st;
    const keys=Math.abs(dx)>85?[dx>0?'KeyD':'KeyA']:window>0&&!e.enemy.guarding?['KeyK']:['KeyE'];
    if(window>0)window--;e.setTouchKeys(new Set(keys));e.update();
   }
   assert.equal(stats().winner,'player');assert.ok(stats().hp>0);
  }finally{e.cleanup();}
 }
});
