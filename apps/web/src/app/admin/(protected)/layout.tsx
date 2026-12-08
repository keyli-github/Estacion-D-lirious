import { redirect } from 'next/navigation';
import { adminSession, demoCookie } from '@/lib/server';
import { cookies } from 'next/headers';
import { Shell } from '@/components/admin/shell';
export const dynamic='force-dynamic';
export default async function Protected({children}:{children:React.ReactNode}) {
  if(!await adminSession()) redirect('/admin');
  const demo=process.env.NODE_ENV!=='production' && (await cookies()).has(demoCookie);
  return <Shell demo={demo}>{children}</Shell>;
}
