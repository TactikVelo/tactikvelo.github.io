import test from 'node:test';
import assert from 'node:assert/strict';
import {finalWind,finalWindLabel,officialLegs,parseOfficialKmList} from '../logic.js';

const route=[{lat:41,lon:1,d:0},{lat:41.2,lon:1,d:20000},{lat:41.4,lon:1,d:40000}];
const hours=[0,3600,7200,10800], wx=(speed,dir)=>({hourly:{time:hours,wind_speed_10m:speed,wind_direction_10m:dir}});
const same=(v)=>hours.map(()=>v);
test('el retorno usa los últimos 25 km, no la salida y pondera por distancia',()=>{
  const result=finalWind(route,[0,3600000,7200000],route,[wx(same(100),same(0)),wx(same(20),same(0)),wx(same(20),same(0))],0);
  assert.equal(result.distance,25000);assert.ok(Math.abs(result.head-20)<1e-8);
  assert.equal(finalWindLabel(result).level,'warn');
});
test('componente de cola, cara, lateral y track corto',()=>{
  const p=route.slice(0,2);
  for(const [dir,head,level] of [[180,-20,'favor'],[0,20,'warn'],[90,0,'neutral']]){
    const result=finalWind(p,[0,3600000],p,[wx(same(20),same(dir)),wx(same(20),same(dir))],0);
    assert.ok(Math.abs(result.head-head)<1e-7);assert.equal(result.distance,20000);assert.equal(finalWindLabel(result).level,level);
  }
  assert.equal(finalWindLabel({head:15}).level,'neutral');
  assert.equal(finalWindLabel({head:15.01}).level,'warn');
});
test('el viento cambia al retrasar el paso; sin cobertura no se extrapola',()=>{
  const p=route.slice(0,2), data=p.map(()=>wx([0,10,20,30],same(0)));
  const early=finalWind(p,[0,3600000],p,data,0), late=finalWind(p,[0,3600000],p,data,3600000);
  assert.ok(Math.abs(late.head-early.head-10)<1e-7);
  assert.equal(finalWind(p,[0,3600000],p,data,10800000),null);
  assert.equal(finalWind(p,[0,3600000],p,[wx([null,10,20,30],same(0)),data[1]],0),null);
});
test('los km oficiales mantienen precisión de un metro, sin juntar estaciones cercanas',()=>{
  assert.deepEqual(parseOfficialKmList('42, 42,05; 85.123',100000),[42000,42050,85123]);
  assert.deepEqual(parseOfficialKmList('42,85,90',100000),[42000,85000,90000]);
  assert.deepEqual(parseOfficialKmList('42; 120',100000),[]);
  assert.deepEqual(parseOfficialKmList('-42',100000),[]);
});
test('tramos lentos incluyen las paradas exactamente una vez y no cuentan fuentes sin agua',()=>{
  const points=[{d:0},{d:10000},{d:20000},{d:30000}],t=[0,3600000,7800000,11400000];
  // parada de 10 min en el km 10; llegada al km 20 tras 2h10.
  t.dw=[{j:1,d:10000,ms:600000}];
  const stations=[{d:10000,name:'Uno',water:false},{d:20000,name:'Dos',water:true},{d:10000,name:'duplicada',water:false}];
  const rows=officialLegs(points,t,11400000,stations,600,60);
  assert.deepEqual(rows.map(x=>[x.fromD,x.toD,x.ms,x.ml,x.hc]),[[0,10000,3600000,1300,60],[10000,20000,4200000,700,70],[20000,30000,3600000,600,60]]);
  assert.equal(rows[0].waterUntilD,20000);
  assert.equal(rows.reduce((n,x)=>n+x.ms,0),11400000);
  assert.equal(officialLegs(points,t,11400000,[],600,60).length,1);
});
