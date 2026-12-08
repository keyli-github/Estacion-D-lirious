alter table public.business_settings
  add column if not exists tiktok text not null default ''
    check(tiktok='' or (char_length(tiktok)<=300 and tiktok ~* '^https://([a-z0-9-]+[.])*tiktok[.]com(:[0-9]{1,5})?([/?#]|$)'));

-- Retain the legacy field for existing installations while excluding it from the API.
revoke select on public.business_settings from anon, authenticated;
grant select(id,phone,whatsapp,instagram,tiktok,city,address,whatsapp_message,created_at,updated_at)
  on public.business_settings to anon, authenticated;
revoke update(facebook) on public.business_settings from authenticated;
grant update(tiktok) on public.business_settings to authenticated;

-- Return the committed catalog order from the same operation that saves it.
create or replace function public.reorder_catalog_products(p_ids uuid[]) returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
  perform public.reorder_products(p_ids);
  return (select coalesce(jsonb_agg(p order by p.sort_order,p.id),'[]'::jsonb) from public.products as p);
end;
$$;

revoke all on function public.reorder_catalog_products(uuid[]) from public, anon;
grant execute on function public.reorder_catalog_products(uuid[]) to authenticated;
