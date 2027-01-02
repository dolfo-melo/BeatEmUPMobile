import {ARENAS,FIGHTERS,FIGHTER_IDS} from './roster';
import type {DuelConfig,FighterId} from './roster';
import {specialFor} from './specials';

interface Props{config:DuelConfig;onChange:(config:DuelConfig)=>void;onStart:()=>void}
export default function DuelSetup({config,onChange,onStart}:Props){
  const change=<K extends keyof DuelConfig>(key:K,value:DuelConfig[K])=>onChange({...config,[key]:value});
  const picker=(field:'player'|'opponent',title:string)=><fieldset className="fighter-picker"><legend>{title}</legend><div className="fighter-grid">{FIGHTER_IDS.map(id=><button key={id} type="button" aria-label={FIGHTERS[id].name} aria-pressed={config[field]===id} className={config[field]===id?'selected':''} onClick={()=>change(field,id as FighterId)}><span className="fighter-portrait" style={{backgroundImage:`url('/story/fighters/${id}.webp')`}}/><span className="fighter-name">{id==='hero'?'Herói':id==='crab'?'Carang.':FIGHTERS[id].name}</span></button>)}</div><small>{FIGHTERS[config[field]].name} · {FIGHTERS[config[field]].role}{specialFor(config[field])&&<strong className="fighter-special"> · {specialFor(config[field])?.name}</strong>}</small></fieldset>;
  return <div className="duel-setup">
    <div className="fighter-choices">{picker('player','SEU LUTADOR')}{picker('opponent','ADVERSÁRIO')}</div>
    <div className="duel-options"><label className="arena-choice"><span>Cenário</span><select value={config.arena} onChange={e=>change('arena',+e.target.value)}>{ARENAS.map((a,i)=><option key={a.path} value={i}>{a.name}</option>)}</select><img src={ARENAS[config.arena].path} alt="Prévia da arena"/></label>
      <label>Dificuldade<select value={config.difficulty} onChange={e=>change('difficulty',e.target.value as DuelConfig['difficulty'])}><option value="easy">Fácil</option><option value="normal">Normal</option><option value="hard">Difícil</option></select></label>
      <label>Tempo<select value={config.roundSeconds} onChange={e=>change('roundSeconds',+e.target.value as DuelConfig['roundSeconds'])}>{[30,60,90].map(t=><option key={t} value={t}>{t} s</option>)}</select></label>
      <label>Rounds<select value={config.winTarget} onChange={e=>change('winTarget',+e.target.value as DuelConfig['winTarget'])}>{[1,2,3].map(t=><option key={t} value={t}>{t===1?'Único':`Melhor de ${t*2-1}`}</option>)}</select></label>
      <label className="effects-setting"><input type="checkbox" checked={config.effects} onChange={e=>change('effects',e.target.checked)}/> Efeitos gráficos</label>
    </div>
    <button className="primary duel-start" onClick={onStart}>INICIAR LUTA <span>▶</span></button>
  </div>;
}
