import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
const admin='10000000-0000-4000-8000-000000000001';
const guest='10000000-0000-4000-8000-000000000002';
const published='20000000-0000-4000-8000-000000000001';
const hidden='20000000-0000-4000-8000-000000000002';
const sale='30000000-0000-4000-8000-000000000001';
const receipt='40000000-0000-4000-8000-000000000001';

test('SQL reinstalable, roles, publicación, ventas, adjuntos y auditoría',async()=>{
  const sql=await readFile('supabase/setup.sql','utf8');
  assert.equal(sql,await readFile('supabase/migrations/202612080001_initial.sql','utf8'));
  const db=new PGlite({extensions:{pg_trgm}});
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth; create schema storage; create schema extensions;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema public,auth,storage to anon,authenticated;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid default gen_random_uuid() primary key,bucket_id text,name text);
      alter table storage.objects enable row level security;
      grant select on storage.objects to anon,authenticated;
    `);
    await db.exec(sql);
    await db.exec(`
      insert into auth.users values ('${admin}'),('${guest}');
      insert into public.profiles(id,role) values ('${admin}','admin'),('${guest}','viewer');
      insert into public.products(id,name,price,image_path,published,sort_order) values
        ('${published}','Visible',85,'seed/kioto.webp',true,0),('${hidden}','Oculto',90,'seed/abril.webp',false,1);
      insert into storage.objects(bucket_id,name) values('receipts','${sale}/${receipt}');
      update public.business_settings set city='Laredo';
    `);
    await db.exec(sql);
    assert.equal((await db.query('select city from public.business_settings')).rows[0].city,'Laredo');
    assert.equal(Number((await db.query('select count(*) as n from public.financial_categories')).rows[0].n),15);
    assert.equal(Number((await db.query('select count(*) as n from public.financial_transactions')).rows[0].n),0);
    await db.exec('set role anon');
    assert.deepEqual((await db.query('select id from public.products')).rows,[{id:published}]);
    assert.equal((await db.query('select name from storage.objects')).rows.length,0);
    await assert.rejects(()=>db.query('select * from public.financial_transactions'));
    await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${guest}',false)`);
    assert.deepEqual((await db.query('select id from public.products')).rows,[{id:published}]);
    assert.equal((await db.query('select * from public.financial_transactions')).rows.length,0);
    await assert.rejects(()=>db.query('select public.delete_product($1)',[published]));
    await db.exec(`select set_config('request.jwt.claim.sub','${admin}',false)`);
    assert.equal((await db.query('select id from public.products')).rows.length,2);
    const category=(await db.query('select id from public.financial_categories where name =$1',['Adelantos'])).rows[0].id;
    const method=(await db.query('select id from public.payment_methods where name =$1',['Yape'])).rows[0].id;
    const input={type:'income',date:'2026-12-08',time:'10:00',amount:42.5,categoryId:category,description:'Adelanto',paymentId:method,productId:published,quantity:1,notes:''};
    const attach={id:receipt,name:'comprobante.pdf',mime:'application/pdf',path:sale+'/'+receipt};
    await db.query('select public.save_transaction($1,true,$2,$3)',[sale,JSON.stringify(input),JSON.stringify(attach)]);
    const summary=await db.query("select amount,count from public.financial_stats('2026-12-08','2026-12-08')");
    assert.equal(Number(summary.rows[0].amount),42.5);
    assert.equal(Number(summary.rows[0].count),1);
    await assert.rejects(()=>db.query('select public.save_transaction($1,false,$2,null)',[sale,JSON.stringify({...input,amount:-1})]));
    await assert.rejects(()=>db.query('select public.save_transaction($1,false,$2,null)',[sale,JSON.stringify({...input,type:'expense'})]));
    await db.query('select public.reorder_products($1::uuid[])',[[hidden,published]]);
    assert.deepEqual((await db.query('select id from public.products order by sort_order')).rows,[{id:hidden},{id:published}]);
    assert.equal((await db.query('select id from public.transaction_attachments')).rows.length,1);
    await db.query('select public.delete_transaction($1)',[sale]);
    assert.equal((await db.query('select id from public.transaction_attachments')).rows.length,0);
    assert.equal((await db.query("select actor_id from public.audit_logs where table_name='financial_transactions' and action='DELETE'")).rows[0].actor_id,admin);
  } finally { await db.close(); }
});
