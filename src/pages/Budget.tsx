import { AlertTriangle, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { MonthPicker } from '../components/MonthPicker'
import { Segmented } from '../components/TransactionForm'
import { Badge, Button, Label, Modal, PageHeader, Progress } from '../components/ui'
import { useData } from '../context/DataContext'
import { useMonth } from '../context/MonthContext'
import { EXPENSE_CATEGORIES } from '../lib/categories'
import { budgetUsage } from '../lib/finance'
import { formatBRL, formatPercent, money, parseMoney } from '../lib/format'
import type { BudgetItem, BudgetSource, Settings } from '../types'

const SOURCE_LABEL: Record<BudgetSource, string> = {
  fixed: 'Soma das despesas fixas',
  reserve: 'Depósitos na reserva',
  categories: 'Despesas das categorias escolhidas',
  other: 'Demais despesas variáveis',
  goals: 'Depósitos nas metas',
}

export default function Budget() {
  const { data, update, remove } = useData()
  const { month, setMonth } = useMonth()
  const income = data.settings?.monthly_income ?? 0
  const usage = budgetUsage(data.budget, data.transactions, data.reserveMovements, month, income, data.goalContributions)
  const planned = usage.reduce((a, u) => a + u.item.amount, 0)
  const diff = Math.round((income - planned) * 100) / 100
  const [editing, setEditing] = useState<BudgetItem | null>(null)
  const [adding, setAdding] = useState(false)
  const [incomeEdit, setIncomeEdit] = useState<string | null>(null)

  async function saveIncome(e: FormEvent) {
    e.preventDefault()
    const v = parseMoney(incomeEdit ?? '')
    if (data.settings && Number.isFinite(v)) await update<Settings>('settings', data.settings.id, { monthly_income: v })
    setIncomeEdit(null)
  }

  return (
    <>
      <PageHeader title="Orçamento mensal" subtitle="Como sua renda é dividida e quanto já foi usado de cada parte." actions={<>
        <MonthPicker month={month} onChange={setMonth} />
        <Button onClick={() => setAdding(true)}><Plus size={16} /> Nova categoria</Button>
      </>} />

      <div className="card mb-5 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <div className="text-xs text-navy-400">Renda mensal planejada</div>
          {incomeEdit === null ? (
            <button onClick={() => setIncomeEdit(money(income))} className="group flex items-center gap-2 text-2xl font-semibold">
              {formatBRL(income)} <Pencil size={14} className="text-navy-300 group-hover:text-gold-500" />
            </button>
          ) : (
            <form onSubmit={saveIncome} className="mt-1 flex gap-2">
              <input className="field w-36" inputMode="decimal" value={incomeEdit} onChange={(e) => setIncomeEdit(e.target.value)} autoFocus />
              <Button type="submit">OK</Button>
            </form>
          )}
        </div>
        <div className="text-right text-sm">
          <div>Distribuído: <b>{formatBRL(planned)}</b> ({formatPercent(income ? planned / income : 0)})</div>
          {diff === 0 ? <span className="text-income dark:text-income-dark">Toda a renda está planejada.</span>
            : diff > 0 ? <span className="text-gold-600 dark:text-gold-300">Faltam {formatBRL(diff)} para distribuir.</span>
              : <span className="text-expense">O plano passa a renda em {formatBRL(-diff)}.</span>}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {usage.map((u) => (
          <div key={u.item.id} className={`card p-4 ${u.over ? 'border-expense/40' : ''}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 font-semibold">{u.item.name}
                  {u.over ? <Badge tone="expense"><AlertTriangle size={10} /> Passou do limite</Badge>
                    : (u.item.source === 'reserve' || u.item.source === 'goals') && u.spent >= u.item.amount && u.item.amount > 0 ? <Badge tone="income"><CheckCircle2 size={10} /> Meta cumprida</Badge> : null}
                </div>
                <div className="text-xs text-navy-400">{formatPercent(u.share, 1)} da renda · {SOURCE_LABEL[u.item.source]}{u.item.source === 'categories' && u.item.categories.length ? `: ${u.item.categories.join(', ')}` : ''}</div>
              </div>
              <div className="flex shrink-0">
                <button onClick={() => setEditing(u.item)} className="rounded-lg p-1.5 text-navy-400 hover:bg-navy-100 dark:hover:bg-navy-800" aria-label="Editar"><Pencil size={15} /></button>
                <button onClick={() => window.confirm(`Excluir "${u.item.name}" do orçamento?`) && remove('budget_items', u.item.id)} className="rounded-lg p-1.5 text-navy-400 hover:bg-expense/10 hover:text-expense" aria-label="Excluir"><Trash2 size={15} /></button>
              </div>
            </div>
            <div className="mt-3 flex items-baseline justify-between text-sm">
              <span><b className="tabular-nums">{formatBRL(u.spent)}</b> <span className="text-navy-400">de {formatBRL(u.item.amount)}</span></span>
              <span className={u.over ? 'text-expense dark:text-expense-dark' : 'text-navy-500'}>
                {u.item.source === 'reserve' || u.item.source === 'goals' ? (u.remaining > 0 ? `faltam ${formatBRL(u.remaining)}` : 'meta atingida') : u.remaining >= 0 ? `restam ${formatBRL(u.remaining)}` : `excedeu ${formatBRL(-u.remaining)}`}
              </span>
            </div>
            <div className="mt-2"><Progress value={u.pct} tone={u.over ? 'expense' : u.item.source === 'reserve' || u.item.source === 'goals' ? 'saving' : 'gold'} /></div>
          </div>
        ))}
      </div>

      <Modal open={adding} onClose={() => setAdding(false)} title="Nova categoria do orçamento">
        {adding && <ItemForm income={income} onDone={() => setAdding(false)} nextSort={data.budget.length + 1} />}
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Editar categoria do orçamento">
        {editing && <ItemForm income={income} initial={editing} onDone={() => setEditing(null)} nextSort={0} />}
      </Modal>
    </>
  )
}

function ItemForm({ initial, income, onDone, nextSort }: { initial?: BudgetItem; income: number; onDone: () => void; nextSort: number }) {
  const { create, update } = useData()
  const [name, setName] = useState(initial?.name ?? '')
  const [mode, setMode] = useState<'valor' | 'pct'>('valor')
  const [amount, setAmount] = useState(initial ? money(initial.amount) : '')
  const [pct, setPct] = useState(initial && income ? String(Math.round((initial.amount / income) * 1000) / 10).replace('.', ',') : '')
  const [source, setSource] = useState<BudgetSource>(initial?.source ?? 'categories')
  const [cats, setCats] = useState<string[]>(initial?.categories ?? [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = mode === 'valor' ? parseMoney(amount) : Math.round(income * parseMoney(pct)) / 100
    if (!name.trim() || !Number.isFinite(value)) return
    const row: Partial<BudgetItem> = { name: name.trim(), amount: value, source, categories: source === 'categories' ? cats : [] }
    if (initial) await update<BudgetItem>('budget_items', initial.id, row)
    else await create<BudgetItem>('budget_items', { ...row, sort: nextSort })
    onDone()
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Label label="Nome"><input className="field" value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Label>
      <Label label="Definir por"><Segmented value={mode} onChange={setMode} options={[['valor', 'Valor (R$)'], ['pct', '% da renda']]} /></Label>
      {mode === 'valor'
        ? <Label label="Valor mensal (R$)" hint={income ? `= ${formatPercent(parseMoney(amount) / income, 1)} da renda` : undefined}><input className="field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Label>
        : <Label label="Percentual da renda (%)" hint={`= ${formatBRL(Math.round(income * parseMoney(pct)) / 100)}`}><input className="field" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} /></Label>}
      <Label label="O que conta como gasto">
        <select className="field" value={source} onChange={(e) => setSource(e.target.value as BudgetSource)}>
          {Object.entries(SOURCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Label>
      {source === 'categories' && (
        <div className="flex flex-wrap gap-2">
          {EXPENSE_CATEGORIES.map((c) => (
            <button type="button" key={c} onClick={() => setCats(cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c])}
              className={`rounded-full border px-3 py-1 text-xs transition ${cats.includes(c) ? 'border-gold-400 bg-gold-100 text-gold-700 dark:bg-gold-400/15 dark:text-gold-300' : 'border-navy-200 text-navy-500 dark:border-navy-700'}`}>{c}</button>
          ))}
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onDone}>Cancelar</Button>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}
