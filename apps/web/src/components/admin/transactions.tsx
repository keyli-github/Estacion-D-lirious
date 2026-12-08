'use client';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronLeft, ChevronRight, Download, FileText, Minus, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { bouquetSalesCategory, localDate, maxAmount, money, saleTotal, transactionSchema, type TransactionInput } from '@estacion/shared';
import type { Category, PaymentMethod, Transaction, TransactionPage, TransactionType } from '@estacion/types';
import { Confirm, Dialog, Empty, Failure, Field, Loading, PageHeading, download, errorMessage, request, sendForm, useQuery, useToast } from './ui';
type Options={categories:Category[];methods:PaymentMethod[];products:{id:string;name:string;price:number}[]};
type MovementEditor={type:TransactionType;item?:Transaction};
const defaults={from:'',to:'',search:'',categoryId:'',paymentId:''};
const optionalNumber=(value:unknown)=>value===''||value===null||value===undefined?null:Number(value);
function TransactionForm({editor,options,refreshOptions,done,close}:{editor:MovementEditor;options:Options;refreshOptions:()=>void;done:()=>void;close:()=>void}) {
  const {type:initialType,item}=editor;
  const saleCategory=options.categories.find(c=>c.type==='income'&&c.name===bouquetSalesCategory)?.id;
  const initialCategory=item?.categoryId??(initialType==='income'?saleCategory??'':'');
  const initialPricing=initialType==='income'&&initialCategory===saleCategory&&(!item||(item.unitPrice!==null&&item.productId))?'catalog':'manual';
  const [file,setFile]=useState<File>();
  const [error,setError]=useState('');
  const {register,handleSubmit,control,setValue,clearErrors,formState:{errors,isSubmitting}}=useForm<TransactionInput>({
    resolver:zodResolver(transactionSchema),defaultValues:{
      type:initialType,date:item?.date??localDate(),amount:initialPricing==='catalog'?null:item?.amount??null,
      categoryId:initialCategory,description:item?.description??'',paymentId:item?.paymentId??null,
      productId:item?.productId??null,quantity:item?.quantity??(initialPricing==='catalog'?1:null),
      notes:item?.notes??'',pricing:initialPricing,removeAttachment:false,
    },
  });
  const [type,categoryId,pricing,productId,quantity]=useWatch({control,name:['type','categoryId','pricing','productId','quantity']});
  const income=type==='income';
  const isSale=income&&categoryId===saleCategory;
  const categoryName=options.categories.find(category=>category.id===categoryId)?.name;
  const partialPayment=income&&(categoryName==='Adelantos'||categoryName==='Saldos cobrados');
  const catalogPrice=isSale&&pricing==='catalog';
  const product=options.products.find(entry=>entry.id===productId);
  const unitPrice=product?(item?.productId===product.id?item.unitPrice??product.price:product.price):undefined;
  const total=unitPrice!==undefined&&quantity&&Number.isInteger(quantity)&&quantity>0?saleTotal(unitPrice,quantity):undefined;
  const typeField=register('type');
  const categoryField=register('categoryId');
  const bouquetField=register('productId',{setValueAs:(value:unknown)=>value||null});

  function chooseCategory(next:string,nextType:TransactionType) {
    const automatic=nextType==='income'&&next===saleCategory;
    setValue('pricing',automatic?'catalog':'manual');
    setValue('productId',null);
    setValue('quantity',automatic?1:null);
    if(automatic)setValue('amount',null);
    clearErrors(['categoryId','amount','description','productId','quantity']);
  }
  async function save(input:TransactionInput) {
    if(file&&file.size>4*1024*1024){setError('El comprobante supera el límite de 4 MB.');return;}
    if(catalogPrice&&total!==undefined&&total>maxAmount){setError('El importe supera el máximo admitido.');return;}
    setError('');
    try {
      const details=income?input:{...input,paymentId:null,productId:null,quantity:null,removeAttachment:false};
      await sendForm(item?'transactions/'+item.id:'transactions',item?'PUT':'POST',{
        ...details,expectedUnitPrice:catalogPrice?unitPrice:undefined,
      },income?file:undefined);
      done();
    }catch(error){
      if(catalogPrice)refreshOptions();
      setError(errorMessage(error));
    }
  }
  const title=item?'Editar '+(income?'ingreso':'gasto'):income?'Nuevo ingreso':'Nuevo gasto';
  return <Dialog title={title} close={close} busy={isSubmitting}>
    <form className="dialog-form" onSubmit={handleSubmit(save)}>
      <div className="form-grid">
        {item&&<Field label="Tipo de movimiento" wide><select {...typeField} onChange={event=>{
          void typeField.onChange(event);
          const nextType=event.target.value as TransactionType;
          const nextCategory=nextType==='income'?saleCategory??'':'';
          setValue('categoryId',nextCategory);chooseCategory(nextCategory,nextType);
          setValue('paymentId',null);setValue('removeAttachment',false);setFile(undefined);
        }}><option value="income">Ingreso</option><option value="expense">Gasto</option></select></Field>}
        <Field label="Fecha" error={errors.date?.message}><input type="date" required {...register('date')}/></Field>
        <Field label="Categoría" error={errors.categoryId?.message}><select required {...categoryField} onChange={event=>{
          void categoryField.onChange(event);chooseCategory(event.target.value,type);
        }}><option value="">Selecciona</option>{options.categories.filter(c=>c.type===type).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        {isSale&&<div className="sale-details field-wide">
          <div className="form-grid">
            <Field label="Ramo vendido" error={errors.productId?.message}><select required={catalogPrice} {...bouquetField} onChange={event=>{
              void bouquetField.onChange(event);
              setValue('quantity',event.target.value?(quantity??1):null);
            }}><option value="">{catalogPrice?'Selecciona un ramo':'Sin ramo del catálogo'}</option>{options.products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
            {(catalogPrice||product)&&<Field label="Cantidad vendida" error={errors.quantity?.message}><input type="number" min="1" max="999999" step="1" required={catalogPrice} {...register('quantity',{setValueAs:optionalNumber})}/></Field>}
          </div>
          {catalogPrice&&<div className="sale-total"><span>{unitPrice===undefined?'Precio del catálogo':money(unitPrice)+' por ramo'}</span><div><span>Total de la venta</span><output aria-label="Total de la venta">{total===undefined?'—':money(total)}</output></div></div>}
          <label className="checkbox-label"><input type="checkbox" checked={!catalogPrice} onChange={event=>{
            setValue('pricing',event.target.checked?'manual':'catalog');setValue('amount',event.target.checked?total??null:null);
            if(!event.target.checked)setValue('quantity',quantity??1);
            clearErrors(['amount','productId','quantity']);
          }}/>Ingresar el importe manualmente</label>
        </div>}
        {!catalogPrice&&<Field label={income?'Monto recibido (S/)':'Monto del gasto (S/)'} error={errors.amount?.message} wide={!income}><input type="number" min=".01" max={maxAmount} step=".01" placeholder="0.00" required {...register('amount',{setValueAs:optionalNumber})}/></Field>}
        {income&&<Field label="Método de pago" error={errors.paymentId?.message} wide={catalogPrice}><select required {...register('paymentId',{setValueAs:(value:unknown)=>value||null})}><option value="">Selecciona</option>{options.methods.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>}
        <Field label={catalogPrice?'Descripción (opcional)':'Descripción'} wide error={errors.description?.message}><input maxLength={250} required={!catalogPrice} placeholder={catalogPrice&&product?'Venta de '+product.name:undefined} {...register('description')}/></Field>
        {income&&<Field label="Comprobante (opcional)" wide><input className="file-input" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={event=>setFile(event.target.files?.[0])}/></Field>}
        {income&&item?.attachment&&<label className="checkbox-label field-wide"><input type="checkbox" {...register('removeAttachment')}/>Quitar comprobante actual</label>}
        <Field label="Observaciones (opcional)" wide error={errors.notes?.message}><textarea rows={2} maxLength={1500} {...register('notes')}/></Field>
      </div>
      {partialPayment&&<p className="admin-note">Registra únicamente el importe recibido en este pago.</p>}
      {error&&<p className="admin-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="a-button" disabled={isSubmitting} onClick={close}>Cancelar</button><button className="a-button primary" disabled={isSubmitting}>{isSubmitting?'Guardando…':'Guardar movimiento'}</button></div>
    </form>
  </Dialog>;
}
export function TransactionsPage() {
  const [filters,setFilters]=useState(defaults);
  const [page,setPage]=useState(1);
  const [editor,setEditor]=useState<MovementEditor>();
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
    try {localStorage.setItem('estacion-finanzas',String(Date.now()));} catch { /* The current list still updates. */ }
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
      <button type="button" className="a-button primary" disabled={!options.data} onClick={()=>setEditor({type:'income'})}><Plus size={17}/>Nuevo ingreso</button>
      <button type="button" className="a-button" disabled={!options.data} onClick={()=>setEditor({type:'expense'})}><Minus size={17}/>Nuevo gasto</button>
    </PageHeading>
    <section className="panel daily-summary" aria-label="Resumen del día">
      <h2>Resumen de hoy</h2><div><span>Ingresos</span><strong className="positive">{listing.data?money(listing.data.today.income):'—'}</strong></div>
      <div><span>Gastos</span><strong className="negative">{listing.data?money(listing.data.today.expense):'—'}</strong></div><div><span>Saldo neto</span><strong>{listing.data?money(listing.data.today.net):'—'}</strong></div>
    </section>
    <section className="panel data-panel" aria-busy={listing.refreshing}>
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
          {listing.data.items.map(item=><MovementRow key={item.id} item={item} category={categories.get(item.categoryId)} method={item.paymentId?methods.get(item.paymentId):undefined} edit={()=>setEditor({type:item.type,item})} remove={()=>setDeleting(item)}/>)}
        </tbody></table></div>:<Empty>No se encontraron movimientos.</Empty>}
      {listing.data&&!invalid&&<div className="pagination"><span>{listing.data.total} {listing.data.total===1?'movimiento':'movimientos'}</span><div><button type="button" className="icon-button" aria-label="Página anterior" disabled={page<=1} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={18}/></button><span>{page} / {pages}</span><button type="button" className="icon-button" aria-label="Página siguiente" disabled={page>=pages} onClick={()=>setPage(p=>p+1)}><ChevronRight size={18}/></button></div></div>}
    </section>
    {editor&&options.data&&<TransactionForm editor={editor} options={options.data} refreshOptions={options.refresh} close={()=>setEditor(undefined)} done={()=>{changed();notify(editor.item?'Movimiento actualizado.':'Movimiento registrado.');setEditor(undefined);}}/>}
    {deleting&&<Confirm title="Eliminar movimiento" description={'Se eliminará «'+deleting.description+'»'+(deleting.attachment?' y su comprobante adjunto.':'.')} close={()=>setDeleting(undefined)} run={()=>void eliminate()} busy={busy}/>}
  </>;
}
function MovementRow({item,category,method,edit,remove}:{item:Transaction;category?:string;method?:string;edit:()=>void;remove:()=>void}) {
  const kind=(type:TransactionType)=>type==='income'?'Ingreso':'Gasto';
  return <tr><td>{item.date}</td><td className="strong">{item.description}</td><td><span className={'pill '+item.type}>{kind(item.type)}</span></td><td>{category||'—'}</td><td>{method||'—'}</td><td className={'right strong '+(item.type==='income'?'positive':'negative')}>{money(item.amount)}</td>
    <td><div className="row-actions">
      {item.attachment&&<a className="icon-button" href={'/service/receipts/'+item.attachment.id} target="_blank" rel="noopener noreferrer" aria-label={'Ver comprobante '+item.attachment.name} title="Ver comprobante"><FileText size={18}/></a>}
      <button type="button" className="icon-button" onClick={edit} aria-label={'Editar '+item.description} title="Editar"><Pencil size={16}/></button>
      <button type="button" className="icon-button destructive" onClick={remove} aria-label={'Eliminar '+item.description} title="Eliminar"><Trash2 size={16}/></button>
    </div></td></tr>;
}
