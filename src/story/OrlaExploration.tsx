import {useEffect,useRef,useState,useCallback} from 'react';
import {Entity} from '../game/Entity';
import {FightFeedback,STORY_SOUNDS} from './FightFeedback';
import {audioManager} from '../game/AudioManager';
import {EntityState} from '../types';
import {drawStoryFighter,preloadStoryArt} from './StoryFighterArt';
import {FIGHTERS,MANGROVE_CRAB_SIZE} from '../duel/roster';
import {cameraFor,spawn,walkStep,near,KIOSK_X,GROUND,VIEW_WIDTH,STAGES,initialMangue,mangueStep,clearedMangue,emptyCombat,attackPose,initialRiver,riverStep,riverArrived,RIVER_LENGTH,ENEMY_STATS,DODGE_TIME,STRIKE_TIME,WALK_SPEED,faceForAttack} from './exploration';
import type {Checkpoint,Stage,MangueState} from './exploration';
import MobileControls from '../MobileControls';
const descriptions={orla:'ARAMAR · ORLA',travel:'TRAVESSIA · RIO DOS MANGUES',barra:'BARRA DOS MANGUES · CHEGADA',mangue:'BARRA DOS MANGUES · MANGUE'};
const paths={orla:'/story/exploration/aramar-promenade.webp',travel:'/story/comics/C03.webp',barra:'/background/mobile/phase-4.webp',mangue:'/story/comics/C03.webp'};
const ready=(img:HTMLImageElement)=>img.complete&&img.naturalWidth>0;
function plank(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number){
 ctx.fillStyle='#36261b';ctx.fillRect(x,y,w,h);ctx.fillStyle='#886440';ctx.fillRect(x,y,w,7);
 ctx.strokeStyle='#21170f';ctx.lineWidth=2;for(let i=0;i<w;i+=45){ctx.strokeRect(x+i,y,Math.min(45,w-i),7);ctx.fillStyle='#c09a6b';ctx.fillRect(x+i+7,y+9,3,3);}
}
export default function OrlaExploration({checkpoint,stage='orla',portrait,onKiosk,onDeparture,onMenu}:{checkpoint:Checkpoint;stage?:Stage;portrait:boolean;onKiosk:()=>void;onDeparture:()=>void;onMenu:()=>void}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const axis=useRef(0),touch=useRef(new Set<string>()),keyboard=useRef(new Set<string>()),position=useRef(spawn(checkpoint)),battle=useRef<MangueState>(initialMangue()),river=useRef(initialRiver());
  const revision=useRef(0),jumpQueued=useRef(false),actionQueued=useRef(false),combatQueued=useRef(new Set<string>());
  const [paused,setPaused]=useState(false),[target,setTarget]=useState(false),[loadError,setLoadError]=useState(false),[health,setHealth]=useState(100),[defeated,setDefeated]=useState(0),[progress,setProgress]=useState(0);
  const goal=stage==='orla'&&checkpoint==='orla'?KIOSK_X:STAGES[stage].goal;
  const hostile=stage==='mangue'||stage==='travel';
  const combat=true;
  const onAxis=useCallback((value:number)=>{axis.current=value;},[]);
  const input=useCallback((keys:Set<string>)=>{if(keys.has('Space')&&!touch.current.has('Space'))jumpQueued.current=true;if(keys.has('KeyE')&&!touch.current.has('KeyE'))actionQueued.current=true;for(const key of ['KeyJ','KeyK','KeyL'])if(keys.has(key)&&!touch.current.has(key))combatQueued.current.add(key);touch.current=keys;},[]);
  const action=()=>{if(paused||portrait||health<=0)return;const s=position.current;if(stage==='travel'?!riverArrived(river.current):!near(s.x,s.y,goal)||hostile&&!clearedMangue(battle.current))return;
    if(stage==='orla'&&checkpoint==='orla')onKiosk();else onDeparture();};
  const actionRef=useRef(action);actionRef.current=action;
  const reset=()=>{revision.current++;axis.current=0;position.current=spawn(checkpoint);river.current=initialRiver();battle.current=stage==='mangue'?initialMangue():emptyCombat();setHealth(100);setDefeated(0);setTarget(false);setProgress(0);jumpQueued.current=false;actionQueued.current=false;combatQueued.current.clear();};
  useEffect(()=>{reset();},[checkpoint,stage]);
  useEffect(()=>{if(portrait)setPaused(true);},[portrait]);
  useEffect(()=>{
    const cv=canvas.current,ctx=cv?.getContext('2d');if(!ctx)return;
    preloadStoryArt();audioManager.preloadSfx(STORY_SOUNDS);const bg=new Image(),npc=new Image();
    bg.onerror=()=>setLoadError(true);bg.src=paths[stage];if(stage==='orla'){npc.onerror=()=>setLoadError(true);npc.src='/story/exploration/coconut-vendor.webp';}
    const actor=new Entity(0,0,100);actor.scale=.9;let feedback=new FightFeedback();
    const enemies=initialMangue().enemies.map(()=>{const e=new Entity(0,0,64);e.scale=.45;return e;});
    let frame=0,last=0,cam=cameraFor(position.current.x,STAGES[stage].width),lastTarget=false,lastProgress=-1,lastHp=100,lastDefeated=0,accumulator=0,jumpBuffer=0,footDistance=0,seenRevision=revision.current;
    const enemySteps=[0,0,0,0];
    const down=(e:KeyboardEvent)=>{if(['ArrowLeft','ArrowRight','Space','KeyA','KeyD','KeyE','KeyJ','KeyK','KeyL'].includes(e.code)){e.preventDefault();if(!e.repeat)void audioManager.init();if(!e.repeat&&e.code==='Space')jumpQueued.current=true;if(!e.repeat&&e.code==='KeyE')actionQueued.current=true;if(!e.repeat&&['KeyJ','KeyK','KeyL'].includes(e.code))combatQueued.current.add(e.code);keyboard.current.add(e.code);}};
    const up=(e:KeyboardEvent)=>keyboard.current.delete(e.code);
    const clear=()=>{axis.current=0;keyboard.current.clear();touch.current.clear();jumpQueued.current=false;actionQueued.current=false;combatQueued.current.clear();setPaused(true);};
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);
    document.addEventListener('visibilitychange',clear);
    const draw=(time:number)=>{
      const dt=last?Math.min(.05,(time-last)/1000):0;last=time;
      if(seenRevision!==revision.current){seenRevision=revision.current;feedback=new FightFeedback();footDistance=0;enemySteps.fill(0);accumulator=0;jumpBuffer=0;for(const e of enemies)e.setState(EntityState.IDLE);}
      const running=!paused&&!portrait&&!document.hidden&&battle.current.hp>0;
      if(running){
        accumulator+=dt;
        if(jumpQueued.current){jumpBuffer=.12;jumpQueued.current=false;}
        while(accumulator>=1/60){
          accumulator-=1/60;const step=1/60;
          const keys=new Set([...keyboard.current,...touch.current,...combatQueued.current]);combatQueued.current.clear();
          const before=position.current,old=battle.current;
          const jump=jumpBuffer>0&&before.grounded&&!old.dodge&&!old.hurt;
          if(jump)jumpBuffer=0;else jumpBuffer=Math.max(0,jumpBuffer-step);
          position.current=faceForAttack(walkStep(before,keys,jump,step,stage,{...old,axis:axis.current}),old,keys,axis.current,step);
          if(stage==='travel'){river.current=riverStep(river.current,position.current,keys,step,axis.current);battle.current=river.current.battle;}
          else battle.current=mangueStep(old,position.current,keys,step,stage,axis.current);
          const p=position.current,b=battle.current;
          actor.x=p.x;actor.y=p.y;actor.facing=p.facing;actor.hp=b.hp;
          for(let i=0;i<b.enemies.length;i++){
            const e=b.enemies[i],art=enemies[i];art.x=e.x;art.y=GROUND;art.hp=e.hp;art.maxHp=ENEMY_STATS[e.kind].hp;art.facing=e.facing;art.scale=e.kind==='brute'?.56:.46;
            const previous=old.enemies[i];if(previous&&e.hp>0&&!e.hit&&!e.wind&&!e.strike){enemySteps[i]+=Math.abs(e.x-previous.x);if(enemySteps[i]>=46){enemySteps[i]=0;if(Math.abs(e.x-p.x)<550)feedback.motion(art,'step',false);}}
          }
          if(before.grounded&&!p.grounded)feedback.motion(actor,'jump');
          if(!before.grounded&&p.grounded)feedback.motion(actor,'land');
          if(p.grounded&&before.grounded&&!b.dodge&&!b.hurt){footDistance+=Math.abs(p.x-before.x);if(footDistance>=48){footDistance=0;feedback.motion(actor,'step');}}
          else footDistance=0;
          for(const event of b.events){
            const enemy=event.enemy===undefined?null:enemies[event.enemy];
            if(event.type==='swing')feedback.swing(!!event.heavy,event.hero);
            if(event.type==='dodge')feedback.motion(actor,'dodge');
            if(event.type==='hit'&&enemy)feedback.hit(event.hero?actor:enemy,event.hero?enemy:actor,event.damage!,event.hero,event.counter,event.heavy);
            if(event.type==='defeat')feedback.defeat();
          }
          feedback.tick();
          if(actionQueued.current){actionQueued.current=false;actionRef.current();}
          if(b.hp<=0)break;
        }
      }else accumulator=0;
      const s=position.current,b=battle.current;
      const nextTarget=stage==='travel'?riverArrived(river.current):near(s.x,s.y,goal)&&(!hostile||clearedMangue(b));
      if(nextTarget!==lastTarget){lastTarget=nextTarget;setTarget(nextTarget);}
      const pct=Math.min(100,Math.round(stage==='travel'?river.current.distance/RIVER_LENGTH*100:s.x/goal*100));if(pct!==lastProgress){lastProgress=pct;setProgress(pct);}
      if(hostile){if(b.hp!==lastHp){lastHp=b.hp;setHealth(b.hp);}const n=b.enemies.filter(e=>e.hp<=0).length;if(n!==lastDefeated){lastDefeated=n;setDefeated(n);}}
      cam+=(cameraFor(s.x,STAGES[stage].width)-cam)*Math.min(1,dt*6);
      ctx.fillStyle='#101827';ctx.fillRect(0,0,VIEW_WIDTH,612);
      ctx.save();feedback.camera(ctx);ctx.translate(-cam,0);
      if(ready(bg)){
        if(stage==='mangue'){
          // Backdrop: clean roots and water from the official C03 middle panel; no creature reveal in the playable section.
          for(let i=0;i<3;i++){ctx.save();ctx.translate(i*900,0);if(i%2){ctx.translate(900,0);ctx.scale(-1,1);}ctx.drawImage(bg,550,15,335,245,0,0,900,612);ctx.restore();}
          ctx.fillStyle='rgba(15,35,26,.20)';ctx.fillRect(0,0,STAGES.mangue.width,612);
          plank(ctx,0,GROUND,STAGES.mangue.width,157);
          for(let x=50;x<STAGES.mangue.width;x+=170){ctx.fillStyle='#46301d';ctx.fillRect(x,GROUND-14,12,105);}
        }else if(stage==='travel'){
          // The river camera follows the boat, not the player's deck position.
          const distance=river.current.distance,offset=(distance*.32)%760;
          for(let i=-1;i<3;i++){ctx.save();ctx.translate(i*760-offset,0);if((i+Math.floor(distance*.32/760))%2){ctx.translate(760,0);ctx.scale(-1,1);}ctx.drawImage(bg,550,15,335,245,0,0,760,400);ctx.restore();}
          const water=ctx.createLinearGradient(0,315,0,612);water.addColorStop(0,'#526252');water.addColorStop(.42,'#253c36');water.addColorStop(1,'#102d31');ctx.fillStyle=water;ctx.fillRect(0,365,VIEW_WIDTH,247);
          for(let i=0;i<30;i++){const yy=385+(i*37)%224,xx=((i*181-distance*.8+20000)%1250)-80;ctx.strokeStyle=i%3===0?'#b5916280':'#86a69d36';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx+40+(i%6)*14,yy);ctx.stroke();}
          // Broad wooden ferry: an original gameplay element with a walkable deck.
          ctx.fillStyle='#1a241f';ctx.beginPath();ctx.ellipse(544,516,440,31,0,0,Math.PI*2);ctx.fill();
          ctx.fillStyle='#603e25';ctx.beginPath();ctx.moveTo(125,GROUND);ctx.lineTo(963,GROUND);ctx.lineTo(891,515);ctx.quadraticCurveTo(550,548,205,515);ctx.closePath();ctx.fill();
          ctx.strokeStyle='#291c15';ctx.lineWidth=5;ctx.stroke();ctx.fillStyle='#a57847';ctx.fillRect(156,GROUND-12,775,16);
          for(let i=178;i<930;i+=47){ctx.strokeStyle='#4e331d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(i,GROUND-12);ctx.lineTo(i,GROUND+4);ctx.stroke();}
          ctx.strokeStyle='#c7d6ba80';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(90,521);ctx.quadraticCurveTo(145,540,225,541);ctx.stroke();
          if(riverArrived(river.current)){ctx.fillStyle='#8f6840';ctx.fillRect(920,GROUND-10,168,20);}
        }else ctx.drawImage(bg,0,0,STAGES[stage].width,612);
      }
      if(stage==='orla'&&ready(npc)){const h=170,w=h*npc.naturalWidth/npc.naturalHeight;ctx.drawImage(npc,KIOSK_X-w/2,GROUND-35-h,w,h);}
      if(stage==='barra'){
        // Interaction point at the dock, rather than a fabricated fisherman sprite.
        ctx.fillStyle='#513c26';ctx.fillRect(goal-5,GROUND-105,10,105);ctx.fillStyle='#cfa26a';ctx.fillRect(goal-78,GROUND-133,156,40);
        ctx.textAlign='center';ctx.fillStyle='#342014';ctx.font='bold 15px system-ui';ctx.fillText('CAIS · RELATOS',goal,GROUND-108);
      }
      for(let i=0;i<b.enemies.length;i++){
        const e=b.enemies[i],art=enemies[i];art.x=e.x;art.y=GROUND;art.facing=e.facing;art.hp=e.hp;art.maxHp=ENEMY_STATS[e.kind].hp;art.scale=e.kind==='brute'?.56:.46;
        const state=e.hp<=0?EntityState.DEAD:e.hit>0?EntityState.HIT:e.strike>0?(e.kind==='brute'?EntityState.ATTACKING_STRAIGHT:EntityState.ATTACKING_JAB):e.wind>0?EntityState.WINDING_UP:Math.abs(e.vx)>10?EntityState.WALKING:EntityState.IDLE;
        if(art.state!==state)art.setState(state);
        if(running)art.visualTime+=dt*60;
        if(e.hp<=0&&art.visualTime>45)continue;
        ctx.save();ctx.filter=e.hit>0?'brightness(1.4)':'hue-rotate(35deg) saturate(.75) brightness(.78)';
        if(e.hp<=0)ctx.globalAlpha=Math.max(0,1-art.visualTime/45);
        drawStoryFighter(ctx,art,'crab',Math.abs(e.vx)>100,false,false,e.strike>0?{progress:1-e.strike/STRIKE_TIME,active:e.strike<=STRIKE_TIME-.09&&e.strike>STRIKE_TIME-.20}:undefined,art.scale*MANGROVE_CRAB_SIZE/FIGHTERS.crab.size);ctx.restore();
        if(e.hp<=0)continue;
        ctx.fillStyle='#14251b';ctx.fillRect(e.x-24,GROUND-132*art.scale/.56,48,6);ctx.fillStyle=e.wind>0?'#fbbf24':'#a3e635';ctx.fillRect(e.x-24,GROUND-132*art.scale/.56,48*e.hp/ENEMY_STATS[e.kind].hp,6);
        if(e.wind>0){ctx.fillStyle='#fbbf24';ctx.font='bold 25px system-ui';ctx.textAlign='center';ctx.fillText('!',e.x,GROUND-150*art.scale/.56);}
      }
      actor.x=s.x;actor.y=s.y;actor.facing=s.facing;
      const pose=attackPose(b);
      const state=b.hp<=0?EntityState.DEAD:b.hurt>0?EntityState.HIT:b.dodge>0?EntityState.DODGING:b.attack>0?(b.attackKind==='strong'?EntityState.ATTACKING_STRAIGHT:EntityState.ATTACKING_JAB):Math.abs(s.vx)>10?EntityState.WALKING:EntityState.IDLE;
      if(actor.state!==state)actor.setState(state);
      if(running)actor.visualTime+=dt*60;
      const runningPose=Math.abs(s.vx)>WALK_SPEED*.78;
      ctx.save();if(b.invuln>0&&b.hurt===0&&Math.floor(b.invuln*26)%2)ctx.globalAlpha=.68;
      drawStoryFighter(ctx,actor,'hero',runningPose,false,false,{...(b.attack>0?pose:b.dodge>0?{progress:1-b.dodge/DODGE_TIME,active:false}:{progress:0,active:false}),airborne:!s.grounded,groundY:GROUND});
      ctx.restore();
      if(pose.active&&b.hurt===0){ctx.save();ctx.globalAlpha=.58;ctx.strokeStyle=b.attackKind==='strong'?'#ffd184':'#f9dfaa';ctx.lineWidth=b.attackKind==='strong'?6:3;ctx.beginPath();ctx.ellipse(s.x+s.facing*55,s.y-84,40,13,s.facing*.2,0,Math.PI*2);ctx.stroke();ctx.restore();}
      feedback.drawWorld(ctx,cam);
      ctx.fillStyle='#facc15';ctx.strokeStyle='#17212f';ctx.lineWidth=4;ctx.textAlign='center';ctx.font='bold 18px system-ui';
      const label=stage==='orla'?(checkpoint==='orla'?'▼ QUIOSQUE':'▼ SAÍDA PARA O MANGUE'):stage==='travel'?'▼ BARRA DOS MANGUES':stage==='barra'?'▼ OUÇA O RELATO':'▼ ALGO NO MANGUE';
      if(stage==='travel'?riverArrived(river.current):!hostile||clearedMangue(b)){ctx.strokeText(label,goal,GROUND-218);ctx.fillText(label,goal,GROUND-218);}
      ctx.restore();feedback.drawScreen(ctx);frame=requestAnimationFrame(draw);
    };
    frame=requestAnimationFrame(draw);
    return()=>{cancelAnimationFrame(frame);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',clear);axis.current=0;keyboard.current.clear();touch.current.clear();jumpQueued.current=false;actionQueued.current=false;combatQueued.current.clear();};
  },[checkpoint,stage,paused,portrait,goal,combat]);
  const instruction=stage==='orla'?(checkpoint==='orla'?'Encontre o senhor do quiosque.':'Siga até a saída para Barra dos Mangues.'):stage==='travel'?(defeated<4?'Travessia de barco · Defenda o convés das criaturas.':'Continue até o cais de Barra dos Mangues.'):stage==='barra'?'Vá ao cais e ouça o relato dos pescadores.':defeated<4?'Enfrente as criaturas estranhas do mangue.':'Aproxime-se do fim da passarela.';
  const button=stage==='orla'?(checkpoint==='orla'?'CONVERSAR COM O SENHOR':'SEGUIR PARA O MANGUE'):stage==='travel'?'ENTRAR NA CIDADE':stage==='barra'?'OUVIR RELATO':'INVESTIGAR O AVISTAMENTO';
  return <>
    <div className="arena exploration-arena"><canvas ref={canvas} width={1088} height={612} aria-label={descriptions[stage]}/></div>
    <div className="explore-hud"><div className="hud-panel"><b>{descriptions[stage]}</b><span>{instruction}</span><small>{hostile?`VIDA ${health}% · CRIATURAS ${defeated}/4${stage==='travel'?' · RIO '+progress+'%':''}`:`Checkpoint salvo · ${progress}%`}</small></div><button onClick={()=>setPaused(true)} aria-label="Pausar exploração">PAUSA</button></div>
    {loadError&&<div className="explore-error" role="alert">Um asset da área não carregou.</div>}
    <div className="story-input-wrap" onPointerDownCapture={()=>{if(!paused&&!portrait)void audioManager.init();}}><MobileControls exploration mangue={combat} onInput={input} onAxis={onAxis} enabled={!paused&&!portrait&&health>0} specialUnlocked={false} specialCooldown={0}/></div>
    {target&&!paused&&!portrait&&health>0&&<button className="primary explore-interact" onClick={action}>{button}</button>}
    {(paused||health<=0)&&!portrait&&<div className="game-overlay story-result"><section><h2>{health<=0?'DERROTADO':'PAUSADO'}</h2>{health>0&&<button className="primary" onClick={()=>setPaused(false)}>CONTINUAR</button>}<button onClick={()=>{reset();setPaused(false);}}>VOLTAR AO CHECKPOINT</button><button onClick={onMenu}>MENU PRINCIPAL</button></section></div>}
  </>;
}
