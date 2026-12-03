# HH Investimentos — Meu Controle Financeiro

> **HH INVESTIMENTOS** · Criado e desenvolvido por Héber Holanda.
> *Inteligência financeira para construir seu futuro.*

Aplicativo de controle financeiro pessoal: receitas, despesas, contas fixas recorrentes,
orçamento mensal, reserva de emergência e relatórios — tudo calculado automaticamente.

## Etapa 1 (esta versão)

- **Painel**: saldo disponível, previsão de saldo no fim do mês, renda, despesas (pagas e pendentes),
  economia do mês, valor guardado na reserva, gráficos e comparação com o mês anterior.
- **Receitas e despesas**: cadastrar, editar, excluir, pesquisar e filtrar; categoria sugerida
  automaticamente pelo nome e pelo seu histórico; status pago/pendente com um toque.
- **Recorrentes**: cadastre uma vez (academia, plano de saúde, celular, salário…) e o lançamento
  aparece sozinho todo mês. Alertas de contas perto do vencimento.
- **Orçamento mensal**: distribuição da renda editável (em R$ ou %) e aviso quando um limite é ultrapassado.
- **Reserva de emergência**: valor acumulado, metas em etapas (R$ 1.000 / 2.000 / 3.000), histórico
  de depósitos e retiradas, e previsão de quando cada meta será alcançada.
- **Relatórios**: receitas × despesas, despesas por categoria, evolução do saldo e da reserva,
  fixas × variáveis, renda comprometida, total economizado no ano; filtros por período, tipo e categoria.
- Login por e-mail, dados protegidos por usuário, modo claro/escuro, computador e celular,
  backup em JSON e exportação em CSV.

Próximas etapas: metas pessoais, cartões e parcelamentos, calendário, inteligência financeira e PDF.

## Tecnologias

React + TypeScript (Vite), Tailwind CSS, Supabase (banco e autenticação), Recharts, Vercel.

## Como colocar no ar

### 1. Supabase (banco de dados e login) — grátis
1. Crie uma conta em <https://supabase.com> e clique em **New project**.
2. No projeto, abra **SQL Editor → New query**, cole todo o conteúdo de
   [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
3. Em **Project Settings → API**, copie a **Project URL** e a chave **anon public**.
   (A chave *anon* é pública por natureza; a proteção dos dados vem das regras de segurança do SQL.
   **Nunca** use a chave *service_role* no app.)

### 2. Vercel (hospedagem) — grátis
1. Entre em <https://vercel.com> com sua conta do GitHub e clique em **Add New → Project**.
2. Escolha este repositório. O Vercel detecta o Vite sozinho.
3. Em **Environment Variables**, cadastre:
   - `VITE_SUPABASE_URL` = a Project URL
   - `VITE_SUPABASE_ANON_KEY` = a chave anon public
4. Clique em **Deploy**. Depois, no Supabase, vá em **Authentication → URL Configuration** e coloque
   o endereço do seu site em **Site URL** (para os e-mails de confirmação funcionarem).

No primeiro acesso, o app cria automaticamente seu planejamento inicial (renda de R$ 1.300,
despesas fixas de R$ 620, orçamento e metas da reserva). Tudo pode ser editado depois.

## Rodar no computador (opcional)

```bash
npm install
cp .env.example .env.local   # preencha com os dados do Supabase
npm run dev
```

Sem o `.env.local`, o app abre em **modo demonstração** (dados guardados só no navegador).

```bash
npm test        # testes dos cálculos
npm run build   # versão de produção
```

## Estrutura

```
src/
  lib/finance.ts      cálculos (saldo, previsão, orçamento, reserva, relatórios) + testes
  lib/categories.ts   categorias e sugestão automática
  lib/store.ts        acesso ao banco (Supabase ou modo demonstração)
  context/            login, dados, tema e mês selecionado
  components/         layout, logo, formulários, gráficos e componentes de interface
  pages/              Painel, Receitas, Despesas, Recorrentes, Orçamento, Reserva, Relatórios, Configurações, Sobre
supabase/schema.sql   tabelas e regras de segurança
```

---

© 2026 HH Investimentos · Criado e desenvolvido por Héber Holanda.
