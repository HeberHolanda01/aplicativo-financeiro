-- =====================================================================
-- HH Investimentos — Atualização do banco para a ETAPA 2
-- Metas, cartões de crédito, parcelamentos.
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Rodar UMA vez (se rodar de novo, não estraga nada).
-- Seus dados atuais NÃO são apagados.
-- =====================================================================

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
