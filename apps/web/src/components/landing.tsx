'use client';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import Image, { getImageProps } from 'next/image';
import { ArrowDownRight, ArrowRight, CalendarCheck2, ChevronLeft, ChevronRight, CreditCard, Facebook, Instagram, MapPin, Menu, Phone, X } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { brand, localDate, productMessage, whatsappHref } from '@estacion/shared';
import type { Catalog, Product } from '@estacion/types';
import './landing.css';

const nav=[['Ramos','#ramos'],['Cómo pedir','#reservar'],['Envíos','#envios']];
const slogan='Una pausa en el tiempo, un recuerdo para siempre.';
function WhatsApp({size=21}:{size?:number}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.5 11.65a8.55 8.55 0 0 1-12.78 7.44L3 20.4l1.28-4.52a8.55 8.55 0 1 1 16.22-4.23Z" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round"/><path d="M8.27 7.22c.35-.34.59-.29.86.09L10.2 9c.2.33.08.62-.4 1.16-.29.33.18.95.67 1.5.57.63 1.34 1.19 1.74 1.28.35.08.62-.47 1-.91.25-.29.51-.32.82-.15l1.82 1.02c.35.2.42.49.21.95-.43.99-1.17 1.45-2.22 1.27-2.87-.52-5.92-3.38-6.23-5.83-.11-.85.13-1.55.66-2.07Z" fill="currentColor"/></svg>;
}
function Mark({className=''}:{className?:string}) {
  return <Image className={className} src="/images/logo.webp" width={64} height={64} alt="" unoptimized/>;
}
function WhatsAppLink({href,children,className=''}:{href?:string;children:ReactNode;className?:string}) {
  return <a className={'wa-button '+className} href={href||'#reservar'} target={href?'_blank':undefined} rel={href?'noopener noreferrer':undefined}><WhatsApp/>{children}</a>;
}
function Header({contact}:{contact?:string}) {
  const [open,setOpen]=useState(false);
  return <header className="site-header">
    <a href="#inicio" className="brand" aria-label={brand+' — Inicio'}><Mark/><span>{brand}</span></a>
    <button className="nav-toggle" type="button" aria-expanded={open} aria-controls="site-nav" aria-label={open?'Cerrar menú':'Abrir menú'} onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
    <nav id="site-nav" aria-label="Navegación principal" className={open?'nav-open':''} onKeyDown={event=>{if(event.key==='Escape')setOpen(false);}}>
      {nav.map(([label,href])=><a key={href} href={href} onClick={()=>setOpen(false)}>{label}</a>)}
      <WhatsAppLink href={contact}>Reservar</WhatsAppLink>
    </nav>
  </header>;
}
function Hero() {
  const section=useRef<HTMLElement>(null);
  const {scrollYProgress}=useScroll({target:section,offset:['start start','end start']});
  const y=useTransform(scrollYProgress,[0,1],['0%','9%']);
  const desktop=getImageProps({src:'/images/hero.webp',alt:'',fill:true,sizes:'100vw',loading:'eager',fetchPriority:'high'});
  const mobile=getImageProps({src:'/images/hero-mobile.webp',alt:'',fill:true,sizes:'100vw',loading:'eager',fetchPriority:'high'});
  return <section ref={section} className="hero" aria-labelledby="hero-title">
    <link rel="preload" as="image" imageSrcSet={mobile.props.srcSet} imageSizes="100vw" media="(max-width: 640px)"/>
    <link rel="preload" as="image" imageSrcSet={desktop.props.srcSet} imageSizes="100vw" media="(min-width: 641px)"/>
    <motion.div className="hero-art" style={{y}}>
      <picture><source media="(max-width: 640px)" srcSet={mobile.props.srcSet} sizes="100vw"/>
        {/* getImageProps supplies Next.js optimization for both art-directed sources. */}
        <img {...desktop.props} alt=""/>
      </picture>
    </motion.div>
    <div className="hero-shade"/>
    <div className="hero-inner content-width">
      <h1 id="hero-title">Hola, viajero.<em><span>¿Cuál es tu próxima</span>{' '}<span>parada?</span></em></h1>
      <p>Ramos eternos hechos<br className="desktop-break"/> a mano en Trujillo.</p>
      <a className="hero-button" href="#ramos">Elegir mi ramo <ArrowRight size={18}/></a>
    </div>
  </section>;
}
function Ticket() {
  return <div className="ticket-shell content-width">
    <div className="ticket" role="group" aria-label="Boleto de viaje">
      <div className="ticket-train"><Image src="/images/locomotora.webp" width={170} height={86} alt="" unoptimized/></div>
      <div className="ticket-route">
        <div><span>Origen</span><strong>Un sentimiento</strong></div>
        <div className="rail-line" aria-hidden="true"><i/><i/></div>
        <div><span>Destino</span><strong>Tu persona favorita</strong></div>
      </div>
      <div className="ticket-stamp"><Mark/><svg className="barcode" viewBox="0 0 22 68" preserveAspectRatio="none" aria-hidden="true">
        <path fill="currentColor" d="M0 0h22v2H0zm0 3h22v1H0zm0 6h22v2H0zm0 5h22v4H0zm0 6h22v1H0zm0 4h22v2H0zm0 5h22v1H0zm0 3h22v4H0zm0 5h22v2H0zm0 5h22v1H0zm0 5h22v3H0zm0 4h22v2H0zm0 6h22v1H0zm0 4h22v3H0zm0 5h22v2H0z"/>
      </svg></div>
    </div>
  </div>;
}
function Ornament({title,id}:{title:string;id?:string}) {
  return <div className="ornament-heading"><span/><i className="floral-ornament" aria-hidden="true"/><span/><h2 id={id}>{title}</h2><span/><i className="floral-ornament" aria-hidden="true"/><span/></div>;
}
function Carousel({products,number}:{products:Product[];number:string}) {
  const track=useRef<HTMLDivElement>(null);
  const [current,setCurrent]=useState(0);
  const [steps,setSteps]=useState(1);
  const [paused,setPaused]=useState(false);
  const pointerInside=useRef(false), focusInside=useRef(false);
  const reduced=useReducedMotion();
  useEffect(()=>{
    const node=track.current;
    if (!node) return;
    const sync=()=>{
      const card=node.querySelector<HTMLElement>('.product');
      if(!card)return;
      const gap=parseFloat(getComputedStyle(node).columnGap)||0;
      const step=card.offsetWidth+gap;
      const max=Math.max(0,node.scrollWidth-node.clientWidth);
      setSteps(Math.ceil(Math.max(0,max-2)/step)+1);
      setCurrent(node.scrollLeft>=max-3 ? Math.ceil(Math.max(0,max-2)/step) : Math.round(node.scrollLeft/step));
    };
    const observer=new ResizeObserver(sync);
    observer.observe(node);
    node.addEventListener('scroll',sync,{passive:true});
    sync();
    return ()=>{observer.disconnect();node.removeEventListener('scroll',sync);};
  },[products.length]);
  function go(index:number, smooth=true) {
    const node=track.current;
    const card=node?.querySelector<HTMLElement>('.product');
    if(!node||!card)return;
    const next=(index+steps)%steps;
    const gap=parseFloat(getComputedStyle(node).columnGap)||0;
    const target=next===steps-1?node.scrollWidth-node.clientWidth:next*(card.offsetWidth+gap);
    node.scrollTo({left:target,behavior:reduced||!smooth?'instant':'smooth'});
  }
  useEffect(()=>{
    if(paused||reduced||steps<2)return;
    const timer=window.setTimeout(()=>{
      if(document.hidden)return;
      const node=track.current;
      const card=node?.querySelector<HTMLElement>('.product');
      if(!node||!card)return;
      const gap=parseFloat(getComputedStyle(node).columnGap)||0;
      const next=(current+1)%steps;
      node.scrollTo({left:next===steps-1?node.scrollWidth-node.clientWidth:next*(card.offsetWidth+gap),behavior:'smooth'});
    },5000);
    return ()=>window.clearTimeout(timer);
  },[current,paused,reduced,steps]);
  function onKey(event:KeyboardEvent) {
    const destinations:Record<string,number>={ArrowLeft:current-1,ArrowRight:current+1,Home:0,End:steps-1};
    if(event.key in destinations){event.preventDefault();go(destinations[event.key]);}
  }
  const updatePause=()=>setPaused(pointerInside.current||focusInside.current);
  return <section id="ramos" className="destination" aria-labelledby="destination-title">
    <div className="content-width">
      <Ornament title="Elige tu destino" id="destination-title"/>
      {!products.length ? <p className="catalog-empty">Pronto anunciaremos los próximos destinos.</p> :
      <div className="carousel" role="region" aria-label="Carrusel de ramos" aria-roledescription="carrusel" onKeyDown={onKey}
        onMouseEnter={()=>{pointerInside.current=true;updatePause();}} onMouseLeave={()=>{pointerInside.current=false;updatePause();}}
        onTouchStart={()=>{pointerInside.current=true;updatePause();}} onTouchEnd={()=>{pointerInside.current=false;updatePause();}} onTouchCancel={()=>{pointerInside.current=false;updatePause();}}
        onFocus={()=>{focusInside.current=true;updatePause();}} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget)){focusInside.current=false;updatePause();}}}>
        {steps>1&&<button className="carousel-arrow arrow-prev" type="button" aria-label="Ramos anteriores" onClick={()=>go(current-1)}><ChevronLeft size={23}/></button>}
        <div ref={track} className="product-track" tabIndex={0} aria-label="Ramos disponibles">
          {products.map(product=>{
            const href=whatsappHref(number,productMessage(product));
            return <article id={'ramo-'+product.id} className="product" key={product.id}>
              <a className="product-link" href={href||'#reservar'} target={href?'_blank':undefined} rel={href?'noopener noreferrer':undefined} aria-label={'Consultar por '+product.name}>
                <div className="product-photo"><Image src={product.imageUrl} alt={'Ramo '+product.name+' de flores de satén'} fill sizes="(max-width:640px) 80vw,(max-width:920px) 43vw, (max-width:1400px) 27vw, 388px" unoptimized={product.imageUrl.startsWith('/media/')}/></div>
                <div className="product-caption"><h3>{product.name}</h3><div><span>S/ {new Intl.NumberFormat('es-PE',{maximumFractionDigits:2,minimumFractionDigits:Number.isInteger(product.price)?0:2}).format(product.price)}</span><span className="product-arrow"><ArrowRight size={13}/></span></div></div>
              </a>
            </article>;
          })}
        </div>
        {steps>1&&<button className="carousel-arrow arrow-next" type="button" aria-label="Siguientes ramos" onClick={()=>go(current+1)}><ChevronRight size={23}/></button>}
        {steps>1&&<div className="carousel-dots" aria-label="Posición del carrusel">{Array.from({length:steps},(_,i)=><button type="button" key={i} aria-current={current===i?'true':undefined} aria-label={'Ir a la posición '+(i+1)} onClick={()=>go(i)}><span/></button>)}</div>}
        <p className="price-note">Precios referenciales</p>
      </div>}
    </div>
  </section>;
}
function BouquetIcon() {
  return <svg viewBox="0 0 72 72" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 26 35 55 58 25M22 29l13 26 13-26M35 27v27m-7 11 7-9 7 9m-12-12-12 7 11 1m12-8 12 7-11 1M35 55l-4 14m4-14 4 14"/><path d="M16 27c-5-1-7-6-3-9-4-3 1-8 5-5 0-5 7-5 8 0 4-2 7 3 4 6 3 4-2 8-5 7-2 4-6 4-9 1Zm32 1c-5-1-7-6-3-9-4-3 1-8 5-5 0-5 7-5 8 0 4-2 7 3 4 6 3 4-2 8-5 7-2 4-6 4-9 1ZM31 20c-5-1-6-6-2-8-3-4 1-8 5-6 1-5 8-5 9 0 4-2 7 3 3 6 3 3 0 8-4 8-1 4-8 4-11 0Z"/><circle cx="21" cy="20" r="2"/><circle cx="53" cy="21" r="2"/><circle cx="37" cy="13" r="2"/></svg>;
}
function Reservation() {
  return <section id="reservar" className="reserve" aria-labelledby="reserve-title"><div className="content-width">
    <Ornament title="Cómo reservar" id="reserve-title"/>
    <ol className="reserve-steps">
      <li><BouquetIcon/><p>1. Elige tu ramo</p></li>
      <li><CalendarCheck2 aria-hidden="true"/><p>2. Reserva con al menos 3 días<br/> de anticipación</p></li>
      <li><CreditCard aria-hidden="true"/><p>3. Adelanta el 50 %<br/> del importe para confirmar</p></li>
    </ol>
  </div></section>;
}
function Shipping({contact,city}:{contact?:string;city:string}) {
  return <section id="envios" className="shipping">
    <div className="shipping-picture"><Image src="/images/envios.webp" alt="Caja artesanal de regalo con un ramo de satén, un lazo vino y un boleto" fill sizes="(max-width:640px) 100vw,52vw"/></div>
    <div className="shipping-copy"><h2><MapPin aria-hidden="true"/>Desde {city}, con amor</h2><p>Delivery en {city} y envíos a todo el Perú.</p>
    <WhatsAppLink href={contact}>Consultar por WhatsApp</WhatsAppLink></div>
  </section>;
}
function Footer({settings,contact}:{settings:Catalog['settings'];contact?:string}) {
  const tel=settings.phone.replace(/[^+\d]/g,'');
  return <footer className="site-footer"><div className="content-width">
     <div className="footer-grid">
      <a className="footer-brand" href="#inicio"><Mark/><span>Estación<br/>{' '}D’delirious</span></a>
      <div className="footer-details"><h2>Contacto</h2>
        {tel&&<a href={'tel:'+tel}><Phone size={17}/>{settings.phone}</a>}
        <p><MapPin size={18}/>{settings.city}, Perú</p>
        {settings.address&&<p>{settings.address}</p>}
      </div>
      <div className="footer-details"><h2>Síguenos</h2>
        {settings.facebook&&<a href={settings.facebook} target="_blank" rel="noopener noreferrer"><Facebook size={18}/>Facebook</a>}
        {settings.instagram&&<a href={settings.instagram} target="_blank" rel="noopener noreferrer"><Instagram size={18}/>Instagram</a>}
        {contact&&<a href={contact} target="_blank" rel="noopener noreferrer"><WhatsApp size={18}/>WhatsApp</a>}
        {!settings.facebook&&!settings.instagram&&!contact&&<a href="#envios"><ArrowDownRight size={18}/>Envíos</a>}
      </div>
     </div>
     <p className="footer-slogan">{slogan}</p>
     <p className="copyright">© {localDate().slice(0,4)} {brand}. Todos los derechos reservados.</p>
  </div></footer>;
}
export function Landing({initial}:{initial:Catalog}) {
  const contact=whatsappHref(initial.settings.whatsapp,initial.settings.whatsappMessage);
  return <div className="landing" id="inicio">
    <a className="skip-link" href="#principal">Ir al contenido</a>
    <Header contact={contact}/>
    <main id="principal"><Hero/><Ticket/><Carousel products={initial.products} number={initial.settings.whatsapp}/><Reservation/><Shipping city={initial.settings.city} contact={contact}/></main>
    <Footer settings={initial.settings} contact={contact}/>
  </div>;
}
