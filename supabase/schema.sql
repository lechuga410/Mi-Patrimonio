-- ============================================================================
-- Rastreo Patrimonial · esquema en Supabase
-- Espeja exactamente las 6 claves que la app guarda hoy en localStorage.
-- Cada fila pertenece a un usuario (auth.uid()) y solo él puede verla o editarla.
-- ============================================================================

-- 1. Perfil de trabajo ......................... localStorage: rastreo-patrimonial-work-profile-v1
create table if not exists public.work_profile (
  user_id uuid primary key references auth.users (id) on delete cascade,
  monthly_income numeric(14, 2) not null default 0,
  hours_per_day numeric(4, 1) not null default 10,
  days_per_week smallint not null default 5,
  updated_at timestamptz not null default now()
);

-- 2. Cuentas e inversiones ..................... localStorage: rastreo-patrimonial-v1
create table if not exists public.accounts (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  institution text,
  type text,
  value numeric(14, 2) not null default 0,
  growth numeric(14, 2) not null default 0,
  monthly_income numeric(14, 2) not null default 0,
  annual_yield numeric(6, 3) not null default 0,
  yield_history jsonb not null default '[]'::jsonb,
  status text not null default 'real',
  accent text,
  opened_on date,
  opening_time text,
  verified_balance numeric(14, 2),
  verified_at timestamptz,
  verified_principal numeric(14, 2),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Movimientos ............................... localStorage: rastreo-patrimonial-movements-v1
create table if not exists public.movements (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  movement_date date not null,
  movement_time time,
  amount numeric(14, 2) not null,
  direction text not null check (direction in ('income', 'expense', 'transfer', 'withdrawal')),
  category text,
  income_activity text,
  institution text,
  account text,
  annual_yield numeric(6, 3),
  investment_id text,
  related_movement_id text,
  source_file text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Metas patrimoniales ....................... localStorage: rastreo-patrimonial-goals-v1
create table if not exists public.goals (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  target_amount numeric(14, 2) not null check (target_amount > 0),
  created_at timestamptz not null default now(),
  achieved_at timestamptz
);

-- 5. Interés diario ............................ localStorage: rastreo-patrimonial-daily-interest-v1
create table if not exists public.daily_interest (
  user_id uuid not null references auth.users (id) on delete cascade,
  investment_id text not null,
  day date not null,
  opening_balance numeric(14, 2) not null default 0,
  contributions numeric(14, 2) not null default 0,
  interest numeric(14, 4) not null default 0,
  closing_balance numeric(14, 2) not null default 0,
  annual_yield numeric(6, 3) not null default 0,
  anchored_to_confirmation boolean not null default false,
  confirmation_key text,
  created_at timestamptz not null default now(),
  primary key (user_id, investment_id, day)
);

-- 6. Pilares del consumo ....................... localStorage: rastreo-patrimonial-consumption-pillars-v1
create table if not exists public.consumption_pillars (
  user_id uuid not null references auth.users (id) on delete cascade,
  pillar_id text not null,
  amount numeric(14, 2) not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, pillar_id)
);

-- Índices para las consultas que ya hace la app
create index if not exists accounts_user_position_idx on public.accounts (user_id, position);
create index if not exists movements_user_date_idx on public.movements (user_id, movement_date desc);
create index if not exists goals_user_created_idx on public.goals (user_id, created_at desc);
create index if not exists daily_interest_user_day_idx on public.daily_interest (user_id, day desc);

-- ============================================================================
-- Seguridad a nivel de fila: sin política, nadie ve nada.
-- ============================================================================
alter table public.work_profile enable row level security;
alter table public.accounts enable row level security;
alter table public.movements enable row level security;
alter table public.goals enable row level security;
alter table public.daily_interest enable row level security;
alter table public.consumption_pillars enable row level security;

do $$
declare
  tabla text;
begin
  foreach tabla in array array[
    'work_profile', 'accounts', 'movements', 'goals', 'daily_interest', 'consumption_pillars'
  ]
  loop
    execute format('drop policy if exists "solo el dueño" on public.%I', tabla);
    execute format(
      'create policy "solo el dueño" on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      tabla
    );
  end loop;
end;
$$;

-- ============================================================================
-- Migración de los datos que hoy viven en localStorage (una sola vez).
-- Sustituye <USER_ID> por el id de tu usuario en Authentication → Users
-- y ajusta los JSON por los que exportes desde la app.
-- ============================================================================

-- Cuentas: ejemplo con un registro (repite o genera el INSERT desde el JSON exportado)
-- insert into public.accounts (id, user_id, name, institution, type, value, growth, monthly_income,
--   annual_yield, yield_history, status, accent, opened_on, opening_time, verified_balance, verified_at,
--   verified_principal, position)
-- values ('nu', '<USER_ID>', 'Cajita Nu', 'Nu', 'Cajita', 12500000, 0, 0, 12.5, '[]', 'real', '#8b5cf6',
--   '2026-03-05', '10:00', null, null, null, 0)
-- on conflict (id) do update set value = excluded.value, updated_at = now();

-- Movimientos
-- insert into public.movements (id, user_id, title, movement_date, movement_time, amount, direction,
--   category, income_activity, institution, account, annual_yield, investment_id, related_movement_id, source_file)
-- values ('mov-1', '<USER_ID>', 'Salario', '2026-12-05', '08:00', 4500000, 'income', 'Salario', 'Empleo',
--   'Nu', 'Cajita Nu', 12.5, 'nu', null, null)
-- on conflict (id) do update set amount = excluded.amount, updated_at = now();

-- Metas
-- insert into public.goals (id, user_id, target_amount, created_at, achieved_at)
-- values ('goal-1', '<USER_ID>', 60000000, '2026-10-10T12:00:00Z', null)
-- on conflict (id) do update set target_amount = excluded.target_amount;

-- Interés diario
-- insert into public.daily_interest (user_id, investment_id, day, opening_balance, contributions, interest,
--   closing_balance, annual_yield, anchored_to_confirmation, confirmation_key)
-- values ('<USER_ID>', 'nu', '2026-12-18', 12400000, 0, 4250.5, 12404250.5, 12.5, true, 'nu-2026-12-18')
-- on conflict (user_id, investment_id, day) do update set interest = excluded.interest,
--   closing_balance = excluded.closing_balance;

-- Perfil de trabajo y pilares del consumo
-- insert into public.work_profile (user_id, monthly_income, hours_per_day, days_per_week)
-- values ('<USER_ID>', 5200000, 10, 5)
-- on conflict (user_id) do update set monthly_income = excluded.monthly_income;

-- insert into public.consumption_pillars (user_id, pillar_id, amount) values
--   ('<USER_ID>', 'arriendo', 1500000),
--   ('<USER_ID>', 'comida', 900000),
--   ('<USER_ID>', 'servicios', 450000),
--   ('<USER_ID>', 'transporte', 0)
-- on conflict (user_id, pillar_id) do update set amount = excluded.amount;
