import { createHash, randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import sharp from 'sharp';
import type { BusinessSettings, Category, PaymentMethod, Product, Transaction, TransactionFilters } from '@estacion/types';
import { bouquetSalesCategory, localDate, localTime, maxAmount, pageSize, priorPeriod, saleTotal, settingsSchema, summarize, totals, type ProductInput, type TransactionInput } from '@estacion/shared';
import { catalogPriceChanged, Database, mapProduct, mapSettings, mapTransaction, settingsFields, unwrap, type ProductRow } from './database';
import { demoCategories, demoMethods, DemoStore } from './demo';
import { makeReport } from './reports';
import type { UploadedMedia } from './app';

type StatsRow = { date:string; type:Transaction['type']; categoryId:string; paymentId:string|null; amount:number; count:number };
const find = <T>(value:T|undefined|null):T => {
  if (!value) throw new NotFoundException('No se encontró el registro.');
  return value;
};
function filterDemo(rows:Transaction[], f:TransactionFilters) {
  return rows.filter(t=>(!f.from||t.date>=f.from)&&(!f.to||t.date<=f.to)&&(!f.categoryId||t.categoryId===f.categoryId)&&(!f.paymentId||t.paymentId===f.paymentId)&&(!f.search||t.description.toLocaleLowerCase('es').includes(f.search.toLocaleLowerCase('es'))))
    .sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
}
const mimeFormats: Record<string,string> = {'image/jpeg':'jpeg','image/png':'png','image/webp':'webp'};
async function safePhoto(file:UploadedMedia) {
  if (!mimeFormats[file.mimetype]) throw new BadRequestException('Usa una fotografía JPG, PNG o WebP.');
  try {
    const image = sharp(file.buffer,{limitInputPixels:40_000_000});
    if ((await image.metadata()).format !== mimeFormats[file.mimetype]) throw new Error();
    return await image.rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).webp({quality:83}).toBuffer();
  } catch { throw new BadRequestException('La fotografía es inválida o demasiado grande.'); }
}
async function validateReceipt(file:UploadedMedia) {
  if (file.mimetype==='application/pdf' && file.buffer.subarray(0,5).toString()==='%PDF-') return file.buffer;
  if (mimeFormats[file.mimetype]) {
    await safePhoto(file);
    return file.buffer;
  }
  throw new BadRequestException('Usa un comprobante JPG, PNG, WebP o PDF válido.');
}
@Injectable()
export class Shop {
  readonly demo?: DemoStore;
  private readonly db?: Database;
  private readonly logger = new Logger(Shop.name);
  constructor() {
    if (process.env.DEMO_MODE==='true') {
      if (!['development','test'].includes(process.env.NODE_ENV ?? '') || process.env.RAILWAY_ENVIRONMENT || process.env.RENDER) throw new Error('DEMO_MODE solo está disponible localmente en desarrollo o pruebas.');
      this.demo = new DemoStore();
    } else this.db = new Database();
    if ((process.env.APP_TIMEZONE && process.env.APP_TIMEZONE!=='America/Lima') || (process.env.APP_CURRENCY && process.env.APP_CURRENCY!=='PEN')) throw new Error('Configura America/Lima y PEN.');
  }
  async verify(token:string) {
    if (this.demo) {
      if (!this.demo.authenticated(token)) throw new UnauthorizedException('La sesión de demostración expiró.');
      return;
    }
    const db = this.db!;
    const {data,error} = await db.publicClient.auth.getClaims(token);
    if (error || data?.claims.role!=='authenticated' || !data.claims.sub) throw new UnauthorizedException('La sesión no es válida.');
    const profile = await db.admin(token).from('profiles').select('role').eq('id',data.claims.sub).maybeSingle();
    if (profile.error || profile.data?.role!=='admin') throw new ForbiddenException('Tu cuenta no tiene acceso administrativo.');
  }
  async catalog() {
    const [products,settings] = await Promise.all([this.products(),this.settings()]);
    return {products,settings,demo:!!this.demo};
  }
  async products(token?:string):Promise<Product[]> {
    if (this.demo) return this.demo.current.products.filter(p=>token || p.published).sort((a,b)=>a.sortOrder-b.sortOrder)
      .map(p=>({...p,stock:p.stock??null,imagePath:token?p.imagePath:''}));
    const db = this.db!;
    let query = (token ? db.admin(token) : db.publicClient).from('products').select('id,name,price,stock,image_path,published,sort_order');
    if (!token) query = query.eq('published',true);
    return unwrap(await query.order('sort_order').order('id')).map(row=>{
      const product=mapProduct(row);
      return token ? product : {...product,imagePath:''};
    });
  }
  async settings() {
    if (this.demo) return settingsSchema.parse(this.demo.current.settings);
    return mapSettings(unwrap(await this.db!.publicClient.from('business_settings').select(settingsFields).eq('id',1).single()));
  }
  async saveSettings(token:string,input:BusinessSettings) {
    if (this.demo) return this.demo.edit(state=>state.settings={...input});
    const {whatsappMessage,...fields}=input;
    return mapSettings(unwrap(await this.db!.admin(token).from('business_settings').update({...fields,whatsapp_message:whatsappMessage}).eq('id',1).select(settingsFields).single()));
  }
  private async put(bucket:'products'|'receipts',key:string,buffer:Buffer,contentType:string) {
    if (this.demo) {this.demo.put(key,buffer);return;}
    unwrap(await this.db!.storage.from(bucket).upload(key,buffer,{contentType,upsert:false}));
  }
  private async discard(bucket:'products'|'receipts',key?:string|null) {
    if (!key || key.startsWith('/images/') || key.startsWith('fixture/')) return;
    try {
      if (this.demo) this.demo.remove(key);
      else unwrap(await this.db!.storage.from(bucket).remove([key]));
    } catch { this.logger.warn('Quedó un archivo pendiente de limpieza en '+bucket+': '+key); }
  }
  private async read(bucket:'products'|'receipts',key:string) {
    if (this.demo) {
      try { return this.demo.get(key); } catch { throw new NotFoundException(); }
    }
    const file = unwrap(await this.db!.storage.from(bucket).download(key));
    return Buffer.from(await file.arrayBuffer());
  }
  private async photoPath(id:string,token?:string) {
    if (this.demo) {
      const p=find(this.demo.current.products.find(p=>p.id===id&&(token||p.published)));
      return p.imagePath;
    }
    const client=token ? this.db!.admin(token) : this.db!.publicClient;
    let query=client.from('products').select('image_path').eq('id',id);
    if (!token) query=query.eq('published',true);
    return unwrap(await query.single().overrideTypes<{image_path:string},{merge:false}>()).image_path;
  }
  async photo(id:string,token:string) {
    return this.read('products',await this.photoPath(id,token));
  }
  async publicPhoto(id:string,ifNoneMatch?:string) {
    const path=await this.photoPath(id);
    const etag='"'+createHash('sha256').update(id).update(':').update(path).digest('hex')+'"';
    const cached=ifNoneMatch?.split(',').some(value=>{
      const validator=value.trim().replace(/^W\//,'');
      return validator==='*'||validator===etag;
    });
    return {etag,file:cached?null:await this.read('products',path)};
  }
  async saveProduct(token:string,id:string|undefined,input:ProductInput,file?:UploadedMedia) {
    if (!id && !file) throw new BadRequestException('Selecciona una fotografía del ramo.');
    const productId=id??randomUUID();
    const path=file ? productId+'/'+randomUUID()+'.webp' : null;
    if (path && file) await this.put('products',path,await safePhoto(file),'image/webp');
    let saved:{oldPath:string|null;product:Product};
    try {
      if (this.demo) {
        saved=this.demo.edit(state=>{
          const current=id?find(state.products.find(p=>p.id===id)):undefined;
          const previous=current?.imagePath;
          const stock=input.stock===undefined?current?.stock??null:input.stock;
          const product={id:productId,...input,stock,sortOrder:current?.sortOrder??Math.max(-1,...state.products.map(p=>p.sortOrder))+1,
            imagePath:path??current!.imagePath,imageUrl:path?'/media/products/'+productId+'?v='+encodeURIComponent(path):current!.imageUrl};
          if (current) Object.assign(current,product);
          else state.products.push(product);
          return {oldPath:path&&previous!==path?previous??null:null,product};
        });
      } else {
        const result=unwrap(await this.db!.admin(token).rpc('save_product',{
          p_id:productId,p_create:!id,p_name:input.name,p_price:input.price,p_published:input.published,
          p_path:path,p_stock:input.stock??null,p_set_stock:input.stock!==undefined,
        })) as {old_path:string|null;product:ProductRow};
        saved={oldPath:result.old_path,product:mapProduct(result.product)};
      }
    } catch(error) {
      if (error instanceof BadRequestException || error instanceof ConflictException || error instanceof NotFoundException) await this.discard('products',path);
      throw error;
    }
    await this.discard('products',saved.oldPath);
    return saved.product;
  }
  async removeProduct(token:string,id:string) {
    const old=this.demo ? this.demo.edit(state=>{
      const entry=find(state.products.find(p=>p.id===id));
      state.products=state.products.filter(p=>p.id!==id);
      for(const movement of state.transactions) if(movement.productId===id) movement.productId=null;
      return entry.imagePath;
    }) : unwrap(await this.db!.admin(token).rpc('delete_product',{p_id:id})).old_path;
    await this.discard('products',old);
  }
  async reorder(token:string,ids:string[]) {
    if (this.demo) this.demo.edit(state=>{
      if (ids.length!==state.products.length || state.products.some(p=>!ids.includes(p.id))) throw new ConflictException('Actualiza la lista antes de reordenar.');
      for (const p of state.products) p.sortOrder=ids.indexOf(p.id);
    });
    else {
      const rows=unwrap(await this.db!.admin(token).rpc('reorder_catalog_products',{p_ids:ids})) as ProductRow[];
      return rows.map(mapProduct);
    }
    return this.products(token);
  }
  private async taxonomy(token:string) {
    if (this.demo) return {categories:demoCategories,methods:demoMethods};
    const client=this.db!.admin(token);
    const [categories,methods]=await Promise.all([client.from('financial_categories').select('id,name,type').order('sort_order'),client.from('payment_methods').select('id,name').order('sort_order')]);
    return {categories:unwrap(categories) as Category[],methods:unwrap(methods) as PaymentMethod[]};
  }
  async options(token:string) {
    const [taxonomy,products]=await Promise.all([this.taxonomy(token),this.products(token)]);
    return {...taxonomy,products:products.map(({id,name,price})=>({id,name,price}))};
  }
  private async page(token:string,filters:TransactionFilters,skip:number,limit:number) {
    if (this.demo) {
      const all=filterDemo(this.demo.current.transactions,filters);
      return {items:all.slice(skip,skip+limit),total:all.length};
    }
    const result=await this.db!.getTransactions(token,filters).range(skip,skip+limit-1);
    return {items:unwrap(result).map(mapTransaction),total:result.count??0};
  }
  async transactions(token:string, filters:TransactionFilters) {
    const page=filters.page??1, today=localDate();
    const [result,stats]=await Promise.all([this.page(token,filters,(page-1)*pageSize,pageSize),this.stats(token,today,today)]);
    const summary=totals(stats);
    summary.count=stats.reduce((sum,t)=>sum+t.count,0);
    return {...result,page,pageSize,today:summary};
  }
  async saveTransaction(token:string,id:string|undefined,input:TransactionInput,file?:UploadedMedia) {
    if(input.type==='expense'&&file)throw new BadRequestException('Los gastos se registran sin comprobante adjunto.');
    const transactionId=id??randomUUID();
    const receiptId=randomUUID();
    const path=file ? transactionId+'/'+receiptId : null;
    const name=file ? file.originalname.replace(/[\x00-\x1f\x7f/\\]/g,'_').slice(0,180) : '';
    if (path && file) await this.put('receipts',path,await validateReceipt(file),file.mimetype);
    let old:string|null=null;
    try {
      if (this.demo) old=this.demo.edit(state=>{
        const existing=id ? find(state.transactions.find(t=>t.id===id)) : undefined;
        const category=demoCategories.find(c=>c.id===input.categoryId&&c.type===input.type);
        const income=input.type==='income';
        const product=income&&input.productId?find(state.products.find(p=>p.id===input.productId)):undefined;
        if(!category||(income&&!demoMethods.some(m=>m.id===input.paymentId)))throw new BadRequestException('Selecciona una categoría y un método de pago válidos.');
        let {amount,description=''}=input;
        let unitPrice:number|null=null;
        if(input.pricing==='catalog'){
          if(!product||!input.quantity||category.name!==bouquetSalesCategory)throw new BadRequestException('Selecciona un ramo y su cantidad para calcular la venta.');
          unitPrice=(existing?.productId===product.id?existing.unitPrice:null)??product.price;
          if(input.expectedUnitPrice!==undefined&&input.expectedUnitPrice!==unitPrice)throw new ConflictException(catalogPriceChanged);
          amount=saleTotal(unitPrice,input.quantity);
          description||='Venta de '+product.name;
        }else if(income&&!product&&existing?.productId===null&&existing.amount===amount&&existing.quantity===(input.quantity??null)){
          unitPrice=existing.unitPrice;
        }
        if(amount==null||amount>maxAmount)throw new BadRequestException('El importe supera el máximo admitido.');
        const previous=existing?.attachment;
        const removeAttachment=income&&input.removeAttachment;
        const attachment=file?{id:receiptId,name,mime:file.mimetype}:removeAttachment?null:previous??null;
        const historicalExpense=existing?.type==='expense'?existing:undefined;
        const item:Transaction={id:transactionId,type:input.type,date:input.date,time:existing?.time??localTime(),
          amount,categoryId:input.categoryId,description,unitPrice,notes:input.notes??'',attachment,
          paymentId:(income?input.paymentId:historicalExpense?.paymentId)??null,
          productId:(income?input.productId:historicalExpense?.productId)??null,
          quantity:(income?input.quantity:historicalExpense?.quantity)??null};
        if (existing) Object.assign(existing,item);
        else state.transactions.unshift(item);
        return previous && (file||removeAttachment) ? transactionId+'/'+previous.id : null;
      });
      else old=unwrap(await this.db!.admin(token).rpc('save_transaction',{p_id:transactionId,p_create:!id,p_doc:input,p_receipt:file?{id:receiptId,name,mime:file.mimetype,path}:null})).old_path;
    } catch(error) {
      if (error instanceof BadRequestException || error instanceof ConflictException || error instanceof NotFoundException) await this.discard('receipts',path);
      throw error;
    }
    await this.discard('receipts',old);
    return {id:transactionId};
  }
  async removeTransaction(token:string,id:string) {
    const old=this.demo ? this.demo.edit(state=>{
      const entry=find(state.transactions.find(t=>t.id===id));
      state.transactions=state.transactions.filter(t=>t.id!==id);
      return entry.attachment ? id+'/'+entry.attachment.id : null;
    }) : unwrap(await this.db!.admin(token).rpc('delete_transaction',{p_id:id})).old_path;
    await this.discard('receipts',old);
  }
  async receipt(token:string,id:string) {
    if (this.demo) {
      const item=find(this.demo.current.transactions.find(t=>t.attachment?.id===id));
      return {mime:item.attachment!.mime,buffer:await this.read('receipts',item.id+'/'+id)};
    }
    const row=unwrap(await this.db!.admin(token).from('transaction_attachments').select('object_path,mime_type').eq('id',id).single().overrideTypes<{object_path:string;mime_type:string},{merge:false}>());
    return {mime:row.mime_type,buffer:await this.read('receipts',row.object_path)};
  }
  private async stats(token:string,from:string,to:string):Promise<StatsRow[]> {
    if (this.demo) return filterDemo(this.demo.current.transactions,{from,to}).map(t=>({date:t.date,type:t.type,categoryId:t.categoryId,paymentId:t.paymentId,amount:t.amount,count:1}));
    const rows:StatsRow[]=[];
    const batch=500;
    for(let offset=0;;offset+=batch) {
      const result=unwrap(await this.db!.admin(token).rpc('financial_stats',{p_from:from,p_to:to}).range(offset,offset+batch-1)) as StatsRow[];
      rows.push(...result.map(row=>({...row,amount:Number(row.amount),count:Number(row.count)})));
      if (result.length<batch) return rows;
    }
  }
  async dashboard(token:string,from:string,to:string) {
    const previous=priorPeriod(from,to);
    const [current,prior,latest,options]=await Promise.all([
      this.stats(token,from,to),this.stats(token,previous.from,previous.to),
      this.page(token,{from,to},0,6),this.taxonomy(token),
    ]);
    return summarize(current,options.categories,options.methods,latest.items,from,to,totals(prior).income);
  }
  async report(token:string,filters:TransactionFilters,format:'xlsx'|'pdf') {
    const taxonomy=await this.taxonomy(token);
    const items:Transaction[]=[];
    const batch=500;
    for(let skip=0;;skip+=batch) {
      const result=await this.page(token,filters,skip,batch);
      items.push(...result.items);
      if (items.length>=result.total || !result.items.length) break;
    }
    return makeReport(items,taxonomy.categories,taxonomy.methods,format);
  }
}
