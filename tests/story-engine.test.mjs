import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
// Bundle TS modules so Node's strip-only mode doesn't need to process the game's enums.
test('a player can finish the independent tutorial with actual input, collision and an enemy defeat',async()=>{
  const bundled=await build({entryPoints:['src/story/StoryEngine.ts'],bundle:true,write:false,platform:'node',format:'esm'});
  const {StoryEngine}=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
  globalThis.window={addEventListener(){},removeEventListener(){}};
  globalThis.document={addEventListener(){},removeEventListener(){},hidden:false};
  globalThis.Image=class{set src(v){this._src=v;}};
  globalThis.requestAnimationFrame=()=>1;
  globalThis.cancelAnimationFrame=()=>{};
  let state;
  const engine=new StoryEngine({getContext:()=>({})},s=>state=s);
  try{
    const tick=(keys=[],frames=1)=>{
      for(let i=0;i<frames;i++){engine.setTouchKeys(new Set(keys));engine.update();}
    };
    assert.equal(state.step,'move');
    tick(['KeyD'],15);
    assert.equal(state.step,'jab');
    // Use position only to steer input, not to modify entities or stats.
    const approach=(distance=45)=>{
      for(let i=0;i<150;i++){
        const dx=engine.enemy.x-engine.player.x,dy=engine.enemy.y-engine.player.y;
        if(Math.abs(dx)<=distance&&Math.abs(dy)<12)break;
        const keys=[];if(Math.abs(dx)>distance)keys.push(dx>0?'KeyD':'KeyA');
        if(Math.abs(dy)>=12)keys.push(dy>0?'KeyS':'KeyW');
        tick(keys);
      }
      const dir=engine.enemy.x>=engine.player.x?'KeyD':'KeyA';tick([dir],1);
    };
    approach();tick(['KeyJ'],35);tick([],35);
    assert.equal(state.step,'strong');assert.ok(state.enemyHp<70);
    approach();tick(['KeyK'],35);tick([],35);
    assert.equal(state.step,'dodge');assert.ok(state.enemyHp<61);
    tick(['KeyL'],8);tick([],55);
    assert.equal(state.step,'fight');
    for(let i=0;i<15&&state.step==='fight'&&!state.lost;i++){
      approach(48);tick(['KeyK'],35);tick([],35);
    }
    tick([],70);
    assert.equal(state.step,'complete');assert.equal(state.enemyHp,0);assert.equal(state.lost,false);
  }finally{engine.cleanup();}
});

test('reinforcement checkpoint completes only after six enemies in two groups',async()=>{
  const bundled=await build({entryPoints:['src/story/StoryEngine.ts'],bundle:true,write:false,platform:'node',format:'esm'});
  const {StoryEngine,REINFORCEMENT_TOTAL}=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
  globalThis.window={addEventListener(){},removeEventListener(){}};
  globalThis.document={addEventListener(){},removeEventListener(){},hidden:false};
  globalThis.Image=class{set src(v){this._src=v;}};
  globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
  let state,highestActive=0;
  const engine=new StoryEngine({getContext:()=>({})},s=>state=s,'reinforcements');
  try{
    assert.equal(state.step,'reinforcements');assert.equal(state.defeated,0);assert.equal(state.hp,100);
    engine.pause();for(let i=0;i<30;i++)engine.update();assert.equal(state.defeated,0);assert.equal(state.paused,true);engine.togglePause();
    let seenSecond=false;
    for(let frame=0;frame<16000&&state.step!=='complete'&&!state.lost;frame++){
      const living=engine.waveEnemies.filter(e=>e.hp>0);
      highestActive=Math.max(highestActive,living.length);
      if(state.wave===2){seenSecond=true;assert.ok(state.defeated>=3);}
      const player=engine.player;
      const nearest=living.sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y))[0];
      let keys=[];
      if(nearest){
        const dx=nearest.x-player.x,dy=nearest.y-player.y;
        if(Math.abs(dy)>18)keys.push(dy>0?'KeyS':'KeyW');
        if(Math.abs(dx)>48)keys.push(dx>0?'KeyD':'KeyA');
        else if(Math.abs(dx)>3&&player.facing!==(dx>0?1:-1))keys.push(dx>0?'KeyD':'KeyA');
        else if(Math.abs(dy)<=18)keys.push('KeyK');
      }
      engine.setTouchKeys(new Set(keys));engine.update();
      if(state.defeated<REINFORCEMENT_TOTAL)assert.notEqual(state.step,'complete');
    }
    assert.equal(state.defeated,REINFORCEMENT_TOTAL);assert.equal(state.step,'complete');assert.equal(state.lost,false);
    assert.equal(highestActive,3);assert.ok(seenSecond);
  }finally{engine.cleanup();}
});
