// Five locations from the Costa de Aramar universe. The arcade classic keeps its originals.
export const ARAMAR_STAGES=[
 {name:'Orla de Aramar',path:'/background/aramar/orla-aramar.webp',floorTop:330},
 {name:'São Jerônimo · Centro histórico',path:'/background/aramar/sao-jeronimo.webp',floorTop:330},
 {name:'Imaculada das Pedras · Porto industrial',path:'/background/aramar/imaculada-pedras.webp',floorTop:330},
 {name:'Barra dos Mangues · Cais',path:'/background/aramar/barra-dos-mangues.webp',floorTop:315},
 {name:'Barra dos Mangues · Manguezal',path:'/background/aramar/manguezal.webp',floorTop:330},
] as const;
export const CLASSIC_STAGES=Array.from({length:5},(_,i)=>({path:`/background/mobile/phase-${i+1}.webp`,floorTop:Math.round(612*250/600)}));
export function arcadeArena(phase:number,remix:boolean){
 const stages=remix?ARAMAR_STAGES:CLASSIC_STAGES;
 return stages[phase-1]??stages[0];
}
