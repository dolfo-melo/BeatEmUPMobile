import type {FighterId} from './roster';
export type SpecialKind='pulse'|'quake'|'orbs';
export const SPECIALS={
  hero:{kind:'pulse',name:'Pulso do Caos',damage:26,charge:28,active:25,recovery:16,radius:190,color:'#3ce9ff'},
  boss1:{kind:'quake',name:'Impacto do Maromba',damage:32,charge:40,active:23,recovery:24,radius:220,color:'#ffad45'},
  crab:{kind:'orbs',name:'Orbes do Mangue',damage:14,charge:35,active:36,recovery:18,radius:570,color:'#c084fc'},
} as const;
export type SpecialProfile=typeof SPECIALS[keyof typeof SPECIALS];
export const specialFor=(fighter:FighterId):SpecialProfile|undefined=>fighter==='hero'||fighter==='boss1'||fighter==='crab'?SPECIALS[fighter]:undefined;
export type SpecialOrb={x:number;direction:1|-1;life:number};
export type SpecialCast={profile:SpecialProfile;x:number;direction:1|-1;age:number;hit:boolean;orbs:SpecialOrb[];cancelled:boolean};
export const ENERGY_MAX=100;
export const addEnergy=(current:number,amount:number)=>Math.min(ENERGY_MAX,Math.max(0,current+amount));
export const beginSpecial=(profile:SpecialProfile,x:number,direction:1|-1):SpecialCast=>({profile,x,direction,age:0,hit:false,orbs:[],cancelled:false});
export const specialLocked=(cast:SpecialCast|null)=>!!cast&&!cast.cancelled&&cast.age<cast.profile.charge+cast.profile.active+cast.profile.recovery;
export const specialCharging=(cast:SpecialCast|null)=>!!cast&&!cast.cancelled&&cast.age<cast.profile.charge;
export const specialRadius=(cast:SpecialCast)=>cast.profile.radius*Math.min(1,Math.max(0,(cast.age-cast.profile.charge+1)/cast.profile.active));
export function stepSpecial(cast:SpecialCast,targetX:number,interrupted:boolean,targetHeight=0){
 const next={...cast,age:cast.age+1,orbs:[...cast.orbs]};
 const p=next.profile;let hits=0;
 // Charging can be interrupted. Orbs that were already released remain in play.
 if(interrupted)next.cancelled=true;
 if(!next.cancelled&&next.age===p.charge&&p.kind==='orbs')next.orbs.push({x:next.x+next.direction*45,direction:next.direction,life:96});
 if(!next.cancelled&&next.age===p.charge+32&&p.kind==='orbs')next.orbs.push({x:next.x+next.direction*45,direction:next.direction,life:96});
 if(!next.cancelled&&p.kind!=='orbs'&&targetHeight<=(p.kind==='quake'?24:75)&&!next.hit&&next.age>=p.charge&&next.age<p.charge+p.active&&Math.abs(targetX-next.x)<=specialRadius(next)+22){next.hit=true;hits++;}
 next.orbs=next.orbs.flatMap(orb=>{
   const x=orb.x+orb.direction*10,life=orb.life-1;
   if(targetHeight<=121&&Math.abs(targetX-(orb.x+x)/2)<=39){hits++;return [];}
   return life>0&&x>-50&&x<1138?[{...orb,x,life}]:[];
 });
 const finished=!specialLocked(next)&&next.orbs.length===0;
 return {cast:finished?null:next,hits,released:!next.cancelled&&next.age===p.charge};
}
