import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildRacePlan,raceChecksum} from '../race-plan.js';
import {encodeDisplay,encodeTerrainDisplay,decodeDisplay} from '../display-studio.js';

function fixture(n){
  const ranges=Array.from({length:n},(_,i)=>({start:i*1500+321,end:i*1500+1112}));
  const distance=n*1500+500,t=Object.assign([0,distance*240],{dw:[]});
  const plan=buildRacePlan([{d:0,es:100,lat:41,lon:2},{d:distance,es:100,lat:42,lon:3}],{t});
  const samples=[{d:0,gain:0},...ranges.map((c,i)=>({d:c.end,gain:(i+1)*50})),{d:distance,gain:n*50}];
  const terrain={samples,summits:ranges.map(c=>c.end),gain:n*50};
  const work={mode:'off',count:0,budget:0,firstKj:200,everyKj:200,firstMin:30,everyMin:30,backupMin:40,samples:samples.map(p=>({d:p.d,kj:Math.round(p.d*.03+p.gain*.2)}))};
  return {ranges,plan,terrain,work};
}
const profile=Array(24).fill(10),prefs={fields:[8,3],mapFields:[0,1,3],layout:'kj',autoClimb:true};
const checked=body=>body+raceChecksum(body);
function checkIntervals(decoded,ranges,distance){
  const error=decoded.positionResolution/2;
  assert.equal(decoded.view.climbs.length,ranges.length);
  for(const [i,c] of ranges.entries()){
    const d=decoded.view.climbs[i];
    assert.ok(Math.abs(d.start-c.start)<=error);
    assert.ok(Math.abs(d.end-c.end)<=error);
    assert.ok(d.end>d.start&&d.start>=0&&d.end<=distance);
    if(i>0)assert.ok(d.start>decoded.view.climbs[i-1].end,'no fusiona dos ascensiones separadas');
  }
}
test('Ultras TD1 y TD2: todas las ascensiones se conservan, incluso más de 160',()=>{
  let compact=0;
  for(const n of [41,80,120,160,200,250,350]){
    const {ranges,plan,terrain,work}=fixture(n);
    for(const t of [null,terrain]){
      const code=encodeTerrainDisplay(plan,prefs,profile,[],t,work,ranges),d=decodeDisplay(code,plan);
      assert.ok(code.length<=837);
      assert.equal(d.requiredVersion,55);
      assert.equal(d.view.layout,'kj');assert.equal(d.view.autoClimb,true);
      assert.deepEqual(d.fields,[8,3]);assert.deepEqual(d.mapFields,[0,1,3]);
      assert.equal(d.work.samples.at(-1).d,plan.distance);
      checkIntervals(d,ranges,plan.distance);
      if(t){
        assert.deepEqual(d.terrain.summits,d.view.climbs.map(c=>c.end));
        assert.equal(d.terrain.gain,t.gain);
        assert.equal(d.terrain.samples.at(-1).d,plan.distance);
      }
      if(d.positionResolution>1)compact++;
    }
  }
  assert.ok(compact>0);
});
test('TD2 Race kJ sin automático no duplica cimas; Original tampoco pierde cimas',()=>{
  const {ranges,plan,terrain,work}=fixture(200);
  for(const layout of ['kj','original']){
    const code=encodeTerrainDisplay(plan,{...prefs,layout,autoClimb:false},profile,[],terrain,work,ranges);
    const data=decodeDisplay(code,plan);
    assert.ok(code.length<=837);assert.equal(data.requiredVersion,55);
    assert.equal(data.terrain.summits.length,ranges.length);
    assert.ok(data.terrain.summits.every((d,i)=>Math.abs(d-ranges[i].end)<=data.positionResolution/2));
    if(layout==='kj')assert.deepEqual(data.view,{layout:'kj',autoClimb:false,climbs:[]});
    else assert.equal(data.view,undefined);
  }
});
test('El límite de la casilla es explícito y no degrada silenciosamente la lista',()=>{
  const {ranges,plan,terrain,work}=fixture(600);
  assert.throws(()=>encodeTerrainDisplay(plan,prefs,profile,[],terrain,work,ranges),/837.*subidas/i);
  const {ranges:climbs,plan:route}=fixture(41);
  assert.throws(()=>encodeDisplay(route,prefs,[],[],null,[...climbs,{start:1,end:1000}]),/Subidas incompatibles/);
});
test('Lector web y validador Python coinciden en códigos compactos y corrupciones',{skip:spawnSync('python3',['--version']).status!==0},t=>{
  const dir=mkdtempSync(join(tmpdir(),'ultra-codec-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const cli=fileURLToPath(new URL('../garmin/race-display/build-plan.py',import.meta.url));
  const a=join(dir,'plan.txt'),b=join(dir,'display.txt');
  function validate(plan,code){writeFileSync(a,plan.code);writeFileSync(b,code);return spawnSync('python3',[cli,'--code',a,'--display',b,'--check-only'],{encoding:'utf8'});}
  for(const n of [41,120,200,350]){
    const {ranges,plan,terrain,work}=fixture(n);
    for(const [p,terr] of [[prefs,terrain],[prefs,null],[{...prefs,autoClimb:false},terrain]]){
      const code=encodeTerrainDisplay(plan,p,profile,[],terr,work,ranges);
      const result=validate(plan,code);assert.equal(result.status,0,result.stderr);
    }
    const code=encodeTerrainDisplay(plan,prefs,profile,[],terrain,work,ranges),body=code.slice(0,-3);
    const ix=body.indexOf('V6');
    assert.ok(ix>=0);
    for(const bad of [
      checked(body.slice(0,ix+2)+'9'+body.slice(ix+3)),
      checked(body.slice(0,ix+5)+'ZZZZZ'+body.slice(ix+10)),
      checked(body.slice(0,-1)),
      checked(body.slice(0,ix+3)+'ZZ'+body.slice(ix+5))
    ]){
      assert.throws(()=>decodeDisplay(bad,plan));
      assert.equal(validate(plan,bad).status,2);
    }
  }
});
test('Los avisos y el trabajo existente no se eliminan al compactar ascensiones',()=>{
  const {ranges,plan,terrain,work}=fixture(120);
  const cues=Array.from({length:15},(_,i)=>({type:'W',d:3000+i*5000}));
  const code=encodeTerrainDisplay(plan,prefs,profile,cues,terrain,work,ranges),data=decodeDisplay(code,plan);
  checkIntervals(data,ranges,plan.distance);assert.deepEqual(data.cues,cues);assert.deepEqual(data.profile,profile);
  assert.equal(data.work.samples.at(-1).kj,work.samples.at(-1).kj);
  assert.ok(code.length<=837);
});
