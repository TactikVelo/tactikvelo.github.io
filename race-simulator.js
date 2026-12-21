// Reproductor web. La pantalla se carga solo al abrir el simulador.
// El plan queda fijado al abrirlo. Los controles no modifican Planner ni Connect IQ.
const glyph = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const buttons = (key, options) => options.map(([value, name]) =>
  `<button type="button" data-sim-${key}="${value}" aria-pressed="false">${name}</button>`).join('');
const clock = seconds => [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60]
  .map((v,i)=>i?String(v).padStart(2,'0'):v).join(':');
const distance = m => m < 1000 ? Math.round(m)+' m' : (m/1000).toFixed(1).replace('.',',')+' km';
const realTime = seconds => {
  const s=Math.max(1,Math.round(seconds));
  return s<60 ? s+' s' : Math.floor(s/60)+' min'+(s%60?' '+s%60+' s':'');
};

function shell() {
  return `<div class="sim-wrap">
    <div class="sim-header">
      <button type="button" data-sim-back aria-label="Volver a Race Display" autofocus>${glyph('M20 12H4m7-7-7 7 7 7')}</button>
      <h2 id="sim-title">Simulador web</h2><span class="sim-id"></span>
    </div>
    <p class="sim-msg" role="status">Preparando el Edge 850…</p>
    <p class="sim-changed" role="status" hidden>Planner ha cambiado. La simulación conserva el plan inicial. Vuelve al menú para actualizarlo.</p>
    <div class="sim-body" hidden>
      <div class="sim-stage">
        <div class="sim-bezel"><canvas width="420" height="600"></canvas></div>
      </div>
      <div class="sim-panel">
        <div class="sim-meta"><b class="sim-name"></b><span class="sim-info"></span></div>
        <div class="sim-tabs" role="group" aria-label="Vista del Edge">${buttons('view',[['start','Salida'],['race','En carrera'],['map','Mapa']])}</div>
        <div class="sim-progress">
          <div class="sim-times"><span class="sim-now"></span><b class="sim-km"></b><span class="sim-end"></span></div>
          <input type="range" min="0" max="1" step="1" value="0" aria-label="Instante de la simulación">
        </div>
        <div class="sim-player">
          <button type="button" data-sim-play><span class="sim-play-icon"></span><span class="sim-verb"></span></button>
          <button type="button" data-sim-reset aria-label="Reiniciar" title="Reiniciar">${glyph('M4 10a8 8 0 1 1 1 7M4 4v6h6')}</button>
          <select data-sim-speed aria-label="Velocidad de reproducción">${[10,30,60,120].map(v=>`<option value="${v}" ${v===60?'selected':''}>${v}×</option>`).join('')}</select>
        </div>
        <button type="button" data-sim-turn hidden>Ir al siguiente cruce</button>
        <div class="sim-length"></div>
        <div class="sim-tabs" role="group" aria-label="Escenario de prueba">${buttons('scene',[[1,'Adelantado'],[0,'En tiempo'],[2,'Retrasado']])}</div>
        <div class="sim-tabs" role="group" aria-label="Aspecto de prueba">${buttons('theme',[['light','Día'],['dark','Noche']])}</div>
        <p class="sim-hint"></p>
        <details class="sim-help"><summary>Cómo probar tu pantalla</summary>
          <p>Reproduce o arrastra la barra para visitar cualquier tramo. Al cambiar de escenario, el tiempo en marcha varía un 5 % y las paradas mantienen su duración.</p>
          <p>Los datos de sensores son simulados. Las distancias a los avisos salen del plan. No se graba ninguna actividad ni se cambia la configuración del Garmin.</p>
          <p class="sim-terrain" hidden>Para incluir desnivel y subidas, activa «Incluir desnivel y subidas (TD2)» en Preparar Race Display → Personalizar pantalla, si tu ruta tiene altimetría.</p>
          <label>Señal en carrera<select data-sim-signal>
            <option value="ok">En el trayecto</option><option value="lost">Sin GPS</option>
            <option value="off">Fuera de trayecto</option>
          </select></label>
          <label>Estado de salida<select data-sim-status>
            <option value="PLAN LISTO">Plan listo</option><option value="ESPERANDO GPS">Buscando GPS</option>
            <option value="ACTIVA EL TRAYECTO">Falta activar el trayecto</option><option value="TRAYECTO DISTINTO">Trayecto distinto</option>
            <option value="REVISA TRAYECTO">Revisar el trayecto</option><option value="SIN REFERENCIA">Sin referencia</option>
          </select></label>
        </details>
      </div>
    </div>
  </div>`;
}

export function showRaceSimulator({ owner, demo, name, planCode, displayCode, mode, displayError, stale, navigation }) {
  // Un diálogo independiente conserva el scroll, los códigos y la referencia al volver.
  if (document.getElementById('race-simulator')) return;
  const modal = document.createElement('dialog');
  modal.id = 'race-simulator';
  modal.setAttribute('aria-labelledby','sim-title');
  modal.innerHTML = shell();
  document.body.append(modal);
  const get = selector => modal.querySelector(selector);
  const canvas = get('canvas'), range = get('input'), msg = get('.sim-msg');
  const lifecycle = new AbortController();
  const options = {signal:lifecycle.signal};
  let timer=null, last=0, cursor=0, generation=0, field, dark;
  let start=true, map=false, scenario=0, speed=60, nextTurn;
  const mark = (attr,value) => {
    for (const b of modal.querySelectorAll('['+attr+']')) {
      const pressed=String(b.getAttribute(attr)===String(value));
      if (b.getAttribute('aria-pressed')!==pressed) b.setAttribute('aria-pressed',pressed);
    }
  };
  function pause() {
    clearInterval(timer);
    timer=null;
  }
  function fail() {
    pause();
    get('.sim-body').hidden=true;
    msg.hidden=false;
    msg.textContent='No se ha podido abrir el simulador. Vuelve al menú, comprueba el plan y reinténtalo.';
  }
  function draw() {
    const second=Math.min(field.duration,Math.floor(cursor));
    const state=field.render(second,{start,map,dark,speed,
      status:get('[data-sim-status]').value,signal:get('[data-sim-signal]').value});
    nextTurn=state.nextTurn;
    get('[data-sim-turn]').hidden=nextTurn==null;
    if (state.finished) pause();
    range.max=field.duration;
    range.value=second;
    range.setAttribute('aria-valuetext',clock(second)+' de '+clock(field.duration));
    get('.sim-now').textContent=clock(second);
    get('.sim-end').textContent=clock(field.duration);
    get('.sim-km').textContent=start ? 'Salida' : state.finished ? 'Meta' :
      (state.stopped?'Parada · ':'')+distance(state.progress);
    get('.sim-verb').textContent=timer!==null?'Pausar':state.finished?'Repetir':second?'Continuar':'Reproducir';
    get('.sim-play-icon').classList.toggle('playing',timer!==null);
  }
  function controls() {
    mark('data-sim-view',map?'map':start?'start':'race');
    mark('data-sim-theme',dark?'dark':'light');
    mark('data-sim-scene',scenario);
    get('.sim-length').textContent='Recorrido completo a '+speed+'× · '+realTime(field.duration/speed);
    get('.sim-hint').textContent=map ?
      (demo?'Esquema de demostración. ':navigation?.turns?.length ?
        'Esquema del track con los giros confirmados del FIT. ' :
        'Esquema del track sin giros confirmados en el FIT. ')+
      'El Edge usa su propia cartografía.' :
      'Potencia simulada. La NP aparece tras 10 min virtuales ('+600/speed+' s a '+speed+'×).';
    draw();
  }
  function tick() {
    if (!modal.open || timer===null) return;
    const now=performance.now(), elapsed=now-last;
    last=now;
    // Si la pestaña se suspende, no saltar paradas o avisos al regresar.
    if (elapsed>3000 || document.hidden) pause();
    else cursor=Math.min(field.duration,cursor+elapsed*speed/1000);
    try { draw(); } catch { fail(); }
  }
  function play() {
    if (timer!==null) pause();
    else {
      start=false;
      if (cursor>=field.duration) cursor=0;
      last=performance.now();
      timer=setInterval(tick,200);
    }
    controls();
  }
  async function load(scene) {
    pause();
    const id=++generation;
    const fraction=field ? cursor/field.duration : 0;
    try {
      const {createEdge850}=await import('./lib/edge850-v50.js');
      if (!modal.open || id!==generation) return;
      const next=await createEdge850(canvas,{planCode,displayCode,demo,scenario:scene,speed,dark,navigation});
      if (!modal.open || id!==generation) return;
      field=next;
      get('[data-sim-view="map"]').hidden=!field.hasMap;
      if (!field.hasMap) map=false;
      scenario=scene;
      dark=next.dark;
      cursor=Math.round(fraction*field.duration);
      get('.sim-id').textContent=demo?'DEMO':'TV'+field.id;
      get('.sim-name').textContent=name;
      get('.sim-info').textContent=[demo?'Demostración':mode==='slow'?'Plan conservador':'Plan central',
        distance(field.distance),'Objetivo '+clock(field.total)].join(' · ');
      get('.sim-terrain').hidden=demo || !displayCode?.startsWith('TD1');
      msg.hidden=!displayError;
      if (displayError) msg.textContent='Solo se simula el plan TV1, sin perfil ni avisos. '+displayError;
      controls();
      get('.sim-body').hidden=false;
    } catch { if (modal.open && id===generation) fail(); }
  }

  modal.addEventListener('click',e=>{
    if (e.target===modal || e.target.closest('[data-sim-back]')) return modal.close();
    const b=e.target.closest('button');
    if (!b || !field) return;
    const d=b.dataset;
    if ('simPlay' in d) return play();
    if ('simScene' in d) return void load(Number(d.simScene));
    if ('simView' in d) { pause(); start=d.simView==='start'; map=d.simView==='map' && field.hasMap; }
    if ('simTurn' in d && nextTurn!=null) {
      pause(); cursor=nextTurn; start=false; modal.scrollTop=0;
    }
    if ('simReset' in d) {
      pause(); cursor=0; start=true; map=false;
      get('[data-sim-signal]').value='ok';
    }
    if ('simTheme' in d) dark=d.simTheme==='dark';
    controls();
  });
  range.addEventListener('input',()=>{
    pause(); cursor=range.valueAsNumber; start=false; controls();
  });
  get('[data-sim-speed]').addEventListener('change',e=>{
    if (timer!==null) tick();
    speed=Number(e.target.value);
    controls();
  });
  get('[data-sim-status]').addEventListener('change',()=>{
    pause(); start=true; map=false; controls(); modal.scrollTop=0;
  });
  get('[data-sim-signal]').addEventListener('change',()=>{
    pause(); start=false; controls(); modal.scrollTop=0;
  });
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden && timer!==null) { pause(); draw(); }
  },options);
  window.addEventListener('pagehide',()=>modal.close(),options);
  owner.addEventListener('close',()=>{ if (!owner.open) modal.close(); },options);
  const monitor=new MutationObserver(()=>{
    if (stale) get('.sim-changed').hidden=stale.hidden;
    if (!owner.open || (stale && !stale.isConnected)) modal.close();
  });
  if (stale) {
    get('.sim-changed').hidden=stale.hidden;
    monitor.observe(stale,{attributes:true,attributeFilter:['hidden']});
  }
  monitor.observe(owner,{childList:true});
  modal.addEventListener('close',()=>{
    pause();
    generation++;
    lifecycle.abort();
    monitor.disconnect();
    modal.remove();
  },{once:true});
  modal.showModal();
  void load(scenario);
}
