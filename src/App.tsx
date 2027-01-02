import { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/GameEngine';
import { STAGE_WIDTH, STAGE_HEIGHT } from './game/viewport';
import type { GameStats } from './types';
import { audioManager, ThemeType } from './game/AudioManager';
import MobileControls from './MobileControls';
import StoryChapter from './story/StoryChapter';
import DuelMode from './duel/DuelMode';
import DuelSetup from './duel/DuelSetup';
import {DEFAULT_DUEL} from './duel/roster';
import {arcadeArena,ARAMAR_STAGES} from './game/arenas';
import type {DuelConfig} from './duel/roster';
import './index.css';
import './arcade-ui.css';

const initialStats: GameStats = {
  hp:100,maxHp:100,chaos:0,multiplier:1,phase:1,streak:0,targetChaos:100,
  specialCooldown:0,specialUnlocked:false,isBossActive:false,isVictory:false,
  isVictoryTransition:false,isGameOver:false,isPaused:false
};
function requestLandscape() {
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    void document.documentElement.requestFullscreen().then(() => {
      const orientation = screen.orientation as (ScreenOrientation & {lock?: (value:string)=>Promise<void>}) | undefined;
      return orientation?.lock?.('landscape');
    }).catch(() => {});
  }
}
function themeFor(playing: boolean, stats: GameStats) {
  return !playing || stats.isPaused ? ThemeType.MENU : stats.hp<=0 ? ThemeType.DEFEAT :
    stats.isVictory || stats.isVictoryTransition ? ThemeType.VICTORY :
    stats.isBossActive ? (stats.phase===3?ThemeType.BOSS_1:ThemeType.BOSS_2) :
    ThemeType[`PHASE_${stats.phase}` as keyof typeof ThemeType] || ThemeType.PHASE_1;
}

export default function App(){
  const canvas=useRef<HTMLCanvasElement>(null);
  const engine=useRef<GameEngine|null>(null);
  const [playing,setPlaying]=useState(false);
  const [story,setStory]=useState(false);
  const [duel,setDuel]=useState(false);
  const [section,setSection]=useState<'beat'|'duel'>('beat');
  const [remix,setRemix]=useState(false);
  const [duelConfig,setDuelConfig]=useState<DuelConfig>(DEFAULT_DUEL);
  const [run,setRun]=useState(0);
  const [stats,setStats]=useState(initialStats);
  const [volume,setVolume]=useState(.4);
  const [muted,setMuted]=useState(false);
  const [portrait,setPortrait]=useState(false);
  const input=useCallback((keys:Set<string>)=>engine.current?.setTouchKeys(keys),[]);
  const theme=themeFor(playing,stats);
  useEffect(()=>{
    const query=window.matchMedia('(orientation: portrait) and (pointer: coarse)');
    const check=()=>{setPortrait(query.matches);if(query.matches)engine.current?.pause();};
    check();query.addEventListener('change',check);
    return()=>query.removeEventListener('change',check);
  },[]);
  useEffect(()=>{
    if(!playing||!canvas.current)return;
    setStats(initialStats);
    const instance=new GameEngine(canvas.current,setStats,remix);
    engine.current=instance;
    if(portrait)instance.pause();
    canvas.current.focus({preventScroll:true});
    return()=>{instance.cleanup();if(engine.current===instance)engine.current=null;};
  },[playing,run,remix]);
  useEffect(()=>{
    if(story){audioManager.pauseMusic();return;}
    if(duel)return;
    audioManager.playTheme(theme,true);
    const visibility=()=>{if(document.hidden)audioManager.pauseMusic();else audioManager.playTheme(theme,true);};
    document.addEventListener('visibilitychange',visibility);
    return()=>document.removeEventListener('visibilitychange',visibility);
  },[theme,story,duel]);
  useEffect(()=>{audioManager.setVolume(volume);audioManager.setMusicMute(muted);},[volume,muted]);
  const toggleMusic=()=>{audioManager.setMusicMute(!muted);setMuted(!muted);audioManager.unlock(theme);};
  const start=(enhanced=false)=>{setRemix(enhanced);setStory(false);audioManager.unlock(ThemeType.PHASE_1);requestLandscape();setStats(initialStats);setPlaying(true);setRun(x=>x+1);};
  const startStory=()=>{audioManager.pauseMusic();requestLandscape();setStory(true);};
  const startDuel=()=>{audioManager.unlock(ThemeType.PHASE_1);requestLandscape();setDuel(true);};
  const leaveDuel=()=>{setDuel(false);audioManager.unlock(ThemeType.MENU);};
  const leaveStory=()=>{setStory(false);audioManager.unlock(ThemeType.MENU);};
  const resume=()=>{if(!portrait){audioManager.unlock(themeFor(true,{...stats,isPaused:false}));engine.current?.togglePause();}};
  const menu=()=>{audioManager.unlock(ThemeType.MENU);setPlaying(false);};
  const overlay=stats.isPaused||stats.isGameOver||stats.isVictory;
  const hp=Math.max(0,Math.min(100,stats.hp/stats.maxHp*100));
  const special=Math.max(0,Math.min(100,(1-stats.specialCooldown)*100));
  const config=<div className="audio-settings"><button onClick={toggleMusic} aria-pressed={!muted}>{muted?'♪ Music OFF':'♪ Music ON'}</button><label>Volume <input type="range" min="0" max="1" step=".01" value={volume} onChange={e=>{audioManager.unlock(theme);setVolume(+e.target.value);}}/></label></div>;
  if(duel)return <DuelMode onMenu={leaveDuel} portrait={portrait} requestLandscape={requestLandscape} config={duelConfig}/>;
  if(story)return <StoryChapter onMenu={leaveStory} onNewDemo={()=>start(true)} portrait={portrait} muted={muted} volume={volume} requestLandscape={requestLandscape}/>;
  if(!playing)return <main className="menu-screen" onPointerDown={()=>audioManager.unlock(theme)} onPointerUpCapture={()=>audioManager.unlock(theme)}>
    <section className={`menu-panel mode-panel ${section==='duel'?'duel-panel':''}`}>
      <header className="arcade-brand"><div className="brand-title"><h1><span>SUNSET</span><span>BRAWLER</span></h1><span className="chaos-badge">CHAOS BEACH</span><p className="version">v0.7.7 ALPHA · MOBILE</p></div><div aria-hidden="true" className="brand-art"><i className="brand-rival"/><i className="brand-hero"/></div></header>
      <div className="mode-body">
        <div className="mode-tabs" role="tablist" aria-label="Modos de jogo"><button role="tab" aria-selected={section==='beat'} onClick={()=>setSection('beat')}>BEAT 'EM UP</button><button role="tab" aria-selected={section==='duel'} onClick={()=>setSection('duel')}>LUTA STREET FIGHT</button></div>
        {section==='beat'?<nav>
          <button className="primary mode-link featured" onClick={()=>start(true)}><strong>NOVA DEMO</strong><small>5 arenas · Costa de Aramar</small></button>
          <button className="primary mode-link story-link" onClick={startStory}><strong>MODO HISTÓRIA</strong><small>Capítulo 1 · Confusão na orla</small></button>
          <button className="classic-button mode-link" onClick={()=>start(false)}><strong>DEMO CLÁSSICA</strong><small>Arcade original · 5 fases</small></button>
          <p className="manual">Joystick · Jab · Forte · Esquiva · Especial</p>
        </nav>:<DuelSetup config={duelConfig} onChange={setDuelConfig} onStart={startDuel}/>}
        {config}
      </div>
      <footer>Created by Rodolfo Melo</footer>
    </section>
    {portrait&&<div className="rotate-notice">Gire o celular para jogar na horizontal.</div>}
  </main>;
  return <main className="play-screen" onPointerDown={()=>audioManager.unlock(theme)} onPointerUpCapture={()=>audioManager.unlock(theme)}>
    <div className="arena-backdrop" style={{backgroundImage:`url('${arcadeArena(stats.phase,remix).path}')`}}/>
    <div className="arena"><canvas ref={canvas} width={STAGE_WIDTH} height={STAGE_HEIGHT} tabIndex={0} aria-label="Arena de combate 16:9"/></div>
    <header className="hud">
      <div className="health hud-panel"><div className="hud-label"><span>VIDA</span><b>{Math.ceil(hp)}%</b></div><div className="bar"><div className={hp<35?'low':''} style={{width:`${hp}%`}}/></div>
        <div className="special"><span>ESPECIAL</span><div className="special-bar"><i style={{width:`${stats.specialUnlocked?special:0}%`}}/></div><b>{!stats.specialUnlocked?'FASE 3':stats.specialCooldown>0?'WAIT':'READY'}</b></div></div>
      <div className="score hud-panel"><span className="hud-label">CHAOS POINTS</span><strong>{stats.chaos.toString().padStart(6,'0')}</strong><div className="phase"><b>FASE {stats.phase}/5</b>{remix&&<span className="arena-location">{ARAMAR_STAGES[stats.phase-1]?.name}</span>}<span>META {stats.targetChaos}</span></div></div>
      <div className="right-hud"><div className="streak hud-panel"><span>COMBO</span><strong>{stats.streak}</strong></div><div className={`mult ${stats.multiplier>1?'boost':''}`}><span>MULT.</span><strong>x{stats.multiplier}</strong></div><div className="hud-buttons"><button aria-label={muted?'Ativar música':'Silenciar música'} aria-pressed={!muted} onClick={toggleMusic}>{muted?'♪×':'♪'}</button><button aria-label="Pausar" onClick={()=>engine.current?.togglePause()}>Ⅱ</button></div></div>
    </header>
    {stats.isBossActive&&<div className="boss-alert">⚠ BOSS</div>}
    <MobileControls enabled={!overlay&&!portrait} specialUnlocked={stats.specialUnlocked} specialCooldown={stats.specialCooldown} onInput={input}/>
    {overlay&&<div className={`game-overlay ${stats.isGameOver?'defeat':stats.isVictory?'victory':''}`}><section><h2>{stats.isGameOver?'K.O.!':stats.isVictory?'VICTORY!':'PAUSED'}</h2><p>CHAOS POINTS · {stats.chaos}</p>{stats.isPaused&&<button className="primary" onClick={resume} disabled={portrait}>CONTINUAR</button>}<button onClick={()=>start(remix)}>REINICIAR</button><button onClick={menu}>MENU PRINCIPAL</button>{config}</section></div>}
    {portrait&&<div className="portrait-overlay"><strong>Gire o celular</strong><span>O jogo foi pausado. Continue na horizontal.</span><button className="primary" onClick={requestLandscape}>Tela cheia</button><button onClick={menu}>Menu principal</button></div>}
  </main>;
}
