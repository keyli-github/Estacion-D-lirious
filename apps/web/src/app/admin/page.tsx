import { redirect } from 'next/navigation';
import { adminSession, localDemoEnabled } from '@/lib/server';
import { Login } from '@/components/admin/shell';
export const dynamic='force-dynamic';
export default async function Admin() {
  if(await adminSession()) redirect('/admin/dashboard');
  return <Login demo={await localDemoEnabled()}/>;
}
