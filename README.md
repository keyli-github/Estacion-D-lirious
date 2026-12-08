# Estación D’delirious

Catálogo de ramos eternos de satén en Trujillo y panel privado para administrar productos, contactos y movimientos financieros. Las reservas se coordinan por WhatsApp con al menos tres días de anticipación y un adelanto del 50 %.

## Desarrollar en local

Requiere Node.js 22.18 o superior y pnpm 11.17.0. Con pnpm disponible en la terminal, ejecuta estos comandos desde la raíz.

```sh
pnpm install
pnpm dev
```

- Sitio público en http://localhost:3000.
- Administración en http://localhost:3000/admin. Usa **Entrar en modo demostración**.
- API NestJS en http://localhost:4000. Comprueba el estado en `/health`.

`pnpm dev` activa la demostración cuando `DEMO_MODE` no está definido. El modo usa `apps/api/.demo/` para guardar cambios en productos, contactos, movimientos y adjuntos. La primera carga crea un catálogo y movimientos de muestra. El teléfono de demostración es un número de ejemplo. La sesión local caduca al reiniciar la API y la aplicación impide iniciar la demostración en producción.

## Conectar Supabase

1. Crea tu proyecto de Supabase. Abre **SQL Editor** y ejecuta el contenido de [supabase/setup.sql](supabase/setup.sql). Puedes volver a ejecutarlo sin reemplazar los datos comerciales. Para un flujo con Supabase CLI, aplica en su lugar la migración equivalente en `supabase/migrations/`.
2. Copia `apps/api/.env.example` a `apps/api/.env` y `apps/web/.env.example` a `apps/web/.env.local`. Usa los valores de tu proyecto y establece `DEMO_MODE=false` en la API.
3. Crea el primer administrador siguiendo los pasos de abajo.
4. Para publicar los seis ramos de muestra con sus fotos, ejecuta `pnpm seed:products`. El comando carga los WebP y conserva los ramos existentes. `supabase/seed.sql` es una alternativa si ya cargaste las imágenes bajo las rutas `seed/*.webp`.
5. Reinicia `pnpm dev`, entra en `/admin` y completa **Contacto y redes**. Verifica que el catálogo y el enlace de una tarjeta usen el nombre, el precio y el WhatsApp actuales.

Edita el stock en **Ramos del carrusel**. Dejar el campo vacío muestra «Stock por confirmar» y guardar cero muestra «Agotado». La landing solicita un catálogo actualizado cuando recibe un aviso de Supabase Realtime. Si ya aplicaste la migración inicial, aplica las migraciones pendientes antes de actualizar la API.

| Archivo | Variables |
| --- | --- |
| `apps/api/.env` | `DEMO_MODE=false`, `PORT`, `FRONTEND_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_TIMEZONE=America/Lima`, `APP_CURRENCY=PEN` |
| `apps/web/.env.local` | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL` |

Usa la clave pública publishable o anon en las variables que terminan en `ANON_KEY`. Configura la clave privada secret o `service_role` en `SUPABASE_SERVICE_ROLE_KEY`, que solo usa la API y la carga de productos. Las fotos de ramos se guardan en `products` y se sirven al público desde la API únicamente mientras el ramo está publicado. El bucket `branding` admite lectura pública. El bucket `receipts` es privado y el panel sirve sus archivos con una sesión validada. La interfaz acepta archivos de hasta 4 MB y transforma las fotos del catálogo a WebP.

### Crear el primer administrador

1. Abre **Authentication → Users** en Supabase, añade tu usuario de confianza con una contraseña propia y confirma el correo. En **URL Configuration**, define la URL del sitio publicado y conserva `http://localhost:3000` durante el desarrollo.
2. Copia el UUID del usuario. Ejecuta la siguiente consulta en **SQL Editor**, reemplazando el UUID por el que copiaste.

```sql
insert into public.profiles (id, role)
values ('00000000-0000-0000-0000-000000000000'::uuid, 'admin')
on conflict (id) do update set role = excluded.role;
```

Para revocar el acceso, cambia el rol a `viewer` desde SQL Editor. El rol se consulta en cada solicitud administrativa. Si el negocio no necesita altas públicas, puedes deshabilitar el registro público en la configuración de Auth. El acceso del panel usa las cuentas que creas allí.

## Despliegue

**Railway.** Crea un servicio desde el repositorio, apunta la configuración a `railway.toml` en la raíz y usa el dominio HTTPS generado. El Dockerfile compila el paquete compartido y NestJS. Configura las variables privadas en Railway y `FRONTEND_URL` con el origen HTTPS exacto de Vercel. Comprueba el endpoint `/health`.

**Render.** Alternativamente, usa [render.yaml](render.yaml) como Blueprint o configura un Web Service Docker con `apps/api/Dockerfile` y contexto en la raíz. Completa las variables privadas y usa el dominio HTTPS del servicio como URL de la API.

**Vercel.** Importa el mismo repositorio, selecciona `apps/web` como Root Directory y **Next.js** como framework. Habilita **Include source files outside of the Root Directory** para que el proceso de build acceda a los paquetes compartidos. Configura las variables públicas del frontend. `NEXT_PUBLIC_API_URL` debe apuntar a la API HTTPS y `NEXT_PUBLIC_SITE_URL` al dominio canónico. Actualiza también `FRONTEND_URL` en la API cuando sepas el dominio definitivo. Publica con `DEMO_MODE=false` en la API.

## Verificación

```sh
pnpm build
pnpm typecheck
pnpm lint
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
```

Las pruebas unitarias cubren importes, periodos, zona horaria y WhatsApp. La prueba de SQL ejecuta la migración dos veces en PostgreSQL embebido con esquemas de Auth y Storage preparados para pruebas. Ejecuta Playwright con el servidor de desarrollo detenido. La suite arranca la aplicación con datos locales y crea capturas en `docs/capturas/`.

- [Recursos visuales y prompts](docs/recursos-visuales.md)
- [Verificación en el entorno de entrega](docs/verificacion.md)
