export const COMIC_FRAME_MS=3000;
// Approximate bounding boxes include the slanted borders and speech balloons.
type Row={y:number;bottom:number;edges:number[]};
const row=(y:number,bottom:number,edges:number[]):Row=>({y,bottom,edges});
const pages={
 'prologue-fight':[row(0,300,[0,475,835,1090,1536]),row(303,530,[0,370,718,1000,1277,1536]),row(533,864,[0,220,478,685,890,1135,1536])],
 'kiosk-meeting':[row(0,450,[0,550,1023,1536]),row(450,865,[0,480,970,1536])],
 'mangrove-legends':[row(0,440,[0,480,1010,1536]),row(440,865,[0,420,1000,1536])],
 departure:[row(0,435,[0,520,1050,1536]),row(435,865,[0,475,1000,1536])],
 C01:[row(0,435,[0,540,1080,1536]),row(435,864,[0,500,995,1536])],
 C02:[row(0,420,[0,655,1125,1536]),row(420,864,[0,475,990,1536])],
 C03:[row(0,292,[0,500,950,1536]),row(292,563,[0,525,995,1536]),row(563,864,[0,365,780,1160,1536])],
 F01:[row(0,425,[0,522,1030,1536]),row(425,864,[0,405,890,1536])]
} as const;
type Page=keyof typeof pages;
export const COMICS={
 prologue:['prologue-fight'],
 kiosk:['kiosk-meeting','mangrove-legends'],
 departure:['departure'],
 myth:['C01','C02'],
 sighting:['C03'],
 finale:['F01']
} as const;
export type ComicKind=keyof typeof COMICS;
export const titles={prologue:'Prólogo · Confusão na orla',kiosk:'O senhor do quiosque',departure:'Rumo à Barra dos Mangues',myth:'O mito do mangue',sighting:'Algo nos observa',finale:'Algumas horas depois…'};
// Read one entire horizontal strip at a time. A strip may contain 3–6 panels,
 // preserving dialogue context without waiting three seconds for every small panel.
export function comicFrames(kind:ComicKind){
 return (COMICS[kind] as readonly Page[]).flatMap(file=>pages[file].map((r,rowIndex)=>({
  file,row:rowIndex,x:0,y:r.y,w:1536,h:r.bottom-r.y,panels:r.edges.length-1
 })));
}
export function comicCamera(frame:ReturnType<typeof comicFrames>[number],width:number,height:number){
 const scale=Math.min(width/frame.w,height/frame.h);
 const w=1536*scale,h=865*scale;
 const limit=(v:number,full:number,view:number)=>full<=view?(view-full)/2:Math.min(0,Math.max(view-full,v));
 return {scale,x:limit(width/2-(frame.x+frame.w/2)*scale,w,width),y:limit(height/2-(frame.y+frame.h/2)*scale,h,height)};
}
