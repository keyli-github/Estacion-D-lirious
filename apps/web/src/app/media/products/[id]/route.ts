import { api } from '@/lib/server';
export async function GET(_:Request, context:{params:Promise<{id:string}>}) {
  const {id}=await context.params;
  if(!/^[a-f0-9-]{36}$/.test(id)) return new Response(null,{status:404});
  try {
    const upstream=await api('/media/products/'+id);
    return new Response(upstream.ok?upstream.body:null,{status:upstream.status,headers:{'Content-Type':'image/webp','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  } catch { return new Response(null,{status:503}); }
}
