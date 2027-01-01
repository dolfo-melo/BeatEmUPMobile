import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,allowedAction,STEPS,MOVEMENT_GOAL} from '../src/story/tutorial.ts';
test('chapter teaches movement, actual hits, dodge and only then completion',()=>{
  assert.equal(STEPS.length,5);assert.ok(MOVEMENT_GOAL>0);
  assert.equal(advance('move','jab-hit'),'move');
  assert.equal(advance('move','moved'),'jab');
  assert.equal(advance('jab','strong-hit'),'jab');
  assert.equal(advance('jab','jab-hit'),'strong');
  assert.equal(advance('strong','strong-hit'),'dodge');
  assert.equal(advance('dodge','defeated'),'dodge');
  assert.equal(advance('dodge','dodged'),'fight');
  assert.equal(advance('fight','defeated'),'complete');
});
test('tutorial allows movement throughout and prevents premature actions/special',()=>{
  for(const {id} of STEPS){assert.equal(allowedAction(id,'KeyW'),true);assert.equal(allowedAction(id,'KeyE'),false);}
  assert.equal(allowedAction('move','KeyJ'),false);
  assert.equal(allowedAction('jab','KeyJ'),true);
  assert.equal(allowedAction('strong','KeyK'),true);
  assert.equal(allowedAction('dodge','KeyL'),true);
  assert.equal(allowedAction('fight','KeyJ'),true);
});
