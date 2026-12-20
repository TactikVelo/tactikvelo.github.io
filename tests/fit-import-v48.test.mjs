import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRideFIT} from '../logic.js';

// Bloques FIT sintéticos: cabecera de 14 bytes y CRC simulado (el lector
// no comprueba el checksum). El tamaño declarado puede acabar antes del búfer.
function fit(data, declared=data.length, trailing=[0,0]){
  const bytes=new Uint8Array(14+data.length+trailing.length);
  bytes[0]=14;bytes[1]=0x20;bytes.set([46,70,73,84],8);
  new DataView(bytes.buffer).setUint32(4,declared,true);
  bytes.set(data,14);bytes.set(trailing,14+data.length);return bytes;
}
const definition=(fields,extra=[],header=0x40)=>[header,0,0,20,0,fields.length,...fields.flat(),...extra];
const fields=[[253,4,0x86],[0,4,0x85],[1,4,0x85],[7,2,0x84]];
const def=definition(fields);
const record=(w=150)=>{
  const v=new Uint8Array(15),d=new DataView(v.buffer);
  d.setUint32(1,1000000000,true);
  d.setInt32(5,Math.round(41/180*2**31),true);
  d.setInt32(9,Math.round(1/180*2**31),true);
  d.setUint16(13,w,true);return [...v];
};
test('FIT de actividad completo: posición, hora y potencia conservados, cero no es dato ausente',()=>{
  const r=parseRideFIT(fit([...def,...record(0),...record(65535)]));
  assert.equal(r.length,2);
  assert.ok(Math.abs(r[0].lat-41)<1e-6&&Math.abs(r[0].lon-1)<1e-6);
  assert.equal(r[0].t,(1000000000+631065600)*1000);
  assert.equal(r[0].w,0);assert.equal(r[1].w,null);
});
test('FIT de actividad: rechaza mensaje truncado aunque sobren bytes físicos',()=>{
  const data=[...def,...record()];
  for(let missing=1;missing<=14;missing++)
    assert.throws(()=>parseRideFIT(fit(data,data.length-missing)),/FIT incompleto: mensaje truncado/);
});
test('FIT de actividad: definición de mensaje incompleta',()=>{
  for(let n=1;n<def.length;n++)
    assert.throws(()=>parseRideFIT(fit(def,n)),/FIT incompleto: mensaje truncado/);
});
test('FIT de actividad: campos de desarrollador se consumen y se comprueba su límite',()=>{
  const data=[...definition(fields,[1,0,3,0],0x60),...record(),9,8,7];
  assert.equal(parseRideFIT(fit(data))[0].w,150);
  assert.throws(()=>parseRideFIT(fit(data,data.length-1)),/FIT incompleto/);
  const d=definition(fields,[1,0,3,0],0x60);
  for(let n=def.length;n<d.length;n++)
    assert.throws(()=>parseRideFIT(fit(d,n)),/FIT incompleto/);
});
test('FIT de actividad: no inventa la fecha de una marca comprimida sin referencia',()=>{
  assert.throws(()=>parseRideFIT(fit([0x81])),/hora comprimida sin referencia/);
});
test('FIT de actividad: arquitectura desconocida y tamaño declarado imposible',()=>{
  const bad=[...def];bad[2]=2;
  assert.throws(()=>parseRideFIT(fit(bad)),/arquitectura inválida/);
  assert.throws(()=>parseRideFIT(fit(def,def.length+10)),/FIT incompleto/);
});
