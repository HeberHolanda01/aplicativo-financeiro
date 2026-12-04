import { describe, expect, it } from 'vitest'
import type { AppData, CardPurchase, CreditCard, Goal, Transaction } from '../types'
import { cardUsage, dueDateFor, installmentTransactions, invoiceMonthFor, invoicesFor, splitInstallments } from './cards'
import { availableBalance, budgetUsage } from './finance'
import { goalStatus } from './goals'
import { buildInsights } from './insights'

const card: CreditCard = { id: 'c1', name: 'Cartão', limit_total: 2000, closing_day: 25, due_day: 5, color: 'navy' }
const purchase: CardPurchase = { id: 'p1', card_id: 'c1', name: 'Fone', total_amount: 100, installments: 3, purchase_date: '2026-12-10', category: 'Compras', description: null }
let n = 0
const tx = (p: Partial<Transaction>): Transaction => ({
  id: `t${n++}`, type: 'expense', name: 'x', amount: 0, category: 'Outros', date: '2026-12-01', due_date: null, payment_method: null,
  description: null, expense_kind: 'variavel', status: 'paga', recurring_id: null, recurring_month: null, ...p,
})

describe('cartões', () => {
  it('escolhe a fatura pelo dia de fechamento', () => {
    expect(invoiceMonthFor('2026-12-24', 25)).toBe('2026-12')
    expect(invoiceMonthFor('2026-12-25', 25)).toBe('2027-01')
  })
  it('vencimento no mês seguinte quando vence antes do fechamento', () => {
    expect(dueDateFor(card, '2026-12')).toBe('2027-01-05')
    expect(dueDateFor({ closing_day: 3, due_day: 10 }, '2026-12')).toBe('2026-12-10')
  })
  it('divide parcelas sem perder centavos', () => {
    const p = splitInstallments(100, 3)
    expect(p).toEqual([33.34, 33.33, 33.33])
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(100)
  })
  it('lança uma despesa por fatura', () => {
    const rows = installmentTransactions(purchase, card)
    expect(rows.map((r) => [r.invoice_month, r.date, r.installment])).toEqual([
      ['2026-12', '2027-01-05', 1], ['2027-01', '2027-02-05', 2], ['2027-02', '2027-03-05', 3],
    ])
  })
  it('calcula limite e status das faturas', () => {
    const rows = installmentTransactions(purchase, card).map((r, i) => ({ ...r, id: `i${i}`, status: i === 0 ? 'paga' as const : 'pendente' as const }))
    expect(cardUsage(card, rows)).toMatchObject({ used: 66.66, available: 1933.34 })
    const inv = invoicesFor(card, rows, '2026-12-28')
    expect(inv.map((i) => [i.month, i.status])).toEqual([['2026-12', 'paga'], ['2027-01', 'aberta'], ['2027-02', 'futura']])
  })
})

describe('metas', () => {
  const goal: Goal = { id: 'g', name: 'Notebook', target: 3000, deadline: '2027-06-30', monthly_contribution: 300, initial_amount: 100, icon: 'laptop', archived: false }
  it('calcula progresso, previsão e o necessário para o prazo', () => {
    const s = goalStatus(goal, [{ id: 'a', goal_id: 'g', kind: 'deposito', amount: 500, date: '2026-12-01', note: null }], '2026-12-04')
    expect(s).toMatchObject({ saved: 600, missing: 2400, monthsLeft: 8, eta: '2027-07', onTrack: false })
    expect(s.pct).toBeCloseTo(0.2)
    expect(s.neededMonthly).toBe(342.86)
  })
  it('contribuições saem do saldo e contam no orçamento de objetivos', () => {
    const contribs = [{ id: 'a', goal_id: 'g', kind: 'deposito' as const, amount: 150, date: '2026-12-02', note: null }]
    expect(availableBalance(null, [tx({ type: 'income', amount: 1000, expense_kind: null })], [], contribs)).toBe(850)
    const u = budgetUsage([{ id: 'b', name: 'Objetivos', amount: 150, source: 'goals', categories: [], sort: 1 }], [], [], '2026-12', 1300, contribs)
    expect(u[0]).toMatchObject({ spent: 150, over: false })
  })
})

describe('inteligência', () => {
  const base: AppData = { settings: null, transactions: [], recurring: [], budget: [], reserveMovements: [], reserveGoals: [], goals: [], goalContributions: [], cards: [], purchases: [] }
  it('não inventa nada sem dados', () => {
    expect(buildInsights(base, '2026-11', '2026-12-04')).toEqual([])
  })
  it('aponta categoria acima da média e gasto que se repete', () => {
    const t: Transaction[] = []
    for (const m of ['2026-08', '2026-09', '2026-10']) {
      t.push(tx({ type: 'income', amount: 1300, date: `${m}-05`, expense_kind: null, category: 'Salário' }))
      t.push(tx({ name: 'iFood', amount: 50, date: `${m}-12`, category: 'Restaurantes' }))
    }
    t.push(tx({ type: 'income', amount: 1300, date: '2026-11-05', expense_kind: null, category: 'Salário' }))
    t.push(tx({ name: 'iFood', amount: 200, date: '2026-11-12', category: 'Restaurantes' }))
    const ins = buildInsights({ ...base, transactions: t }, '2026-11', '2026-12-04')
    const ids = ins.map((i) => i.id)
    expect(ids).toContain('cat-Restaurantes')
    expect(ins.find((i) => i.id === 'potencial')?.saving).toBe(150)
    expect(ids).toContain('rec-ifood')
    expect(ids).toContain('aumento')
  })
})
