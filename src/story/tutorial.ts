export const STEPS = [
  {id:'move',title:'MOVIMENTO',hint:'Use o joystick para se mover e chegar perto do capanga.',keyboard:'WASD / setas'},
  {id:'jab',title:'GOLPE RÁPIDO',hint:'Chegue perto e acerte um JAB.',keyboard:'J'},
  {id:'strong',title:'GOLPE FORTE',hint:'Aproxime-se de novo e acerte um golpe FORTE.',keyboard:'K'},
  {id:'dodge',title:'ESQUIVA',hint:'Toque em ESQ. para escapar do próximo ataque.',keyboard:'L'},
  {id:'fight',title:'AGORA É COM VOCÊ',hint:'Combine os golpes e a esquiva para derrubar o capanga.',keyboard:'WASD · J · K · L'},
] as const;
export type Step = typeof STEPS[number]['id'];
export type TutorialEvent = 'moved'|'jab-hit'|'strong-hit'|'dodged'|'defeated';
const expected: Record<Step,TutorialEvent> = {move:'moved',jab:'jab-hit',strong:'strong-hit',dodge:'dodged',fight:'defeated'};
export function advance(step:Step,event:TutorialEvent):Step|'complete' {
  if(expected[step]!==event)return step;
  const i=STEPS.findIndex(s=>s.id===step);
  return STEPS[i+1]?.id??'complete';
}
export const MOVEMENT_GOAL=75;
export function allowedAction(step:Step,key:string){
  if(['KeyW','KeyA','KeyS','KeyD'].includes(key))return true;
  if(step==='fight')return ['KeyJ','KeyK','KeyL'].includes(key);
  return (step==='jab'&&key==='KeyJ')||(step==='strong'&&key==='KeyK')||(step==='dodge'&&key==='KeyL');
}
