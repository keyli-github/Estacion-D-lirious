'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { adminToken, api, authClient, demoCookie, localDemoEnabled } from '@/lib/server';

export async function login(_:string,form:FormData) {
  const client=await authClient();
  if(!client) return 'Configura Supabase para iniciar sesión con correo y contraseña.';
  const credentials=z.object({email:z.email(),password:z.string().min(1).max(200)}).safeParse({email:form.get('email'),password:form.get('password')});
  if(!credentials.success) return 'Revisa el correo y la contraseña.';
  const result=await client.auth.signInWithPassword(credentials.data);
  if(result.error||!result.data.session)return 'No se pudo iniciar sesión. Revisa tus credenciales.';
  let hasAccess=false;
  try { hasAccess=(await api('/admin/session',{headers:{Authorization:'Bearer '+result.data.session.access_token},signal:AbortSignal.timeout(5000)})).ok; }
  catch { /* Login errors use a neutral message. */ }
  if(!hasAccess) {
    await client.auth.signOut({scope:'local'});
    return 'No se pudo verificar el acceso administrativo de esta cuenta.';
  }
  redirect('/admin/dashboard');
}
export async function loginDemo() {
  if(!await localDemoEnabled())return 'La demostración local no está disponible.';
  let token:string;
  try {
    const response=await api('/demo/login',{method:'POST'});
    if(!response.ok)return 'No se pudo abrir la demostración.';
    token=(await response.json()).token as string;
  } catch {return 'El servicio de demostración no está disponible.';}
  (await cookies()).set(demoCookie,token,{httpOnly:true,sameSite:'strict',path:'/',maxAge:8*3600,secure:false});
  redirect('/admin/dashboard');
}
export async function logout() {
  const store=await cookies();
  const demo=store.get(demoCookie)?.value;
  if(demo) {
    store.delete(demoCookie);
    try { await api('/admin/logout',{method:'POST',headers:{Authorization:'Bearer '+demo},signal:AbortSignal.timeout(2000)}); } catch { /* The browser cookie is already cleared. */ }
  } else {
    const token=await adminToken();
    if(token) await (await authClient())?.auth.signOut({scope:'local'});
  }
  redirect('/admin');
}
