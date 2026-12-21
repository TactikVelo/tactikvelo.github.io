import test from 'node:test';
import assert from 'node:assert/strict';
import {precisionCalibration,precisionStudy,lateralDrag,arrivalForecast} from '../precision-engine.js';
import {predictScenarios} from '../logic.js';
const points=Array.from({length:101},(_,i)=>({d:i*100,lat:41+i*.001,lon:2,es:100}));
const pace={profile:'mtb',terrain:'mtb',ftp:245,intent:'tempo'};
const surface=[{d0:0,d1:5000,cls:'carretera'},{d0:5000,d1:10000,cls:'sendero'}];
const {tl,slow}=predictScenarios(points,pace,{surfaces:surface,dwells:[{d:4500,min:5}]});
const weather=[{d:0,wind:25,windFrom:90,gust:30,rainProb:0,rel:{head:0,cross:25}},{d:10000,wind:25,windFrom:90,gust:30,rainProb:0,rel:{head:0,cross:25}}];
test('calibración cronológica, desduplicación y rechazo sin mejora',()=>{
 const rows=Array.from({length:5},(_,i)=>({key:'x',id:String(i+1),ratio:1.15,terrain:{carretera:1.1}}));
 const a=precisionCalibration([...rows,rows[0]],'x');
 assert.equal(a.global.n,5);assert.equal(a.global.evaluated,2);assert.ok(a.global.validated);assert.equal(a.global.factor,1.15);
 assert.equal(precisionCalibration(rows.slice(0,3),'x').global.validated,false);
 assert.equal(precisionCalibration(rows.map((r,i)=>({...r,ratio:i<3?1.2:1})),'x').global.validated,false);
 assert.equal(a.terrain.carretera.validated,true);
});
test('viento transversal aumenta resistencia longitudinal sin dirección preferida',()=>{
 assert.equal(lateralDrag(8,0,0),.5*1.225*.32*8**3);
 assert.ok(lateralDrag(8,0,5)>lateralDrag(8,0,0));assert.equal(lateralDrag(8,0,-5),lateralDrag(8,0,5));
});
test('estudio por sectores acotado y sin modificar líneas de tiempo',()=>{
 const before=JSON.stringify(tl),calibration=precisionCalibration([],'x');
 const r=precisionStudy({points,tl,slow,surfaces:surface,weather,hasEle:true,confirmed:true,calibration});
 assert.equal(JSON.stringify(tl),before);assert.equal(r.central,tl.total);assert.equal(r.slow,slow.total);
 assert.ok(r.windMs>0);assert.ok(r.physics.ms>0);assert.ok(r.upper>=r.refined&&r.lower<=r.refined);
 assert.equal(r.sectors.at(-1).b,10000);assert.ok(r.sectors.every(q=>q.level==='media'));
 const missing=precisionStudy({points,tl,slow,surfaces:[],weather:[],hasEle:false,calibration});
 assert.ok(missing.sectors.every(q=>q.level==='baja'));assert.equal(missing.windMs,0);assert.equal(missing.physics,null);
 const mixed=precisionStudy({points,tl,slow,surfaces:[{d0:0,d1:1800,cls:'carretera'}],weather,hasEle:true,confirmed:true,calibration});
 assert.equal(mixed.physics,null,'No extrapolar asfalto conocido a una parte de sector sin confirmar');
});
test('ETA sin extrapolar paradas y sin señal caducada',()=>{
 const t=Object.assign(points.map(p=>p.d*1000+(p.d>4500?300000:0)),{dw:[{d:4500,ms:300000,j:45}]});
 const now=1000000,observations=Array.from({length:6},(_,i)=>({d:1000+200*i,t:now-150000+30000*i}));
 const f=arrivalForecast(points,t,2000,now,observations);
 assert.ok(f.adapted);assert.equal(f.ratio,.85);assert.equal(f.eta,now+300000+8000000*.85);
 assert.equal(arrivalForecast(points,t,2000,now,[],now-31000),null);
 assert.equal(arrivalForecast(null,null,0,now),null);
 const paused=arrivalForecast(points,t,2000,now,[{d:2000,t:now-30000},{d:2000,t:now}]);
 assert.equal(paused.adapted,false);assert.equal(paused.eta,now+8300000);
 assert.equal(arrivalForecast(points,t,2000,now+90000,observations).adapted,false);
});
