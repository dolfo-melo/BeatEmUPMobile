import {useCallback,useEffect,useRef,useState} from 'react';
import {DuelEngine,DUEL_INITIAL} from './DuelEngine';
import {STAGE_WIDTH,STAGE_HEIGHT} from '../game/viewport';
import {STORY_BACKGROUND} from '../story/StoryEngine';
import {audioManager,ThemeType} from '../game/AudioManager';
import {STORY_SOUNDS} from '../story/FightFeedback';
import MobileControls from '../MobileControls';
import './duel.css';
interface Props{onMenu:()=>void;portrait:boolean;requestLandscape:()=>void}
export default function DuelMode({onMenu,portrait,requestLandscape}:Props){
  const canvas=useRef<HTMLCanvasElement>(null),engine=useRef<DuelEngine|null>(null);
  const [stats,setStats]=useState(DUEL_INITIAL),[run,setRun]=useState(0);
  const input=useCallback((keys:Set<string>)=>engine.current?.setTouchKeys(keys),[]);
  useEffect(()=>{
    if(!canvas.current)return;
    const instance=new DuelEngine(canvas.current,setStats);engine.current=instance;
    if(portrait)instance.pause();audioManager.playTheme(ThemeType.PHASE_1,true);audioManager.preloadSfx(STORY_SOUNDS);
    return()=>{instance.cleanup();engine.current=null;audioManager.pauseMusic();};
  },[run]);
  useEffect(()=>{if(portrait)engine.current?.pause();},[portrait]);
  useEffect(()=>{if(stats.paused||stats.phase==='matchEnd'||portrait)audioManager.pauseMusic();else audioManager.playTheme(ThemeType.PHASE_1,true);},[stats.paused,stats.phase,portrait]);
  const overlay=stats.paused||stats.phase==='matchEnd';
  const active=!overlay&&!portrait&&stats.phase==='fight';
  const unlock=()=>{if(active)audioManager.unlock(ThemeType.PHASE_1);};
  const retry=()=>{setStats(DUEL_INITIAL);setRun(x=>x+1);audioManager.unlock(ThemeType.PHASE_1);};
  const bar=(name:string,hp:number,wins:number,enemy=false)=><div className={`duel-health ${enemy?'opponent':''}`}><div className="duel-health-label"><b>{name}</b><span>{hp}</span></div><div className="duel-hp-track"><div style={{width:`${Math.max(0,hp)}%`}}/></div><div className="duel-rounds">{[0,1].map(i=><i key={i} className={i<wins?'won':''}/>)}</div></div>;
  return <main className="play-screen duel-screen" onPointerDownCapture={unlock} onPointerUpCapture={unlock}>
    <div className="arena-backdrop" style={{backgroundImage:`url('${STORY_BACKGROUND}')`}}/>
    <div className="arena"><canvas ref={canvas} width={STAGE_WIDTH} height={STAGE_HEIGHT} aria-label="Luta um contra um na orla"/></div>
    <header className="duel-hud">{bar('PROTAGONISTA',stats.hp,stats.playerWins)}<div className="duel-clock"><small>ROUND {stats.round}</small><strong className={stats.timer<=10?'urgent':''}>{String(stats.timer).padStart(2,'0')}</strong></div>{bar('BÊBADO',stats.enemyHp,stats.enemyWins,true)}<button className="duel-pause" aria-label="Pausar" onClick={()=>engine.current?.togglePause()}>Ⅱ</button></header>
    {stats.phase==='intro'&&!overlay&&<div className="duel-instruction">MOVIMENTO LATERAL · JAB · FORTE · ESQUIVA · DEFESA</div>}
    <MobileControls enabled={active} onInput={input} guard specialUnlocked={false} specialCooldown={0}/>
    {overlay&&<div className="game-overlay"><section><h2>{stats.phase==='matchEnd'?stats.playerWins>stats.enemyWins?'VITÓRIA!':'DERROTA':'PAUSADO'}</h2><p>{stats.playerWins} — {stats.enemyWins} · PROTAGONISTA × BÊBADO</p>{stats.paused&&<button className="primary" onClick={()=>{audioManager.unlock(ThemeType.PHASE_1);engine.current?.togglePause();}}>CONTINUAR</button>}<button onClick={retry}>NOVA LUTA</button><button onClick={onMenu}>MENU PRINCIPAL</button></section></div>}
    {portrait&&<div className="portrait-overlay"><strong>Gire o celular</strong><button className="primary" onClick={requestLandscape}>Tela cheia</button><button onClick={onMenu}>Menu</button></div>}
  </main>;
}
