import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import { decodeRacePlan } from '../race-plan.js';
import { decodeDisplay } from '../display-studio.js';

const root=resolve(import.meta.dirname,'..'), base='http://localhost/TactikVelo/';
const gpx=await readFile(resolve(root,'ejemplo.gpx'),'utf8');
const points=gpx.match(/<trkpt [^>]+>.*?<\/trkpt>/g);
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'});
try {
  for(const width of [320,390]){
    const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'});
    page.setDefaultTimeout(7500);
    const errors=[];
    page.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
    await page.route('**/*',r=>{
      const url=r.request().url();
      if(!url.startsWith(base))return r.abort();
      const file=resolve(root,url.slice(base.length)||'index.html');
      return file.startsWith(root+sep)?r.fulfill({path:file}):r.abort();
    });
    await page.addInitScript(()=>{
      window.writes=[];
      Object.defineProperty(navigator,'clipboard',{value:{async writeText(text){
        if(window.denyCopy)throw new DOMException('Permiso denegado','NotAllowedError');
        window.writes.push(text);
      }}});
    });
    await page.goto(base);
    const dialog=page.locator('#dialog[open]');
    const act=(name,owner=dialog)=>owner.locator('[data-act="'+name+'"]').click();
    const current=()=>page.evaluate(()=>JSON.parse(localStorage['tv-ultima']));

    // Los valores esperados salen de la preparación real, antes de abrir Mis rutas.
    async function prepare(name,size,terrain){
      const sample=gpx.replace(/<name>.*?<\/name>/,'<name>'+name+'</name>')
        .replace(/<trkseg>[\s\S]*?<\/trkseg>/,'<trkseg>'+points.slice(0,size).join('')+'</trkseg>');
      await page.locator('#file').setInputFiles({name:name+'.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(sample)});
      await act('go',page);
      await page.locator('#change').click();
      await act('race-open');
      await dialog.locator('.rd-step[data-step="2"]').click();
      await dialog.locator('.studio-more > summary').click();
      await dialog.locator('#studio-terrain-format').setChecked(terrain);
      const plan=await dialog.locator('#race-code-text').inputValue();
      const display=await dialog.locator('#studio-code').inputValue();
      const decoded=decodeRacePlan(plan);
      assert.ok(display.startsWith((terrain?'TD2':'TD1')+decoded.id));
      assert.ok(decodeDisplay(display,decoded));
      const {id}=await current();
      // Esperar a que termine la escritura de IndexedDB antes de recargar.
      assert.deepEqual(await page.evaluate(async id=>{
        const saved=await (await import('./race-event.js')).savedRace(id);
        return [saved.plan.code,saved.transfer.code];
      },id),[plan,display]);
      await act('close');
      return {id,plan,display};
    }
    const first=await prepare('Volta als Secans',1450,true);
    await page.locator('#homebtn').click();
    const second=await prepare('Serra de Montsant',550,false);
    assert.notEqual(first.plan,second.plan);
    assert.notEqual(first.display,second.display);

    // La última edición de Planner no debe sustituir la preparación ya guardada.
    const before=(await current()).start;
    await page.locator('[data-act="start-calendar"]').first().click();
    const hour=dialog.locator('#start-hour');
    await hour.fill(String((Number(await hour.inputValue())+4)%24).padStart(2,'0'));
    await act('start-apply');
    await page.locator('#homebtn').click();
    const last=await current();
    assert.notEqual(last.start,before);
    assert.equal(last.id,second.id);

    const library=dialog.locator('.library-dlg');
    const rows=library.locator('.recent-list > li');
    const row=route=>rows.filter({has:page.locator('[data-act="open-rec"][data-id="'+route.id+'"]')});
    const copyButtons='[data-act="lib-copy-plan"],[data-act="lib-copy-display"]';
    const search=library.locator('#lib-search'), filter=library.locator('#lib-filter');
    async function reloadLibrary(){
      await page.reload();
      await act('recent',page.locator('.welcome'));
      for(const route of [first,second]){
        await row(route).locator('[data-act="lib-copy-plan"]').waitFor();
        await row(route).locator('[data-act="lib-copy-display"]').waitFor();
      }
    }
    async function checkLayout(){
      assert.ok(await dialog.evaluate(el=>{
        const nodes=[el,...el.querySelectorAll('.library-dlg,.recent-list,.recent-list > li')];
        return nodes.every(n=>n.scrollWidth<=n.clientWidth+1) &&
          [...el.querySelectorAll('[data-act^="lib-copy-"],textarea[readonly]')].filter(n=>n.offsetWidth).every(n=>{
            const rect=n.getBoundingClientRect();
            return rect.left>=-1 && rect.right<=innerWidth+1;
          });
      }),'Mis rutas sin desbordamientos a '+width+' px');
    }
    await reloadLibrary();
    assert.equal(await rows.count(),2);
    assert.match(await row(second).locator('.library-code-diff').innerText(),/códigos guardados/);
    assert.equal(await row(first).locator('.library-code-diff').count(),0);
    await checkLayout();
    const expected=[];
    async function copy(route,kind){
      const line=row(route);
      await act('lib-copy-'+kind,line);
      expected.push(route[kind]);
      await page.waitForFunction(n=>window.writes.length>=n,expected.length);
      assert.deepEqual(await page.evaluate(()=>window.writes),expected);
      const status=line.locator('[data-lib-copy-status]');
      await status.waitFor();
      const notice=await status.innerText();
      assert.ok(notice.includes(route[kind].slice(0,3)));
      assert.match(notice,kind==='plan'?/Casilla 1/:/Casilla 2/);
      assert.equal(await library.locator('[data-lib-copy-status]:visible').count(),1);
      assert.ok(await library.isVisible());
      assert.ok(await page.locator('.welcome').isVisible());
      assert.equal(await dialog.locator('.race-dlg').count(),0);
      assert.deepEqual(await current(),last);
      await checkLayout();
    }
    await copy(first,'plan');
    await copy(second,'display');
    await search.fill('SECANS');
    assert.equal(await rows.count(),1);
    await copy(first,'display');
    await row(first).locator('.library-tools summary').click();
    await act('lib-favorite',row(first));
    await search.fill('');
    await filter.selectOption('favoritas');
    assert.equal(await rows.count(),1);
    await copy(first,'plan');
    await filter.selectOption('todas');
    await copy(second,'plan');

    // El fallo del portapapeles debe exponer solo el texto de la fila elegida.
    await page.evaluate(()=>{window.denyCopy=true;});
    for(const kind of ['display','plan']){
      await act('lib-copy-'+kind,row(first));
      const manual=row(first).locator('textarea[readonly]:visible');
      await manual.waitFor();
      await page.waitForFunction(value=>[...document.querySelectorAll('.recent-list textarea[readonly]')]
        .some(el=>el.offsetWidth && el.value===value),first[kind]);
      assert.equal(await manual.inputValue(),first[kind]);
      assert.ok(await manual.evaluate(el=>document.activeElement===el && el.selectionStart===0 && el.selectionEnd===el.value.length));
      assert.match(await row(first).locator('[data-lib-copy-status]').innerText(),kind==='plan'?/Casilla 1/:/Casilla 2/);
      assert.equal(await row(second).locator('textarea[readonly]:visible').count(),0);
      assert.deepEqual(await page.evaluate(()=>window.writes),expected);
      await checkLayout();
    }
    assert.deepEqual(await current(),last);

    // Duplicar el plan no crea una preparación Garmin para la nueva identidad.
    const options=row(first).locator('.library-tools');
    if(!await options.evaluate(el=>el.open))await options.locator('summary').click();
    await act('lib-duplicate',row(first));
    const duplicate=rows.filter({hasText:'· copia'});
    await duplicate.waitFor();
    assert.equal(await duplicate.locator(copyButtons).count(),0);
    await reloadLibrary();
    assert.equal(await rows.count(),3);
    assert.equal(await duplicate.count(),1);
    await duplicate.locator('[data-act="lib-prepare"]').waitFor();
    assert.equal(await duplicate.locator(copyButtons).count(),0);
    assert.equal(await duplicate.locator('textarea[readonly]').count(),0);
    assert.deepEqual(await current(),last);
    await checkLayout();

    // Preparar la copia en su fila tampoco abre Planner ni sustituye la ruta activa.
    const id=await duplicate.locator('[data-act="open-rec"]').getAttribute('data-id');
    assert.ok(id && id!==first.id && id!==second.id);
    await act('lib-prepare',duplicate);
    await duplicate.locator('[data-act="lib-copy-plan"]').waitFor();
    await duplicate.locator('[data-act="lib-copy-display"]').waitFor();
    assert.ok(await library.isVisible());
    assert.ok(await page.locator('.welcome').isVisible());
    assert.deepEqual(await current(),last);
    await checkLayout();
    const saved=await page.evaluate(async id=>{
      const snap=await (await import('./race-event.js')).savedRace(id);
      return {id:snap.routeId,plan:snap.plan.code,display:snap.transfer.code};
    },id);
    assert.equal(saved.id,id);
    assert.ok(decodeDisplay(saved.display,decodeRacePlan(saved.plan)));
    await reloadLibrary();
    expected.length=0;
    await copy(saved,'plan');
    await copy(saved,'display');
    await copy(first,'display');
    // Una pantalla de otro TV no es una preparación válida. Conservarla intacta.
    await page.evaluate(async ({id,other})=>{
      const db=await import('./analytics-store.js');
      const saved=await db.get('races',id);
      saved.displayCode=other;
      await db.put('races',saved);
    },{id:first.id,other:second.display});
    await act('close');
    await act('recent',page.locator('.welcome'));
    await row(first).getByText(/No se han podido leer los códigos/).waitFor();
    assert.equal(await row(first).locator(copyButtons+',[data-act="lib-prepare"]').count(),0);
    assert.equal(await page.evaluate(async id=>(await (await import('./analytics-store.js')).get('races',id)).displayCode,first.id),second.display);
    await copy(second,'plan');
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('Mis rutas, copia directa y manual de TV1, TD1 y TD2 a '+width+' px');
  }
} finally { await browser.close(); }
