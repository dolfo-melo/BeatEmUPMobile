import {useEffect,useRef,useState} from 'react';
import {COMIC_FRAME_MS,comicFrames,comicCamera,titles} from './comicScript';
import type {ComicKind} from './comicScript';
export default function MotionComic({kind,portrait,onDone,onMenu}:{kind:ComicKind;portrait:boolean;onDone:()=>void;onMenu:()=>void}){
 const panels=comicFrames(kind);
 const [index,setIndex]=useState(0),[paused,setPaused]=useState(false),[failed,setFailed]=useState(false),[loaded,setLoaded]=useState(''),[size,setSize]=useState({w:1,h:1});
 const panel=panels[index],stage=useRef<HTMLDivElement>(null),done=useRef(false);
 const finish=()=>{if(!done.current){done.current=true;onDone();}};
 const next=()=>{if(index===panels.length-1)finish();else{setFailed(false);setIndex(i=>i+1);}};
 useEffect(()=>{const el=stage.current;if(!el)return;const update=()=>setSize({w:el.clientWidth,h:el.clientHeight});update();const observer=new ResizeObserver(update);observer.observe(el);return()=>observer.disconnect();},[]);
 useEffect(()=>{const hide=()=>{if(document.hidden)setPaused(true);};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide);},[]);
 useEffect(()=>{if(portrait||paused||failed||loaded!==panel.file)return;const timer=window.setTimeout(next,COMIC_FRAME_MS);return()=>window.clearTimeout(timer);},[index,portrait,paused,failed,loaded,panel.file]);
 useEffect(()=>{const nextPage=panels.find((p,i)=>i>index&&p.file!==panel.file);if(nextPage){const img=new Image();img.src=`/story/comics/${nextPage.file}.webp`;}},[panel.file]);
 const camera=comicCamera(panel,size.w,size.h);
 return <div className="motion-comic arena" aria-label={titles[kind]}>
  <div className="comic-top"><b>{titles[kind]}</b><span>{index+1}/{panels.length} · {paused?'PAUSADO':'3 S / FAIXA'}</span></div>
  <div className="comic-stage comic-pan" ref={stage}>
    <img key={panel.file} src={`/story/comics/${panel.file}.webp`} alt={`${titles[kind]} — faixa ${index+1} · ${panel.panels} quadros`} onLoad={()=>setLoaded(panel.file)} onError={()=>setFailed(true)} style={{transform:`translate(${camera.x}px,${camera.y}px) scale(${camera.scale})`}}/>
    {failed&&<p className="comic-error">Quadro indisponível. Avance para continuar.</p>}
  </div>
  <div className="comic-controls"><button onClick={onMenu}>MENU</button><button disabled={index===0} onClick={()=>{setFailed(false);setIndex(i=>i-1);}}>◀</button><button onClick={()=>setPaused(p=>!p)}>{paused?'REPRODUZIR':'PAUSAR'}</button><button className="primary" onClick={next}>{index===panels.length-1?'CONTINUAR':'AVANÇAR ▶'}</button><button onClick={finish}>PULAR</button></div>
 </div>;
}
