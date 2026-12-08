import type { Metadata } from 'next';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/cormorant-garamond/latin-700.css';
import '@fontsource/cormorant-garamond/latin-600-italic.css';
import '@fontsource/italianno/latin-400.css';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-600.css';
import './globals.css';
import { brand } from '@estacion/shared';
const description='Ramos eternos hechos a mano en Trujillo. Rosas de satén, regalos personalizados, delivery en Trujillo y envíos a todo el Perú.';
export const metadata:Metadata={
  metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL||'http://localhost:3000'),
  applicationName:brand,
  title:{default:'Ramos eternos en Trujillo | '+brand,template:'%s | '+brand},description,
  keywords:['ramos eternos en Trujillo','flores eternas en Trujillo','ramos de rosas de satén','regalos personalizados en Trujillo','delivery de flores eternas','ramos artesanales en Perú'],
  openGraph:{title:brand,siteName:brand,description,type:'website',locale:'es_PE',images:[{url:'/images/hero.webp',width:2560,height:1440,alt:'Ramo artesanal de satén en un tren vintage'}]},
  twitter:{card:'summary_large_image'},
};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="es-PE" data-scroll-behavior="smooth"><body>{children}</body></html>;
}
