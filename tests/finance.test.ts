import assert from 'node:assert/strict';
import { test } from 'node:test';
import { localDate, localTime, money, priorPeriod, productMessage, settingsSchema, summarize, totals, transactionSchema, whatsappHref } from '@estacion/shared';

test('adelantos y saldos registran solamente el importe recibido',()=>{
  assert.deepEqual(totals([{amount:42.45,type:'income'},{amount:42.55,type:'income'},{amount:12.1,type:'expense'}]),{income:85,expense:12.1,net:72.9,count:3});
});
test('periodo, evolución, distribuciones, recuento y promedio',()=>{
  const data=summarize([
    {date:'2026-12-07',type:'income',categoryId:'adelantos',paymentId:'yape',amount:85,count:2},
    {date:'2026-12-08',type:'expense',categoryId:'cintas',paymentId:'cash',amount:12.10,count:1},
  ],[{id:'cintas',name:'Cintas',type:'expense'}],[{id:'yape',name:'Yape'}],[],'2026-12-07','2026-12-08',50);
  assert.equal(data.count,3);
  assert.equal(data.average,42.50);
  assert.equal(data.change,70);
  assert.equal(data.days[1].balance,72.90);
  assert.deepEqual(data.methods,[{name:'Yape',value:85}]);
  assert.deepEqual(data.categories,[{name:'Cintas',value:12.10}]);
  assert.equal(summarize([],[],[],[],'2026-12-08','2026-12-08',0).change,0);
});
test('el mes o año anterior conserva los periodos del calendario',()=>{
  assert.deepEqual(priorPeriod('2026-03-01','2026-03-31'),{from:'2026-02-01',to:'2026-02-28'});
  assert.deepEqual(priorPeriod('2025-01-01','2025-12-31'),{from:'2024-01-01',to:'2024-12-31'});
  assert.deepEqual(priorPeriod('2026-12-07','2026-12-08'),{from:'2026-12-05',to:'2026-12-06'});
});
test('fecha y hora convertidas a Lima',()=>{
  const utc=new Date('2026-12-08T03:15:00Z');
  assert.equal(localDate(utc),'2026-12-07');
  assert.equal(localTime(utc),'22:15');
});
test('enlace de WhatsApp contiene el nombre y precio exactos una vez decodificado',()=>{
  const product={name:'Kioto en flor',price:85};
  const uri=whatsappHref('+51900000000',productMessage(product));
  assert.ok(uri);
  assert.equal(new URL(uri).host,'wa.me');
  assert.equal(new URL(uri).pathname,'/51900000000');
  assert.ok(new URL(uri).searchParams.get('text')?.includes('Ramo: Kioto en flor\nPrecio: '+money(85)));
  assert.equal(whatsappHref('000','hola'),undefined);
});
test('validación rechaza importes inválidos y enlaces de redes falsos',()=>{
  const id='00000001-0000-4000-8000-000000000001';
  const input={type:'income',date:'2026-12-08',time:'13:00',amount:8.555,categoryId:id,paymentId:id,description:'Ramo',productId:null,quantity:null,notes:''};
  assert.equal(transactionSchema.safeParse(input).success,false);
  assert.equal(transactionSchema.safeParse({...input,amount:8.55}).success,true);
  const settings={phone:'',whatsapp:'+51900000000',instagram:'https://www.instagram.com/estacion',tiktok:'https://www.tiktok.com/@estacion',city:'Trujillo',address:'',whatsappMessage:'Hola, viajero'};
  assert.equal(settingsSchema.safeParse(settings).success,true);
  assert.equal(settingsSchema.safeParse({...settings,tiktok:'https://tiktok.com.example.org'}).success,false);
});
