import test from 'node:test';
import assert from 'node:assert/strict';
import {STAGE_WIDTH, STAGE_HEIGHT, ACTOR_MARGIN, FLOOR_TOP, FLOOR_BOTTOM, coverCrop} from '../src/game/viewport.ts';
test('logical arena is exactly 16:9 and has playable floor',()=>{
  assert.equal(STAGE_WIDTH*9,STAGE_HEIGHT*16);
  assert.ok(STAGE_WIDTH>800 && Math.abs(STAGE_HEIGHT-600)<20);
  assert.ok(FLOOR_TOP<450 && FLOOR_BOTTOM>450);
  assert.equal(FLOOR_BOTTOM,STAGE_HEIGHT-ACTOR_MARGIN);
});
test('cover crop preserves image proportions at 4:3, 16:9 and ultrawide',()=>{
  for(const [w,h] of [[800,600],[1088,612],[2000,900],[600,800]]){
    const crop=coverCrop(w,h);
    assert.ok(Math.abs(crop.w/crop.h-16/9)<1e-9);
    assert.ok(crop.x>=0 && crop.y>=0 && crop.x+crop.w<=w && crop.y+crop.h<=h);
  }
});
