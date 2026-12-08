'use client';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Globe2, MapPin, Phone, Save } from 'lucide-react';
import type { BusinessSettings } from '@estacion/types';
import { settingsSchema } from '@estacion/shared';
import { announceCatalogChange } from '@/lib/catalog-events';
import { Failure, Field, Loading, PageHeading, errorMessage, sendJson, useQuery, useToast } from './ui';
function SettingsForm({settings}:{settings:BusinessSettings}) {
  const {register,handleSubmit,reset,formState:{errors,isSubmitting,isDirty}}=useForm<BusinessSettings>({resolver:zodResolver(settingsSchema),defaultValues:settings});
  const [error,setError]=useState('');
  const notify=useToast();
  async function save(fields:BusinessSettings) {
    setError('');
    try {const saved=await sendJson<BusinessSettings>('settings',fields);reset(saved);announceCatalogChange();notify('Información comercial actualizada.');}
    catch(error){setError(errorMessage(error));}
  }
  return <form className="settings-form" onSubmit={handleSubmit(save)}>
    <section className="panel settings-section"><h2><Phone size={19}/>Teléfonos y WhatsApp</h2><div className="form-grid">
      <Field label="Teléfono fijo" error={errors.phone?.message}><input type="tel" maxLength={30} placeholder="(044) 000 000" {...register('phone')}/></Field>
      <Field label="Número de WhatsApp" error={errors.whatsapp?.message}><input type="tel" maxLength={25} placeholder="+51XXXXXXXXX" {...register('whatsapp')}/></Field>
      <Field label="Mensaje predeterminado de WhatsApp" wide error={errors.whatsappMessage?.message}><textarea rows={3} maxLength={800} {...register('whatsappMessage')}/></Field>
    </div></section>
    <section className="panel settings-section"><h2><Globe2 size={19}/>Redes sociales</h2><div className="form-grid">
      <Field label="Instagram" error={errors.instagram?.message}><input type="url" maxLength={300} placeholder="https://www.instagram.com/…" {...register('instagram')}/></Field>
      <Field label="TikTok" error={errors.tiktok?.message}><input type="url" maxLength={300} placeholder="https://www.tiktok.com/@usuario" {...register('tiktok')}/></Field>
    </div></section>
    <section className="panel settings-section"><h2><MapPin size={19}/>Ubicación</h2><div className="form-grid">
      <Field label="Ciudad" error={errors.city?.message}><input required maxLength={100} {...register('city')}/></Field>
      <Field label="Dirección (opcional)" error={errors.address?.message}><input maxLength={200} {...register('address')}/></Field>
    </div></section>
    {error&&<p className="admin-error" role="alert">{error}</p>}
    <div className="settings-actions"><button className="a-button primary" disabled={isSubmitting||!isDirty}><Save size={17}/>{isSubmitting?'Guardando…':'Guardar cambios'}</button></div>
  </form>;
}
export function SettingsPage(){
  const {data,error,loading,refresh}=useQuery<BusinessSettings>('settings');
  return <><PageHeading title="Contacto y redes" subtitle="Edita los datos y enlaces de contacto visibles en tu sitio web."/>
    {loading?<Loading/>:error?<Failure message={error} retry={refresh}/>:data&&<SettingsForm settings={data}/>}
  </>;
}
