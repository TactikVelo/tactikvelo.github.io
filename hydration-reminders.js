// Recordatorios de la bebida que ya figura en el plan. No calculan una nueva
// necesidad ni registran consumos. Las fracciones se reinician al cambiar bidón.
import {distAtTime,gradeAt,slopeKind,terrainIn,terrainMinutes,timeAt} from './logic.js';
export const portionName = p=>p===1?'1/4 bidón':'1/2 bidón';
export const portionTag = p=>p===1?'Q':'H';
export function hydrationReminders({points,tl,legs=[],portion,meals=[],terrain='road',water=[]}={}) {
  if(![1,2].includes(portion)||points?.length<2||tl?.t?.length!==points.length||!Number.isFinite(tl.total))return [];
  const zones=terrainMinutes(points,tl.t,{terrain});
  const occupied=[...meals,...water].map(x=>Number.isFinite(x.ms)?x.ms:Number.isFinite(x.d)?timeAt(points,tl.t,x.d):null).filter(Number.isFinite);
  const out=[],byBottle=new Map();
  for(const leg of legs){
    const {id,ml0,ml,ms0,ms1}=leg;
    if(![ml0,ml,ms0,ms1].every(Number.isFinite)||ml0<=0||ml<=0||ms1<=ms0)continue;
    const target=ml0*portion/4, before=byBottle.get(id)||0, after=before+ml;
    byBottle.set(id,after);
    for(let level=(Math.floor((before+1e-6)/target)+1)*target;level<=Math.min(after,ml0)+1e-6;level+=target){
      const due=ms0+(level-before)/ml*(ms1-ms0);
      // Se puede anticipar ligeramente dentro del mismo tramo de bebida.
      // Evita solapar puntos de comida, recargas y paradas; nunca acumula tomas.
      let found=null;
      for(let offset=0;offset<=120000;offset+=15000){
        const ms=Math.min(due-1000,tl.total-1000)-offset;
        if(ms<=ms0||ms<=0||ms>ms1||out.length&&ms-out.at(-1).ms<60000)continue;
        if(occupied.some(t=>Math.abs(t-ms)<60000))continue;
        const d=distAtTime(points,tl.t,ms);
        if(!Number.isFinite(d)||d<=0||d>=points.at(-1).d)continue;
        const zone=terrainIn(zones,ms),slope=slopeKind(gradeAt(points,d,150));
        if(['parada','malo','prohibido'].includes(zone.cls)||['bajada','rampa'].includes(slope)||slopeKind(zone.g)==='bajada')continue;
        if(tl.t.dw?.some(w=>Math.abs(w.d-d)<1))continue;
        found={d,ms,portion,label:'Beber '+portionName(portion)};
        break;
      }
      if(found){out.push(found);occupied.push(found.ms);if(out.length>=2000)return out;}
    }
  }
  return out.sort((a,b)=>a.d-b.d);
}
// Reconocimiento del punto de un plan en el archivo de actividad. No indica
// que se haya mostrado un aviso ni que se haya bebido.
export function reminderCoverage(reminders=[],ranges=[]){
  return reminders.filter(m=>ranges.some(r=>r.a<=m.d&&m.d<=r.b)).length;
}
