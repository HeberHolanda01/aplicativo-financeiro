import { ArrowDownCircle, ArrowUpCircle, CheckCircle2, CreditCard, Flag, PiggyBank, Repeat } from 'lucide-react'
import { useMemo, useState } from 'react'
import { MonthPicker } from '../components/MonthPicker'
import { PageHeader, Progress } from '../components/ui'
import { useData } from '../context/DataContext'
import { useMonth } from '../context/MonthContext'
import { daysInMonth, formatDate, monthOf, todayISO } from '../lib/dates'
import { inMonth, netMovements } from '../lib/finance'
import { formatBRL } from '../lib/format'

type Kind = 'receita' | 'conta' | 'paga' | 'parcela' | 'guardado' | 'meta'
interface Event { date: string; kind: Kind; title: string; amount?: number; detail?: string }

const KIND: Record<Kind, { label: string; dot: string; icon: typeof Flag; text: string }> = {
  receita: { label: 'Recebimentos', dot: 'bg-income dark:bg-income-dark', icon: ArrowUpCircle, text: 'text-income dark:text-income-dark' },
  conta: { label: 'Contas a pagar', dot: 'bg-expense dark:bg-expense-dark', icon: ArrowDownCircle, text: 'text-expense dark:text-expense-dark' },
  parcela: { label: 'Parcelas / faturas', dot: 'bg-violet-500', icon: CreditCard, text: 'text-violet-600 dark:text-violet-300' },
  paga: { label: 'Pagamentos realizados', dot: 'bg-navy-300', icon: CheckCircle2, text: 'text-navy-400' },
  guardado: { label: 'Reserva e metas', dot: 'bg-saving dark:bg-saving-dark', icon: PiggyBank, text: 'text-saving dark:text-saving-dark' },
  meta: { label: 'Prazos de metas', dot: 'bg-gold-400', icon: Flag, text: 'text-gold-600 dark:text-gold-300' },
}
const WEEK = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

export default function Calendar() {
  const { data } = useData()
  const { month, setMonth } = useMonth()
  const today = todayISO()
  const [day, setDay] = useState<string | null>(null)

  const events = useMemo(() => {
    const ev: Event[] = []
    for (const t of data.transactions) {
      const date = t.type === 'expense' ? (t.due_date ?? t.date) : t.date
      if (monthOf(date) !== month) continue
      const kind: Kind = t.type === 'income' ? 'receita' : t.status === 'paga' ? 'paga' : t.card_id ? 'parcela' : 'conta'
      const detail = [t.recurring_id ? 'recorrente' : null, t.installments && t.installments > 1 ? `parcela ${t.installment}/${t.installments}` : null,
        t.type === 'income' ? (t.status === 'paga' ? 'recebida' : 'a receber') : t.status === 'paga' ? 'paga' : (date < today ? 'atrasada' : 'pendente')].filter(Boolean).join(' · ')
      ev.push({ date, kind, title: t.name, amount: t.amount, detail })
    }
    for (const m of inMonth(data.reserveMovements, month)) ev.push({ date: m.date, kind: 'guardado', title: m.kind === 'deposito' ? 'Depósito na reserva' : 'Retirada da reserva', amount: m.amount })
    for (const c of inMonth(data.goalContributions, month)) {
      const g = data.goals.find((x) => x.id === c.goal_id)
      ev.push({ date: c.date, kind: 'guardado', title: `${c.kind === 'deposito' ? 'Guardado' : 'Retirado'}: ${g?.name ?? 'meta'}`, amount: c.amount })
    }
    for (const g of data.goals) if (g.deadline && monthOf(g.deadline) === month && !g.archived) ev.push({ date: g.deadline, kind: 'meta', title: `Prazo da meta: ${g.name}`, amount: g.target })
    return ev
  }, [data, month, today])

  const byDay = new Map<string, Event[]>()
  for (const e of events) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e])

  const [y, m] = month.split('-').map(Number)
  const firstWeekday = new Date(y, m - 1, 1).getDay()
  const dim = daysInMonth(month)
  const cells: (string | null)[] = [...Array(firstWeekday).fill(null), ...Array.from({ length: dim }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)]
  while (cells.length % 7) cells.push(null)

  const reserveGoal = data.settings?.reserve_monthly ?? 0
  const goalsPlanned = data.goals.filter((g) => !g.archived).reduce((a, g) => a + g.monthly_contribution, 0)
  const savingTarget = reserveGoal + goalsPlanned
  const savedThisMonth = netMovements(inMonth(data.reserveMovements, month)) + netMovements(inMonth(data.goalContributions, month))
  const selected = day && monthOf(day) === month ? day : null
  const list = selected ? byDay.get(selected) ?? [] : events.filter((e) => e.date >= (month === monthOf(today) ? today : `${month}-01`)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12)

  return (
    <>
      <PageHeader title="Calendário financeiro" subtitle="Recebimentos, vencimentos, parcelas e metas do mês." actions={<MonthPicker month={month} onChange={(mm) => { setMonth(mm); setDay(null) }} />} />

      {savingTarget > 0 && (
        <div className="card mb-5 flex flex-wrap items-center gap-4 p-4">
          <PiggyBank className="text-saving dark:text-saving-dark" />
          <div className="min-w-48 flex-1">
            <div className="text-sm font-medium">Meta de economia do mês: {formatBRL(savingTarget)}</div>
            <div className="text-xs text-navy-400">Reserva {formatBRL(reserveGoal)}{goalsPlanned > 0 ? ` + metas ${formatBRL(goalsPlanned)}` : ''} · guardado até agora {formatBRL(savedThisMonth)}</div>
          </div>
          <div className="w-full sm:w-56"><Progress value={savingTarget ? savedThisMonth / savingTarget : 0} tone="saving" /></div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card p-3 sm:p-4 lg:col-span-2">
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium uppercase text-navy-400">
            {WEEK.map((w) => <div key={w} className="py-1">{w}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d, i) => {
              if (!d) return <div key={i} />
              const evs = byDay.get(d) ?? []
              const kinds = [...new Set(evs.map((e) => e.kind))]
              const isToday = d === today
              const isSel = d === selected
              const total = evs.filter((e) => e.kind === 'conta' || e.kind === 'parcela').reduce((a, e) => a + (e.amount ?? 0), 0)
              return (
                <button key={d} onClick={() => setDay(isSel ? null : d)}
                  className={`flex min-h-16 flex-col rounded-xl border p-1.5 text-left transition sm:min-h-24 ${isSel ? 'border-gold-400 bg-gold-50 dark:bg-gold-400/10' : 'border-navy-100 hover:border-navy-300 dark:border-navy-800 dark:hover:border-navy-600'}`}>
                  <span className={`grid size-6 place-items-center rounded-full text-xs font-medium ${isToday ? 'bg-navy-900 text-white dark:bg-gold-400 dark:text-navy-950' : ''}`}>{Number(d.slice(8))}</span>
                  <span className="mt-auto flex flex-wrap gap-0.5">{kinds.map((k) => <span key={k} className={`size-1.5 rounded-full ${KIND[k].dot}`} />)}</span>
                  {total > 0 && <span className="hidden truncate text-[10px] text-expense sm:block dark:text-expense-dark">{formatBRL(total)}</span>}
                </button>
              )
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-navy-500 dark:text-navy-300">
            {Object.values(KIND).map((k) => <span key={k.label} className="flex items-center gap-1.5"><span className={`size-2 rounded-full ${k.dot}`} />{k.label}</span>)}
          </div>
        </div>

        <div className="card lg:col-span-1">
          <h2 className="border-b border-navy-100 px-4 py-3 font-semibold dark:border-navy-800">{selected ? formatDate(selected) : month === monthOf(today) ? 'Próximos compromissos' : 'Compromissos do mês'}</h2>
          {list.length === 0 ? <p className="p-6 text-center text-sm text-navy-400">Nada marcado{selected ? ' neste dia' : ''}.</p> : (
            <ul className="divide-y divide-navy-100 dark:divide-navy-800">
              {list.map((e, i) => {
                const K = KIND[e.kind]
                return (
                  <li key={i} className="flex items-center gap-3 px-4 py-2.5">
                    <K.icon size={16} className={`shrink-0 ${K.text}`} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{e.title}</div>
                      <div className="text-xs text-navy-400">{!selected && `${formatDate(e.date)} · `}{e.detail ?? K.label.toLowerCase()}</div>
                    </div>
                    {e.amount !== undefined && <span className={`text-sm tabular-nums ${K.text}`}>{formatBRL(e.amount)}</span>}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-navy-400"><Repeat size={12} /> Contas recorrentes e parcelas futuras aparecem automaticamente nos próximos meses.</p>
    </>
  )
}
