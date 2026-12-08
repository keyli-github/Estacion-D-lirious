begin;

alter table public.products
  add column if not exists stock integer check (stock between 0 and 999999);

create or replace function public.save_product(
  p_id uuid,p_create boolean,p_name text,p_price numeric,p_published boolean,
  p_path text,p_stock integer,p_set_stock boolean
) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old_path text; saved public.products;
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(853911);
  if p_path is not null and not exists (
    select 1 from storage.objects
    where bucket_id='products' and name=p_path and name like p_id::text || '/%'
  ) then
    raise exception 'Invalid media path';
  end if;
  if p_create then
    insert into public.products(id,name,price,published,image_path,sort_order,stock)
    values(p_id,p_name,p_price,p_published,p_path,
      (select coalesce(max(sort_order),-1)+1 from public.products),
      case when p_set_stock then p_stock end)
    returning * into saved;
  else
    select image_path into strict old_path from public.products where id=p_id for update;
    update public.products set name=p_name,price=p_price,published=p_published,
      image_path=coalesce(p_path,image_path),
      stock=case when p_set_stock then p_stock else stock end
    where id=p_id returning * into saved;
  end if;
  return jsonb_build_object(
    'old_path',case when p_path is not null and p_path is distinct from old_path then old_path end,
    'product',to_jsonb(saved));
end;
$$;
revoke all on function public.save_product(uuid,boolean,text,numeric,boolean,text,integer,boolean) from public,anon,authenticated;
grant execute on function public.save_product(uuid,boolean,text,numeric,boolean,text,integer,boolean) to authenticated;

create or replace function public.save_product(p_id uuid,p_create boolean,p_name text,p_price numeric,p_published boolean,p_path text)
returns jsonb
language sql set search_path='' as $$
  select public.save_product(p_id,p_create,p_name,p_price,p_published,p_path,null,false) - 'product';
$$;

-- Rows are read through the public catalog after notification so private fields and drafts stay out of broadcasts.
create or replace function public.notify_catalog_change() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
    perform realtime.send('{}'::jsonb,'updated','estacion-catalog',false);
  end if;
  return null;
end;
$$;
revoke all on function public.notify_catalog_change() from public,anon,authenticated;

drop trigger if exists notify_catalog_change on public.products;
create trigger notify_catalog_change after insert or update or delete on public.products
for each statement execute function public.notify_catalog_change();

drop trigger if exists notify_catalog_change on public.business_settings;
create trigger notify_catalog_change after update on public.business_settings
for each statement execute function public.notify_catalog_change();

commit;
