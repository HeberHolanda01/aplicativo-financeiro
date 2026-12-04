import { describe, expect, it } from 'vitest'
import { buildAlerts, filterNew, todayInBrazil } from '../../api/_alertas-core.js'

const base = { alert_topic: 'x', alert_dollar_on: true, alert_dollar_below: 5.2, alert_spending_on: true, alert_spending_pct: 20, alert_cards_on: true, alert_card_days: 3 }
const e = (p: object) => ({ type: 'expense', amount: 0, category: 'Outros', date: '2026-12-01', due_date: null, status: 'paga', expense_kind: 'variavel', card_id: null, invoice_month: null, ...p })

describe('alertas', () => {
  it('dólar abaixo do limite', () => {
    const a = buildAlerts({ settings: base, transactions: [], cards: [], dollar: { bid: 5.1, pctChange: -0.8 }, today: '2026-12-04' })
    expect(a.map((x) => x.key)).toEqual(['dolar:2026-12-04'])
    expect(buildAlerts({ settings: base, transactions: [], cards: [], dollar: { bid: 5.3, pctChange: 0 }, today: '2026-12-04' })).toEqual([])
    expect(buildAlerts({ settings: { ...base, alert_dollar_on: false }, transactions: [], cards: [], dollar: { bid: 5.1, pctChange: 0 }, today: '2026-12-04' })).toEqual([])
  })
  it('gastos acima da média e categoria disparada', () => {
    const tx = [
      e({ amount: 500, date: '2026-10-10' }), e({ amount: 500, date: '2026-11-10', category: 'Lazer' }), e({ amount: 50, date: '2026-10-12', category: 'Lazer' }),
      e({ amount: 700, date: '2026-12-02', category: 'Lazer' }), e({ amount: 999, date: '2026-12-20' }),
    ]
    const keys = buildAlerts({ settings: base, transactions: tx, cards: [], dollar: null, today: '2026-12-04' }).map((x) => x.key)
    expect(keys).toEqual(['gastos:2026-12', 'categoria:2026-12:Lazer'])
  })
  it('fatura de cartão: aviso, hoje e atrasada', () => {
    const tx = [
      e({ amount: 100, card_id: 'c', invoice_month: '2026-11', due_date: '2026-12-06', status: 'pendente' }),
      e({ amount: 50, card_id: 'c', invoice_month: '2026-11', due_date: '2026-12-06', status: 'pendente' }),
      e({ amount: 80, card_id: 'c', invoice_month: '2026-12', due_date: '2027-01-06', status: 'pendente' }),
    ]
    const a = buildAlerts({ settings: base, transactions: tx, cards: [{ id: 'c', name: 'Nubank' }], dollar: null, today: '2026-12-04' })
    expect(a).toHaveLength(1)
    expect(a[0]).toMatchObject({ key: 'cartao:c:2026-11:aviso', title: 'Fatura do Nubank vence em 2 dias' })
    expect(buildAlerts({ settings: base, transactions: tx, cards: [], dollar: null, today: '2026-12-06' })[0].key).toBe('cartao:c:2026-11:hoje')
    expect(buildAlerts({ settings: base, transactions: tx, cards: [], dollar: null, today: '2026-12-08' })[0].key).toBe('cartao:c:2026-11:atrasada')
  })
  it('não repete alertas já enviados', () => {
    const alerts = [{ key: 'gastos:2026-12', title: '', message: '', tags: [], priority: 3 }]
    const first = filterNew(alerts, { 'velho:2026-08': '2026-08-01' }, '2026-12-04')
    expect(first.fresh).toHaveLength(1)
    expect(first.state).toEqual({ 'gastos:2026-12': '2026-12-04' })
    expect(filterNew(alerts, first.state, '2026-12-05').fresh).toHaveLength(0)
  })
  it('data no fuso de Fortaleza', () => {
    expect(todayInBrazil(new Date('2026-12-05T01:30:00Z'))).toBe('2026-12-04')
  })
})
