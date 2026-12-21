import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeRide, freezePlan } from '../analytics.js';
import { readPoint } from '../analytics-chart.js';
import { overview, focusDetail, previousRide, rideComparison, segmentTables } from '../analytics-report.js';
import { timeline } from '../logic.js';
import { workCurve } from '../work-plan.js';

const start=Date.UTC(2026,1,1);
const close=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<.00001,`${a} frente a ${b}`);

function fixture(n=100){
  const points=Array.from({length:n+1},(_,i)=>({lat:41+.09*i/n,lon:1,d:10000*i/n,es:120+60*i/n}));
  const t=points.map((_,i)=>1000000*i/n);
  const tl={t,total:t.at(-1),seg:{w:points.slice(1).map((_,i)=>i<n/2?300:100)}};
  const args={name:'Ruta',routeId:'id',start,mode:'central',points,timeline:tl,baseline:tl,pace:{profile:'mtb'},
    surfaces:[{cls:'pista',d0:0,d1:4550},{cls:'sendero',d0:4550,d1:10000}],
    climbs:[{name:'Puerto',start:0,end:5000}]};
  const ride=points.map((p,i)=>({...p,t:start+Math.min(i,n/2)*1100000/n+Math.max(0,i-n/2)*900000/n,w:i<=n/2?280:50}));
  return {args,plan:freezePlan(args),ride};
}

test('mismo punto, distintos ritmos y potencias en subida y llano, antes de reducir la curva',()=>{
  const {plan,ride}=fixture(2000);
  const r=analyzeRide(plan,ride);
  close(r.work.planKj,200);
  close(r.work.realKj,176.5);
  close(r.work.deltaKj,-23.5);
  close(r.work.coverage,1);
  assert.equal(r.work.missingMs,0);
  assert.ok(r.graph.length<=401);
  close(r.sections[0].work.planKj,150);
  close(r.sections[0].work.realKj,154);
  close(r.sections[0].work.deltaKj,4);
  close(r.sections[0].real-r.sections[0].plan,50000);
  for(const rows of [r.splits,r.surfaceRows])for(const field of ['planKj','realKj','deltaKj']){
    close(rows.reduce((a,s)=>a+s.work[field],0),r.work[field]);
  }
  close(readPoint(r,0).work.realKj,0);
  close(readPoint(r,2500).work.realKj,77);
  close(readPoint(r,5000).work.deltaKj,4);
  close(readPoint(r,7500).work.planKj,175);
  close(readPoint(r,10000).work.deltaKj,-23.5);
  assert.match(focusDetail(r,5000,r.splits[0],1,plan),/Dif. \+4 kJ/);
  assert.match(segmentTables(r,plan,true),/Medido 154 kJ/);
});

test('la curva conserva el trabajo de Planner con paradas concretas y paradas repartidas',()=>{
  const {args,ride}=fixture();
  const tl=timeline(args.points,{mode:'power',pFlat:180,pClimb:260,stopsMin:15,dwells:[{d:4203,min:8}]});
  const plan=freezePlan({...args,timeline:tl,baseline:tl});
  for(const p of ride.slice(51))p.t+=120000;
  ride.splice(51,0,...Array.from({length:24},(_,i)=>({...ride[50],w:900,t:ride[50].t+(i+1)*5000})));
  const r=analyzeRide(plan,ride);
  close(r.work.planKj,workCurve(args.points,tl).total);
  close(r.work.realKj,176.5);
  close(r.stopped,120000);
  close(r.work.coverage,1);
});

test('los huecos de GPS se excluyen a ambos lados y el cursor no los interpola',()=>{
  const {plan,ride}=fixture();
  const r=analyzeRide(plan,ride.filter((_,i)=>i>=10&&(i<=30||i>=60)&&i<=90));
  close(r.work.planKj,90);
  close(r.work.realKj,75.1);
  close(r.work.coverage,1);
  close(r.coverage,.5);
  close(r.sections[0].work.realKj,61.6);
  assert.equal(readPoint(r,5000),null);
  close(readPoint(r,6000).work.realKj,61.6);
  close(readPoint(r,9000).work.planKj,90);
  assert.match(overview(r,()=>''),/Trabajo mecánico · tramo común/);
});

test('cero vatios es un dato y ni la NP ni los promedios rellenan una señal parcial',()=>{
  const {plan,ride}=fixture();
  const coast=analyzeRide(plan,ride.map(q=>({...q,w:0})));
  assert.equal(coast.work.realKj,0);
  close(coast.work.deltaKj,-200);
  const absent=ride.map(q=>({...q,w:null}));
  absent.session={np:301};
  const empty=analyzeRide(plan,absent);
  assert.equal(empty.work.realKj,null);
  assert.equal(empty.work.coverage,0);
  assert.equal(empty.work.deltaKj,null);
  assert.equal(readPoint(empty,0).work.realKj,null);
  assert.ok(empty.splits.every(s=>s.work.realKj===null));
  assert.match(overview(empty,()=>''),/Sin potencia registrada/);
  ride[30].w=null;
  ride[40].w=3200;
  const r=analyzeRide(plan,ride);
  close(r.work.realKj,176.5-2*3.08);
  close(r.work.coverage,.978);
  close(r.work.missingMs,22000);
  close(readPoint(r,2900).work.realKj,29*3.08);
  assert.equal(readPoint(r,2950).work.realKj,null);
  assert.equal(readPoint(r,5000).work.realKj,null);
  close(readPoint(r,5000).work.planKj,150);
  assert.equal(r.work.deltaKj,null);
  assert.equal(r.splits[0].work.deltaKj,null);
  close(r.splits[1].work.deltaKj,-13.75);
  assert.match(overview(r,()=>''),/Medido parcial/);
});

test('una muestra aislada tras un retraso anómalo no rellena el intervalo sin señal',()=>{
  const {plan,ride}=fixture(1000);
  const r=analyzeRide(plan,ride.filter((_,i)=>i<=40||i>=50));
  close(r.work.missingMs,11000);
  assert.equal(r.work.deltaKj,null);
  close(r.work.realKj,176.5-3.08);
  assert.equal(r.unknown,0);
});

test('sin curva válida del plan se conservan las mediciones del archivo',()=>{
  const {plan,ride}=fixture();
  for(const watts of [[],[120],plan.watts.map((w,i)=>i===14?null:w)]){
    const r=analyzeRide({...plan,watts},ride);
    assert.equal(r.work.planKj,null);
    assert.equal(r.work.deltaKj,null);
    close(r.work.realKj,176.5);
    assert.equal(readPoint(r,0).work.planKj,null);
    assert.ok(r.surfaceRows.every(s=>s.work.planKj===null));
    assert.match(overview(r,()=>''),/El plan no incluye potencia/);
  }
});

test('historial por trazado y sentido, sin inferir resultados para informes antiguos o parciales',()=>{
  const {plan,ride}=fixture();
  const current=analyzeRide(plan,ride);
  const prior=analyzeRide({...plan,id:'otra-version',name:'Otro título'},ride.map(p=>({...p,t:p.t-86400000,w:170})));
  const old={...prior,work:undefined};
  const diff={...prior,work:{...prior.work,trackId:'otra-ruta'}};
  const partial={...prior,coverage:.99};
  const missing={...prior,work:{...prior.work,coverage:.7}};
  const future={...prior,at:start+1};
  const others=[future,current,partial,old,diff,missing];
  assert.equal(previousRide(current,others),null);
  assert.equal(previousRide(current,[...others,prior]),prior);
  assert.match(rideComparison(current,prior),/\+6,5 kJ/);
  assert.doesNotMatch(overview(old,()=>''),/Trabajo mecánico/);
  assert.equal(readPoint(old,1000).work,undefined);
});

test('el pulso no modifica el trabajo mecánico y no sustituye al potenciómetro',()=>{
  const {plan,ride}=fixture();
  const measured=analyzeRide(plan,ride.map(p=>({...p,hr:155})));
  const byPower=analyzeRide(plan,ride.map(p=>({...p,hr:105})));
  const noPower=analyzeRide(plan,ride.map(p=>({...p,w:null,hr:155})));
  assert.equal(measured.work.realKj,byPower.work.realKj);
  assert.equal(noPower.work.realKj,null);
  assert.equal(noPower.work.deltaKj,null);
  assert.equal(noPower.work.coverage,0);
});
