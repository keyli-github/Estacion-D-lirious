import { api } from '@/lib/server';
export async function GET(request:Request, context:{params:Promise<{id:string}>}) {
  const {id}=await context.params;
  if(!/^[a-f0-9-]{36}$/.test(id)) return new Response(null,{status:404});
  try {
    const validator=request.headers.get('if-none-match');
    const upstream=await api('/media/products/'+id,{headers:validator?{'If-None-Match':validator}:undefined});
    const headers=new Headers({'Content-Type':'image/webp','X-Content-Type-Options':'nosniff','Cache-Control':upstream.headers.get('cache-control')??'no-store'});
    const etag=upstream.headers.get('etag');
    if(etag)headers.set('ETag',etag);
    return new Response(upstream.ok?upstream.body:null,{status:upstream.status,headers});
  } catch { return new Response(null,{status:503}); }
}
