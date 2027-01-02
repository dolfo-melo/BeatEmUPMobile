import {useCallback,useEffect,useRef,useState} from 'react';
import {StoryEngine,STORY_BACKGROUND,STORY_FALLBACK,REINFORCEMENT_TOTAL} from './StoryEngine';
import StoryCinematic from './StoryCinematic';
import {preloadStoryArt} from './StoryFighterArt';
import {STORY_SOUNDS} from './FightFeedback';
import type {StoryStats} from './StoryEngine';
import {STEPS} from './tutorial';
import {STAGE_WIDTH,STAGE_HEIGHT} from '../game/viewport';
import {audioManager,ThemeType} from '../game/AudioManager';
import MobileControls from '../MobileControls';
import './story.css';
import MotionComic from './MotionComic';
import OrlaExploration from './OrlaExploration';
import {readCheckpoint,saveCheckpoint,chapterScene} from './exploration';
import type {Checkpoint} from './exploration';

const INITIAL:StoryStats={step:'move',hp:100,enemyHp:70,enemyMax:70,lost:false,paused:false};
const INTRO='/story/chapter-1/intro.mp4';
const WAVE_INITIAL:StoryStats={step:'reinforcements',hp:100,enemyHp:81,enemyMax:81,lost:false,paused:false,defeated:0,total:REINFORCEMENT_TOTAL,wave:1};
type Scene='intro'|'tutorial'|'call'|'reinforcements'|'chapter'|'comic'|'explore'|'kiosk'|'departure'|'travel'|'barra'|'myth'|'mangue'|'sighting'|'finale'|'end';
interface Props{onMenu:()=>void;onNewDemo:()=>void;portrait:boolean;muted:boolean;volume:number;requestLandscape:()=>void}
export default function StoryChapter({onMenu,onNewDemo,portrait,muted,volume,requestLandscape}:Props){
  useEffect(()=>{preloadStoryArt();audioManager.preloadSfx(STORY_SOUNDS);},[]);
  const [scene,setScene]=useState<Scene>('intro');
  const [checkpoint,setCheckpoint]=useState<Checkpoint>('orla');
  const [saved,setSaved]=useState(()=>readCheckpoint(localStorage));
  const reach=(value:Checkpoint)=>{saveCheckpoint(localStorage,value);setCheckpoint(value);setSaved(value);};
  const [stats,setStats]=useState(INITIAL);
  const [run,setRun]=useState(0);
  const [blocked,setBlocked]=useState(false);
  const [videoUnavailable,setVideoUnavailable]=useState(false);
  const [playingVideo,setPlayingVideo]=useState(false);
  const video=useRef<HTMLVideoElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const engine=useRef<StoryEngine|null>(null);
  const startTutorial=useCallback(()=>{video.current?.pause();setScene('tutorial');setStats(INITIAL);},[]);
  const startWave=useCallback(()=>{setStats(WAVE_INITIAL);setScene('reinforcements');},[]);
  const finishChapter=useCallback(()=>{setScene('comic');},[]);
  const replay=()=>{setStats(INITIAL);setScene('intro');setRun(x=>x+1);};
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
    if((scene!=='tutorial'&&scene!=='reinforcements')||!canvas.current)return;
    const e=new StoryEngine(canvas.current,setStats,scene==='reinforcements'?'reinforcements':'guided');engine.current=e;
    if(portrait)e.pause();
    audioManager.playTheme(ThemeType.PHASE_1,true);
    return()=>{e.cleanup();engine.current=null;audioManager.pauseMusic();};
  },[scene,run]);
  useEffect(()=>{if(portrait)engine.current?.pause();},[portrait]);
  useEffect(()=>{
    if(scene!=='tutorial'&&scene!=='reinforcements')return;
    if(stats.paused||stats.step==='complete'||stats.lost||portrait)audioManager.pauseMusic();
    else audioManager.playTheme(ThemeType.PHASE_1,true);
  },[scene,stats.paused,stats.step,stats.lost,portrait]);
  useEffect(()=>{
    if(stats.step!=='complete')return;
    if(scene==='tutorial')setScene('call');
    else if(scene==='reinforcements')setScene('chapter');
  },[scene,stats.step]);
  const restart=()=>{setStats(scene==='reinforcements'?WAVE_INITIAL:INITIAL);setRun(x=>x+1);audioManager.unlock(ThemeType.PHASE_1);};
  const resume=()=>{if(!portrait){audioManager.unlock(ThemeType.PHASE_1);engine.current?.togglePause();}};
  const guide=STEPS.find(s=>s.id===stats.step);
  const overlay=stats.paused||stats.lost||stats.step==='complete';
  const isWave=scene==='reinforcements';
  const unlock=()=>{if(!overlay&&!portrait)audioManager.unlock(ThemeType.PHASE_1);};
  return <main className="play-screen story-screen" data-step={scene==='tutorial'||scene==='reinforcements'?stats.step:undefined}>
    {scene==='intro'?<>
      <div className="story-intro arena">
        {!videoUnavailable?<video ref={video} src={INTRO} playsInline preload="auto" onEnded={startTutorial} onError={()=>setVideoUnavailable(true)} onPlaying={()=>{setPlayingVideo(true);setBlocked(false);}} onPause={()=>setPlayingVideo(false)} aria-label="Cutscene: o encontro na orla de Aramar"/>:<div className="story-text-intro" style={{backgroundImage:`url('${STORY_BACKGROUND}')`}}><div><p>Um fim de tarde tranquilo em Aramar. O protagonista descansa num banco da praça.</p><p><b>CAPANGA:</b> “E aí, parceiro, tem um pega? Tem trocado? É baseado?”</p><p><b>PROTAGONISTA:</b> “Já falei que não. Me deixa em paz.”</p><button className="primary" onClick={()=>{audioManager.unlock(ThemeType.PHASE_1);startTutorial();}}>COMEÇAR TUTORIAL</button></div></div>}
        <div className="story-cinematic-title"><small>PRÓLOGO · TUTORIAL</small><strong>CONFUSÃO NA ORLA</strong><span>Aramar · Praça da orla</span></div>
        {!videoUnavailable&&!playingVideo&&<div className="story-video-play"><button className="primary" onClick={tryVideo}>{blocked?'TENTAR REPRODUZIR':'ASSISTIR INTRO'}</button></div>}
      </div>
      <div className="story-intro-actions"><button onClick={onMenu}>MENU</button>{saved&&<button onClick={()=>{video.current?.pause();setCheckpoint(saved);setScene(chapterScene(saved));}}>CONTINUAR HISTÓRIA</button>}<button className="primary" onClick={()=>{audioManager.unlock(ThemeType.PHASE_1);startTutorial();}}>PULAR ▶</button></div>
    </>:scene==='call'||scene==='chapter'?<StoryCinematic key={scene} kind={scene} portrait={portrait} onDone={scene==='call'?startWave:finishChapter} onMenu={onMenu}/>:scene==='comic'||scene==='kiosk'||scene==='departure'||scene==='myth'||scene==='sighting'||scene==='finale'?<MotionComic key={scene} kind={scene==='comic'?'prologue':scene} portrait={portrait} onMenu={onMenu} onDone={()=>{if(scene==='comic'){reach('orla');setScene('explore');}else if(scene==='kiosk'){reach('kiosk');setScene('explore');}else if(scene==='departure'){reach('departure');setScene('travel');}else if(scene==='myth'){reach('mangue');setScene('mangue');}else if(scene==='sighting'){setScene('finale');}else{reach('complete');setScene('end');}}}/>:scene==='explore'||scene==='travel'||scene==='barra'||scene==='mangue'?<OrlaExploration key={scene} stage={scene==='explore'?'orla':scene} checkpoint={checkpoint} portrait={portrait} onMenu={onMenu} onKiosk={()=>setScene('kiosk')} onDeparture={()=>{if(scene==='explore')setScene('departure');else if(scene==='travel'){reach('barra');setScene('barra');}else if(scene==='barra')setScene('myth');else{reach('sighting');setScene('sighting');}}}/>:scene==='end'?<>
      <div className="arena-backdrop" style={{backgroundImage:`url('${STORY_BACKGROUND}')`}}/>
      <div className="game-overlay story-result"><section>
        <h2>O MISTÉRIO DO MANGUE</h2><p>{REINFORCEMENT_TOTAL} DE {REINFORCEMENT_TOTAL} REFORÇOS DERROTADOS</p>
        <p>Capítulo 1 · Confusão na Orla</p><p>Os pescadores não estavam inventando. Algo se aproxima de Aramar.</p>
        <p>Checkpoint salvo. Continuação no próximo capítulo.</p><button className="primary" onClick={onNewDemo}>JOGAR NOVA DEMO</button><button onClick={onMenu}>MENU PRINCIPAL</button><button onClick={()=>{reach('departure');setScene('travel');}}>REFAZER TRAVESSIA</button><button onClick={replay}>REPETIR TUTORIAL</button>
      </section></div>
    </>:<>
      <div className="arena-backdrop"  style={{backgroundImage:`url('${STORY_BACKGROUND}'), url('${STORY_FALLBACK}')`}}/>
      <div className="arena"><canvas ref={canvas} width={STAGE_WIDTH} height={STAGE_HEIGHT} tabIndex={0} aria-label="Tutorial de combate na praça de Aramar"/></div>
      <div className="story-hud">
        <div className="health hud-panel"><div className="hud-label"><span>PROTAGONISTA</span><b>{Math.ceil(stats.hp)}%</b></div><div className="bar"><div className={stats.hp<35?'low':''} style={{width:`${stats.hp}%`}}/></div></div>
        <div className="story-location hud-panel"><b>{isWave?'REFORÇOS':'DUELO NA ORLA'}</b><span>{isWave?'ONDA '+(stats.wave??1)+'/2':'PRAÇA DA ORLA'}</span></div>
        <div className="story-hud-right"><div className="health hud-panel"><div className="hud-label"><span>{isWave?'DERROTADOS':'BÊBADO'}</span><b>{isWave?`${stats.defeated??0}/${REINFORCEMENT_TOTAL}`:Math.max(0,stats.enemyHp)}</b></div><div className="bar"><div className={isWave?'':'low'} style={{width:`${isWave?(stats.defeated??0)/REINFORCEMENT_TOTAL*100:Math.max(0,stats.enemyHp/stats.enemyMax*100)}%`}}/></div></div><button aria-label="Pausar" onClick={()=>engine.current?.togglePause()}>Ⅱ</button></div>
      </div>
      {isWave&&!overlay&&<section className="tutorial-card" aria-live="polite"><div className="tutorial-progress">{Array.from({length:REINFORCEMENT_TOTAL},(_,i)=><i key={i} className={i<(stats.defeated??0)?'active':''}/>)}</div><b>ÚLTIMO DESAFIO · {stats.defeated??0}/{REINFORCEMENT_TOTAL}</b><span>Combine golpes e esquiva. Não fique cercado!</span><small className="tutorial-keyboard">WASD · J · K · L</small></section>}
      {guide&&!overlay&&<section className="tutorial-card" aria-live="polite"><div className="tutorial-progress">{STEPS.map((s,i)=><i key={s.id} className={i<=STEPS.indexOf(guide)?'active':''}/>)}</div><b>{guide.title}</b><span>{guide.hint}</span><small className="tutorial-keyboard">{guide.keyboard}</small></section>}
      <div className="story-input-wrap" onPointerDownCapture={unlock} onPointerUpCapture={unlock}><MobileControls enabled={!overlay&&!portrait} specialUnlocked={false} specialCooldown={0} onInput={input}/></div>
      {overlay&&<div className="game-overlay story-result"><section>
        <h2>{stats.step==='complete'?'VITÓRIA!':stats.lost?'K.O.!':'PAUSADO'}</h2>
        {stats.step==='complete'?<p>{isWave?'Reforços derrotados.':'O capanga recua...'}</p>:stats.lost?<p>Tente novamente. Use a esquiva quando o capanga atacar.</p>:<p>Capítulo 1 · Praça da orla</p>}
        {stats.paused&&!stats.lost&&stats.step!=='complete'&&<button className="primary" onClick={resume}>CONTINUAR</button>}
        <button className={stats.lost?'primary':''} onClick={restart}>{isWave?'REPETIR REFORÇOS':'REPETIR TUTORIAL'}</button><button onClick={onMenu}>MENU PRINCIPAL</button>
      </section></div>}
    </>}
    {portrait&&<div className="portrait-overlay"><strong>Gire o celular</strong><span>Continue o capítulo na horizontal.</span><button className="primary" onClick={requestLandscape}>Tela cheia</button><button onClick={onMenu}>Menu principal</button></div>}
  </main>;
}
