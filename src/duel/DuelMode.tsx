import {useCallback,useEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import {DuelEngine,DUEL_INITIAL} from './DuelEngine';
import type {DuelStats} from './DuelEngine';
import {STAGE_WIDTH,STAGE_HEIGHT} from '../game/viewport';
import {FIGHTERS,ARENAS} from './roster';
import type {DuelConfig,FighterId} from './roster';
import {specialFor} from './specials';
import {audioManager,ThemeType} from '../game/AudioManager';
import {STORY_SOUNDS} from '../story/FightFeedback';
import MobileControls from '../MobileControls';
import './duel.css';
interface Props{onMenu:()=>void;portrait:boolean;requestLandscape:()=>void;config:DuelConfig}
export default function DuelMode({onMenu,portrait,requestLandscape,config}:Props){
  const canvas=useRef<HTMLCanvasElement>(null),engine=useRef<DuelEngine|null>(null);
  const [stats,setStats]=useState<DuelStats>({...DUEL_INITIAL,timer:config.roundSeconds}),[run,setRun]=useState(0);
  const input=useCallback((keys:Set<string>)=>engine.current?.setTouchKeys(keys),[]);
  useEffect(()=>{
    if(!canvas.current)return;
    const instance=new DuelEngine(canvas.current,setStats,config);engine.current=instance;
    if(portrait)instance.pause();audioManager.playTheme(ThemeType.PHASE_1,true);audioManager.preloadSfx(STORY_SOUNDS);
    return()=>{instance.cleanup();engine.current=null;audioManager.pauseMusic();};
  },[run]);
  useEffect(()=>{if(portrait)engine.current?.pause();},[portrait]);
  useEffect(()=>{if(stats.paused||stats.phase==='matchEnd'||portrait)audioManager.pauseMusic();else audioManager.playTheme(ThemeType.PHASE_1,true);},[stats.paused,stats.phase,portrait]);
  const playerSpecial=specialFor(config.player);
  const overlay=stats.paused||stats.phase==='matchEnd';
  const active=!overlay&&!portrait&&stats.phase==='fight';
  const unlock=()=>{if(active)audioManager.unlock(ThemeType.PHASE_1);};
  const retry=()=>{setStats({...DUEL_INITIAL,timer:config.roundSeconds});setRun(x=>x+1);audioManager.unlock(ThemeType.PHASE_1);};
  const bar=(id:FighterId,hp:number,wins:number,energy:number,casting:boolean,enemy=false)=>{
    const ability=specialFor(id);
    return <div className={`duel-health ${enemy?'opponent':''}`}>
      <span className="duel-portrait" style={{backgroundImage:`url('/story/fighters/${id}.webp')`}} aria-hidden="true"/>
      <div className="duel-vitals">
        <div className="duel-health-label"><b>{FIGHTERS[id].name.toUpperCase()}</b><span>{Math.max(0,hp)}</span></div>
        <div className="duel-hp-track" role="meter" aria-label={`Vida de ${FIGHTERS[id].name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0,hp)}><div style={{width:`${Math.max(0,hp)}%`}}/></div>
        <div className="duel-status">
          {ability&&<div className={`duel-energy ${energy>=100&&!casting?'ready':''}`} style={{'--special-color':ability.color} as CSSProperties}>
            <span>{casting?'ESPECIAL!':energy>=100?'ESP. PRONTO':'ESPECIAL'}</span>
            <div role="meter" aria-label={`Energia especial de ${FIGHTERS[id].name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={energy}><i style={{width:`${energy}%`}}/></div>
          </div>}
          <div className="duel-rounds" aria-label={`${wins} round(s) vencido(s)`}>{Array.from({length:config.winTarget},(_,i)=><i key={i} className={i<wins?'won':''}/>)}</div>
        </div>
      </div>
    </div>;
  };
  return <main className="play-screen duel-screen" onPointerDownCapture={unlock} onPointerUpCapture={unlock}>
    <div className="arena-backdrop" style={{backgroundImage:`url('${ARENAS[config.arena]?.path??ARENAS[0].path}')`}}/>
    <div className="arena"><canvas ref={canvas} width={STAGE_WIDTH} height={STAGE_HEIGHT} aria-label={`Luta um contra um · ${ARENAS[config.arena]?.name??ARENAS[0].name}`}/></div>
    <header className="duel-hud">{bar(config.player,stats.hp,stats.playerWins,stats.playerEnergy,stats.playerSpecial)}<div className="duel-clock"><small>ROUND {stats.round}</small><strong className={stats.timer<=10?'urgent':''}>{String(stats.timer).padStart(2,'0')}</strong></div>{bar(config.opponent,stats.enemyHp,stats.enemyWins,stats.enemyEnergy,stats.enemySpecial,true)}<button className="duel-pause" aria-label="Pausar" onClick={()=>engine.current?.togglePause()}><span aria-hidden="true" className="pause-icon"/></button></header>
    {stats.phase==='intro'&&!overlay&&<div className="duel-instruction">{playerSpecial?playerSpecial.name.toUpperCase()+' · ESP. / R · PULO / ESPAÇO':'PULO / ESPAÇO · JAB · FORTE · ESQUIVA · DEFESA'}</div>}
    <MobileControls enabled={active} onInput={input} guard duelJump duelSpecial={!!playerSpecial} specialUnlocked={!!playerSpecial&&stats.playerEnergy>=100&&!stats.playerSpecial} specialCooldown={0}/>
    {overlay&&<div className="game-overlay"><section><h2>{stats.phase==='matchEnd'?stats.playerWins>stats.enemyWins?'VITÓRIA!':'DERROTA':'PAUSADO'}</h2><p>{stats.playerWins} — {stats.enemyWins} · {FIGHTERS[config.player].name} × {FIGHTERS[config.opponent].name}</p>{stats.paused&&<button className="primary" onClick={()=>{audioManager.unlock(ThemeType.PHASE_1);engine.current?.togglePause();}}>CONTINUAR</button>}<button onClick={retry}>NOVA LUTA</button><button onClick={onMenu}>SELECIONAR LUTADORES</button></section></div>}
    {portrait&&<div className="portrait-overlay"><strong>Gire o celular</strong><button className="primary" onClick={requestLandscape}>Tela cheia</button><button onClick={onMenu}>Menu</button></div>}
  </main>;
}
