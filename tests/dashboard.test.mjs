import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as R from '../logic.js';

// Render real de la portada sin arrancar mapa, geolocalización ni peticiones de red.
function dashboard() {
  const node = { addEventListener(){}, classList:{add(){},remove(){},toggle(){}}, style:{}, dataset:{},
    querySelector(){return null}, querySelectorAll(){return []}, showModal(){this.open=true} };
  const dialog = {...node};
  const document = { ...node, getElementById(id){return id === 'dialog' ? dialog : node}, documentElement:node };
  const location = {search:'',hash:''}, mem = new Map();
  const source = fs.readFileSync(new URL('../app.js',import.meta.url),'utf8')
    .replace(/^import .*$/gm,'').split('\nrenderHome();\nsharedFromHash();')[0];
  const api = vm.runInNewContext(source+'\n;update = () => {syncBottles(); retime(); renderTop()}; toast = () => {}; fetchFountains = () => {}; ({S,build,renderTop,tacticaStart,fuel,store})', {
    R, navigator:{}, AbortController, document, location, window:{addEventListener(){},location}, URLSearchParams, PACING_URL:'',
    MutationObserver:class {observe(){}}, localStorage:{getItem(k){return mem.get(k)??null},setItem(k,v){mem.set(k,v)},removeItem(k){mem.delete(k)}}
  }, {filename:'app.js'});
  const {S} = api;
  S.id='test';
  S.name='Ruta de montaña';
  S.raw=Array.from({length:201},(_,i)=>[41+i*.00045,0,300]);
  api.build();
  return {S,api,dialog, render(){api.renderTop(); return node.innerHTML}};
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

test('El aviso de noche sigue visible fuera de Detalles y antes de las métricas',()=>{
  const {S,render}=dashboard();
  S.start=Date.UTC(2026,11,19,22);
  S.open.ritmo3=true;
  S.pace.drift={on:true,pct:8};
  const html=render();
  const risk=html.indexOf('Llegada conservadora de noche');
  assert.ok(risk>=0 && risk<html.indexOf('aria-label="Números de la ruta"'));
  assert.match(html,/class="vline">[^<]*Llegada conservadora de noche/);
  assert.match(html,/Deriva <strong class="num">−8 %/);
});


test('La acción superior está disponible en ambos tabs y todos los modos',()=>{
  const {S,render,api}=dashboard();
  for (const tab of ['ruta','tiempo']) {
    api.store.set('tv-toptab',tab);
    for (const mode of ['sencilla','rapida','completa']) {
      S.view=mode;
      const html=render();
      assert.match(html,/data-act="tactica" aria-label="Crear tu TactikVelo"/);
      assert.ok(html.indexOf('data-sec="ritmo3"') < html.indexOf('class="dash-tactic"'));
      assert.ok(html.indexOf('class="dash-tactic"') < html.indexOf('role="tablist"'));
    }
  }
});

test('Crear desde portada activa el plan, conserva el modo y ofrece deshacer',()=>{
  const {S,render,api}=dashboard();
  S.view='sencilla';
  assert.match(render(),/Estrategia pendiente de crear/);
  api.tacticaStart();
  assert.equal(S.feeding,true);
  assert.equal(S.view,'sencilla');
  const html=render();
  assert.match(html,/Estrategia creada/);
  assert.match(html,/data-act="smart-undo"/);
  assert.match(html,/class="dash-tac-summary"/);
  assert.match(html,/Fuentes pendientes/);
});

test('Una estrategia restaurada muestra el estado activo; los ajustes manuales requieren confirmación',()=>{
  const {S,render,api,dialog}=dashboard();
  S.feeding=true;
  const F=api.fuel();
  F.bottlesMode='manual';
  const before=JSON.stringify(F);
  assert.match(render(),/Ajustes manuales activos/);
  api.tacticaStart();
  assert.equal(JSON.stringify(F),before);
  assert.match(dialog.innerHTML,/Tienes puesto a mano/);
  assert.match(dialog.innerHTML,/tus bidones/);
});
