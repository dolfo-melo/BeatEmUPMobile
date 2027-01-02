import test from 'node:test';
import assert from 'node:assert/strict';
import {joystickKeys, combinedKeys, horizontalAxis} from '../src/game/touchInput.ts';
test('joystick neutral dead zone, diagonal and all directions', ()=>{
  assert.deepEqual(joystickKeys(2,2,25),[]);
  assert.deepEqual(joystickKeys(20,-20,25),['KeyD','KeyW']);
  assert.deepEqual(joystickKeys(-20,20,25),['KeyA','KeyS']);
  assert.deepEqual(joystickKeys(0,0,0),[]);
});
test('independent touch pointers preserve movement when attack is released', ()=>{
  const pointers = new Map([[1,['KeyD','KeyW']],[2,['KeyJ']],[3,['KeyJ']]]);
  assert.deepEqual([...combinedKeys(pointers)],['KeyD','KeyW','KeyJ']);
  pointers.delete(2);
  assert.ok(combinedKeys(pointers).has('KeyJ'));
  pointers.delete(3);
  assert.deepEqual([...combinedKeys(pointers)],['KeyD','KeyW']);
  pointers.delete(1);
  assert.equal(combinedKeys(pointers).size,0);
});

test('story horizontal analog input has a deadzone and preserves proportional movement',()=>{
 assert.equal(horizontalAxis(2,25),0);assert.equal(horizontalAxis(25,25),1);assert.equal(horizontalAxis(-30,25),-1);
 assert.ok(horizontalAxis(12,25)>.3&&horizontalAxis(12,25)<.5);assert.equal(horizontalAxis(0,0),0);
});
