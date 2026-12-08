import type { Metadata } from 'next';
import { catalog, siteUrl } from '@/lib/server';
import { brand } from '@estacion/shared';
import { Landing } from '@/components/landing';
export const dynamic='force-dynamic';
export const metadata:Metadata={alternates:{canonical:'/'}};
export default async function Home() {
  const data=await catalog();
  const graph={
    '@context':'https://schema.org',
    '@graph':[
      {'@type':'Florist','@id':siteUrl+'/#negocio',name:brand,url:siteUrl,image:siteUrl+'/images/hero.webp',
        telephone:data.settings.phone||undefined,areaServed:['Trujillo','Perú'],
        address:{'@type':'PostalAddress',addressLocality:data.settings.city,addressCountry:'PE',streetAddress:data.settings.address||undefined},
        sameAs:[data.settings.instagram,data.settings.tiktok].filter(Boolean)},
      ...data.products.map(p=>({'@type':'Product',name:p.name,image:siteUrl+p.imageUrl,description:'Ramo artesanal de flores eternas de satén.',brand:{'@type':'Brand',name:brand},offers:{
        '@type':'Offer',url:siteUrl+'/#ramo-'+p.id,price:p.price,priceCurrency:'PEN',
        availability:p.stock==null?undefined:'https://schema.org/'+(p.stock===0?'OutOfStock':'InStock'),
      }})),
    ],
  };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(graph).replace(/</g,'\\u003c')}}/><Landing initial={data}/></>;
}
