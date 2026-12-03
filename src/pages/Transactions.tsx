import { Check, Pencil, Plus, Repeat, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { MonthPicker } from '../components/MonthPicker'
import { TransactionForm } from '../components/TransactionForm'
import { Badge, Button, Empty, Modal, Money, PageHeader, StatCard } from '../components/ui'
import { useData } from '../context/DataContext'
import { useMonth } from '../context/MonthContext'
import { categoriesFor, normalize } from '../lib/categories'
import { formatDate, monthOf, todayISO } from '../lib/dates'
import { monthSummary } from '../lib/finance'
import type { Transaction, TxType } from '../types'
import { ArrowDownCircle, ArrowUpCircle, CheckCircle2, Clock } from 'lucide-react'

export default function TransactionsPage({ type }: { type: TxType }) {
  const { data, update, removeTransaction } = useData()
  const { month, setMonth } = useMonth()
  const isExpense = type === 'expense'
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [adding, setAdding] = useState(false)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [status, setStatus] = useState('')
  const [kind, setKind] = useState('')
  const [allMonths, setAllMonths] = useState(false)

  const list = useMemo(() => {
    const nq = normalize(q)
    return data.transactions.filter((t) =>
      t.type === type &&
      (allMonths || monthOf(t.date) === month) &&
      (!nq || normalize(`${t.name} ${t.description ?? ''} ${t.category}`).includes(nq)) &&
      (!cat || t.category === cat) &&
      (!status || t.status === status) &&
      (!kind || t.expense_kind === kind))
  }, [data.transactions, type, month, q, cat, status, kind, allMonths])

  const s = monthSummary(data.transactions, data.reserveMovements, month)
  const today = todayISO()
  const total = list.reduce((a, t) => a + t.amount, 0)

  async function del(t: Transaction) {
    const msg = t.recurring_id
      ? `Excluir "${t.name}" deste mês? (A recorrência continua nos outros meses.)`
      : `Excluir "${t.name}"?`
    if (window.confirm(msg)) await removeTransaction(t)
  }

  return (
    <>
      <PageHeader
        title={isExpense ? 'Despesas' : 'Receitas'}
        subtitle={isExpense ? 'Tudo o que saiu ou vai sair do seu bolso.' : 'Salário, renda extra, freelas e outras entradas.'}
        actions={<>
          <MonthPicker month={month} onChange={(m) => { setMonth(m); setAllMonths(false) }} />
          <Button onClick={() => setAdding(true)}><Plus size={16} /> Nova {isExpense ? 'despesa' : 'receita'}</Button>
        </>}
      />

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {isExpense ? <>
          <StatCard label="Total do mês" value={s.expenses} tone="expense" icon={<ArrowDownCircle size={16} />} />
          <StatCard label="Pagas" value={s.expensesPaid} tone="neutral" icon={<CheckCircle2 size={16} />} />
          <StatCard label="Pendentes" value={s.expensesPending} tone="gold" icon={<Clock size={16} />} />
        </> : <>
          <StatCard label="Total do mês" value={s.income} tone="income" icon={<ArrowUpCircle size={16} />} />
          <StatCard label="Recebidas" value={s.incomeReceived} tone="neutral" icon={<CheckCircle2 size={16} />} />
          <StatCard label="A receber" value={s.incomePending} tone="gold" icon={<Clock size={16} />} />
        </>}
      </div>

      <div className="card mb-4 grid gap-2 p-3 sm:grid-cols-[1fr_auto_auto_auto_auto]">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-navy-300" />
          <input className="field pl-9" placeholder="Pesquisar…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="field sm:w-44" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Categoria">
          <option value="">Todas as categorias</option>
          {categoriesFor(type).map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="field sm:w-36" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">Qualquer status</option>
          <option value="paga">{isExpense ? 'Pagas' : 'Recebidas'}</option>
          <option value="pendente">Pendentes</option>
        </select>
        {isExpense ? (
          <select className="field sm:w-32" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Tipo">
            <option value="">Fixa e variável</option>
            <option value="fixa">Fixas</option>
            <option value="variavel">Variáveis</option>
          </select>
        ) : <span className="hidden sm:block" />}
        <label className="flex items-center gap-2 px-1 text-sm text-navy-500 dark:text-navy-300">
          <input type="checkbox" checked={allMonths} onChange={(e) => setAllMonths(e.target.checked)} className="accent-gold-500" /> Todos os meses
        </label>
      </div>

      {list.length === 0 ? (
        <Empty>Nenhuma {isExpense ? 'despesa' : 'receita'} encontrada{allMonths ? '' : ' neste mês'}.</Empty>
      ) : (
        <div className="card divide-y divide-navy-100 dark:divide-navy-800">
          {list.map((t) => {
            const late = t.status === 'pendente' && (t.due_date ?? t.date) < today
            return (
              <div key={t.id} className="flex items-center gap-3 px-4 py-3">
                <button
                  onClick={() => update<Transaction>('transactions', t.id, { status: t.status === 'paga' ? 'pendente' : 'paga' })}
                  className={`grid size-8 shrink-0 place-items-center rounded-full border transition ${t.status === 'paga' ? 'border-transparent bg-income text-white dark:bg-income-dark' : 'border-navy-200 text-transparent hover:text-navy-300 dark:border-navy-700'}`}
                  title={t.status === 'paga' ? 'Marcar como pendente' : isExpense ? 'Marcar como paga' : 'Marcar como recebida'}
                  aria-label="Alternar status"
                ><Check size={16} /></button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate font-medium">{t.name}</span>
                    {t.recurring_id && <Badge><Repeat size={10} /> Recorrente</Badge>}
                    {t.expense_kind === 'fixa' && !t.recurring_id && <Badge>Fixa</Badge>}
                    {late ? <Badge tone="expense">Atrasada</Badge> : t.status === 'pendente' && <Badge tone="warning">Pendente</Badge>}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-navy-400">
                    {t.category} · {formatDate(t.date)}{t.due_date && isExpense ? ` · vence ${formatDate(t.due_date)}` : ''}{t.payment_method ? ` · ${t.payment_method}` : ''}
                  </div>
                </div>
                <Money value={t.amount} tone={type} />
                <div className="flex shrink-0">
                  <button onClick={() => setEditing(t)} className="rounded-lg p-2 text-navy-400 hover:bg-navy-100 dark:hover:bg-navy-800" aria-label="Editar"><Pencil size={15} /></button>
                  <button onClick={() => del(t)} className="rounded-lg p-2 text-navy-400 hover:bg-expense/10 hover:text-expense" aria-label="Excluir"><Trash2 size={15} /></button>
                </div>
              </div>
            )
          })}
          <div className="flex justify-between px-4 py-3 text-sm">
            <span className="text-navy-500">{list.length} {list.length === 1 ? 'item' : 'itens'}</span>
            <Money value={total} />
          </div>
        </div>
      )}

      <Modal open={adding} onClose={() => setAdding(false)} title={`Nova ${isExpense ? 'despesa' : 'receita'}`}>
        <TransactionForm type={type} onDone={() => setAdding(false)} />
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={`Editar ${isExpense ? 'despesa' : 'receita'}`}>
        {editing && <TransactionForm type={type} initial={editing} onDone={() => setEditing(null)} />}
      </Modal>
    </>
  )
}
