import { createClient } from '@supabase/supabase-js';
import { demoProducts } from '@estacion/shared';
import { readFile } from 'node:fs/promises';
async function seed() {
  const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url||!key) throw new Error('Configura SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en apps/api/.env.');
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  for (const [index,product] of demoProducts.entries()) {
    const id='00000004-0000-4000-8000-'+String(index+1).padStart(12,'0');
    const current=await db.from('products').select('id').eq('id',id).maybeSingle();
    if (current.error) throw new Error(current.error.message);
    if (current.data) continue;
    const path='seed/'+product.key+'.webp';
    const image=await readFile('supabase/seed-assets/'+product.key+'.webp');
    const upload=await db.storage.from('products').upload(path,image,{contentType:'image/webp',upsert:true});
    if (upload.error) throw new Error(upload.error.message);
    const insert=await db.from('products').upsert({id,name:product.name,price:product.price,image_path:path,published:true,sort_order:index},{onConflict:'id',ignoreDuplicates:true});
    if (insert.error) throw new Error(insert.error.message);
    console.log(product.name);
  }
}
void seed().catch(error=>{console.error(error.message);process.exitCode=1;});
