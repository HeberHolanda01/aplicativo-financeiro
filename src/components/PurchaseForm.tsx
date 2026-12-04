import { useState, type FormEvent } from 'react'
import { useData } from '../context/DataContext'
import { invoiceMonthFor, splitInstallments } from '../lib/cards'
import { EXPENSE_CATEGORIES, suggestCategory } from '../lib/categories'
import { monthLabel, todayISO } from '../lib/dates'
import { formatBRL, parseMoney } from '../lib/format'
import { Button, Label } from './ui'

export function PurchaseForm({ cardId, onDone, initialName = '', initialAmount = '', initialCategory = '' }: {
  cardId?: string; onDone: () => void; initialName?: string; initialAmount?: string; initialCategory?: string
}) {
  const { data, createPurchase } = useData()
  const [card, setCard] = useState(cardId ?? data.cards[0]?.id ?? '')
  const [name, setName] = useState(initialName)
  const [amount, setAmount] = useState(initialAmount)
  const [installments, setInstallments] = useState('1')
  const [date, setDate] = useState(todayISO())
  const [category, setCategory] = useState(initialCategory)
  const [description, setDescription] = useState('')
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const suggestion = suggestCategory(name, 'expense', data.transactions)
  const cat = category || suggestion || ''
  const total = parseMoney(amount || '0')
  const n = Math.max(1, Math.min(48, Number(installments) || 1))
  const c = data.cards.find((x) => x.id === card)
  const firstInvoice = c ? invoiceMonthFor(date, c.closing_day) : null

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!card) return setErr('Cadastre um cartão primeiro.')
    if (!name.trim() || !Number.isFinite(total) || total <= 0) return setErr('Informe o nome e o valor total.')
    if (!cat) return setErr('Escolha uma categoria.')
    setSaving(true)
    try {
      await createPurchase({ card_id: card, name: name.trim(), total_amount: total, installments: n, purchase_date: date, category: cat, description: description.trim() || null })
      onDone()
    } catch { setErr('Não foi possível salvar.'); setSaving(false) }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><Label label="O que comprou"><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Fone de ouvido" autoFocus /></Label></div>
      <Label label="Cartão">
        <select className="field" value={card} onChange={(e) => setCard(e.target.value)}>
          {data.cards.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </Label>
      <Label label="Categoria">
        <select className="field" value={cat} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Selecione…</option>
          {EXPENSE_CATEGORIES.map((x) => <option key={x}>{x}</option>)}
        </select>
      </Label>
      <Label label="Valor total (R$)"><input className="field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></Label>
      <Label label="Parcelas"><input className="field" type="number" min={1} max={48} value={installments} onChange={(e) => setInstallments(e.target.value)} /></Label>
      <Label label="Data da compra"><input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Label>
      <Label label="Descrição (opcional)"><input className="field" value={description} onChange={(e) => setDescription(e.target.value)} /></Label>
      {total > 0 && firstInvoice && (
        <p className="rounded-xl bg-navy-50 p-3 text-sm text-navy-600 sm:col-span-2 dark:bg-navy-950 dark:text-navy-300">
          {n > 1 ? <>{n}x de <b>{formatBRL(splitInstallments(total, n)[1])}</b>{splitInstallments(total, n)[0] !== splitInstallments(total, n)[1] ? ` (1ª de ${formatBRL(splitInstallments(total, n)[0])})` : ''}, </> : 'À vista, '}
          começando na fatura de <b>{monthLabel(firstInvoice, true).toLowerCase()}</b>.
        </p>
      )}
      {err && <p className="text-sm text-expense sm:col-span-2">{err}</p>}
      <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="secondary" onClick={onDone}>Cancelar</Button><Button type="submit" disabled={saving}>{saving ? 'Salvando…' : 'Salvar compra'}</Button></div>
    </form>
  )
}

