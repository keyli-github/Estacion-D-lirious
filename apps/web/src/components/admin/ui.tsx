'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, CircleAlert, FileSearch, LoaderCircle, X } from 'lucide-react';

export async function request(path:string, init?:RequestInit) {
  const response=await fetch('/service/'+path,init);
  if(response.status===401){window.dispatchEvent(new Event('estacion-expired'));throw new Error('Tu sesión expiró.');}
  if(!response.ok) {
    const body=await response.json().catch(()=>null);
    throw new Error(Array.isArray(body?.message)?body.message.join(' '):body?.message||'No se pudo completar la operación.');
  }
  return response;
}
export const getData = async <T,>(path:string,init?:RequestInit):Promise<T> => (await request(path,init)).json();
export const errorMessage = (error:unknown) => error instanceof Error ? error.message : 'Ocurrió un error.';
export function useQuery<T>(path:string) {
  const [version,setVersion]=useState(0);
  const key=path+'#'+version;
  const [state,setState]=useState<{key:string;data?:T;error?:string}>();
  const pending=useRef<AbortController|null>(null);
  useEffect(()=>{
    const controller=new AbortController();
    pending.current=controller;
    void getData<T>(path,{signal:controller.signal}).then(data=>{
      if(!controller.signal.aborted)setState({key,data});
    }).catch(error=>{
      if(!controller.signal.aborted)setState(previous=>({key,data:previous?.data,error:errorMessage(error)}));
    });
    return ()=>controller.abort();
  },[path,key]);
  const update=useCallback((change:(data:T|undefined)=>T)=>{
    pending.current?.abort();
    setState(previous=>({key,data:change(previous?.data)}));
  },[key]);
  const refresh=useCallback(()=>setVersion(v=>v+1),[]);
  useEffect(()=>{
    if (!path.startsWith('dashboard?')) return;
    const listener=(event:StorageEvent)=>{if(event.key==='estacion-finanzas')refresh();};
    window.addEventListener('storage',listener);
    return ()=>window.removeEventListener('storage',listener);
  },[path,refresh]);
  return {
    data:state?.data,
    error:state?.key===key?state.error:undefined,
    loading:state?.data===undefined&&state?.key!==key,
    refreshing:state?.data!==undefined&&state.key!==key,
    refresh,update,
  };
}
export async function sendForm(path:string,method:string,data:unknown,file?:File) {
  const form=new FormData();
  form.set('data',JSON.stringify(data));
  if(file) form.set('file',file);
  return request(path,{method,body:form});
}
export async function sendJson<T>(path:string,data:unknown) {
  return getData<T>(path,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
}
export function Loading() {return <div className="admin-empty" role="status"><LoaderCircle className="spin" size={23}/>Cargando…</div>;}
export function Failure({message,retry}:{message:string;retry?:()=>void}) {return <div className="admin-empty error-state" role="alert"><CircleAlert size={24}/><p>{message}</p>{retry&&<button type="button" className="a-button" onClick={retry}>Volver a intentar</button>}</div>;}
export function Empty({children}:{children:ReactNode}) {return <div className="admin-empty"><FileSearch size={25}/><p>{children}</p></div>;}
export function PageHeading({title,subtitle,children}:{title:string;subtitle:string;children?:ReactNode}) {
  return <div className="page-heading"><div><h1>{title}</h1><p>{subtitle}</p></div>{children&&<div className="heading-actions">{children}</div>}</div>;
}
export function Dialog({title,children,close,busy=false}:{title:string;children:ReactNode;close:()=>void;busy?:boolean}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{ref.current?.showModal();},[]);
  return <dialog ref={ref} className="admin-dialog" aria-label={title} onCancel={event=>{event.preventDefault();if(!busy)close();}}>
    <div className="dialog-heading"><h2>{title}</h2><button type="button" className="icon-button" onClick={close} disabled={busy} aria-label="Cerrar"><X size={20}/></button></div>
    {children}
  </dialog>;
}
export function Confirm({title,description,close,run,busy}:{title:string;description:string;close:()=>void;run:()=>void;busy:boolean}) {
  return <Dialog title={title} close={close} busy={busy}><p className="dialog-description">{description}</p><div className="dialog-actions"><button className="a-button" type="button" onClick={close} disabled={busy}>Cancelar</button><button type="button" className="a-button danger" onClick={run} disabled={busy}>{busy?'Eliminando…':'Eliminar'}</button></div></Dialog>;
}
export function Field({label,error,children,wide=false}:{label:string;error?:string;children:ReactNode;wide?:boolean}) {
  return <label className={wide?'field field-wide':'field'}><span>{label}</span>{children}{error&&<span className="field-error" role="alert">{error}</span>}</label>;
}
type Toast = {message:string;error:boolean};
const ToastContext=createContext<(message:string,error?:boolean)=>void>(()=>{});
export const useToast=()=>useContext(ToastContext);
export function ToastProvider({children}:{children:ReactNode}) {
  const [toast,setToast]=useState<Toast>();
  const notify=useMemo(()=>(message:string,error=false)=>setToast({message,error}),[]);
  useEffect(()=>{
    if(!toast)return;
    const timeout=setTimeout(()=>setToast(undefined),4600);
    return ()=>clearTimeout(timeout);
  },[toast]);
  return <ToastContext.Provider value={notify}>{children}{toast&&<div className={'toast '+(toast.error?'toast-error':'')} role={toast.error?'alert':'status'}>{toast.error?<CircleAlert size={19}/>:<CheckCircle2 size={19}/>}<span>{toast.message}</span><button className="icon-button" type="button" aria-label="Cerrar aviso" onClick={()=>setToast(undefined)}><X size={17}/></button></div>}</ToastContext.Provider>;
}
export async function download(path:string,filename:string) {
  const response=await request(path);
  const url=URL.createObjectURL(await response.blob());
  const link=document.createElement('a');
  link.href=url;link.download=filename;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
