import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeBackend,validateConfig} from '../src/backend.js';
import {normalizeCode,formatCode,normalizeProfile,pairMembers,makePreview,mapMessage,mergeMessages} from '../src/live.js';
import {traitsDefault} from '../src/translator.js';
const me={user_id:'a',name:'Jeff',style:'direct',traits:traitsDefault,intensity:0,version:1};
const spouse={user_id:'b',name:'Partner',style:'romantic',traits:traitsDefault,intensity:3,version:7};
const pair={id:'pair',members:[me,spouse]};
test('recipient preferences are selected from the server pair, not sender settings',()=>{
 const p=makePreview(pair,'a','Cool.','id');
 assert.equal(p.version,7);assert.equal(p.style,'romantic');assert.match(p.translated,/fictional|imaginary/);
 assert.equal(makePreview(pair,'b','Cool.','id2').style,'direct');
 assert.throws(()=>makePreview(pair,'not-a-member','Cool.','id'),/not joined/);
 assert.throws(()=>makePreview({members:[me]},'a','Cool.','id'),/not joined/);
});
test('a message has an original, review text, and retry-stable id',()=>{
 const p=makePreview(pair,'a','Meet at 5:30, please.','stable-id');
 assert.equal(p.id,'stable-id');assert.equal(p.original,'Meet at 5:30, please.');assert.match(p.translated,/5:30/);
 assert.throws(()=>makePreview(pair,'a',' ','id'),/Enter a message/);
});
test('invitation normalization and profile validation',()=>{
 assert.equal(normalizeCode('abcd-ef01 2345-6789'),'ABCDEF0123456789');
 assert.equal(formatCode('ABCDEF0123456789'),'ABCD-EF01-2345-6789');
 assert.deepEqual(normalizeProfile({style:'__proto__',name:'  ',intensity:99}),{name:'Me',style:'direct',traits:traitsDefault,intensity:3});
 assert.deepEqual(pairMembers(pair,'stranger'),{me:null,spouse:null});
});
test('realtime/poll reconciliation deduplicates and orders messages',()=>{
 const row=(id,sender,at)=>mapMessage({id,sender_id:sender,original_text:'original',translated_text:'translated',created_at:at},'a');
 const a=row('1','a','2026-12-28T00:00:00Z'),b=row('2','b','2026-12-28T00:01:00Z');
 assert.equal(a.sender,'me');assert.equal(b.sender,'spouse');
 assert.deepEqual(mergeMessages([b],[a,b]),[a,b]);
});
test('missing config cannot masquerade as a successful live send',async()=>{
 const b=makeBackend(async()=>null);assert.equal(await b.mode(),'unconfigured');
 await assert.rejects(b.send('pair',{id:'id',original:'x',translated:'x',version:1}),/not configured/);
});
test('browser config rejects secret, service-role and invalid host',()=>{
 assert.deepEqual(validateConfig({supabaseUrl:'https://abc.supabase.co',supabaseKey:'sb_publishable_test'}),{url:'https://abc.supabase.co',key:'sb_publishable_test'});
 assert.throws(()=>validateConfig({supabaseUrl:'https://abc.supabase.co',supabaseKey:'sb_secret_test'}),/browser-safe/);
 const bad='x.'+Buffer.from(JSON.stringify({role:'service_role'})).toString('base64url')+'.x';
 assert.throws(()=>validateConfig({supabaseUrl:'https://abc.supabase.co',supabaseKey:bad}),/browser-safe/);
 assert.throws(()=>validateConfig({supabaseUrl:'https://example.com',supabaseKey:'sb_publishable_test'}),/project URL/);
});
test('adapter routes pairing, preference updates and sends through server RPCs',async()=>{
 const calls=[],b=makeBackend(async()=>({rpc:async(name,args)=>{calls.push([name,args]);return {data:{id:'server'},error:null}}}));
 const p=normalizeProfile(me);await b.createPair(p);await b.joinPair('ABCDEF0123456789',p);await b.updateProfile(p);await b.pair();await b.renewInvite();
 const preview=makePreview(pair,'a','Cool.','stable-id');await b.send(pair.id,preview);await b.send(pair.id,preview);
 assert.deepEqual(calls.map(x=>x[0]),['spouse_create_v6','spouse_join_v6','spouse_profile_v6','spouse_pair_v6','spouse_invite_v6','spouse_send_v6','spouse_send_v6']);
 assert.deepEqual(calls[5],calls[6]);assert.equal(calls[5][1].p_version,7);
});
test('server errors surface rather than falsely reporting delivery',async()=>{
 const b=makeBackend(async()=>({rpc:async()=>({error:{message:'Recipient preferences changed; preview again'}})}));
 await assert.rejects(b.send(pair.id,makePreview(pair,'a','Cool.','id')),/Recipient preferences changed/);
});
