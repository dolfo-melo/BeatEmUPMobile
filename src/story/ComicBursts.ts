// Original comic-style lettering, rendered at runtime with no texture downloads.
export type BurstKind='jab'|'heavy'|'counter'|'pain'|'knockout'|'dodge'|'block'|'land';
export const BURST_STYLES={
  jab:{words:['POW!','PAF!'],fill:'#ffda43',ink:'#ffefbf',size:37,life:39,points:9,priority:2},
  heavy:{words:['BAM!!','KRAK!!'],fill:'#ef5734',ink:'#fff0a2',size:47,life:44,points:11,priority:3},
  counter:{words:['CRASH!!'],fill:'#ffb923',ink:'#fff8df',size:47,life:44,points:10,priority:3},
  pain:{words:['AHHH!!'],fill:'#ad253d',ink:'#fff5ed',size:42,life:44,points:10,priority:3},
  knockout:{words:['AHHH!!'],fill:'#f26138',ink:'#fff8df',size:47,life:46,points:11,priority:4},
  dodge:{words:['VUSH!'],fill:'#277ea4',ink:'#eafaff',size:28,life:30,points:7,priority:1},
  block:{words:['CLANG!'],fill:'#467ab3',ink:'#eafaff',size:34,life:34,points:8,priority:2},
  land:{words:['TUMP!'],fill:'#a76134',ink:'#fff2d5',size:24,life:25,points:7,priority:0},
} as const;
export const MAX_COMIC_BURSTS=5;
export function impactKind(heavy:boolean,hero:boolean,counter:boolean,knockout:boolean):BurstKind{
  return knockout?'knockout':!hero?'pain':counter?'counter':heavy?'heavy':'jab';
}
type ComicBurst={kind:BurstKind;word:string;x:number;y:number;direction:number;age:number};
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
export function burstMotion(age:number,life:number){
  const pop=age<5?.78+age*.084:age<11?1.2-(age-5)*.2/6:1;
  return {scale:pop,alpha:clamp((life-age)/10,0,1),rise:Math.min(age,life)*.58};
}
export class ComicBursts{
  private active:ComicBurst[]=[];
  private variants:Partial<Record<BurstKind,number>>={};
  emit(kind:BurstKind,x:number,y:number,direction=1){
    const style=BURST_STYLES[kind];
    // One word for simultaneous nearby contacts, not one over every overlapping enemy.
    if(this.active.some(b=>b.kind===kind&&b.age<7&&Math.abs(b.x-x)<105&&Math.abs(b.y-y)<65))return;
    if(this.active.length>=MAX_COMIC_BURSTS){
      const index=this.active.reduce((best,b,i)=>BURST_STYLES[b.kind].priority<BURST_STYLES[this.active[best].kind].priority||
        (BURST_STYLES[b.kind].priority===BURST_STYLES[this.active[best].kind].priority&&b.age>this.active[best].age)?i:best,0);
      if(BURST_STYLES[this.active[index].kind].priority>style.priority)return;
      this.active.splice(index,1);
    }
    const variant=this.variants[kind]??0;
    this.variants[kind]=variant+1;
    this.active.push({kind,word:style.words[variant%style.words.length],x,y,direction:direction<0?-1:1,age:0});
  }
  tick(){
    for(const b of this.active)b.age++;
    this.active=this.active.filter(b=>b.age<BURST_STYLES[b.kind].life);
  }
  draw(ctx:CanvasRenderingContext2D,cameraX=0,width=1088,height=612){
    for(const b of this.active){
      const style=BURST_STYLES[b.kind],motion=burstMotion(b.age,style.life);
      ctx.save();
      ctx.globalAlpha=motion.alpha;
      ctx.font=`italic 1000 ${style.size}px Impact, "Arial Black", system-ui, sans-serif`;
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
      const textWidth=ctx.measureText(b.word).width,rx=Math.max(56,textWidth*.65+19),ry=style.size*.77+11;
      const margin=rx*1.25+12;
      const x=clamp(b.x+b.direction*b.age*.23,cameraX+margin,cameraX+width-margin);
      const y=clamp(b.y-motion.rise,ry*1.25+75,height-ry*1.25-40);
      ctx.translate(x,y);ctx.rotate(b.direction*-.10);ctx.scale(motion.scale,motion.scale);
      const star=()=>{
        ctx.beginPath();
        for(let i=0;i<style.points*2;i++){
          const a=i*Math.PI/style.points,outer=i%2===0,r=outer?1+(i%3)*.035:.68;
          const sx=Math.cos(a)*rx*r,sy=Math.sin(a)*ry*r;
          if(i===0)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);
        }
        ctx.closePath();
      };
      ctx.save();ctx.translate(5,6);star();ctx.fillStyle='#121016';ctx.fill();ctx.restore();
      star();ctx.fillStyle=style.fill;ctx.fill();ctx.strokeStyle='#181018';ctx.lineWidth=4.5;ctx.stroke();
      // Thick ink outline and offset print shadow keep the lettering readable on bright scenes.
      ctx.strokeStyle='#23151b';ctx.lineWidth=7;ctx.strokeText(b.word,2,3);
      ctx.strokeStyle='#26131a';ctx.lineWidth=5;ctx.strokeText(b.word,0,0);
      ctx.fillStyle=style.ink;ctx.fillText(b.word,0,0);
      ctx.restore();
    }
  }
}
