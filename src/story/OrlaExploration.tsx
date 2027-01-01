import {useEffect,useRef,useState} from 'react';
import {Entity} from '../game/Entity';
import {EntityState} from '../types';
import {drawStoryFighter,preloadStoryArt} from './StoryFighterArt';
import {cameraFor,spawn,walkStep,near,KIOSK_X,EXIT_X,GROUND,WORLD_WIDTH,VIEW_WIDTH} from './exploration';
import type {Checkpoint} from './exploration';
import MobileControls from '../MobileControls';
import {useCallback} from 'react';
export default function OrlaExploration({checkpoint,portrait,onKiosk,onDeparture,onMenu}:{checkpoint:Checkpoint;portrait:boolean;onKiosk:()=>void;onDeparture:()=>void;onMenu:()=>void}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const touch=useRef(new Set<string>()),keyboard=useRef(new Set<string>()),position=useRef(spawn(checkpoint));
  const [paused,setPaused]=useState(false),[target,setTarget]=useState<'kiosk'|'exit'|null>(null),[loadError,setLoadError]=useState(false);
  const input=useCallback((keys:Set<string>)=>{touch.current=keys;},[]);
  const action=()=>{if(paused||portrait)return;const s=position.current;if(near(s.x,s.y,KIOSK_X)&&checkpoint==='orla')onKiosk();else if(near(s.x,s.y,EXIT_X)&&checkpoint==='kiosk')onDeparture();};
  const actionRef=useRef(action);actionRef.current=action;
  useEffect(()=>{position.current=spawn(checkpoint);},[checkpoint]);
  useEffect(()=>{if(portrait)setPaused(true);},[portrait]);
  useEffect(()=>{
    const cv=canvas.current,ctx=cv?.getContext('2d');if(!ctx)return;
    preloadStoryArt();const bg=new Image(),npc=new Image();bg.src='/story/exploration/aramar-promenade.webp';npc.src='/story/exploration/coconut-vendor.webp';bg.onerror=()=>setLoadError(true);npc.onerror=()=>setLoadError(true);
    const actor=new Entity(0,0,100);actor.scale=.9;
    let frame=0,last=0,jumpHeld=false,interactHeld=false,cam=cameraFor(position.current.x),lastTarget:string|null=null;
    const down=(e:KeyboardEvent)=>{if(['ArrowLeft','ArrowRight','ArrowUp','Space','KeyA','KeyD','KeyW','KeyE','KeyJ'].includes(e.code)){e.preventDefault();keyboard.current.add(e.code);}};
    const up=(e:KeyboardEvent)=>keyboard.current.delete(e.code);
    const clear=()=>{keyboard.current.clear();touch.current.clear();setPaused(true);};
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);
    document.addEventListener('visibilitychange',clear);
    const draw=(time:number)=>{
      const dt=last?Math.min(.05,(time-last)/1000):0;last=time;
      const keys=new Set([...keyboard.current,...touch.current]);
      const jump=keys.has('Space')||keys.has('ArrowUp')||keys.has('KeyW')||keys.has('KeyJ');
      const interact=keys.has('KeyE')||keys.has('KeyK');
      if(!paused&&!portrait&&!document.hidden){
        position.current=walkStep(position.current,keys,jump&&!jumpHeld,dt);
        if(interact&&!interactHeld)actionRef.current();
      }
      jumpHeld=jump;interactHeld=interact;
      const s=position.current;
      const nextTarget=checkpoint==='orla'&&near(s.x,s.y,KIOSK_X)?'kiosk':checkpoint==='kiosk'&&near(s.x,s.y,EXIT_X)?'exit':null;
      if(nextTarget!==lastTarget){lastTarget=nextTarget;setTarget(nextTarget);}
      cam+=(cameraFor(s.x)-cam)*Math.min(1,dt*9);
      ctx.fillStyle='#101827';ctx.fillRect(0,0,VIEW_WIDTH,612);
      ctx.save();ctx.translate(-cam,0);
      if(bg.complete&&bg.naturalWidth)ctx.drawImage(bg,0,0,WORLD_WIDTH,612);
      if(npc.complete&&npc.naturalWidth){const h=170,w=h*npc.naturalWidth/npc.naturalHeight;ctx.drawImage(npc,KIOSK_X-w/2,GROUND-35-h,w,h);}
      actor.x=s.x;actor.y=s.y;actor.facing=s.facing;actor.setState(keys.has('KeyA')||keys.has('KeyD')||keys.has('ArrowLeft')||keys.has('ArrowRight')?EntityState.WALKING:EntityState.IDLE);
      if(!paused&&!portrait)actor.update(dt*60);drawStoryFighter(ctx,actor,'hero',true,false,false);
      const x=checkpoint==='orla'?KIOSK_X:EXIT_X;
      ctx.fillStyle='#facc15';ctx.strokeStyle='#17212f';ctx.lineWidth=4;ctx.textAlign='center';ctx.font='bold 18px system-ui';const label=checkpoint==='orla'?'▼ QUIOSQUE':'▼ SAÍDA PARA O MANGUE';ctx.strokeText(label,x,GROUND-218);ctx.fillText(label,x,GROUND-218);ctx.restore();
      frame=requestAnimationFrame(draw);
    };
    frame=requestAnimationFrame(draw);
    return()=>{cancelAnimationFrame(frame);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',clear);keyboard.current.clear();touch.current.clear();};
  },[checkpoint,paused,portrait]);
  return <>
    <div className="arena exploration-arena"><canvas ref={canvas} width={1088} height={612} aria-label="Orla de Aramar, exploração lateral"/></div>
    <div className="explore-hud"><div className="hud-panel"><b>ARAMAR · ORLA</b><span>{checkpoint==='orla'?'Encontre o senhor do quiosque.':'Siga até a saída para Barra dos Mangues.'}</span><small>Checkpoint salvo</small></div><button onClick={()=>setPaused(true)} aria-label="Pausar exploração">PAUSA</button></div>
    {loadError&&<div className="explore-error" role="alert">Um asset da orla não carregou.</div>}
    <MobileControls exploration onInput={input} enabled={!paused&&!portrait} specialUnlocked={false} specialCooldown={0}/>
    {target&&!paused&&!portrait&&<button className="primary explore-interact" onClick={action}>{target==='kiosk'?'CONVERSAR COM O SENHOR':'SEGUIR PARA O MANGUE'}</button>}
    {paused&&!portrait&&<div className="game-overlay story-result"><section><h2>PAUSADO</h2><button className="primary" onClick={()=>setPaused(false)}>CONTINUAR</button><button onClick={()=>{position.current=spawn(checkpoint);setPaused(false);}}>VOLTAR AO CHECKPOINT</button><button onClick={onMenu}>MENU PRINCIPAL</button></section></div>}
  </>;
}
