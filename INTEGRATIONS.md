# Integraciones de producción

Este documento enumera las credenciales externas que no deben guardarse en Git. Copiar `.env.example` al gestor de secretos del servidor y aplicar las migraciones antes de activar funcionalidades.

## Resend

1. Verificar `tuturno.click` en Resend y publicar los registros DNS SPF/DKIM indicados por el proveedor.
2. Crear una API key restringida a envío.
3. Configurar:

```env
EMAIL_PROVIDER=resend
RESEND_API_KEY=re_xxxxxxxxx
RESEND_FROM=TuTurno <notificaciones@tuturno.click>
CLIENT_BASE_SCHEME=https
CLIENT_BASE_HOST=tuturno.click
```

Resend se usa para notificaciones y para verificación/recuperación de cuentas de clientes. En `EMAIL_PROVIDER=log` los mensajes sólo se registran y los enlaces no llegan al usuario.

## Mercado Pago

Cada tenant configura su `mp_access_token` desde políticas de pago. El backend lo cifra en reposo; generar una clave de 32 bytes y configurarla antes de volver a guardar credenciales:

```bash
openssl rand -base64 32
```

```env
MP_CREDENTIALS_KEY=<base64-generado>
MP_WEBHOOK_SECRET=<firma-secreta-de-webhooks>
API_PUBLIC_URL=https://api.tuturno.click
```

En Mercado Pago registrar el webhook HTTPS:

```text
https://api.tuturno.click/api/webhooks/mercadopago
```

Los checkouts agregan `?tenant=<slug>` a `notification_url`. Activar eventos de pagos y suscripciones/preapproval. Probar primero con credenciales de prueba y cuentas comprador/vendedor diferentes. Nunca usar un access token del marketplace como token compartido entre comercios.

Las membresías recurrentes crean una preapproval y acreditan los servicios definidos en el plan de forma idempotente cuando la suscripción queda autorizada. Los planes `UNICA` están deliberadamente bloqueados hasta implementar su checkout de paquete independiente.

## Google Identity

Crear un OAuth Client ID tipo Web y registrar los orígenes reales de cada landing. Configurar:

```env
GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
```

El frontend envía el ID token a `POST /api/public/customer/google`; el backend valida audiencia, email verificado y emisor mediante Google.

## OpenCage

Configurar `OPENCAGE_API_KEY`. La clave debe vivir sólo en backend; el panel consume el endpoint de geocodificación existente y nunca llama OpenCage directamente.

## WhatsApp worker

El worker Baileys es un proceso separado y persistente:

```bash
npm run worker:notifications
```

Persistir `BAILEYS_AUTH_PATH` en un volumen privado, ejecutar una única réplica por sesión y proteger permisos del directorio. El panel consulta el estado persistido y puede solicitar reconexión; el QR debe verse sólo por usuarios autorizados del tenant.

## Migraciones y procesos

Antes del deploy:

```bash
npm run migrate:plan
npm run migrate:apply
npm run type-check
npm run build
```

Procesos requeridos: API, `worker:notifications` y `scheduler`. Hacer backup por tenant antes de migrar y ejecutar primero sobre staging o un clon anonimizado.
