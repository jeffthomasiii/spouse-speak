import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../supabase/schema.sql',import.meta.url),'utf8');
test('migration explicitly revokes direct client writes and removes weak old RPCs',()=>{
 assert.match(sql,/revoke all on public\.couples,public\.couple_members,public\.messages from public,anon,authenticated/i);
 assert.match(sql,/grant select on public\.couples,public\.couple_members,public\.messages to authenticated/i);
 assert.match(sql,/drop function if exists public\.join_couple\(text,text,text\)/);
 assert.equal((sql.match(/enable row level security/g)||[]).length,3);
});
test('migration declares unique membership, locks invite reuse and rejects stale recipient version',()=>{
 assert.match(sql,/unique index if not exists spouse_speak_one_couple_per_user/);
 assert.match(sql,/invite_expires_at>now\(\) for update/);
 assert.match(sql,/set invite_code=null,invite_expires_at=null where id=cid/);
 assert.match(sql,/p_version is distinct from recipient_version/);
 assert.match(sql,/existing\.sender_id=auth\.uid\(\)/);
});
