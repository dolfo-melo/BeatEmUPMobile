import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {cameraFor,spawn,walkStep,near,KIOSK_X,EXIT_X,GROUND,WORLD_WIDTH,VIEW_WIDTH,saveCheckpoint,readCheckpoint,CHECKPOINT_KEY} from '../src/story/exploration.ts';
test('walk, camera and checkpoint gates span the official panorama',()=>{
 let s=spawn('orla');
 for(let i=0;i<231;i++)s=walkStep(s,new Set(['KeyD']),false,1/60);
 assert.ok(near(s.x,s.y,KIOSK_X));
 assert.ok(cameraFor(s.x)>0);
 for(let i=0;i<90;i++)s=walkStep(s,new Set(['KeyD']),false,1/60);
 assert.ok(near(s.x,s.y,EXIT_X));
 assert.equal(cameraFor(99999),WORLD_WIDTH-VIEW_WIDTH);
 assert.equal(cameraFor(0),0);
 assert.ok(!near(KIOSK_X,GROUND-100,KIOSK_X));
});
test('jump lands on bench and walking off falls back to ground',()=>{
 let s=spawn('orla');
 s=walkStep(s,new Set(),true,1/60);
 for(let i=0;i<70;i++)s=walkStep(s,new Set(),false,1/60);
 assert.equal(s.y,306);assert.equal(s.grounded,true);
 for(let i=0;i<75;i++)s=walkStep(s,new Set(['KeyD']),false,1/60);
 assert.equal(s.y,GROUND);
});
test('checkpoint survives storage reload and invalid values are ignored',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 assert.equal(readCheckpoint(storage),null);
 saveCheckpoint(storage,'kiosk');assert.equal(readCheckpoint(storage),'kiosk');
 data.set(CHECKPOINT_KEY,'invalid');assert.equal(readCheckpoint(storage),null);
 assert.equal(readCheckpoint({getItem(){throw Error('blocked');}}),null);
});
test('all six official runtime assets are present',()=>{
 for(const f of ['exploration/aramar-promenade.webp','exploration/coconut-vendor.webp','comics/prologue-fight.webp','comics/kiosk-meeting.webp','comics/mangrove-legends.webp','comics/departure.webp'])assert.ok(existsSync('public/story/'+f),f);
});
