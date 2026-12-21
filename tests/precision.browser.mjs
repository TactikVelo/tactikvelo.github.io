import assert from 'node:assert/strict';
import {resolve,sep} from 'node:path';
import {chromium} from 'playwright';
const root=resolve(import.meta.dirname,'..'),origin='http://localhost/TactikVelo/';
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'});
try{
  for(const width of [320,1280]){
    const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'});
    page.setDefaultTimeout(7500);const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{
      const u=r.request().url();if(!u.startsWith(origin))return r.abort();
      const p=resolve(root,u.slice(origin.length)||'index.html');
      if(!p.startsWith(root+sep))return r.abort();return r.fulfill({path:p});
    });
    await page.goto(origin);
    await page.locator('#file').setInputFiles(resolve(root,'ejemplo.gpx'));
    await page.locator('[data-act=go]').click();
    await page.locator('#tt-ruta').click();
    const panel=page.locator('.precision-panel');
    await panel.locator(':scope > summary').click();
    assert.match(await panel.innerText(),/Central[\s\S]+Conservadora[\s\S]+Motor 2.0/i);
    assert.match(await panel.innerText(),/Horquilla orientativa/);
    await panel.locator('[data-act=precision-pin]').click();
    assert.match(await panel.innerText(),/Plan A fijado/i);
    assert.ok(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await panel.locator('[data-act=precision-unpin]').click();
    assert.doesNotMatch(await panel.innerText(),/Plan A fijado/i);
    await panel.locator('[data-act=precision-map]').click();
    await page.locator('#modes [data-mode=precision].on').waitFor();
    assert.match(await page.locator('#legend').innerText(),/Calidad de datos/i);
    assert.ok(await page.locator('#modes').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('Precisión, comparador y capa del mapa verificados a '+width+' px');
  }
}finally{await browser.close();}
