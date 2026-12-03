import { Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Segmented } from '../components/TransactionForm'
import { Badge, Button, Empty, Label, Modal, Money, PageHeader } from '../components/ui'
import { useData } from '../context/DataContext'
import { categoriesFor, PAYMENT_METHODS, suggestCategory } from '../lib/categories'
import { currentMonth, monthLabel } from '../lib/dates'
import { formatBRL, money, parseMoney } from '../lib/format'
import type { RecurringRule, TxType } from '../types'

export default function Recurring() {
  const { data, updateRecurring, remove } = useData()
  const [editing, setEditing] = useState<RecurringRule | null>(null)
  const [adding, setAdding] = useState<TxType | null>(null)
  const active = data.recurring.filter((r) => r.active)
  const totalExp = active.filter((r) => r.type === 'expense').reduce((a, r) => a + r.amount, 0)
  const totalInc = active.filter((r) => r.type === 'income').reduce((a, r) => a + r.amount, 0)

  async function del(r: RecurringRule) {
    if (window.confirm(`Excluir a recorrência "${r.name}"? Os lançamentos já criados continuam no histórico.`)) await remove('recurring_rules', r.id)
  }

  const section = (type: TxType) => {
    const rules = data.recurring.filter((r) => r.type === type).sort((a, b) => a.day_of_month - b.day_of_month)
    return (
      <div className="card">
        <div className="flex items-center justify-between border-b border-navy-100 px-4 py-3 dark:border-navy-800">
          <h2 className="font-semibold">{type === 'expense' ? 'Despesas fixas' : 'Receitas recorrentes'}</h2>
          <span className="text-sm text-navy-500">Total: <b className={type === 'expense' ? 'text-expense dark:text-expense-dark' : 'text-income dark:text-income-dark'}>{formatBRL(type === 'expense' ? totalExp : totalInc)}</b>/mês</span>
        </div>
        {rules.length === 0 ? <div className="p-4"><Empty>Nada cadastrado ainda.</Empty></div> : (
          <ul className="divide-y divide-navy-100 dark:divide-navy-800">
            {rules.map((r) => (
              <li key={r.id} className={`flex items-center gap-3 px-4 py-3 ${r.active ? '' : 'opacity-50'}`}>
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-100 text-sm font-semibold dark:bg-navy-800">{r.day_of_month}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5"><span className="truncate font-medium">{r.name}</span>{!r.active && <Badge>Pausada</Badge>}</div>
                  <div className="text-xs text-navy-400">{r.category} · todo dia {r.day_of_month} · desde {monthLabel(r.start_month)}{r.end_month ? ` até ${monthLabel(r.end_month)}` : ''}</div>
                </div>
                <Money value={r.amount} tone={type} />
                <div className="flex shrink-0">
                  <button onClick={() => updateRecurring(r, { active: !r.active })} className="rounded-lg p-2 text-navy-400 hover:bg-navy-100 dark:hover:bg-navy-800" aria-label={r.active ? 'Pausar' : 'Reativar'} title={r.active ? 'Pausar' : 'Reativar'}>
                    {r.active ? <Pause size={15} /> : <Play size={15} />}
                  </button>
                  <button onClick={() => setEditing(r)} className="rounded-lg p-2 text-navy-400 hover:bg-navy-100 dark:hover:bg-navy-800" aria-label="Editar"><Pencil size={15} /></button>
                  <button onClick={() => del(r)} className="rounded-lg p-2 text-navy-400 hover:bg-expense/10 hover:text-expense" aria-label="Excluir"><Trash2 size={15} /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title="Recorrentes"
        subtitle="Cadastre uma vez: o lançamento aparece sozinho todo mês, como pendente, até você marcar como pago."
        actions={<>
          <Button variant="secondary" onClick={() => setAdding('income')}><Plus size={16} /> Receita recorrente</Button>
          <Button onClick={() => setAdding('expense')}><Plus size={16} /> Despesa fixa</Button>
        </>}
      />
      <div className="grid gap-5 lg:grid-cols-2">
        {section('expense')}
        {section('income')}
      </div>
      <Modal open={!!adding} onClose={() => setAdding(null)} title={adding === 'income' ? 'Nova receita recorrente' : 'Nova despesa fixa'}>
        {adding && <RuleForm type={adding} onDone={() => setAdding(null)} />}
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Editar recorrência">
        {editing && <RuleForm type={editing.type} initial={editing} onDone={() => setEditing(null)} />}
      </Modal>
    </>
  )
}

function RuleForm({ type, initial, onDone }: { type: TxType; initial?: RecurringRule; onDone: () => void }) {
  const { data, create, updateRecurring } = useData()
  const [name, setName] = useState(initial?.name ?? '')
  const [amount, setAmount] = useState(initial ? money(initial.amount) : '')
  const [category, setCategory] = useState(initial?.category ?? '')
  const [day, setDay] = useState(String(initial?.day_of_month ?? 10))
  const [start, setStart] = useState(initial?.start_month ?? currentMonth())
  const [hasEnd, setHasEnd] = useState<'nao' | 'sim'>(initial?.end_month ? 'sim' : 'nao')
  const [end, setEnd] = useState(initial?.end_month ?? '')
  const [payment, setPayment] = useState(initial?.payment_method ?? '')
  const [err, setErr] = useState('')
  const suggestion = suggestCategory(name, type, data.transactions)
  const cat = category || suggestion || ''

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = parseMoney(amount)
    const d = Number(day)
    if (!name.trim() || !Number.isFinite(value) || value <= 0) return setErr('Preencha nome e valor.')
    if (!cat) return setErr('Escolha uma categoria.')
    if (!(d >= 1 && d <= 31)) return setErr('Dia deve ser entre 1 e 31.')
    const row: Partial<RecurringRule> = {
      type, name: name.trim(), amount: value, category: cat, day_of_month: d, start_month: start,
      end_month: hasEnd === 'sim' && end ? end : null, payment_method: payment || null,
    }
    if (initial) await updateRecurring(initial, row)
    else await create<RecurringRule>('recurring_rules', { ...row, active: true, skipped_months: [] })
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><Label label="Nome"><input className="field" value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Label></div>
      <Label label="Valor mensal (R$)"><input className="field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" /></Label>
      <Label label="Categoria">
        <select className="field" value={cat} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Selecione…</option>
          {categoriesFor(type).map((c) => <option key={c}>{c}</option>)}
        </select>
      </Label>
      <Label label={type === 'expense' ? 'Dia do vencimento' : 'Dia do recebimento'}><input className="field" type="number" min={1} max={31} value={day} onChange={(e) => setDay(e.target.value)} /></Label>
      <Label label="Forma de pagamento">
        <select className="field" value={payment} onChange={(e) => setPayment(e.target.value)}>
          <option value="">—</option>
          {PAYMENT_METHODS.map((p) => <option key={p}>{p}</option>)}
        </select>
      </Label>
      <Label label="Começa em"><input className="field" type="month" value={start} onChange={(e) => setStart(e.target.value)} required /></Label>
      <Label label="Tem data para terminar?"><Segmented value={hasEnd} onChange={setHasEnd} options={[['nao', 'Não'], ['sim', 'Sim']]} /></Label>
      {hasEnd === 'sim' && <Label label="Termina em"><input className="field" type="month" value={end} onChange={(e) => setEnd(e.target.value)} /></Label>}
      {initial && <p className="text-xs text-navy-400 sm:col-span-2">As alterações valem para os lançamentos pendentes a partir deste mês. Meses anteriores ficam como estão.</p>}
      {err && <p className="text-sm text-expense sm:col-span-2">{err}</p>}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="secondary" onClick={onDone}>Cancelar</Button>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}
