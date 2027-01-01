export type FighterId='hero'|'drunk'|'rival'|'boss1'|'crab';
export const FIGHTERS:Record<FighterId,{name:string;role:string;speed:number;power:number;size:number}>={
  hero:{name:'Protagonista',role:'Equilibrado',speed:5.4,power:1,size:202},
  drunk:{name:'Bêbado',role:'EnemieOne · brigão',speed:4.8,power:1.08,size:198},
  rival:{name:'Capanga',role:'EnemieTwo · ágil',speed:5.9,power:.90,size:198},
  boss1:{name:'Maromba',role:'BossOne · forte',speed:4.5,power:1.16,size:219},
  crab:{name:'Caranguejo',role:'BossTwo · pesado',speed:4.1,power:1.25,size:228},
};
export const FIGHTER_IDS=Object.keys(FIGHTERS) as FighterId[];
export const ARENAS=[
  {name:'Orla ao entardecer',path:'/story/chapter-1/plaza.webp'},
  ...['Sirigaba Beach','Praia · Fase 2','Arena · Fase 3','Orla · Fase 4','Arena final'].map((name,i)=>({name,path:`/background/mobile/phase-${i+1}.webp`}))
];
export interface DuelConfig{player:FighterId;opponent:FighterId;arena:number;roundSeconds:30|60|90;winTarget:1|2|3;difficulty:'easy'|'normal'|'hard';effects:boolean;}
export const DEFAULT_DUEL:DuelConfig={player:'hero',opponent:'drunk',arena:0,roundSeconds:60,winTarget:2,difficulty:'normal',effects:true};
