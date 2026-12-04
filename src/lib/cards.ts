import type { CardPurchase, CreditCard, Transaction } from '../types'
import { addMonths, dateInMonth, monthOf } from './dates'

const r2 = (n: number) => Math.round(n * 100) / 100

/** Em qual fatura (mês de fechamento) cai uma compra. Compras no dia do fechamento ou depois vão para a próxima. */
export function invoiceMonthFor(purchaseDate: string, closingDay: number): string {
  const month = monthOf(purchaseDate)
  return purchaseDate >= dateInMonth(month, closingDay) ? addMonths(month, 1) : month
}

export function closingDateFor(card: Pick<CreditCard, 'closing_day'>, invoiceMonth: string): string {
  return dateInMonth(invoiceMonth, card.closing_day)
}

/** Vencimento da fatura: no mesmo mês do fechamento se o dia de vencimento for depois dele, senão no mês seguinte. */
export function dueDateFor(card: Pick<CreditCard, 'closing_day' | 'due_day'>, invoiceMonth: string): string {
  return card.due_day > card.closing_day ? dateInMonth(invoiceMonth, card.due_day) : dateInMonth(addMonths(invoiceMonth, 1), card.due_day)
}

/** Divide o valor em parcelas; a diferença de centavos fica na primeira. */
export function splitInstallments(total: number, n: number): number[] {
  const base = Math.floor((total * 100) / n) / 100
  const first = r2(total - base * (n - 1))
  return Array.from({ length: n }, (_, i) => (i === 0 ? first : base))
}

/** Gera uma despesa por parcela, cada uma na fatura do mês correspondente. */
export function installmentTransactions(purchase: CardPurchase, card: CreditCard): Omit<Transaction, 'id'>[] {
  const firstInvoice = invoiceMonthFor(purchase.purchase_date, card.closing_day)
  return splitInstallments(purchase.total_amount, purchase.installments).map((amount, i) => {
    const invoice = addMonths(firstInvoice, i)
    const due = dueDateFor(card, invoice)
    return {
      type: 'expense',
      name: purchase.name,
      amount,
      category: purchase.category,
      date: due,
      due_date: due,
      payment_method: 'Cartão de crédito',
      description: purchase.description,
      expense_kind: 'variavel',
      status: 'pendente',
      recurring_id: null,
      recurring_month: null,
      card_id: card.id,
      purchase_id: purchase.id,
      installment: i + 1,
      installments: purchase.installments,
      invoice_month: invoice,
    }
  })
}

export type InvoiceStatus = 'paga' | 'fechada' | 'aberta' | 'futura'

export interface Invoice {
  month: string
  closing: string
  due: string
  items: Transaction[]
  total: number
  paid: number
  status: InvoiceStatus
}

export function currentInvoiceMonth(card: CreditCard, today: string): string {
  return invoiceMonthFor(today, card.closing_day)
}

export function invoicesFor(card: CreditCard, txs: Transaction[], today: string): Invoice[] {
  const mine = txs.filter((t) => t.card_id === card.id && t.invoice_month)
  const months = [...new Set(mine.map((t) => t.invoice_month!))]
  const open = currentInvoiceMonth(card, today)
  if (!months.includes(open)) months.push(open)
  return months.sort().map((month) => {
    const items = mine.filter((t) => t.invoice_month === month)
    const total = r2(items.reduce((a, t) => a + t.amount, 0))
    const paid = r2(items.filter((t) => t.status === 'paga').reduce((a, t) => a + t.amount, 0))
    const closing = closingDateFor(card, month)
    const status: InvoiceStatus = items.length > 0 && paid >= total ? 'paga' : today >= closing ? 'fechada' : month === open ? 'aberta' : 'futura'
    return { month, closing, due: dueDateFor(card, month), items, total, paid, status }
  })
}

/** Limite usado = tudo que ainda não foi pago no cartão (inclui parcelas futuras). */
export function cardUsage(card: CreditCard, txs: Transaction[]) {
  const used = r2(txs.filter((t) => t.card_id === card.id && t.status === 'pendente').reduce((a, t) => a + t.amount, 0))
  return { used, available: r2(card.limit_total - used), pct: card.limit_total > 0 ? used / card.limit_total : 0 }
}

export function purchaseProgress(purchase: CardPurchase, txs: Transaction[]) {
  const items = txs.filter((t) => t.purchase_id === purchase.id)
  const paid = items.filter((t) => t.status === 'paga').length
  const remainingAmount = r2(items.filter((t) => t.status === 'pendente').reduce((a, t) => a + t.amount, 0))
  return { paid, remaining: items.length - paid, remainingAmount, total: items.length }
}
