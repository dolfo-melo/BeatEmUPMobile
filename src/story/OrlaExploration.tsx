import {useEffect,useRef,useState,useCallback} from 'react';
import {Entity} from '../game/Entity';
import {EntityState} from '../types';
import {drawStoryFighter,preloadStoryArt} from './StoryFighterArt';
import {cameraFor,spawn,walkStep,near,KIOSK_X,GROUND,VIEW_WIDTH,STAGES,initialMangue,mangueStep,clearedMangue,emptyCombat,attackPose,initialRiver,riverStep,riverArrived,RIVER_LENGTH} from './exploration';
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
  const touch=useRef(new Set<string>()),keyboard=useRef(new Set<string>()),position=useRef(spawn(checkpoint)),battle=useRef<MangueState>(initialMangue()),river=useRef(initialRiver());
  const jumpQueued=useRef(false),actionQueued=useRef(false),combatQueued=useRef(new Set<string>());
  const [paused,setPaused]=useState(false),[target,setTarget]=useState(false),[loadError,setLoadError]=useState(false),[health,setHealth]=useState(100),[defeated,setDefeated]=useState(0),[progress,setProgress]=useState(0);
  const goal=stage==='orla'&&checkpoint==='orla'?KIOSK_X:STAGES[stage].goal;
  const hostile=stage==='mangue'||stage==='travel';
  const combat=true;
  const input=useCallback((keys:Set<string>)=>{if(keys.has('Space')&&!touch.current.has('Space'))jumpQueued.current=true;if(keys.has('KeyE')&&!touch.current.has('KeyE'))actionQueued.current=true;for(const key of ['KeyJ','KeyK','KeyL'])if(keys.has(key)&&!touch.current.has(key))combatQueued.current.add(key);touch.current=keys;},[]);
  const action=()=>{if(paused||portrait||health<=0)return;const s=position.current;if(stage==='travel'?!riverArrived(river.current):!near(s.x,s.y,goal)||hostile&&!clearedMangue(battle.current))return;
    if(stage==='orla'&&checkpoint==='orla')onKiosk();else onDeparture();};
  const actionRef=useRef(action);actionRef.current=action;
  const reset=()=>{position.current=spawn(checkpoint);river.current=initialRiver();battle.current=stage==='mangue'?initialMangue():emptyCombat();setHealth(100);setDefeated(0);setTarget(false);setProgress(0);jumpQueued.current=false;actionQueued.current=false;combatQueued.current.clear();};
  useEffect(()=>{reset();},[checkpoint,stage]);
  useEffect(()=>{if(portrait)setPaused(true);},[portrait]);
  useEffect(()=>{
    const cv=canvas.current,ctx=cv?.getContext('2d');if(!ctx)return;
    preloadStoryArt();const bg=new Image(),npc=new Image();
    bg.onerror=()=>setLoadError(true);bg.src=paths[stage];if(stage==='orla'){npc.onerror=()=>setLoadError(true);npc.src='/story/exploration/coconut-vendor.webp';}
    const actor=new Entity(0,0,100);actor.scale=.9;
    const enemies=initialMangue().enemies.map(()=>{const e=new Entity(0,0,42);e.scale=.45;return e;});
    let frame=0,last=0,cam=cameraFor(position.current.x,STAGES[stage].width),lastTarget=false,lastProgress=-1,lastHp=100,lastDefeated=0;
    const down=(e:KeyboardEvent)=>{if(['ArrowLeft','ArrowRight','Space','KeyA','KeyD','KeyE','KeyJ','KeyK','KeyL'].includes(e.code)){e.preventDefault();if(!e.repeat&&e.code==='Space')jumpQueued.current=true;if(!e.repeat&&e.code==='KeyE')actionQueued.current=true;if(!e.repeat&&['KeyJ','KeyK','KeyL'].includes(e.code))combatQueued.current.add(e.code);keyboard.current.add(e.code);}};
    const up=(e:KeyboardEvent)=>keyboard.current.delete(e.code);
    const clear=()=>{keyboard.current.clear();touch.current.clear();jumpQueued.current=false;actionQueued.current=false;combatQueued.current.clear();setPaused(true);};
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);
    document.addEventListener('visibilitychange',clear);
    const draw=(time:number)=>{
      const dt=last?Math.min(.05,(time-last)/1000):0;last=time;
      const keys=new Set([...keyboard.current,...touch.current,...combatQueued.current]);combatQueued.current.clear();
      if(!paused&&!portrait&&!document.hidden&&battle.current.hp>0){
        position.current=walkStep(position.current,keys,jumpQueued.current,dt,stage);jumpQueued.current=false;
        if(stage==='travel'){river.current=riverStep(river.current,position.current,keys,dt);battle.current=river.current.battle;}else battle.current=mangueStep(battle.current,position.current,keys,dt,stage);
        if(actionQueued.current){actionQueued.current=false;actionRef.current();}
      }
      const s=position.current,b=battle.current;
      const nextTarget=stage==='travel'?riverArrived(river.current):near(s.x,s.y,goal)&&(!hostile||clearedMangue(b));
      if(nextTarget!==lastTarget){lastTarget=nextTarget;setTarget(nextTarget);}
      const pct=Math.min(100,Math.round(stage==='travel'?river.current.distance/RIVER_LENGTH*100:s.x/goal*100));if(pct!==lastProgress){lastProgress=pct;setProgress(pct);}
      if(hostile){if(b.hp!==lastHp){lastHp=b.hp;setHealth(b.hp);}const n=b.enemies.filter(e=>e.hp<=0).length;if(n!==lastDefeated){lastDefeated=n;setDefeated(n);}}
      cam+=(cameraFor(s.x,STAGES[stage].width)-cam)*Math.min(1,dt*6);
      ctx.fillStyle='#101827';ctx.fillRect(0,0,VIEW_WIDTH,612);
      ctx.save();ctx.translate(-cam,0);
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
      if(combat)for(let i=0;i<b.enemies.length;i++){
        const e=b.enemies[i];if(e.hp<=0)continue;const art=enemies[i];art.x=e.x;art.y=GROUND;art.facing=s.x<e.x?-1:1;
        const state=e.hit>0?EntityState.HIT:e.strike>0?EntityState.ATTACKING_JAB:e.wind>0?EntityState.WINDING_UP:EntityState.WALKING;if(art.state!==state)art.setState(state);if(!paused&&!portrait)art.update(dt*60);
        ctx.save();ctx.filter='hue-rotate(35deg) saturate(.75) brightness(.78)';drawStoryFighter(ctx,art,'crab',true,false,false,e.strike>0?{progress:1-e.strike/.28,active:e.strike>.12}:undefined);ctx.restore();
        ctx.fillStyle='#14251b';ctx.fillRect(e.x-22,GROUND-106,44,5);ctx.fillStyle=e.wind>0?'#fbbf24':'#a3e635';ctx.fillRect(e.x-22,GROUND-106,44*e.hp/42,5);
      }
      actor.x=s.x;actor.y=s.y;actor.facing=s.facing;
      const pose=attackPose(b);
      const state=b.hurt>0?EntityState.HIT:b.dodge>0?EntityState.DODGING:b.attack>0?(b.attackKind==='strong'?EntityState.ATTACKING_STRAIGHT:EntityState.ATTACKING_JAB):Math.abs(s.vx)>12?EntityState.WALKING:EntityState.IDLE;
      // setState resets non-looping animation counters; only transition on a change.
      if(actor.state!==state)actor.setState(state);
      if(!paused&&!portrait){if(state===EntityState.IDLE||state===EntityState.WALKING)actor.update(dt*60);else actor.visualTime+=dt*60;}
      drawStoryFighter(ctx,actor,'hero',false,false,false,b.attack>0?pose:b.dodge>0?{progress:1-b.dodge/.45,active:false}:undefined);
      if(pose.active&&b.hurt===0){ctx.save();ctx.globalAlpha=.42;ctx.strokeStyle='#f9dfaa';ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(s.x+s.facing*45,s.y-84,35,13,s.facing*.2,0,Math.PI*2);ctx.stroke();ctx.restore();}
      ctx.fillStyle='#facc15';ctx.strokeStyle='#17212f';ctx.lineWidth=4;ctx.textAlign='center';ctx.font='bold 18px system-ui';
      const label=stage==='orla'?(checkpoint==='orla'?'▼ QUIOSQUE':'▼ SAÍDA PARA O MANGUE'):stage==='travel'?'▼ BARRA DOS MANGUES':stage==='barra'?'▼ OUÇA O RELATO':'▼ ALGO NO MANGUE';
      if(stage==='travel'?riverArrived(river.current):!hostile||clearedMangue(b)){ctx.strokeText(label,goal,GROUND-218);ctx.fillText(label,goal,GROUND-218);}
      ctx.restore();frame=requestAnimationFrame(draw);
    };
    frame=requestAnimationFrame(draw);
    return()=>{cancelAnimationFrame(frame);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',clear);keyboard.current.clear();touch.current.clear();jumpQueued.current=false;actionQueued.current=false;combatQueued.current.clear();};
  },[checkpoint,stage,paused,portrait,goal,combat]);
  const instruction=stage==='orla'?(checkpoint==='orla'?'Encontre o senhor do quiosque.':'Siga até a saída para Barra dos Mangues.'):stage==='travel'?(defeated<4?'Travessia de barco · Defenda o convés das criaturas.':'Continue até o cais de Barra dos Mangues.'):stage==='barra'?'Vá ao cais e ouça o relato dos pescadores.':defeated<4?'Enfrente as criaturas estranhas do mangue.':'Aproxime-se do fim da passarela.';
  const button=stage==='orla'?(checkpoint==='orla'?'CONVERSAR COM O SENHOR':'SEGUIR PARA O MANGUE'):stage==='travel'?'ENTRAR NA CIDADE':stage==='barra'?'OUVIR RELATO':'INVESTIGAR O AVISTAMENTO';
  return <>
    <div className="arena exploration-arena"><canvas ref={canvas} width={1088} height={612} aria-label={descriptions[stage]}/></div>
    <div className="explore-hud"><div className="hud-panel"><b>{descriptions[stage]}</b><span>{instruction}</span><small>{hostile?`VIDA ${health}% · CRIATURAS ${defeated}/4${stage==='travel'?' · RIO '+progress+'%':''}`:`Checkpoint salvo · ${progress}%`}</small></div><button onClick={()=>setPaused(true)} aria-label="Pausar exploração">PAUSA</button></div>
    {loadError&&<div className="explore-error" role="alert">Um asset da área não carregou.</div>}
    <MobileControls exploration mangue={combat} onInput={input} enabled={!paused&&!portrait&&health>0} specialUnlocked={false} specialCooldown={0}/>
    {target&&!paused&&!portrait&&health>0&&<button className="primary explore-interact" onClick={action}>{button}</button>}
    {(paused||health<=0)&&!portrait&&<div className="game-overlay story-result"><section><h2>{health<=0?'DERROTADO':'PAUSADO'}</h2>{health>0&&<button className="primary" onClick={()=>setPaused(false)}>CONTINUAR</button>}<button onClick={()=>{reset();setPaused(false);}}>VOLTAR AO CHECKPOINT</button><button onClick={onMenu}>MENU PRINCIPAL</button></section></div>}
  </>;
}
