import {useEffect,useState} from 'react';
export const COMICS={
  prologue:[{file:'prologue-fight',rows:3}],
  kiosk:[{file:'kiosk-meeting',rows:2},{file:'mangrove-legends',rows:2}],
  departure:[{file:'departure',rows:2}]
} as const;
type Kind=keyof typeof COMICS;
const titles={prologue:'Prólogo · Confusão na orla',kiosk:'O senhor do quiosque',departure:'Rumo à Barra dos Mangues'};
export default function MotionComic({kind,portrait,onDone,onMenu}:{kind:Kind;portrait:boolean;onDone:()=>void;onMenu:()=>void}){
  const panels=COMICS[kind].flatMap(p=>Array.from({length:p.rows},(_,row)=>({...p,row})));
  const [index,setIndex]=useState(0),[paused,setPaused]=useState(false),[failed,setFailed]=useState(false);
  const panel=panels[index];
  const next=()=>{if(index===panels.length-1)onDone();else{setFailed(false);setIndex(i=>i+1);}};
  useEffect(()=>{const hide=()=>{if(document.hidden)setPaused(true);};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide);},[]);
  useEffect(()=>{if(portrait||paused||failed)return;const timer=window.setTimeout(next,11000);return()=>window.clearTimeout(timer);},[index,portrait,paused,failed]);
  return <div className="motion-comic arena" aria-label={titles[kind]}>
    <div className="comic-top"><b>{titles[kind]}</b><span>{index+1}/{panels.length}</span></div>
    <div className="comic-stage">
      {failed?<p>Quadro indisponível. Avance para continuar.</p>:<div className="comic-row" key={index} style={{aspectRatio:`1536 / ${865/panel.rows}`}}>
        <img src={`/story/comics/${panel.file}.webp`} alt={`${titles[kind]} — faixa ${panel.row+1}`} onError={()=>setFailed(true)} style={{top:`${-panel.row*100}%`,height:`${panel.rows*100}%`,animationPlayState:paused||portrait?'paused':'running'}}/>
      </div>}
    </div>
    <div className="comic-controls"><button onClick={onMenu}>MENU</button><button disabled={index===0} onClick={()=>{setFailed(false);setIndex(i=>i-1);}}>◀</button><button onClick={()=>setPaused(p=>!p)}>{paused?'REPRODUZIR':'PAUSAR'}</button><button className="primary" onClick={next}>{index===panels.length-1?'CONTINUAR':'AVANÇAR ▶'}</button><button onClick={onDone}>PULAR</button></div>
  </div>;
}
