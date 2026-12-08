'use client';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useActionState, useEffect, useState } from 'react';
import { ArrowUpRight, ContactRound, Flower2, LayoutDashboard, LogOut, Menu, ReceiptText, X } from 'lucide-react';
import { login, loginDemo, logout } from '@/app/admin/actions';
import { ToastProvider } from './ui';

const menu=[
  {href:'/admin/dashboard',label:'Dashboard',icon:LayoutDashboard},
  {href:'/admin/movimientos',label:'Ingresos y gastos',icon:ReceiptText},
  {href:'/admin/ramos',label:'Ramos del carrusel',icon:Flower2},
  {href:'/admin/contacto',label:'Contacto y redes',icon:ContactRound},
];
function Brand() {
  return <span className="admin-brand"><Image src="/images/logo.webp" alt="" width={42} height={42} unoptimized/><span><strong>Estación D’delirious</strong><small>Administración</small></span></span>;
}
export function Login({demo}:{demo:boolean}) {
  const [error, submit, pending]=useActionState(login,'');
  const [demoError, demoSubmit, demoPending]=useActionState(loginDemo,'');
  return <div className="login-screen"><div className="login-card">
    <Brand/><h1>Inicia sesión</h1><p>Accede al panel de tu negocio.</p>
    <form action={submit} className="login-form">
      <label>Correo electrónico<input name="email" type="email" autoComplete="username" required placeholder="correo@ejemplo.com"/></label>
      <label>Contraseña<input name="password" type="password" autoComplete="current-password" required/></label>
      {error&&<p className="admin-error" role="alert">{error}</p>}
      <button className="a-button primary" disabled={pending}>{pending?'Ingresando…':'Iniciar sesión'}</button>
    </form>
    {demo&&<form action={demoSubmit} className="demo-login">
      <button className="a-button" disabled={demoPending}>{demoPending?'Abriendo…':'Entrar en modo demostración'}</button>
      {demoError&&<p className="admin-error" role="alert">{demoError}</p>}
    </form>}
    <Link className="login-back" href="/">Volver al sitio web <ArrowUpRight size={15}/></Link>
  </div></div>;
}
export function Shell({children,demo}:{children:React.ReactNode;demo:boolean}) {
  const path=usePathname();
  const router=useRouter();
  useEffect(()=>{
    const expire=()=>{router.replace('/admin');router.refresh();};
    window.addEventListener('estacion-expired',expire);
    return ()=>window.removeEventListener('estacion-expired',expire);
  },[router]);
  const [open,setOpen]=useState(false);
  return <ToastProvider><div className="admin-shell">
    {open&&<button type="button" className="admin-overlay" onClick={()=>setOpen(false)} aria-label="Cerrar navegación"/>}
    <aside id="admin-sidebar" className={'admin-sidebar '+(open?'sidebar-open':'')} onKeyDown={event=>{if(event.key==='Escape')setOpen(false);}}>
      <div className="sidebar-heading"><Brand/><button type="button" className="icon-button sidebar-dismiss" onClick={()=>setOpen(false)} aria-label="Cerrar menú"><X size={18}/></button></div>
      <nav aria-label="Módulos de administración">
        {menu.map(({href,label,icon:Icon})=><Link key={href} href={href} aria-current={path===href?'page':undefined} onClick={()=>setOpen(false)}><Icon size={19}/>{label}</Link>)}
      </nav>
      <div className="side-bottom">
        <Link href="/"><ArrowUpRight size={18}/>Ver sitio web</Link>
        <form action={logout}><button><LogOut size={18}/>Cerrar sesión</button></form>
      </div>
    </aside>
    <div className="admin-main">
      <header className="admin-topbar">
        <button type="button" className="icon-button mobile-admin-menu" aria-expanded={open} aria-controls="admin-sidebar" aria-label={open?'Cerrar menú':'Abrir menú'} onClick={()=>setOpen(!open)}>{open?<X size={21}/>:<Menu size={21}/>}</button>
        <span className="admin-breadcrumb">Administración <span>/</span> {menu.find(item=>item.href===path)?.label}</span>
        <div className="admin-user">{demo&&<span className="demo-badge">Modo demostración</span>}<span className="admin-avatar" aria-label="Administrador">ED</span></div>
      </header>
      <main className="admin-content">{children}</main>
    </div>
  </div></ToastProvider>;
}
