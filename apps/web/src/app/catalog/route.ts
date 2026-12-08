import { readCatalog } from '@/lib/server';

export async function GET() {
  const data=await readCatalog();
  const headers={'Cache-Control':'no-store'};
  if(!data)return Response.json({message:'El catálogo no está disponible.'},{status:503,headers});
  return Response.json(data,{headers});
}
