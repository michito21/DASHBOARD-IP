# Dashboard Comercial IP

Next.js + Kommo CRM. Las consultas se realizan desde el servidor, sin base de datos adicional.

## Desarrollo local

1. Usar Node.js 24 LTS (recomendado para CI y Vercel).
2. Ejecutar `npm ci`.
3. Copiar `.env.example` a `.env.local` y configurar las credenciales sin compartirlas.
4. Ejecutar `npm run dev` y abrir http://localhost:3000/dashboard.

## Validación

- `npm run lint`
- `node --test tests/kommo-request-policy.test.mjs`
- `npm run build`

GitHub Actions realiza estas comprobaciones en pushes a main y pull requests. No requiere credenciales de Kommo ni de Vercel.

## Despliegue

Mantener el proyecto de Vercel conectado al repositorio. Configurar Node.js 24.x y las variables `KOMMO_SUBDOMAIN` y `KOMMO_ACCESS_TOKEN` exclusivamente en Vercel. El dashboard está deshabilitado por defecto en producción. Antes de habilitarlo, verificar que el plan permita el uso previsto y configurar Deployment Protection para evitar exponer indicadores reales. No confundir un repositorio privado con un sitio privado.

Después de verificar las condiciones de acceso, fijar `DASHBOARD_ENABLE_PRODUCTION=true` en el entorno de producción y desplegar de nuevo. El enlace raíz dirige al dashboard. No hay un sistema de usuarios en la aplicación.

La integración Git de Vercel realiza despliegues. CI valida los cambios; para impedir despliegues de código no validado, proteger main y exigir el check Validate dashboard cuando el plan de GitHub lo permita.

## Límites

El periodo máximo es de siete días. La caché existente se renueva mediante el dashboard cada cinco minutos. El control de peticiones es por proceso: no coordina múltiples instancias serverless ni aplicaciones externas. Los reintentos son limitados; no se reintentan 401/403. No se incluyen tokens ni datos reales en GitHub Actions.
