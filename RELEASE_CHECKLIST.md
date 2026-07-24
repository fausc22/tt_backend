# Checklist de cierre de versión

## Bloqueantes antes de producción

- Backup restaurable de la base admin y de cada base tenant.
- `migrate:plan` sin checksum mismatch y `migrate:apply` sin errores.
- Secrets JWT de panel, superadmin, reservas y clientes con 32+ caracteres, todos distintos.
- `MP_CREDENTIALS_KEY`, `MP_WEBHOOK_SECRET`, Resend y Google configurados según `INTEGRATIONS.md`.
- CORS y dominios limitados a `tuturno.click`, `panel.tuturno.click`, `admin.tuturno.click`, subdominios/hosts públicos autorizados y staging.
- API, scheduler y worker de notificaciones activos; healthchecks y logs sin PII/credenciales.

## Smoke test por tenant

1. Landing resuelve el tenant correcto y devuelve sólo sus datos/secciones activas.
2. Reserva invitada con uno y varios servicios; opcionalmente productos; no permite sobreventa ni doble turno concurrente.
3. Confirmación abre usando `token` y `gestionSig` devueltos por la creación.
4. Registro tradicional, verificación de email, login, recuperación de contraseña y Google.
5. Perfil muestra historial, beneficios y créditos por servicio sin mezclar tenants.
6. Pago online de prueba y webhook idempotente; pago manual/split en checkout del panel.
7. Membresía sandbox: alta, webhook autorizado, acreditación única y canje; productos/propina se pagan aparte.
8. Programa de fidelidad: una sola visita/puntos por turno, premio al umbral y reseña sólo para turno completado.
9. Horario partido, excepción y bloqueo producen disponibilidad esperada en la zona horaria del tenant.
10. Recordatorio fijo de 24 h y segundo recordatorio con anticipación configurable.

## Despliegue gradual

- Activar primero un tenant piloto y mantener el segundo oculto.
- Medir errores 4xx/5xx, latencia p95, reservas iniciadas/completadas, pagos aprobados y notificaciones fallidas.
- No activar paquetes `UNICA`; el backend responde `PACKAGE_CHECKOUT_REQUIRED` hasta completar ese flujo.
- Tener rollback de aplicación y restauración de backup documentados. Las migraciones de datos no deben revertirse borrando bases.

## Limitación de validación local

`type-check` y `build` no requieren infraestructura y deben quedar verdes. Las suites HTTP/integración necesitan MySQL de pruebas y capacidad de escuchar un puerto local; si el runner no los ofrece, ejecutarlas en CI/staging antes del corte.
