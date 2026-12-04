// Regras dos alertas do HH Investimentos.
// Arquivo em JavaScript puro, usado tanto pela verificação diária (Vercel) quanto pelo app.
// Arquivos da pasta /api que começam com "_" não viram endpoints.

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const fmt = (n) => brl.format(Number(n) || 0)
const r2 = (n) => Math.round(n * 100) / 100

export function addMonths(month, delta) {
  const [y, m] = month.split('-').map(Number)
  const idx = y * 12 + (m - 1) + delta
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`
}

export function diffDays(a, b) {
  const da = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))
  const db = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10))
  return Math.round((db - da) / 86400000)
}

/** Data de hoje no fuso de Fortaleza (AAAA-MM-DD). */
export function todayInBrazil(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

const br = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

/**
 * Calcula os alertas de hoje.
 * @param {object} p
 * @param {object} p.settings linha da tabela settings
 * @param {Array} p.transactions movimentações (últimos meses)
 * @param {Array} p.cards cartões
 * @param {{bid:number,pctChange:number}|null} p.dollar cotação atual
 * @param {string} p.today AAAA-MM-DD
 * @returns {{ key: string, title: string, message: string, tags: string[], priority: number }[]}
 */
export function buildAlerts({ settings, transactions, cards, dollar, today }) {
  const out = []
  const month = today.slice(0, 7)
  const exp = transactions.filter((t) => t.type === 'expense')

  // 1) Dólar abaixo do valor escolhido
  const limit = Number(settings.alert_dollar_below)
  if (settings.alert_dollar_on && limit > 0 && dollar && dollar.bid > 0 && dollar.bid <= limit) {
    const pct = Number(dollar.pctChange) || 0
    out.push({
      key: `dolar:${today}`,
      title: `Dólar a ${dollar.bid.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 4 })}`,
      message: `O dólar está abaixo de ${limit.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 })}, o valor que você definiu.` +
        (pct ? ` Variação hoje: ${pct > 0 ? '+' : ''}${pct.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%.` : '') +
        ' Pode ser um bom momento para investir.',
      tags: ['dollar', 'chart_with_downwards_trend'],
      priority: 4,
    })
  }

  // 2) Gastos aumentando muito (comparado com a média dos 3 meses anteriores)
  if (settings.alert_spending_on !== false) {
    const pct = Number(settings.alert_spending_pct ?? 20) / 100
    const prev = [1, 2, 3].map((i) => addMonths(month, -i)).filter((m) => exp.some((t) => t.date.slice(0, 7) === m))
    if (prev.length) {
      const total = (m) => r2(exp.filter((t) => t.date.slice(0, 7) === m).reduce((a, t) => a + Number(t.amount), 0))
      const avg = r2(prev.reduce((a, m) => a + total(m), 0) / prev.length)
      const soFar = r2(exp.filter((t) => t.date.slice(0, 7) === month && t.date <= today).reduce((a, t) => a + Number(t.amount), 0))
      if (avg > 0 && soFar > avg * (1 + pct)) {
        out.push({
          key: `gastos:${month}`,
          title: 'Seus gastos aumentaram',
          message: `Neste mês você já gastou ${fmt(soFar)}, ${Math.round(((soFar - avg) / avg) * 100)}% acima da sua média de ${fmt(avg)}. Vale segurar as despesas variáveis.`,
          tags: ['warning', 'money_with_wings'],
          priority: 4,
        })
      }
      // por categoria (só despesas variáveis)
      const cats = new Set(exp.filter((t) => t.date.slice(0, 7) === month && t.expense_kind !== 'fixa').map((t) => t.category))
      for (const c of cats) {
        const catTotal = (m, upTo) => r2(exp.filter((t) => t.category === c && t.expense_kind !== 'fixa' && t.date.slice(0, 7) === m && (!upTo || t.date <= upTo)).reduce((a, t) => a + Number(t.amount), 0))
        const cAvg = r2(prev.reduce((a, m) => a + catTotal(m), 0) / prev.length)
        const now = catTotal(month, today)
        if (cAvg > 0 && now > cAvg * (1 + pct) && now - cAvg >= 50) {
          out.push({
            key: `categoria:${month}:${c}`,
            title: `Gasto alto em ${c}`,
            message: `${fmt(now)} neste mês, contra uma média de ${fmt(cAvg)}.`,
            tags: ['warning'],
            priority: 3,
          })
        }
      }
    }
  }

  // 3) Fatura de cartão perto do vencimento (ou atrasada)
  if (settings.alert_cards_on !== false) {
    const days = Number(settings.alert_card_days ?? 3)
    const groups = new Map()
    for (const t of exp) {
      if (!t.card_id || t.status !== 'pendente' || !t.invoice_month) continue
      const k = `${t.card_id}|${t.invoice_month}`
      const g = groups.get(k) ?? { card: t.card_id, invoice: t.invoice_month, due: t.due_date ?? t.date, total: 0 }
      g.total = r2(g.total + Number(t.amount))
      groups.set(k, g)
    }
    for (const g of groups.values()) {
      const left = diffDays(today, g.due)
      const name = cards.find((c) => c.id === g.card)?.name ?? 'cartão'
      if (left < 0) {
        out.push({ key: `cartao:${g.card}:${g.invoice}:atrasada`, title: `Fatura do ${name} atrasada`, message: `A fatura de ${fmt(g.total)} venceu em ${br(g.due)}. Se já pagou, marque como paga no app.`, tags: ['rotating_light', 'credit_card'], priority: 5 })
      } else if (left === 0) {
        out.push({ key: `cartao:${g.card}:${g.invoice}:hoje`, title: `Fatura do ${name} vence hoje`, message: `Valor: ${fmt(g.total)}.`, tags: ['credit_card', 'alarm_clock'], priority: 5 })
      } else if (left <= days) {
        out.push({ key: `cartao:${g.card}:${g.invoice}:aviso`, title: `Fatura do ${name} vence em ${left} ${left === 1 ? 'dia' : 'dias'}`, message: `Valor: ${fmt(g.total)}, vencimento em ${br(g.due)}.`, tags: ['credit_card'], priority: 4 })
      }
    }
  }
  return out
}

/** Remove os alertas já enviados e devolve o novo estado (guardando só os 2 últimos meses). */
export function filterNew(alerts, state, today) {
  const keep = [today.slice(0, 7), addMonths(today.slice(0, 7), -1)]
  const fresh = alerts.filter((a) => !state[a.key])
  const next = {}
  for (const [k, v] of Object.entries(state || {})) if (keep.some((m) => String(v).startsWith(m))) next[k] = v
  for (const a of fresh) next[a.key] = today
  return { fresh, state: next }
}

/** Envia uma notificação pelo ntfy (app grátis para celular). */
export async function sendNtfy(topic, alert, clickUrl) {
  const res = await fetch('https://ntfy.sh/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic, title: alert.title, message: alert.message, tags: alert.tags, priority: alert.priority, ...(clickUrl ? { click: clickUrl } : {}) }),
  })
  if (!res.ok) throw new Error(`ntfy respondeu ${res.status}`)
}

export async function fetchDollar() {
  try {
    const res = await fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL')
    if (!res.ok) return null
    const j = await res.json()
    const q = j.USDBRL
    return q ? { bid: Number(q.bid), pctChange: Number(q.pctChange), time: q.create_date } : null
  } catch {
    return null
  }
}
