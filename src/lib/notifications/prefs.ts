import type { NotifCategory, NotifPrefs, NotificationCandidate } from './types'

const ALL: NotifCategory[] = ['vencimentos', 'orcamento', 'gastos', 'saldo', 'metas', 'resumos', 'sugestoes', 'investimentos']
const on = () => Object.fromEntries(ALL.map((c) => [c, true])) as Record<NotifCategory, boolean>

export const DEFAULT_PREFS: NotifPrefs = {
  categories: on(),
  push: { ...on(), sugestoes: false },
  frequency: 'importantes',
  quietStart: '22:00',
  quietEnd: '08:00',
  urgentInQuiet: true,
  browser: false,
  weeklyDay: 1,
  budgetWarnPct: 80,
}

export function mergePrefs(raw: unknown): NotifPrefs {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Partial<NotifPrefs>
  return {
    ...DEFAULT_PREFS,
    ...p,
    categories: { ...DEFAULT_PREFS.categories, ...(p.categories ?? {}) },
    push: { ...DEFAULT_PREFS.push, ...(p.push ?? {}) },
  }
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

/** Está dentro do horário silencioso? Funciona também quando atravessa a meia-noite (22:00 → 08:00). */
export function inQuietHours(prefs: NotifPrefs, hhmm: string): boolean {
  const s = toMin(prefs.quietStart), e = toMin(prefs.quietEnd), n = toMin(hhmm)
  if (s === e) return false
  return s < e ? n >= s && n < e : n >= s || n < e
}

/** Decide se uma notificação vai para o celular/navegador agora. Ela sempre fica registrada na central. */
export function shouldPush(n: Pick<NotificationCandidate, 'category' | 'priority'>, prefs: NotifPrefs, hhmm: string): boolean {
  if (!prefs.push[n.category]) return false
  if (prefs.frequency === 'importantes' && (n.priority === 'normal' || n.priority === 'baixa') && n.category !== 'resumos') return false
  if (prefs.frequency === 'essencial' && n.priority !== 'urgente' && n.category !== 'resumos') return false
  if (inQuietHours(prefs, hhmm) && !(n.priority === 'urgente' && prefs.urgentInQuiet)) return false
  return true
}
