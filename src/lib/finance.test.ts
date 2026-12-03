import { describe, expect, it } from 'vitest'
import type { BudgetItem, RecurringRule, ReserveMovement, Settings, Transaction } from '../types'
import { suggestCategory } from './categories'
import { addMonths, dateInMonth } from './dates'
import {
  availableBalance, budgetUsage, forecastEndOfMonth, monthSummary, pendingRecurringTransactions, reserveProgress, reserveTotal, upcomingBills,
} from './finance'
import { parseMoney } from './format'

let n = 0
const tx = (p: Partial<Transaction>): Transaction => ({
  id: `t${n++}`, type: 'expense', name: 'x', amount: 0, category: 'Outros', date: '2026-12-01', due_date: null,
  payment_method: null, description: null, expense_kind: 'variavel', status: 'paga', recurring_id: null, recurring_month: null, ...p,
})
const settings: Settings = { id: 's', monthly_income: 1300, reserve_monthly: 300, opening_balance: 100, alert_days: 5 }
const rule = (p: Partial<RecurringRule>): RecurringRule => ({
  id: 'r1', type: 'expense', name: 'Academia', amount: 100, category: 'Academia', day_of_month: 10, start_month: '2026-11',
  end_month: null, payment_method: null, active: true, skipped_months: [], ...p,
})

describe('datas', () => {
  it('soma meses atravessando o ano', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
  })
  it('ajusta o dia ao fim do mês', () => {
    expect(dateInMonth('2027-02', 31)).toBe('2027-02-28')
  })
})

describe('valores', () => {
  it('entende formatos brasileiros', () => {
    expect(parseMoney('1.300,50')).toBe(1300.5)
    expect(parseMoney('R$ 320')).toBe(320)
    expect(parseMoney('99.9')).toBe(99.9)
  })
})

describe('resumo e saldo', () => {
  const txs = [
    tx({ type: 'income', amount: 1300, status: 'paga', category: 'Salário', expense_kind: null }),
    tx({ amount: 100, expense_kind: 'fixa', status: 'paga' }),
    tx({ amount: 320, expense_kind: 'fixa', status: 'pendente' }),
    tx({ amount: 50, status: 'paga', category: 'Lazer' }),
    tx({ amount: 999, date: '2026-11-15', status: 'paga' }),
  ]
  const movs: ReserveMovement[] = [{ id: 'm', kind: 'deposito', amount: 300, date: '2026-12-05', note: null }]

  it('calcula o mês', () => {
    const s = monthSummary(txs, movs, '2026-12')
    expect(s.income).toBe(1300)
    expect(s.expenses).toBe(470)
    expect(s.expensesPaid).toBe(150)
    expect(s.expensesPending).toBe(320)
    expect(s.fixed).toBe(420)
    expect(s.saved).toBe(830)
    expect(s.reserveNet).toBe(300)
  })
  it('saldo disponível = inicial + recebido − pago − reserva', () => {
    // 100 + 1300 − (100 + 50 + 999) − 300
    expect(availableBalance(settings, txs, movs)).toBe(-49)
  })
  it('previsão desconta pendências e o que falta guardar', () => {
    const f = forecastEndOfMonth(settings, txs, movs, '2026-12')
    expect(f.pendingExpenses).toBe(320)
    expect(f.reserveToGo).toBe(0)
    expect(f.forecast).toBe(-49 - 320)
  })
})

describe('recorrências', () => {
  it('gera os meses que faltam, sem duplicar e respeitando exclusões', () => {
    const existing = [tx({ recurring_id: 'r1', recurring_month: '2026-11' })]
    const out = pendingRecurringTransactions([rule({ skipped_months: ['2027-01'] })], existing, '2027-02')
    expect(out.map((t) => t.recurring_month)).toEqual(['2026-12', '2027-02'])
    expect(out[0]).toMatchObject({ date: '2026-12-10', due_date: '2026-12-10', status: 'pendente', expense_kind: 'fixa', amount: 100 })
  })
  it('ignora regras pausadas ou encerradas', () => {
    expect(pendingRecurringTransactions([rule({ active: false })], [], '2027-01')).toHaveLength(0)
    expect(pendingRecurringTransactions([rule({ end_month: '2026-11' })], [], '2027-01')).toHaveLength(1)
  })
})

describe('orçamento', () => {
  const items: BudgetItem[] = [
    { id: 'b1', name: 'Fixas', amount: 620, source: 'fixed', categories: [], sort: 1 },
    { id: 'b2', name: 'Reserva', amount: 300, source: 'reserve', categories: [], sort: 2 },
    { id: 'b3', name: 'Lazer', amount: 130, source: 'categories', categories: ['Lazer', 'Restaurantes'], sort: 3 },
    { id: 'b4', name: 'Livre', amount: 100, source: 'other', categories: [], sort: 4 },
  ]
  it('soma cada grupo e avisa quando passa do limite', () => {
    const txs = [
      tx({ amount: 620, expense_kind: 'fixa' }),
      tx({ amount: 90, category: 'Lazer' }), tx({ amount: 60, category: 'Restaurantes' }),
      tx({ amount: 40, category: 'Mercado' }),
    ]
    const u = budgetUsage(items, txs, [{ id: 'm', kind: 'deposito', amount: 350, date: '2026-12-02', note: null }], '2026-12', 1300)
    expect(u.map((x) => x.spent)).toEqual([620, 350, 150, 40])
    expect(u.map((x) => x.over)).toEqual([false, false, true, false])
    expect(u[0].share).toBeCloseTo(620 / 1300)
  })
})

describe('reserva', () => {
  it('calcula etapas e previsão', () => {
    const goals = [{ id: 'a', target: 1000, sort: 1 }, { id: 'b', target: 2000, sort: 2 }, { id: 'c', target: 3000, sort: 3 }]
    const total = reserveTotal([
      { id: '1', kind: 'deposito', amount: 1300, date: '2026-10-01', note: null },
      { id: '2', kind: 'retirada', amount: 100, date: '2026-11-01', note: null },
    ])
    expect(total).toBe(1200)
    const p = reserveProgress(goals, total, 300, '2026-12')
    expect(p[0]).toMatchObject({ reached: true, pct: 1 })
    expect(p[1].pct).toBeCloseTo(0.2)
    expect(p[1]).toMatchObject({ missing: 800, monthsLeft: 3, eta: '2027-03' })
    expect(p[2]).toMatchObject({ missing: 1800, monthsLeft: 6, eta: '2027-06' })
  })
})

describe('alertas', () => {
  it('lista contas pendentes perto do vencimento e atrasadas', () => {
    const txs = [
      tx({ name: 'a', status: 'pendente', due_date: '2026-12-05' }),
      tx({ name: 'b', status: 'pendente', due_date: '2026-12-20' }),
      tx({ name: 'c', status: 'paga', due_date: '2026-12-04' }),
      tx({ name: 'd', status: 'pendente', due_date: '2026-12-01' }),
    ]
    expect(upcomingBills(txs, '2026-12-03', 5).map((a) => [a.tx.name, a.days])).toEqual([['d', -2], ['a', 2]])
  })
})

describe('sugestão de categoria', () => {
  it('usa o histórico antes das palavras-chave', () => {
    const hist = [tx({ name: 'Padaria do Zé', category: 'Mercado' })]
    expect(suggestCategory('padaria do ze', 'expense', hist)).toBe('Mercado')
    expect(suggestCategory('Padaria nova', 'expense', [])).toBe('Restaurantes')
    expect(suggestCategory('Plano de Saúde', 'expense', [])).toBe('Saúde')
    expect(suggestCategory('Uber casa', 'expense', [])).toBe('Transporte')
    expect(suggestCategory('Freela logo', 'income', [])).toBe('Freelance')
  })
})
