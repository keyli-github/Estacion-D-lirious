# Verificación en el entorno de entrega

## Revisado

- Instalación con pnpm, compilación de Next.js y NestJS, y verificación de TypeScript en el monorepo.
- ESLint del código fuente del monorepo.
- Ocho pruebas automatizadas. Verificaron la API local, la protección de acceso y de comprobantes, los ramos, la publicación de imágenes, las exportaciones PDF y Excel, los importes, la zona horaria, los periodos y la construcción de enlaces a WhatsApp.
- SQL ejecutado dos veces en PostgreSQL embebido. Se comprobó que las políticas filtran productos y datos financieros, que la configuración comercial persiste, que se registran cambios en auditoría y que los comprobantes se vinculan a los movimientos.
- Arranque en modo producción con `DEMO_MODE=true`. NestJS rechazó esa configuración.
- Playwright con Chromium en escritorio a 1440 px y móvil a 393 px. Se comprobaron el menú, las anclas, la galería, las flechas, el teclado, el autoplay, la pausa, el deslizamiento táctil, el enlace de WhatsApp y el acceso a las rutas administrativas. La revisión visual corrigió el desbordamiento móvil y ajustó la proporción del hero.
- Las ocho pruebas de Playwright pasaron. La suite cubre también el dashboard, los filtros, el registro de movimientos sin cantidad, los comprobantes, las exportaciones y la administración del catálogo y del contacto.

## Capturas

Las capturas del acceso a administración son las de la entrega inicial y usan las fuentes de respaldo. Las capturas de la landing y del panel se tomaron con las fuentes del proyecto y datos de demostración.

| Vista | Escritorio | Móvil |
| --- | --- | --- |
| Landing | [Captura](capturas/landing-escritorio.png) | [Captura](capturas/landing-movil.png) |
| Acceso a administración | [Captura](capturas/acceso-escritorio.png) | [Captura](capturas/acceso-movil.png) |
| Dashboard | [Captura](capturas/dashboard-escritorio.png) | [Captura](capturas/dashboard-movil.png) |
| Ingresos y gastos | [Captura](capturas/movimientos-escritorio.png) | [Captura](capturas/movimientos-movil.png) |
| Ramos del carrusel | [Captura](capturas/ramos-escritorio.png) | [Captura](capturas/ramos-movil.png) |

## Conexión real a Supabase

La CLI quedó enlazada al proyecto configurado. La migración `202612080001_initial.sql` se aplicó al remoto y se comprobaron los tres buckets. La API y la landing compilada sirvieron seis ramos y sus imágenes desde Supabase. El acceso público a los movimientos financieros fue rechazado y el registro de movimientos quedó vacío. Las claves se guardaron en los archivos locales ignorados por Git.

El inicio de sesión real del panel requiere crear y asignar el primer administrador. Queda configurar el número comercial de WhatsApp desde el panel. Se recibieron las referencias de landing e identidad y el panel sigue las especificaciones textuales.
