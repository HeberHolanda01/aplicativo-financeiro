import { Sparkles } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useData } from '../context/DataContext'
import { categoriesFor, PAYMENT_METHODS, suggestCategory } from '../lib/categories'
import { todayISO } from '../lib/dates'
import { money, parseMoney } from '../lib/format'
import type { Transaction, TxType } from '../types'
import { Button, Label } from './ui'
import { PurchaseForm } from './PurchaseForm'

export function TransactionForm({ type, initial, onDone }: { type: TxType; initial?: Transaction; onDone: () => void }) {
  const { data, create, update } = useData()
  const isExpense = type === 'expense'
  const [name, setName] = useState(initial?.name ?? '')
  const [amount, setAmount] = useState(initial ? money(initial.amount) : '')
  const [category, setCategory] = useState(initial?.category ?? '')
  const [categoryTouched, setCategoryTouched] = useState(!!initial)
  const [date, setDate] = useState(initial?.date ?? todayISO())
  const [dueDate, setDueDate] = useState(initial?.due_date ?? '')
  const [payment, setPayment] = useState(initial?.payment_method ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [kind, setKind] = useState(initial?.expense_kind ?? 'variavel')
  const [status, setStatus] = useState(initial?.status ?? 'paga')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  const suggestion = useMemo(() => suggestCategory(name, type, data.transactions), [name, type, data.transactions])
  const effectiveCategory = category || (!categoryTouched && suggestion) || ''

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = parseMoney(amount)
    if (!name.trim()) return setErr('Informe um nome.')
    if (!Number.isFinite(value) || value <= 0) return setErr('Informe um valor válido.')
    if (!effectiveCategory) return setErr('Escolha uma categoria.')
    setSaving(true)
    const row: Partial<Transaction> = {
      type, name: name.trim(), amount: value, category: effectiveCategory, date,
      due_date: isExpense && dueDate ? dueDate : null,
      payment_method: payment || null, description: description.trim() || null,
      expense_kind: isExpense ? (kind as 'fixa' | 'variavel') : null,
      status: status as 'paga' | 'pendente',
    }
    try {
      if (initial) await update<Transaction>('transactions', initial.id, row)
      else await create<Transaction>('transactions', { ...row, recurring_id: null, recurring_month: null })
      onDone()
    } catch {
      setErr('Não foi possível salvar. Tente novamente.')
      setSaving(false)
    }
  }

  if (!initial && isExpense && payment === 'Cartão de crédito' && data.cards.length > 0) {
    return (
      <div className="space-y-3">
        <p className="rounded-xl bg-gold-100 p-3 text-xs text-gold-700 dark:bg-gold-400/10 dark:text-gold-300">
          Compra no cartão: escolha o cartão e o número de parcelas. Cada parcela entra sozinha na fatura do mês certo.
          <button type="button" className="ml-1 underline" onClick={() => setPayment('')}>Voltar</button>
        </p>
        <PurchaseForm onDone={onDone} initialName={name} initialAmount={amount} initialCategory={effectiveCategory} />
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label label={isExpense ? 'Nome da despesa' : 'Fonte da receita'}>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder={isExpense ? 'Ex.: Academia, iFood, Farmácia' : 'Ex.: Salário, Freela site'} autoFocus />
          </Label>
        </div>
        <Label label="Valor (R$)">
          <input className="field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" />
        </Label>
        <Label
          label="Categoria"
          hint={!categoryTouched && suggestion ? <span className="inline-flex items-center gap-1 text-gold-600 dark:text-gold-300"><Sparkles size={12} /> Sugerida: {suggestion}</span> : undefined}
        >
          <select className="field" value={effectiveCategory} onChange={(e) => { setCategory(e.target.value); setCategoryTouched(true) }}>
            <option value="">Selecione…</option>
            {categoriesFor(type).map((c) => <option key={c}>{c}</option>)}
          </select>
        </Label>
        <Label label={isExpense ? 'Data da compra' : 'Data do recebimento'}>
          <input type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Label>
        {isExpense ? (
          <Label label="Vencimento (opcional)">
            <input type="date" className="field" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Label>
        ) : (
          <Label label="Forma de recebimento">
            <select className="field" value={payment} onChange={(e) => setPayment(e.target.value)}>
              <option value="">—</option>
              {PAYMENT_METHODS.map((p) => <option key={p}>{p}</option>)}
            </select>
          </Label>
        )}
        {isExpense && (
          <>
            <Label label="Forma de pagamento">
              <select className="field" value={payment} onChange={(e) => setPayment(e.target.value)}>
                <option value="">—</option>
                {PAYMENT_METHODS.map((p) => <option key={p}>{p}</option>)}
              </select>
            </Label>
            <Label label="Tipo">
              <Segmented value={kind} onChange={setKind} options={[['variavel', 'Variável'], ['fixa', 'Fixa']]} />
            </Label>
          </>
        )}
        <Label label="Status">
          <Segmented value={status} onChange={setStatus} options={[['paga', isExpense ? 'Paga' : 'Recebida'], ['pendente', 'Pendente']]} />
        </Label>
        <div className="sm:col-span-2">
          <Label label="Descrição (opcional)">
            <textarea className="field min-h-16" value={description} onChange={(e) => setDescription(e.target.value)} />
          </Label>
        </div>
      </div>
      {err && <p className="text-sm text-expense">{err}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onDone}>Cancelar</Button>
        <Button type="submit" disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</Button>
      </div>
    </form>
  )
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="flex rounded-xl bg-navy-100 p-1 dark:bg-navy-800">
      {options.map(([v, label]) => (
        <button
          type="button" key={v} onClick={() => onChange(v)}
          className={`flex-1 rounded-lg px-3 py-1.5 text-sm transition ${value === v ? 'bg-white font-medium shadow-sm dark:bg-navy-950' : 'text-navy-500 dark:text-navy-300'}`}
        >{label}</button>
      ))}
    </div>
  )
}
