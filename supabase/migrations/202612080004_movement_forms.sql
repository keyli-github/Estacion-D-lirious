alter table public.financial_transactions
  alter column payment_method_id drop not null,
  add column if not exists unit_price numeric(12,2) check(unit_price>0 and unit_price<>'NaN'::numeric);

alter table public.financial_transactions drop constraint if exists income_requires_payment_method;
alter table public.financial_transactions add constraint income_requires_payment_method
  check(type<>'income' or payment_method_id is not null);

create or replace function public.save_transaction(p_id uuid,p_create boolean,p_doc jsonb,p_receipt jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  old_path text;
  fields public.financial_transactions;
  previous public.financial_transactions;
  bouquet public.products;
  use_catalog boolean := coalesce(p_doc->>'pricing','manual')='catalog';
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  if not p_create then
    select * into strict previous from public.financial_transactions where id=p_id for update;
  end if;

  fields=jsonb_populate_record(null::public.financial_transactions,jsonb_build_object(
    'type',p_doc->>'type','transaction_date',p_doc->>'date','amount',p_doc->>'amount',
    'category_id',p_doc->>'categoryId','description',btrim(p_doc->>'description'),'payment_method_id',p_doc->>'paymentId',
    'product_id',p_doc->>'productId','quantity',p_doc->>'quantity','notes',coalesce(p_doc->>'notes','')));

  if fields.type='expense' then
    if p_receipt is not null or use_catalog then raise check_violation; end if;
    -- Keep details already present on historical expenses when editing their visible fields.
    fields.payment_method_id=case when previous.type='expense' then previous.payment_method_id end;
    fields.product_id=case when previous.type='expense' then previous.product_id end;
    fields.quantity=case when previous.type='expense' then previous.quantity end;
  elsif use_catalog then
    if fields.quantity is null or fields.quantity not between 1 and 999999 or not exists(
      select 1 from public.financial_categories where id=fields.category_id and type='income' and name='Venta de ramos'
    ) then raise check_violation; end if;
    select * into strict bouquet from public.products where id=fields.product_id;
    fields.unit_price=case when previous.product_id=fields.product_id then coalesce(previous.unit_price,bouquet.price) else bouquet.price end;
    if p_doc->>'expectedUnitPrice' is not null and fields.unit_price<>(p_doc->>'expectedUnitPrice')::numeric then
      raise exception 'catalog_price_changed';
    end if;
    fields.amount=fields.unit_price*fields.quantity;
    fields.description=coalesce(nullif(fields.description,''),'Venta de '||bouquet.name);
  elsif previous.unit_price is not null and previous.product_id is null and fields.product_id is null
    and previous.amount=fields.amount and previous.quantity is not distinct from fields.quantity then
    fields.unit_price=previous.unit_price;
  end if;

  if p_create then
    insert into public.financial_transactions(id,type,transaction_date,transaction_time,amount,category_id,description,payment_method_id,product_id,quantity,notes,unit_price)
      values(p_id,fields.type,fields.transaction_date,date_trunc('second',clock_timestamp() at time zone 'America/Lima')::time,
        fields.amount,fields.category_id,fields.description,fields.payment_method_id,fields.product_id,fields.quantity,fields.notes,fields.unit_price);
  else
    update public.financial_transactions set type=fields.type,transaction_date=fields.transaction_date,
      amount=fields.amount,category_id=fields.category_id,description=fields.description,payment_method_id=fields.payment_method_id,
      product_id=fields.product_id,quantity=fields.quantity,notes=fields.notes,unit_price=fields.unit_price where id=p_id;
  end if;

  if fields.type='income' and (p_receipt is not null or coalesce((p_doc->>'removeAttachment')::boolean,false)) then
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
