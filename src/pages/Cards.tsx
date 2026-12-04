import { CheckCircle2, CreditCard as CardIcon, Pencil, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Badge, Button, Empty, Label, Modal, PageHeader, Progress } from '../components/ui'
import { useData } from '../context/DataContext'
import { cardUsage, currentInvoiceMonth, invoicesFor, purchaseProgress, type Invoice } from '../lib/cards'
import { formatDate, monthLabel, todayISO } from '../lib/dates'
import { formatBRL, money, parseMoney } from '../lib/format'
import type { CreditCard } from '../types'
import { PurchaseForm } from '../components/PurchaseForm'

const CARD_COLORS: Record<string, string> = {
  navy: 'from-navy-900 to-navy-700',
  gold: 'from-gold-700 to-gold-400',
  black: 'from-neutral-950 to-neutral-700',
  violet: 'from-violet-900 to-violet-600',
  teal: 'from-teal-900 to-teal-600',
  red: 'from-rose-900 to-rose-600',
}

const STATUS_LABEL: Record<Invoice['status'], { text: string; tone: 'income' | 'expense' | 'warning' | 'neutral' }> = {
  paga: { text: 'Paga', tone: 'income' },
  fechada: { text: 'Fechada', tone: 'expense' },
  aberta: { text: 'Aberta', tone: 'warning' },
  futura: { text: 'Futura', tone: 'neutral' },
}

export default function Cards() {
  const { data, removeCard, removePurchase, setInvoicePaid } = useData()
  const [addingCard, setAddingCard] = useState(false)
  const [editingCard, setEditingCard] = useState<CreditCard | null>(null)
  const [buying, setBuying] = useState<CreditCard | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const today = todayISO()
  const card = data.cards.find((c) => c.id === selected) ?? data.cards[0]

  if (data.cards.length === 0) {
    return (
      <>
        <PageHeader title="Cartões e parcelamentos" subtitle="Limite, faturas e parcelas futuras, tudo automático." />
        <Empty>
          <CardIcon className="mx-auto mb-2 text-navy-300" />
          Nenhum cartão cadastrado.
          <div className="mt-3"><Button onClick={() => setAddingCard(true)}><Plus size={16} /> Cadastrar cartão</Button></div>
        </Empty>
        <Modal open={addingCard} onClose={() => setAddingCard(false)} title="Novo cartão">{addingCard && <CardForm onDone={() => setAddingCard(false)} />}</Modal>
      </>
    )
  }

  const usage = cardUsage(card, data.transactions)
  const invoices = invoicesFor(card, data.transactions, today)
  const openMonth = currentInvoiceMonth(card, today)
  const relevant = invoices.filter((i) => i.status !== 'paga' || i.month >= openMonth || i.items.length).slice(-12)
  const purchases = data.purchases.filter((p) => p.card_id === card.id)
  const active = purchases.filter((p) => purchaseProgress(p, data.transactions).remaining > 0)

  return (
    <>
      <PageHeader title="Cartões e parcelamentos" subtitle="As parcelas entram sozinhas como despesas nos meses de cada fatura."
        actions={<>
          <Button variant="secondary" onClick={() => setAddingCard(true)}><Plus size={16} /> Cartão</Button>
          <Button onClick={() => setBuying(card)}><ShoppingBag size={16} /> Nova compra</Button>
        </>} />

      <div className="mb-5 flex gap-4 overflow-x-auto pb-2">
        {data.cards.map((c) => {
          const u = cardUsage(c, data.transactions)
          return (
            <button key={c.id} onClick={() => setSelected(c.id)}
              className={`relative h-44 w-72 shrink-0 overflow-hidden rounded-3xl bg-gradient-to-br p-5 text-left text-white shadow-lg transition ${CARD_COLORS[c.color] ?? CARD_COLORS.navy} ${c.id === card.id ? 'ring-2 ring-gold-400 ring-offset-2 ring-offset-navy-50 dark:ring-offset-navy-950' : 'opacity-80 hover:opacity-100'}`}>
              <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-white/10" />
              <div className="flex items-center justify-between"><span className="font-semibold">{c.name}</span><span className="font-brand text-lg font-bold text-gold-300">HH</span></div>
              <div className="mt-6 text-xs text-white/70">Limite disponível</div>
              <div className="text-2xl font-semibold tabular-nums">{formatBRL(u.available)}</div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-gold-300" style={{ width: `${Math.min(100, u.pct * 100)}%` }} /></div>
              <div className="mt-1.5 text-[11px] text-white/70">Fecha dia {c.closing_day} · vence dia {c.due_day}</div>
            </button>
          )
        })}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4"><div className="text-xs text-navy-400">Limite total</div><div className="mt-1 text-lg font-semibold">{formatBRL(card.limit_total)}</div></div>
        <div className="card p-4"><div className="text-xs text-navy-400">Limite usado</div><div className="mt-1 text-lg font-semibold text-expense dark:text-expense-dark">{formatBRL(usage.used)}</div><div className="mt-2"><Progress value={usage.pct} tone={usage.pct > 0.8 ? 'expense' : 'gold'} /></div></div>
        <div className="card p-4"><div className="text-xs text-navy-400">Limite disponível</div><div className={`mt-1 text-lg font-semibold ${usage.available < 0 ? 'text-expense' : 'text-income dark:text-income-dark'}`}>{formatBRL(usage.available)}</div></div>
        <div className="card flex items-center justify-between gap-2 p-4">
          <div><div className="text-xs text-navy-400">Melhor dia de compra</div><div className="mt-1 text-lg font-semibold">Dia {card.closing_day}</div></div>
          <div className="flex">
            <button onClick={() => setEditingCard(card)} className="rounded-lg p-1.5 text-navy-400 hover:bg-navy-100 dark:hover:bg-navy-800" aria-label="Editar cartão"><Pencil size={15} /></button>
            <button onClick={() => window.confirm(`Excluir o cartão "${card.name}"? Todas as compras e parcelas dele também serão excluídas.`) && removeCard(card)} className="rounded-lg p-1.5 text-navy-400 hover:bg-expense/10 hover:text-expense" aria-label="Excluir cartão"><Trash2 size={15} /></button>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="card lg:col-span-3">
          <h2 className="border-b border-navy-100 px-4 py-3 font-semibold dark:border-navy-800">Faturas</h2>
          {relevant.every((i) => i.items.length === 0) ? <div className="p-4"><Empty>Nenhuma compra neste cartão ainda.</Empty></div> : (
            <ul className="divide-y divide-navy-100 dark:divide-navy-800">
              {relevant.filter((i) => i.items.length > 0).map((inv) => (
                <li key={inv.month} className="px-4 py-3">
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 font-medium">Fatura de {monthLabel(inv.month, true).toLowerCase()} <Badge tone={STATUS_LABEL[inv.status].tone}>{STATUS_LABEL[inv.status].text}</Badge></div>
                        <div className="text-xs text-navy-400">Fecha {formatDate(inv.closing)} · vence {formatDate(inv.due)} · {inv.items.length} {inv.items.length === 1 ? 'lançamento' : 'lançamentos'}</div>
                      </div>
                      <span className="font-semibold tabular-nums">{formatBRL(inv.total)}</span>
                    </summary>
                    <ul className="mt-3 space-y-1.5 rounded-xl bg-navy-50 p-3 text-sm dark:bg-navy-950">
                      {inv.items.map((t) => (
                        <li key={t.id} className="flex justify-between gap-2">
                          <span className="truncate">{t.name}{t.installments && t.installments > 1 ? <span className="text-navy-400"> · parcela {t.installment}/{t.installments}</span> : ''}</span>
                          <span className="tabular-nums">{formatBRL(t.amount)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 flex justify-end">
                      {inv.status === 'paga'
                        ? <Button variant="ghost" onClick={() => setInvoicePaid(inv.items, false)}>Desfazer pagamento</Button>
                        : <Button variant="secondary" onClick={() => setInvoicePaid(inv.items, true)}><CheckCircle2 size={15} /> Marcar fatura como paga</Button>}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card lg:col-span-2">
          <h2 className="border-b border-navy-100 px-4 py-3 font-semibold dark:border-navy-800">Compras parceladas em andamento</h2>
          {active.length === 0 ? <div className="p-4"><Empty>Nenhuma compra parcelada em aberto.</Empty></div> : (
            <ul className="divide-y divide-navy-100 dark:divide-navy-800">
              {active.map((p) => {
                const pr = purchaseProgress(p, data.transactions)
                return (
                  <li key={p.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-medium">{p.name}</div>
                        <div className="text-xs text-navy-400">{p.category} · comprado em {formatDate(p.purchase_date)} · {p.installments}x de {formatBRL(p.total_amount / p.installments)}</div>
                      </div>
                      <button onClick={() => window.confirm(`Excluir a compra "${p.name}" e todas as parcelas?`) && removePurchase(p)} className="rounded-lg p-1.5 text-navy-400 hover:bg-expense/10 hover:text-expense" aria-label="Excluir compra"><Trash2 size={14} /></button>
                    </div>
                    <div className="mt-2"><Progress value={pr.total ? pr.paid / pr.total : 0} tone="gold" /></div>
                    <div className="mt-1 flex justify-between text-xs text-navy-500 dark:text-navy-300">
                      <span>{pr.remaining} {pr.remaining === 1 ? 'parcela restante' : 'parcelas restantes'}</span>
                      <span>Falta pagar {formatBRL(pr.remainingAmount)}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>

      <Modal open={addingCard} onClose={() => setAddingCard(false)} title="Novo cartão">{addingCard && <CardForm onDone={() => setAddingCard(false)} />}</Modal>
      <Modal open={!!editingCard} onClose={() => setEditingCard(null)} title="Editar cartão">{editingCard && <CardForm initial={editingCard} onDone={() => setEditingCard(null)} />}</Modal>
      <Modal open={!!buying} onClose={() => setBuying(null)} title="Nova compra no cartão">{buying && <PurchaseForm cardId={buying.id} onDone={() => setBuying(null)} />}</Modal>
    </>
  )
}

function CardForm({ initial, onDone }: { initial?: CreditCard; onDone: () => void }) {
  const { create, update } = useData()
  const [name, setName] = useState(initial?.name ?? '')
  const [limit, setLimit] = useState(initial ? money(initial.limit_total) : '')
  const [closing, setClosing] = useState(String(initial?.closing_day ?? 1))
  const [due, setDue] = useState(String(initial?.due_day ?? 10))
  const [color, setColor] = useState(initial?.color ?? 'navy')
  const [err, setErr] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    const l = parseMoney(limit)
    const c = Number(closing), d = Number(due)
    if (!name.trim() || !Number.isFinite(l)) return setErr('Informe o nome e o limite.')
    if (!(c >= 1 && c <= 31 && d >= 1 && d <= 31)) return setErr('Os dias devem estar entre 1 e 31.')
    const row: Partial<CreditCard> = { name: name.trim(), limit_total: l, closing_day: c, due_day: d, color }
    if (initial) await update<CreditCard>('credit_cards', initial.id, row)
    else await create<CreditCard>('credit_cards', row)
    onDone()
  }
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><Label label="Nome do cartão"><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Cartão principal" autoFocus /></Label></div>
      <Label label="Limite total (R$)"><input className="field" inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="0,00" /></Label>
      <span />
      <Label label="Dia do fechamento"><input className="field" type="number" min={1} max={31} value={closing} onChange={(e) => setClosing(e.target.value)} /></Label>
      <Label label="Dia do vencimento"><input className="field" type="number" min={1} max={31} value={due} onChange={(e) => setDue(e.target.value)} /></Label>
      <div className="sm:col-span-2">
        <span className="text-xs font-medium text-navy-500 dark:text-navy-300">Cor</span>
        <div className="mt-1.5 flex gap-2">
          {Object.entries(CARD_COLORS).map(([k, cls]) => (
            <button type="button" key={k} onClick={() => setColor(k)} aria-label={k} className={`size-9 rounded-full bg-gradient-to-br ${cls} ${color === k ? 'ring-2 ring-gold-400 ring-offset-2 dark:ring-offset-navy-900' : ''}`} />
          ))}
        </div>
      </div>
      {initial && <p className="text-xs text-navy-400 sm:col-span-2">Mudar os dias vale para as próximas compras; as parcelas já lançadas continuam nas faturas atuais.</p>}
      {err && <p className="text-sm text-expense sm:col-span-2">{err}</p>}
      <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="secondary" onClick={onDone}>Cancelar</Button><Button type="submit">Salvar</Button></div>
    </form>
  )
}

