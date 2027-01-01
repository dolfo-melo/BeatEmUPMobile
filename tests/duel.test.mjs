import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {build} from 'esbuild';
const moduleFrom=async(entry)=>{
  const b=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,platform:'node',format:'esm'});
  return import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
};
test('new atlases and seven original one-shot effects are packaged',()=>{
  for(const name of ['hero','drunk']){
    const p=`public/story/fighters/${name}.webp`;
    const bytes=readFileSync(p);assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.ok(statSync(p).size<300000);
  }
  for(const name of ['jab','heavy','whoosh','dodge','step','ko','ready'])assert.equal(readFileSync(`public/story/sfx/${name}.ogg`).toString('ascii',0,4),'OggS');
});
test('new cel selection aligns contact frames, recoil and collapse to original states',async()=>{
  const {storyFrame,EntityState}=await moduleFrom("export {storyFrame} from './src/story/StoryFighterArt'; export {EntityState} from './src/types';");
  assert.equal(storyFrame(EntityState.ATTACKING_JAB,6),9);
  assert.equal(storyFrame(EntityState.ATTACKING_STRAIGHT,8),11);
  assert.equal(storyFrame(EntityState.HIT,3),14);
  assert.equal(storyFrame(EntityState.DEAD,4),15);
  assert.equal(storyFrame(EntityState.WALKING,5,true),5);
  assert.equal(storyFrame(EntityState.WALKING,10,false),3);
});
test('short directional dodge does not repeat when held; drunk winds up before attacking',async()=>{
  const {StoryPlayer,DrunkOpponent,EntityState}=await moduleFrom("export {StoryPlayer} from './src/story/StoryPlayer'; export {DrunkOpponent} from './src/story/DrunkOpponent'; export {EntityState} from './src/types';");
  globalThis.Image=class{set src(v){this._src=v;}};
  const q=new StoryPlayer(400,460);
  for(let i=0;i<70;i++){q.handleInput(new Set(['KeyL']),()=>{});q.update();}
  assert.ok(q.x>=240&&q.x<=270);assert.equal(q.state,EntityState.IDLE);assert.ok(q.invincibleTimer<=0);
  const v=new StoryPlayer(400,460);v.handleInput(new Set(['KeyL','KeyW']),()=>{});v.update();
  for(let i=0;i<8;i++){v.handleInput(new Set(['KeyL']),()=>{});v.update();}
  assert.equal(v.x,400);assert.ok(v.y<390);
  const target=new StoryPlayer(400,460),drunk=new DrunkOpponent(455,460,target);
  let windupFrames=0,attacked=false;
  for(let i=0;i<150;i++){
    drunk.updateAI();drunk.update();
    if(drunk.state===EntityState.WINDING_UP)windupFrames++;
    if(drunk.state===EntityState.ATTACKING_JAB||drunk.state===EntityState.ATTACKING_STRAIGHT){attacked=true;break;}
  }
  assert.ok(attacked&&windupFrames>=29);
});

test('round rules resolve knockout and timeout, but keep active rounds running',async()=>{
  const {resolveRound}=await moduleFrom("export {resolveRound} from './src/duel/rules';");
  assert.equal(resolveRound(100,50,1),null);
  assert.equal(resolveRound(50,0,12),'player');
  assert.equal(resolveRound(0,50,12),'enemy');
  assert.equal(resolveRound(100,80,0),'player');
  assert.equal(resolveRound(40,40,0),'draw');
});
test('standalone duel plays two winning rounds with actual controls and resets health between them',async()=>{
  const {DuelEngine}=await moduleFrom("export {DuelEngine} from './src/duel/DuelEngine';");
  globalThis.window={addEventListener(){},removeEventListener(){}};
  globalThis.document={addEventListener(){},removeEventListener(){},hidden:false};
  globalThis.Image=class{set src(v){this._src=v;}};
  globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
  let stats;
  const engine=new DuelEngine({getContext:()=>({})},s=>stats=s);
  try{
    assert.equal(stats.phase,'intro');assert.equal(stats.timer,60);
    engine.pause();for(let i=0;i<120;i++)engine.update();assert.equal(stats.phase,'intro');engine.togglePause();
    let sawSecond=false;
    for(let i=0;i<15000&&stats.phase!=='matchEnd';i++){
      if(stats.round===2&&stats.phase==='intro'){sawSecond=true;assert.equal(stats.hp,100);assert.equal(stats.enemyHp,100);}
      const dx=engine.enemy.x-engine.player.x;
      const keys=stats.phase==='fight'?(Math.abs(dx)>76?[dx>0?'KeyD':'KeyA']:['KeyK']):[];
      engine.setTouchKeys(new Set(keys));engine.update();
    }
    assert.equal(stats.phase,'matchEnd');assert.equal(stats.playerWins,2);assert.ok(sawSecond);
  }finally{engine.cleanup();}
});
