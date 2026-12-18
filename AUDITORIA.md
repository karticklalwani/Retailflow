# Revisión V1.3.2
Origen: V1.3.1 entregada anteriormente.
Cambios mínimos: finalización independiente sincronizada, identificador de atención, reintento idempotente, comprobación del protocolo, validación de datos recuperados, resultado explícito de atención. Sin cambios de orden inicial de empleados ni de estilo.

Validado localmente:
- Sintaxis JavaScript (Node).
- 25 pruebas de lógica, persistencia y transporte simulado; 3.000 transiciones.
- Coincidencia de definiciones de funciones con el SQL de instalación y migración.
- Correspondencia de identificadores HTML y referencias JavaScript.
- Revisión de configuración Vercel y ausencia de claves secretas literales.

No validado localmente:
- PostgreSQL/Supabase real: no hay ejecutable PostgreSQL. La migración incluye pruebas de servidor en una sala temporal, dentro de la misma transacción; si fallan, la migración se revierte. No utilizar en tienda si el SQL Editor informa errores.
- Navegador real: Chromium no pudo iniciarse en el entorno. Probar Safari en dos teléfonos, recargar, cambiar de Wi-Fi a 5G, finalizar dos atenciones distintas y presionar asignar simultáneamente.
- No se ha modificado GitHub, Vercel ni Supabase reales.

Límites: el orden entre teléfonos corresponde a las operaciones confirmadas por el servidor, no a un reloj físico exacto del momento en que sale el cliente. Todos los que tienen acceso a la sala pueden modificar turnos y reiniciar; no hay identidades ni permisos individuales. Las dos capas de almacenamiento del navegador no garantizan la sesión si se borran datos o se cambia de dominio. El enlace privado de sala permite recuperar el acceso.
