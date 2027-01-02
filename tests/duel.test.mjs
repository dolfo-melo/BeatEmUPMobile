import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {build} from 'esbuild';
const moduleFrom=async(entry)=>{
  const b=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,platform:'node',format:'esm'});
  return import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
};
test('new atlases and seven original one-shot effects are packaged',()=>{
  for(const name of ['hero','drunk','rival','boss1','crab']){
    const p=`public/story/fighters/${name}.webp`;
    const bytes=readFileSync(p);assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.ok(statSync(p).size<320000);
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

test('animation clock samples exactly 24 steps per 60 simulation ticks and retains strike contact',async()=>{
  const {visualSample,visualPose,EntityState}=await moduleFrom("export {visualSample,visualPose} from './src/story/StoryFighterArt'; export {EntityState} from './src/types';");
  assert.equal(new Set(Array.from({length:60},(_,i)=>visualSample(i))).size,24);
  assert.equal(visualPose(EntityState.ATTACKING_JAB,10,.4,true,false).frame,9);
  assert.equal(visualPose(EntityState.ATTACKING_STRAIGHT,12,.5,true,false).frame,11);
  assert.equal(visualPose(EntityState.DEAD,30,1,false,false).frame,15);
});
test('roster has the original four foes, selectable arenas and configurable single round',async()=>{
  const {DuelEngine,DEFAULT_DUEL,FIGHTERS,ARENAS}=await moduleFrom("export {DuelEngine} from './src/duel/DuelEngine'; export {DEFAULT_DUEL,FIGHTERS,ARENAS} from './src/duel/roster';");
  assert.deepEqual(Object.keys(FIGHTERS),['hero','drunk','rival','boss1','crab']);
  for(const arena of ARENAS) assert.ok(statSync('public'+arena.path).size>0);
  globalThis.window={addEventListener(){},removeEventListener(){}};
  globalThis.document={addEventListener(){},removeEventListener(){},hidden:false};
  globalThis.Image=class{set src(v){this._src=v;}};
  globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
  let stats;
  const e=new DuelEngine({getContext:()=>({})},s=>stats=s,{...DEFAULT_DUEL,player:'crab',opponent:'rival',arena:4,roundSeconds:30,winTarget:1,difficulty:'hard',effects:false});
  try{
    assert.equal(stats.timer,30);assert.equal(e.player.speed,FIGHTERS.crab.speed);assert.equal(e.enemy.stagger,false);assert.equal(e.bg._src,ARENAS[4].path);
    for(let i=0;i<100;i++)e.update();assert.equal(stats.phase,'fight');e.enemy.hp=0;e.update();
    for(let i=0;i<140;i++)e.update();
    assert.equal(stats.phase,'matchEnd');assert.equal(stats.playerWins,1);
  }finally{e.cleanup();}
});
test('remix mode selects new renderers for all enemy types without enabling them in the classic demo',async()=>{
  const {GameEngine}=await moduleFrom("export {GameEngine} from './src/game/GameEngine';");
  globalThis.Image=class{set src(v){this._src=v;}};
  globalThis.window={addEventListener(){},removeEventListener(){}};
  globalThis.document={addEventListener(){},removeEventListener(){},hidden:false};
  globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
  // Create engine shells to test spawn paths without relying on Canvas rendering.
  const canvas={width:1152};
  const shell=(remix)=>{const e=Object.create(GameEngine.prototype);Object.assign(e,{canvas,remix,phase:1,enemies:[],player:{}});return e;};
  const classic=shell(false);classic.spawnReplacement();assert.equal(classic.enemies[0].renderOverride,undefined);
  const enhanced=shell(true);enhanced.spawnReplacement();assert.equal(typeof enhanced.enemies[0].renderOverride,'function');
  enhanced.phase=4;const saved=Math.random;try{Math.random=()=>.9;enhanced.spawnReplacement();assert.equal(typeof enhanced.enemies[1].renderOverride,'function');}finally{Math.random=saved;}
  enhanced.spawnBoss(200,2);assert.equal(typeof enhanced.currentBoss.renderOverride,'function');
  enhanced.spawnBoss(400,2.5);assert.equal(typeof enhanced.currentBoss.renderOverride,'function');
});

test('Costa de Aramar stages are distinct, optimized, and shared by the enhanced demo and Street Fight',async()=>{
  const {ARENAS,ARAMAR_STAGES,arcadeArena}=await moduleFrom("export {ARENAS} from './src/duel/roster';export {ARAMAR_STAGES,arcadeArena} from './src/game/arenas';");
  assert.equal(ARAMAR_STAGES.length,5);assert.equal(ARENAS.length,6);
  assert.equal(ARENAS[0].name,'Orla de Aramar');
  assert.equal(new Set(ARAMAR_STAGES.map(a=>a.path)).size,5);
  for(let i=0;i<5;i++){
    const a=ARAMAR_STAGES[i];assert.equal(ARENAS[i].path,a.path);assert.equal(arcadeArena(i+1,true).path,a.path);
    assert.equal(arcadeArena(i+1,false).path,`/background/mobile/phase-${i+1}.webp`);
    assert.ok(a.floorTop>=300&&a.floorTop<400);
    const file=readFileSync('public'+a.path);
    assert.equal(file.toString('ascii',0,4),'RIFF');assert.equal(file.toString('ascii',8,12),'WEBP');assert.ok(file.length<230000);
    // VP8 lossy frame width and height are 14-bit little-endian values.
    assert.equal(file.toString('ascii',12,16),'VP8 ');assert.equal(file.readUInt16LE(26)&0x3fff,1088);assert.equal(file.readUInt16LE(28)&0x3fff,612);
  }
});
test('EnemieTwo retains its calibrated height; Maromba and Caranguejo swap actual duel silhouette heights',async()=>{
  const {FIGHTERS,arcadeArtScale}=await moduleFrom("export {FIGHTERS,arcadeArtScale} from './src/duel/roster';");
  const hero=FIGHTERS.hero.size*234/256;
  const rival=FIGHTERS.rival.size*arcadeArtScale('rival',1.3)*228/256;
  const boss=FIGHTERS.boss1.size*234/256;
  const crab=FIGHTERS.crab.size*207/256;
  const oldBoss=251*234/256,oldCrab=228*207/256;
  assert.ok(rival/hero>1.03&&rival/hero<1.10);
  assert.ok(Math.abs(boss/oldCrab-1)<.01);
  assert.ok(Math.abs(crab/oldBoss-1)<.01);
  assert.ok(crab/boss>1.20);assert.equal(arcadeArtScale('crab',2.5),2.5);
});
test('wide knockout stays inside arena without changing collision position',async()=>{
  const {fitKnockoutX}=await moduleFrom("export {fitKnockoutX} from './src/story/StoryFighterArt';");
  assert.equal(fitKnockoutX(80,390,1088),199);
  assert.equal(fitKnockoutX(1008,390,1088),889);
  assert.equal(fitKnockoutX(500,390,1088),500);
});
