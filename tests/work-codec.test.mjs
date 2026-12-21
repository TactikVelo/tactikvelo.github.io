import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync,writeFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeRacePlan,raceChecksum } from '../race-plan.js';
import { encodeDisplay,encodeTerrainDisplay,decodeDisplay } from '../display-studio.js';

const tv='TV1C0S2SW12KW00000000000000007PS01UO01O000FFK02TO00000X77';
const plan=decodeRacePlan(tv);
const prefs={fields:[0,0],mapFields:[0,1,3]};
const marks=[{type:'W',d:3000}];
const profile=Array.from({length:24},(_,i)=>i);
const work={
  mode:'kj',firstKj:200,everyKj:300,firstMin:15,everyMin:20,backupMin:40,count:4,budget:1500,
  samples:[{d:0,kj:0},{d:5000,kj:500},{d:10000,kj:500},{d:20000,kj:1300}]
};
const terrain={summits:[5000],gain:300,samples:[{d:0,gain:0},{d:5000,gain:300},{d:20000,gain:300}]};
// Mismos vectores que en el campo Garmin. Incluyen una bajada sin pedalear.
const td1='TD1X7700D0M013K1105K08C0F0K1404015O040000000003UW00DW07PS00DW0FFK0104W02BCMD2';
const td2='TD2X7700D0M013K1105K08C0F0K1404015O040000000003UW00DW07PS00DW0FFK0104W02BCB030000000003UW008C0FFK008CC0103UWOW3';
const checked=body=>body+raceChecksum(body);
const water=n=>Array.from({length:n},(_,i)=>({type:'W',d:100*(i+1)}));

test('K1 se intercala entre banda y avisos en TD1 y TD2, sin cambiar el formato anterior',()=>{
  assert.equal(encodeDisplay(plan,prefs,[],marks,work),td1);
  assert.equal(encodeTerrainDisplay(plan,prefs,[],marks,null,work),td1);
  assert.equal(encodeTerrainDisplay(plan,prefs,[],marks,terrain,work),td2);
  for(const [t,code,legacy] of [[null,td1,'TD1X7700D0M013W02BC0S2'],[terrain,td2,'TD2X7700D0M013W02BCB030000000003UW008C0FFK008CC0103UWFQ9']]){
    assert.equal(encodeTerrainDisplay(plan,prefs,[],marks,t),legacy);
    const old=decodeDisplay(legacy,plan);
    assert.ok(!('work' in old));
    assert.deepEqual(decodeDisplay(code,plan),{...old,work});
  }
});

test('K1 admite los tres modos, límites inclusivos, presupuesto automático y avisos fijos',()=>{
  const cues=[{type:'F',d:3000},...marks];
  for(const rule of [
    {...work,mode:'off',count:0,budget:0},
    {...work,mode:'time',count:160,firstKj:1,everyKj:3000,firstMin:1,everyMin:180,backupMin:180,budget:99999},
    {...work,mode:'kj',count:0,firstKj:3000,everyKj:1,firstMin:180,everyMin:1,backupMin:1}
  ]){
    const code=encodeDisplay(plan,{},profile,cues,rule);
    assert.ok(code.startsWith('K1',34));
    const decoded=decodeDisplay(code,plan);
    assert.deepEqual(decoded.work,rule);
    assert.deepEqual(decoded.profile,profile);
    assert.deepEqual(decoded.cues,cues);
  }
});

test('K1 redondea una vez y conserva salida, cambios de esfuerzo y meta en metros y kJ',()=>{
  const samples=[
    {d:0,kj:0},{d:0.1,kj:0.02},{d:4999.6,kj:499.1},{d:5000.2,kj:499.8},
    {d:9999.9,kj:499.8},{d:19999.9,kj:1299.7}
  ];
  const rounded=decodeDisplay(encodeDisplay(plan,prefs,[],marks,{...work,samples}),plan);
  assert.deepEqual(rounded.work,work);
  const linear=Array.from({length:2001},(_,i)=>({d:i*10,kj:i}));
  const compact=decodeDisplay(encodeDisplay(plan,prefs,[],marks,{...work,samples:linear}),plan);
  assert.deepEqual(compact.work.samples,[linear[0],linear.at(-1)]);
});

test('TD2 distribuye espacio entre ambas curvas, conservando perfil, totales, cimas y avisos',()=>{
  const samples=Array.from({length:2001},(_,i)=>({d:i*10,kj:i+10*Math.sin(i/10),gain:i*2+30*Math.sin(i/17)}));
  const t={samples,gain:samples.at(-1).gain,summits:[5000,10000]};
  const cues=water(50);
  const code=encodeTerrainDisplay(plan,prefs,profile,cues,t,{...work,samples});
  assert.ok(code.length<=837&&code.length>829);
  const decoded=decodeDisplay(code,plan);
  assert.deepEqual(decoded.profile,profile);
  assert.deepEqual(decoded.cues,cues);
  assert.deepEqual(decoded.terrain.summits,t.summits);
  for(const [key,curve,max] of [['kj',decoded.work,40],['gain',decoded.terrain,56]]){
    const p=curve.samples;
    assert.ok(p.length>2&&p.length<=max);
    assert.deepEqual(p[0],{d:0,[key]:0});
    assert.deepEqual(p.at(-1),{d:plan.distance,[key]:Math.round(samples.at(-1)[key])});
  }
});

test('Admite 837 caracteres exactos y rechaza el siguiente aviso sin descartarlo',()=>{
  for(const [t,n] of [[null,157],[{...terrain,summits:[5000,10000]},151]]){
    const encode=count=>encodeTerrainDisplay(plan,{},[],water(count),t,work);
    const code=encode(n);
    assert.equal(code.length,837);
    assert.deepEqual(decodeDisplay(code,plan).cues,water(n));
    assert.throws(()=>encode(n+1),/837/);
  }
});

test('El emisor rechaza valores inválidos y curvas incoherentes antes de comprimir',()=>{
  const encode=change=>encodeDisplay(plan,prefs,[],marks,{...work,...change});
  for(const values of [
    {mode:'km'},{mode:'off'},{firstKj:0},{everyKj:3001},{firstMin:0},{everyMin:181},{backupMin:1.5},
    {count:-1},{count:161},{budget:100000},{budget:'0'},{samples:[]},{samples:work.samples.slice(1)},
    {samples:work.samples.slice(0,-1)}
  ])assert.throws(()=>encode(values),/trabajo/);
  for(const point of [{d:0,kj:5},{d:5000,kj:499.99},{d:6000,kj:400},{d:7000,kj:NaN},{d:NaN,kj:501},{d:7000,kj:36**4}]){
    assert.throws(()=>encode({samples:[...work.samples.slice(0,2),point,work.samples.at(-1)]}),/trabajo/);
  }
});

function corrupt(offset,replacement){
  const body=td1.slice(0,-3),i=body.indexOf('K1')+offset;
  return checked(body.slice(0,i)+replacement+body.slice(i+replacement.length));
}
test('El lector rechaza bloques truncados, campos inválidos y curvas manipuladas incluso con checksum correcto',()=>{
  for(const [offset,value] of [
    [1,'2'],[2,'3'],[2,'0'],[3,'000'],[6,'ZZZ'],[9,'00'],[11,'ZZ'],[13,'00'],
    [15,'ZZ'],[17,'ZZZZ'],[21,'01'],[21,'15'],[21,'05'],[23,'0001'],[27,'0001'],
    [31,'0000'],[39,'03UW'],[43,'0001'],[47,'0FFJ']
  ])assert.throws(()=>decodeDisplay(corrupt(offset,value),plan));
  for(const end of [15,16,30,36,68])assert.throws(()=>decodeDisplay(checked(td1.slice(0,end)),plan));
  assert.throws(()=>decodeDisplay(checked(td1.slice(0,14)+'W0000'+td1.slice(14,-3)),plan));
});

test('El validador de Garmin y la web coinciden en K1 con y sin terreno',{skip:spawnSync('python3',['--version']).status!==0},t=>{
  const dir=mkdtempSync(join(tmpdir(),'work-codec-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const cli=fileURLToPath(new URL('../garmin/race-display/build-plan.py',import.meta.url));
  const a=join(dir,'plan.txt'),b=join(dir,'display.txt');
  writeFileSync(a,tv);
  const validate=code=>{
    writeFileSync(b,code);
    return spawnSync('python3',[cli,'--code',a,'--display',b,'--check-only'],{encoding:'utf8'});
  };
  for(const code of [td1,td2,encodeTerrainDisplay(plan,{...prefs,layout:"kj",autoClimb:true},profile,marks,terrain,work,[{start:500,end:1500}]),encodeDisplay(plan,{},profile,marks,{...work,mode:'time'}),encodeDisplay(plan,{},[],water(157),{...work,mode:'off',count:0})]){
    const result=validate(code);
    assert.equal(result.status,0,result.stderr);
  }
  for(const code of [corrupt(2,'0'),corrupt(43,'0001')])assert.equal(validate(code).status,2);
});

test('v54: diseño y subidas opcionales con códigos anteriores intactos',()=>{
  const ranges=[{start:500,end:1500},{start:3000,end:5000}];
  const code=encodeDisplay(plan,{layout:'kj',autoClimb:true,fields:[8,3]},[],[],null,ranges);
  assert.equal(code,'TD1X7783D0V30200DW015O02BC03UWV2R');
  assert.deepEqual(decodeDisplay(code,plan).view,{layout:'kj',autoClimb:true,climbs:ranges});
  const combined=encodeTerrainDisplay(plan,{...prefs,layout:'kj',autoClimb:true},profile,marks,terrain,work,ranges);
  const decoded=decodeDisplay(combined,plan);
  assert.equal(decoded.view.layout,'kj');assert.deepEqual(decoded.view.climbs,ranges);
  assert.deepEqual(decoded.work,work);
  assert.equal(encodeDisplay(plan,prefs,[],marks,work),td1);
  assert.throws(()=>decodeDisplay(checked(code.slice(0,-3).replace('V3','V9')),plan));
  assert.throws(()=>encodeDisplay(plan,{layout:'kj'},[],[],work,[{start:0,end:2000},{start:500,end:3000}]));
});
