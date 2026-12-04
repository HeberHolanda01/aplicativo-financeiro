import type { AppData } from '../types'
import { addMonths, monthLabel, monthOf } from './dates'
import { budgetUsage, forecastEndOfMonth, monthSummary } from './finance'
import { formatBRL, formatPercent } from './format'
import { goalStatus } from './goals'
import { invoiceMonthFor, dueDateFor, splitInstallments } from './cards'

export interface SimInput {
  amount: number
  installments: number
  category: string
  /** id do cartão, ou null para pagamento à vista (sai do saldo agora) */
  cardId: string | null
  date: string
}

export interface SimMonth { month: string; installment: number; committedBefore: number; committedAfter: number; balanceAfter: number }

export interface SimResult {
  perInstallment: number
  forecastBefore: number
  forecastAfter: number
  budget: { name: string; before: number; after: number; limit: number; over: boolean } | null
  months: SimMonth[]
  goalsDelay: { name: string; monthsLate: number } | null
  verdict: 'tranquilo' | 'atencao' | 'arriscado'
  messages: string[]
}

/** Simula o impacto de uma compra: previsão do mês, orçamento da categoria, meses seguintes e metas. */
export function simulatePurchase(data: AppData, input: SimInput, today: string): SimResult {
  const month = monthOf(today)
  const income = data.settings?.monthly_income ?? 0
  const n = Math.max(1, Math.min(48, Math.round(input.installments)))
  const parts = splitInstallments(input.amount, n)
  const card = input.cardId ? data.cards.find((c) => c.id === input.cardId) : undefined

  // Em que mês cai cada parcela (pela data de vencimento da fatura)
  const schedule = parts.map((value, i) => {
    if (!card) return { month: addMonths(monthOf(input.date), i), value }
    const inv = addMonths(invoiceMonthFor(input.date, card.closing_day), i)
    return { month: monthOf(dueDateFor(card, inv)), value }
  })

  const fc = forecastEndOfMonth(data.settings, data.transactions, data.reserveMovements, month, data.goals, data.goalContributions)
  const thisMonthCost = schedule.filter((s) => s.month === month).reduce((a, s) => a + s.value, 0)
  const forecastAfter = Math.round((fc.forecast - thisMonthCost) * 100) / 100

  // Orçamento da categoria no mês da compra
  const usage = budgetUsage(data.budget, data.transactions, data.reserveMovements, month, income, data.goalContributions)
  const item = usage.find((u) => u.item.source === 'categories' && u.item.categories.includes(input.category))
    ?? usage.find((u) => u.item.source === 'other')
  const purchaseMonthValue = schedule.filter((s) => s.month === monthOf(input.date)).reduce((a, s) => a + s.value, 0)
  const budget = item && item.item.source !== 'fixed' ? {
    name: item.item.name, before: item.spent, after: Math.round((item.spent + purchaseMonthValue) * 100) / 100, limit: item.item.amount,
    over: item.spent + purchaseMonthValue > item.item.amount + 0.004,
  } : null

  // Meses seguintes: quanto da renda fica comprometida
  // Meses futuros ainda sem lançamentos: estima com as despesas recorrentes ativas.
  const recurringExpenses = data.recurring.filter((r) => r.active && r.type === 'expense').reduce((a, r) => a + r.amount, 0)
  const months: SimMonth[] = [...new Set(schedule.map((s) => s.month))].slice(0, 12).map((m, i) => {
    const s = monthSummary(data.transactions, data.reserveMovements, m)
    const base = s.income > 0 ? s.income : income
    const expenses = m > month ? Math.max(s.expenses, recurringExpenses) : s.expenses
    const add = schedule.filter((x) => x.month === m).reduce((a, x) => a + x.value, 0)
    return { month: m, installment: i + 1, committedBefore: base ? expenses / base : 0, committedAfter: base ? (expenses + add) / base : 0, balanceAfter: Math.round((base - expenses - add) * 100) / 100 }
  })

  // Metas: se a compra fosse paga com o dinheiro das metas, quantos meses a mais levaria?
  const active = data.goals.filter((g) => !g.archived).map((g) => goalStatus(g, data.goalContributions, today)).filter((s) => !s.reached && s.goal.monthly_contribution > 0)
  const goalsDelay = active.length ? { name: active[0].goal.name, monthsLate: Math.ceil(input.amount / active[0].goal.monthly_contribution) } : null

  const messages: string[] = []
  const maxCommitted = Math.max(0, ...months.map((m) => m.committedAfter))
  let verdict: SimResult['verdict'] = 'tranquilo'
  if (forecastAfter < 0 || maxCommitted > 1) verdict = 'arriscado'
  else if ((budget?.over ?? false) || maxCommitted > 0.85 || forecastAfter < income * 0.05) verdict = 'atencao'

  if (thisMonthCost > 0) messages.push(`Neste mês, a compra reduz a previsão de saldo de ${formatBRL(fc.forecast)} para ${formatBRL(forecastAfter)}.`)
  else messages.push(`A primeira parcela só entra em ${monthLabel(schedule[0].month, true).toLowerCase()}, então o saldo deste mês não muda.`)
  if (budget) messages.push(budget.over ? `Em "${budget.name}", o gasto passaria de ${formatBRL(budget.before)} para ${formatBRL(budget.after)}, acima do limite de ${formatBRL(budget.limit)}.` : `Em "${budget.name}", ainda sobrariam ${formatBRL(budget.limit - budget.after)} do limite.`)
  if (n > 1) messages.push(`Serão ${n} parcelas de ${formatBRL(parts[1] ?? parts[0])}. No mês mais pesado, ${formatPercent(maxCommitted)} da renda ficaria comprometida.`)
  if (goalsDelay && verdict !== 'tranquilo') messages.push(`Se esse valor fosse para a meta "${goalsDelay.name}", ela ficaria cerca de ${goalsDelay.monthsLate} ${goalsDelay.monthsLate === 1 ? 'mês' : 'meses'} mais perto.`)
  messages.push(verdict === 'tranquilo' ? 'A compra cabe no seu planejamento. Boa compra!' : verdict === 'atencao' ? 'Cabe, mas deixa o orçamento mais justo. Se puder, compare preços ou espere o próximo mês.' : 'Neste momento a compra pode apertar suas contas. Que tal planejar para mais adiante ou guardar aos poucos para ela?')

  return { perInstallment: parts[1] ?? parts[0], forecastBefore: fc.forecast, forecastAfter, budget, months, goalsDelay, verdict, messages }
}

