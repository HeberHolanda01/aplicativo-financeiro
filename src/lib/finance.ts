import type {
  AppData, BudgetItem, Goal, GoalContribution, RecurringRule, ReserveGoal, ReserveMovement, Settings, Transaction,
} from '../types'
import { addMonths, dateInMonth, diffDays, monthOf, monthsBetween } from './dates'

const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + Number(b || 0), 0) * 100) / 100

export function inMonth<T extends { date: string }>(items: T[], month: string): T[] {
  return items.filter((i) => monthOf(i.date) === month)
}

// ---------------------------------------------------------------------------
// Resumo do mês
// ---------------------------------------------------------------------------
export interface MonthSummary {
  month: string
  income: number
  incomeReceived: number
  incomePending: number
  expenses: number
  expensesPaid: number
  expensesPending: number
  fixed: number
  variable: number
  /** Receitas − despesas do mês */
  balance: number
  /** Depósitos − retiradas na reserva no mês */
  reserveNet: number
  /** Quanto sobrou + o que foi guardado: receitas − despesas */
  saved: number
  /** % da renda comprometida com despesas */
  committed: number
}

export function monthSummary(txs: Transaction[], movs: ReserveMovement[], month: string): MonthSummary {
  const m = inMonth(txs, month)
  const inc = m.filter((t) => t.type === 'income')
  const exp = m.filter((t) => t.type === 'expense')
  const income = sum(inc.map((t) => t.amount))
  const expenses = sum(exp.map((t) => t.amount))
  const reserveNet = sum(inMonth(movs, month).map((r) => (r.kind === 'deposito' ? r.amount : -r.amount)))
  return {
    month,
    income,
    incomeReceived: sum(inc.filter((t) => t.status === 'paga').map((t) => t.amount)),
    incomePending: sum(inc.filter((t) => t.status === 'pendente').map((t) => t.amount)),
    expenses,
    expensesPaid: sum(exp.filter((t) => t.status === 'paga').map((t) => t.amount)),
    expensesPending: sum(exp.filter((t) => t.status === 'pendente').map((t) => t.amount)),
    fixed: sum(exp.filter((t) => t.expense_kind === 'fixa').map((t) => t.amount)),
    variable: sum(exp.filter((t) => t.expense_kind !== 'fixa').map((t) => t.amount)),
    balance: sum([income, -expenses]),
    reserveNet,
    saved: sum([income, -expenses]),
    committed: income > 0 ? expenses / income : 0,
  }
}

// ---------------------------------------------------------------------------
// Saldo
// ---------------------------------------------------------------------------
/**
 * Saldo disponível hoje = saldo inicial + receitas recebidas − despesas pagas
 * − dinheiro que foi para a reserva (depósitos − retiradas).
 */
export function availableBalance(
  settings: Settings | null, txs: Transaction[], movs: ReserveMovement[], contribs: GoalContribution[] = [],
): number {
  const opening = Number(settings?.opening_balance ?? 0)
  const received = sum(txs.filter((t) => t.type === 'income' && t.status === 'paga').map((t) => t.amount))
  const paid = sum(txs.filter((t) => t.type === 'expense' && t.status === 'paga').map((t) => t.amount))
  return sum([opening, received, -paid, -reserveTotal(movs), -netMovements(contribs)])
}

/** Depósitos − retiradas (serve para reserva e metas). */
export function netMovements(items: { kind: 'deposito' | 'retirada'; amount: number }[]): number {
  return sum(items.map((r) => (r.kind === 'deposito' ? r.amount : -r.amount)))
}

/**
 * Previsão de saldo no fim do mês = saldo de hoje + receitas pendentes do mês
 * − despesas pendentes do mês (inclui atrasadas de meses anteriores)
 * − o que ainda falta depositar na reserva para cumprir a meta mensal.
 */
export function forecastEndOfMonth(
  settings: Settings | null, txs: Transaction[], movs: ReserveMovement[], month: string,
  goals: Goal[] = [], contribs: GoalContribution[] = [],
): { forecast: number; pendingIncome: number; pendingExpenses: number; reserveToGo: number; goalsToGo: number } {
  const current = availableBalance(settings, txs, movs, contribs)
  const upTo = (t: Transaction) => monthOf(t.date) <= month
  const pendingIncome = sum(txs.filter((t) => t.type === 'income' && t.status === 'pendente' && monthOf(t.date) === month).map((t) => t.amount))
  const pendingExpenses = sum(txs.filter((t) => t.type === 'expense' && t.status === 'pendente' && upTo(t)).map((t) => t.amount))
  const depositedThisMonth = sum(inMonth(movs, month).map((r) => (r.kind === 'deposito' ? r.amount : -r.amount)))
  const reserveToGo = Math.max(0, sum([Number(settings?.reserve_monthly ?? 0), -depositedThisMonth]))
  const goalsToGo = sum(goals.filter((g) => !g.archived).map((g) => {
    const saved = Number(g.initial_amount ?? 0) + netMovements(contribs.filter((c) => c.goal_id === g.id))
    if (saved >= g.target) return 0
    const thisMonth = netMovements(inMonth(contribs.filter((c) => c.goal_id === g.id), month))
    return Math.min(Math.max(0, g.monthly_contribution - thisMonth), g.target - saved)
  }))
  return { forecast: sum([current, pendingIncome, -pendingExpenses, -reserveToGo, -goalsToGo]), pendingIncome, pendingExpenses, reserveToGo, goalsToGo }
}

// ---------------------------------------------------------------------------
// Recorrências
// ---------------------------------------------------------------------------
/** Gera as movimentações que ainda não existem para cada regra ativa até `untilMonth`. */
export function pendingRecurringTransactions(
  rules: RecurringRule[], txs: Transaction[], untilMonth: string,
): Omit<Transaction, 'id'>[] {
  const existing = new Set(txs.filter((t) => t.recurring_id).map((t) => `${t.recurring_id}|${t.recurring_month}`))
  const out: Omit<Transaction, 'id'>[] = []
  for (const r of rules) {
    if (!r.active) continue
    const last = r.end_month && r.end_month < untilMonth ? r.end_month : untilMonth
    if (r.start_month > last) continue
    for (const month of monthsBetween(r.start_month, last)) {
      if (r.skipped_months?.includes(month) || existing.has(`${r.id}|${month}`)) continue
      const date = dateInMonth(month, r.day_of_month)
      out.push({
        type: r.type,
        name: r.name,
        amount: Number(r.amount),
        category: r.category,
        date,
        due_date: r.type === 'expense' ? date : null,
        payment_method: r.payment_method,
        description: null,
        expense_kind: r.type === 'expense' ? 'fixa' : null,
        status: 'pendente',
        recurring_id: r.id,
        recurring_month: month,
      })
    }
  }
  return out
}

// ---------------------------------------------------------------------------
// Alertas de vencimento
// ---------------------------------------------------------------------------
export interface BillAlert { tx: Transaction; days: number }

export function upcomingBills(txs: Transaction[], today: string, withinDays: number): BillAlert[] {
  return txs
    .filter((t) => t.type === 'expense' && t.status === 'pendente')
    .map((t) => ({ tx: t, days: diffDays(today, t.due_date ?? t.date) }))
    .filter((a) => a.days <= withinDays && (a.tx.due_date !== null || a.days < 0))
    .sort((a, b) => a.days - b.days)
}

// ---------------------------------------------------------------------------
// Orçamento
// ---------------------------------------------------------------------------
export interface BudgetUsage { item: BudgetItem; spent: number; remaining: number; pct: number; over: boolean; share: number }

export function budgetUsage(
  items: BudgetItem[], txs: Transaction[], movs: ReserveMovement[], month: string, monthlyIncome: number,
  contribs: GoalContribution[] = [],
): BudgetUsage[] {
  const exp = inMonth(txs, month).filter((t) => t.type === 'expense')
  const claimed = new Set(items.filter((i) => i.source === 'categories').flatMap((i) => i.categories))
  return [...items].sort((a, b) => a.sort - b.sort).map((item) => {
    let spent = 0
    if (item.source === 'fixed') spent = sum(exp.filter((t) => t.expense_kind === 'fixa').map((t) => t.amount))
    else if (item.source === 'reserve') spent = sum(inMonth(movs, month).map((r) => (r.kind === 'deposito' ? r.amount : -r.amount)))
    else if (item.source === 'goals') spent = netMovements(inMonth(contribs, month))
    else if (item.source === 'categories') spent = sum(exp.filter((t) => t.expense_kind !== 'fixa' && item.categories.includes(t.category)).map((t) => t.amount))
    else spent = sum(exp.filter((t) => t.expense_kind !== 'fixa' && !claimed.has(t.category)).map((t) => t.amount))
    const planned = Number(item.amount)
    // Para a reserva, "passar do limite" não é problema: guardar mais é bom.
    const over = item.source !== 'reserve' && item.source !== 'goals' && spent > planned + 0.004
    return {
      item, spent, remaining: sum([planned, -spent]), pct: planned > 0 ? spent / planned : spent > 0 ? 1 : 0, over,
      share: monthlyIncome > 0 ? planned / monthlyIncome : 0,
    }
  })
}

// ---------------------------------------------------------------------------
// Reserva de emergência
// ---------------------------------------------------------------------------
export function reserveTotal(movs: ReserveMovement[]): number {
  return sum(movs.map((r) => (r.kind === 'deposito' ? r.amount : -r.amount)))
}

export interface GoalProgress { goal: ReserveGoal; from: number; pct: number; reached: boolean; missing: number; monthsLeft: number | null; eta: string | null }

/** Progresso de cada etapa (ex.: 0→1000, 1000→2000, 2000→3000) e previsão de quando será atingida. */
export function reserveProgress(goals: ReserveGoal[], total: number, monthly: number, fromMonth: string): GoalProgress[] {
  const sorted = [...goals].sort((a, b) => a.target - b.target)
  let prev = 0
  return sorted.map((goal) => {
    const target = Number(goal.target)
    const span = target - prev
    const pct = span > 0 ? Math.min(1, Math.max(0, (total - prev) / span)) : 1
    const missing = Math.max(0, sum([target, -total]))
    const monthsLeft = missing === 0 ? 0 : monthly > 0 ? Math.ceil(missing / monthly) : null
    const eta = monthsLeft === null ? null : monthsLeft === 0 ? null : addMonths(fromMonth, monthsLeft)
    const res = { goal, from: prev, pct, reached: total >= target, missing, monthsLeft, eta }
    prev = target
    return res
  })
}

export function reserveEvolution(movs: ReserveMovement[], months: string[]): { month: string; total: number }[] {
  return months.map((m) => ({
    month: m,
    total: sum(movs.filter((r) => monthOf(r.date) <= m).map((r) => (r.kind === 'deposito' ? r.amount : -r.amount))),
  }))
}

// ---------------------------------------------------------------------------
// Relatórios
// ---------------------------------------------------------------------------
export function monthlySeries(data: AppData, months: string[]) {
  return months.map((m) => {
    const s = monthSummary(data.transactions, data.reserveMovements, m)
    return { month: m, receitas: s.income, despesas: s.expenses, saldo: s.balance, fixas: s.fixed, variaveis: s.variable, comprometido: s.committed }
  })
}

/** Saldo acumulado no fim de cada mês (saldo inicial + receitas − despesas − reserva). */
export function balanceEvolution(data: AppData, months: string[]): { month: string; saldo: number }[] {
  const opening = Number(data.settings?.opening_balance ?? 0)
  return months.map((m) => {
    const txs = data.transactions.filter((t) => monthOf(t.date) <= m)
    const movs = data.reserveMovements.filter((r) => monthOf(r.date) <= m)
    const contribs = (data.goalContributions ?? []).filter((r) => monthOf(r.date) <= m)
    const inc = sum(txs.filter((t) => t.type === 'income').map((t) => t.amount))
    const exp = sum(txs.filter((t) => t.type === 'expense').map((t) => t.amount))
    return { month: m, saldo: sum([opening, inc, -exp, -reserveTotal(movs), -netMovements(contribs)]) }
  })
}

export function categoryBreakdown(txs: Transaction[], type: 'income' | 'expense'): { category: string; total: number }[] {
  const map = new Map<string, number>()
  for (const t of txs) if (t.type === type) map.set(t.category, (map.get(t.category) ?? 0) + Number(t.amount))
  return [...map.entries()].map(([category, total]) => ({ category, total: Math.round(total * 100) / 100 })).sort((a, b) => b.total - a.total)
}

/** Variação percentual entre dois valores (null quando não há base de comparação). */
export function change(current: number, previous: number): number | null {
  if (!previous) return null
  return (current - previous) / Math.abs(previous)
}
