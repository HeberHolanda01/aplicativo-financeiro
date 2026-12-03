-- =====================================================================
-- Meu Controle Financeiro — esquema do banco (Supabase / PostgreSQL)
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Pode rodar de novo sem problemas (usa "if not exists").
-- Cada usuária só enxerga os próprios dados (Row Level Security).
-- =====================================================================

-- Configurações gerais da conta (1 linha por usuária)
create table if not exists public.settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  monthly_income numeric(12,2) not null default 0,
  reserve_monthly numeric(12,2) not null default 0,
  opening_balance numeric(12,2) not null default 0,
  alert_days integer not null default 5,
  created_at timestamptz not null default now(),
  unique (user_id)
);

-- Regras de receitas/despesas recorrentes (cadastradas uma vez, repetem todo mês)
create table if not exists public.recurring_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  type text not null check (type in ('income','expense')),
  name text not null,
  amount numeric(12,2) not null check (amount >= 0),
  category text not null,
  day_of_month integer not null check (day_of_month between 1 and 31),
  start_month text not null,              -- 'AAAA-MM'
  end_month text,                         -- 'AAAA-MM' ou null (sem fim)
  payment_method text,
  active boolean not null default true,
  skipped_months text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- Movimentações (receitas e despesas)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  type text not null check (type in ('income','expense')),
  name text not null,
  amount numeric(12,2) not null check (amount >= 0),
  category text not null,
  date date not null,                     -- data da compra / do recebimento
  due_date date,                          -- vencimento (opcional)
  payment_method text,
  description text,
  expense_kind text check (expense_kind in ('fixa','variavel')),
  status text not null default 'pendente' check (status in ('paga','pendente')),
  recurring_id uuid references public.recurring_rules on delete set null,
  recurring_month text,                   -- 'AAAA-MM' quando gerada por recorrência
  created_at timestamptz not null default now()
);
create unique index if not exists transactions_recurring_unique
  on public.transactions (recurring_id, recurring_month);
create index if not exists transactions_user_date on public.transactions (user_id, date);

-- Orçamento mensal (distribuição da renda)
create table if not exists public.budget_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  amount numeric(12,2) not null default 0,
  source text not null check (source in ('fixed','reserve','categories','other')),
  categories text[] not null default '{}',
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

-- Reserva de emergência: depósitos e retiradas
create table if not exists public.reserve_movements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('deposito','retirada')),
  amount numeric(12,2) not null check (amount > 0),
  date date not null,
  note text,
  created_at timestamptz not null default now()
);

-- Reserva de emergência: etapas/metas (ex.: 1.000, 2.000, 3.000)
create table if not exists public.reserve_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  target numeric(12,2) not null check (target > 0),
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Segurança: cada usuária acessa somente as próprias linhas
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['settings','recurring_rules','transactions','budget_items','reserve_movements','reserve_goals']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "dono_acessa" on public.%I', t);
    execute format(
      'create policy "dono_acessa" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;
