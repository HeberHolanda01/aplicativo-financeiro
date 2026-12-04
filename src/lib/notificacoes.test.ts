import { describe, expect, it } from 'vitest'
import type { AppData, Transaction } from '../types'
import { generateNotifications, isoWeek } from './notifications/engine'
import { DEFAULT_PREFS, inQuietHours, mergePrefs, shouldPush } from './notifications/prefs'
import { nowInBrazil } from './notifications/services'
import { simulatePurchase } from './simulate'

let n = 0
const tx = (p: Partial<Transaction>): Transaction => ({
  id: `t${n++}`, type: 'expense', name: 'x', amount: 0, category: 'Outros', date: '2026-12-01', due_date: null, payment_method: null,
  description: null, expense_kind: 'variavel', status: 'paga', recurring_id: null, recurring_month: null, ...p,
})
const base: AppData = {
  settings: { id: 's', monthly_income: 1300, reserve_monthly: 300, opening_balance: 500, alert_days: 5 },
  transactions: [], recurring: [], budget: [], reserveMovements: [], reserveGoals: [], goals: [], goalContributions: [], cards: [], purchases: [],
}
const run = (data: AppData, today = '2026-12-04', extra = {}) => generateNotifications({ data, prefs: DEFAULT_PREFS, today, ...extra })
const keys = (xs: { key: string }[]) => xs.map((x) => x.key)

describe('motor de notificações', () => {
  it('sem dados, não inventa nada', () => {
    expect(run(base)).toEqual([])
  })
  it('contas: aviso, vence hoje e atraso (agrupando várias)', () => {
    const d = { ...base, transactions: [tx({ name: 'Academia', amount: 100, status: 'pendente', due_date: '2026-12-06' }), tx({ name: 'Luz', amount: 80, status: 'pendente', due_date: '2026-12-04' })] }
    const out = run(d)
    expect(out.find((x) => x.title === 'Academia vence em 2 dias')?.priority).toBe('alta')
    expect(out.find((x) => x.title === 'Luz vence hoje')?.priority).toBe('urgente')
    const late = run({ ...base, transactions: [tx({ amount: 10, status: 'pendente', due_date: '2026-12-01' }), tx({ amount: 20, status: 'pendente', due_date: '2026-11-28' })] })
    expect(late.find((x) => x.key.startsWith('atrasadas:'))?.title).toBe('2 contas em atraso')
  })
  it('faturas de cartão viram um aviso só por fatura', () => {
    const d = { ...base, cards: [{ id: 'c', name: 'Nubank', limit_total: 1000, closing_day: 25, due_day: 5, color: 'navy' }],
      transactions: [1, 2].map((i) => tx({ amount: 50 * i, status: 'pendente', due_date: '2026-12-05', card_id: 'c', invoice_month: '2026-11' })) }
    const out = run(d).filter((x) => x.category === 'vencimentos')
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ key: 'cartao:c:2026-11:aviso', title: 'Fatura do Nubank vence em 1 dia' })
  })
  it('orçamento perto do limite e ultrapassado', () => {
    const d = { ...base, budget: [
      { id: 'b1', name: 'Lazer', amount: 100, source: 'categories' as const, categories: ['Lazer'], sort: 1 },
      { id: 'b2', name: 'Livre', amount: 100, source: 'other' as const, categories: [], sort: 2 },
    ], transactions: [tx({ amount: 85, category: 'Lazer' }), tx({ amount: 120, category: 'Mercado' })] }
    const out = run(d).filter((x) => x.category === 'orcamento')
    expect(keys(out)).toEqual(['orcamento:b1:2026-12:aviso', 'orcamento:b2:2026-12:100'])
  })
  it('despesa incomum', () => {
    const hist = ['2026-09-01', '2026-10-01', '2026-11-01'].map((date) => tx({ amount: 40, category: 'Restaurantes', date }))
    const out = run({ ...base, transactions: [...hist, tx({ id: 'big', name: 'Jantar', amount: 180, category: 'Restaurantes', date: '2026-12-03' })] })
    expect(keys(out)).toContain('incomum:big')
  })
  it('previsão negativa e sinais de aperto', () => {
    const d = { ...base, settings: { ...base.settings!, opening_balance: 0 }, transactions: [
      tx({ type: 'income', amount: 1000, expense_kind: null }), tx({ amount: 1250, status: 'paga' }),
    ], reserveMovements: [{ id: 'r', kind: 'retirada' as const, amount: 50, date: '2026-12-02', note: null }, { id: 'r0', kind: 'deposito' as const, amount: 100, date: '2026-10-02', note: null }] }
    const out = run(d)
    expect(keys(out)).toContain('previsao-negativa:2026-12')
    expect(out.find((x) => x.key === 'dificuldade:2026-12')?.priority).toBe('urgente')
  })
  it('meta alcançada e etapa da reserva', () => {
    const d = { ...base,
      goals: [{ id: 'g', name: 'Notebook', target: 100, deadline: null, monthly_contribution: 10, initial_amount: 100, icon: 'laptop', archived: false }],
      reserveGoals: [{ id: 'e1', target: 1000, sort: 1 }],
      reserveMovements: [{ id: 'r', kind: 'deposito' as const, amount: 1000, date: '2026-11-02', note: null }] }
    expect(keys(run(d))).toEqual(expect.arrayContaining(['meta:g:concluida', 'reserva:etapa:e1:1000']))
  })
  it('resumo semanal (segunda) e fechamento do mês anterior', () => {
    const d = { ...base, transactions: [tx({ amount: 30, date: '2026-11-25', category: 'Lazer' }), tx({ type: 'income', amount: 1300, date: '2026-11-05', expense_kind: null })] }
    const out = run(d, '2026-12-01') // terça; resumo da semana ancorado na segunda 30/11
    expect(keys(out)).toEqual(expect.arrayContaining(['semanal:2026-11-30', 'fechamento:2026-11']))
    expect(out.find((x) => x.key === 'fechamento:2026-11')?.details?.find((x) => x.label === 'Saldo do mês')?.value).toContain('1.270,00')
  })
  it('categorias desligadas não geram nada', () => {
    const prefs = mergePrefs({ categories: { vencimentos: false } })
    const d = { ...base, transactions: [tx({ amount: 100, status: 'pendente', due_date: '2026-12-04' })] }
    expect(generateNotifications({ data: d, prefs, today: '2026-12-04' }).filter((x) => x.category === 'vencimentos')).toEqual([])
  })
  it('dólar abaixo do limite', () => {
    const out = run(base, '2026-12-04', { dollar: { bid: 5.1, pctChange: -1 }, alerts: { dollarOn: true, dollarBelow: 5.2 } })
    expect(keys(out)).toEqual(['dolar:2026-12-04'])
  })
  it('semana ISO', () => {
    expect(isoWeek('2026-12-04')).toBe('2026-W49')
    expect(isoWeek('2027-01-01')).toBe('2026-W53')
  })
})

describe('preferências', () => {
  it('horário silencioso que atravessa a meia-noite', () => {
    expect(inQuietHours(DEFAULT_PREFS, '23:30')).toBe(true)
    expect(inQuietHours(DEFAULT_PREFS, '07:59')).toBe(true)
    expect(inQuietHours(DEFAULT_PREFS, '08:00')).toBe(false)
  })
  it('frequência e silêncio decidem o que vai para o celular', () => {
    const p = DEFAULT_PREFS // "importantes"
    expect(shouldPush({ category: 'orcamento', priority: 'normal' }, p, '12:00')).toBe(false)
    expect(shouldPush({ category: 'orcamento', priority: 'alta' }, p, '12:00')).toBe(true)
    expect(shouldPush({ category: 'resumos', priority: 'normal' }, p, '12:00')).toBe(true)
    expect(shouldPush({ category: 'orcamento', priority: 'alta' }, p, '23:00')).toBe(false)
    expect(shouldPush({ category: 'vencimentos', priority: 'urgente' }, p, '23:00')).toBe(true)
    expect(shouldPush({ category: 'sugestoes', priority: 'alta' }, p, '12:00')).toBe(false) // push de sugestões desligado por padrão
  })
  it('fuso de Fortaleza', () => {
    expect(nowInBrazil(new Date('2026-12-05T01:30:00Z'))).toEqual({ date: '2026-12-04', time: '22:30' })
  })
})

describe('simulador', () => {
  const data: AppData = { ...base, budget: [{ id: 'b', name: 'Lazer', amount: 130, source: 'categories', categories: ['Lazer'], sort: 1 }],
    transactions: [tx({ type: 'income', amount: 1300, expense_kind: null }), tx({ amount: 620, expense_kind: 'fixa' })] }
  it('compra à vista que cabe', () => {
    const r = simulatePurchase(data, { amount: 100, installments: 1, category: 'Lazer', cardId: null, date: '2026-12-04' }, '2026-12-04')
    expect(r.forecastAfter).toBe(r.forecastBefore - 100)
    expect(r.budget).toMatchObject({ name: 'Lazer', after: 100, over: false })
    expect(r.verdict).toBe('tranquilo')
  })
  it('compra grande parcelada no cartão', () => {
    const d = { ...data, cards: [{ id: 'c', name: 'Nubank', limit_total: 5000, closing_day: 25, due_day: 5, color: 'navy' }],
      recurring: [{ id: 'r', type: 'expense' as const, name: 'Fixas', amount: 620, category: 'Saúde', day_of_month: 10, start_month: '2026-12', end_month: null, payment_method: null, active: true, skipped_months: [] }] }
    const r = simulatePurchase(d, { amount: 3000, installments: 3, category: 'Lazer', cardId: 'c', date: '2026-12-04' }, '2026-12-04')
    expect(r.months.map((m) => m.month)).toEqual(['2027-01', '2027-02', '2027-03'])
    expect(r.forecastAfter).toBe(r.forecastBefore) // nada neste mês
    expect(r.budget?.over).toBe(false) // a parcela não cai no mês da compra
    expect(r.months[0].committedAfter).toBeCloseTo((620 + 1000) / 1300)
    expect(r.verdict).toBe('arriscado')
  })
})
