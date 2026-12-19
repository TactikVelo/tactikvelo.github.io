import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname,'..');
const MIME = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.gpx':'application/xml','.woff2':'font/woff2'};
const server = createServer(async (req,res)=>{
  try {
    const path = resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
    if (!path.startsWith(root+sep)) {res.writeHead(403).end();return;}
    const body=await readFile(path);
    res.writeHead(200,{'Content-Type':MIME[extname(path)]||'application/octet-stream'}).end(body);
  } catch {res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin = 'http://127.0.0.1:'+server.address().port;
let browser;
try {
  browser = await chromium.launch({channel:'chrome',headless:true});
  for (const width of [320,390,768]) {
    const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});
    const page=await context.newPage();
    await page.route('**/*',route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
    await page.goto(origin);
    await page.locator('[data-act="example"]').click();
    await page.locator('[data-act="go"]').click();
    const top=page.locator('#top'), create=top.locator('.dash-tac-btn');
    await create.waitFor();
    await top.locator('[data-view="sencilla"]').click();
    await create.click();
    await top.getByText('Estrategia creada',{exact:true}).waitFor();
    assert.equal(await top.locator('[data-view="sencilla"]').getAttribute('aria-pressed'),'true');
    await top.locator('[role="tab"][data-toptab="tiempo"]').click();
    assert.ok(await create.isVisible());
    await top.locator('[role="tab"][data-toptab="ruta"]').click();
    assert.ok(await top.locator('.dash-tac-summary').isVisible());
    const sizes=await top.evaluate(el=>{
      const bounding = selector=>el.querySelector(selector).getBoundingClientRect();
      return { overflow:el.scrollWidth-el.clientWidth, mode:bounding('#view').bottom,
        pace:bounding('.dash-pace').top, paceEnd:bounding('.dash-pace').bottom,
        create:bounding('.dash-tac-btn').top, createEnd:bounding('.dash-tac-btn').bottom,
        tabs:bounding('.toptabs').top};
    });
    assert.ok(sizes.overflow<=1,`desbordamiento de portada a ${width}px`);
    assert.ok(sizes.mode<=sizes.pace && sizes.paceEnd<=sizes.create && sizes.createEnd<=sizes.tabs,`orden/solapamiento a ${width}px`);
    await top.locator('[data-act="smart-undo"]').click();
    await top.getByText('Crear tu TactikVelo',{exact:true}).waitFor();
    await context.close();
  }
  console.log('Portada comprobada en Chrome a 320, 390 y 768 px.');
} finally {
  await browser?.close();
  await new Promise(r=>server.close(r));
}
