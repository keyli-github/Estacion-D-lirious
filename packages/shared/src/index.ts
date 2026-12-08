import { z } from 'zod';
import type { BusinessSettings, Dashboard, Category, PaymentMethod, Totals, Transaction } from '@estacion/types';

export const brand = 'Estación D’delirious';
export const withCurrentBrand = (message: string) => message.replace(/\bEstaci[oó]n D['’](?:de)?lirious\b/gi, brand);
export const timezone = 'America/Lima';
export const currency = 'PEN';
export const pageSize = 12;
export const id = z.uuid();
const url = (domain: string) => z.string().trim().max(300).refine(value => {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password && (parsed.hostname === domain || parsed.hostname.endsWith('.' + domain));
  } catch { return false; }
}, 'Ingresa un enlace HTTPS válido.');
export const maxAmount = 9999999999.99;
const amount = z.number().positive('Ingresa un importe mayor a cero.').max(maxAmount).refine(n => Math.abs(n - Math.round(n * 100) / 100) < 0.000000001, 'Usa hasta dos decimales.');
export const settingsSchema = z.object({
  phone: z.string().trim().max(30).refine(v => !v || (/^\+?[\d ()-]+$/.test(v) && /^\d{6,15}$/.test(v.replace(/\D/g, ''))), 'Ingresa de 6 a 15 dígitos.'),
  whatsapp: z.string().trim().max(25).refine(v => !v || /^\+?[1-9]\d{7,14}$/.test(v), 'Ingresa el código de país y el número, sin espacios.'),
  instagram: url('instagram.com'), tiktok: url('tiktok.com'),
  city: z.string().trim().min(2, 'Ingresa la ciudad.').max(100),
  address: z.string().trim().max(200),
  whatsappMessage: z.string().trim().min(3, 'Ingresa un mensaje.').max(800),
});
export const productSchema = z.object({
  name: z.string().trim().min(2, 'Ingresa el nombre del ramo.').max(100),
  price: amount,
  stock: z.number().int('El stock se mide en unidades enteras.').min(0,'El stock no puede ser negativo.').max(999999).nullable().optional(),
  published: z.boolean(),
});
export const transactionSchema = z.object({
  type: z.enum(['income', 'expense']),
  date: z.iso.date(),
  amount: amount.nullable().optional(),
  categoryId: id,
  description: z.string().trim().max(250).optional(),
  paymentId: id.nullable().optional(),
  productId: id.nullable().optional(),
  quantity: z.number().int().positive().max(999999).nullable().optional(),
  notes: z.string().trim().max(1500).optional(),
  pricing: z.enum(['catalog','manual']).optional(),
  expectedUnitPrice: amount.optional(),
  removeAttachment: z.boolean().optional(),
}).superRefine((input,ctx)=>{
  const catalog=input.type==='income'&&input.pricing==='catalog';
  const description=input.description??'';
  if(input.type==='income'&&!input.paymentId)ctx.addIssue({code:'custom',path:['paymentId'],message:'Selecciona un método de pago.'});
  if(catalog){
    if(!input.productId)ctx.addIssue({code:'custom',path:['productId'],message:'Selecciona el ramo vendido.'});
    if(!input.quantity)ctx.addIssue({code:'custom',path:['quantity'],message:'Ingresa la cantidad vendida.'});
  }else{
    if(input.pricing==='catalog')ctx.addIssue({code:'custom',path:['pricing'],message:'Ingresa el importe del gasto.'});
    if(input.amount==null)ctx.addIssue({code:'custom',path:['amount'],message:'Ingresa un importe mayor a cero.'});
    if(description.length<2)ctx.addIssue({code:'custom',path:['description'],message:'Ingresa una descripción.'});
  }
  if(catalog&&description.length===1)ctx.addIssue({code:'custom',path:['description'],message:'Ingresa al menos dos caracteres.'});
});
export const bouquetSalesCategory = 'Venta de ramos';
export function saleTotal(unitPrice:number,quantity:number) {
  return Math.round(unitPrice*100)*quantity/100;
}
export type ProductInput = z.infer<typeof productSchema>;
export type TransactionInput = z.infer<typeof transactionSchema>;
export const filtersSchema = z.object({
  from: z.iso.date().optional(), to: z.iso.date().optional(),
  search: z.string().trim().max(150).optional(), categoryId: id.optional(), paymentId: id.optional(),
  page: z.coerce.number().int().positive().max(100000).default(1),
}).refine(data => !data.from || !data.to || data.from <= data.to, 'Rango inválido.');
export const rangeSchema = z.object({ from: z.iso.date(), to: z.iso.date() }).refine(data => {
  const days = daysBetween(data.from, data.to);
  return days >= 0 && days <= 1095;
}, 'Selecciona un rango de hasta tres años.');
export const demoProducts = [
  { key: 'kioto', name: 'Kioto en flor', price: 85 },
  { key: 'paris', name: 'Último tren a París', price: 110 },
  { key: 'lima', name: 'Lima al atardecer', price: 95 },
  { key: 'abril', name: 'Cartas de abril', price: 90 },
  { key: 'medianoche', name: 'Delirios de medianoche', price: 120 },
  { key: 'anden', name: 'Andén 11:11', price: 100 },
];
export const defaultSettings: BusinessSettings = {
  phone: '', whatsapp: '', instagram: '', tiktok: '', city: 'Trujillo', address: '',
  whatsappMessage: `¡Hola, ${brand}! Quisiera consultar por un ramo y las opciones de entrega.`,
};
export const categoryNames = {
  income: ['Venta de ramos','Pedidos personalizados','Adelantos','Saldos cobrados','Otros ingresos'],
  expense: ['Cintas de satén','Flores y materiales','Envoltorios','Cajas','Herramientas','Publicidad','Transporte','Delivery','Servicios','Otros gastos'],
};
export const methodNames = ['Efectivo','Yape','Plin','Transferencia bancaria','Otros'];
const moneyFormat = new Intl.NumberFormat('es-PE', { style: 'currency', currency });
export const money = (n: number) => moneyFormat.format(n);
export const localDate = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year:'numeric', month:'2-digit', day:'2-digit' }).format(date);
export const localTime = (date = new Date()) => new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).format(date);
export function offsetDate(day: string, delta: number) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0,10);
}
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
export function priorPeriod(from:string,to:string) {
  const end=offsetDate(from,-1);
  const sameYear=from.slice(0,4)===to.slice(0,4);
  if (sameYear&&from.endsWith('-01-01')&&to.endsWith('-12-31')) return {from:end.slice(0,4)+'-01-01',to:end};
  const sameMonth=from.slice(0,7)===to.slice(0,7);
  if (sameMonth&&from.endsWith('-01')&&offsetDate(to,1).endsWith('-01')) return {from:end.slice(0,7)+'-01',to:end};
  return {from:offsetDate(end,-daysBetween(from,to)),to:end};
}
export const cents = (n: number) => Math.round(n * 100);
export const emptyTotals: Totals = {income:0, expense:0, net:0, count:0};
export function totals(items: Pick<Transaction,'amount'|'type'>[]): Totals {
  let income = 0, expense = 0;
  for (const item of items) {
    if (item.type === 'income') income += cents(item.amount);
    else expense += cents(item.amount);
  }
  return {income:income/100, expense:expense/100, net:(income-expense)/100, count:items.length};
}
export function summarize(
  buckets: { date: string; type: Transaction['type']; categoryId: string; paymentId: string | null; amount: number; count: number }[],
  categories: Category[], methods: PaymentMethod[], recent: Transaction[], from: string, to: string, priorIncome: number,
): Dashboard {
  const summary = totals(buckets);
  const byDate = new Map<string,{income:number;expense:number}>();
  const byCategory = new Map<string,number>();
  const byMethod = new Map<string,number>();
  for (const entry of buckets) {
    const value = cents(entry.amount);
    const date = byDate.get(entry.date) ?? {income:0,expense:0};
    date[entry.type] += value;
    byDate.set(entry.date, date);
    const map = entry.type === 'income' ? byMethod : byCategory;
    const key = entry.type === 'income' ? entry.paymentId : entry.categoryId;
    if(key)map.set(key,(map.get(key) ?? 0) + value);
  }
  const length = daysBetween(from,to) + 1;
  const step = length <= 45 ? 1 : Math.ceil(length / 30);
  const days: Dashboard['days'] = [];
  let balance = 0;
  for (let i=0; i<length; i+=step) {
    let income = 0, expense = 0;
    for (let j=i;j<Math.min(i+step,length);j++) {
      const entry = byDate.get(offsetDate(from,j));
      income += entry?.income ?? 0; expense += entry?.expense ?? 0;
    }
    balance += income-expense;
    days.push({date:offsetDate(from,i),income:income/100,expense:expense/100,balance:balance/100});
  }
  const distribution = (entries: { id:string;name:string }[], map: Map<string,number>) =>
    entries.filter(item => map.has(item.id)).map(item=>({name:item.name,value:(map.get(item.id) ?? 0)/100})).sort((a,b)=>b.value-a.value);
  return {
    ...summary, count:buckets.reduce((sum, item) => sum + item.count,0),
    average: Math.round(cents(summary.income)/length)/100,
    change: priorIncome === 0 ? (summary.income === 0 ? 0 : null) : ((summary.income-priorIncome)/priorIncome)*100,
    categories: distribution(categories,byCategory), methods:distribution(methods,byMethod), days, recent,
  };
}
export function whatsappHref(number: string, text: string) {
  const digits = number.replace(/^\+/, '');
  return /^[1-9]\d{7,14}$/.test(digits) ? 'https://wa.me/' + digits + '?text=' + encodeURIComponent(text) : undefined;
}
export function productMessage(product: {name: string;price:number}) {
  return '¡Hola, ' + brand + '!\nMe gustaría comenzar mi viaje con este ramo.\n\nRamo: ' + product.name
    + '\nPrecio: ' + money(product.price) + '\n\n¿Podrían indicarme su disponibilidad y las opciones de entrega?';
}
