-- Telemetría de trading (MetaTrader 5, solo lectura).
--
-- Regla de oro: estas tablas las llena UN obra desde el puente local (scripts/trading-bridge.py).
-- Aquí no hay nada que pueda enviar órdenes al broker: la cadena solo lee.
-- Se guardan los DEALS como evidencia (append-only, idempotente por ticket) y las POSICIONES
-- abiertas como última foto. Los "lotes" cerrados se derivan de los deals agrupando por position_id.

create table if not exists trading_accounts (
  user_id uuid not null,
  login text not null,
  server text not null,
  broker text,
  currency text,
  leverage integer,
  account_mode text not null default 'demo',   -- demo | real
  balance numeric(18,2) not null default 0,
  equity numeric(18,2) not null default 0,
  margin_free numeric(18,2) not null default 0,
  open_positions integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, login, server)
);

create table if not exists trading_deals (
  ticket bigint primary key,
  user_id uuid not null,
  login text not null,
  server text not null,
  position_id bigint not null,
  symbol text not null,
  deal_type text not null,        -- buy | sell | balance | ...
  entry text not null,            -- in | out | inout
  volume numeric(18,2) not null default 0,
  price numeric(18,5),
  profit numeric(18,2) not null default 0,
  commission numeric(18,2) not null default 0,
  swap numeric(18,2) not null default 0,
  fee numeric(18,2) not null default 0,
  deal_time timestamptz not null,
  comment text,
  created_at timestamptz not null default now()
);

create index if not exists trading_deals_position_idx
  on trading_deals (user_id, position_id, deal_time);

create table if not exists trading_positions (
  position_id bigint primary key,
  user_id uuid not null,
  login text not null,
  server text not null,
  symbol text not null,
  side text not null,             -- buy | sell
  volume numeric(18,2) not null default 0,
  price_open numeric(18,5),
  price_current numeric(18,5),
  profit numeric(18,2) not null default 0,
  swap numeric(18,2) not null default 0,
  opened_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table trading_accounts enable row level security;
alter table trading_deals enable row level security;
alter table trading_positions enable row level security;

-- Sin políticas: la clave pública (anon) no puede leer ni escribir nada.
-- Solo la service_role del servidor (api/trading.js) tiene acceso.
revoke all on trading_accounts from anon, authenticated;
revoke all on trading_deals from anon, authenticated;
revoke all on trading_positions from anon, authenticated;
