import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const sw = readFileSync(new URL('../sw.js',import.meta.url),'utf8');

test('privacidad tiene una entrada de caché distinta de la portada',()=>{
  const scope='https://tactikvelo.github.io/';
  const ctx=vm.createContext({URL,self:{registration:{scope},addEventListener(){}}});
  vm.runInContext(sw,ctx);
  const key=(url,mode='navigate')=>vm.runInContext('keyOf(request)',Object.assign(ctx,{request:{url,mode}}));
  assert.equal(key(scope+'?start=1'),scope+'index.html');
  assert.equal(key(scope+'index.html?start=2'),scope+'index.html');
  assert.equal(key(scope+'privacy.html').url,scope+'privacy.html');
  assert.equal(key(scope+'app.js','cors').url,scope+'app.js');
  assert.equal(vm.runInContext("PRECACHE.includes('privacy.html')",ctx),true);
});
