// Display Studio: visual preferences and route-bound visual reminders, independent of TV1/FIT.
import { raceChecksum } from './race-plan.js';
import { pointAt } from './lib/track.js';
export const DISPLAY_FIELDS = ['Ocultar','Pulso (FC)','Cadencia','Velocidad','Altitud','Dist. restante','Tiempo transcurr.','Tiempo restante est.'];
export const DISPLAY_PRESETS = {
  race:{fields:[0,0],profile:true,theme:'dark'},
  mtb:{fields:[5,4],profile:true,theme:'dark'},
  road:{fields:[3,2],profile:true,theme:'light'},
  endurance:{fields:[6,5],profile:false,theme:'dark'}
};
export function normalizeDisplay(value) {
  const valid = x => Number.isInteger(x)&&x>=0&&x<DISPLAY_FIELDS.length;
  const a=valid(value?.fields?.[0])?value.fields[0]:1;
  let b=valid(value?.fields?.[1])?value.fields[1]:2;
  if(a && a===b)b=0;
  return {fields:[a,b],profile:value?.profile!==false,theme:value?.theme==='light'?'light':'dark'};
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
export function encodeDisplay(plan,prefs,profile,cues) {
  const p=normalizeDisplay(prefs), nums=p.profile&&profile.length===24?profile:[];
  const ordered=displayCues(cues,plan.distance);
  if(ordered.length>160)throw Error('Demasiados puntos para Display Studio (máximo 160). Reduce los avisos o divide el recorrido.');
  if(!/^[A-Z0-9]{3}$/.test(plan.id)||nums.some(n=>!Number.isInteger(n)||n<0||n>35))throw Error('Datos de pantalla inválidos');
  const body='TD1'+plan.id+p.fields.join('')+(p.theme==='dark'?'D':'L')+(nums.length?'1':'0')+nums.map(n=>enc(n,1)).join('')+ordered.map(c=>c.type+enc(c.d,4)).join('');
  return body+raceChecksum(body);
}
// TD2 conserva TD1 y añade terreno real comprimido, independiente del perfil visible.
export function encodeTerrainDisplay(plan,prefs,profile,cues,terrain){
  if(!terrain)return encodeDisplay(plan,prefs,profile,cues);
  const old=encodeDisplay(plan,prefs,profile,cues);
  const ascent=Array.from({length:24},(_,i)=>terrain.gain-displayTerrainAt(terrain,plan.distance*i/23).ascent).map(n=>Math.max(0,Math.round(n)));
  ascent[0]=0;ascent[23]=Math.round(terrain.gain);
  if(ascent.some((n,i)=>n>=36**4||(i&&n<ascent[i-1])))throw Error('Desnivel fuera de rango');
  const summits=[...new Set(terrain.summits.map(Math.round))].filter(d=>d>0&&d<=plan.distance);
  if(summits.length>160)throw Error('Demasiadas cimas');
  const body='TD2'+old.slice(3,-3)+'A'+ascent.map(x=>enc(x,4)).join('')+'C'+enc(summits.length,2)+summits.map(x=>enc(x,4)).join('');
  if(body.length+3>837)throw Error('TD2 supera la longitud admitida. Usa TD1 para mantener los datos básicos.');
  return body+raceChecksum(body);
}
export function decodeDisplay(code,plan) {
  if(typeof code!=='string'||!/^TD[12][A-Z0-9]{3}[0-7]{2}[DL][01][A-Z0-9]*$/.test(code)||code.length>837||code.length<13||code.slice(3,6)!==plan.id||raceChecksum(code.slice(0,-3))!==code.slice(-3))throw Error('Configuración de pantalla inválida o de otro plan');
  const fields=[+code[6],+code[7]];
  if(fields[0]&&fields[0]===fields[1])throw Error('Campos repetidos');
  const start=code[9]==='1'?34:10, end=code.length-3;
  let cueEnd=end,terrain;
  if(code.startsWith('TD2')){
    let i=start;
    while(i<end&&['F','W'].includes(code[i]))i+=5;
    cueEnd=i;
    if(code[i]!=='A'||i+100>end||code[i+97]!=='C')throw Error('Terreno TD2 inválido');
    const ascent=Array.from({length:24},(_,n)=>parseInt(code.slice(i+1+n*4,i+5+n*4),36));
    const count=parseInt(code.slice(i+98,i+100),36);
    if(ascent[0]!==0||ascent.some((v,n)=>!Number.isFinite(v)||(n>0&&v<ascent[n-1]))||count>160||i+100+4*count!==end)throw Error('Terreno TD2 inválido');
    const summits=Array.from({length:count},(_,n)=>parseInt(code.slice(i+100+n*4,i+104+n*4),36));
    if(summits.some((v,n)=>v<=0||v>plan.distance||(n>0&&v<=summits[n-1])))throw Error('Cimas TD2 inválidas');
    terrain={samples:ascent.map((gain,n)=>({d:plan.distance*n/23,gain})),gain:ascent.at(-1),summits};
  }
  if(cueEnd<start||(cueEnd-start)%5||(cueEnd-start)/5>160)throw Error('Longitud de configuración inválida');
  const profile=start===34?[...code.slice(10,34)].map(x=>parseInt(x,36)):[];
  const cues=[];
  for(let i=start;i<cueEnd;i+=5){
    const type=code[i],d=parseInt(code.slice(i+1,i+5),36);
    if(!['F','W'].includes(type)||d>=plan.distance||d<(cues.at(-1)?.d??0)||cues.some(c=>c.d===d&&c.type===type))throw Error('Punto de pantalla inválido');
    cues.push({type,d});
  }
  return {fields,theme:code[8]==='D'?'dark':'light',profile,cues,...(terrain?{terrain}:{})};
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
