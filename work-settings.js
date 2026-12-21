import { workRanges as ranges } from './logic.js';
// Preferencias del ciclista. El objetivo total y la reserva pertenecen a la ruta.
export const defaults = Object.freeze({enabled:false,mode:'kj',firstKj:240,everyKj:300,
  firstMin:25,everyMin:30,backupMin:35,budget:0,reserve:0,live:false});
export function strategyFor(value) {
  const result = {...defaults};
  // Evitar que una preferencia incompleta recibida por copia active avisos nuevos.
  if (!value || !['kj','time'].includes(value.mode)) return result;
  result.mode=value.mode;
  result.enabled=value.enabled===true;
  result.live=value.live===true;
  for (const [k,[min,max]] of Object.entries(ranges)) {
    const n=value[k];
    if (Number.isInteger(n) && n>=min && n<=max) result[k]=n;
    else result.live=result.enabled=false;
  }
  return result;
}

export function workPreference(value) {
  return {...strategyFor(value),budget:0,reserve:0};
}

export function cadenceText(c) {
  if(!c.enabled) return 'Horario del plan';
  const byTime=c.mode==='time';
  return 'Primera a '+(byTime?c.firstMin+' min':c.firstKj+' kJ')+' · cada '+(byTime?c.everyMin+' min':c.everyKj+' kJ');
}

export function workForm(c,terrain,total,hasClimb,hasFood) {
  const sport=terrain==='mtb'?'MTB':terrain==='gravel'?'gravel':'carretera';
  const field=(k,title,placeholder='')=> {
    const [min,max]=ranges[k];
    return `<label>${title}<input type="number" inputmode="numeric" name="${k}" value="${c[k]||''}" min="${min}" max="${max}" step="1" placeholder="${placeholder}" ${min?'required':''}></label>`;
  };
  return `<form id="wk-form" class="dlg wk-form">
    <h3>Estrategia de la ruta <button type="button" class="linkbtn" data-act="close" aria-label="Cerrar">✕</button></h3>
    <p class="wk-total">${total==null?'Sin potencia prevista':Math.round(total)+' kJ previstos'} · ${sport}</p>
    <fieldset><legend>Avisos de comida</legend>
      <div class="wk-choice">${[['kj','Por kJ'],['time','Por tiempo'],['off','Del plan']].map(([value,label])=>
        `<label><input type="radio" name="mode" value="${value}" ${(c.enabled?c.mode:'off')===value?'checked':''}><span>${label}</span></label>`
      ).join('')}</div>
      <div data-wk="kj"><p>Con más potencia alcanzarás antes el aviso. Se dejan al menos 10 minutos entre avisos por kJ y se pueden aplazar en tramos complicados.</p>
        <div class="wk-fields">${field('firstKj','Primera · kJ')}${field('everyKj','Cada · kJ')}</div>
        ${field('backupMin','Tiempo máximo entre avisos · min')}
      </div>
      <div data-wk="off"><p>Conserva las horas y los puntos de comida de tu planificación.</p></div>
      <div data-wk="time kj">
        <p data-wk="time">Cuenta los minutos en marcha. El trabajo en kJ sigue visible.</p>
        <p data-wk="kj">Si falla el potenciómetro, el reloj usa estos intervalos sin superar el límite anterior.</p>
        <div class="wk-fields">${field('firstMin','Primera · min')}${field('everyMin','Cada · min')}</div>
      </div>
      <output class="wk-preview" aria-live="polite"></output>
      <p>En carrera, los avisos avanzan automáticamente. No requieren confirmación ni acreditan lo que hayas comido o bebido.</p>
      <p>${hasFood?'Se mantienen las cantidades, las tomas manuales y las paradas fijas.':'Sin tomas previstas. Puedes guardar tu preferencia para cuando prepares la comida.'}</p>
    </fieldset>
    <fieldset><legend>Objetivo de trabajo</legend>
      <div class="wk-fields">${field('budget','Total · kJ','Automático')}${hasClimb?field('reserve','Última subida · kJ','Automático'):''}</div>
      <p>La reserva forma parte del total. Deja los campos vacíos para usar la estimación de la ruta.</p>
    </fieldset>
    <label class="wk-check"><input name="live" type="checkbox" ${c.live?'checked':''}>Usar avisos automáticos en Garmin</label>
    <p>Activa con Race Display v53 o posterior compatible. Incluye la curva en el código de pantalla. Con avisos dinámicos, la comida pasa del FIT vinculado al campo de datos. Para versiones anteriores, déjalo desactivado.</p>
    <label class="wk-check"><input type="checkbox" name="remember">Recordar avisos y versión del Garmin para nuevas rutas de ${sport} en este dispositivo</label>
    <button class="btn primary block" type="submit">Aplicar a esta ruta</button>
  </form>`;
}

export function bindWorkForm(form,original,apply,preview) {
  const update=()=>{
    const mode=form.elements.mode.value;
    for(const panel of form.querySelectorAll('[data-wk]')) {
      panel.hidden=!panel.dataset.wk.split(' ').includes(mode);
      for(const field of panel.querySelectorAll('input')) field.disabled=panel.hidden;
    }
  };
  const read=()=>{
    const mode=form.elements.mode.value;
    const c={...original,enabled:mode!=='off',mode:mode==='off'?original.mode:mode,live:form.elements.live.checked};
    for (const k of Object.keys(ranges)) {
      const field=form.elements[k];
      if(field && !field.disabled) c[k]=Number(field.value);
    }
    return strategyFor(c);
  };
  const refresh=()=>{
    update();
    form.querySelector('output').textContent=form.checkValidity()?preview(read()):'Revisa los intervalos.';
  };
  form.addEventListener('input',refresh);
  refresh();
  form.onsubmit=e=>{
    e.preventDefault();
    apply(read(),form.elements.remember.checked);
  };
}
