-- Optional sample catalog. Load the WEBP files under seed/ first,
-- or run pnpm seed:products to upload and insert missing rows.
insert into public.products(id,name,price,image_path,published,sort_order)
select p.id::uuid,p.name,p.price,p.image_path,true,p.sort_order
from (values
 ('00000004-0000-4000-8000-000000000001','Kioto en flor',85,'seed/kioto.webp',0),
 ('00000004-0000-4000-8000-000000000002','Último tren a París',110,'seed/paris.webp',1),
 ('00000004-0000-4000-8000-000000000003','Lima al atardecer',95,'seed/lima.webp',2),
 ('00000004-0000-4000-8000-000000000004','Cartas de abril',90,'seed/abril.webp',3),
 ('00000004-0000-4000-8000-000000000005','Delirios de medianoche',120,'seed/medianoche.webp',4),
 ('00000004-0000-4000-8000-000000000006','Andén 11:11',100,'seed/anden.webp',5)
) as p(id,name,price,image_path,sort_order)
where exists (select 1 from storage.objects s where s.bucket_id='products' and s.name=p.image_path)
on conflict(id) do nothing;
