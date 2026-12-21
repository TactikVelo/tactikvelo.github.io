// Display Studio: visual preferences and route-bound visual reminders, independent of TV1/FIT.
import { raceChecksum } from './race-plan.js';
import { pointAt } from './lib/track.js';
export const DISPLAY_FIELDS = ['Ocultar','Pulso (FC)','Cadencia','Velocidad','Altitud','Dist. restante','Tiempo transcurr.','Tiempo restante est.','Trabajo acumulado (kJ)'];
export const MAP_FIELDS=['Desfase','Potencia 3 s','Dist. restante','Trabajo (kJ)','Pulso (FC)','Cadencia','Velocidad','Altitud'];
export function mapSlots(prefs){
  const m=prefs?.mapFields;
  return Array.isArray(m)&&m.length===3&&new Set(m).size===3&&m.every(x=>Number.isInteger(x)&&x>=0&&x<MAP_FIELDS.length)?[...m]:[0,1,2];
}
export const DISPLAY_PRESETS = {
  race:{fields:[0,0],profile:true,theme:'dark'},
  mtb:{fields:[0,4],profile:true,theme:'dark'},
  road:{fields:[3,2],profile:true,theme:'light'},
  endurance:{fields:[6,0],profile:true,theme:'dark'}
};
export function normalizeDisplay(value, preserveLegacy=false) {
  const valid = x => Number.isInteger(x)&&x>=0&&x<DISPLAY_FIELDS.length;
  const a=valid(value?.fields?.[0])?value.fields[0]:1;
  let b=valid(value?.fields?.[1])?value.fields[1]:2;
  if(a && a===b)b=0;
  const mapFields=mapSlots(value);
  return {...(value?.layout==='kj'?{layout:'kj'}:{}),...(value?.autoClimb===true?{autoClimb:true}:{}),...(mapFields.join('')==='012'?{}:{mapFields}),fields:[a,b].map(x=>!preserveLegacy&&x===5?0:x),profile:value?.profile!==false,theme:value?.theme==='light'?'light':'dark'};
}
export function displayProfile(points, hasEle) {
  if(!hasEle||points.length<2)return [];
  const distance=points.at(-1).d;
  const elevations=Array.from({length:24},(_,i)=>pointAt(points,distance*i/23).es);
  if(!elevations.every(Number.isFinite))return [];
  const min=Math.min(...elevations),span=Math.max(1,Math.max(...elevations)-min);
  return elevations.map(e=>Math.round((e-min)/span*35));
}
const enc=(n,w)=>n.toString(36).toUpperCase().padStart(w,'0');
// Each cue is a position already present in the Planner strategy. No intake is inferred.
export function displayCues(cues,distance) {
  return [...new Map(cues.filter(c=>['F','W'].includes(c.type)&&Number.isFinite(c.d))
    .map(c=>({...c,d:Math.round(c.d)})).filter(c=>c.d>=0&&c.d<distance)
    .map(c=>[c.type+c.d,c])).values()].sort((a,b)=>a.d-b.d||a.type.localeCompare(b.type));
}
// K1 opcional (v53): modo, ajustes, número de nudos y pares de metros y kJ.
// La misma tabla fija el orden, la anchura en base 36 y los límites en ambos sentidos.
const WORK_MODES=['off','kj','time'];
const WORK_FIELDS=[
  ['firstKj',3,1,3000],['everyKj',3,1,3000],
  ['firstMin',2,1,180],['everyMin',2,1,180],['backupMin',2,1,180],
  ['count',2,0,160],['budget',4,0,99999]
];
const WORK_LIMIT=40, DISPLAY_LIMIT=837;
function validateWork(work){
  if(!WORK_MODES.includes(work.mode)||(work.mode==='off'&&work.count!==0)||
    WORK_FIELDS.some(([key,,min,max])=>!Number.isInteger(work[key])||work[key]<min||work[key]>max))
    throw Error('Ajustes de trabajo o avisos inválidos');
}
function workPoints(samples,distance){
  if(!Array.isArray(samples)||samples.length<2||samples[0]?.d!==0||samples[0]?.kj!==0||
    !Number.isInteger(distance)||distance<=0||distance>=36**4||Math.round(samples.at(-1)?.d)!==distance)
    throw Error('La curva de trabajo debe ir de la salida a la meta del plan');
  const points=[{d:0,kj:0}];
  for(let i=1;i<samples.length;i++){
    const sample=samples[i],prev=samples[i-1];
    if(!Number.isFinite(sample?.d)||!Number.isFinite(sample.kj)||sample.d<=prev.d||
      sample.kj<prev.kj||Math.round(sample.kj)>=36**4)throw Error('Curva de trabajo inválida');
    const d=Math.round(sample.d),kj=Math.round(sample.kj);
    // Dos muestras del recorrido pueden redondearse al mismo metro.
    if(d===0)continue;
    if(d===points.at(-1).d)points.at(-1).kj=kj;
    else points.push({d,kj});
  }
  return points;
}
function readWork(code,start,end,distance){
  if(code[start+1]!=='1')throw Error('Versión de trabajo desconocida');
  let i=start+3;
  const read=width=>{
    if(i+width>end)throw Error('Configuración de trabajo incompleta');
    const value=parseInt(code.slice(i,i+width),36);
    i+=width;
    return value;
  };
  const work={mode:WORK_MODES[code[start+2]]};
  for(const [key,width] of WORK_FIELDS)work[key]=read(width);
  validateWork(work);
  const count=read(2);
  if(count<2||count>WORK_LIMIT)throw Error('Longitud de la curva de trabajo inválida');
  work.samples=workPoints(Array.from({length:count},()=>({d:read(4),kj:read(4)})),distance);
  return {work,next:i};
}
// TD2 B usa el ascenso del Planner, independiente de las 24 alturas del dibujo.
function ascentPoints(terrain,distance){
  const points=[{d:0,gain:0}];
  for(const sample of terrain.samples){
    const d=Math.round(sample.d),gain=Math.round(sample.gain);
    if(!Number.isFinite(d)||!Number.isFinite(gain)||gain<0||gain>=36**4||d<points.at(-1).d||gain<points.at(-1).gain)throw Error('Datos de desnivel inválidos');
    if(d<=0||d>=distance)continue;
    if(d===points.at(-1).d)points.at(-1).gain=gain;
    else points.push({d,gain});
  }
  const total=Math.round(terrain.gain);
  if(!Number.isFinite(total)||total<points.at(-1).gain||total>=36**4||distance<=0||distance>=36**4)throw Error('Desnivel fuera de rango');
  points.push({d:distance,gain:total});
  return points;
}

// Cada curva conserva sus dos extremos. Repartimos el resto del espacio entre
// ambas según el mayor error de interpolación respecto a su tolerancia.
function encodeCurves(curves,capacity){
  function segment({points,key},a,b){
    const start=points[a], end=points[b], slope=(end[key]-start[key])/(end.d-start.d);
    let error=0,split=a;
    for(let i=a+1;i<b;i++){
      const deviation=Math.abs(points[i][key]-start[key]-(points[i].d-start.d)*slope);
      if(deviation>error){error=deviation;split=i;}
    }
    return {a,b,error,split};
  }
  for(const curve of curves)curve.segments=[segment(curve,0,curve.points.length-1)];
  for(let used=2*curves.length;used<capacity;used++){
    let worst=1,selected,index;
    for(const curve of curves){
      if(curve.segments.length+1>=curve.limit)continue;
      for(let j=0;j<curve.segments.length;j++){
        const score=curve.segments[j].error/curve.tolerance;
        if(score>worst){worst=score;selected=curve;index=j;}
      }
    }
    if(!selected)break;
    const {a,b,split}=selected.segments[index];
    selected.segments.splice(index,1,segment(selected,a,split),segment(selected,split,b));
  }
  const encoded={};
  for(const {points,key,segments} of curves){
    const knots=[points[0],...segments.map(s=>points[s.b])];
    encoded[key]=enc(knots.length,2)+knots.map(p=>enc(p.d,4)+enc(p[key],4)).join('');
  }
  return encoded;
}

export function encodeDisplay(plan,prefs,profile,cues,work=null,ranges=[]){
  return encodeTerrainDisplay(plan,prefs,profile,cues,null,work,ranges);
}
export function encodeTerrainDisplay(plan,prefs,profile,cues,terrain,work=null,ranges=[]){
  const p=normalizeDisplay(prefs,true), nums=p.profile&&profile.length===24?profile:[];
  const ordered=displayCues(cues,plan.distance);
  if(ordered.length>160)throw Error('Demasiados puntos para Display Studio (máximo 160). Reduce los avisos o divide el recorrido.');
  if(!/^[A-Z0-9]{3}$/.test(plan.id)||nums.some(n=>!Number.isInteger(n)||n<0||n>35))throw Error('Datos de pantalla inválidos');
  const view=(p.layout==='kj'?1:0)+(p.autoClimb?2:0);
  let presentation='';
  if(view){
    const climbs=Array.isArray(ranges)?ranges.map(c=>({start:Math.round(c.start),end:Math.round(c.end)}))
      .filter(c=>Number.isInteger(c.start)&&Number.isInteger(c.end)&&c.start>=0&&c.end>c.start&&c.end<=plan.distance)
      .sort((a,b)=>a.start-b.start):[];
    if(climbs.length>40||climbs.some((c,i)=>i&&c.start<climbs[i-1].end))throw Error('Subidas incompatibles con la pantalla v54');
    presentation='V'+view+enc(climbs.length,2)+climbs.map(c=>enc(c.start,4)+enc(c.end,4)).join('');
  }
  const header=(terrain?'TD2':'TD1')+plan.id+p.fields.join('')+(p.theme==='dark'?'D':'L')+(nums.length?'1':'0')+nums.map(n=>enc(n,1)).join('')+(p.mapFields?'M'+p.mapFields.join(''):'')+presentation;
  const marks=ordered.map(c=>c.type+enc(c.d,4)).join('');
  const curves=[];
  let settings='',peaks='';
  if(work!==null){
    validateWork(work);
    settings='K1'+WORK_MODES.indexOf(work.mode)+WORK_FIELDS.map(([key,width])=>enc(work[key],width)).join('');
    curves.push({key:'kj',points:workPoints(work.samples,plan.distance),limit:WORK_LIMIT,tolerance:0.5});
  }
  if(terrain){
    const summits=[...new Set(terrain.summits.map(Math.round))].filter(d=>d>0&&d<=plan.distance);
    if(summits.length>160)throw Error('Demasiadas cimas para TD2. Desactiva el terreno para usar TD1.');
    peaks='C'+enc(summits.length,2)+summits.map(x=>enc(x,4)).join('');
    curves.push({key:'gain',points:ascentPoints(terrain,plan.distance),limit:56,tolerance:2});
  }
  // Reservar perfil, banda, avisos, cimas, cabeceras, contadores y checksum.
  const fixed=header.length+settings.length+marks.length+peaks.length+(terrain?1:0)+2*curves.length+3;
  if(fixed+16*curves.length>DISPLAY_LIMIT){
    if(work)throw Error('El trabajo y los avisos superan la longitud de 837 caracteres. Reduce los avisos o divide el recorrido.');
    if(terrain)throw Error('TD2 supera la longitud admitida. Desactiva el terreno para usar TD1.');
    throw Error('La pantalla supera el límite de 837 caracteres. Reduce los avisos o restablece la banda.');
  }
  const knots=encodeCurves(curves,Math.floor((DISPLAY_LIMIT-fixed)/8));
  const body=header+(work?settings+knots.kj:'')+marks+(terrain?'B'+knots.gain+peaks:'');
  return body+raceChecksum(body);
}
export function decodeDisplay(code,plan) {
  if(typeof code!=='string'||!/^TD[12][A-Z0-9]{3}[0-8]{2}[DL][01][A-Z0-9]*$/.test(code)||code.length>DISPLAY_LIMIT||code.length<13||code.slice(3,6)!==plan.id||raceChecksum(code.slice(0,-3))!==code.slice(-3))throw Error('Configuración de pantalla inválida o de otro plan');
  const fields=[+code[6],+code[7]];
  if(fields[0]&&fields[0]===fields[1])throw Error('Campos repetidos');
  const profileEnd=code[9]==='1'?34:10, end=code.length-3;
  let start=profileEnd,mapFields,work,view;
  if(start<end&&code[start]==='M'){
    const band=code.slice(start+1,start+4);
    if(start+4>end||!/^[0-7]{3}$/.test(band)||new Set(band).size!==3)throw Error('Banda de mapa inválida');
    mapFields=[...band].map(Number);
    start+=4;
  }
  if(start<end&&code[start]==='V'){
    const mode=Number(code[start+1]),size=parseInt(code.slice(start+2,start+4),36);
    if(start+4>end||![1,2,3].includes(mode)||!Number.isInteger(size)||size>40||start+4+size*8>end)throw Error('Vista v54 inválida');
    const climbs=[];
    start+=4;
    for(let i=0;i<size;i++,start+=8){
      const a=parseInt(code.slice(start,start+4),36),b=parseInt(code.slice(start+4,start+8),36);
      if(a<(climbs.at(-1)?.end??0)||b<=a||b>plan.distance)throw Error('Subida v54 inválida');
      climbs.push({start:a,end:b});
    }
    view={layout:mode&1?'kj':'original',autoClimb:!!(mode&2),climbs};
  }
  if(start<end&&code[start]==='K'){
    const parsed=readWork(code,start,end,plan.distance);
    work=parsed.work;
    start=parsed.next;
  }
  let cueEnd=end,terrain;
  if(code.startsWith('TD2')){
    let i=start;
    while(i<end&&['F','W'].includes(code[i]))i+=5;
    cueEnd=i;
    const samples=[];
    if(code[i]==='A'&&i+100<=end){
      // Primeras versiones de TD2 con 24 muestras equidistantes.
      i++;
      for(let j=0;j<24;j++,i+=4)samples.push({d:plan.distance*j/23,gain:parseInt(code.slice(i,i+4),36)});
    }else if(code[i]==='B'&&i+3<=end){
      const size=parseInt(code.slice(i+1,i+3),36);
      i+=3;
      if(size<2||size>56||i+8*size+3>end)throw Error('Longitud del terreno TD2 inválida');
      for(let j=0;j<size;j++,i+=8)samples.push({d:parseInt(code.slice(i,i+4),36),gain:parseInt(code.slice(i+4,i+8),36)});
    }else throw Error('Terreno TD2 inválido');
    if(samples[0].d!==0||samples[0].gain!==0||samples.at(-1).d!==plan.distance||
      samples.some((p,n)=>n>0&&(p.d<=samples[n-1].d||p.gain<samples[n-1].gain)))throw Error('Muestras TD2 inválidas');
    const count=parseInt(code.slice(i+1,i+3),36);
    if(code[i]!=='C'||count>160||i+3+4*count!==end)throw Error('Cimas TD2 inválidas');
    const summits=Array.from({length:count},(_,n)=>parseInt(code.slice(i+3+n*4,i+7+n*4),36));
    if(summits.some((v,n)=>v<=0||v>plan.distance||(n>0&&v<=summits[n-1])))throw Error('Cimas TD2 inválidas');
    terrain={samples,gain:samples.at(-1).gain,summits};
  }
  if(cueEnd<start||(cueEnd-start)%5||(cueEnd-start)/5>160)throw Error('Longitud de configuración inválida');
  const profile=profileEnd===34?[...code.slice(10,34)].map(x=>parseInt(x,36)):[];
  const cues=[];
  for(let i=start;i<cueEnd;i+=5){
    const type=code[i],d=parseInt(code.slice(i+1,i+5),36);
    if(!['F','W'].includes(type)||d>=plan.distance||d<(cues.at(-1)?.d??0)||cues.some(c=>c.d===d&&c.type===type))throw Error('Punto de pantalla inválido');
    cues.push({type,d});
  }
  return {fields,...(view?{view}:{}),...(mapFields?{mapFields}:{}),theme:code[8]==='D'?'dark':'light',profile,cues,...(work?{work}:{}),...(terrain?{terrain}:{})};
}
export function nextDisplayCue(cues,type,d) {
  return cues.find(c=>c.type===type&&c.d>=d)??null;
}

// Perfil y pendientes calculados sobre el trazado original suavizado, no sus 24 puntos normalizados.
// La ganancia restante es una estimación con la histéresis de 3 m del Planner.
export function displayTerrain(points,hasEle,climbs=[]){
  if(!hasEle||points.length<2||!points.every(p=>Number.isFinite(p.es)&&Number.isFinite(p.d)))return null;
  let gain=0,base=points[0].es;
  const samples=points.map(p=>{
    if(p.es-base>=3){gain+=p.es-base;base=p.es;}
    else if(base-p.es>=3)base=p.es;
    return {d:p.d,gain};
  });
  const summits=climbs.map(c=>c.end).filter(d=>Number.isFinite(d)&&d>0&&d<=points.at(-1).d).sort((a,b)=>a-b);
  return {samples,summits:[...new Set(summits)],gain};
}
export function displayTerrainAt(terrain,d){
  if(!terrain||!Number.isFinite(d))return {ascent:null,summits:[]};
  const p=terrain.samples;
  let lo=0,hi=p.length-1;
  while(hi-lo>1){const mid=(hi+lo)>>1;if(p[mid].d<=d)lo=mid;else hi=mid;}
  const a=p[lo],b=p[hi],f=Math.max(0,Math.min(1,(d-a.d)/Math.max(1e-9,b.d-a.d)));
  return {ascent:Math.max(0,Math.round(terrain.gain-a.gain-(b.gain-a.gain)*f)),summits:terrain.summits.filter(x=>x>d)};
}
