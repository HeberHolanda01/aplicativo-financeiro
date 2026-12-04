import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { showBrowserNotification } from '../lib/notifications/browser'
import { generateNotifications } from '../lib/notifications/engine'
import { mergePrefs, shouldPush } from '../lib/notifications/prefs'
import { fetchDollar, nowInBrazil, sendNtfy, tagFor, type DollarQuote } from '../lib/notifications/services'
import { PRIORITY_INFO, type AppNotification, type NotifPrefs } from '../lib/notifications/types'
import { store } from '../lib/store'
import { isDemo } from '../lib/supabase'
import type { Settings } from '../types'
import { useData } from './DataContext'

interface Api {
  list: AppNotification[]
  unread: number
  available: boolean
  prefs: NotifPrefs
  dollar: DollarQuote | null | undefined
  markRead: (n: AppNotification, read?: boolean) => Promise<void>
  markAllRead: () => Promise<void>
  remove: (n: AppNotification) => Promise<void>
  savePrefs: (patch: Partial<Settings> & { notif_prefs?: NotifPrefs }) => Promise<void>
}

const Ctx = createContext<Api | null>(null)
const MAX_PUSH_NOW = 3

export async function loadDollar(): Promise<DollarQuote | null> {
  try {
    const r = await fetch('/api/dolar')
    if (r.ok && r.headers.get('content-type')?.includes('json')) return await r.json()
  } catch { /* segue para a fonte direta */ }
  return fetchDollar()
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { data, update } = useData()
  const [list, setList] = useState<AppNotification[]>([])
  const [available, setAvailable] = useState(true)
  const [dollar, setDollar] = useState<DollarQuote | null | undefined>(undefined)
  const running = useRef(false)
  const st = data.settings
  const prefs = useMemo(() => mergePrefs(st?.notif_prefs), [st?.notif_prefs])

  const load = useCallback(async () => {
    try {
      const rows = await store.list<AppNotification>('notifications')
      // Mais recentes primeiro; no mesmo momento, as mais importantes primeiro
      setList(rows.sort((a, b) => b.created_at.slice(0, 16).localeCompare(a.created_at.slice(0, 16)) || PRIORITY_INFO[a.priority].rank - PRIORITY_INFO[b.priority].rank))
      setAvailable(true)
      return rows
    } catch {
      setAvailable(false)
      return null
    }
  }, [])

  useEffect(() => {
    if (st?.alert_dollar_on) loadDollar().then(setDollar)
  }, [st?.alert_dollar_on])

  // Sempre que os dados mudam, o motor procura situações novas (sem repetir as que já existem).
  useEffect(() => {
    if (!st || running.current) return
    running.current = true
    const t = setTimeout(async () => {
      try {
        const existing = await load()
        if (!existing) return
        const { date, time } = nowInBrazil()
        const known = new Set(existing.map((n) => n.key))
        const fresh = generateNotifications({
          data, prefs, today: date, dollar,
          alerts: { dollarOn: st.alert_dollar_on, dollarBelow: st.alert_dollar_below, spendingOn: st.alert_spending_on, spendingPct: st.alert_spending_pct, cardsOn: st.alert_cards_on, cardDays: st.alert_card_days },
        }).filter((c) => !known.has(c.key))
        if (!fresh.length) return
        const inserted = await store.insert<AppNotification>('notifications', fresh.map((c) => ({ ...c, link: c.link ?? null, details: c.details ?? null, pushed: false })) as Partial<AppNotification>[])
        const toPush = inserted.filter((n) => shouldPush(n, prefs, time)).sort((a, b) => PRIORITY_INFO[a.priority].rank - PRIORITY_INFO[b.priority].rank).slice(0, MAX_PUSH_NOW)
        for (const n of toPush) {
          if (prefs.browser) await showBrowserNotification(n.title, n.message, n.link ?? '/notificacoes', n.priority === 'urgente')
          if (st.alert_topic) {
            try {
              await sendNtfy(st.alert_topic, { title: n.title, message: n.message, priority: PRIORITY_INFO[n.priority].ntfy, tags: tagFor(n.category) }, `${window.location.origin}${n.link ?? '/notificacoes'}`)
              await store.update<AppNotification>('notifications', n.id, { pushed: true })
            } catch { /* sem internet: a verificação diária tenta de novo */ }
          }
        }
        await load()
      } finally {
        running.current = false
      }
    }, 600)
    return () => { clearTimeout(t); running.current = false }
  }, [data, prefs, dollar, st, load])

  const api = useMemo<Api>(() => ({
    list,
    unread: list.filter((n) => !n.read_at).length,
    available: available || isDemo,
    prefs,
    dollar,
    markRead: async (n, read = true) => {
      await store.update<AppNotification>('notifications', n.id, { read_at: read ? new Date().toISOString() : null })
      await load()
    },
    markAllRead: async () => {
      const now = new Date().toISOString()
      for (const n of list.filter((x) => !x.read_at)) await store.update<AppNotification>('notifications', n.id, { read_at: now })
      await load()
    },
    remove: async (n) => { await store.remove('notifications', n.id); await load() },
    savePrefs: async (patch) => { if (st) await update<Settings>('settings', st.id, patch as Partial<Settings>) },
  }), [list, available, prefs, dollar, load, st, update])

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useNotifications() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useNotifications fora do NotificationsProvider')
  return v
}
