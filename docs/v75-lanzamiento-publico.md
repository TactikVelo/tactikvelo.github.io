# v75 · Preparación del lanzamiento público
Fecha: 21-12-2026. Web v75; Race Display v55 no modificado.

## Medición de partida (solo lectura)
- 2 cuentas confirmadas; 1 biblioteca remota.
- Tamaño total PostgreSQL medido: 20.068.019 bytes (~20 MB); relación de sincronización incluyendo índices y TOAST: 8.454.144 bytes. No son métricas de facturación de Supabase.
- RLS: autenticados no anónimos, lectura/escritura/borrado del propietario. Asesores de rendimiento y salud sin avisos; seguridad advierte que no está activada la detección de contraseñas filtradas. El acceso de la app es OTP, no contraseña.
- Plan gratuito publicado: 500 MB en base de datos, 5 GB de egress; consultar la cuota real del proyecto en el panel. Fuentes: https://supabase.com/pricing y https://supabase.com/docs/guides/auth/rate-limits.
- Una copia por usuario, límite de 48 MiB de JSON UTF-8. La cuota de disco no equivale al tamaño del JSON. El número de usuarios viable depende de datos, concurrencia, frecuencia de cambios y tráfico de descarga.

## v75
- En Mi cuenta: tamaño aproximado de biblioteca local y barra de uso; aviso desde el 80 %, mensaje al superar el máximo; no se transmite nada para calcularlo.
- Copia privada local y enlace a privacidad y solicitud de baja (no es eliminación automática). Las cuentas existentes no cambian.
- Reintentos automáticos tras fallos a los 2, 4, 8 y como máximo 15 minutos, siempre que se mantenga el consentimiento, esté en Inicio y se permita aplicar; si no hay conexión, no se intenta. Reintento manual disponible. Éxito reinicia el contador.
- Sin cambios SQL, configuración de correo, cuotas, datos, autorización, formato de nube o Garmin.

## Operación en crecimiento
1. Al aprobarse Garmin, enlazar su ficha pública y probar una descarga nueva desde otra cuenta y dispositivo compatible.
2. Verificar regularmente en Supabase: uso real de disco, egress, códigos de correo entregados y errores 429/5xx. Comprobar límites de Auth y del proveedor SMTP antes de campañas de invitación; no asumir que el correo actual permite altas masivas. Seguir https://supabase.com/docs/guides/auth/auth-smtp.
3. Umbrales internos propuestos: revisar capacidad al 60 % de cualquier cuota; preparar migración o ampliación al 80 %. No contratar ni subir de plan automáticamente. La app local debe seguir funcionando aunque la nube no esté disponible.
4. Si aumenta el uso, diseñar sincronización incremental por registros/archivos, revisiones y pruebas de recuperación en entorno separado; no reemplazar la tabla actual en caliente. La v75 todavía transfiere instantáneas completas al cambiar la biblioteca.
5. Formalizar gestión de solicitudes de acceso y baja; no exponer datos de cuentas a otros usuarios ni dar acceso administrativo al cliente web. Actualizar política si cambian finalidad o proveedores.
6. Publicación: pruebas CI en repo principal, integración, sincronizar fork público, verificar versión servida y política. Nunca mezclar versiones de web y Garmin sin comprobar compatibilidad.

No se han realizado pruebas masivas contra producción. No se garantiza un número de usuarios con el plan gratuito.
