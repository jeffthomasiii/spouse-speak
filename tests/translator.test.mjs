import {test} from 'node:test';
import assert from 'node:assert/strict';
import {translate,profiles,examples,traitsDefault} from '../src/translator.js';
test('all ten styles and levels work on arbitrary input',()=>{
 assert.equal(Object.keys(profiles).length,10);
 for(const style of Object.keys(profiles)) for(let level=0;level<4;level++){
   assert.ok(translate('I will meet you at 4:30 PM. Please bring $20.',style,level).includes('4:30 PM'));
   assert.ok(translate('I will meet you at 4:30 PM. Please bring $20.',style,level).includes('$20'));
   assert.equal(translate('  ',style,level),'');
 }
});
test('no invented tea success or false schedule',()=>{
 const t='I did not find hibiscus tea. I will be two hours late.';
 assert.ok(translate(t,'direct').includes(t));
 const changed=examples.tea.replace('an hour','two hours');
 assert.ok(translate(changed,'direct').includes('two hours'));
});
test('the exact demo compresses while preserving the time, allergy and outcome',()=>{
 const t=translate(examples.tea,'direct',0);
 for(const f of ['20 minutes','an hour','turmeric','allergy','Whole Foods','yoga teacher'])assert.ok(t.includes(f));
 assert.ok(t.length<examples.tea.length);
});
test('variation, intensity and romance produce distinct comedy',()=>{
 for(const style of Object.keys(profiles)){
   assert.notEqual(translate('See you later.',style,2,0),translate('See you later.',style,2,1));
   assert.notEqual(translate('See you later.',style,0),translate('See you later.',style,3));
 }
 assert.match(translate(examples.cool,'romantic',3),/fictional|imaginary/);
});
test('critical messages are never embellished',()=>{
 for(const style of Object.keys(profiles)) assert.equal(translate('Emergency! Call 911.',style,3),'Emergency! Call 911.');
});
test('custom profile influences output',()=>{
 assert.notEqual(translate('Hello.','custom',2,0,{...traitsDefault,brevity:3}),translate('Hello.','custom',2,0,{...traitsDefault,romance:3}));
});
