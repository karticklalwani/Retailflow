-- Solo para instalación NUEVA. En una tienda existente usa migration-v1.4.1.sql.
-- Paso 1: base mínima segura. No crea una sala ni habilita RPC antiguas.
create schema if not exists rf_private;
revoke all on schema rf_private from public,anon,authenticated;
create table if not exists rf_private.rooms (
 token uuid primary key default gen_random_uuid(),
 version bigint not null default 0,
 state jsonb not null,
 updated_at timestamptz not null default now()
);
alter table rf_private.rooms enable row level security;
revoke all on rf_private.rooms from public,anon,authenticated;
-- Paso 2: seed-team.sql UNA vez. Paso 3: migration-v1.4.1.sql para crear las claves y RPC.
