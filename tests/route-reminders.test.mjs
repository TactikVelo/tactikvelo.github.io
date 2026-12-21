import test from 'node:test';
import assert from 'node:assert/strict';
import {createRouteReminders} from '../route-reminders.js';

const meals=[{d:1000,label:'A'},{d:3000,label:'B'},{d:6000,label:'C'}];
test('consultar el perfil no consume avisos ni confirma tomas',()=>{
 const r=createRouteReminders(meals);
 assert.equal(r.preview(0).index,0);
 assert.equal(r.preview(7000).meal,null);
 assert.equal(r.update(1000,0).emitted,0);
 assert.equal(r.update(1000,100).emitted,null);
 assert.equal(r.current(1000,15001).meal.label,'B');
 assert.equal(r.current(1000,15001).active,false);
 assert.equal(r.update(900,16000).emitted,null);
 assert.equal(r.update(3000,17000).emitted,1);
});
test('no inventa avisos anteriores al iniciar o recuperar GPS',()=>{
 const r=createRouteReminders(meals);
 assert.equal(r.update(3100,0).emitted,1);
 r.suspend();
 assert.equal(r.current(3100,100).active,false);
 assert.equal(r.update(6500,10000).emitted,null);
 assert.equal(r.update(6500,11000).meal,null);
});
test('la recuperación cerca de un punto sólo puede dar un aviso',()=>{
 const r=createRouteReminders(meals);
 r.update(100,0);
 r.suspend();
 assert.equal(r.update(6000,1000).emitted,2);
 assert.equal(r.update(6000,1100).emitted,null);
 assert.equal(r.current(6000,17000).meal,null);
});
test('un salto no encadena avisos y la consulta no modifica el seguimiento',()=>{
 const r=createRouteReminders(meals);
 r.update(0,0);
 assert.equal(r.update(2990,1000).emitted,null);
 assert.equal(r.update(3000,1200).emitted,1);
 assert.equal(r.preview(0).meal.label,'A');
 assert.equal(r.update(6000,1300).emitted,null);
 assert.equal(r.current(6000,17000).meal,null);
});
