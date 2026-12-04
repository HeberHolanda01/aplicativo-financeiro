import { BellOff, CheckCheck, Circle, ExternalLink, Settings2, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, Button, Empty, PageHeader } from '../components/ui'
import { useNotifications } from '../context/NotificationsContext'
import { CATEGORY_INFO, PRIORITY_INFO, type AppNotification, type NotifCategory, type Priority } from '../lib/notifications/types'

const PRIO_TONE: Record<Priority, 'expense' | 'warning' | 'neutral' | 'gold'> = { urgente: 'expense', alta: 'warning', normal: 'gold', baixa: 'neutral' }
const PRIO_BAR: Record<Priority, string> = { urgente: 'bg-expense', alta: 'bg-amber-400', normal: 'bg-gold-400', baixa: 'bg-navy-200 dark:bg-navy-700' }

function when(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function Notifications() {
  const { list, unread, available, markRead, markAllRead, remove } = useNotifications()
  const [cat, setCat] = useState<NotifCategory | ''>('')
  const [prio, setPrio] = useState<Priority | ''>('')
  const [status, setStatus] = useState<'' | 'nao-lidas' | 'lidas'>('')
  const [open, setOpen] = useState<string | null>(null)
  const nav = useNavigate()

  const filtered = useMemo(() => list.filter((n) =>
    (!cat || n.category === cat) && (!prio || n.priority === prio) &&
    (!status || (status === 'lidas' ? !!n.read_at : !n.read_at))), [list, cat, prio, status])

  const counts = useMemo(() => {
    const c: Partial<Record<NotifCategory, number>> = {}
    for (const n of list) if (!n.read_at) c[n.category] = (c[n.category] ?? 0) + 1
    return c
  }, [list])

  async function openItem(n: AppNotification) {
    setOpen(open === n.id ? null : n.id)
    if (!n.read_at) await markRead(n)
  }

  return (
    <>
      <PageHeader title="Notificações" subtitle={unread ? `${unread} não ${unread === 1 ? 'lida' : 'lidas'}` : 'Tudo em dia por aqui.'}
        actions={<>
          {unread > 0 && <Button variant="secondary" onClick={markAllRead}><CheckCheck size={16} /> Marcar todas como lidas</Button>}
          <Link to="/notificacoes/preferencias"><Button><Settings2 size={16} /> Preferências</Button></Link>
        </>} />

      {!available && (
        <div className="mb-4 rounded-xl border border-gold-300 bg-gold-50 p-3 text-sm text-gold-700 dark:bg-gold-400/10 dark:text-gold-300">
          Falta atualizar o banco: rode o arquivo <b>supabase/migracao-notificacoes.sql</b> no SQL Editor do Supabase e recarregue a página.
        </div>
      )}

      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        <Chip active={!cat} onClick={() => setCat('')}>Todas</Chip>
        {(Object.keys(CATEGORY_INFO) as NotifCategory[]).map((c) => (
          <Chip key={c} active={cat === c} onClick={() => setCat(cat === c ? '' : c)}>
            {CATEGORY_INFO[c].label}{counts[c] ? <span className="ml-1.5 rounded-full bg-expense px-1.5 text-[10px] text-white">{counts[c]}</span> : null}
          </Chip>
        ))}
      </div>
      <div className="card mb-4 flex flex-wrap gap-2 p-3">
        <select className="field sm:w-44" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Lidas ou não lidas">
          <option value="">Lidas e não lidas</option><option value="nao-lidas">Só não lidas</option><option value="lidas">Só lidas</option>
        </select>
        <select className="field sm:w-44" value={prio} onChange={(e) => setPrio(e.target.value as Priority | '')} aria-label="Prioridade">
          <option value="">Qualquer prioridade</option>
          {(Object.keys(PRIORITY_INFO) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITY_INFO[p].label}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <Empty><BellOff className="mx-auto mb-2 text-navy-300" />Nenhuma notificação {list.length ? 'com esses filtros' : 'ainda. Assim que algo importante acontecer, aparece aqui'}.</Empty>
      ) : (
        <ul className="card divide-y divide-navy-100 overflow-hidden dark:divide-navy-800">
          {filtered.map((n) => (
            <li key={n.id} className={`relative ${n.read_at ? '' : 'bg-gold-50/40 dark:bg-gold-400/[0.04]'}`}>
              <span className={`absolute inset-y-0 left-0 w-1 ${PRIO_BAR[n.priority]}`} />
              <button onClick={() => openItem(n)} className="flex w-full items-start gap-3 py-3 pl-5 pr-4 text-left">
                <Circle size={9} className={`mt-1.5 shrink-0 ${n.read_at ? 'text-transparent' : 'fill-saving text-saving'}`} aria-label={n.read_at ? 'Lida' : 'Não lida'} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`text-sm ${n.read_at ? 'font-medium' : 'font-semibold'}`}>{n.title}</span>
                    {n.priority === 'urgente' || n.priority === 'alta' ? <Badge tone={PRIO_TONE[n.priority]}>{PRIORITY_INFO[n.priority].label}</Badge> : null}
                  </div>
                  <p className={`mt-0.5 text-sm text-navy-500 dark:text-navy-300 ${open === n.id ? '' : 'line-clamp-2'}`}>{n.message}</p>
                  <div className="mt-1 text-xs text-navy-400">{CATEGORY_INFO[n.category]?.label} · {when(n.created_at)}</div>
                </div>
              </button>
              {open === n.id && (
                <div className="fade-in pb-4 pl-12 pr-4">
                  {n.details && n.details.length > 0 && (
                    <dl className="mb-3 grid gap-x-6 gap-y-1 rounded-xl bg-navy-50 p-3 text-sm sm:grid-cols-2 dark:bg-navy-950">
                      {n.details.map((d, i) => <div key={i} className="flex justify-between gap-3"><dt className="text-navy-400">{d.label}</dt><dd className="text-right font-medium">{d.value}</dd></div>)}
                    </dl>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {n.link && <Button variant="secondary" onClick={() => nav(n.link!)}><ExternalLink size={14} /> Ver detalhes</Button>}
                    <Button variant="ghost" onClick={() => markRead(n, !n.read_at)}>{n.read_at ? 'Marcar como não lida' : 'Marcar como lida'}</Button>
                    <Button variant="ghost" onClick={() => remove(n)}><Trash2 size={14} /> Apagar</Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`flex shrink-0 items-center rounded-full border px-3 py-1.5 text-sm transition ${active ? 'border-navy-900 bg-navy-900 text-white dark:border-gold-400 dark:bg-gold-400 dark:text-navy-950' : 'border-navy-200 text-navy-600 hover:bg-navy-100 dark:border-navy-700 dark:text-navy-200 dark:hover:bg-navy-800'}`}>{children}</button>
  )
}
