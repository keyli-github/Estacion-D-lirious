alter table public.business_settings alter column whatsapp_message
  set default '¡Hola, Estacion D''lirious! Quisiera consultar por un ramo y las opciones de entrega.';

update public.business_settings
set whatsapp_message=regexp_replace(whatsapp_message, 'Estaci[oó]n D[''’]delirious', 'Estacion D''lirious', 'gi')
where whatsapp_message ~* 'Estaci[oó]n D[''’]delirious';
