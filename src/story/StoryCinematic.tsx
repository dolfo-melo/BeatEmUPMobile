import {useEffect,useRef,useState} from 'react';
import {Player} from '../game/Player';
import {drawStoryFighter,preloadStoryArt} from './StoryFighterArt';
import {Enemy} from '../game/Enemy';
import {EntityState} from '../types';
import {STAGE_WIDTH,STAGE_HEIGHT,coverCrop} from '../game/viewport';
import {STORY_BACKGROUND,STORY_FALLBACK} from './StoryEngine';
import {audioManager,ThemeType} from '../game/AudioManager';
import {CINEMATICS,beatAt,cinematicDuration} from './cinematicScript';
import type {CinematicKind} from './cinematicScript';

const smooth=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
interface Props{kind:CinematicKind;portrait:boolean;onDone:()=>void;onMenu:()=>void}
export default function StoryCinematic({kind,portrait,onDone,onMenu}:Props){
  const canvas=useRef<HTMLCanvasElement>(null);
  const elapsed=useRef(0);
  const done=useRef(false);
  const [beat,setBeat]=useState(0);
  const [paused,setPaused]=useState(false);
  const complete=()=>{if(!done.current){done.current=true;onDone();}};
  const finishRef=useRef(complete);
  finishRef.current=complete;
  useEffect(()=>{
    if(portrait||paused){audioManager.pauseMusic();return;}
    audioManager.playTheme(ThemeType.PHASE_1,true);
    const ctx=canvas.current?.getContext('2d');if(!ctx)return;preloadStoryArt();
    const bg=new Image();bg.onerror=()=>{bg.onerror=null;bg.src=STORY_FALLBACK;};bg.src=STORY_BACKGROUND;
    const player=new Player(390,480);
    const caller=new Enemy(640,480,'#ef4444',false,30);caller.facing=-1;
    const maromba=new Enemy(875,430,'#fde68a',true,200,1.15);maromba.facing=-1;
    const group=Array.from({length:6},(_,i)=>new Enemy(0,0,'#ef4444',false,27));
    let frame=0,last=0,lastBeat=-1,lastAnim=0;
    const draw=(time:number)=>{
      if(!last)last=time;
      const delta=Math.min(50,Math.max(0,time-last));last=time;
      if(!document.hidden)elapsed.current+=delta;
      const t=elapsed.current;
      if(t>=cinematicDuration(kind)){finishRef.current();return;}
      const b=beatAt(kind,t);
      if(b!==lastBeat){lastBeat=b;setBeat(b);}
      const actors:(Player|Enemy)[]=[player];
      let focus=STAGE_WIDTH/2,zoom=1;
      if(kind==='call'){
        // Injured capanga backs away, signals, then six figures enter from both sides.
        player.x=390;player.y=470;player.facing=1;player.setState(EntityState.IDLE);
        caller.x=610+smooth(t/2600)*150;caller.y=470;caller.facing=-1;
        caller.setState(t<2600?EntityState.WALKING:EntityState.IDLE);
        actors.push(caller);
        const arrival=smooth((t-3000)/4700);
        if(t>=3000)group.forEach((e,i)=>{
          const fromLeft=i<3;
          const targetX=fromLeft?110+i*60:920+(i-3)*50;
          const startX=fromLeft?-125-i*70:STAGE_WIDTH+130+(i-3)*70;
          e.x=startX+(targetX-startX)*arrival;e.y=350+(i%3)*82;
          e.facing=fromLeft?1:-1;e.setState(arrival<1?EntityState.WALKING:EntityState.IDLE);
          actors.push(e);
        });
        zoom=1+0.10*(1-smooth((t-3000)/2100));focus=590;
      }else{
        // Quiet aftermath: walking towards the kiosks, then chapter title reveal.
        const walk=smooth((t-2700)/6500);
        player.x=430+walk*210;player.y=480;player.facing=1;
        player.setState(t>2700&&t<9200?EntityState.WALKING:EntityState.IDLE);
        zoom=1+0.12*smooth(t/9000);focus=540+walk*230;
        if(b>=2){actors.push(maromba);maromba.setState(EntityState.IDLE);focus=750;player.setState(EntityState.IDLE);}
      }
      if(t-lastAnim>15){actors.forEach(e=>e.update());lastAnim=t;}
      ctx.save();ctx.fillStyle='#0f172a';ctx.fillRect(0,0,STAGE_WIDTH,STAGE_HEIGHT);
      const center=Math.max(STAGE_WIDTH/(2*zoom),Math.min(STAGE_WIDTH-STAGE_WIDTH/(2*zoom),focus));
      ctx.translate(STAGE_WIDTH/2,STAGE_HEIGHT/2);ctx.scale(zoom,zoom);ctx.translate(-center,-STAGE_HEIGHT/2);
      if(bg.complete&&bg.naturalWidth){const c=coverCrop(bg.naturalWidth,bg.naturalHeight);ctx.drawImage(bg,c.x,c.y,c.w,c.h,0,0,STAGE_WIDTH,STAGE_HEIGHT);}
      actors.sort((a,b)=>a.y-b.y).forEach(e=>{if(e===player)drawStoryFighter(ctx,e,'hero');else if(e===caller)drawStoryFighter(ctx,e,'drunk');else if(e===maromba)drawStoryFighter(ctx,e,'boss1');else drawStoryFighter(ctx,e,group.indexOf(e as Enemy)%2===0?'drunk':'rival',true);});ctx.restore();
      // Speech marker above the caller rather than an extra sprite animation.
      if(kind==='call'&&b===1){ctx.save();ctx.font='bold 32px system-ui';ctx.fillStyle='#facc15';ctx.strokeStyle='#0f172a';ctx.lineWidth=5;const x=(caller.x-center)*zoom+STAGE_WIDTH/2;const y=(caller.y-170-STAGE_HEIGHT/2)*zoom+STAGE_HEIGHT/2;ctx.strokeText('!',x,y);ctx.fillText('!',x,y);ctx.restore();}
      if(kind==='chapter'&&b===3){ctx.fillStyle='rgba(2,6,23,.35)';ctx.fillRect(0,0,STAGE_WIDTH,STAGE_HEIGHT);}
      frame=requestAnimationFrame(draw);
    };
    const visibility=()=>{if(document.hidden){audioManager.pauseMusic();setPaused(true);}};
    document.addEventListener('visibilitychange',visibility);
    frame=requestAnimationFrame(draw);
    return()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',visibility);audioManager.pauseMusic();};
  },[kind,portrait,paused]);
  const line=CINEMATICS[kind][beat];
  return <>
    <div className="arena-backdrop" style={{backgroundImage:`url('${STORY_BACKGROUND}')`}}/>
    <div className="arena story-cinematic">
      <canvas ref={canvas} width={STAGE_WIDTH} height={STAGE_HEIGHT} aria-label={kind==='call'?'Capanga convoca reforços':'Abertura do Capítulo 1'}/>
      <div className="cinematic-letterbox top"/><div className="cinematic-letterbox bottom"/>
      <div className="cinematic-caption" aria-live="polite"><b>{line.speaker}</b><span>{line.line}</span></div>
      {kind==='chapter'&&beat===2&&<div className="chapter-reveal"><small>CAPÍTULO 1</small><strong>CONFUSÃO NA ORLA</strong><span>Aramar · Fim de tarde</span></div>}
      {paused&&<div className="story-video-play"><button className="primary" onClick={()=>{audioManager.unlock(ThemeType.PHASE_1);setPaused(false);}}>CONTINUAR CENA</button></div>}
    </div>
    <div className="story-intro-actions"><button onClick={onMenu}>MENU</button><button className="primary" onClick={complete}>PULAR ▶</button></div>
  </>;
}
