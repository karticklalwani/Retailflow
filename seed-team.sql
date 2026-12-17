-- El bloque siguiente solo se ejecuta al crear una nueva sala.
-- Crear UNA sala. Ejecutar este INSERT una vez por tienda. Guardar el token de forma privada.
insert into rf_private.rooms(state) values (
 jsonb_build_object('team','[{"id":"vendedor-1","name":"Kartick","served":0,"sales":0,"noSale":0,"browsing":0},{"id":"vendedor-2","name":"Felipa","served":0,"sales":0,"noSale":0,"browsing":0},{"id":"vendedor-3","name":"Rahul","served":0,"sales":0,"noSale":0,"browsing":0},{"id":"vendedor-4","name":"Diyal","served":0,"sales":0,"noSale":0,"browsing":0},{"id":"vendedor-5","name":"Nishu","served":0,"sales":0,"noSale":0,"browsing":0},{"id":"vendedor-6","name":"Ana","served":0,"sales":0,"noSale":0,"browsing":0},{"id":"vendedor-7","name":"Yogesh","served":0,"sales":0,"noSale":0,"browsing":0}]'::jsonb,'queue','["vendedor-1","vendedor-2","vendedor-3","vendedor-4","vendedor-5","vendedor-6","vendedor-7"]'::jsonb,'busy','[]'::jsonb,
 'away','[]'::jsonb,'log','[]'::jsonb,'day',now(),'store','Mi tienda')
) returning token as codigo_privado_de_sala;
-- Para revocar el acceso, un administrador puede reemplazar el token desde SQL Editor:
-- update rf_private.rooms set token=gen_random_uuid() where token='UUID_ANTERIOR' returning token;
