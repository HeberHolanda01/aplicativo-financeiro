import type { AppData, Transaction } from '../../types'
import { addMonths, diffDays, formatDate, monthLabel, monthOf } from '../dates'
import {
  availableBalance, budgetUsage, categoryBreakdown, forecastEndOfMonth, inMonth, monthSummary, netMovements, reserveProgress, reserveTotal,
} from '../finance'
import { formatBRL, formatPercent } from '../format'
import { goalStatus } from '../goals'
import { buildInsights } from '../insights'
import type { NotifPrefs, NotificationCandidate } from './types'

export interface EngineInput {
  data: AppData
  prefs: NotifPrefs
  today: string // AAAA-MM-DD
  dollar?: { bid: number; pctChange: number } | null
  /** Limites dos alertas simples (colunas alert_* de settings) */
  alerts?: { dollarOn?: boolean; dollarBelow?: number | null; spendingOn?: boolean; spendingPct?: number; cardsOn?: boolean; cardDays?: number }
}

const r2 = (n: number) => Math.round(n * 100) / 100
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

/** Semana ISO no formato 2026-W49 */
export function isoWeek(date: string): string {
  const d = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)))
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - day)
  const y = d.getUTCFullYear()
  const week = Math.ceil(((d.getTime() - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7)
  return `${y}-W${String(week).padStart(2, '0')}`
}

function addDays(date: string, n: number): string {
  const d = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10) + n))
  return d.toISOString().slice(0, 10)
}

/** Garante números (o banco pode devolver valores numéricos como texto). */
export function normalizeData(d: AppData): AppData {
  const n = <T extends object>(rows: T[] | undefined, keys: (keyof T)[]) =>
    (rows ?? []).map((r) => { const c = { ...r }; for (const k of keys) if (c[k] !== null && c[k] !== undefined) (c[k] as unknown) = Number(c[k]); return c })
  return {
    settings: d.settings ? n([d.settings], ['monthly_income', 'reserve_monthly', 'opening_balance', 'alert_days'])[0] : null,
    transactions: n(d.transactions, ['amount', 'installment', 'installments']),
    recurring: n(d.recurring, ['amount', 'day_of_month']),
    budget: n(d.budget, ['amount', 'sort']),
    reserveMovements: n(d.reserveMovements, ['amount']),
    reserveGoals: n(d.reserveGoals, ['target']),
    goals: n(d.goals, ['target', 'monthly_contribution', 'initial_amount']),
    goalContributions: n(d.goalContributions, ['amount']),
    cards: n(d.cards, ['limit_total', 'closing_day', 'due_day']),
    purchases: n(d.purchases, ['total_amount', 'installments']),
  }
}

/**
 * Gera as notificações possíveis para hoje, a partir dos dados reais.
 * Cada uma tem uma "key" estável: a mesma situação nunca vira duas notificações.
 */
export function generateNotifications({ data: raw, prefs, today, dollar, alerts = {} }: EngineInput): NotificationCandidate[] {
  const data = normalizeData(raw)
  const out: NotificationCandidate[] = []
  const add = (n: NotificationCandidate) => { if (prefs.categories[n.category]) out.push(n) }
  const month = monthOf(today)
  const day = Number(today.slice(8, 10))
  const txs = data.transactions
  const income = data.settings?.monthly_income ?? 0
  const prevMonths = [1, 2, 3].map((i) => addMonths(month, -i)).filter((m) => inMonth(txs, m).length > 0)

  // 1) Contas e faturas perto do vencimento / atrasadas ------------------------------------------
  {
    const warnDays = alerts.cardDays ?? data.settings?.alert_days ?? 3
    const pending = txs.filter((t) => t.type === 'expense' && t.status === 'pendente' && t.due_date)
    // faturas de cartão: uma notificação por fatura
    const groups = new Map<string, { title: string; due: string; total: number; items: Transaction[] }>()
    for (const t of pending) {
      const k = t.card_id && t.invoice_month ? `cartao:${t.card_id}:${t.invoice_month}` : `conta:${t.id}`
      if (t.card_id && alerts.cardsOn === false) continue
      const g = groups.get(k) ?? { title: t.card_id ? `Fatura do ${data.cards.find((c) => c.id === t.card_id)?.name ?? 'cartão'}` : t.name, due: t.due_date!, total: 0, items: [] }
      g.total = r2(g.total + t.amount); g.items.push(t)
      groups.set(k, g)
    }
    const overdue: { key: string; title: string; due: string; total: number }[] = []
    for (const [k, g] of groups) {
      const left = diffDays(today, g.due)
      if (left < 0 && left >= -30) overdue.push({ ...g, key: k })
      else if (left === 0) add({ key: `${k}:hoje`, category: 'vencimentos', priority: 'urgente', title: `${g.title} vence hoje`, message: `Valor de ${formatBRL(g.total)}. Se já pagou, é só marcar como paga no app.`, link: g.title.startsWith('Fatura') ? '/cartoes' : '/despesas' })
      else if (left > 0 && left <= warnDays) add({ key: `${k}:aviso`, category: 'vencimentos', priority: 'alta', title: `${g.title} vence em ${left} ${left === 1 ? 'dia' : 'dias'}`, message: `${formatBRL(g.total)} com vencimento em ${formatDate(g.due)}. Um lembrete para você se organizar com calma.`, link: g.title.startsWith('Fatura') ? '/cartoes' : '/despesas' })
    }
    if (overdue.length === 1) {
      const g = overdue[0]
      add({ key: `${g.key}:atrasada`, category: 'vencimentos', priority: 'urgente', title: `${g.title} está em atraso`, message: `Venceu em ${formatDate(g.due)} (${formatBRL(g.total)}). Se já foi paga, marque no app para manter tudo em dia.`, link: '/despesas' })
    } else if (overdue.length > 1) {
      const total = r2(overdue.reduce((a, g) => a + g.total, 0))
      add({ key: `atrasadas:${isoWeek(today)}`, category: 'vencimentos', priority: 'urgente', title: `${overdue.length} contas em atraso`, message: `Somam ${formatBRL(total)}. Vale conferir: algumas podem já ter sido pagas e só falta marcar no app.`, link: '/despesas', details: overdue.map((g) => ({ label: g.title, value: `${formatBRL(g.total)} · venceu ${formatDate(g.due)}` })) })
    }
  }

  // 2) Orçamento perto do limite / ultrapassado -------------------------------------------------
  for (const u of budgetUsage(data.budget, txs, data.reserveMovements, month, income, data.goalContributions)) {
    if (u.item.source === 'reserve' || u.item.source === 'goals' || u.item.amount <= 0) continue
    if (u.over) {
      add({ key: `orcamento:${u.item.id}:${month}:100`, category: 'orcamento', priority: 'alta', title: `${u.item.name}: limite do mês atingido`, message: `Você usou ${formatBRL(u.spent)} de ${formatBRL(u.item.amount)}. Se fizer sentido, dá para remanejar de outra categoria no Orçamento.`, link: '/orcamento' })
    } else if (u.item.source !== 'fixed' && u.pct >= prefs.budgetWarnPct / 100 && u.remaining > 0) {
      add({ key: `orcamento:${u.item.id}:${month}:aviso`, category: 'orcamento', priority: 'normal', title: `${u.item.name}: ${formatPercent(u.pct)} do limite usado`, message: `Restam ${formatBRL(u.remaining)} para o resto de ${lower(monthLabel(month, true))}.`, link: '/orcamento' })
    }
  }

  // 3) Despesas incomuns (últimos 7 dias) -------------------------------------------------------
  {
    const recent = txs.filter((t) => t.type === 'expense' && !t.recurring_id && !t.purchase_id && t.date <= today && diffDays(t.date, today) <= 7)
    for (const t of recent) {
      const hist = txs.filter((h) => h.type === 'expense' && h.category === t.category && h.id !== t.id && h.date < t.date && diffDays(h.date, t.date) <= 180)
      if (hist.length < 3) continue
      const typical = avg(hist.map((h) => h.amount))
      if (t.amount >= 50 && t.amount >= typical * 2.5) {
        add({ key: `incomum:${t.id}`, category: 'gastos', priority: 'normal', title: `Despesa acima do normal em ${t.category}`, message: `"${t.name}" de ${formatBRL(t.amount)}, enquanto seus gastos nessa categoria costumam ficar perto de ${formatBRL(typical)}. Se foi planejado, tudo certo!`, link: '/despesas' })
      }
    }
  }

  // 8) Comparação com meses anteriores (gastos acima da média) ---------------------------------
  if (alerts.spendingOn !== false && prevMonths.length) {
    const pct = (alerts.spendingPct ?? 20) / 100
    const prevAvg = avg(prevMonths.map((m) => monthSummary(txs, data.reserveMovements, m).expenses))
    const soFar = r2(inMonth(txs, month).filter((t) => t.type === 'expense' && t.date <= today).reduce((a, t) => a + t.amount, 0))
    if (prevAvg > 0 && soFar > prevAvg * (1 + pct)) {
      add({ key: `gastos:${month}`, category: 'gastos', priority: 'alta', title: 'Seus gastos estão acima do habitual', message: `Neste mês já foram ${formatBRL(soFar)}, ${formatPercent((soFar - prevAvg) / prevAvg)} acima da sua média de ${formatBRL(prevAvg)}. Um bom momento para revisar os gastos variáveis.`, link: '/relatorios' })
    }
  }

  // 4) Previsão de saldo e 5) sinais de aperto ---------------------------------------------------
  {
    const fc = forecastEndOfMonth(data.settings, txs, data.reserveMovements, month, data.goals, data.goalContributions)
    const balance = availableBalance(data.settings, txs, data.reserveMovements, data.goalContributions)
    const cur = monthSummary(txs, data.reserveMovements, month)
    if (fc.forecast < 0) {
      add({ key: `previsao-negativa:${month}`, category: 'saldo', priority: 'alta', title: 'Previsão de saldo negativo no fim do mês', message: `Mantido o ritmo atual, o mês deve fechar em ${formatBRL(fc.forecast)}. Adiar uma compra ou reduzir algum gasto variável já ajuda a equilibrar.`, link: '/' })
    } else if (day >= 10) {
      add({ key: `previsao:${month}`, category: 'saldo', priority: 'baixa', title: `Previsão para o fim do mês: ${formatBRL(fc.forecast)}`, message: `Já considera ${formatBRL(fc.pendingExpenses)} em contas pendentes e ${formatBRL(fc.reserveToGo + fc.goalsToGo)} que você planeja guardar. Seguindo assim, o mês fecha no azul!`, link: '/' })
    }
    const signals: string[] = []
    if (balance < 0) signals.push(`saldo disponível negativo (${formatBRL(balance)})`)
    if (fc.forecast < 0 && cur.income > 0 && -fc.forecast > cur.income * 0.1) signals.push('previsão do mês bem abaixo de zero')
    if (cur.income > 0 && cur.committed > 0.95) signals.push(`${formatPercent(cur.committed)} da renda comprometida`)
    if (netMovements(inMonth(data.reserveMovements, month)) < 0) signals.push('retirada da reserva neste mês')
    const late = txs.filter((t) => t.type === 'expense' && t.status === 'pendente' && t.due_date && diffDays(t.due_date, today) > 0 && diffDays(t.due_date, today) <= 30).length
    if (late >= 2) signals.push(`${late} contas em atraso`)
    if (signals.length >= 2) {
      add({ key: `dificuldade:${month}`, category: 'saldo', priority: 'urgente', title: 'Atenção: o mês está apertado', message: `Notei alguns sinais: ${signals.join(', ')}. Que tal priorizar as contas essenciais e pausar gastos que podem esperar? Seu plano está no Orçamento.`, link: '/orcamento', details: signals.map((s) => ({ label: 'Sinal', value: s })) })
    }
  }

  // 6) Metas alcançadas e marcos ------------------------------------------------------------------
  for (const g of data.goals.filter((x) => !x.archived)) {
    const s = goalStatus(g, data.goalContributions, today)
    if (s.reached) add({ key: `meta:${g.id}:concluida`, category: 'metas', priority: 'normal', title: `Meta alcançada: ${g.name}! 🎉`, message: `Você juntou ${formatBRL(s.saved)}. Parabéns pela disciplina, esse resultado é todo seu.`, link: '/metas' })
    else if (s.pct >= 0.5) add({ key: `meta:${g.id}:metade`, category: 'metas', priority: 'baixa', title: `Metade do caminho: ${g.name}`, message: `Já são ${formatBRL(s.saved)} de ${formatBRL(g.target)}. Continue assim!`, link: '/metas' })
  }

  // 7) Reserva de emergência ------------------------------------------------------------------
  {
    const total = reserveTotal(data.reserveMovements)
    for (const st of reserveProgress(data.reserveGoals, total, data.settings?.reserve_monthly ?? 0, month)) {
      if (st.reached) add({ key: `reserva:etapa:${st.goal.id}:${st.goal.target}`, category: 'metas', priority: 'normal', title: `Reserva de emergência: ${formatBRL(st.goal.target)} alcançados!`, message: `Mais uma etapa concluída. Sua segurança financeira está crescendo.`, link: '/reserva' })
    }
    const monthly = data.settings?.reserve_monthly ?? 0
    const deposited = netMovements(inMonth(data.reserveMovements, month))
    if (monthly > 0 && day >= 20 && deposited < monthly) {
      add({ key: `reserva:mes:${month}`, category: 'metas', priority: 'baixa', title: 'Lembrete da reserva do mês', message: deposited > 0 ? `Você já guardou ${formatBRL(deposited)} de ${formatBRL(monthly)}. Faltam ${formatBRL(monthly - deposited)} para fechar a meta do mês.` : `A meta do mês é guardar ${formatBRL(monthly)}. Qualquer valor já faz diferença!`, link: '/reserva' })
    }
  }

  // 9) Resumo semanal --------------------------------------------------------------------------
  {
    const wd = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10))).getUTCDay()
    const daysSince = (wd - prefs.weeklyDay + 7) % 7
    const anchor = addDays(today, -daysSince) // dia do resumo desta semana
    const from = addDays(anchor, -7), to = addDays(anchor, -1)
    const week = txs.filter((t) => t.date >= from && t.date <= to)
    const prevWeek = txs.filter((t) => t.date >= addDays(from, -7) && t.date <= addDays(to, -7))
    if (week.length > 0) {
      const inc = r2(week.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0))
      const exp = r2(week.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0))
      const pexp = r2(prevWeek.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0))
      const top = categoryBreakdown(week, 'expense')[0]
      const next = txs.filter((t) => t.type === 'expense' && t.status === 'pendente' && (t.due_date ?? t.date) >= anchor && (t.due_date ?? t.date) <= addDays(anchor, 6))
      const nextTotal = r2(next.reduce((a, t) => a + t.amount, 0))
      const cmp = pexp > 0 ? (exp <= pexp ? `${formatPercent((pexp - exp) / pexp)} a menos que na semana anterior` : `${formatPercent((exp - pexp) / pexp)} a mais que na semana anterior`) : null
      add({
        key: `semanal:${anchor}`, category: 'resumos', priority: 'normal', title: `Seu resumo da semana (${formatDate(from).slice(0, 5)} a ${formatDate(to).slice(0, 5)})`,
        message: `Entraram ${formatBRL(inc)} e saíram ${formatBRL(exp)}${cmp ? `, ${cmp}` : ''}.${top ? ` Maior gasto: ${top.category}.` : ''}${next.length ? ` Nos próximos 7 dias vencem ${next.length} conta(s), somando ${formatBRL(nextTotal)}.` : ''}`,
        link: '/relatorios',
        details: [
          { label: 'Receitas', value: formatBRL(inc) }, { label: 'Despesas', value: formatBRL(exp) },
          ...(top ? [{ label: 'Maior categoria', value: `${top.category} (${formatBRL(top.total)})` }] : []),
          { label: 'A vencer nos próximos 7 dias', value: formatBRL(nextTotal) },
        ],
      })
    }
  }

  // 10) Fechamento mensal (gerado a partir do dia 1 do mês seguinte) ----------------------------
  {
    const pm = addMonths(month, -1)
    if (inMonth(txs, pm).length > 0) {
      const s = monthSummary(txs, data.reserveMovements, pm)
      const before = monthSummary(txs, data.reserveMovements, addMonths(pm, -1))
      const goalsNet = netMovements(inMonth(data.goalContributions, pm))
      const top = categoryBreakdown(inMonth(txs, pm), 'expense')[0]
      const overs = budgetUsage(data.budget, txs, data.reserveMovements, pm, income, data.goalContributions).filter((u) => u.over).map((u) => u.item.name)
      const positive = s.balance >= 0
      add({
        key: `fechamento:${pm}`, category: 'resumos', priority: 'normal', title: `Fechamento de ${lower(monthLabel(pm, true))}`,
        message: `${positive ? 'Mês fechado no azul! ' : ''}Receitas de ${formatBRL(s.income)}, despesas de ${formatBRL(s.expenses)} e saldo de ${formatBRL(s.balance)}. Você guardou ${formatBRL(s.reserveNet + goalsNet)} na reserva e nas metas.${before.expenses > 0 ? ` As despesas ${s.expenses <= before.expenses ? 'caíram' : 'subiram'} ${formatPercent(Math.abs(s.expenses - before.expenses) / before.expenses)} em relação ao mês anterior.` : ''}`,
        link: '/relatorios',
        details: [
          { label: 'Receitas', value: formatBRL(s.income) }, { label: 'Despesas', value: formatBRL(s.expenses) },
          { label: 'Saldo do mês', value: formatBRL(s.balance) }, { label: 'Guardado (reserva + metas)', value: formatBRL(s.reserveNet + goalsNet) },
          { label: 'Renda comprometida', value: formatPercent(s.committed) },
          ...(top ? [{ label: 'Maior categoria', value: `${top.category} (${formatBRL(top.total)})` }] : []),
          ...(overs.length ? [{ label: 'Limites ultrapassados', value: overs.join(', ') }] : []),
        ],
      })
    }
  }

  // 11) Sugestão personalizada (no máximo uma por semana) ---------------------------------------
  {
    const tip = buildInsights(data, month, today).find((i) => i.kind === 'dica')
    if (tip) add({ key: `sugestao:${isoWeek(today)}`, category: 'sugestoes', priority: 'baixa', title: tip.title, message: tip.text, link: '/inteligencia' })
  }

  // Investimentos: dólar ---------------------------------------------------------------------
  const limit = Number(alerts.dollarBelow)
  if (alerts.dollarOn && limit > 0 && dollar && dollar.bid > 0 && dollar.bid <= limit) {
    add({
      key: `dolar:${today}`, category: 'investimentos', priority: 'alta',
      title: `Dólar a ${dollar.bid.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 4 })}`,
      message: `Ficou abaixo de ${formatBRL(limit)}, o valor que você escolheu${dollar.pctChange ? ` (variação de ${dollar.pctChange > 0 ? '+' : ''}${dollar.pctChange.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}% hoje)` : ''}. Pode ser uma boa oportunidade para investir.`,
      link: '/notificacoes',
    })
  }

  return out
}
