'use client';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import Image from 'next/image';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { money, productSchema, type ProductInput } from '@estacion/shared';
import type { Product } from '@estacion/types';
import { announceCatalogChange } from '@/lib/catalog-events';
import { Confirm, Dialog, Empty, Failure, Field, Loading, PageHeading, errorMessage, request, sendForm, sendJson, useQuery, useToast } from './ui';

const source=(p:Product)=>p.imageUrl.startsWith('/media/')?'/service'+p.imageUrl:p.imageUrl;
const maxUploadSize=4*1024*1024;

async function preparePhoto(file:File):Promise<File> {
  if(file.size<300*1024||file.size>12*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))return file;
  try {
    const photo=await createImageBitmap(file);
    try {
      const scale=Math.min(1,1600/Math.max(photo.width,photo.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(photo.width*scale));
      canvas.height=Math.max(1,Math.round(photo.height*scale));
      const context=canvas.getContext('2d');
      if(!context)return file;
      context.drawImage(photo,0,0,canvas.width,canvas.height);
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',0.86));
      return blob?.type==='image/webp'&&blob.size<file.size
        ? new File([blob],file.name.replace(/\.[^.]+$/,'')+'.webp',{type:blob.type})
        : file;
    } finally { photo.close(); }
  } catch { return file; }
}

function ProductForm({product,done,close}:{product?:Product;done:(saved:Product)=>void;close:()=>void}) {
  const [file,setFile]=useState<File>();
  const [preview,setPreview]=useState('');
  const [error,setError]=useState('');
  useEffect(()=>()=>{if(preview) URL.revokeObjectURL(preview);},[preview]);
  function selectPhoto(selected?:File) {
    setFile(selected);
    setPreview(selected?URL.createObjectURL(selected):'');
  }
  const {register,handleSubmit,formState:{errors,isSubmitting}}=useForm<ProductInput>({
    resolver:zodResolver(productSchema),
    defaultValues:{name:product?.name??'',price:product?.price,stock:product?.stock??null,published:product?.published??true},
  });
  const display=file?preview:product?source(product):'';
  async function save(input:ProductInput){
    if(!product&&!file){setError('Selecciona una fotografía.');return;}
    setError('');
    try {
      const upload=file?await preparePhoto(file):undefined;
      if(upload&&upload.size>maxUploadSize){setError('La fotografía supera el límite de 4 MB.');return;}
      const response=await sendForm(product?'products/'+product.id:'products',product?'PUT':'POST',input,upload);
      done(await response.json() as Product);
    }
    catch(error){setError(errorMessage(error));}
  }
  return <Dialog title={product?'Editar ramo':'Nuevo ramo'} close={close} busy={isSubmitting}>
    <form className="dialog-form" onSubmit={handleSubmit(save)}>
      <div className="product-preview">{display?<Image src={display} alt="Vista previa del ramo" unoptimized fill/>:<ImagePlus size={31} aria-hidden="true"/>}</div>
      <div className="form-grid">
        <Field label={product?'Reemplazar fotografía (opcional)':'Fotografía'} wide><input className="file-input" type="file" accept=".jpg,.jpeg,.png,.webp" required={!product} onChange={event=>selectPhoto(event.target.files?.[0])}/></Field>
        <Field label="Nombre del ramo" error={errors.name?.message}><input required maxLength={100} {...register('name')}/></Field>
        <Field label="Precio (S/)" error={errors.price?.message}><input required type="number" min=".01" step=".01" {...register('price',{valueAsNumber:true})}/></Field>
        <Field label="Stock (unidades)" error={errors.stock?.message}>
          <input type="number" min="0" max="999999" step="1" placeholder="Por confirmar"
            {...register('stock',{setValueAs:(value:unknown)=>value===''||value==null?null:Number(value)})}/>
        </Field>
        <label className="checkbox-label field-wide"><input type="checkbox" {...register('published')}/>Publicar en el carrusel</label>
      </div>
      {error&&<p className="admin-error" role="alert">{error}</p>}
      <div className="dialog-actions"><button type="button" className="a-button" onClick={close} disabled={isSubmitting}>Cancelar</button><button className="a-button primary" disabled={isSubmitting}>{isSubmitting?'Guardando…':'Guardar ramo'}</button></div>
    </form>
  </Dialog>;
}
export function ProductsPage(){
  const listing=useQuery<Product[]>('products');
  const [editor,setEditor]=useState<Product|null>();
  const [deleting,setDeleting]=useState<Product>();
  const [busy,setBusy]=useState(false);
  const [dragging,setDragging]=useState<number>();
  const [target,setTarget]=useState<number>();
  const destination=useRef<number | undefined>(undefined);
  const notify=useToast();
  const products=listing.data??[];
  function replaceProduct(saved:Product){
    listing.update(items=>[...(items??[]).filter(item=>item.id!==saved.id),saved]
      .sort((a,b)=>a.sortOrder-b.sortOrder||a.id.localeCompare(b.id)));
  }
  async function reorder(from:number,to:number){
    if(busy||from===to||to<0||to>=products.length)return;
    const next=[...products];
    next.splice(to,0,...next.splice(from,1));
    setBusy(true);
    listing.update(()=>next.map((product,sortOrder)=>({...product,sortOrder})));
    try {
      const ordered=await sendJson<Product[]>('products/order',next.map(product=>product.id));
      listing.update(()=>ordered);
      announceCatalogChange();
      notify('Orden del carrusel actualizado.');
    }
    catch(error){listing.update(()=>products);notify(errorMessage(error),true);listing.refresh();}
    finally{setBusy(false);}
  }
  function start(event:PointerEvent<HTMLButtonElement>,index:number){
    if(busy||event.button!==0)return;
    event.currentTarget.setPointerCapture(event.pointerId);
    destination.current=index;setDragging(index);setTarget(index);
  }
  function move(event:PointerEvent<HTMLButtonElement>){
    const element=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-product-index]');
    if(!element||!event.currentTarget.hasPointerCapture(event.pointerId))return;
    destination.current=Number(element.dataset.productIndex);
    setTarget(destination.current);
  }
  function end(event:PointerEvent<HTMLButtonElement>,index:number,commit:boolean){
    if(!event.currentTarget.hasPointerCapture(event.pointerId))return;
    event.currentTarget.releasePointerCapture(event.pointerId);
    if(commit&&destination.current!==undefined)void reorder(index,destination.current);
    destination.current=undefined;setDragging(undefined);setTarget(undefined);
  }
  async function publish(product:Product){
    const updated={...product,published:!product.published};
    setBusy(true);
    replaceProduct(updated);
    try {
      const response=await sendForm('products/'+product.id,'PUT',{name:product.name,price:product.price,published:updated.published});
      replaceProduct(await response.json() as Product);
      announceCatalogChange();
      notify(product.published?'Ramo retirado de la landing.':'Ramo publicado.');
    } catch(error){replaceProduct(product);notify(errorMessage(error),true);}
    finally{setBusy(false);}
  }
  async function remove(){
    if(!deleting)return;
    setBusy(true);
    setDeleting(undefined);
    listing.update(()=>products.filter(item=>item.id!==deleting.id));
    try {
      await request('products/'+deleting.id,{method:'DELETE'});
      announceCatalogChange();
      notify('Ramo eliminado.');
    }
    catch(error){listing.update(()=>products);notify(errorMessage(error),true);}
    finally{setBusy(false);}
  }
  return <>
    <PageHeading title="Ramos del carrusel" subtitle="Administra los destinos que aparecen en tu sitio web."><button type="button" className="a-button primary" disabled={busy} onClick={()=>setEditor(null)}><Plus size={18}/>Nuevo ramo</button></PageHeading>
    <section className="panel data-panel">
      <div className="panel-header"><div><h2>Catálogo de ramos</h2><p>Arrastra desde el asa o utiliza las flechas para cambiar el orden.</p></div><span className="count-badge">{products.length} ramos</span></div>
      {listing.loading?<Loading/>:listing.error?<Failure message={listing.error} retry={listing.refresh}/>:!products.length?<Empty>Agrega un ramo para mostrarlo en el carrusel.</Empty>:
        <div className="table-scroll"><table className="products-table"><thead><tr><th>Orden</th><th>Imagen</th><th>Nombre</th><th>Precio</th><th>Stock</th><th>Estado</th><th className="right">Acciones</th></tr></thead><tbody>
          {products.map((p,index)=><tr key={p.id} data-product-index={index} className={target===index&&dragging!==index?'drop-target':dragging===index?'dragging-row':''}>
            <td><div className="order-cell"><button type="button" className="icon-button drag-handle" aria-label={'Arrastrar '+p.name} disabled={busy}
              onPointerDown={event=>start(event,index)} onPointerMove={move} onPointerUp={event=>end(event,index,true)} onPointerCancel={event=>end(event,index,false)}
              onKeyDown={event=>{if(event.key==='ArrowUp'||event.key==='ArrowDown'){event.preventDefault();void reorder(index,index+(event.key==='ArrowUp'?-1:1));}}}><GripVertical size={17}/></button><span>{index+1}</span>
              <div className="order-keys"><button type="button" className="icon-button" disabled={busy||index===0} onClick={()=>void reorder(index,index-1)} aria-label={'Subir '+p.name}><ArrowUp size={13}/></button><button type="button" className="icon-button" disabled={busy||index===products.length-1} onClick={()=>void reorder(index,index+1)} aria-label={'Bajar '+p.name}><ArrowDown size={13}/></button></div>
            </div></td>
            <td><Image className="product-thumb" src={source(p)} alt="" width={51} height={51} unoptimized/></td><td className="strong">{p.name}</td><td>{money(p.price)}</td>
            <td>{p.stock??'Por confirmar'}</td><td><span className={'pill '+(p.published?'income':'inactive')}>{p.published?'Publicado':'Oculto'}</span></td>
            <td><div className="row-actions"><button type="button" className="icon-button" disabled={busy} onClick={()=>void publish(p)} aria-label={(p.published?'Ocultar ':'Publicar ')+p.name} title={p.published?'Ocultar':'Publicar'}>{p.published?<EyeOff size={17}/>:<Eye size={17}/>}</button><button type="button" className="icon-button" disabled={busy} onClick={()=>setEditor(p)} aria-label={'Editar '+p.name} title="Editar"><Pencil size={16}/></button><button type="button" className="icon-button destructive" disabled={busy} onClick={()=>setDeleting(p)} aria-label={'Eliminar '+p.name} title="Eliminar"><Trash2 size={16}/></button></div></td>
          </tr>)}
        </tbody></table></div>}
    </section>
    {editor!==undefined&&<ProductForm product={editor??undefined} close={()=>setEditor(undefined)} done={saved=>{replaceProduct(saved);announceCatalogChange();notify(editor?'Ramo actualizado.':'Ramo creado.');setEditor(undefined);}}/>}
    {deleting&&<Confirm title="Eliminar ramo" description={'Se eliminará «'+deleting.name+'» del catálogo y del carrusel.'} close={()=>setDeleting(undefined)} run={()=>void remove()} busy={busy}/>}
  </>;
}
