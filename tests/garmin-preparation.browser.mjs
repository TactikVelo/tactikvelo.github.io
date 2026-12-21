import assert from 'node:assert/strict';
import { resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import { decodeRacePlan } from '../race-plan.js';
import { decodeDisplay } from '../display-studio.js';

// Página aislada, sin GPS, red, portapapeles ni envío real al sistema.
const root=resolve(import.meta.dirname,'..');
const base='http://localhost/TactikVelo/';
const browser=await chromium.launch(process.env.CHROMIUM_PATH
  ? {executablePath:process.env.CHROMIUM_PATH} : {channel:'chrome'});
try{
  for(const width of [320,390,1280]){
    const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',route=>{
      const url=route.request().url();
      if(!url.startsWith(base))return route.abort();
      const file=resolve(root,new URL(url).pathname.slice(new URL(base).pathname.length)||'index.html');
      return file.startsWith(root+sep)?route.fulfill({path:file}):route.abort();
    });
    await page.addInitScript(()=>{
      window.shared=[];
      Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{
        if(window.failShare)throw new DOMException('Prueba',window.failShare);
        window.shared.push(data);
      }});
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('Prueba');}}});
    });
    await page.goto(base);
    await page.locator('[data-act="example"]').click();
    await page.locator('[data-act="go"]').click();
    await page.locator('#change').click();
    await page.locator('#dialog [data-act="race-open"]').click();
    const panel=page.locator('#dialog .race-dlg');
    const field=panel.locator('#studio-code'), codes=panel.locator('[data-act="rd-share-codes"]');
    const manual=panel.locator('#rd-share-manual textarea');
    const planCode=await panel.locator('#race-code-text').inputValue(), plan=decodeRacePlan(planCode);
    const first=await field.inputValue();
    assert.ok(first.startsWith('TD2'+plan.id));
    assert.ok(decodeDisplay(first,plan).profile.length);
    const canvas=panel.locator('#rd-start-image canvas');
    await canvas.waitFor();
    assert.ok((await canvas.getAttribute('aria-label')).includes('TV'+plan.id));
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.ok(await panel.locator('[data-act="studio-copy"]').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
    if(process.env.STUDIO_SCREENSHOTS)await page.screenshot({path:process.env.STUDIO_SCREENSHOTS+'/prepare-'+width+'.png'});
    assert.deepEqual(await page.evaluate(()=>window.shared),[]);
    await codes.click();
    const [payload]=await page.evaluate(()=>window.shared);
    assert.deepEqual(payload.text.split('\n\n').filter(line=>/^(TV1|TD[12])/.test(line)),[planCode,first]);
    assert.equal(payload.files,undefined);
    const studio=panel.locator('.race-studio-panel > summary');
    await studio.click();
    assert.equal(await panel.locator('[data-studio-field] option[value="5"]').count(),0);
    await panel.locator('[data-act="studio-kj"]').click();
    assert.deepEqual(decodeDisplay(await field.inputValue(),plan).mapFields,[0,1,3]);
    await panel.locator('#studio-screens canvas[aria-label*="TRABAJO kJ"]').waitFor({timeout:5000});
    assert.equal(await panel.locator('#studio-screens canvas').count(),4);
    assert.deepEqual(await panel.locator('#studio-screens [data-preview-view]').evaluateAll(nodes=>nodes.map(n=>n.dataset.previewView)),['original','kj','climb','map']);
    const slots=panel.locator('[data-studio-field]');
    const initial=decodeDisplay(first,plan).fields;
    for(const i of [0,1]){
      await slots.nth(i).selectOption({label:'Trabajo acumulado (kJ)'});
      const saved=decodeDisplay(await field.inputValue(),plan);
      assert.equal(saved.fields[i],8);
      assert.equal(saved.fields[1-i],initial[1-i]);
      assert.deepEqual(saved.mapFields,[0,1,3]);
      assert.match(await panel.locator('#studio-transfer .warn').innerText(),/v52\.1/);
      const screen=panel.locator('#studio-screens [data-preview-view="original"] canvas[aria-label*="TOTAL kJ"]');
      const map=panel.locator('#studio-screens canvas[aria-label*="TRABAJO kJ"]');
      await screen.waitFor({timeout:5000});
      await map.waitFor({timeout:5000});
      const value=(await screen.getAttribute('aria-label')).match(/TOTAL kJ (\d+)/)?.[1];
      assert.ok(Number(value)>0);
      assert.equal((await map.getAttribute('aria-label')).match(/TRABAJO kJ (\d+)/)?.[1],value);
      if(process.env.STUDIO_SCREENSHOTS)await screen.screenshot({path:process.env.STUDIO_SCREENSHOTS+'/total-'+width+'-'+i+'.png'});
      await slots.nth(i).selectOption(String(initial[i]));
    }
    await panel.locator('#studio-layout').selectOption('kj');
    let view=decodeDisplay(await field.inputValue(),plan);
    assert.equal(view.view.layout,'kj');
    await panel.locator('#studio-screens canvas[aria-label*="RACE kJ"]').waitFor({timeout:5000});
    await panel.locator('#studio-autoclimb').check();
    view=decodeDisplay(await field.inputValue(),plan);
    assert.equal(view.view.autoClimb,true);
    if(view.view.climbs.length)await panel.locator('#studio-screens canvas[aria-label*="SUBIDA AUTOMATICA"]').waitFor({timeout:5000});
    await panel.locator('#studio-autoclimb').uncheck();
    await panel.locator('#studio-layout').selectOption('original');
    assert.equal(decodeDisplay(await field.inputValue(),plan).view,undefined);
    await panel.locator('[data-map-field="0"]').selectOption('3');
    assert.deepEqual(decodeDisplay(await field.inputValue(),plan).mapFields,[3,1,0]);
    await panel.locator('[data-act="studio-classic"]').click();
    assert.equal(await field.inputValue(),first);
    await studio.click();
    await panel.locator('#studio-terrain-format').uncheck();
    const legacy=await field.inputValue();
    assert.ok(legacy.startsWith('TD1'+plan.id));
    await page.evaluate(()=>window.failShare='AbortError');
    await codes.click();
    assert.equal(await manual.isVisible(),false);
    await page.evaluate(()=>window.failShare='NotAllowedError');
    await codes.click();
    assert.ok((await manual.inputValue()).includes(legacy));
    assert.ok(!(await manual.inputValue()).includes(first));
    await panel.locator('#studio-terrain-format').check();
    assert.equal(await manual.isVisible(),false);
    assert.equal(await manual.inputValue(),'');
    await page.evaluate(()=>delete navigator.share);
    await codes.click();
    assert.ok((await manual.inputValue()).includes(first));
    await panel.locator('[data-act="studio-copy"]').click();
    assert.ok(await field.evaluate(el=>el.selectionStart===0&&el.selectionEnd===el.value.length));
    assert.ok(await panel.locator('#studio-code-status').isVisible());
    await panel.locator('[data-act="race-copy"]').click();
    assert.equal(await panel.locator('#studio-code-status').isVisible(),false);
    assert.ok(await panel.locator('#race-copy-status').isVisible());
    assert.equal(await panel.locator('#race-code-text').inputValue(),planCode);
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('Preparación Garmin verificada a '+width+' px');
  }
}finally{
  await browser.close();
}
