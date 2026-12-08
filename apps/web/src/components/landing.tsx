'use client';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import Image, { getImageProps } from 'next/image';
import { ArrowRight, CalendarCheck2, ChevronLeft, ChevronRight, CreditCard, Instagram, MapPin, Menu, Music2, Pause, Phone, Play, X } from 'lucide-react';
import { motion, useInView, useReducedMotion, useScroll, useTransform, type MotionStyle } from 'motion/react';
import { brand, localDate, productMessage, whatsappHref } from '@estacion/shared';
import type { Catalog, Product } from '@estacion/types';
import { useLiveCatalog } from '@/lib/use-live-catalog';
import './landing.css';

const nav=[['Ramos','#ramos'],['Cómo pedir','#reservar'],['Envíos','#envios']];
const slogan='Una pausa en el tiempo, un recuerdo para siempre.';
const portraitHero='(max-width: 560px) and (orientation: portrait)';
const desktopHeroSizes='(max-width: 1500px) 94vw, 1413px';
const mobileHeroSizes='100vw';
const revealEase=[0.22, 1, 0.36, 1] as const;
const motionPreference='(prefers-reduced-motion: reduce)';

function watchMotionPreference(update:()=>void) {
  const media=window.matchMedia(motionPreference);
  media.addEventListener('change',update);
  return ()=>media.removeEventListener('change',update);
}

function Reveal({children,className='',delay=0}:{children:ReactNode;className?:string;delay?:number}) {
  const target=useRef<HTMLDivElement>(null);
  const visible=useInView(target,{amount:0.16,initial:true});
  const reduced=useReducedMotion();
  const shown=visible||reduced;
  return <motion.div ref={target} className={'scroll-reveal '+className} initial={false}
    animate={{opacity:shown?1:0.38,y:shown?0:16}}
    transition={{duration:reduced?0:0.52,delay:shown&&!reduced?delay:0,ease:revealEase}}>
    {children}
  </motion.div>;
}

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
  const backgroundY=useTransform(scrollYProgress,[0,1],[0,18]);
  const copyY=useTransform(scrollYProgress,[0,1],[0,-22]);
  const desktop=getImageProps({src:'/images/hero.webp',alt:'',fill:true,sizes:desktopHeroSizes,loading:'eager',fetchPriority:'high'});
  const mobile=getImageProps({src:'/images/hero-mobile.webp',alt:'',fill:true,sizes:mobileHeroSizes,loading:'eager',fetchPriority:'high'});
  return <section ref={section} className="hero" aria-labelledby="hero-title">
    <link rel="preload" as="image" imageSrcSet={mobile.props.srcSet} imageSizes={mobileHeroSizes} media={portraitHero}/>
    <link rel="preload" as="image" imageSrcSet={desktop.props.srcSet} imageSizes={desktopHeroSizes} media={`not all and ${portraitHero}`}/>
    <motion.div className="hero-art" style={{y:backgroundY}}>
      <picture><source media={portraitHero} srcSet={mobile.props.srcSet} sizes={mobileHeroSizes}/>
        {/* getImageProps supplies Next.js optimization for both art-directed sources. */}
        <img {...desktop.props} alt=""/>
      </picture>
    </motion.div>
    <div className="hero-shade"/>
    <motion.div className="hero-inner content-width" style={{y:copyY}}>
      <h1 id="hero-title">Hola, viajero.<em><span>¿Cuál es tu próxima</span>{' '}<span>parada?</span></em></h1>
      <p>Ramos eternos hechos<br className="desktop-break"/> a mano en Trujillo.</p>
      <a className="hero-button" href="#ramos">Elegir mi ramo <ArrowRight size={18}/></a>
    </motion.div>
  </section>;
}
function TicketTrain() {
  const track=useRef<HTMLDivElement>(null);
  const visible=useInView(track,{initial:true});
  const [playing,setPlaying]=useState(true);
  const action=playing?'Pausar animación del tren':'Reproducir animación del tren';

  return <div ref={track} className="ticket-train" data-moving={playing&&visible}>
    <div className="ticket-train-stage" aria-hidden="true">
      <svg className="ticket-train-rails" viewBox="0 0 640 323" fill="none">
        <path d="M28 272 610 321M88 271 632 307"/>
      </svg>
      <div className="ticket-train-engine">
        <Image src="/images/locomotora.webp" width={640} height={323} alt="" unoptimized/>
        <svg className="ticket-train-details" viewBox="0 0 640 323" fill="none">
          {[[308,250],[346,253],[377,257]].map(([x,y])=><g key={x} transform={`translate(${x} ${y}) scale(.67 1)`}>
            <path className="ticket-train-wheel" d="M-14 0h28M0-14v28M-10-10l20 20m0-20-20 20"/>
          </g>)}
          <g className="ticket-train-steam">
            <path d="M453 78c-13 2-21-5-24-12-12 1-19-5-21-13-12 3-22-2-25-8"/>
            <path d="M459 79c-15 2-25-4-27-12-11 1-23-2-27-10-13 2-22-2-26-11"/>
          </g>
        </svg>
      </div>
    </div>
    <button type="button" className="ticket-train-control" data-paused={!playing} onClick={()=>setPlaying(value=>!value)} aria-label={action} title={action}>
      <span>{playing?<Pause size={12}/>:<Play size={12}/>}</span>
    </button>
  </div>;
}
function Ticket() {
  return <div className="ticket-shell content-width">
    <div className="ticket" role="group" aria-label="Boleto de viaje">
      <TicketTrain/>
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
  const positions=useRef<number[]>([]);
  const cycleWidth=useRef(0);
  const resumeAt=useRef(0);
  const touching=useRef(false);
  const [current,setCurrent]=useState(0);
  const [steps,setSteps]=useState(1);
  const [copies,setCopies]=useState(0);
  const looping=copies>0;
  const visible=useInView(track,{amount:0.3});
  const reduced=useSyncExternalStore(watchMotionPreference,()=>window.matchMedia(motionPreference).matches,()=>false);

  useEffect(()=>{
    const node=track.current;
    if(!node)return;
    const syncCurrent=()=>{
      if(!positions.current.length)return;
      const width=cycleWidth.current;
      const left=width?node.scrollLeft%width:node.scrollLeft;
      const closest=positions.current.reduce((best,position,index)=>{
        return Math.abs(left-position)<Math.abs(left-positions.current[best])?index:best;
      },0);
      const nearStart=width&&width-left<Math.abs(left-positions.current[closest]);
      setCurrent(nearStart?0:closest);
    };
    const syncPositions=()=>{
      const cards=Array.from(node.querySelectorAll<HTMLElement>('.product:not([data-copy])'));
      const first=cards[0]?.getBoundingClientRect();
      const last=cards.at(-1)?.getBoundingClientRect();
      if(!first||!last)return;
      const max=Math.max(0,last.right-first.left-node.clientWidth);
      const offsets=cards.map(card=>card.getBoundingClientRect().left-first.left);
      const step=offsets[1]??0;
      const gap=Math.max(0,step-first.width);
      // Repeat enough cards to fill even when the whole catalog fits on a wide screen.
      const repetitions=!reduced&&step>0?Math.ceil((node.clientWidth+step+gap+1)/(cards.length*step)):0;
      const copy=node.querySelector<HTMLElement>('[data-copy]');
      cycleWidth.current=repetitions&&copy?copy.getBoundingClientRect().left-first.left:0;
      positions.current=repetitions?offsets:Array.from(new Set(offsets.map(offset=>Math.min(max,offset))));
      setCopies(repetitions);
      setSteps(positions.current.length);
      syncCurrent();
    };
    const observer=new ResizeObserver(syncPositions);
    observer.observe(node);
    node.addEventListener('scroll',syncCurrent,{passive:true});
    syncPositions();
    return ()=>{observer.disconnect();node.removeEventListener('scroll',syncCurrent);};
  },[products.length,copies,reduced]);

  useEffect(()=>{
    const node=track.current;
    if(!node||!visible||!looping||reduced)return;
    let left=node.scrollLeft;
    let previous=performance.now();
    let frame:number;
    const advance=(now:number)=>{
      const elapsed=Math.min(now-previous,50);
      previous=now;
      const width=cycleWidth.current;
      const focused=document.activeElement;
      const keyboardLink=focused?.matches('.product-link:focus-visible')&&node.contains(focused);
      const manual=touching.current||now<resumeAt.current||keyboardLink;
      if(!width||manual){
        left=node.scrollLeft;
      }else{
        // Keep subpixel progress between frames when the browser rounds scrollLeft.
        if(Math.abs(node.scrollLeft-left)>1)left=node.scrollLeft;
        const speed=Math.max(26,(positions.current[1]??0)/7);
        left=(left+speed*elapsed/1000)%width;
        node.scrollLeft=left;
      }
      frame=requestAnimationFrame(advance);
    };
    frame=requestAnimationFrame(advance);
    return ()=>cancelAnimationFrame(frame);
  },[looping,reduced,visible]);

  const go=useCallback((index:number)=>{
    const node=track.current;
    const count=positions.current.length;
    if(!node||count<2)return;
    const next=(index+count)%count;
    const width=cycleWidth.current;
    if(width&&node.scrollLeft>=width)node.scrollLeft%=width;
    if(width&&index<0&&node.scrollLeft<width/2)node.scrollLeft+=width;
    resumeAt.current=performance.now()+600;
    const afterLast=width&&node.scrollLeft>(width+positions.current[count-1])/2;
    const inNextCycle=width&&(index===count||(index===1&&afterLast));
    const left=positions.current[next]+(inNextCycle?width:0);
    node.scrollTo({left,behavior:reduced?'instant':'smooth'});
  },[reduced]);

  function finishTouch() {
    touching.current=false;
    resumeAt.current=performance.now()+500;
  }

  function onKey(event:KeyboardEvent) {
    const destinations:Record<string,number>={ArrowLeft:current-1,ArrowRight:current+1,Home:0,End:steps-1};
    if(event.key in destinations){event.preventDefault();go(destinations[event.key]);}
  }
  return <section id="ramos" className="destination" aria-labelledby="destination-title">
    <div className="content-width">
      <Reveal><Ornament title="Elige tu destino" id="destination-title"/></Reveal>
    </div>
    <Reveal delay={0.08}>
      {!products.length ? <p className="catalog-empty">Pronto anunciaremos los próximos destinos.</p> :
      <div className="carousel" role="region" aria-label="Carrusel de ramos" aria-roledescription="carrusel" onKeyDown={onKey}>
        {steps>1&&<button className="carousel-arrow arrow-prev" type="button" aria-label="Ramos anteriores" onClick={()=>go(current-1)}><ChevronLeft size={23}/></button>}
        <div ref={track} className="product-track" data-looping={looping} tabIndex={0} aria-label="Ramos disponibles"
          onTouchStart={()=>{touching.current=true;}} onTouchEnd={finishTouch} onTouchCancel={finishTouch}
          onWheel={event=>{if(event.deltaX||event.shiftKey)resumeAt.current=performance.now()+500;}}>
          {Array.from({length:copies+1},()=>products).flat().map((product,index)=>{
            const href=whatsappHref(number,productMessage(product));
            const copy=index>=products.length;
            return <article id={copy?undefined:'ramo-'+product.id} className="product" key={copy?`${Math.floor(index/products.length)}-${product.id}`:product.id} data-copy={copy||undefined} aria-hidden={copy||undefined}>
              <a className="product-link" href={href||'#reservar'} target={href?'_blank':undefined} rel={href?'noopener noreferrer':undefined} tabIndex={copy?-1:undefined} aria-label={'Consultar por '+product.name} aria-describedby={copy?undefined:'stock-'+product.id}>
                <div className="product-photo"><Image src={product.imageUrl} alt={'Ramo '+product.name+' de flores de satén'} fill sizes="(max-width:355px) 76vw, (max-width:560px) 270px, (max-width:678px) 42vw, 285px" unoptimized={product.imageUrl.startsWith('/media/')}/></div>
                <div className="product-caption">
                  <h3>{product.name}</h3>
                  <div><span>S/ {new Intl.NumberFormat('es-PE',{maximumFractionDigits:2,minimumFractionDigits:Number.isInteger(product.price)?0:2}).format(product.price)}</span><span className="product-arrow" aria-hidden="true"><ArrowRight size={13}/></span></div>
                  <p id={copy?undefined:'stock-'+product.id} className={'product-stock '+(product.stock===0?'sold-out':'')}>
                    {product.stock==null?'Stock por confirmar':product.stock===0?'Agotado':product.stock===1?'1 disponible':product.stock+' disponibles'}
                  </p>
                </div>
              </a>
            </article>;
          })}
        </div>
        {steps>1&&<button className="carousel-arrow arrow-next" type="button" aria-label="Siguientes ramos" onClick={()=>go(current+1)}><ChevronRight size={23}/></button>}
        {steps>1&&<div className="carousel-dots" aria-label="Posición del carrusel">{Array.from({length:steps},(_,i)=><button type="button" key={i} aria-current={current===i?'true':undefined} aria-label={'Ir a la posición '+(i+1)} onClick={()=>go(i)}><span/></button>)}</div>}
        <p className="price-note">Precios referenciales</p>
      </div>}
    </Reveal>
  </section>;
}
function BouquetIcon() {
  return <svg viewBox="0 0 72 72" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 26 35 55 58 25M22 29l13 26 13-26M35 27v27m-7 11 7-9 7 9m-12-12-12 7 11 1m12-8 12 7-11 1M35 55l-4 14m4-14 4 14"/><path d="M16 27c-5-1-7-6-3-9-4-3 1-8 5-5 0-5 7-5 8 0 4-2 7 3 4 6 3 4-2 8-5 7-2 4-6 4-9 1Zm32 1c-5-1-7-6-3-9-4-3 1-8 5-5 0-5 7-5 8 0 4-2 7 3 4 6 3 4-2 8-5 7-2 4-6 4-9 1ZM31 20c-5-1-6-6-2-8-3-4 1-8 5-6 1-5 8-5 9 0 4-2 7 3 3 6 3 3 0 8-4 8-1 4-8 4-11 0Z"/><circle cx="21" cy="20" r="2"/><circle cx="53" cy="21" r="2"/><circle cx="37" cy="13" r="2"/></svg>;
}
function Reservation() {
  return <section id="reservar" className="reserve" aria-labelledby="reserve-title"><div className="content-width">
    <Reveal><Ornament title="Cómo reservar" id="reserve-title"/></Reveal>
    <Reveal delay={0.08}>
    <ol className="reserve-steps">
      <li><BouquetIcon/><p>1. Elige tu ramo</p></li>
      <li><CalendarCheck2 aria-hidden="true"/><p>2. Reserva con al menos 3 días<br/> de anticipación</p></li>
      <li><CreditCard aria-hidden="true"/><p>3. Adelanta el 50 %<br/> del importe para confirmar</p></li>
    </ol>
    </Reveal>
  </div></section>;
}
function Shipping({contact,city}:{contact?:string;city:string}) {
  return <section id="envios" className="shipping" aria-labelledby="shipping-title">
    <div className="shipping-picture"><Image src="/images/envios.webp" alt="Caja artesanal de regalo con un ramo de satén, un lazo vino y un boleto" fill sizes="(max-width: 700px) 94vw, (max-width: 1340px) 49vw, 662px"/></div>
    <Reveal className="shipping-copy"><h2 id="shipping-title"><MapPin aria-hidden="true"/>Desde {city}, con amor</h2><p>Delivery en {city} y envíos a todo el Perú.</p>
    <WhatsAppLink href={contact}>Consultar por WhatsApp</WhatsAppLink></Reveal>
  </section>;
}
function Footer({settings,contact}:{settings:Catalog['settings'];contact?:string}) {
  const tel=settings.phone.replace(/[^+\d]/g,'');
  const hasSocials=Boolean(settings.instagram||settings.tiktok);
  const footer=useRef<HTMLElement>(null);
  const visible=useInView(footer,{amount:0.12});
  const {scrollYProgress}=useScroll({target:footer,offset:['start end','end end']});

  return <footer ref={footer} className="site-footer">
    <motion.div className="footer-reveal" data-visible={visible} style={{'--footer-progress':scrollYProgress} as MotionStyle}>
      <div className="content-width">
        <div className={'footer-grid'+(hasSocials?' has-socials':'')}>
          <a className="footer-brand" href="#inicio"><Mark/><span>{brand}</span></a>
          <div className="footer-details">
            <h2>Contacto</h2>
            {tel&&<a href={'tel:'+tel}><Phone size={17}/>{settings.phone}</a>}
            {contact&&<a href={contact} target="_blank" rel="noopener noreferrer"><WhatsApp size={18}/>WhatsApp</a>}
            <p><MapPin size={18}/>{settings.city}, Perú</p>
            {settings.address&&<p>{settings.address}</p>}
          </div>
          {hasSocials&&<div className="footer-details footer-socials">
            <h2>Síguenos</h2>
            {settings.instagram&&<a href={settings.instagram} target="_blank" rel="noopener noreferrer"><Instagram size={18}/>Instagram</a>}
            {settings.tiktok&&<a href={settings.tiktok} target="_blank" rel="noopener noreferrer"><Music2 size={18}/>TikTok</a>}
          </div>}
        </div>
        <p className="footer-slogan">{slogan}</p>
        <p className="copyright">© {localDate().slice(0,4)} {brand}. Todos los derechos reservados.</p>
      </div>
    </motion.div>
  </footer>;
}
export function Landing({initial}:{initial:Catalog}) {
  const {products,settings}=useLiveCatalog(initial);
  const contact=whatsappHref(settings.whatsapp,settings.whatsappMessage);
  return <div className="landing" id="inicio">
    <a className="skip-link" href="#principal">Ir al contenido</a>
    <Header contact={contact}/>
    <main id="principal"><Hero/><div className="catalog-background"><Ticket/><Carousel key={products.length>0?'catalogo':'vacio'} products={products} number={settings.whatsapp}/></div><Reservation/><Shipping city={settings.city} contact={contact}/></main>
    <Footer settings={settings} contact={contact}/>
  </div>;
}
