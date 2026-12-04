-- =====================================================================
-- HH Investimentos — Atualização do banco: ALERTAS + CENTRAL DE NOTIFICAÇÕES
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Pode rodar mais de uma vez sem problema. Nenhum dado é apagado.
-- (Já inclui tudo do arquivo migracao-alertas.sql: não precisa rodar aquele.)
-- =====================================================================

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
