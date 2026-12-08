import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function proxy(request:NextRequest) {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const privatePage=/^\/admin\/(dashboard|movimientos|ramos|contacto)(\/|$)/.test(request.nextUrl.pathname);
  const localSession=process.env.NODE_ENV!=='production'&&request.cookies.has('estacion-demo');
  let response=NextResponse.next({request});
  function loginRedirect() {
    const destination=request.nextUrl.clone();
    destination.pathname='/admin';
    destination.search='';
    const redirect=NextResponse.redirect(destination);
    for(const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }
  if (localSession) return response;
  if (!url || !key) return privatePage?loginRedirect():response;
  const supabase=createServerClient(url,key,{cookies:{
    getAll:()=>request.cookies.getAll(),
    setAll: values=>{
      for(const {name,value} of values) request.cookies.set(name,value);
      response=NextResponse.next({request});
      for(const {name,value,options} of values) response.cookies.set(name,value,options);
    },
  }});
  const {data}=await supabase.auth.getClaims();
  return privatePage&&data?.claims.role!=='authenticated'?loginRedirect():response;
}
export const config={matcher:['/admin/:path*']};
