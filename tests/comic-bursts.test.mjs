import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {ComicBursts,BURST_STYLES,MAX_COMIC_BURSTS,impactKind,burstMotion} from '../src/story/ComicBursts.ts';

function canvas(){
 const words=[],positions=[];
 const ctx={
   save(){},restore(){},beginPath(){},closePath(){},moveTo(){},lineTo(){},fill(){},stroke(){},arc(){},scale(){},rotate(){},
   translate(x,y){positions.push([x,y]);},measureText(text){return {width:text.length*23};},strokeText(){},fillText(text){words.push(text);}
 };
 return {words,positions,ctx};
}
test('comic lettering uses the correct impact category and animated lifetime',()=>{
 assert.equal(impactKind(false,true,false,false),'jab');
 assert.equal(impactKind(true,true,false,false),'heavy');
 assert.equal(impactKind(false,true,true,false),'counter');
 assert.equal(impactKind(true,false,false,false),'pain');
 assert.equal(impactKind(true,true,false,true),'knockout');
 assert.ok(burstMotion(5,39).scale>burstMotion(0,39).scale);
 assert.ok(burstMotion(37,39).alpha<1);
 assert.equal(burstMotion(39,39).alpha,0);
});
test('bursts merge nearby contacts, stay inside scrolling camera, alternate and expire',()=>{
 const b=new ComicBursts(),{ctx,words,positions}=canvas();
 b.emit('jab',1210,200,1);b.emit('jab',1240,200,1);
 b.draw(ctx,1200);assert.deepEqual(words,['POW!']);
 assert.ok(positions[0][0]>1200&&positions[0][0]<2288);
 for(let i=0;i<BURST_STYLES.jab.life;i++)b.tick();
 words.length=0;b.draw(ctx,1200);assert.equal(words.length,0);
 b.emit('jab',2200,200,1);b.draw(ctx,1200);assert.deepEqual(words,['PAF!']);
});
test('bursts cap simultaneous effects and protect strong impacts from minor motion',()=>{
 const b=new ComicBursts(),{ctx,words}=canvas();
 for(let i=0;i<MAX_COMIC_BURSTS;i++)b.emit('heavy',100+i*180,200,1);
 b.emit('land',550,440,1);b.emit('knockout',800,240,1);
 b.draw(ctx);assert.equal(words.length,MAX_COMIC_BURSTS);assert.ok(words.includes('AHHH!!'));assert.ok(!words.includes('TUMP!'));
});
test('FightFeedback emits comic words only on confirmed events and respects effects off',async()=>{
 const bundle=await build({entryPoints:['src/story/FightFeedback.ts'],bundle:true,write:false,platform:'node',format:'esm'});
 const {FightFeedback}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
 const a={x:450,y:450,facing:1,scale:1,state:'ATTACKING_JAB',hp:100},e={x:510,y:450,facing:-1,scale:.9,hp:40};
 const f=new FightFeedback(),c=canvas();
 f.swing(false,true);f.drawWorld(c.ctx);assert.equal(c.words.length,0);
 f.hit(a,e,13,true);f.drawWorld(c.ctx);assert.ok(c.words.includes('POW!'));
 c.words.length=0;f.hit(e,a,16,false,false,true);f.drawWorld(c.ctx);assert.ok(c.words.includes('AHHH!!'));
 c.words.length=0;const off=new FightFeedback(false);off.hit(a,e,13,true);off.drawWorld(c.ctx);assert.equal(c.words.length,0);
});
