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

## Etapa 2

- **Metas e objetivos**: nome, valor desejado, prazo, valor já acumulado e contribuição mensal; barra de
  progresso, previsão de conclusão e quanto guardar por mês para cumprir o prazo.
- **Cartões e parcelamentos**: limite total e disponível, faturas abertas, fechadas e futuras, vencimento,
  compras parceladas e parcelas restantes. Cada parcela entra sozinha como despesa no mês da fatura.
- **Calendário financeiro**: recebimentos, vencimentos, parcelas, pagamentos feitos, depósitos e prazos de metas.
- **Inteligência financeira**: gastos acima da média, aumento de despesas, gastos que se repetem,
  potencial de economia, previsão de saldo, sugestões de ajuste no orçamento e comparação com meses anteriores
  — tudo calculado só com os seus lançamentos.
- **Relatório em PDF** (Relatórios → Exportar PDF): resumo, receitas, despesas detalhadas, gráficos, metas e
  evolução da reserva, com a marca HH Investimentos. Dá para escolher um mês ou um período.

### Atualizar o banco para a etapa 2
Quem já usa a etapa 1 precisa rodar **uma vez** o arquivo
[`supabase/migracao-etapa-2.sql`](supabase/migracao-etapa-2.sql) no **SQL Editor** do Supabase.
Ele só adiciona o que é novo; nenhum dado é apagado. (Instalações novas usam o `schema.sql`, que já inclui tudo.)

## Central de notificações inteligentes

Um assistente que acompanha suas finanças e avisa só o que importa, sem repetir:

1. Contas e faturas perto do vencimento ou em atraso
2. Orçamento perto do limite ou ultrapassado
3. Despesas incomuns
4. Previsão de saldo no fim do mês
5. Sinais de aperto financeiro (alerta prioritário)
6. Metas alcançadas
7. Acompanhamento da reserva de emergência
8. Gastos acima da média dos meses anteriores
9. Resumo semanal
10. Fechamento mensal automático
11. Sugestões personalizadas para economizar
12. **Simulador** do impacto de uma compra (menu Simulador)
— e o alerta do **dólar** abaixo do valor que você escolher.

Na **Central** (menu Notificações) há histórico, filtros por categoria e prioridade, lidas/não lidas, data e
hora. Em **Preferências** você liga/desliga cada categoria (na central e no celular), escolhe a frequência,
o horário silencioso e o dia do resumo semanal.

Os avisos chegam no **celular** pelo app gratuito **ntfy** e no **navegador** (com sua permissão).
Eles são gerados na hora, sempre que você usa o app, e também por uma verificação automática que roda
**todo dia por volta das 8h** (horário de Fortaleza) na Vercel, mesmo com o app fechado.

### Configuração (uma vez só)

1. **Banco:** no Supabase, **SQL Editor → New query**, cole
   [`supabase/migracao-notificacoes.sql`](supabase/migracao-notificacoes.sql) e clique em **Run**.
   (Já inclui os alertas; pode rodar mais de uma vez sem problema.)
2. **Chave secreta do Supabase:** em **Project Settings → API Keys**, copie a chave **secret** (`sb_secret_...`)
   — ou, se só aparecer a antiga, a **service_role**. Ela é secreta: não mande para ninguém.
3. **Vercel:** **Settings → Environment Variables**, crie:
   - `SUPABASE_SERVICE_ROLE_KEY` = a chave secreta do passo 2
   - `CRON_SECRET` = uma senha longa que você inventar

   Depois **Deployments → ⋯ → Redeploy**.
4. **No app:** **Notificações → Preferências**: instale o ntfy, assine o canal mostrado, salve e toque em
   **Enviar teste para o celular**.

Para conferir a verificação diária: Vercel → **Settings → Cron Jobs** (o botão **Run** testa na hora).

> Para desenvolvedores: as regras ficam em `src/lib/notifications/`. Depois de alterá-las, rode
> `npm run build:api` para atualizar `api/_motor.js`, usado pela verificação diária.

## Tecnologias

React + TypeScript (Vite), Tailwind CSS, Supabase (banco e autenticação), Recharts, jsPDF, Vercel.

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
  lib/cards.ts        faturas, limite e parcelas
  lib/goals.ts        progresso e previsão das metas
  lib/insights.ts     inteligência financeira
  lib/pdf.ts          relatório em PDF
  lib/notifications/  motor de notificações, preferências e serviços (ntfy, dólar)
  lib/simulate.ts     simulador de compras
api/alertas.js        verificação diária (Vercel Cron)
api/_motor.js         motor empacotado (gerado por npm run build:api)
  pages/              Painel, Receitas, Despesas, Recorrentes, Orçamento, Reserva, Metas, Cartões,
                      Calendário, Inteligência, Relatórios, Configurações, Sobre
supabase/schema.sql             banco completo (instalação nova)
supabase/migracao-etapa-2.sql   atualização da etapa 1 para a etapa 2
supabase/migracao-notificacoes.sql   alertas + central de notificações
```

---

© 2026 HH Investimentos · Criado e desenvolvido por Héber Holanda.
