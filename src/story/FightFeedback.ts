import {audioManager} from '../game/AudioManager';
import {EntityState} from '../types';
import {Entity} from '../game/Entity';
import {STAGE_WIDTH,STAGE_HEIGHT} from '../game/viewport';
import {ComicBursts,impactKind} from './ComicBursts';
type Sound='jab'|'heavy'|'whoosh'|'dodge'|'step'|'ko'|'ready';
export const STORY_SOUNDS=['jab','heavy','whoosh','dodge','step','ko','ready'].map(name=>`/story/sfx/${name}.ogg`);
const sound=(name:Sound,level=.48)=>{void audioManager.playSfxBuffer(`/story/sfx/${name}.ogg`,level);};
type Spark={x:number;y:number;vx:number;vy:number;life:number;max:number;color:string;width:number;dust:boolean};
type Caption={x:number;y:number;text:string;life:number;max:number;color:string;size:number};

export class FightFeedback {
  constructor(private effects=true){}
  private sparks:Spark[]=[];
  private comic=new ComicBursts();
  private captions:Caption[]=[];
  private lastStates=new WeakMap<Entity,EntityState>();
  private footTimers=new WeakMap<Entity,number>();
  private combo=0;
  private comboTime=0;
  private shake=0;
  private vignette=0;
  public freeze=0;
  private elapsed=0;
  private flash=0;
  private announcement='';
  private announceTime=0;
  announce(text:string){
    this.announcement=text;this.announceTime=72;
    sound('ready',.27);
  }
  observe(entity:Entity,isHero:boolean,onGround=true){
    const previous=this.lastStates.get(entity);
    if(entity.state!==previous){
      this.lastStates.set(entity,entity.state);
      if(entity.state===EntityState.ATTACKING_JAB||entity.state===EntityState.ATTACKING_STRAIGHT)sound('whoosh',entity.state===EntityState.ATTACKING_STRAIGHT?.45:.28);
      if(entity.state===EntityState.DODGING){
        sound('dodge',.35);this.burst(entity.x,entity.y-3,7,'#f6cd92',true);
        if(isHero&&this.effects)this.comic.emit('dodge',entity.x,entity.y-205,entity.facing);
      }
      if(entity.state===EntityState.DEAD)sound('ko',.58);
    }
    if(entity.state===EntityState.WALKING&&onGround){
      const tick=(this.footTimers.get(entity)||0)+1;this.footTimers.set(entity,tick);
      if(tick%15===0){sound('step',isHero?.20:.10);this.burst(entity.x,entity.y,2,'#e5c197',true);}
    }else this.footTimers.set(entity,0);
  }
  // Discrete events from the side-scroller; the other modes retain observe().
  swing(heavy:boolean,hero:boolean){sound('whoosh',hero?(heavy?.45:.30):.20);}
  motion(entity:Entity,kind:'step'|'jump'|'land'|'dodge',hero=true){
    if(kind==='dodge'){sound('dodge',.38);this.burst(entity.x,entity.y,8,'#c8dbeb',true);if(hero&&this.effects)this.comic.emit('dodge',entity.x,entity.y-205,entity.facing);}
    else if(kind==='jump'){sound('whoosh',.18);this.burst(entity.x,entity.y,4,'#e5c197',true);}
    else {sound('step',hero?(kind==='land'?.37:.25):.10);this.burst(entity.x,entity.y,kind==='land'?8:3,'#e5c197',true);if(kind==='land'&&hero&&this.effects)this.comic.emit('land',entity.x+entity.facing*52,entity.y-55,entity.facing);}
  }
  propImpact(x:number,y:number,broken:boolean,hero:boolean,direction:1|-1){
    sound(broken?'heavy':'jab',hero?.47:.25);this.burst(x,y,broken?15:5,'#d6aa70',true);
    if(this.effects)this.comic.emit(broken?'heavy':'jab',x,y-65,direction);
    this.shake=Math.max(this.shake,broken?4:1);if(broken)this.label(x,y-65,'QUEBROU!','#ffcc71',20);
  }
  defeat(){sound('ko',.55);}
  hit(attacker:Entity,target:Entity,damage:number,hero:boolean,counter=false,heavyOverride?:boolean){
    const heavy=heavyOverride??(attacker.state===EntityState.ATTACKING_STRAIGHT);
    sound(heavy?'heavy':'jab',hero?.60:.40);
    const x=(attacker.x+target.x)*.5,y=target.y-101*target.scale;
    this.burst(x,y,heavy?13:7,hero?(heavy?'#ffbc47':'#fff0b6'):'#fb7185',false);
    if(this.effects)this.comic.emit(impactKind(heavy,hero,counter,target.hp<=0),x+attacker.facing*42,target.y-167*target.scale-115,attacker.facing);
    this.label(target.x,target.y-167*target.scale,`-${damage}`,hero?'#facc15':'#f87171',heavy?26:19);
    this.shake=Math.max(this.shake,heavy?7:3);this.freeze=Math.max(this.freeze,heavy?5:3);
    this.flash=heavy?5:2;
    if(hero){
      this.combo=this.comboTime>0?this.combo+1:1;this.comboTime=150;
      if(counter)this.label(target.x,target.y-200*target.scale,'CONTRA-GOLPE!','#fbbf24',19);
      if(target.hp<=0){this.announcement='K.O.!';this.announceTime=62;this.freeze=8;}
    }else{this.combo=0;this.comboTime=0;this.vignette=18;}
  }
  block(entity:Entity){
    sound('jab',.22);this.burst(entity.x+entity.facing*32,entity.y-105*entity.scale,5,'#93c5fd',false);
    if(this.effects)this.comic.emit('block',entity.x+entity.facing*52,entity.y-195*entity.scale-45,entity.facing);
  }
  private label(x:number,y:number,text:string,color:string,size:number){
    if(this.captions.length>=12)this.captions.shift();
    this.captions.push({x,y,text,life:44,max:44,color,size});
  }
  private burst(x:number,y:number,count:number,color:string,dust:boolean){
    for(let i=0;i<count;i++){
      if(this.sparks.length>=64)this.sparks.shift();
      const a=Math.random()*Math.PI*2,v=(dust?1:3)+Math.random()*(dust?1.8:5);
      const life=dust?16:12+Math.random()*9;
      this.sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-(dust?1:0),life,max:life,color,width:dust?2+Math.random()*3:1+Math.random()*2,dust});
    }
  }
  tick(){
    this.comic.tick();this.elapsed++;this.comboTime=Math.max(0,this.comboTime-1);
    this.shake=Math.max(0,this.shake-.8);this.vignette=Math.max(0,this.vignette-1);
    this.flash=Math.max(0,this.flash-1);this.announceTime=Math.max(0,this.announceTime-1);
    for(const p of this.sparks){p.x+=p.vx;p.y+=p.vy;p.vy+=p.dust?.08:.27;p.life--;}
    for(const c of this.captions){c.y-=.85;c.life--;}
    this.sparks=this.sparks.filter(p=>p.life>0);this.captions=this.captions.filter(p=>p.life>0);
  }
  camera(ctx:CanvasRenderingContext2D){
    if(this.effects&&this.shake>0){const s=this.shake;ctx.translate(Math.sin(this.elapsed*2.8)*s,Math.cos(this.elapsed*3.7)*s*.45);}
  }
  drawWorld(ctx:CanvasRenderingContext2D,cameraX=0){
    if(!this.effects)return;
    ctx.save();ctx.lineCap='round';
    for(const p of this.sparks){
      ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.strokeStyle=p.color;
      if(p.dust){ctx.beginPath();ctx.arc(p.x,p.y,p.width,0,Math.PI*2);ctx.fill();}
      else{ctx.lineWidth=p.width;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*2,p.y-p.vy*2);ctx.stroke();}
    }
    ctx.textAlign='center';
    for(const c of this.captions){
      ctx.globalAlpha=Math.min(1,c.life/12);ctx.font=`italic 1000 ${c.size}px system-ui`;ctx.lineWidth=4;ctx.strokeStyle='#111827';ctx.fillStyle=c.color;ctx.strokeText(c.text,c.x,c.y);ctx.fillText(c.text,c.x,c.y);
    }
    ctx.restore();
    this.comic.draw(ctx,cameraX,STAGE_WIDTH,STAGE_HEIGHT);
  }
  drawScreen(ctx:CanvasRenderingContext2D){
    ctx.save();
    if(this.effects&&this.flash>0){ctx.fillStyle=`rgba(255,229,160,${this.flash*.025})`;ctx.fillRect(0,0,STAGE_WIDTH,STAGE_HEIGHT);}
    if(this.effects&&this.vignette>0){const g=ctx.createRadialGradient(STAGE_WIDTH/2,STAGE_HEIGHT/2,180,STAGE_WIDTH/2,STAGE_HEIGHT/2,STAGE_WIDTH*.57);g.addColorStop(0,'#0000');g.addColorStop(1,`rgba(185,28,28,${this.vignette*.025})`);ctx.fillStyle=g;ctx.fillRect(0,0,STAGE_WIDTH,STAGE_HEIGHT);}
    if(this.combo>=2&&this.comboTime>0){
      ctx.textAlign='left';ctx.font='italic 1000 31px system-ui';ctx.lineWidth=5;ctx.strokeStyle='#111827';ctx.fillStyle='#facc15';const label=`${this.combo} HIT COMBO`;ctx.strokeText(label,40,150);ctx.fillText(label,40,150);
    }
    if(this.announceTime>0){
      ctx.textAlign='center';ctx.globalAlpha=Math.min(1,this.announceTime/15);ctx.font='italic 1000 54px system-ui';ctx.strokeStyle='#111827';ctx.lineWidth=8;ctx.fillStyle='#facc15';ctx.strokeText(this.announcement,STAGE_WIDTH/2,STAGE_HEIGHT*.39);ctx.fillText(this.announcement,STAGE_WIDTH/2,STAGE_HEIGHT*.39);
    }
    ctx.restore();
  }
}
