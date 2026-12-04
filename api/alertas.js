// Verificação diária da central de notificações (roda sozinha pela Vercel, todo dia por volta das 8h de Fortaleza).
// Variáveis necessárias na Vercel (Settings > Environment Variables):
//   SUPABASE_SERVICE_ROLE_KEY  chave secreta do Supabase ("secret" sb_secret_... ou a antiga "service_role").
//                              SECRETA: nunca use o prefixo VITE_ nela.
//   CRON_SECRET                uma senha longa qualquer (a Vercel usa para chamar esta função)
//   VITE_SUPABASE_URL          já existe (é a mesma URL do app)
import { PRIORITY_INFO, fetchDollar, generateNotifications, mergePrefs, nowInBrazil, sendNtfy, shouldPush, tagFor } from './_motor.js'

const MAX_PUSH_PER_RUN = 5

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ erro: 'Não autorizado' })
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return res.status(500).json({ erro: 'Faltam as variáveis VITE_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY' })

  // Chave nova (sb_secret_...) vai só no "apikey"; a antiga (service_role, começa com eyJ) também no Authorization.
  const headers = { apikey: key, 'Content-Type': 'application/json', ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}) }
  const api = async (path, init = {}) => {
    const r = await fetch(`${url}/rest/v1/${path}`, { ...init, headers: { ...headers, ...(init.headers || {}) } })
    if (!r.ok) throw new Error(`${path.split('?')[0]}: ${r.status} ${await r.text()}`)
    return r.status === 204 ? null : r.json()
  }

  const { date: today, time } = nowInBrazil()
  const since = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 7, 1)).toISOString().slice(0, 10)
  const appUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined
  const report = []

  try {
    const users = await api('settings?select=*')
    const dollar = users.some((u) => u.alert_dollar_on) ? await fetchDollar() : null
    for (const s of users) {
      const u = `user_id=eq.${s.user_id}`
      const [transactions, recurring, budget, reserveMovements, reserveGoals, goals, goalContributions, cards, purchases] = await Promise.all([
        api(`transactions?select=*&${u}&date=gte.${since}`), api(`recurring_rules?select=*&${u}`), api(`budget_items?select=*&${u}`),
        api(`reserve_movements?select=*&${u}`), api(`reserve_goals?select=*&${u}`), api(`goals?select=*&${u}`),
        api(`goal_contributions?select=*&${u}`), api(`credit_cards?select=*&${u}`), api(`card_purchases?select=*&${u}`),
      ])
      const prefs = mergePrefs(s.notif_prefs)
      const candidates = generateNotifications({
        data: { settings: s, transactions, recurring, budget, reserveMovements, reserveGoals, goals, goalContributions, cards, purchases },
        prefs, today, dollar,
        alerts: { dollarOn: s.alert_dollar_on, dollarBelow: s.alert_dollar_below, spendingOn: s.alert_spending_on, spendingPct: s.alert_spending_pct, cardsOn: s.alert_cards_on, cardDays: s.alert_card_days },
      })
      // Grava na central (as que já existem são ignoradas: nada se repete)
      const inserted = candidates.length
        ? await api('notifications?on_conflict=user_id,key', {
          method: 'POST',
          headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
          body: JSON.stringify(candidates.map((c) => ({ user_id: s.user_id, key: c.key, category: c.category, priority: c.priority, title: c.title, message: c.message, link: c.link ?? null, details: c.details ?? null }))),
        })
        : []
      // Envia para o celular as ainda não enviadas das últimas 24h, respeitando as preferências
      let sent = 0
      if (s.alert_topic) {
        const dayAgo = new Date(Date.now() - 86400000).toISOString()
        const pending = (await api(`notifications?select=*&${u}&pushed=eq.false&created_at=gte.${dayAgo}`))
          .filter((n) => shouldPush(n, prefs, time))
          .sort((a, b) => PRIORITY_INFO[a.priority].rank - PRIORITY_INFO[b.priority].rank)
          .slice(0, MAX_PUSH_PER_RUN)
        for (const n of pending) {
          try {
            await sendNtfy(s.alert_topic, { title: n.title, message: n.message, priority: PRIORITY_INFO[n.priority].ntfy, tags: tagFor(n.category) }, appUrl ? `${appUrl}${n.link ?? '/notificacoes'}` : undefined)
            await api(`notifications?id=eq.${n.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ pushed: true }) })
            sent++
          } catch (e) { report.push({ erro: String(e) }) }
        }
      }
      report.push({ usuario: String(s.user_id).slice(0, 8), novas: inserted.length, enviadas: sent })
    }
    return res.status(200).json({ ok: true, hoje: today, hora: time, dolar: dollar?.bid ?? null, resultado: report })
  } catch (e) {
    return res.status(500).json({ erro: String(e?.message ?? e) })
  }
}
