import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {cameraFor,spawn,walkStep,near,KIOSK_X,EXIT_X,GROUND,WORLD_WIDTH,VIEW_WIDTH,WALK_SPEED,STAGES,initialMangue,mangueStep,clearedMangue,chapterScene,saveCheckpoint,readCheckpoint,CHECKPOINT_KEY,initialRiver,riverStep,riverArrived,RIVER_LENGTH,RIVER_WAVES,attackPose,emptyCombat,ENEMY_STATS,DODGE_TIME,ATTACK_TIME,faceForAttack} from '../src/story/exploration.ts';
import {comicFrames,comicCamera,COMIC_FRAME_MS} from '../src/story/comicScript.ts';
const right=new Set(['KeyD']),none=new Set(),dt=1/60;
test('walking accelerates promptly, brakes and crosses the orla without automatic jumping',()=>{
 let s=spawn('orla');s=walkStep(s,right,false,dt);assert.ok(s.vx<WALK_SPEED);
 for(let i=0;i<355;i++)s=walkStep(s,new Set(['KeyD','KeyW']),false,dt);
 assert.ok(near(s.x,s.y,KIOSK_X));assert.equal(s.y,GROUND);assert.ok(cameraFor(s.x)>0);
 for(let i=0;i<138;i++)s=walkStep(s,right,false,dt);
 assert.ok(near(s.x,s.y,EXIT_X));
 for(let i=0;i<15;i++)s=walkStep(s,none,false,dt);assert.equal(s.vx,0);
 assert.equal(cameraFor(99999),WORLD_WIDTH-VIEW_WIDTH);assert.equal(cameraFor(0),0);
});
test('river deck bounds walking and enables deliberate short jumps',()=>{
 let s=spawn('departure');
 for(let i=0;i<400;i++)s=walkStep(s,right,false,dt,'travel');
 assert.equal(s.x,910);s=walkStep(s,right,true,dt,'travel');let minY=s.y;
 for(let i=0;i<45;i++){s=walkStep(s,right,false,dt,'travel');minY=Math.min(minY,s.y);}
 assert.ok(minY<GROUND-40&&minY>=GROUND-80);assert.equal(s.y,GROUND);
 for(let i=0;i<400;i++)s=walkStep(s,new Set(['KeyA']),false,dt,'travel');assert.equal(s.x,175);
});
test('river stops at two waves and arrives only after all four creatures are defeated',()=>{
 let r=initialRiver(),p=spawn('departure'),stops=new Set();
 for(let i=0;i<4000&&!riverArrived(r);i++){
   const e=r.battle.enemies.find(e=>e.hp>0),before=r.distance;
   if(e){p={...p,x:e.x>260?e.x-42:e.x+42,facing:e.x>260?1:-1};}
   r=riverStep(r,p,e?new Set(['KeyK']):none,dt);
   if(e&&!clearedMangue(r.battle)){assert.equal(r.distance,before);stops.add(r.wave);}
 }
 assert.equal(r.distance,RIVER_LENGTH);assert.equal(r.wave,RIVER_WAVES.length);assert.deepEqual([...stops],[1,2]);assert.equal(r.battle.enemies.filter(e=>e.hp===0).length,4);assert.ok(riverArrived(r));
});
test('combat animation starts before contact and deals damage once per attack',()=>{
 let b=initialMangue(),p={...spawn('mangue'),x:605};b=mangueStep(b,p,new Set(['KeyJ']),dt);
 assert.equal(attackPose(b).progress,0);assert.equal(b.enemies[0].hp,ENEMY_STATS.scout.hp);
 let sawContact=false;
 for(let i=0;i<25;i++){b=mangueStep(b,p,none,dt);if(attackPose(b).active)sawContact=true;}
 assert.ok(sawContact);assert.equal(b.enemies[0].hp,ENEMY_STATS.scout.hp-13);assert.equal(b.attack,0);
 let peaceful=mangueStep(emptyCombat(),spawn('orla'),new Set(['KeyK']),dt,'orla');assert.ok(peaceful.attack>0);assert.equal(peaceful.attackKind,'strong');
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
test('comic camera follows grouped strips every three seconds and preserves chronology',()=>{
 assert.equal(COMIC_FRAME_MS,3000);assert.equal(comicFrames('myth').length,4);
 assert.deepEqual([...new Set(comicFrames('myth').map(f=>f.file))],['C01','C02']);
 assert.equal(comicFrames('sighting').length,3);assert.equal(comicFrames('finale').length,2);
 for(const f of comicFrames('sighting')){assert.ok(f.panels>=3);assert.equal(f.w,1536);const c=comicCamera(f,700,300);assert.ok(c.scale>0&&Number.isFinite(c.x)&&Number.isFinite(c.y));}
});
test('all ten official runtime assets are present',()=>{
 for(const f of ['exploration/aramar-promenade.webp','exploration/coconut-vendor.webp','comics/prologue-fight.webp','comics/kiosk-meeting.webp','comics/mangrove-legends.webp','comics/departure.webp','comics/C01.webp','comics/C02.webp','comics/C03.webp','comics/F01.webp'])assert.ok(existsSync('public/story/'+f),f);
});

test('analog movement scales speed, reverses promptly, and dodge travels in the intended direction',()=>{
 let p=spawn('orla');for(let i=0;i<20;i++)p=walkStep(p,none,false,dt,'orla',{axis:.4});
 assert.ok(Math.abs(p.vx-WALK_SPEED*.4)<.01);
 for(let i=0;i<8;i++)p=walkStep(p,new Set(['KeyA']),false,dt);assert.ok(p.vx<-100);
 let b=mangueStep(emptyCombat(),p,new Set(['KeyD','KeyL']),dt,'orla');assert.equal(b.dodge,DODGE_TIME);assert.equal(b.dodgeDir,1);assert.equal(b.events[0].type,'dodge');
 const x=p.x;for(let i=0;i<17;i++){p=walkStep(p,none,false,dt,'orla',b);b=mangueStep(b,p,none,dt,'orla');}
 assert.ok(p.x>x+45);assert.equal(b.dodge,0);
});
test('brief tap in strike recovery is buffered and triggers exactly one follow-up swing',()=>{
 let b=emptyCombat(),p=spawn('orla');
 b=mangueStep(b,p,new Set(['KeyJ']),dt,'orla');assert.equal(b.events[0].type,'swing');
 for(let i=0;i<10;i++)b=mangueStep(b,p,none,dt,'orla');assert.ok(b.attack>0);
 b=mangueStep(b,p,new Set(['KeyK']),dt,'orla');assert.equal(b.buffer,'strong');
 let swings=0;for(let i=0;i<45;i++){b=mangueStep(b,p,none,dt,'orla');swings+=b.events.filter(e=>e.type==='swing'&&e.hero&&e.heavy).length;}
 assert.equal(swings,1);assert.equal(b.attack,0);
});
test('enemy profiles patrol, pursue, telegraph and strike sequentially instead of stacking simultaneous attacks',()=>{
 let b=initialMangue(),p=spawn('mangue');const x=b.enemies[0].x;
 for(let i=0;i<90;i++)b=mangueStep(b,p,none,dt);assert.notEqual(b.enemies[0].x,x);assert.ok(b.enemies[1].hp>b.enemies[0].hp);
 p={...p,x:790};b={...b,enemies:b.enemies.map((e,i)=>i<2?{...e,x:i===0?730:865,cooldown:0}:e)};
 let telegraph=false,enemyHits=0;for(let i=0;i<200;i++){b=mangueStep(b,p,none,dt);assert.ok(b.enemies.filter(e=>e.wind>0||e.strike>0).length<=1);telegraph||=b.enemies.some(e=>e.wind>0);enemyHits+=b.events.filter(e=>!e.hero&&e.type==='hit').length;}
 assert.ok(telegraph);assert.ok(enemyHits>0);assert.ok(b.hp<100);
});
test('dodge avoids a telegraphed strike and feedback damage events are emitted only at contact',()=>{
 let b=initialMangue(),p={...spawn('mangue'),x:605};b={...b,enemies:[{...b.enemies[0],x:650,wind:0,strike:.19,strikeHit:false,facing:-1}]};
 b=mangueStep(b,p,new Set(['KeyL']),dt);
 for(let i=0;i<9;i++)b=mangueStep(b,p,none,dt);assert.equal(b.hp,100);assert.ok(b.invuln===0);
 let h=initialMangue();h={...h,enemies:[{...h.enemies[0],x:650,wind:0,strike:.19,strikeHit:false,facing:-1}]};let impacts=0;
 for(let i=0;i<20;i++){h=mangueStep(h,p,none,dt);impacts+=h.events.filter(e=>e.type==='hit'&&!e.hero).length;}
 assert.equal(h.hp,100-ENEMY_STATS.scout.damage);assert.equal(impacts,1);
});

test('neutral-stick attacks turn toward nearby threats, without overriding deliberate direction',()=>{
 const p={...spawn('mangue'),x:720,facing:1},b=initialMangue(),jab=new Set(['KeyJ']);
 assert.equal(faceForAttack(p,b,jab,0,dt).facing,-1);
 assert.equal(faceForAttack(p,b,new Set(['KeyJ','KeyD']),0,dt).facing,1);
 assert.equal(faceForAttack(p,b,jab,.4,dt).facing,1);
 assert.equal(faceForAttack(p,{...b,attack:.2},jab,0,dt).facing,1);
});
