import { BadRequestException, ConflictException, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';
import { withCurrentBrand } from '@estacion/shared';
import type { BusinessSettings, Product, Transaction, TransactionFilters } from '@estacion/types';

export interface ProductRow { id:string; name:string; price:number; stock:number|null; image_path:string; published:boolean; sort_order:number }
interface SettingsRow { phone:string; whatsapp:string; instagram:string; tiktok:string; city:string; address:string; whatsapp_message:string }
interface ReceiptRow { id:string; file_name:string; mime_type:string; object_path:string }
export interface TransactionRow {
  id:string; type:Transaction['type']; transaction_date:string; transaction_time:string; amount:number;
  category_id:string; description:string; payment_method_id:string|null; product_id:string|null;
  quantity:number|null; unit_price:number|null; notes:string; transaction_attachments:ReceiptRow[]|ReceiptRow|null;
}
export const transactionFields = 'id,type,transaction_date,transaction_time,amount,category_id,description,payment_method_id,product_id,quantity,unit_price,notes,transaction_attachments(id,file_name,mime_type,object_path)';
export const settingsFields = 'phone,whatsapp,instagram,tiktok,city,address,whatsapp_message';
export const catalogPriceChanged = 'El precio del ramo cambió. Revisa el total actualizado y vuelve a guardar.';
export function mapProduct(row:ProductRow):Product {
  return { id:row.id,name:row.name,price:Number(row.price),stock:row.stock,imagePath:row.image_path,imageUrl:'/media/products/'+row.id+'?v='+encodeURIComponent(row.image_path.split('/').at(-1) ?? ''),published:row.published,sortOrder:row.sort_order };
}
export function mapSettings(row:SettingsRow): BusinessSettings {
  return {phone:row.phone,whatsapp:row.whatsapp,instagram:row.instagram,tiktok:row.tiktok,city:row.city,address:row.address,whatsappMessage:withCurrentBrand(row.whatsapp_message)};
}
export function mapTransaction(row:TransactionRow):Transaction {
  const raw = row.transaction_attachments;
  const receipt = Array.isArray(raw) ? raw[0] : raw;
  return {id:row.id,type:row.type,date:row.transaction_date,time:row.transaction_time.slice(0,5),amount:Number(row.amount),categoryId:row.category_id,description:row.description,paymentId:row.payment_method_id,productId:row.product_id,quantity:row.quantity,unitPrice:row.unit_price===null?null:Number(row.unit_price),notes:row.notes,
    attachment:receipt ? {id:receipt.id,name:receipt.file_name,mime:receipt.mime_type} : null};
}
export function unwrap<T>(result:{data:T|null;error:{code?:string;message:string}|null}):NonNullable<T> {
  if (!result.error && result.data !== null && result.data !== undefined) return result.data;
  const error = result.error;
  if (!error || ['PGRST116','P0002'].includes(error.code ?? '')) throw new NotFoundException('No se encontró el registro.');
  if(error.code==='P0001'&&error.message==='catalog_price_changed')throw new ConflictException(catalogPriceChanged);
  if(error.code==='22003')throw new BadRequestException('El importe supera el máximo admitido.');
  if (['23503','23505','23514','40001','P0001'].includes(error.code ?? '')) throw new ConflictException('Los datos cambiaron o contienen una relación inválida. Actualiza e inténtalo de nuevo.');
  throw new InternalServerErrorException('No se pudo completar la operación con Supabase.');
}
export class Database {
  private readonly endpoint: string;
  private readonly anonKey: string;
  readonly publicClient;
  readonly storage;
  constructor() {
    const {SUPABASE_URL,SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY} = process.env;
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) throw new Error('Configura las credenciales de Supabase o activa DEMO_MODE solo en desarrollo.');
    this.endpoint = SUPABASE_URL;
    this.anonKey = SUPABASE_ANON_KEY;
    this.publicClient = this.client(this.anonKey);
    this.storage = this.client(SUPABASE_SERVICE_ROLE_KEY).storage;
  }
  private client(key:string, token?:string) {
    return createClient(this.endpoint,key,{ auth:{persistSession:false,autoRefreshToken:false}, ...(token ? {global:{headers:{Authorization:'Bearer '+token}}} : {}) });
  }
  admin(token:string) { return this.client(this.anonKey,token); }
  getTransactions(token:string, filters:TransactionFilters) {
    let query = this.admin(token).from('financial_transactions').select(transactionFields,{count:'exact'});
    if (filters.from) query = query.gte('transaction_date',filters.from);
    if (filters.to) query = query.lte('transaction_date',filters.to);
    if (filters.categoryId) query = query.eq('category_id',filters.categoryId);
    if (filters.paymentId) query = query.eq('payment_method_id',filters.paymentId);
    if (filters.search) {
      const literal = filters.search.replace(/[\\%_]/g, character => '\\' + character);
      query = query.ilike('description','%' + literal + '%');
    }
    return query.order('transaction_date',{ascending:false}).order('transaction_time',{ascending:false}).order('created_at',{ascending:false}).order('id');
  }
}
