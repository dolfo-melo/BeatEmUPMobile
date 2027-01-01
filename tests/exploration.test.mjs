import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {cameraFor,spawn,walkStep,near,KIOSK_X,EXIT_X,GROUND,WORLD_WIDTH,VIEW_WIDTH,WALK_SPEED,STAGES,initialMangue,mangueStep,clearedMangue,chapterScene,saveCheckpoint,readCheckpoint,CHECKPOINT_KEY} from '../src/story/exploration.ts';
import {comicFrames,comicCamera,COMIC_FRAME_MS} from '../src/story/comicScript.ts';
const right=new Set(['KeyD']),none=new Set(),dt=1/60;
test('walking accelerates slowly, brakes and crosses the orla without automatic jumping',()=>{
 let s=spawn('orla');s=walkStep(s,right,false,dt);assert.ok(s.vx<WALK_SPEED);
 for(let i=0;i<395;i++)s=walkStep(s,new Set(['KeyD','KeyW']),false,dt);
 assert.ok(near(s.x,s.y,KIOSK_X));assert.equal(s.y,GROUND);assert.ok(cameraFor(s.x)>0);
 for(let i=0;i<150;i++)s=walkStep(s,right,false,dt);
 assert.ok(near(s.x,s.y,EXIT_X));
 for(let i=0;i<15;i++)s=walkStep(s,none,false,dt);assert.equal(s.vx,0);
 assert.equal(cameraFor(99999),WORLD_WIDTH-VIEW_WIDTH);assert.equal(cameraFor(0),0);
});
test('traversal ledges block walking and are crossable with deliberate short jumps',()=>{
 let s=spawn('departure');
 for(let i=0;i<400;i++)s=walkStep(s,right,false,dt,'travel');
 assert.equal(s.x,STAGES.travel.platforms[0].left-18);
 let minY=GROUND;s=walkStep(s,right,true,dt,'travel');
 for(let i=0;i<45;i++){s=walkStep(s,right,false,dt,'travel');minY=Math.min(minY,s.y);}
 assert.ok(minY>=GROUND-80);assert.ok(s.x>760);assert.equal(s.y,GROUND-42);
 for(let i=0;i<120;i++)s=walkStep(s,right,false,dt,'travel');assert.equal(s.y,GROUND);
});
test('new scenes have persistent compatible checkpoints',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 for(const [c,scene] of [['orla','explore'],['kiosk','explore'],['departure','travel'],['barra','barra'],['mangue','mangue'],['sighting','sighting'],['complete','end']]){saveCheckpoint(storage,c);assert.equal(readCheckpoint(storage),c);assert.equal(chapterScene(c),scene);}
 data.set(CHECKPOINT_KEY,'invalid');assert.equal(readCheckpoint(storage),null);
});
test('mangrove creatures telegraph, take attacks and must all be defeated',()=>{
 let b=initialMangue();assert.equal(clearedMangue(b),false);
 for(let n=0;n<4;n++){
 const player={...spawn('mangue'),x:b.enemies[n].x-45};
 for(let i=0;i<240&&b.enemies[n].hp>0;i++){player.x=b.enemies[n].x-45;b=mangueStep(b,player,new Set(['KeyK']),dt);}
 assert.equal(b.enemies[n].hp,0);
 }
 assert.ok(clearedMangue(b));assert.ok(b.hp>0);
 let idle=initialMangue();const p={...spawn('mangue'),x:610};
 for(let i=0;i<160;i++)idle=mangueStep(idle,p,none,dt);assert.ok(idle.hp<100);
});
test('comic camera follows individual panels every three seconds and preserves chronology',()=>{
 assert.equal(COMIC_FRAME_MS,3000);assert.equal(comicFrames('myth').length,12);
 assert.deepEqual([...new Set(comicFrames('myth').map(f=>f.file))],['C01','C02']);
 assert.equal(comicFrames('sighting').length,10);assert.equal(comicFrames('finale').length,6);
 for(const f of comicFrames('sighting')){const c=comicCamera(f,700,300);assert.ok(c.scale>0&&Number.isFinite(c.x)&&Number.isFinite(c.y));}
});
test('all ten official runtime assets are present',()=>{
 for(const f of ['exploration/aramar-promenade.webp','exploration/coconut-vendor.webp','comics/prologue-fight.webp','comics/kiosk-meeting.webp','comics/mangrove-legends.webp','comics/departure.webp','comics/C01.webp','comics/C02.webp','comics/C03.webp','comics/F01.webp'])assert.ok(existsSync('public/story/'+f),f);
});
