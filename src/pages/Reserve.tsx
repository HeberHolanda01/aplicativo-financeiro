import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Flag, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { TrendArea, useChartColors } from '../components/charts'
import { Segmented } from '../components/TransactionForm'
import { Button, Empty, Label, Modal, PageHeader, Progress } from '../components/ui'
import { useData } from '../context/DataContext'
import { addMonths, currentMonth, formatDate, monthLabel, todayISO } from '../lib/dates'
import { reserveEvolution, reserveProgress, reserveTotal } from '../lib/finance'
import { formatBRL, formatPercent, money, parseMoney } from '../lib/format'
import type { ReserveGoal, ReserveMovement, Settings } from '../types'

export default function Reserve() {
  const { data, create, update, remove } = useData()
  const c = useChartColors()
  const total = reserveTotal(data.reserveMovements)
  const monthly = data.settings?.reserve_monthly ?? 0
  const progress = reserveProgress(data.reserveGoals, total, monthly, currentMonth())
  const finalGoal = progress.at(-1)
  const current = progress.find((p) => !p.reached) ?? finalGoal
  const firstMonth = data.reserveMovements.at(-1)?.date.slice(0, 7) ?? currentMonth()
  const startMonth = firstMonth < addMonths(currentMonth(), -11) ? addMonths(currentMonth(), -11) : addMonths(firstMonth, -1)
  const evo = reserveEvolution(data.reserveMovements, Array.from({ length: 12 }, (_, i) => addMonths(startMonth, i)).filter((m) => m <= currentMonth()))
  const [moving, setMoving] = useState(false)
  const [goalsOpen, setGoalsOpen] = useState(false)
  const [monthlyEdit, setMonthlyEdit] = useState<string | null>(null)

  async function saveMonthly(e: FormEvent) {
    e.preventDefault()
    const v = parseMoney(monthlyEdit ?? '')
    if (data.settings && Number.isFinite(v)) await update<Settings>('settings', data.settings.id, { reserve_monthly: v })
    setMonthlyEdit(null)
  }

  return (
    <>
      <PageHeader title="Reserva de emergência" subtitle="Seu colchão de segurança, etapa por etapa."
        actions={<Button onClick={() => setMoving(true)}><Plus size={16} /> Depósito ou retirada</Button>} />

      <div className="mb-5 grid gap-3 md:grid-cols-3">
        <div className="card relative overflow-hidden bg-navy-950 p-5 text-white md:col-span-1 dark:bg-navy-900">
          <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-gold-400/15 blur-2xl" />
          <div className="text-xs uppercase tracking-[0.16em] text-navy-300">Valor acumulado</div>
          <div className="mt-1 text-3xl font-semibold">{formatBRL(total)}</div>
          {finalGoal && <>
            <div className="mt-4 flex justify-between text-xs text-navy-300"><span>Meta final {formatBRL(finalGoal.goal.target)}</span><span>{formatPercent(Math.min(1, total / finalGoal.goal.target))}</span></div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gold-400 transition-all" style={{ width: `${Math.min(100, (total / finalGoal.goal.target) * 100)}%` }} /></div>
          </>}
        </div>
        <div className="card p-5">
          <div className="text-xs text-navy-400">Meta de depósito mensal</div>
          {monthlyEdit === null ? (
            <button onClick={() => setMonthlyEdit(money(monthly))} className="group mt-1 flex items-center gap-2 text-2xl font-semibold">
              {formatBRL(monthly)} <Pencil size={14} className="text-navy-300 group-hover:text-gold-500" />
            </button>
          ) : (
            <form onSubmit={saveMonthly} className="mt-1 flex gap-2">
              <input className="field w-32" inputMode="decimal" value={monthlyEdit} onChange={(e) => setMonthlyEdit(e.target.value)} autoFocus />
              <Button type="submit">OK</Button>
            </form>
          )}
          <p className="mt-2 text-xs text-navy-400">Usada para prever quando cada etapa será alcançada.</p>
        </div>
        <div className="card p-5">
          <div className="text-xs text-navy-400">Próxima etapa</div>
          {current ? (
            current.reached ? <div className="mt-1 flex items-center gap-2 text-lg font-semibold text-income dark:text-income-dark"><CheckCircle2 size={18} /> Todas as metas atingidas!</div> : <>
              <div className="mt-1 text-2xl font-semibold">{formatBRL(current.goal.target)}</div>
              <p className="mt-2 text-sm text-navy-500 dark:text-navy-300">
                Faltam <b>{formatBRL(current.missing)}</b>.{' '}
                {current.eta ? <>No ritmo de {formatBRL(monthly)}/mês, você chega lá em <b>{monthLabel(current.eta, true)}</b> ({current.monthsLeft} {current.monthsLeft === 1 ? 'mês' : 'meses'}).</> : 'Defina uma meta mensal para ver a previsão.'}
              </p>
            </>
          ) : <p className="mt-1 text-sm text-navy-400">Cadastre suas metas.</p>}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Etapas</h2>
            <Button variant="ghost" className="!px-2 !py-1 text-xs" onClick={() => setGoalsOpen(true)}><Pencil size={13} /> Editar metas</Button>
          </div>
          <ol className="space-y-4">
            {progress.map((p, i) => (
              <li key={p.goal.id}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium">
                    {p.reached ? <CheckCircle2 size={16} className="text-income dark:text-income-dark" /> : <Flag size={16} className="text-gold-500" />}
                    Etapa {i + 1}: {formatBRL(p.goal.target)}
                  </span>
                  <span className="tabular-nums text-navy-500">{formatPercent(p.pct)}</span>
                </div>
                <Progress value={p.pct} tone={p.reached ? 'income' : 'gold'} />
                <div className="mt-1 text-xs text-navy-400">
                  {p.reached ? 'Concluída' : p.eta ? `Previsão: ${monthLabel(p.eta, true)}` : `Faltam ${formatBRL(p.missing)}`}
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="card p-5 lg:col-span-3">
          <h2 className="mb-3 font-semibold">Evolução da reserva</h2>
          <TrendArea data={evo} dataKey="total" name="Reserva" color={c.saving} />
        </div>
      </div>

      <div className="card mt-5">
        <h2 className="border-b border-navy-100 px-4 py-3 font-semibold dark:border-navy-800">Histórico de depósitos e retiradas</h2>
        {data.reserveMovements.length === 0 ? <div className="p-4"><Empty>Nenhum depósito ainda. Que tal começar hoje?</Empty></div> : (
          <ul className="divide-y divide-navy-100 dark:divide-navy-800">
            {data.reserveMovements.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-4 py-3">
                <span className={`grid size-9 place-items-center rounded-full ${m.kind === 'deposito' ? 'bg-saving/10 text-saving dark:text-saving-dark' : 'bg-expense/10 text-expense dark:text-expense-dark'}`}>
                  {m.kind === 'deposito' ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{m.kind === 'deposito' ? 'Depósito' : 'Retirada'}</div>
                  <div className="truncate text-xs text-navy-400">{formatDate(m.date)}{m.note ? ` · ${m.note}` : ''}</div>
                </div>
                <span className={`font-medium tabular-nums ${m.kind === 'deposito' ? 'text-saving dark:text-saving-dark' : 'text-expense dark:text-expense-dark'}`}>{m.kind === 'deposito' ? '+' : '−'} {formatBRL(m.amount)}</span>
                <button onClick={() => window.confirm('Excluir este lançamento da reserva?') && remove('reserve_movements', m.id)} className="rounded-lg p-2 text-navy-400 hover:bg-expense/10 hover:text-expense" aria-label="Excluir"><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Modal open={moving} onClose={() => setMoving(false)} title="Movimentar reserva">
        {moving && <MovementForm max={total} onSave={async (m) => { await create<ReserveMovement>('reserve_movements', m); setMoving(false) }} onCancel={() => setMoving(false)} />}
      </Modal>
      <Modal open={goalsOpen} onClose={() => setGoalsOpen(false)} title="Metas da reserva">
        {goalsOpen && <GoalsEditor goals={data.reserveGoals} onDone={() => setGoalsOpen(false)} />}
      </Modal>
    </>
  )
}

function MovementForm({ max, onSave, onCancel }: { max: number; onSave: (m: Partial<ReserveMovement>) => Promise<void>; onCancel: () => void }) {
  const [kind, setKind] = useState<'deposito' | 'retirada'>('deposito')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayISO())
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    const v = parseMoney(amount)
    if (!Number.isFinite(v) || v <= 0) return setErr('Informe um valor válido.')
    if (kind === 'retirada' && v > max) return setErr(`A reserva tem ${formatBRL(max)}.`)
    await onSave({ kind, amount: v, date, note: note.trim() || null })
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Segmented value={kind} onChange={setKind} options={[['deposito', 'Depósito'], ['retirada', 'Retirada']]} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Label label="Valor (R$)"><input className="field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus placeholder="0,00" /></Label>
        <Label label="Data"><input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Label>
      </div>
      <Label label="Observação (opcional)"><input className="field" value={note} onChange={(e) => setNote(e.target.value)} /></Label>
      <p className="text-xs text-navy-400">O depósito sai do seu saldo disponível e a retirada volta para ele.</p>
      {err && <p className="text-sm text-expense">{err}</p>}
      <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button><Button type="submit">Salvar</Button></div>
    </form>
  )
}

function GoalsEditor({ goals, onDone }: { goals: ReserveGoal[]; onDone: () => void }) {
  const { create, update, remove } = useData()
  const sorted = [...goals].sort((a, b) => a.target - b.target)
  const [values, setValues] = useState<Record<string, string>>(Object.fromEntries(sorted.map((g) => [g.id, money(g.target)])))
  const [extra, setExtra] = useState('')
  async function save() {
    for (const g of sorted) {
      const v = parseMoney(values[g.id] ?? '')
      if (Number.isFinite(v) && v > 0 && v !== g.target) await update<ReserveGoal>('reserve_goals', g.id, { target: v })
    }
    const nv = parseMoney(extra)
    if (Number.isFinite(nv) && nv > 0) await create<ReserveGoal>('reserve_goals', { target: nv, sort: sorted.length + 1 })
    onDone()
  }
  return (
    <div className="space-y-3">
      {sorted.map((g, i) => (
        <div key={g.id} className="flex items-end gap-2">
          <div className="flex-1"><Label label={`Etapa ${i + 1} (R$)`}><input className="field" inputMode="decimal" value={values[g.id]} onChange={(e) => setValues({ ...values, [g.id]: e.target.value })} /></Label></div>
          <button onClick={() => remove('reserve_goals', g.id)} className="mb-1 rounded-lg p-2 text-navy-400 hover:bg-expense/10 hover:text-expense" aria-label="Excluir etapa"><Trash2 size={16} /></button>
        </div>
      ))}
      <Label label="Adicionar nova etapa (R$)"><input className="field" inputMode="decimal" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="Ex.: 5.000,00" /></Label>
      <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onDone}>Cancelar</Button><Button onClick={save}>Salvar</Button></div>
    </div>
  )
}
