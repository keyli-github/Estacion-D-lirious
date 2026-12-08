'use client';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronLeft, ChevronRight, Download, FileText, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { localDate, localTime, money, transactionSchema, type TransactionInput } from '@estacion/shared';
import type { Category, PaymentMethod, Transaction, TransactionPage, TransactionType } from '@estacion/types';
import { Confirm, Dialog, Empty, Failure, Field, Loading, PageHeading, download, errorMessage, request, sendForm, useQuery, useToast } from './ui';
type Options={categories:Category[];methods:PaymentMethod[];products:{id:string;name:string}[]};
const defaults={from:'',to:'',search:'',categoryId:'',paymentId:''};
function TransactionForm({item,options,done,close}:{item?:Transaction;options:Options;done:()=>void;close:()=>void}) {
  const [file,setFile]=useState<File>();
  const [error,setError]=useState('');
  const {register,handleSubmit,control,setValue,formState:{errors,isSubmitting}}=useForm<TransactionInput>({
    resolver:zodResolver(transactionSchema),defaultValues:item ? {
      type:item.type,date:item.date,time:item.time,amount:item.amount,categoryId:item.categoryId,description:item.description,
      paymentId:item.paymentId,productId:item.productId,quantity:item.quantity,notes:item.notes,removeAttachment:false,
    } : {type:'income',date:localDate(),time:localTime(),categoryId:'',description:'',paymentId:'',productId:null,quantity:null,notes:'',removeAttachment:false},
  });
  const type=useWatch({control,name:'type'});
  const typeField=register('type');
  async function save(input:TransactionInput) {
    if(file&&file.size>4*1024*1024){setError('El comprobante supera el límite de 4 MB.');return;}
    setError('');
    try {await sendForm(item?'transactions/'+item.id:'transactions',item?'PUT':'POST',input,file);done();}
    catch(error){setError(errorMessage(error));}
  }
  return <Dialog title={item?'Editar movimiento':'Nuevo movimiento'} close={close} busy={isSubmitting}>
    <form className="dialog-form" onSubmit={handleSubmit(save)}>
      <div className="form-grid">
        <Field label="Tipo de movimiento"><select {...typeField} onChange={event=>{void typeField.onChange(event);setValue('categoryId','');}}><option value="income">Ingreso</option><option value="expense">Gasto</option></select></Field>
        <Field label="Monto (S/)" error={errors.amount?.message}><input type="number" min=".01" step=".01" placeholder="0.00" required {...register('amount',{valueAsNumber:true})}/></Field>
        <Field label="Fecha" error={errors.date?.message}><input type="date" required {...register('date')}/></Field>
        <Field label="Hora (Lima)" error={errors.time?.message}><input type="time" required {...register('time')}/></Field>
        <Field label="Categoría" error={errors.categoryId?.message}><select required {...register('categoryId')}><option value="">Selecciona</option>{options.categories.filter(c=>c.type===type).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Método de pago" error={errors.paymentId?.message}><select required {...register('paymentId')}><option value="">Selecciona</option>{options.methods.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
        <Field label="Descripción" wide error={errors.description?.message}><input maxLength={250} required {...register('description')}/></Field>
        <Field label="Ramo relacionado"><select {...register('productId',{setValueAs:(value:unknown)=>value||null})}><option value="">Sin ramo relacionado</option>{options.products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <Field label="Cantidad" error={errors.quantity?.message}><input type="number" min="1" max="999999" step="1" {...register('quantity',{setValueAs:(value:unknown)=>value===''?null:Number(value)})}/></Field>
        <Field label="Comprobante (JPG, PNG, WebP o PDF)" wide><input className="file-input" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={event=>setFile(event.target.files?.[0])}/></Field>
        {item?.attachment&&<label className="checkbox-label field-wide"><input type="checkbox" {...register('removeAttachment')}/>Quitar comprobante actual</label>}
        <Field label="Observaciones" wide error={errors.notes?.message}><textarea rows={3} maxLength={1500} {...register('notes')}/></Field>
      </div>
      {type==='income'&&<p className="admin-note">Registra solo lo recibido, tanto para el adelanto del 50 % como para el saldo posterior.</p>}
      {error&&<p className="admin-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="a-button" disabled={isSubmitting} onClick={close}>Cancelar</button><button className="a-button primary" disabled={isSubmitting}>{isSubmitting?'Guardando…':'Guardar movimiento'}</button></div>
    </form>
  </Dialog>;
}
export function TransactionsPage() {
  const [filters,setFilters]=useState(defaults);
  const [page,setPage]=useState(1);
  const [editor,setEditor]=useState<Transaction|null>();
  const [deleting,setDeleting]=useState<Transaction>();
  const [busy,setBusy]=useState(false);
  const [exporting,setExporting]=useState(false);
  const notify=useToast();
  const query=new URLSearchParams(Object.entries(filters).filter(([,value])=>value));
  const queryString=query.toString();
  query.set('page',String(page));
  const invalid=!!filters.from&&!!filters.to&&filters.from>filters.to;
  const listing=useQuery<TransactionPage>('transactions?'+(invalid?'page=1':query.toString()));
  const options=useQuery<Options>('options');
  const categories=new Map(options.data?.categories.map(c=>[c.id,c.name]));
  const methods=new Map(options.data?.methods.map(m=>[m.id,m.name]));
  const pages=Math.max(1,Math.ceil((listing.data?.total??0)/(listing.data?.pageSize??12)));
  function setFilter(name:keyof typeof defaults,value:string){setPage(1);setFilters(current=>({...current,[name]:value}));}
  function changed() {
    listing.refresh();
    localStorage.setItem('estacion-finanzas',String(Date.now()));
  }
  async function eliminate() {
    if(!deleting)return;
    setBusy(true);
    try {
      await request('transactions/'+deleting.id,{method:'DELETE'});
      if(page>1&&listing.data?.items.length===1)setPage(page-1);
      changed();setDeleting(undefined);notify('Movimiento eliminado.');
    } catch(error){notify(errorMessage(error),true);}
    finally{setBusy(false);}
  }
  async function exportReport(format:'xlsx'|'pdf'){
    setExporting(true);
    try{await download('transactions/export/'+format+'?'+queryString,'movimientos.'+format);notify('Reporte descargado.');}
    catch(error){notify(errorMessage(error),true);}
    finally{setExporting(false);}
  }
  return <>
    <PageHeading title="Ingresos y gastos" subtitle="Registra y consulta los movimientos de tu negocio.">
      <button type="button" className="a-button primary" disabled={!options.data} onClick={()=>setEditor(null)}><Plus size={17}/>Nuevo movimiento</button>
    </PageHeading>
    <section className="panel daily-summary" aria-label="Resumen del día">
      <h2>Resumen de hoy</h2><div><span>Ingresos</span><strong className="positive">{listing.data?money(listing.data.today.income):'—'}</strong></div>
      <div><span>Gastos</span><strong className="negative">{listing.data?money(listing.data.today.expense):'—'}</strong></div><div><span>Saldo neto</span><strong>{listing.data?money(listing.data.today.net):'—'}</strong></div>
    </section>
    <section className="panel data-panel">
      <div className="panel-header"><h2>Movimientos</h2><div className="button-group">
        <button type="button" className="a-button" disabled={exporting||invalid} onClick={()=>void exportReport('xlsx')}><Download size={15}/>Excel</button>
        <button type="button" className="a-button" disabled={exporting||invalid} onClick={()=>void exportReport('pdf')}><Download size={15}/>PDF</button>
      </div></div>
      <div className="table-filters">
        <label className="search-input"><Search size={17}/><input aria-label="Buscar por descripción" value={filters.search} maxLength={150} placeholder="Buscar por descripción" onChange={event=>setFilter('search',event.target.value)}/></label>
        <label><span>Desde</span><input type="date" aria-label="Desde" value={filters.from} onChange={event=>setFilter('from',event.target.value)}/></label>
        <label><span>Hasta</span><input type="date" aria-label="Hasta" value={filters.to} onChange={event=>setFilter('to',event.target.value)}/></label>
        <label><span>Categoría</span><select aria-label="Filtrar por categoría" value={filters.categoryId} onChange={event=>setFilter('categoryId',event.target.value)}><option value="">Todas</option>{options.data?.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label><span>Método de pago</span><select aria-label="Filtrar por método de pago" value={filters.paymentId} onChange={event=>setFilter('paymentId',event.target.value)}><option value="">Todos</option>{options.data?.methods.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        {Object.values(filters).some(Boolean)&&<button type="button" className="a-button" onClick={()=>{setFilters(defaults);setPage(1);}}>Limpiar</button>}
      </div>
      {options.error&&<Failure message={options.error} retry={options.refresh}/>}
      {invalid?<Failure message="La fecha inicial debe ser anterior o igual a la fecha final."/>:listing.loading?<Loading/>:listing.error?<Failure message={listing.error} retry={listing.refresh}/>:listing.data?.items.length?
        <div className="table-scroll"><table className="movement-table"><thead><tr><th>Fecha</th><th>Descripción</th><th>Tipo</th><th>Categoría</th><th>Método</th><th className="right">Importe</th><th className="right">Acciones</th></tr></thead><tbody>
          {listing.data.items.map(item=><MovementRow key={item.id} item={item} category={categories.get(item.categoryId)} method={methods.get(item.paymentId)} edit={()=>setEditor(item)} remove={()=>setDeleting(item)}/>)}
        </tbody></table></div>:<Empty>No se encontraron movimientos.</Empty>}
      {listing.data&&!invalid&&<div className="pagination"><span>{listing.data.total} {listing.data.total===1?'movimiento':'movimientos'}</span><div><button type="button" className="icon-button" aria-label="Página anterior" disabled={page<=1} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={18}/></button><span>{page} / {pages}</span><button type="button" className="icon-button" aria-label="Página siguiente" disabled={page>=pages} onClick={()=>setPage(p=>p+1)}><ChevronRight size={18}/></button></div></div>}
    </section>
    {editor!==undefined&&options.data&&<TransactionForm item={editor??undefined} options={options.data} close={()=>setEditor(undefined)} done={()=>{changed();notify(editor?'Movimiento actualizado.':'Movimiento registrado.');setEditor(undefined);}}/>}
    {deleting&&<Confirm title="Eliminar movimiento" description={'Se eliminará «'+deleting.description+'» y su comprobante adjunto.'} close={()=>setDeleting(undefined)} run={()=>void eliminate()} busy={busy}/>}
  </>;
}
function MovementRow({item,category,method,edit,remove}:{item:Transaction;category?:string;method?:string;edit:()=>void;remove:()=>void}) {
  const kind=(type:TransactionType)=>type==='income'?'Ingreso':'Gasto';
  return <tr><td>{item.date}<small className="table-subtext">{item.time}</small></td><td className="strong">{item.description}</td><td><span className={'pill '+item.type}>{kind(item.type)}</span></td><td>{category||'—'}</td><td>{method||'—'}</td><td className={'right strong '+(item.type==='income'?'positive':'negative')}>{money(item.amount)}</td>
    <td><div className="row-actions">
      {item.attachment&&<a className="icon-button" href={'/service/receipts/'+item.attachment.id} target="_blank" rel="noopener noreferrer" aria-label={'Ver comprobante '+item.attachment.name} title="Ver comprobante"><FileText size={18}/></a>}
      <button type="button" className="icon-button" onClick={edit} aria-label={'Editar '+item.description} title="Editar"><Pencil size={16}/></button>
      <button type="button" className="icon-button destructive" onClick={remove} aria-label={'Eliminar '+item.description} title="Eliminar"><Trash2 size={16}/></button>
    </div></td></tr>;
}
