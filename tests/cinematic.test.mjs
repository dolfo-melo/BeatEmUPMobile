import test from 'node:test';
import assert from 'node:assert/strict';
import {CINEMATICS,beatAt,cinematicDuration} from '../src/story/cinematicScript.ts';
test('the two cinematic timelines advance through their dialogue and end',()=>{
  for(const kind of ['call','chapter']){
    assert.ok(cinematicDuration(kind)>9000);
    let total=0;
    CINEMATICS[kind].forEach((beat,index)=>{
      assert.equal(beatAt(kind,total),index);total+=beat.duration;
    });
    assert.equal(beatAt(kind,total),CINEMATICS[kind].length-1);
    assert.equal(total,cinematicDuration(kind));
  }
});
