import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout } from 'node:timers/promises';
import { test } from 'node:test';
import { localDate, localTime } from '@estacion/shared';

test('API de demostración con autenticación, catálogo, movimientos, comprobantes y exportaciones',async()=>{
  const state=await mkdtemp(join(tmpdir(),'estacion-api-'));
  const base='http://127.0.0.1:4187';
  const server=spawn(process.execPath,['apps/api/dist/main.js'],{env:{...process.env,NODE_ENV:'test',DEMO_MODE:'true',DEMO_DATA_DIR:state,PORT:'4187'},stdio:'pipe'});
  let logs='';
  server.stderr.on('data',(chunk:Buffer)=>{logs+=chunk.toString();});
  const image=await readFile('supabase/seed-assets/kioto.webp');
  function multipart(data:unknown,withFile=false) {
    const form=new FormData();
    form.set('data',JSON.stringify(data));
    if(withFile)form.set('file',new Blob([image],{type:'image/webp'}),'ramo.webp');
    return form;
  }
  try {
    for(let i=0;;i++) {
      const check=await fetch(base+'/health').catch(()=>null);
      if(check?.ok)break;
      if(i>=60||server.exitCode!==null)throw new Error('La API no inició. '+logs);
      await setTimeout(125);
    }
    const publicCall=(path:string,init?:RequestInit)=>fetch(base+path,init);
    assert.equal((await publicCall('/admin/dashboard')).status,401);
    const catalog=await (await publicCall('/catalog')).json();
    assert.equal(catalog.products.length,6);
    assert.ok((await publicCall(catalog.products[0].imageUrl)).headers.get('content-type')?.startsWith('image/webp'));
    const {token}=await (await publicCall('/demo/login',{method:'POST'})).json();
    const api=async(path:string,init?:RequestInit)=>{
      const headers=new Headers(init?.headers);
      headers.set('Authorization','Bearer '+token);
      return publicCall('/admin/'+path,{...init,headers});
    };
    assert.equal((await api('session')).status,200);
    const options=await (await api('options')).json();
    const input={type:'income',date:localDate(),time:localTime(),amount:51.25,description:'Adelanto de integración',productId:null,quantity:null,notes:'',
      categoryId:options.categories.find((category:{name:string})=>category.name==='Adelantos').id,paymentId:options.methods[0].id};
    const before=await (await api('dashboard?from='+input.date+'&to='+input.date)).json();
    const creation=await api('transactions',{method:'POST',body:multipart(input,true)});
    assert.equal(creation.status,201,await creation.clone().text());
    const {id}=await creation.json();
    const rows=await (await api('transactions?search=Adelanto%20de%20integraci%C3%B3n')).json();
    assert.equal(rows.items[0].id,id);
    const receipt=rows.items[0].attachment.id;
    assert.equal((await publicCall('/admin/receipts/'+receipt)).status,401);
    const protectedFile=await api('receipts/'+receipt);
    assert.equal(protectedFile.status,200);
    assert.deepEqual(Buffer.from(await protectedFile.arrayBuffer()),image);
    const edit=await api('transactions/'+id,{method:'PUT',body:multipart({...input,amount:54,removeAttachment:true})});
    assert.equal(edit.status,200,await edit.clone().text());
    assert.equal((await api('receipts/'+receipt)).status,404);
    const after=await (await api('dashboard?from='+input.date+'&to='+input.date)).json();
    assert.equal(after.net,before.net+54);
    const pdf=await api('transactions/export/pdf');
    const excel=await api('transactions/export/xlsx');
    assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0,4).toString(),'%PDF');
    assert.equal(Buffer.from(await excel.arrayBuffer()).subarray(0,2).toString(),'PK');
    assert.equal((await api('transactions/'+id,{method:'DELETE'})).status,204);
    const salesCategory=options.categories.find((category:{name:string})=>category.name==='Venta de ramos').id;
    const bouquet=options.products[0];
    const saleInput={...input,categoryId:salesCategory,productId:bouquet.id,quantity:3,pricing:'catalog',amount:null,expectedUnitPrice:bouquet.price,description:''};
    const saleResponse=await api('transactions',{method:'POST',body:multipart(saleInput)});
    assert.equal(saleResponse.status,201,await saleResponse.clone().text());
    const saleId=(await saleResponse.json()).id;
    const sales=(await (await api('transactions?search='+encodeURIComponent('Venta de '+bouquet.name))).json()).items;
    assert.equal(sales.find((movement:{id:string})=>movement.id===saleId).amount,bouquet.price*3);
    assert.equal((await api('transactions',{method:'POST',body:multipart({...saleInput,expectedUnitPrice:1})})).status,409);
    const expenseCategory=options.categories.find((category:{name:string})=>category.name==='Cintas de satén').id;
    const expenseInput={...input,type:'expense',categoryId:expenseCategory,paymentId:null,amount:12.25,description:'Gasto de integración'};
    assert.equal((await api('transactions',{method:'POST',body:multipart(expenseInput,true)})).status,400);
    const expenseResponse=await api('transactions',{method:'POST',body:multipart(expenseInput)});
    assert.equal(expenseResponse.status,201,await expenseResponse.clone().text());
    const expenses=(await (await api('transactions?search='+encodeURIComponent(expenseInput.description))).json()).items;
    assert.equal(expenses[0].paymentId,null);
    assert.equal(expenses[0].productId,null);
    assert.equal(expenses[0].attachment,null);
    const newProduct=await api('products',{method:'POST',body:multipart({name:'Patio de prueba',price:110,stock:8,published:true},true)});
    assert.equal(newProduct.status,201,await newProduct.clone().text());
    const savedProduct=await newProduct.json();
    const productId=savedProduct.id;
    assert.equal(savedProduct.stock,8);
    const photo=await publicCall(savedProduct.imageUrl);
    assert.equal(photo.status,200);
    assert.match(photo.headers.get('content-type')??'',/^image\/webp/);
    const validator=photo.headers.get('etag');
    assert.ok(validator);
    assert.equal((await publicCall(savedProduct.imageUrl,{headers:{'If-None-Match':validator}})).status,304);
    const updateProduct=await api('products/'+productId,{method:'PUT',body:multipart({name:'Patio de prueba',price:110,stock:0,published:true})});
    assert.equal(updateProduct.status,200);
    assert.equal((await updateProduct.json()).stock,0);
    const publicProducts=(await (await publicCall('/catalog')).json()).products;
    assert.equal(publicProducts.find((p:{id:string})=>p.id===productId).stock,0);
    assert.equal((await api('products/'+productId,{method:'PUT',body:multipart({name:'Patio de prueba',price:111,published:false},true)})).status,200);
    assert.equal((await publicCall(savedProduct.imageUrl,{headers:{'If-None-Match':validator}})).status,404);
    assert.equal((await api('media/products/'+productId)).status,200);
    assert.equal((await api('products/'+productId,{method:'DELETE'})).status,204);
    assert.equal((await api('logout',{method:'POST'})).status,204);
    assert.equal((await api('session')).status,401);
  } finally {
    if(server.exitCode===null) {
      const exited=once(server,'exit');
      server.kill();
      await exited;
    }
    await rm(state,{recursive:true,force:true});
  }
});
