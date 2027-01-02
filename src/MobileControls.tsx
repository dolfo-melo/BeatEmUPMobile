import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { joystickKeys, combinedKeys, horizontalAxis } from './game/touchInput';

export default function MobileControls({onInput, enabled, specialUnlocked, specialCooldown, guard=false,duelSpecial=false,duelJump=false,exploration=false, mangue=false,onAxis}: {onAxis?:(axis:number)=>void;exploration?:boolean;mangue?:boolean;guard?:boolean;duelSpecial?:boolean;duelJump?:boolean;onInput: (keys: Set<string>) => void, enabled: boolean, specialUnlocked: boolean, specialCooldown: number}) {
  const pointers = useRef(new Map<number, string[]>());
  const stick = useRef<number | null>(null);
  const [offset, setOffset] = useState({x:0,y:0});
  const [active, setActive] = useState(new Set<string>());
  const publish = () => {
    const keys = combinedKeys(pointers.current);
    setActive(keys);
    onInput(keys);
  };
  useEffect(() => {
    const reset = () => {
      pointers.current.clear(); stick.current = null; setOffset({x:0,y:0});
      setActive(new Set()); onInput(new Set());onAxis?.(0);
    };
    if (!enabled) reset();
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', reset);
    return () => {
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', reset);
      reset();
    };
  }, [enabled, onInput,onAxis]);
  const release = (e: PointerEvent<HTMLElement>) => {
    pointers.current.delete(e.pointerId);
    if (stick.current === e.pointerId) { stick.current = null; setOffset({x:0,y:0}); onAxis?.(0); }
    publish();
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    if (stick.current !== e.pointerId) return;
    const r = e.currentTarget.getBoundingClientRect();
    let x=e.clientX-r.left-r.width/2, y=e.clientY-r.top-r.height/2;
    const limit=r.width*0.31, length=Math.hypot(x,y);
    if(length>limit) {x*=limit/length;y*=limit/length;}
    setOffset({x,y});
    const axis=horizontalAxis(x,limit);if(exploration)onAxis?.(axis);
    const keys = exploration?(onAxis?[]:axis>0?['KeyD']:axis<0?['KeyA']:[]):joystickKeys(x,y,limit);
    pointers.current.set(e.pointerId, duelJump?keys.filter(key=>key!=='KeyW'):keys); publish();
  };
  return <div className="touch-controls" data-exploration={exploration||undefined} data-duel-special={duelSpecial||undefined} data-duel-jump={duelJump||undefined} hidden={!enabled}>
    <div className="joystick" role="group" aria-label="Joystick de movimento" onPointerDown={e=>{if(stick.current!==null)return;e.preventDefault();stick.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);move(e);}} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      <span className="stick" style={{transform:`translate(${offset.x}px,${offset.y}px)`}}/>
    </div>
    <div className="actions">{(mangue?[['KeyJ','JAB'],['KeyK','FORTE'],['KeyL','ESQ.'],['Space','PULAR']]:exploration?[['Space','PULAR'],['KeyE','AÇÃO']]:[['KeyJ','JAB'],['KeyK','FORTE'],['KeyL','ESQ.'],['KeyE',guard?'DEF.':'ESP.'],...(duelSpecial?[['KeyR','ESP.']]:[]),...(duelJump?[['Space','PULO']]:[])]).map(([key,label])=><button key={key} data-action={key} aria-label={exploration||mangue?label:({'KeyJ':'Jab','KeyK':'Golpe forte','KeyL':'Esquiva','KeyE':guard?'Defesa':'Especial','KeyR':'Especial','Space':'Pular'} as Record<string,string>)[key]} disabled={(key==='KeyR'||key==='KeyE'&&!exploration&&!guard)&&(!specialUnlocked||specialCooldown>0)} title={key==='KeyR'?'Especial · R':key==='KeyE'&&!exploration&&!guard&&!specialUnlocked?'Especial desbloqueado na fase 3':label} className={active.has(key)?'pressed':''} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);pointers.current.set(e.pointerId,[key]);publish();}} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>{label}</button>)}</div>
  </div>;
}
