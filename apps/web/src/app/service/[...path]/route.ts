import { adminToken, api } from '@/lib/server';
interface Context { params:Promise<{path:string[]}> }
async function forward(request:Request,context:Context) {
  const token=await adminToken();
  if(!token) return Response.json({message:'Inicia sesión.'},{status:401});
  if(request.method!=='GET'&&request.headers.get('sec-fetch-site')==='cross-site') return Response.json({message:'Origen inválido.'},{status:403});
  const {path}=await context.params;
  if(path.some(part=>!/^[a-zA-Z0-9-]+$/.test(part))) return Response.json({message:'Ruta inválida.'},{status:404});
  const headers=new Headers({Authorization:'Bearer '+token});
  const contentType=request.headers.get('content-type');
  if(contentType) headers.set('Content-Type',contentType);
  const hasBody=request.method==='POST'||request.method==='PUT';
  if(Number(request.headers.get('content-length'))>4.25*1024*1024) return Response.json({message:'El archivo supera el límite de 4 MB.'},{status:413});
  try {
    const upstream=await api('/admin/'+path.join('/')+new URL(request.url).search,{method:request.method,headers,body:hasBody ? await request.arrayBuffer() : undefined});
    const responseHeaders=new Headers({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    for(const name of ['content-type','content-disposition']) {
      const value=upstream.headers.get(name);
      if(value) responseHeaders.set(name,value);
    }
    return new Response(upstream.body,{status:upstream.status,headers:responseHeaders});
  } catch { return Response.json({message:'El servicio administrativo no está disponible.'},{status:503}); }
}
export {forward as GET,forward as POST,forward as PUT,forward as DELETE};
