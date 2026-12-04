import { ArrowLeft, Bell, Check, Copy, Monitor, Moon, Send, Smartphone } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Segmented } from '../components/TransactionForm'
import { Button, Label, PageHeader } from '../components/ui'
import { useData } from '../context/DataContext'
import { useNotifications } from '../context/NotificationsContext'
import { money, parseMoney } from '../lib/format'
import { browserPermission, requestBrowserPermission, showBrowserNotification } from '../lib/notifications/browser'
import { sendNtfy } from '../lib/notifications/services'
import { CATEGORY_INFO, type Frequency, type NotifCategory, type NotifPrefs } from '../lib/notifications/types'
import { isDemo } from '../lib/supabase'

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

function randomTopic() {
  const a = new Uint8Array(8)
  crypto.getRandomValues(a)
  return `hh-alertas-${Array.from(a, (b) => b.toString(36)).join('').slice(0, 12)}`
}

export default function NotificationPrefs() {
  const { data } = useData()
  const { prefs: saved, savePrefs, dollar } = useNotifications()
  const st = data.settings
  const migrated = isDemo || (st !== null && 'notif_prefs' in st)
  const [p, setP] = useState<NotifPrefs>(saved)
  const [topic, setTopic] = useState(st?.alert_topic || randomTopic())
  const [dollarOn, setDollarOn] = useState(st?.alert_dollar_on ?? false)
  const [dollarBelow, setDollarBelow] = useState(st?.alert_dollar_below ? money(st.alert_dollar_below) : '')
  const [spendingPct, setSpendingPct] = useState(String(st?.alert_spending_pct ?? 20))
  const [cardDays, setCardDays] = useState(String(st?.alert_card_days ?? 3))
  const [perm, setPerm] = useState(browserPermission())
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [copied, setCopied] = useState(false)

  const setCat = (c: NotifCategory, field: 'categories' | 'push', v: boolean) => setP({ ...p, [field]: { ...p[field], [c]: v } })

  async function save() {
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(topic.trim())) return setMsg({ ok: false, text: 'O nome do canal deve ter de 8 a 64 letras, números, - ou _.' })
    try {
      await savePrefs({
        notif_prefs: { ...p, categories: { ...p.categories, investimentos: dollarOn } },
        alert_topic: topic.trim(), alert_dollar_on: dollarOn, alert_dollar_below: dollarBelow ? parseMoney(dollarBelow) : null,
        alert_spending_on: p.categories.gastos, alert_spending_pct: Math.max(5, Number(spendingPct) || 20),
        alert_cards_on: p.categories.vencimentos, alert_card_days: Math.max(0, Number(cardDays) || 0),
      })
      setMsg({ ok: true, text: 'Preferências salvas!' })
    } catch {
      setMsg({ ok: false, text: 'Não foi possível salvar. Você já rodou o arquivo migracao-notificacoes.sql no Supabase?' })
    }
  }

  async function testPhone() {
    try {
      await sendNtfy(topic.trim(), { title: 'HH Investimentos', message: 'Tudo certo! Suas notificações estão funcionando. 🎉', tags: ['white_check_mark'] }, `${window.location.origin}/notificacoes`)
      setMsg({ ok: true, text: 'Teste enviado. Deve aparecer no celular em alguns segundos (com o canal já assinado no ntfy).' })
    } catch {
      setMsg({ ok: false, text: 'Não foi possível enviar o teste. Verifique a internet.' })
    }
  }

  async function enableBrowser() {
    const r = await requestBrowserPermission()
    setPerm(r)
    if (r === 'granted') {
      setP({ ...p, browser: true })
      await showBrowserNotification('HH Investimentos', 'Notificações do navegador ativadas!')
    }
  }

  return (
    <>
      <Link to="/notificacoes" className="mb-2 inline-flex items-center gap-1 text-sm text-navy-400 hover:underline"><ArrowLeft size={14} /> Notificações</Link>
      <PageHeader title="Preferências de notificação" subtitle="Escolha o que, como e quando você quer ser avisada."
        actions={<Button onClick={save} disabled={!migrated}>Salvar preferências</Button>} />
      {msg && <p className={`mb-4 rounded-xl p-3 text-sm ${msg.ok ? 'bg-income/10 text-income dark:text-income-dark' : 'bg-expense/10 text-expense'}`}>{msg.text}</p>}
      {!migrated && (
        <div className="mb-4 rounded-xl border border-gold-300 bg-gold-50 p-3 text-sm text-gold-700 dark:bg-gold-400/10 dark:text-gold-300">
          Antes de salvar, rode o arquivo <b>supabase/migracao-notificacoes.sql</b> no SQL Editor do Supabase e recarregue esta página.
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <Box icon={<Smartphone size={18} />} title="No celular (app ntfy, gratuito)">
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>Instale o ntfy: <a className="text-gold-600 underline dark:text-gold-300" href="https://play.google.com/store/apps/details?id=io.heckel.ntfy" target="_blank" rel="noreferrer">Android</a> ou <a className="text-gold-600 underline dark:text-gold-300" href="https://apps.apple.com/app/ntfy/id1625396347" target="_blank" rel="noreferrer">iPhone</a>.</li>
              <li>No ntfy, toque no <b>+</b>, cole o nome abaixo e toque em <b>Subscribe</b>.</li>
            </ol>
            <div className="mt-3 flex gap-2">
              <input className="field font-mono" value={topic} onChange={(e) => setTopic(e.target.value.replace(/\s/g, ''))} aria-label="Nome do canal" />
              <Button variant="secondary" onClick={() => { navigator.clipboard.writeText(topic); setCopied(true); setTimeout(() => setCopied(false), 1500) }} aria-label="Copiar">{copied ? <Check size={16} /> : <Copy size={16} />}</Button>
            </div>
            <p className="mt-1.5 text-xs text-navy-400">Esse nome funciona como uma senha: não compartilhe.</p>
            <Button variant="secondary" className="mt-3" onClick={testPhone}><Send size={15} /> Enviar teste para o celular</Button>
          </Box>

          <Box icon={<Monitor size={18} />} title="No navegador">
            <p>Mostra avisos na tela do computador ou do celular enquanto o HH Investimentos estiver aberto.</p>
            {perm === 'unsupported' ? <p className="mt-2 text-xs text-navy-400">Este navegador não oferece notificações.</p>
              : perm === 'denied' ? <p className="mt-2 text-xs text-expense">As notificações foram bloqueadas neste navegador. Para liberar, clique no cadeado ao lado do endereço do site.</p>
                : perm === 'granted' ? (
                  <label className="mt-3 flex items-center gap-2"><input type="checkbox" className="accent-gold-500" checked={p.browser} onChange={(e) => setP({ ...p, browser: e.target.checked })} /> Mostrar notificações do navegador</label>
                ) : <Button variant="secondary" className="mt-3" onClick={enableBrowser}><Bell size={15} /> Permitir notificações</Button>}
          </Box>

          <Box icon={<Moon size={18} />} title="Frequência e horário silencioso">
            <Label label="O que enviar para o celular e o navegador">
              <Segmented<Frequency> value={p.frequency} onChange={(v) => setP({ ...p, frequency: v })} options={[['tudo', 'Tudo'], ['importantes', 'Importantes'], ['essencial', 'Só urgentes']]} />
            </Label>
            <p className="mt-1.5 text-xs text-navy-400">
              {p.frequency === 'tudo' ? 'Todas as categorias ativadas abaixo.' : p.frequency === 'importantes' ? 'Prioridade alta e urgente, mais os resumos.' : 'Só os urgentes, mais os resumos.'} A central sempre guarda tudo.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Label label="Silencioso a partir de"><input type="time" className="field" value={p.quietStart} onChange={(e) => setP({ ...p, quietStart: e.target.value })} /></Label>
              <Label label="Até"><input type="time" className="field" value={p.quietEnd} onChange={(e) => setP({ ...p, quietEnd: e.target.value })} /></Label>
            </div>
            <label className="mt-3 flex items-center gap-2"><input type="checkbox" className="accent-gold-500" checked={p.urgentInQuiet} onChange={(e) => setP({ ...p, urgentInQuiet: e.target.checked })} /> Permitir avisos urgentes no horário silencioso</label>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Label label="Resumo semanal às"><select className="field" value={p.weeklyDay} onChange={(e) => setP({ ...p, weeklyDay: Number(e.target.value) })}>{WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}s</option>)}</select></Label>
              <Label label="Avisar orçamento a partir de (%)"><input type="number" min={50} max={99} className="field" value={p.budgetWarnPct} onChange={(e) => setP({ ...p, budgetWarnPct: Number(e.target.value) || 80 })} /></Label>
            </div>
            <p className="mt-3 text-xs text-navy-400">A verificação automática roda todo dia por volta das 8h. Os avisos também são gerados na hora, sempre que você usa o app.</p>
          </Box>
        </div>

        <div className="space-y-5">
          <div className="card overflow-hidden">
            <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4 border-b border-navy-100 px-4 py-3 text-xs font-medium text-navy-400 dark:border-navy-800">
              <span>Categoria</span><span className="w-14 text-center">Central</span><span className="w-14 text-center">Celular</span>
            </div>
            {(Object.keys(CATEGORY_INFO) as NotifCategory[]).map((c) => {
              const isDollar = c === 'investimentos'
              const center = isDollar ? dollarOn : p.categories[c]
              return (
                <div key={c} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4 border-b border-navy-100 px-4 py-3 last:border-0 dark:border-navy-800">
                  <div><div className="text-sm font-medium">{CATEGORY_INFO[c].label}</div><div className="text-xs text-navy-400">{CATEGORY_INFO[c].description}</div></div>
                  <span className="flex w-14 justify-center"><Switch on={center} set={(v) => (isDollar ? setDollarOn(v) : setCat(c, 'categories', v))} /></span>
                  <span className={`flex w-14 justify-center ${center ? '' : 'pointer-events-none opacity-30'}`}><Switch on={p.push[c]} set={(v) => setCat(c, 'push', v)} /></span>
                </div>
              )
            })}
          </div>

          <Box icon={<span className="text-sm">⚙️</span>} title="Ajustes dos avisos">
            <div className="grid gap-3 sm:grid-cols-2">
              <Label label="Contas: avisar quantos dias antes"><input type="number" min={0} max={15} className="field" value={cardDays} onChange={(e) => setCardDays(e.target.value)} /></Label>
              <Label label="Gastos: avisar acima da média em (%)"><input type="number" min={5} max={200} className="field" value={spendingPct} onChange={(e) => setSpendingPct(e.target.value)} /></Label>
            </div>
            <div className={`mt-3 ${dollarOn ? '' : 'opacity-50'}`}>
              <Label label="Dólar: avisar quando ficar abaixo de (R$)" hint={dollar ? `Cotação agora: ${dollar.bid.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 4 })}` : 'Ative a categoria Investimentos para acompanhar a cotação.'}>
                <input className="field" inputMode="decimal" value={dollarBelow} onChange={(e) => setDollarBelow(e.target.value)} placeholder="Ex.: 5,20" disabled={!dollarOn} />
              </Label>
            </div>
          </Box>
          <div className="flex justify-end"><Button onClick={save} disabled={!migrated}>Salvar preferências</Button></div>
        </div>
      </div>
    </>
  )
}

function Box({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="card p-5">
      <h2 className="mb-3 flex items-center gap-2 font-semibold"><span className="text-gold-500">{icon}</span>{title}</h2>
      <div className="text-sm text-navy-600 dark:text-navy-300">{children}</div>
    </div>
  )
}

function Switch({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => set(!on)} className={`relative h-6 w-11 rounded-full transition ${on ? 'bg-income dark:bg-income-dark' : 'bg-navy-200 dark:bg-navy-700'}`}>
      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  )
}
