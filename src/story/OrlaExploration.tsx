import {useEffect,useRef,useState,useCallback} from 'react';
import {Entity} from '../game/Entity';
import {EntityState} from '../types';
import {drawStoryFighter,preloadStoryArt} from './StoryFighterArt';
import {cameraFor,spawn,walkStep,near,KIOSK_X,GROUND,VIEW_WIDTH,STAGES,initialMangue,mangueStep,clearedMangue} from './exploration';
import type {Checkpoint,Stage,MangueState} from './exploration';
import MobileControls from '../MobileControls';
const descriptions={orla:'ARAMAR · ORLA',travel:'TRAVESSIA · CAMINHO COSTEIRO',barra:'BARRA DOS MANGUES · CHEGADA',mangue:'BARRA DOS MANGUES · MANGUE'};
const paths={orla:'/story/exploration/aramar-promenade.webp',travel:'/background/mobile/phase-3.webp',barra:'/background/mobile/phase-4.webp',mangue:'/story/comics/C03.webp'};
const ready=(img:HTMLImageElement)=>img.complete&&img.naturalWidth>0;
function plank(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number){
 ctx.fillStyle='#36261b';ctx.fillRect(x,y,w,h);ctx.fillStyle='#886440';ctx.fillRect(x,y,w,7);
 ctx.strokeStyle='#21170f';ctx.lineWidth=2;for(let i=0;i<w;i+=45){ctx.strokeRect(x+i,y,Math.min(45,w-i),7);ctx.fillStyle='#c09a6b';ctx.fillRect(x+i+7,y+9,3,3);}
}
export default function OrlaExploration({checkpoint,stage='orla',portrait,onKiosk,onDeparture,onMenu}:{checkpoint:Checkpoint;stage?:Stage;portrait:boolean;onKiosk:()=>void;onDeparture:()=>void;onMenu:()=>void}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const touch=useRef(new Set<string>()),keyboard=useRef(new Set<string>()),position=useRef(spawn(checkpoint)),battle=useRef<MangueState>(initialMangue());
  const jumpQueued=useRef(false),actionQueued=useRef(false);
  const [paused,setPaused]=useState(false),[target,setTarget]=useState(false),[loadError,setLoadError]=useState(false),[health,setHealth]=useState(100),[defeated,setDefeated]=useState(0),[progress,setProgress]=useState(0);
  const goal=stage==='orla'&&checkpoint==='orla'?KIOSK_X:STAGES[stage].goal;
  const combat=stage==='mangue';
  const input=useCallback((keys:Set<string>)=>{if(keys.has('Space')&&!touch.current.has('Space'))jumpQueued.current=true;if(keys.has('KeyE')&&!touch.current.has('KeyE'))actionQueued.current=true;touch.current=keys;},[]);
  const action=()=>{if(paused||portrait||health<=0)return;const s=position.current;if(!near(s.x,s.y,goal)||combat&&!clearedMangue(battle.current))return;
    if(stage==='orla'&&checkpoint==='orla')onKiosk();else onDeparture();};
  const actionRef=useRef(action);actionRef.current=action;
  const reset=()=>{position.current=spawn(checkpoint);battle.current=initialMangue();setHealth(100);setDefeated(0);setTarget(false);setProgress(0);jumpQueued.current=false;actionQueued.current=false;};
  useEffect(()=>{reset();},[checkpoint,stage]);
  useEffect(()=>{if(portrait)setPaused(true);},[portrait]);
  useEffect(()=>{
    const cv=canvas.current,ctx=cv?.getContext('2d');if(!ctx)return;
    preloadStoryArt();const bg=new Image(),npc=new Image(),coast=new Image();
    bg.onerror=()=>setLoadError(true);bg.src=paths[stage];if(stage==='orla'){npc.onerror=()=>setLoadError(true);npc.src='/story/exploration/coconut-vendor.webp';}
    if(stage==='travel')coast.src='/background/mobile/phase-5.webp';
    const actor=new Entity(0,0,100);actor.scale=.9;
    const enemies=initialMangue().enemies.map(()=>{const e=new Entity(0,0,42);e.scale=.45;return e;});
    let frame=0,last=0,cam=cameraFor(position.current.x,STAGES[stage].width),lastTarget=false,lastProgress=-1,lastHp=100,lastDefeated=0;
    const down=(e:KeyboardEvent)=>{if(['ArrowLeft','ArrowRight','Space','KeyA','KeyD','KeyE','KeyJ','KeyK','KeyL'].includes(e.code)){e.preventDefault();if(!e.repeat&&e.code==='Space')jumpQueued.current=true;if(!e.repeat&&e.code==='KeyE')actionQueued.current=true;keyboard.current.add(e.code);}};
    const up=(e:KeyboardEvent)=>keyboard.current.delete(e.code);
    const clear=()=>{keyboard.current.clear();touch.current.clear();jumpQueued.current=false;actionQueued.current=false;setPaused(true);};
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);
    document.addEventListener('visibilitychange',clear);
    const draw=(time:number)=>{
      const dt=last?Math.min(.05,(time-last)/1000):0;last=time;
      const keys=new Set([...keyboard.current,...touch.current]);
      if(!paused&&!portrait&&!document.hidden&&battle.current.hp>0){
        position.current=walkStep(position.current,keys,jumpQueued.current,dt,stage);jumpQueued.current=false;
        if(combat)battle.current=mangueStep(battle.current,position.current,keys,dt);
        if(actionQueued.current){actionQueued.current=false;actionRef.current();}
      }
      const s=position.current,b=battle.current;
      const nextTarget=near(s.x,s.y,goal)&&(!combat||clearedMangue(b));
      if(nextTarget!==lastTarget){lastTarget=nextTarget;setTarget(nextTarget);}
      const pct=Math.min(100,Math.round(s.x/goal*100));if(pct!==lastProgress){lastProgress=pct;setProgress(pct);}
      if(combat){if(b.hp!==lastHp){lastHp=b.hp;setHealth(b.hp);}const n=b.enemies.filter(e=>e.hp<=0).length;if(n!==lastDefeated){lastDefeated=n;setDefeated(n);}}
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
          ctx.drawImage(bg,0,0,1710,612);
          if(ready(coast)){ctx.save();ctx.translate(1710,0);ctx.scale(-1,1);ctx.drawImage(coast,0,0,1710,612);ctx.restore();}
          ctx.fillStyle='rgba(80,45,20,.10)';ctx.fillRect(0,GROUND,STAGES.travel.width,157);
          for(const p of STAGES.travel.platforms)plank(ctx,p.left,p.y,p.right-p.left,GROUND-p.y+12);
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
        art.setState(e.hit>0?EntityState.HIT:e.wind>0?EntityState.WINDING_UP:EntityState.WALKING);art.update(dt*60);
        ctx.save();ctx.filter='hue-rotate(35deg) saturate(.75) brightness(.78)';drawStoryFighter(ctx,art,'crab',true,false,false);ctx.restore();
        ctx.fillStyle='#14251b';ctx.fillRect(e.x-22,GROUND-106,44,5);ctx.fillStyle=e.wind>0?'#fbbf24':'#a3e635';ctx.fillRect(e.x-22,GROUND-106,44*e.hp/42,5);
      }
      actor.x=s.x;actor.y=s.y;actor.facing=s.facing;
      actor.setState(combat&&b.hurt>0?EntityState.HIT:combat&&b.dodge>0?EntityState.DODGING:combat&&b.attack>0?(b.attackKind==='strong'?EntityState.ATTACKING_STRAIGHT:EntityState.ATTACKING_JAB):Math.abs(s.vx)>12?EntityState.WALKING:EntityState.IDLE);
      if(!paused&&!portrait)actor.update(dt*60);drawStoryFighter(ctx,actor,'hero',false,false,false);
      ctx.fillStyle='#facc15';ctx.strokeStyle='#17212f';ctx.lineWidth=4;ctx.textAlign='center';ctx.font='bold 18px system-ui';
      const label=stage==='orla'?(checkpoint==='orla'?'▼ QUIOSQUE':'▼ SAÍDA PARA O MANGUE'):stage==='travel'?'▼ BARRA DOS MANGUES':stage==='barra'?'▼ OUÇA O RELATO':'▼ ALGO NO MANGUE';
      if(!combat||clearedMangue(b)){ctx.strokeText(label,goal,GROUND-218);ctx.fillText(label,goal,GROUND-218);}
      ctx.restore();frame=requestAnimationFrame(draw);
    };
    frame=requestAnimationFrame(draw);
    return()=>{cancelAnimationFrame(frame);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',clear);keyboard.current.clear();touch.current.clear();jumpQueued.current=false;actionQueued.current=false;};
  },[checkpoint,stage,paused,portrait,goal,combat]);
  const instruction=stage==='orla'?(checkpoint==='orla'?'Encontre o senhor do quiosque.':'Siga até a saída para Barra dos Mangues.'):stage==='travel'?'Atravesse o caminho costeiro. Pule os obstáculos baixos.':stage==='barra'?'Vá ao cais e ouça o relato dos pescadores.':defeated<4?'Enfrente as criaturas estranhas do mangue.':'Aproxime-se do fim da passarela.';
  const button=stage==='orla'?(checkpoint==='orla'?'CONVERSAR COM O SENHOR':'SEGUIR PARA O MANGUE'):stage==='travel'?'ENTRAR NA CIDADE':stage==='barra'?'OUVIR RELATO':'INVESTIGAR O AVISTAMENTO';
  return <>
    <div className="arena exploration-arena"><canvas ref={canvas} width={1088} height={612} aria-label={descriptions[stage]}/></div>
    <div className="explore-hud"><div className="hud-panel"><b>{descriptions[stage]}</b><span>{instruction}</span><small>{combat?`VIDA ${health}% · CRIATURAS ${defeated}/4`:`Checkpoint salvo · ${progress}%`}</small></div><button onClick={()=>setPaused(true)} aria-label="Pausar exploração">PAUSA</button></div>
    {loadError&&<div className="explore-error" role="alert">Um asset da área não carregou.</div>}
    <MobileControls exploration mangue={combat} onInput={input} enabled={!paused&&!portrait&&health>0} specialUnlocked={false} specialCooldown={0}/>
    {target&&!paused&&!portrait&&health>0&&<button className="primary explore-interact" onClick={action}>{button}</button>}
    {(paused||health<=0)&&!portrait&&<div className="game-overlay story-result"><section><h2>{health<=0?'DERROTADO':'PAUSADO'}</h2>{health>0&&<button className="primary" onClick={()=>setPaused(false)}>CONTINUAR</button>}<button onClick={()=>{reset();setPaused(false);}}>VOLTAR AO CHECKPOINT</button><button onClick={onMenu}>MENU PRINCIPAL</button></section></div>}
  </>;
}
