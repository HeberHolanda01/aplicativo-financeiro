import { BellRing, Check, Copy, CreditCard, DollarSign, Send, Smartphone, TrendingUp } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { buildAlerts, fetchDollar, sendNtfy } from '../../api/_alertas-core.js'
import { Button, Label, PageHeader } from '../components/ui'
import { useData } from '../context/DataContext'
import { todayISO } from '../lib/dates'
import { money, parseMoney } from '../lib/format'
import { isDemo } from '../lib/supabase'
import type { Settings } from '../types'

function randomTopic() {
  const a = new Uint8Array(6)
  crypto.getRandomValues(a)
  return `hh-alertas-${Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 10)}`
}

export default function Alerts() {
  const { data, update } = useData()
  const st = data.settings
  const migrated = isDemo || (st !== null && 'alert_topic' in st)
  const [topic, setTopic] = useState(st?.alert_topic || randomTopic())
  const [dollarOn, setDollarOn] = useState(st?.alert_dollar_on ?? false)
  const [dollarBelow, setDollarBelow] = useState(st?.alert_dollar_below ? money(st.alert_dollar_below) : '')
  const [spendingOn, setSpendingOn] = useState(st?.alert_spending_on ?? true)
  const [spendingPct, setSpendingPct] = useState(String(st?.alert_spending_pct ?? 20))
  const [cardsOn, setCardsOn] = useState(st?.alert_cards_on ?? true)
  const [cardDays, setCardDays] = useState(String(st?.alert_card_days ?? 3))
  const [dollar, setDollar] = useState<{ bid: number; pctChange: number; time: string } | null | undefined>(undefined)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    // Primeiro pela função do próprio site (evita bloqueios do navegador); se não houver, direto na fonte.
    fetch('/api/dolar').then((r) => (r.ok ? r.json() : Promise.reject())).then(setDollar).catch(() => fetchDollar().then(setDollar))
  }, [])

  const draft = {
    alert_topic: topic.trim(), alert_dollar_on: dollarOn, alert_dollar_below: dollarBelow ? parseMoney(dollarBelow) : null,
    alert_spending_on: spendingOn, alert_spending_pct: Math.max(5, Number(spendingPct) || 20), alert_cards_on: cardsOn, alert_card_days: Math.max(0, Number(cardDays) || 0),
  }
  const preview = useMemo(
    () => buildAlerts({ settings: draft, transactions: data.transactions, cards: data.cards, dollar: dollar ?? null, today: todayISO() }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(draft), data.transactions, data.cards, dollar],
  )

  async function save() {
    if (!st) return
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(draft.alert_topic)) return setMsg({ ok: false, text: 'O nome do canal deve ter de 8 a 64 letras, números, - ou _.' })
    try {
      await update<Settings>('settings', st.id, draft)
      setMsg({ ok: true, text: 'Alertas salvos!' })
    } catch {
      setMsg({ ok: false, text: 'Não foi possível salvar. Você já rodou o arquivo migracao-alertas.sql no Supabase?' })
    }
  }

  async function test() {
    try {
      await sendNtfy(draft.alert_topic, { title: 'HH Investimentos', message: 'Notificação de teste: seus alertas estão funcionando! 🎉', tags: ['white_check_mark'], priority: 3 }, window.location.origin)
      setMsg({ ok: true, text: 'Notificação de teste enviada. Ela deve aparecer no seu celular em alguns segundos.' })
    } catch {
      setMsg({ ok: false, text: 'Não foi possível enviar o teste. Verifique sua internet.' })
    }
  }

  return (
    <>
      <PageHeader title="Alertas no celular" subtitle="Avisos que chegam mesmo com o app fechado, pelo app gratuito ntfy." />

      {!migrated && (
        <div className="mb-4 rounded-xl border border-gold-300 bg-gold-50 p-3 text-sm text-gold-700 dark:bg-gold-400/10 dark:text-gold-300">
          Antes de usar, rode o arquivo <b>supabase/migracao-alertas.sql</b> no SQL Editor do Supabase e recarregue esta página.
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <Step n={1} icon={<Smartphone size={18} />} title="Instale o app ntfy no celular">
            <p>É gratuito e não pede cadastro.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <a className="rounded-lg border border-navy-200 px-3 py-1.5 text-xs hover:bg-navy-50 dark:border-navy-700 dark:hover:bg-navy-800" href="https://play.google.com/store/apps/details?id=io.heckel.ntfy" target="_blank" rel="noreferrer">Android (Google Play)</a>
              <a className="rounded-lg border border-navy-200 px-3 py-1.5 text-xs hover:bg-navy-50 dark:border-navy-700 dark:hover:bg-navy-800" href="https://apps.apple.com/app/ntfy/id1625396347" target="_blank" rel="noreferrer">iPhone (App Store)</a>
            </div>
          </Step>
          <Step n={2} icon={<BellRing size={18} />} title="Assine o seu canal de alertas">
            <p>No ntfy, toque no <b>+</b>, cole o nome abaixo em <i>Topic name</i> e toque em <b>Subscribe</b>.</p>
            <div className="mt-2 flex gap-2">
              <input className="field font-mono" value={topic} onChange={(e) => setTopic(e.target.value.replace(/\s/g, ''))} />
              <Button variant="secondary" onClick={() => { navigator.clipboard.writeText(topic); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>
                {copied ? <Check size={16} /> : <Copy size={16} />}
              </Button>
            </div>
            <p className="mt-1.5 text-xs text-navy-400">Esse nome funciona como uma senha: quem souber o nome consegue ver os avisos. Não compartilhe.</p>
          </Step>
          <Step n={3} icon={<Send size={18} />} title="Salve e teste">
            <div className="flex flex-wrap gap-2">
              <Button onClick={save} disabled={!migrated}>Salvar alertas</Button>
              <Button variant="secondary" onClick={test}><Send size={15} /> Enviar notificação de teste</Button>
            </div>
            {msg && <p className={`mt-2 text-sm ${msg.ok ? 'text-income dark:text-income-dark' : 'text-expense'}`}>{msg.text}</p>}
            <p className="mt-2 text-xs text-navy-400">A verificação automática roda todo dia por volta das 8h. Ela precisa ser ativada uma única vez na Vercel (veja o passo a passo no README).</p>
          </Step>
        </div>

        <div className="space-y-5">
          <AlertBox icon={<DollarSign size={18} />} title="Dólar baixou" on={dollarOn} setOn={setDollarOn}>
            <p className="mb-2">
              Cotação agora: {dollar === undefined ? 'carregando…' : dollar === null ? 'indisponível' : <b>{dollar.bid.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 4 })}</b>}
              {dollar && <span className="text-xs text-navy-400"> ({dollar.pctChange > 0 ? '+' : ''}{dollar.pctChange.toLocaleString('pt-BR')}% hoje)</span>}
            </p>
            <Label label="Avisar quando o dólar ficar abaixo de (R$)">
              <input className="field" inputMode="decimal" value={dollarBelow} onChange={(e) => setDollarBelow(e.target.value)} placeholder={dollar ? money(Math.floor(dollar.bid * 0.98 * 100) / 100) : '0,00'} />
            </Label>
          </AlertBox>
          <AlertBox icon={<TrendingUp size={18} />} title="Gastos aumentaram bastante" on={spendingOn} setOn={setSpendingOn}>
            <Label label="Avisar quando os gastos do mês passarem a média em (%)" hint="Compara com a média dos 3 meses anteriores. Também avisa sobre categorias que dispararam.">
              <input className="field" type="number" min={5} max={200} value={spendingPct} onChange={(e) => setSpendingPct(e.target.value)} />
            </Label>
          </AlertBox>
          <AlertBox icon={<CreditCard size={18} />} title="Fatura do cartão perto do vencimento" on={cardsOn} setOn={setCardsOn}>
            <Label label="Avisar quantos dias antes" hint="Também avisa no dia do vencimento e se a fatura atrasar.">
              <input className="field" type="number" min={0} max={15} value={cardDays} onChange={(e) => setCardDays(e.target.value)} />
            </Label>
          </AlertBox>

          <div className="card p-4">
            <h3 className="mb-2 text-sm font-semibold">Com os seus dados de hoje, você receberia:</h3>
            {preview.length === 0 ? <p className="text-sm text-navy-400">Nenhum alerta hoje.</p> : (
              <ul className="space-y-2">
                {preview.map((a) => (
                  <li key={a.key} className="rounded-xl bg-navy-50 p-3 text-sm dark:bg-navy-950">
                    <div className="font-medium">{a.title}</div>
                    <div className="text-navy-500 dark:text-navy-300">{a.message}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

function Step({ n, icon, title, children }: { n: number; icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="card p-5">
      <div className="mb-2 flex items-center gap-3">
        <span className="grid size-8 place-items-center rounded-full bg-navy-950 text-sm font-semibold text-gold-300 dark:bg-gold-400 dark:text-navy-950">{n}</span>
        <h2 className="flex items-center gap-2 font-semibold">{icon} {title}</h2>
      </div>
      <div className="text-sm text-navy-600 dark:text-navy-300">{children}</div>
    </div>
  )
}

function AlertBox({ icon, title, on, setOn, children }: { icon: ReactNode; title: string; on: boolean; setOn: (v: boolean) => void; children: ReactNode }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-semibold"><span className="text-gold-500">{icon}</span> {title}</h2>
        <button role="switch" aria-checked={on} onClick={() => setOn(!on)} className={`relative h-6 w-11 rounded-full transition ${on ? 'bg-income dark:bg-income-dark' : 'bg-navy-200 dark:bg-navy-700'}`}>
          <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
        </button>
      </div>
      <div className={`mt-3 text-sm ${on ? '' : 'pointer-events-none opacity-40'}`}>{children}</div>
    </div>
  )
}
