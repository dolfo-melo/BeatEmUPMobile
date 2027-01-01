import {useCallback,useEffect,useRef,useState} from 'react';
import {StoryEngine,STORY_BACKGROUND,STORY_FALLBACK} from './StoryEngine';
import type {StoryStats} from './StoryEngine';
import {STEPS} from './tutorial';
import {STAGE_WIDTH,STAGE_HEIGHT} from '../game/viewport';
import {audioManager,ThemeType} from '../game/AudioManager';
import MobileControls from '../MobileControls';
import './story.css';

const INITIAL:StoryStats={step:'move',hp:100,enemyHp:70,enemyMax:70,lost:false,paused:false};
const INTRO='/story/chapter-1/intro.mp4';
interface Props{onMenu:()=>void;portrait:boolean;muted:boolean;volume:number;requestLandscape:()=>void}
export default function StoryChapter({onMenu,portrait,muted,volume,requestLandscape}:Props){
  const [scene,setScene]=useState<'intro'|'tutorial'>('intro');
  const [stats,setStats]=useState(INITIAL);
  const [run,setRun]=useState(0);
  const [blocked,setBlocked]=useState(false);
  const [videoUnavailable,setVideoUnavailable]=useState(false);
  const [playingVideo,setPlayingVideo]=useState(false);
  const video=useRef<HTMLVideoElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const engine=useRef<StoryEngine|null>(null);
  const startTutorial=useCallback(()=>{video.current?.pause();setScene('tutorial');setStats(INITIAL);},[]);
  const input=useCallback((keys:Set<string>)=>engine.current?.setTouchKeys(keys),[]);
  const tryVideo=useCallback(()=>{
    if(video.current&&!portrait)void video.current.play().then(()=>setBlocked(false)).catch(()=>setBlocked(true));
  },[portrait]);
  useEffect(()=>{
    if(scene!=='intro'||videoUnavailable)return;
    audioManager.pauseMusic();
    if(video.current){video.current.volume=volume;video.current.muted=muted;}
    if(!portrait)tryVideo();else video.current?.pause();
    const visibility=()=>{if(document.hidden)video.current?.pause();};
    document.addEventListener('visibilitychange',visibility);
    return()=>document.removeEventListener('visibilitychange',visibility);
  },[scene,portrait,tryVideo,volume,muted,videoUnavailable]);
  useEffect(()=>{
    if(scene!=='tutorial'||!canvas.current)return;
    const e=new StoryEngine(canvas.current,setStats);engine.current=e;
    if(portrait)e.pause();
    audioManager.playTheme(ThemeType.PHASE_1,true);
    return()=>{e.cleanup();engine.current=null;audioManager.pauseMusic();};
  },[scene,run]);
  useEffect(()=>{if(portrait)engine.current?.pause();},[portrait]);
  useEffect(()=>{
    if(scene!=='tutorial')return;
    if(stats.paused||stats.step==='complete'||stats.lost||portrait)audioManager.pauseMusic();
    else audioManager.playTheme(ThemeType.PHASE_1,true);
  },[scene,stats.paused,stats.step,stats.lost,portrait]);
  const restart=()=>{setStats(INITIAL);setRun(x=>x+1);audioManager.unlock(ThemeType.PHASE_1);};
  const resume=()=>{if(!portrait){audioManager.unlock(ThemeType.PHASE_1);engine.current?.togglePause();}};
  const guide=STEPS.find(s=>s.id===stats.step);
  const overlay=stats.paused||stats.lost||stats.step==='complete';
  const unlock=()=>{if(!overlay&&!portrait)audioManager.unlock(ThemeType.PHASE_1);};
  return <main className="play-screen story-screen" data-step={stats.step}>
    {scene==='intro'?<>
      <div className="story-intro arena">
        {!videoUnavailable?<video ref={video} src={INTRO} playsInline preload="auto" onEnded={startTutorial} onError={()=>setVideoUnavailable(true)} onPlaying={()=>{setPlayingVideo(true);setBlocked(false);}} onPause={()=>setPlayingVideo(false)} aria-label="Cutscene: o encontro na orla de Aramar"/>:<div className="story-text-intro" style={{backgroundImage:`url('${STORY_BACKGROUND}')`}}><div><p>Um fim de tarde tranquilo em Aramar. O protagonista descansa num banco da praça.</p><p><b>CAPANGA:</b> “E aí, parceiro, tem um pega? Tem trocado? É baseado?”</p><p><b>PROTAGONISTA:</b> “Já falei que não. Me deixa em paz.”</p><button className="primary" onClick={()=>{audioManager.unlock(ThemeType.PHASE_1);startTutorial();}}>COMEÇAR TUTORIAL</button></div></div>}
        <div className="story-cinematic-title"><small>CAPÍTULO 1</small><strong>CONFUSÃO NA ORLA</strong><span>Aramar · Praça da orla</span></div>
        {!videoUnavailable&&!playingVideo&&<div className="story-video-play"><button className="primary" onClick={tryVideo}>{blocked?'TENTAR REPRODUZIR':'ASSISTIR INTRO'}</button></div>}
      </div>
      <div className="story-intro-actions"><button onClick={onMenu}>MENU</button><button className="primary" onClick={()=>{audioManager.unlock(ThemeType.PHASE_1);startTutorial();}}>PULAR ▶</button></div>
    </>:<>
      <div className="arena-backdrop" style={{backgroundImage:`url('${STORY_BACKGROUND}'), url('${STORY_FALLBACK}')`}}/>
      <div className="arena"><canvas ref={canvas} width={STAGE_WIDTH} height={STAGE_HEIGHT} tabIndex={0} aria-label="Tutorial de combate na praça de Aramar"/></div>
      <div className="story-hud">
        <div className="health hud-panel"><div className="hud-label"><span>PROTAGONISTA</span><b>{Math.ceil(stats.hp)}%</b></div><div className="bar"><div className={stats.hp<35?'low':''} style={{width:`${stats.hp}%`}}/></div></div>
        <div className="story-location hud-panel"><b>CAPÍTULO 1</b><span>PRAÇA DA ORLA</span></div>
        <div className="story-hud-right"><div className="health hud-panel"><div className="hud-label"><span>CAPANGA</span><b>{Math.max(0,stats.enemyHp)}</b></div><div className="bar"><div className="low" style={{width:`${Math.max(0,stats.enemyHp/stats.enemyMax*100)}%`}}/></div></div><button aria-label="Pausar" onClick={()=>engine.current?.togglePause()}>Ⅱ</button></div>
      </div>
      {guide&&!overlay&&<section className="tutorial-card" aria-live="polite"><div className="tutorial-progress">{STEPS.map((s,i)=><i key={s.id} className={i<=STEPS.indexOf(guide)?'active':''}/>)}</div><b>{guide.title}</b><span>{guide.hint}</span><small className="tutorial-keyboard">{guide.keyboard}</small></section>}
      <div className="story-input-wrap" onPointerDownCapture={unlock} onPointerUpCapture={unlock}><MobileControls enabled={!overlay&&!portrait} specialUnlocked={false} specialCooldown={0} onInput={input}/></div>
      {overlay&&<div className="game-overlay story-result"><section>
        <h2>{stats.step==='complete'?'TUTORIAL CONCLUÍDO':stats.lost?'K.O.!':'PAUSADO'}</h2>
        {stats.step==='complete'?<><p>CAPANGA: “Tu ainda vai se ver com o Maromba!”</p><p>Capítulo 1 · Continua...</p></>:stats.lost?<p>Tente novamente. Use a esquiva quando o capanga atacar.</p>:<p>Capítulo 1 · Praça da orla</p>}
        {stats.paused&&!stats.lost&&stats.step!=='complete'&&<button className="primary" onClick={resume}>CONTINUAR</button>}
        <button className={stats.lost?'primary':''} onClick={restart}>REPETIR TUTORIAL</button><button onClick={onMenu}>MENU PRINCIPAL</button>
      </section></div>}
    </>}
    {portrait&&<div className="portrait-overlay"><strong>Gire o celular</strong><span>Continue o capítulo na horizontal.</span><button className="primary" onClick={requestLandscape}>Tela cheia</button><button onClick={onMenu}>Menu principal</button></div>}
  </main>;
}
