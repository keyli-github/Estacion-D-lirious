alter table public.business_settings alter column whatsapp_message
  set default '¡Hola, Estación D’delirious! Quisiera consultar por un ramo y las opciones de entrega.';

with messages as (
  select id, whatsapp_message as original,
    regexp_replace(whatsapp_message, '\mEstaci[oó]n D[''’](de)?lirious\M', 'Estación D’delirious', 'gi') as revised
  from public.business_settings
)
update public.business_settings as settings
set whatsapp_message = messages.revised
from messages
where settings.id = messages.id and settings.whatsapp_message = messages.original
  and messages.revised <> messages.original and char_length(messages.revised) <= 800;
