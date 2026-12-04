// Verificação diária dos alertas (roda sozinha pela Vercel, todo dia por volta das 8h de Fortaleza).
// Variáveis necessárias na Vercel (Settings > Environment Variables):
//   SUPABASE_SERVICE_ROLE_KEY  chave secreta do Supabase ("secret" sb_secret_... ou a antiga "service_role").
//                              SECRETA: nunca use o prefixo VITE_ nela.
//   CRON_SECRET                uma senha qualquer, longa (a Vercel usa para chamar esta função)
//   VITE_SUPABASE_URL          já existe (é a mesma URL do app)
import { buildAlerts, fetchDollar, filterNew, sendNtfy, todayInBrazil } from './_alertas-core.js'

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ erro: 'Não autorizado' })
  }
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return res.status(500).json({ erro: 'Faltam as variáveis VITE_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY' })

  // Chave nova (sb_secret_...) vai só no "apikey"; a antiga (service_role, começa com eyJ) também no Authorization.
  const headers = { apikey: key, 'Content-Type': 'application/json', ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}) }
  const get = async (path) => {
    const r = await fetch(`${url}/rest/v1/${path}`, { headers })
    if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`)
    return r.json()
  }

  const today = todayInBrazil()
  const since = `${today.slice(0, 4)}-${today.slice(5, 7)}-01`
  const sinceDate = new Date(Date.UTC(+since.slice(0, 4), +since.slice(5, 7) - 5, 1)).toISOString().slice(0, 10)
  const appUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined

  const report = []
  try {
    const users = await get('settings?select=*&alert_topic=not.is.null')
    const dollar = users.some((u) => u.alert_dollar_on) ? await fetchDollar() : null
    for (const s of users) {
      if (!s.alert_topic) continue
      const [transactions, cards] = await Promise.all([
        get(`transactions?select=type,amount,category,date,due_date,status,expense_kind,card_id,invoice_month&user_id=eq.${s.user_id}&date=gte.${sinceDate}`),
        get(`credit_cards?select=id,name&user_id=eq.${s.user_id}`),
      ])
      const alerts = buildAlerts({ settings: s, transactions, cards, dollar, today })
      const { fresh, state } = filterNew(alerts, s.alert_state ?? {}, today)
      let sent = 0
      for (const a of fresh) {
        try { await sendNtfy(s.alert_topic, a, appUrl); sent++ } catch (e) { report.push({ erro: String(e) }) }
      }
      await fetch(`${url}/rest/v1/settings?id=eq.${s.id}`, { method: 'PATCH', headers, body: JSON.stringify({ alert_state: state }) })
      report.push({ usuario: s.user_id.slice(0, 8), alertas: alerts.length, enviados: sent })
    }
    return res.status(200).json({ ok: true, hoje: today, dolar: dollar?.bid ?? null, resultado: report })
  } catch (e) {
    return res.status(500).json({ erro: String(e?.message ?? e) })
  }
}
