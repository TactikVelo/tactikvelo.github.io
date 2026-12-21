# Lanzamiento público (v73)

**Validación 21/12/2026:** entrega y verificación de OTP con una cuenta externa real; registro confirmado. Migración aplicada; pruebas RLS con cuentas sintéticas en transacción revertida y prueba REST de lectura/escritura/borrado de copia propia. La biblioteca de producción mantiene el mismo recuento y tamaño. La prueba no equivale a una prueba de carga.

- Una URL pública, cuenta por correo y biblioteca privada. No se requiere cuenta para probar localmente.
- RLS por `auth.uid()`, RPC invocador y bloqueo de sesiones anónimas. No se conceden permisos de administrador a los usuarios. No se modifican las filas existentes.
- Se mantiene el límite de 48 MiB y el control de revisiones. El perfil de navegador debe ser individual; este cambio no convierte el mismo perfil del navegador en una estación multiusuario. Las preferencias globales siguen almacenadas localmente.
- Configurar SMTP propio (o Send Email Hook) con proveedor elegido y remitente autorizado; confirmar correo, plantilla OTP numérica, registro habilitado, límites de Auth y protección antiabuso antes de publicar. El SMTP integrado limita destinatarios y volumen: https://supabase.com/docs/guides/auth/auth-smtp
- Conservar `supabase/tests/tactikvelo_public_registration.sql` para regresión en entorno de prueba tras aplicar la migración. Con dos correos externos reales, probar alta, reentrada, recuperación cruzada entre dispositivos y denegación de acceso a la copia de otra cuenta. Verificar que la copia de producción anterior se conserva.
- Publicar la misma revisión en el repositorio de desarrollo y en el fork de publicación `TactikVelo/tactikvelo.github.io`. Confirmar versión y acceso desde móvil.
- Para escalar: medir almacenamiento, tamaño medio de biblioteca, latencia, tasa de envío, abuso y costes antes de aumentar tráfico. Evolucionar a sincronización incremental por ruta, paginación y cuotas por cuenta/proyecto si el volumen lo requiere; no prometer capacidad ilimitada con el plan gratuito ni cargar toda la biblioteca en cada modificación indefinidamente.
