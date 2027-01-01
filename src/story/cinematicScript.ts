export type CinematicKind='call'|'chapter';
export const CINEMATICS={
  call:[
    {duration:3000,speaker:'CAPANGA',line:'Mexeu com a turma do Maromba. Pera aí, valentão.'},
    {duration:3500,speaker:'CAPANGA',line:'Ô, rapaziada! Vem pra cá! Tem um engraçadinho aqui.'},
    {duration:3500,speaker:'PROTAGONISTA',line:'Eu só queria ficar de boa... agora lascou.'}
  ],
  chapter:[
    {duration:3500,speaker:'PROTAGONISTA',line:'Esses caras estavam atrás de confusão. Mas quem é esse Maromba?'},
    {duration:4000,speaker:'PROTAGONISTA',line:'Melhor seguir pela orla e descobrir o que tá acontecendo.'},
    {duration:3600,speaker:'MAROMBA',line:'Então foi você que derrubou a minha turma? A gente vai se encontrar de novo.'},
    {duration:4000,speaker:'CAPÍTULO 1',line:'Confusão na Orla · Próximo objetivo: investigar os quiosques.'}
  ]
} as const;
export function cinematicDuration(kind:CinematicKind){return CINEMATICS[kind].reduce((total,b)=>total+b.duration,0);}
export function beatAt(kind:CinematicKind,elapsed:number){
  const beats=CINEMATICS[kind];let end=0;
  for(let i=0;i<beats.length;i++){end+=beats[i].duration;if(elapsed<end)return i;}
  return beats.length-1;
}
