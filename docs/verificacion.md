# Verificación en el entorno de entrega

## Revisado

- TypeScript y compilación de `packages/shared` y NestJS con las dependencias disponibles en la caché.
- ESLint del código fuente del monorepo.
- Ocho pruebas automatizadas. Verificaron la API local, la protección de acceso y de comprobantes, los ramos, la publicación de imágenes, las exportaciones PDF y Excel, los importes, la zona horaria, los periodos y la construcción de enlaces a WhatsApp.
- SQL ejecutado dos veces en PostgreSQL embebido. Se comprobó que las políticas filtran productos y datos financieros, que la configuración comercial persiste, que se registran cambios en auditoría y que los comprobantes se vinculan a los movimientos.
- Arranque en modo producción con `DEMO_MODE=true`. NestJS rechazó esa configuración.
- Playwright con Chromium en escritorio a 1440 px y móvil a 393 px. Se comprobaron el menú, las anclas, la galería, las flechas, el teclado, el autoplay, la pausa, el deslizamiento táctil, el enlace de WhatsApp y el acceso a las rutas administrativas. La revisión visual corrigió el desbordamiento móvil y ajustó la proporción del hero.

## Capturas

Las capturas de esta entrega usan las fuentes de respaldo del CSS porque Fontsource no estaba en la caché del entorno. Al instalar todas las dependencias, el sitio usa Cormorant Garamond, Italianno y DM Sans, y el panel usa Inter.

| Vista | Escritorio | Móvil |
| --- | --- | --- |
| Landing | [Captura](capturas/landing-escritorio.png) | [Captura](capturas/landing-movil.png) |
| Acceso a administración | [Captura](capturas/acceso-escritorio.png) | [Captura](capturas/acceso-movil.png) |

## Pendiente de validar

El entorno rechazó el acceso a npm. La instalación completa con pnpm, la verificación completa de tipos y compilación de Next.js, y las pruebas y capturas del panel autenticado requieren una instalación con acceso al registro. La caché local no contenía React Hook Form, sus resolvers, Recharts ni las fuentes. El proyecto incluye la suite integral de Playwright para ejecutar esa validación.

No se usaron credenciales de un proyecto Supabase. Quedan por verificar Supabase Auth, los buckets y las políticas en tu proyecto, y los despliegues en Vercel y Railway o Render. Se recibieron las referencias de landing e identidad. El panel sigue las especificaciones textuales.
