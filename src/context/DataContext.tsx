import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { addMonths, currentMonth } from '../lib/dates'
import { pendingRecurringTransactions } from '../lib/finance'
import { seedInitialData } from '../lib/seed'
import { store } from '../lib/store'
import type {
  AppData, BudgetItem, RecurringRule, ReserveGoal, ReserveMovement, Settings, TableName, Transaction,
} from '../types'

const EMPTY: AppData = { settings: null, transactions: [], recurring: [], budget: [], reserveMovements: [], reserveGoals: [] }

const num = <T extends object>(rows: T[], keys: (keyof T)[]): T[] =>
  rows.map((r) => { const c = { ...r }; for (const k of keys) (c[k] as unknown) = Number(c[k] ?? 0); return c })

interface DataApi {
  data: AppData
  loading: boolean
  error: string | null
  reload: () => Promise<void>
  create: <T>(table: TableName, row: Partial<T>) => Promise<void>
  update: <T>(table: TableName, id: string, patch: Partial<T>) => Promise<void>
  remove: (table: TableName, id: string) => Promise<void>
  /** Exclui uma movimentação; se veio de uma recorrência, aquele mês não é gerado de novo. */
  removeTransaction: (tx: Transaction) => Promise<void>
  /** Atualiza a regra e as próximas parcelas ainda pendentes. */
  updateRecurring: (rule: RecurringRule, patch: Partial<RecurringRule>) => Promise<void>
}

const Ctx = createContext<DataApi | null>(null)

async function loadAll(): Promise<AppData> {
  const [settings, transactions, recurring, budget, reserveMovements, reserveGoals] = await Promise.all([
    store.list<Settings>('settings'),
    store.list<Transaction>('transactions'),
    store.list<RecurringRule>('recurring_rules'),
    store.list<BudgetItem>('budget_items'),
    store.list<ReserveMovement>('reserve_movements'),
    store.list<ReserveGoal>('reserve_goals'),
  ])
  return {
    settings: settings[0] ? num([settings[0]], ['monthly_income', 'reserve_monthly', 'opening_balance', 'alert_days'])[0] : null,
    transactions: num(transactions, ['amount']).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    recurring: num(recurring, ['amount']),
    budget: num(budget, ['amount']),
    reserveMovements: num(reserveMovements, ['amount']).sort((a, b) => (a.date < b.date ? 1 : -1)),
    reserveGoals: num(reserveGoals, ['target']),
  }
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      let d = await loadAll()
      if (!d.settings) {
        await seedInitialData()
        d = await loadAll()
      }
      // Lança automaticamente as recorrências do mês atual e do próximo.
      const missing = pendingRecurringTransactions(d.recurring, d.transactions, addMonths(currentMonth(), 1))
      if (missing.length) {
        await store.insert<Transaction>('transactions', missing)
        d = await loadAll()
      }
      setData(d)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { reload() }, [reload])

  const api = useMemo<DataApi>(() => {
    const run = async (fn: () => Promise<unknown>) => {
      try { await fn() } catch (e) { setError(e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)); throw e }
      await reload()
    }
    return {
      data, loading, error, reload,
      create: (table, row) => run(() => store.insert(table, [row])),
      update: (table, id, patch) => run(() => store.update(table, id, patch)),
      remove: (table, id) => run(() => store.remove(table, id)),
      removeTransaction: (tx) => run(async () => {
        if (tx.recurring_id && tx.recurring_month) {
          const rule = data.recurring.find((r) => r.id === tx.recurring_id)
          if (rule) await store.update<RecurringRule>('recurring_rules', rule.id, { skipped_months: [...(rule.skipped_months ?? []), tx.recurring_month] })
        }
        await store.remove('transactions', tx.id)
      }),
      updateRecurring: (rule, patch) => run(async () => {
        await store.update<RecurringRule>('recurring_rules', rule.id, patch)
        const fromMonth = currentMonth()
        const future = data.transactions.filter((t) => t.recurring_id === rule.id && t.status === 'pendente' && (t.recurring_month ?? '') >= fromMonth)
        const merged = { ...rule, ...patch }
        for (const t of future) {
          if (!merged.active) { await store.remove('transactions', t.id); continue }
          await store.update<Transaction>('transactions', t.id, {
            name: merged.name, amount: merged.amount, category: merged.category, payment_method: merged.payment_method,
          })
        }
      }),
    }
  }, [data, loading, error, reload])

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useData() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useData fora do DataProvider')
  return v
}
