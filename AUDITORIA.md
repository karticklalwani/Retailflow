# Auditoría quirúrgica — Retail Flow V1.4.1

## Resultado

Se revisaron los archivos exactos de V1.4 en ZIP y la migración TXT. Dos revisores técnicos independientes (servidor/SQL y frontend) contrastaron el código; se ejecutaron las 27 pruebas originales y se reprodujeron seis defectos. Se creó una versión correctiva, sin editar el ZIP anterior, GitHub, Vercel o el Supabase de producción.

## Hallazgos y correcciones

| Prioridad | Hallazgo original | Corrección en 1.4.1 |
|---|---|---|
| Alta | Una pestaña con datos antiguos podía volver a persistir la clave tras cerrar administración en otra. | Registros separados de acceso, credencial y caché; las escrituras de caché no contienen la clave. Comprobación del acceso actual antes de escribir y tras la respuesta. |
| Alta | El fast path local podía prevalecer sobre un respaldo más reciente con una clave antigua. | No se restaura ninguna clave de los registros legacy ni de IndexedDB. El respaldo de sala utiliza una marca temporal y tombstone para desconexión. La clave personal se conserva exclusivamente en localStorage. |
| Alta | En modo sin conexión se ocultaba el cierre de administrador, aunque la clave se conservaba. | Cierre disponible cuando existe la clave, incluso offline. Aviso explícito si el almacenamiento impide borrarla; en ese caso se debe revocar la clave en Supabase antes de entregar el móvil. |
| Alta | Una respuesta pendiente de escritura podía volver a habilitar administración con la página oculta. | Validación de generación, red y visibilidad, sin reintentos tras cambios de ciclo de vida; se vuelve a leer la sala al regresar. |
| Media | Una transcripción provisional después de un error podía habilitar la confirmación. | Solo un resultado final sin error se interpreta automáticamente. Si el audio es parcial, requiere revisión manual. |
| Media | El aviso de audio podía continuar cuando desaparecía el siguiente vendedor. | Se cancela la pronunciación anterior al vaciarse la cola, salir, desconectar, cambiar sala o perder la conexión. |
| Media | Una invitación inválida podía guardarse antes de comprobarla. | Se comprueba el servidor antes de persistir el nuevo acceso. |
| Media | El cambio de clave pública en otra pestaña no era parte de la identidad. | La identidad de la sala incluye URL, token y clave pública. Un cambio invalida los permisos anteriores. |
| Alta preventiva | La migración no comprobaba la partición de vendedores de las salas reales ni la conservación de sus datos. | Validación estructural antes de tocar los datos y comparación de cola, fuera, equipo, atenciones e historial después. Abortará y revertirá la transacción si detecta inconsistencias. |
| Alta preventiva | Una llamada antigua iniciada antes del mantenimiento podía quedar pendiente. | Bloqueo explícito de mantenimiento con timeout; se eliminan RPC antiguas (incluidas las de la V1.4 original) y se instala una protección para impedir cambios de estado sin registro de administrador, identificador y versión. |
| Media | Un lector podía adquirir el bloqueo de la fila antes de comprobar su clave, y rotar una clave no coordinaba el bloqueo. | Se verifica la clave antes de bloquear y nuevamente después; la recuperación de administrador adquiere el mismo bloqueo de sala. |

El código mantiene la lógica FIFO por finalización confirmada, cliente recurrente normal, movimiento a posición intermedia y controles de lectura exclusiva para cinco vendedores.

## Evidencia
- 27/27 pruebas originales pasaron antes de corregir.
- Los seis defectos fueron reproducidos por el revisor frontend con el entorno simulado.
- 38/38 pruebas Node de la versión corregida (incluye 11 regresiones adicionales y 5.000 transiciones).
- Validación de sintaxis JavaScript, comprobación de IDs HTML y prueba de integridad ZIP.
- La migración contiene pruebas SQL aisladas y validaciones de las salas reales; todavía no se han ejecutado en PostgreSQL. Las comprobaciones de SQL de Node son estáticas.
- Sin ejecutable Chromium operativo ni servidor PostgreSQL local. No hay prueba real de Safari, micrófono, Realtime ni carga en Vercel. No hay medición de latencia real. Los mocks no sustituyen esos ensayos.

## Decisión de despliegue
No utilizar V1.4 original. La V1.4.1 es la candidata corregida para probar en un proyecto de Supabase de prueba antes de instalar. Antes de ejecutar la migración de producción, guardar y comprobar una copia de seguridad privada, cerrar las apps de todos los teléfonos y verificar el proyecto correcto. Si la migración falla, no subir los archivos web. Después, desplegar en Vercel y hacer las pruebas con dos administradores y un lector.

Las credenciales de administrador siguen siendo claves portadoras separadas, no cuentas personales MFA. El borrado forzado por el navegador puede requerir volver a introducirlas. Si un navegador no permite borrar una clave local, la revocación en Supabase es necesaria para dejarla sin efecto. No se garantiza el reconocimiento de voz en todos los navegadores.
