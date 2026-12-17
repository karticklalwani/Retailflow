# Retail Flow 1.2 — piloto móvil

Web HTML/CSS/JavaScript sin dependencias de ejecución, instalable en ningún dispositivo: basta un navegador. Rotación FIFO y registro diario, pausas, reincorporaciones, cesión, resultados de atención. El modo demo usa siete nombres genéricos; la sala real se inicia con los siete integrantes del equipo. No se publica el SQL ni los nombres reales en la web estática. Mantener el repositorio **privado** por contener el fichero de inicialización del equipo.

## Publicación
1. Crear un repositorio privado en GitHub llamado `retail-flow` (sin README inicial). Si se recibió el bundle Git, ejecutar `git clone Retail-Flow-v1.2.bundle retail-flow` y entrar en la carpeta. Si se recibió el ZIP de código, descomprimir y ejecutar `git init -b main`, `git add .`, `git commit -m "Retail Flow 1.2"`.
2. En la copia local configurar `git remote add origin https://github.com/TU_USUARIO/retail-flow.git` y `git push -u origin main`. Autenticarse en GitHub por sus mecanismos habituales, sin compartir claves en el chat.
3. En Vercel, Add New → Project → importar el repositorio. Framework Other, raíz del repositorio, directorio de salida `public` (configurado en `vercel.json`), sin compilación. Deploy. Solo `public/` debe quedar accesible; comprobar que `/supabase.sql` y `/seed-team.sql` devuelven 404. La aplicación publicada comienza en demo local hasta conectar la sala.
4. Para uso comercial, revisar las condiciones del plan de Vercel y elegir uno que permita ese uso.

## Supabase — sala compartida
1. Crear un proyecto separado para Retail Flow. En SQL Editor ejecutar `supabase.sql`. Si ya se había creado una sala V1, se conserva su estado, pero se elimina la función insegura `rf_write`; actualizar todos los clientes. Hacer copia antes de migrar.
2. Para una sala nueva, ejecutar `seed-team.sql` una sola vez. Guardar de forma privada el UUID retornado. El orden inicial coincide con el facilitado por el usuario. Antes de empezar, sacar de la cola a quienes no estén trabajando (Pausa → Fuera de jornada). Para otra sala, ejecutar el seed de nuevo y guardar el token distinto.
3. Obtener URL del proyecto y clave pública publishable (o anon legacy). En la web, Equipo → Conexión entre dispositivos, introducir esos datos y UUID; pulsar Conectar sala. Nunca introducir clave secret/service_role ni guardar credenciales privadas en Git.
4. Copiar enlace de la sala desde Equipo y compartir de manera privada con el equipo autorizado. Cada teléfono confirma la conexión. El UUID funciona como credencial compartida; rotarlo desde SQL Editor si se filtra o hay que revocar acceso (ejemplo en seed). La URL de invitación contiene el código en su fragmento; la aplicación lo retira de la barra de direcciones al procesarlo. No publicar el enlace de invitación.
5. Probar dos móviles físicos: asignar casi al mismo tiempo, comprobar que solo se confirma una operación sobre la misma versión. Comprobar pausa, finalizar, recarga, pérdida de conexión y reconexión. Nunca reintentar a ciegas si una escritura no se confirma. La lectura consulta cada 2 s y al volver a la pestaña.

## Reglas y límites
- Un toque asigna al primero de la cola. Finalizar devuelve al final. No se mide la entrada real ni se almacena información de clientes. Solo mirando cuenta como atención finalizada. No se registra facturación.
- Nueva jornada reinicia contadores e historial, pero mantiene la cola y pausas para no volver a activar a quienes no están trabajando. Retirar a alguien lo excluye de los totales visibles. Historial limitado a los últimos 1.000 movimientos. No usar para comisiones, nóminas ni auditoría.
- Piloto de confianza: todos los miembros con código pueden ejecutar acciones, incluidas altas, bajas y reinicio. No hay cuentas individuales, permisos de supervisor ni historial inmutable; añadir antes de usarlo como sistema definitivo. No introducir datos de clientes. Acordar uso y privacidad con la tienda.
- Servidor: `rf_apply` valida la transición sobre el estado actual dentro de una transacción con bloqueo de fila y versión; no acepta un estado completo del navegador. La antigua RPC se elimina. El servidor usa su propio reloj. La interfaz bloquea operaciones si pierde conexión y advierte si no puede confirmar una escritura. En modo local los datos son independientes y no se importan en la sala.
- El código SQL se revisó estáticamente pero no se ejecutó en PostgreSQL/Supabase en este entorno. El navegador automatizado bloqueó la navegación por política; falta validar el diseño y la integración en Safari/Chrome reales. No se ha publicado ni conectado a cuentas externas.

## Pruebas
`node --check public/app.js` y `node --test tests/logic.test.cjs` (Node 22): siete pruebas, incluida una secuencia de 1.000 transiciones. Las pruebas de navegador opcionales (`python tests/browser_test.py` con Playwright/Chromium) usan un servidor simulado y no sustituyen una prueba de integración real de PostgreSQL. Probar el SQL en un proyecto de prueba antes del uso comercial.
