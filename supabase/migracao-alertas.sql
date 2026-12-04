-- =====================================================================
-- HH Investimentos — Atualização do banco para os ALERTAS NO CELULAR
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run.
-- Rodar UMA vez (se rodar de novo, não estraga nada). Nenhum dado é apagado.
-- =====================================================================
alter table public.settings add column if not exists alert_topic text;                       -- canal do app ntfy
alter table public.settings add column if not exists alert_dollar_on boolean not null default false;
alter table public.settings add column if not exists alert_dollar_below numeric(8,4);         -- avisar quando o dólar ficar abaixo deste valor
alter table public.settings add column if not exists alert_spending_on boolean not null default true;
alter table public.settings add column if not exists alert_spending_pct integer not null default 20; -- % acima da média
alter table public.settings add column if not exists alert_cards_on boolean not null default true;
alter table public.settings add column if not exists alert_card_days integer not null default 3;     -- dias antes do vencimento
alter table public.settings add column if not exists alert_state jsonb not null default '{}'::jsonb; -- controle interno (evita avisos repetidos)
