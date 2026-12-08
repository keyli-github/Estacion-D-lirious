import type { Metadata } from 'next';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@/components/admin/admin.css';
export const metadata:Metadata={title:'Administración',robots:{index:false,follow:false}};
export default function Layout({children}:{children:React.ReactNode}) { return <div className="admin-app">{children}</div>; }
