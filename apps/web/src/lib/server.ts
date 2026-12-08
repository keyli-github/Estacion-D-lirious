import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Catalog } from '@estacion/types';
import { defaultSettings } from '@estacion/shared';

export const apiUrl = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/,'');
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/,'');
export const demoCookie = 'estacion-demo';
export async function api(path:string, init?:RequestInit) {
  return fetch(apiUrl + path, { ...init, cache:'no-store' });
}
export async function readCatalog():Promise<Catalog|null> {
  try {
    const response=await api('/catalog',{signal:AbortSignal.timeout(4500)});
    if (response.ok) {
      const data=await response.json() as Catalog;
      if (!data.demo || process.env.NODE_ENV!=='production') return data;
    }
  } catch { /* The page remains readable if the catalog service is temporarily unavailable. */ }
  return null;
}
export async function catalog():Promise<Catalog> {
  return await readCatalog()??{products:[],settings:defaultSettings,demo:false};
}
export async function authClient() {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const store=await cookies();
  return createServerClient(url,key,{cookies:{
    getAll:()=>store.getAll(),
    setAll: values=>{ try { for(const {name,value,options} of values) store.set(name,value,options); } catch { /* Proxy refreshes securely before Server Components. */ } },
  }});
}
export async function adminToken() {
  if (process.env.NODE_ENV!=='production') {
    const token=(await cookies()).get(demoCookie)?.value;
    if (token) return token;
  }
  const client=await authClient();
  if (!client) return null;
  const {data}=await client.auth.getSession();
  return data.session?.access_token??null;
}
export async function adminSession() {
  const token=await adminToken();
  if (!token) return false;
  try { return (await api('/admin/session',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(4500)})).ok; }
  catch { return false; }
}
export async function localDemoEnabled() {
  if(process.env.NODE_ENV==='production')return false;
  try {
    const result=await api('/health',{signal:AbortSignal.timeout(2500)});
    return result.ok && (await result.json()).demo===true;
  } catch {return false;}
}
