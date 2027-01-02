import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {SPECIALS,specialFor,beginSpecial,stepSpecial,specialLocked,addEnergy} from '../src/duel/specials.ts';
function run(profile,x,direction,target,interruptAt=-1){
 let cast=beginSpecial(profile,x,direction),hits=0,releases=0;
 for(let i=0;cast&&i<240;i++){const step=stepSpecial(cast,target,i===interruptAt);cast=step.cast;hits+=step.hits;releases+=Number(step.released);}
 assert.equal(cast,null);return {hits,releases};
}
test('three specials have distinct attacks, range, charge, and bounded energy',()=>{
 assert.deepEqual(Object.values(SPECIALS).map(p=>p.kind),['pulse','quake','orbs']);
 assert.equal(specialFor('rival'),undefined);assert.equal(addEnergy(95,20),100);assert.equal(addEnergy(2,-20),0);
 for(const p of [SPECIALS.hero,SPECIALS.boss1]){
  assert.deepEqual(run(p,400,1,500),{hits:1,releases:1});
  assert.deepEqual(run(p,400,1,800),{hits:0,releases:1});
  assert.deepEqual(run(p,400,1,500,4),{hits:0,releases:0});
 }
 assert.deepEqual(run(SPECIALS.crab,800,-1,400),{hits:2,releases:1});
 assert.deepEqual(run(SPECIALS.crab,400,1,800,40),{hits:1,releases:1});
 assert.equal(specialLocked(beginSpecial(SPECIALS.hero,400,1)),true);
});
test('Street Fight special activation, hit, guard, AI and reset use same runtime',async()=>{
 const bundle=await build({stdin:{contents:"export {DuelEngine} from './src/duel/DuelEngine'; export {DEFAULT_DUEL} from './src/duel/roster';",resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,platform:'node',format:'esm'});
 const {DuelEngine,DEFAULT_DUEL}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
 globalThis.window={addEventListener(){},removeEventListener(){}};
 globalThis.document={addEventListener(){},removeEventListener(){},hidden:false};
 globalThis.Image=class{set src(v){this._src=v;}};
 globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
 const create=(player,opponent)=>{
  let stats;const e=new DuelEngine({getContext:()=>({})},s=>stats=s,{...DEFAULT_DUEL,player,opponent});
  for(let i=0;i<100;i++)e.update();
  e.enemy.updateAI=()=>{};e.player.x=400;e.enemy.x=530;
  return {e,stats:()=>stats};
 };
 for(const [player,damage] of [['hero',26],['boss1',32],['crab',28]]){
  const {e,stats}=create(player,'drunk');
  try{
   assert.equal(stats().playerEnergy,100);
   e.setTouchKeys(new Set(['KeyR']));e.update();assert.equal(stats().playerEnergy,0);assert.ok(stats().playerSpecial);
   for(let i=0;i<160;i++)e.update();
   assert.equal(stats().enemyHp,100-damage);assert.equal(stats().playerSpecial,false);
   e.energy[0]=100;for(let i=0;i<10;i++)e.update();assert.equal(stats().playerEnergy,100);
   e.beginRound();assert.equal(stats().playerEnergy,100);assert.equal(stats().enemyHp,100);
  }finally{e.cleanup();}
 }
 const {e,stats}=create('hero','boss1');
 try{
  e.fightTicks=191;e.setTouchKeys(new Set(['KeyE']));e.update();assert.ok(stats().enemySpecial);
  for(let i=0;i<90;i++)e.update();
  assert.equal(stats().hp,92);assert.equal(stats().guard,true);
 }finally{e.cleanup();}
 const unsupported=create('drunk','rival');
 try{unsupported.e.setTouchKeys(new Set(['KeyR']));unsupported.e.update();assert.equal(unsupported.stats().playerSpecial,false);assert.equal(unsupported.stats().playerEnergy,0);}finally{unsupported.e.cleanup();}
});
