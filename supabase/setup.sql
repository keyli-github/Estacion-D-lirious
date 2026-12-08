begin;
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
set local search_path = public, extensions;

create table if not exists public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'viewer' check(role in ('admin','viewer')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.products(
  id uuid primary key default gen_random_uuid(),
  name text not null check(char_length(btrim(name)) between 2 and 100),
  price numeric(12,2) not null check(price > 0 and price <> 'NaN'::numeric),
  image_path text not null check(image_path ~ '^[a-zA-Z0-9/_-]+[.]webp$'),
  published boolean not null default false,
  sort_order integer not null default 0 check(sort_order >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.business_settings(
  id smallint primary key default 1 check(id=1),
  phone text not null default '' check(phone='' or (char_length(phone)<=30 and phone ~ '^[+]?[0-9 ()-]+$' and length(regexp_replace(phone,'[^0-9]','','g')) between 6 and 15)),
  whatsapp text not null default '' check(whatsapp='' or whatsapp ~ '^[+]?[1-9][0-9]{7,14}$'),
  facebook text not null default '' check(facebook='' or (char_length(facebook)<=300 and facebook ~* '^https://([a-z0-9-]+[.])*facebook[.]com([/:?#]|$)')),
  instagram text not null default '' check(instagram='' or (char_length(instagram)<=300 and instagram ~* '^https://([a-z0-9-]+[.])*instagram[.]com([/:?#]|$)')),
  city text not null default 'Trujillo' check(char_length(btrim(city)) between 2 and 100),
  address text not null default '' check(char_length(address)<=200),
  whatsapp_message text not null default '¡Hola, Estación D’delirious! Quisiera consultar por un ramo y las opciones de entrega.' check(char_length(btrim(whatsapp_message)) between 3 and 800),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.financial_categories(
  id uuid primary key default gen_random_uuid(),
  type text not null check(type in ('income','expense')),
  name text not null check(char_length(btrim(name)) between 2 and 120),
  sort_order integer not null default 0 check(sort_order>=0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(type,name), unique(id,type)
);
create table if not exists public.payment_methods(
  id uuid primary key default gen_random_uuid(),
  name text not null unique check(char_length(btrim(name)) between 2 and 120),
  sort_order integer not null default 0 check(sort_order>=0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.financial_transactions(
  id uuid primary key default gen_random_uuid(),
  type text not null check(type in ('income','expense')),
  transaction_date date not null,
  transaction_time time(0) without time zone not null check(transaction_time<'24:00'),
  amount numeric(12,2) not null check(amount>0 and amount<>'NaN'::numeric),
  category_id uuid not null,
  description text not null check(char_length(btrim(description)) between 2 and 250),
  payment_method_id uuid not null references public.payment_methods(id),
  product_id uuid references public.products(id) on delete set null,
  quantity integer check(quantity between 1 and 999999),
  notes text not null default '' check(char_length(notes)<=1500),
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(category_id,type) references public.financial_categories(id,type)
);
create table if not exists public.transaction_attachments(
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null unique references public.financial_transactions(id) on delete cascade,
  object_path text not null unique check(object_path=transaction_id::text || '/' || id::text),
  file_name text not null check(char_length(file_name) between 1 and 180),
  mime_type text not null check(mime_type in ('image/jpeg','image/png','image/webp','application/pdf')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.audit_logs(
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  table_name text not null,
  action text not null check(action in ('INSERT','UPDATE','DELETE')),
  record_id text not null,
  before_data jsonb, after_data jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create index if not exists products_public_order_idx on public.products(sort_order,id) where published;
create index if not exists products_order_idx on public.products(sort_order,id);
create index if not exists finance_date_time_idx on public.financial_transactions(transaction_date desc,transaction_time desc,created_at desc,id);
create index if not exists finance_category_idx on public.financial_transactions(category_id,transaction_date);
create index if not exists finance_method_idx on public.financial_transactions(payment_method_id,transaction_date);
create index if not exists finance_product_idx on public.financial_transactions(product_id);
create index if not exists finance_description_idx on public.financial_transactions using gin(description gin_trgm_ops);
create index if not exists audit_lookup_idx on public.audit_logs(table_name,record_id,created_at desc);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.profiles where id=auth.uid() and role='admin');
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon,authenticated;

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end;
$$;
create or replace function public.record_audit() returns trigger
language plpgsql security definer set search_path='' as $$
declare prior jsonb; current_row jsonb;
begin
  if tg_op <> 'INSERT' then prior=to_jsonb(old); end if;
  if tg_op <> 'DELETE' then current_row=to_jsonb(new); end if;
  insert into public.audit_logs(actor_id,table_name,action,record_id,before_data,after_data)
    values(auth.uid(),tg_table_name,tg_op,coalesce(current_row->>'id',prior->>'id'),prior,current_row);
  return null;
end;
$$;
revoke all on function public.record_audit() from public,anon,authenticated;

do $$
declare t text;
begin
  foreach t in array array['profiles','products','business_settings','financial_transactions','financial_categories','payment_methods','transaction_attachments','audit_logs'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on table public.%I from anon, authenticated',t);
    if t <> 'audit_logs' then
      execute format('drop trigger if exists touch_updated_at on public.%I',t);
      execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()',t);
      execute format('drop trigger if exists record_audit on public.%I',t);
      execute format('create trigger record_audit after insert or update or delete on public.%I for each row execute function public.record_audit()',t);
    end if;
    execute format('drop policy if exists admin_read on public.%I',t);
    execute format('create policy admin_read on public.%I for select to authenticated using ((select public.is_admin()))',t);
  end loop;
end;
$$;
grant select on public.profiles,public.products,public.business_settings,public.financial_transactions,public.financial_categories,public.payment_methods,public.transaction_attachments,public.audit_logs to authenticated;
grant select on public.products,public.business_settings to anon;
grant update(phone,whatsapp,facebook,instagram,city,address,whatsapp_message) on public.business_settings to authenticated;

drop policy if exists own_profile on public.profiles;
create policy own_profile on public.profiles for select to authenticated using(id=(select auth.uid()));
drop policy if exists published_products on public.products;
create policy published_products on public.products for select to anon,authenticated using(published);
drop policy if exists public_business on public.business_settings;
create policy public_business on public.business_settings for select to anon,authenticated using(true);
drop policy if exists admin_settings on public.business_settings;
create policy admin_settings on public.business_settings for update to authenticated using((select public.is_admin())) with check((select public.is_admin()));

create or replace function public.save_product(p_id uuid,p_create boolean,p_name text,p_price numeric,p_published boolean,p_path text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old_path text;
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(853911);
  if p_path is not null and not exists(select 1 from storage.objects where bucket_id='products' and name=p_path and name like p_id::text || '/%') then
    raise exception 'Invalid media path';
  end if;
  if p_create then
    insert into public.products(id,name,price,published,image_path,sort_order)
      values(p_id,p_name,p_price,p_published,p_path,(select coalesce(max(sort_order),-1)+1 from public.products));
  else
    select image_path into strict old_path from public.products where id=p_id for update;
    update public.products set name=p_name,price=p_price,published=p_published,image_path=coalesce(p_path,image_path) where id=p_id;
  end if;
  return jsonb_build_object('old_path',case when p_path is distinct from old_path and p_path is not null then old_path end);
end;
$$;

create or replace function public.delete_product(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old_path text;
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(853911);
  delete from public.products where id=p_id returning image_path into strict old_path;
  return jsonb_build_object('old_path',old_path);
end;
$$;

create or replace function public.reorder_products(p_ids uuid[]) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(853911);
  if cardinality(p_ids) is distinct from (select count(*) from public.products)
    or cardinality(p_ids) is distinct from (select count(distinct id) from unnest(p_ids) as ids(id))
    or exists(select 1 from public.products where not(id=any(p_ids))) then
    raise serialization_failure;
  end if;
  update public.products as p set sort_order=(r.rank-1)::integer from unnest(p_ids) with ordinality as r(id,rank)
    where p.id=r.id and p.sort_order<>(r.rank-1)::integer;
  return true;
end;
$$;

create or replace function public.save_transaction(p_id uuid,p_create boolean,p_doc jsonb,p_receipt jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old_path text; fields public.financial_transactions;
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  fields=jsonb_populate_record(null::public.financial_transactions,jsonb_build_object(
    'type',p_doc->>'type','transaction_date',p_doc->>'date','transaction_time',p_doc->>'time','amount',p_doc->>'amount',
    'category_id',p_doc->>'categoryId','description',p_doc->>'description','payment_method_id',p_doc->>'paymentId',
    'product_id',p_doc->>'productId','quantity',p_doc->>'quantity','notes',p_doc->>'notes'));
  if p_create then
    insert into public.financial_transactions(id,type,transaction_date,transaction_time,amount,category_id,description,payment_method_id,product_id,quantity,notes)
      values(p_id,fields.type,fields.transaction_date,fields.transaction_time,fields.amount,fields.category_id,fields.description,fields.payment_method_id,fields.product_id,fields.quantity,fields.notes);
  else
    update public.financial_transactions set type=fields.type,transaction_date=fields.transaction_date,transaction_time=fields.transaction_time,
      amount=fields.amount,category_id=fields.category_id,description=fields.description,payment_method_id=fields.payment_method_id,
      product_id=fields.product_id,quantity=fields.quantity,notes=fields.notes where id=p_id;
    if not found then raise no_data_found; end if;
  end if;
  if p_receipt is not null or coalesce((p_doc->>'removeAttachment')::boolean,false) then
    delete from public.transaction_attachments where transaction_id=p_id returning object_path into old_path;
  end if;
  if p_receipt is not null then
    if not exists(select 1 from storage.objects where bucket_id='receipts' and name=p_receipt->>'path') then raise exception 'Invalid receipt path'; end if;
    insert into public.transaction_attachments(id,transaction_id,object_path,file_name,mime_type)
      values((p_receipt->>'id')::uuid,p_id,p_receipt->>'path',p_receipt->>'name',p_receipt->>'mime');
  end if;
  return jsonb_build_object('old_path',old_path);
end;
$$;

create or replace function public.delete_transaction(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old_path text;
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  perform 1 from public.financial_transactions where id=p_id for update;
  if not found then raise no_data_found; end if;
  select object_path into old_path from public.transaction_attachments where transaction_id=p_id;
  delete from public.financial_transactions where id=p_id;
  return jsonb_build_object('old_path',old_path);
end;
$$;

create or replace function public.financial_stats(p_from date,p_to date)
returns table (date date,type text,"categoryId" uuid,"paymentId" uuid,amount numeric,count bigint)
language sql stable security invoker set search_path='' as $$
  select t.transaction_date,t.type,t.category_id,t.payment_method_id,sum(t.amount),count(*)
  from public.financial_transactions as t
  where (select public.is_admin()) and t.transaction_date between p_from and p_to
  group by t.transaction_date,t.type,t.category_id,t.payment_method_id
  order by t.transaction_date,t.type,t.category_id,t.payment_method_id;
$$;
revoke all on function public.save_product(uuid,boolean,text,numeric,boolean,text),public.delete_product(uuid),public.reorder_products(uuid[]),
  public.save_transaction(uuid,boolean,jsonb,jsonb),public.delete_transaction(uuid),public.financial_stats(date,date) from public,anon,authenticated;
grant execute on function public.save_product(uuid,boolean,text,numeric,boolean,text),public.delete_product(uuid),public.reorder_products(uuid[]),
  public.save_transaction(uuid,boolean,jsonb,jsonb),public.delete_transaction(uuid),public.financial_stats(date,date) to authenticated;

-- The API serves photos of published products. Direct public bucket URLs would bypass publication checks.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
  ('products','products',false,10485760,array['image/webp']),
  ('branding','branding',true,10485760,array['image/webp','image/png','image/svg+xml','image/x-icon']),
  ('receipts','receipts',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists estacion_admin_storage_read on storage.objects;
create policy estacion_admin_storage_read on storage.objects for select to authenticated
  using(bucket_id in ('products','receipts','branding') and (select public.is_admin()));
drop policy if exists estacion_admin_branding_write on storage.objects;
create policy estacion_admin_branding_write on storage.objects for all to authenticated
  using(bucket_id='branding' and (select public.is_admin())) with check(bucket_id='branding' and (select public.is_admin()));

insert into public.business_settings(id) values(1) on conflict(id) do nothing;
insert into public.financial_categories(type,name,sort_order) values
  ('income','Venta de ramos',0),('income','Pedidos personalizados',1),('income','Adelantos',2),
  ('income','Saldos cobrados',3),('income','Otros ingresos',4),
  ('expense','Cintas de satén',5),('expense','Flores y materiales',6),('expense','Envoltorios',7),
  ('expense','Cajas',8),('expense','Herramientas',9),('expense','Publicidad',10),('expense','Transporte',11),
  ('expense','Delivery',12),('expense','Servicios',13),('expense','Otros gastos',14)
on conflict(type,name) do nothing;
insert into public.payment_methods(name,sort_order) values ('Efectivo',0),('Yape',1),('Plin',2),
  ('Transferencia bancaria',3),('Otros',4) on conflict(name) do nothing;
commit;
