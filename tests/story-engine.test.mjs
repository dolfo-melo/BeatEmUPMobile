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
