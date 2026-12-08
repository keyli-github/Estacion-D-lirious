import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import type { BusinessSettings, Category, PaymentMethod, Product, Transaction } from '@estacion/types';
import { brand, categoryNames, defaultSettings, demoProducts, localDate, methodNames, offsetDate } from '@estacion/shared';

export interface DemoState {
  products: Product[];
  settings: BusinessSettings;
  transactions: Transaction[];
}
const directory = process.env.DEMO_DATA_DIR || '.demo';
const uid = (group: number, index: number) => group.toString().padStart(8,'0') + '-0000-4000-8000-' + (index + 1).toString().padStart(12,'0');
export const demoCategories: Category[] = [
  ...categoryNames.income.map((name,index) => ({id:uid(1,index), name, type:'income' as const})),
  ...categoryNames.expense.map((name,index) => ({id:uid(2,index), name, type:'expense' as const})),
];
export const demoMethods: PaymentMethod[] = methodNames.map((name,index) => ({id:uid(3,index), name}));
function initialState(): DemoState {
  const products = demoProducts.map((entry,index) => ({
    id:uid(4,index),name:entry.name,price:entry.price,stock:null,imagePath:'fixture/'+entry.key+'.webp',imageUrl:'/media/products/'+uid(4,index),published:true,sortOrder:index,
  }));
  const examples: [number,number,number,number,string][] = [
    [0,0,1,85,'Venta de Kioto en flor'],[0,5,0,32.50,'Compra de cintas de satén'],
    [1,2,2,55,'Adelanto para un pedido'],[2,6,1,46,'Flores y materiales'],
    [3,0,3,120,'Venta de Delirios de medianoche'],[4,8,0,28,'Cajas de regalo'],
    [6,1,1,165,'Ramo personalizado'],[8,3,2,55,'Saldo de un pedido'],
    [10,12,3,18,'Entrega en Trujillo'],[16,0,1,100,'Venta de Andén 11:11'],
    [33,0,1,95,'Venta de Lima al atardecer'],
  ];
  return {products, settings:{...defaultSettings,whatsapp:'51900000000'}, transactions:examples.map(([offset,category,method,amount,description],index)=>({
    id:uid(5,index), date:offsetDate(localDate(),-offset), time:'12:30', amount,
    type:demoCategories[category].type, categoryId:demoCategories[category].id, paymentId:demoMethods[method].id,
    description, productId:null, quantity:null, unitPrice:null, notes:'',attachment:null,
  }))};
}
export class DemoStore {
  private readonly file = join(directory,'state.json');
  private state: DemoState;
  private readonly sessions = new Map<string,number>();
  constructor() {
    mkdirSync(directory,{recursive:true});
    this.state = existsSync(this.file) ? JSON.parse(readFileSync(this.file,'utf8')) as DemoState : initialState();
    this.state.settings.tiktok ??= '';
    this.state.settings.whatsappMessage=this.state.settings.whatsappMessage.replace(/Estaci[oó]n D['’]delirious/gi,brand);
    for(const movement of this.state.transactions)movement.unitPrice ??= null;
    if (!existsSync(this.file)) this.edit(()=>undefined);
  }
  get current() { return this.state; }
  edit<T>(update: (state: DemoState)=>T) {
    const next = structuredClone(this.state);
    const result = update(next);
    const tmp = this.file + '.tmp';
    writeFileSync(tmp,JSON.stringify(next,null,2));
    renameSync(tmp,this.file);
    this.state = next;
    return result;
  }
  login() {
    const now = Date.now();
    for (const [token, expires] of this.sessions) if (expires < now) this.sessions.delete(token);
    const token = randomUUID();
    this.sessions.set(token,now + 8 * 60 * 60 * 1000);
    return token;
  }
  authenticated(token:string) { return (this.sessions.get(token) ?? 0) > Date.now(); }
  logout(token:string) { this.sessions.delete(token); }
  private mediaPath(key:string) { return join(directory,createHash('sha256').update(key).digest('hex')); }
  put(key:string, buffer:Buffer) { writeFileSync(this.mediaPath(key),buffer); }
  get(key:string) {
    if(key.startsWith('fixture/') || key.startsWith('/images/')) return readFileSync(resolve(__dirname,'../../../supabase/seed-assets',basename(key)));
    return readFileSync(this.mediaPath(key));
  }
  remove(key:string) {
    const path = this.mediaPath(key);
    if (existsSync(path)) unlinkSync(path);
  }
}
