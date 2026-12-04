import {
  Archive, ArrowDownLeft, ArrowUpRight, BookOpen, Briefcase, Camera, CheckCircle2, GraduationCap, Laptop, Pencil, Plane, Plus, Rocket, Target, Trash2, TrendingUp,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Segmented } from '../components/TransactionForm'
import { Badge, Button, Empty, Label, Modal, PageHeader, Progress } from '../components/ui'
import { useData } from '../context/DataContext'
import { formatDate, monthLabel, todayISO } from '../lib/dates'
import { netMovements } from '../lib/finance'
import { formatBRL, formatPercent, money, parseMoney } from '../lib/format'
import { goalStatus } from '../lib/goals'
import type { Goal, GoalContribution } from '../types'

export const GOAL_ICONS: Record<string, typeof Target> = {
  target: Target, laptop: Laptop, plane: Plane, camera: Camera, rocket: Rocket, course: GraduationCap, book: BookOpen, briefcase: Briefcase, growth: TrendingUp,
}
const ICON_LABEL: Record<string, string> = {
  target: 'Objetivo', laptop: 'Notebook', plane: 'Viagem', camera: 'Equipamento', rocket: 'Projeto', course: 'Curso', book: 'Estudo', briefcase: 'Trabalho', growth: 'Patrimônio',
}

export default function Goals() {
  const { data, remove, removeGoal, update, create } = useData()
  const [editing, setEditing] = useState<Goal | null>(null)
  const [adding, setAdding] = useState(false)
  const [moving, setMoving] = useState<Goal | null>(null)
  const [history, setHistory] = useState<Goal | null>(null)
  const [showArchived, setShowArchived] = useState(false)

  const statuses = data.goals.filter((g) => g.archived === showArchived).map((g) => goalStatus(g, data.goalContributions))
  const active = data.goals.filter((g) => !g.archived).map((g) => goalStatus(g, data.goalContributions))
  const totalSaved = active.reduce((a, s) => a + s.saved, 0)
  const totalTarget = active.reduce((a, s) => a + s.goal.target, 0)
  const monthlyPlanned = active.filter((s) => !s.reached).reduce((a, s) => a + s.goal.monthly_contribution, 0)
  const budgetGoals = data.budget.find((b) => b.source === 'goals')

  return (
    <>
      <PageHeader title="Metas e objetivos" subtitle="Notebook, viagens, cursos, patrimônio: cada sonho com seu plano."
        actions={<Button onClick={() => setAdding(true)}><Plus size={16} /> Nova meta</Button>} />

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="card p-4"><div className="text-xs text-navy-400">Total guardado nas metas</div><div className="mt-1 text-xl font-semibold text-saving dark:text-saving-dark">{formatBRL(totalSaved)}</div><div className="text-xs text-navy-400">de {formatBRL(totalTarget)} ({formatPercent(totalTarget ? totalSaved / totalTarget : 0)})</div></div>
        <div className="card p-4"><div className="text-xs text-navy-400">Contribuição mensal planejada</div><div className="mt-1 text-xl font-semibold">{formatBRL(monthlyPlanned)}</div>
          {budgetGoals && <div className={`text-xs ${monthlyPlanned > budgetGoals.amount ? 'text-expense dark:text-expense-dark' : 'text-navy-400'}`}>Orçamento para objetivos: {formatBRL(budgetGoals.amount)}{monthlyPlanned > budgetGoals.amount ? ' (planejado acima do orçamento)' : ''}</div>}
        </div>
        <div className="card p-4"><div className="text-xs text-navy-400">Metas ativas</div><div className="mt-1 text-xl font-semibold">{active.filter((s) => !s.reached).length}</div><div className="text-xs text-navy-400">{active.filter((s) => s.reached).length} concluída(s)</div></div>
      </div>

      {statuses.length === 0 ? <Empty>{showArchived ? 'Nenhuma meta arquivada.' : 'Nenhuma meta ainda. Cadastre o seu primeiro objetivo!'}</Empty> : (
        <div className="grid gap-4 md:grid-cols-2">
          {statuses.map((st) => {
            const Icon = GOAL_ICONS[st.goal.icon] ?? Target
            return (
              <div key={st.goal.id} className="card fade-in p-5">
                <div className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-navy-950 text-gold-300 dark:bg-navy-800"><Icon size={20} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="truncate font-semibold">{st.goal.name}</h3>
                      {st.reached ? <Badge tone="income"><CheckCircle2 size={10} /> Concluída</Badge>
                        : st.onTrack === false ? <Badge tone="warning">Fora do prazo</Badge>
                          : st.onTrack ? <Badge tone="income">No prazo</Badge> : null}
                    </div>
                    <div className="text-xs text-navy-400">{st.goal.deadline ? `Prazo: ${formatDate(st.goal.deadline)}` : 'Sem prazo definido'} · {formatBRL(st.goal.monthly_contribution)}/mês</div>
                  </div>
                  <div className="flex shrink-0">
                    <button onClick={() => setEditing(st.goal)} className="rounded-lg p-1.5 text-navy-400 hover:bg-navy-100 dark:hover:bg-navy-800" aria-label="Editar"><Pencil size={15} /></button>
                    <button onClick={() => update<Goal>('goals', st.goal.id, { archived: !st.goal.archived })} className="rounded-lg p-1.5 text-navy-400 hover:bg-navy-100 dark:hover:bg-navy-800" aria-label={st.goal.archived ? 'Desarquivar' : 'Arquivar'} title={st.goal.archived ? 'Desarquivar' : 'Arquivar'}><Archive size={15} /></button>
                    <button onClick={() => window.confirm(`Excluir a meta "${st.goal.name}" e todo o seu histórico?`) && removeGoal(st.goal)} className="rounded-lg p-1.5 text-navy-400 hover:bg-expense/10 hover:text-expense" aria-label="Excluir"><Trash2 size={15} /></button>
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="text-2xl font-semibold tabular-nums">{formatBRL(st.saved)}</span>
                  <span className="text-sm text-navy-400">de {formatBRL(st.goal.target)}</span>
                </div>
                <div className="mt-2"><Progress value={st.pct} tone={st.reached ? 'income' : 'gold'} /></div>
                <div className="mt-2 flex justify-between text-xs text-navy-500 dark:text-navy-300">
                  <span>{formatPercent(st.pct)} concluído</span>
                  <span>{st.reached ? 'Meta atingida!' : `Faltam ${formatBRL(st.missing)}`}</span>
                </div>
                {!st.reached && (
                  <p className="mt-3 rounded-xl bg-navy-50 p-3 text-xs text-navy-600 dark:bg-navy-950 dark:text-navy-300">
                    {st.eta ? <>Guardando {formatBRL(st.goal.monthly_contribution)} por mês, você conclui em <b>{monthLabel(st.eta, true)}</b>.</> : 'Defina uma contribuição mensal para ver a previsão.'}
                    {st.neededMonthly !== null && st.onTrack === false && <> Para cumprir o prazo, seria preciso guardar <b>{formatBRL(st.neededMonthly)}</b> por mês.</>}
                  </p>
                )}
                <div className="mt-4 flex gap-2">
                  <Button className="flex-1" onClick={() => setMoving(st.goal)}><Plus size={15} /> Guardar</Button>
                  <Button variant="secondary" onClick={() => setHistory(st.goal)}>Histórico</Button>
                </div>
              </div>
            )
          })}
        </div>
      )}
      <button onClick={() => setShowArchived(!showArchived)} className="mt-4 text-sm text-navy-400 hover:underline">{showArchived ? '← Voltar às metas ativas' : 'Ver metas arquivadas'}</button>

      <Modal open={adding} onClose={() => setAdding(false)} title="Nova meta">
        {adding && <GoalForm onDone={() => setAdding(false)} />}
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Editar meta">
        {editing && <GoalForm initial={editing} onDone={() => setEditing(null)} />}
      </Modal>
      <Modal open={!!moving} onClose={() => setMoving(null)} title={`Movimentar: ${moving?.name ?? ''}`}>
        {moving && <ContributionForm max={Number(moving.initial_amount ?? 0) + netMovements(data.goalContributions.filter((c) => c.goal_id === moving.id))} suggested={moving.monthly_contribution}
          onCancel={() => setMoving(null)}
          onSave={async (c) => { await create<GoalContribution>('goal_contributions', { ...c, goal_id: moving.id }); setMoving(null) }} />}
      </Modal>
      <Modal open={!!history} onClose={() => setHistory(null)} title={`Histórico: ${history?.name ?? ''}`}>
        {history && (() => {
          const items = data.goalContributions.filter((c) => c.goal_id === history.id)
          return items.length === 0 ? <Empty>Nenhuma movimentação ainda.</Empty> : (
            <ul className="divide-y divide-navy-100 dark:divide-navy-800">
              {items.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-2.5">
                  {c.kind === 'deposito' ? <ArrowDownLeft size={16} className="text-saving" /> : <ArrowUpRight size={16} className="text-expense" />}
                  <div className="flex-1 text-sm"><div>{c.kind === 'deposito' ? 'Depósito' : 'Retirada'}</div><div className="text-xs text-navy-400">{formatDate(c.date)}{c.note ? ` · ${c.note}` : ''}</div></div>
                  <span className="text-sm font-medium tabular-nums">{c.kind === 'deposito' ? '+' : '−'} {formatBRL(c.amount)}</span>
                  <button onClick={() => remove('goal_contributions', c.id)} className="rounded-lg p-1.5 text-navy-400 hover:text-expense" aria-label="Excluir"><Trash2 size={14} /></button>
                </li>
              ))}
            </ul>
          )
        })()}
      </Modal>
    </>
  )
}

function GoalForm({ initial, onDone }: { initial?: Goal; onDone: () => void }) {
  const { create, update } = useData()
  const [name, setName] = useState(initial?.name ?? '')
  const [target, setTarget] = useState(initial ? money(initial.target) : '')
  const [deadline, setDeadline] = useState(initial?.deadline ?? '')
  const [monthly, setMonthly] = useState(initial ? money(initial.monthly_contribution) : '')
  const [icon, setIcon] = useState(initial?.icon ?? 'target')
  const [already, setAlready] = useState(initial ? money(initial.initial_amount ?? 0) : '')
  const [err, setErr] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    const t = parseMoney(target)
    const m = parseMoney(monthly || '0')
    if (!name.trim() || !Number.isFinite(t) || t <= 0) return setErr('Informe o nome e o valor desejado.')
    const a = parseMoney(already || '0')
    const row: Partial<Goal> = { name: name.trim(), target: t, deadline: deadline || null, monthly_contribution: Number.isFinite(m) ? m : 0, initial_amount: Number.isFinite(a) ? a : 0, icon }
    if (initial) await update<Goal>('goals', initial.id, row)
    else {
      await create<Goal>('goals', { ...row, archived: false })
    }
    onDone()
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><Label label="Nome da meta"><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Comprar um notebook" autoFocus /></Label></div>
      <Label label="Valor desejado (R$)"><input className="field" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="0,00" /></Label>
      <Label label="Prazo (opcional)"><input className="field" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Label>
      <Label label="Contribuição mensal planejada (R$)"><input className="field" inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} placeholder="0,00" /></Label>
      <Label label="Valor já acumulado (R$)" hint="O que você já tinha guardado antes. Não altera seu saldo."><input className="field" inputMode="decimal" value={already} onChange={(e) => setAlready(e.target.value)} placeholder="0,00" /></Label>
      <div className="sm:col-span-2">
        <span className="text-xs font-medium text-navy-500 dark:text-navy-300">Ícone</span>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {Object.entries(GOAL_ICONS).map(([k, I]) => (
            <button type="button" key={k} onClick={() => setIcon(k)} title={ICON_LABEL[k]}
              className={`grid size-10 place-items-center rounded-xl border transition ${icon === k ? 'border-gold-400 bg-gold-100 text-gold-700 dark:bg-gold-400/15 dark:text-gold-300' : 'border-navy-200 text-navy-400 dark:border-navy-700'}`}><I size={18} /></button>
          ))}
        </div>
      </div>
      {err && <p className="text-sm text-expense sm:col-span-2">{err}</p>}
      <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="secondary" onClick={onDone}>Cancelar</Button><Button type="submit">Salvar</Button></div>
    </form>
  )
}

function ContributionForm({ max, suggested, onSave, onCancel }: { max: number; suggested: number; onSave: (c: Partial<GoalContribution>) => Promise<void>; onCancel: () => void }) {
  const [kind, setKind] = useState<'deposito' | 'retirada'>('deposito')
  const [amount, setAmount] = useState(suggested > 0 ? money(suggested) : '')
  const [date, setDate] = useState(todayISO())
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    const v = parseMoney(amount)
    if (!Number.isFinite(v) || v <= 0) return setErr('Informe um valor válido.')
    if (kind === 'retirada' && v > max) return setErr(`A meta tem ${formatBRL(max)}.`)
    await onSave({ kind, amount: v, date, note: note.trim() || null })
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Segmented value={kind} onChange={setKind} options={[['deposito', 'Guardar'], ['retirada', 'Retirar']]} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Label label="Valor (R$)"><input className="field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></Label>
        <Label label="Data"><input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Label>
      </div>
      <Label label="Observação (opcional)"><input className="field" value={note} onChange={(e) => setNote(e.target.value)} /></Label>
      <p className="text-xs text-navy-400">O valor guardado sai do seu saldo disponível; a retirada volta para ele.</p>
      {err && <p className="text-sm text-expense">{err}</p>}
      <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button><Button type="submit">Salvar</Button></div>
    </form>
  )
}
