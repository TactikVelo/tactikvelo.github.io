import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as R from '../logic.js';

// Render real de la portada sin arrancar mapa, geolocalización ni peticiones de red.
function dashboard() {
  const node = { addEventListener(){}, classList:{add(){},remove(){},toggle(){}}, style:{}, dataset:{},
    querySelector(){return null}, querySelectorAll(){return []} };
  const document = { ...node, getElementById(){return node}, documentElement:node };
  const location = {search:'',hash:''};
  const source = fs.readFileSync(new URL('../app.js',import.meta.url),'utf8')
    .replace(/^import .*$/gm,'').split('\nrenderHome();\nsharedFromHash();')[0];
  const api = vm.runInNewContext(source+'\n;({S,build,renderTop})', {
    R, navigator:{}, AbortController, document, location, window:{addEventListener(){},location}, URLSearchParams, PACING_URL:'',
    MutationObserver:class {observe(){}}, localStorage:{getItem(){return null},setItem(){},removeItem(){}}
  }, {filename:'app.js'});
  const {S} = api;
  S.id='test';
  S.name='Ruta de montaña';
  S.raw=Array.from({length:201},(_,i)=>[41+i*.00045,0,300]);
  api.build();
  return {S, render(){api.renderTop(); return node.innerHTML}};
}

test('Portada: modo antes del ritmo, potencia explícita y confianza compacta',()=>{
  const {S,render}=dashboard();
  for (const mode of ['sencilla','rapida','completa']) {
    S.view=mode;
    const html=render();
    assert.match(html,new RegExp('data-view="'+mode+'" class="on" aria-pressed="true"'));
    assert.equal(html.match(/data-sec="ritmo3"/g)?.length,1);
    assert.ok(html.indexOf('id="view"') < html.indexOf('data-sec="ritmo3"'));
    assert.match(html,/W<\/strong> llano.*W<\/strong> subida/);
    const confidence=html.match(/<details class="confidence">([\s\S]*?)<\/details>/)[1];
    assert.match(confidence,/<summary><b>Confianza BAJA<\/b><span>Detalles<\/span><\/summary>/);
    assert.match(confidence,/Firme sin confirmar/);
    assert.ok(!confidence.includes('vmini'));
  }
});

test('El aviso de noche precede al ajuste de ritmo y queda fuera de Detalles',()=>{
  const {S,render}=dashboard();
  S.start=Date.UTC(2026,11,19,22);
  S.open.ritmo3=true;
  S.pace.drift={on:true,pct:8};
  const html=render();
  const risk=html.indexOf('Llegada conservadora de noche');
  assert.ok(risk>=0 && risk<html.indexOf('data-sec="ritmo3" open'));
  assert.match(html,/class="vline">[^<]*Llegada conservadora de noche/);
  assert.match(html,/Deriva <strong class="num">−8 %/);
});
