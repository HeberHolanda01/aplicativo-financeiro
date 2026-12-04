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

-- =====================================================================
-- ETAPA 2 (já incluída aqui para instalações novas)

-- Metas e objetivos pessoais
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  target numeric(12,2) not null check (target > 0),
  deadline date,
  monthly_contribution numeric(12,2) not null default 0,
  initial_amount numeric(12,2) not null default 0,  -- valor que já estava guardado antes de usar o app
  icon text not null default 'target',
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.goals add column if not exists initial_amount numeric(12,2) not null default 0;

-- Depósitos e retiradas de cada meta
create table if not exists public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid not null references public.goals on delete cascade,
  kind text not null check (kind in ('deposito','retirada')),
  amount numeric(12,2) not null check (amount > 0),
  date date not null,
  note text,
  created_at timestamptz not null default now()
);

-- Cartões de crédito
create table if not exists public.credit_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  limit_total numeric(12,2) not null default 0,
  closing_day integer not null check (closing_day between 1 and 31),
  due_day integer not null check (due_day between 1 and 31),
  color text not null default 'navy',
  created_at timestamptz not null default now()
);

-- Compras no cartão (à vista ou parceladas)
create table if not exists public.card_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  card_id uuid not null references public.credit_cards on delete cascade,
  name text not null,
  total_amount numeric(12,2) not null check (total_amount > 0),
  installments integer not null default 1 check (installments between 1 and 48),
  purchase_date date not null,
  category text not null,
  description text,
  created_at timestamptz not null default now()
);

-- Cada parcela vira uma despesa no mês da fatura
alter table public.transactions add column if not exists card_id uuid references public.credit_cards on delete cascade;
alter table public.transactions add column if not exists purchase_id uuid references public.card_purchases on delete cascade;
alter table public.transactions add column if not exists installment integer;
alter table public.transactions add column if not exists installments integer;
alter table public.transactions add column if not exists invoice_month text;
create index if not exists transactions_card on public.transactions (card_id, invoice_month);

-- Orçamento: nova origem "goals" (contribuições para as metas)
alter table public.budget_items drop constraint if exists budget_items_source_check;
alter table public.budget_items add constraint budget_items_source_check
  check (source in ('fixed','reserve','categories','other','goals'));
update public.budget_items set source = 'goals', categories = '{}'
  where name = 'Objetivos pessoais' and source = 'categories';

-- Segurança: cada usuária acessa somente as próprias linhas
do $$
declare t text;
begin
  foreach t in array array['goals','goal_contributions','credit_cards','card_purchases']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "dono_acessa" on public.%I', t);
    execute format(
      'create policy "dono_acessa" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- =====================================================================
-- ALERTAS + NOTIFICAÇÕES (já incluído aqui para instalações novas)
-- Preferências de alertas (ficam na tabela de configurações)
alter table public.settings add column if not exists alert_topic text;                       -- canal do app ntfy
alter table public.settings add column if not exists alert_dollar_on boolean not null default false;
alter table public.settings add column if not exists alert_dollar_below numeric(8,4);
alter table public.settings add column if not exists alert_spending_on boolean not null default true;
alter table public.settings add column if not exists alert_spending_pct integer not null default 20;
alter table public.settings add column if not exists alert_cards_on boolean not null default true;
alter table public.settings add column if not exists alert_card_days integer not null default 3;
alter table public.settings add column if not exists alert_state jsonb not null default '{}'::jsonb;
alter table public.settings add column if not exists notif_prefs jsonb not null default '{}'::jsonb; -- categorias, frequência, horário silencioso

-- Histórico de notificações
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  key text not null,                         -- identifica o evento (evita avisos repetidos)
  category text not null,
  priority text not null default 'normal' check (priority in ('urgente','alta','normal','baixa')),
  title text not null,
  message text not null,
  link text,
  details jsonb,
  pushed boolean not null default false,     -- já foi enviada para o celular?
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, key)
);
create index if not exists notifications_user_created on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
drop policy if exists "dono_acessa" on public.notifications;
create policy "dono_acessa" on public.notifications for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
