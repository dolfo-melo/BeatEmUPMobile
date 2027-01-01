import { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/GameEngine';
import type { GameStats } from './types';
import { audioManager, ThemeType } from './game/AudioManager';
import MobileControls from './MobileControls';
import './index.css';

const initialStats: GameStats = {
  hp: 100, maxHp: 100, chaos: 0, multiplier: 1, phase: 1, streak: 0,
  targetChaos: 100, specialCooldown: 0, specialUnlocked: false,
  isBossActive: false, isVictory: false, isVictoryTransition: false, isGameOver: false, isPaused: false
};
function requestLandscape() {
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    void document.documentElement.requestFullscreen().then(() => {
      const orientation = screen.orientation as (ScreenOrientation & {lock?: (value:string)=>Promise<void>}) | undefined;
      return orientation?.lock?.('landscape');
    }).catch(() => {});
  }
}

export default function App(){
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<GameEngine|null>(null);
  const [playing, setPlaying] = useState(false);
  const [run, setRun] = useState(0);
  const [stats, setStats] = useState(initialStats);
  const [volume, setVolume] = useState(.4);
  const [muted, setMuted] = useState(false);
  const [portrait, setPortrait] = useState(false);
  const input = useCallback((keys:Set<string>) => engine.current?.setTouchKeys(keys), []);
  useEffect(() => {
    const query = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
    const check = () => {setPortrait(query.matches); if(query.matches) engine.current?.pause();};
    check(); query.addEventListener('change', check);
    return () => query.removeEventListener('change', check);
  }, []);
  useEffect(() => {
    if (!playing || !canvas.current) return;
    setStats(initialStats);
    const instance = new GameEngine(canvas.current, setStats);
    engine.current = instance;
    if (portrait) instance.pause();
    canvas.current.focus({preventScroll:true});
    return () => {instance.cleanup(); if(engine.current===instance) engine.current=null;};
  // Orientation changes pause the existing engine, rather than recreating the match.
  }, [playing, run]);
  useEffect(() => {
    const theme = !playing || stats.isPaused ? ThemeType.MENU : stats.hp <= 0 ? ThemeType.DEFEAT :
      stats.isVictory || stats.isVictoryTransition ? ThemeType.VICTORY :
      stats.isBossActive ? (stats.phase===3?ThemeType.BOSS_1:ThemeType.BOSS_2) :
      ThemeType[`PHASE_${stats.phase}` as keyof typeof ThemeType] || ThemeType.PHASE_1;
    if (playing) void audioManager.playTheme(theme, true);
  }, [playing,stats.isPaused,stats.hp<=0,stats.isVictory,stats.isVictoryTransition,stats.isBossActive,stats.phase]);
  useEffect(() => {audioManager.setVolume(volume); audioManager.setMusicMute(muted);}, [volume, muted]);
  const start = () => {
    requestLandscape();
    void audioManager.init();
    setStats(initialStats); setPlaying(true); setRun(x=>x+1);
  };
  const resume = () => { if(!portrait) engine.current?.togglePause(); };
  const overlay = stats.isPaused || stats.isGameOver || stats.isVictory;
  const config = <div className="audio-settings"><label>Volume <input type="range" min="0" max="1" step=".01" value={volume} onChange={e=>setVolume(+e.target.value)}/></label><button onClick={()=>setMuted(x=>!x)}>{muted?'Som desligado':'Som ligado'}</button></div>;
  if (!playing) return <main className="menu-screen">
    <section className="menu-panel">
      <header><p className="eyebrow">CAOS BEACH</p><h1>SUNSET<br/>BRAWLER</h1><p className="version">MOBILE · v0.1 ALPHA</p></header>
      <nav><button onClick={start}><strong>JOGAR</strong><small>Sirigaba Beach · 5 fases</small></button>
        <p className="manual">Movimento · Jab · Golpe forte · Esquiva · Especial</p>
        <p className="keyboard-hint">Teclado: WASD · J / K · L · E · Esc</p></nav>
      <footer>{config}</footer>
    </section>
    <div className="rotate-notice">Gire o celular para jogar na horizontal.</div>
  </main>;
  return <main className="play-screen">
    <div className="arena">
      <canvas ref={canvas} width={800} height={600} tabIndex={0} aria-label="Arena de combate"/>
    </div>
    <header className="hud">
      <div className="health"><span>{Math.max(0,Math.ceil(stats.hp))}% HP</span><div className="bar"><div style={{width:`${Math.max(0,Math.min(100,stats.hp/stats.maxHp*100))}%`}}/></div></div>
      <div className="score"><strong>{stats.chaos.toString().padStart(6,'0')}</strong><small>Fase {stats.phase}/5 · Meta {stats.targetChaos} · x{stats.multiplier}</small></div>
      <button aria-label="Pausar" onClick={()=>engine.current?.togglePause()}>Ⅱ</button>
    </header>
    {stats.isBossActive && <div className="boss-alert">CHEFE!</div>}
    <MobileControls enabled={!overlay&&!portrait} specialUnlocked={stats.specialUnlocked} specialCooldown={stats.specialCooldown} onInput={input}/>
    {overlay && <div className="game-overlay"><section><h2>{stats.isGameOver?'K.O.':stats.isVictory?'VITÓRIA':'PAUSADO'}</h2><p>Pontuação: {stats.chaos}</p>{stats.isPaused&&<button onClick={resume} disabled={portrait}>Continuar</button>}<button onClick={()=>{setStats(initialStats);setRun(x=>x+1);}}>Reiniciar</button><button onClick={()=>setPlaying(false)}>Menu principal</button>{config}</section></div>}
    {portrait && <div className="portrait-overlay"><strong>Gire o celular</strong><span>O jogo foi pausado. Continue na horizontal.</span><button onClick={requestLandscape}>Tela cheia</button><button onClick={()=>setPlaying(false)}>Menu principal</button></div>}
  </main>;
}
