/** Serviços externos usados pelos alertas (funcionam no navegador e no servidor). */

export interface DollarQuote { bid: number; pctChange: number; time?: string }

/** Cotação pública do dólar (AwesomeAPI, sem chave). */
export async function fetchDollar(): Promise<DollarQuote | null> {
  try {
    const res = await fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL')
    if (!res.ok) return null
    const q = (await res.json())?.USDBRL
    return q ? { bid: Number(q.bid), pctChange: Number(q.pctChange), time: q.create_date } : null
  } catch {
    return null
  }
}

/** Envia uma notificação pelo ntfy (app gratuito para celular). */
export async function sendNtfy(topic: string, n: { title: string; message: string; priority?: number; tags?: string[] }, clickUrl?: string) {
  const res = await fetch('https://ntfy.sh/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic, title: n.title, message: n.message, priority: n.priority ?? 3, tags: n.tags ?? [], ...(clickUrl ? { click: clickUrl } : {}) }),
  })
  if (!res.ok) throw new Error(`ntfy respondeu ${res.status}`)
}

const TAGS: Record<string, string> = {
  vencimentos: 'calendar', orcamento: 'bar_chart', gastos: 'mag', saldo: 'moneybag', metas: 'dart', resumos: 'memo', sugestoes: 'bulb', investimentos: 'dollar',
}
export const tagFor = (category: string) => [TAGS[category] ?? 'bell']

/** Data e hora agora no fuso de Fortaleza. */
export function nowInBrazil(now = new Date()): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00'
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour') === '24' ? '00' : get('hour')}:${get('minute')}` }
}
