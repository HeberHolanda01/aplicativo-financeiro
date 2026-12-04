import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { addMonths, currentMonth } from '../lib/dates'
import { pendingRecurringTransactions } from '../lib/finance'
import { seedInitialData } from '../lib/seed'
import { store } from '../lib/store'
import { installmentTransactions } from '../lib/cards'
import type {
  AppData, BudgetItem, CardPurchase, CreditCard, Goal, GoalContribution, RecurringRule, ReserveGoal, ReserveMovement, Settings, TableName, Transaction,
} from '../types'

const EMPTY: AppData = { settings: null, transactions: [], recurring: [], budget: [], reserveMovements: [], reserveGoals: [], goals: [], goalContributions: [], cards: [], purchases: [] }

const num = <T extends object>(rows: T[], keys: (keyof T)[]): T[] =>
  rows.map((r) => { const c = { ...r }; for (const k of keys) (c[k] as unknown) = Number(c[k] ?? 0); return c })

interface DataApi {
  data: AppData
  /** true quando o SQL da etapa 2 ainda não foi rodado no Supabase */
  needsMigration: boolean
  loading: boolean
  error: string | null
  reload: () => Promise<void>
  create: <T>(table: TableName, row: Partial<T>) => Promise<T | undefined>
  update: <T>(table: TableName, id: string, patch: Partial<T>) => Promise<void>
  remove: (table: TableName, id: string) => Promise<void>
  /** Exclui uma movimentação; se veio de uma recorrência, aquele mês não é gerado de novo. */
  removeTransaction: (tx: Transaction) => Promise<void>
  /** Atualiza a regra e as próximas parcelas ainda pendentes. */
  updateRecurring: (rule: RecurringRule, patch: Partial<RecurringRule>) => Promise<void>
  /** Cria a compra no cartão e lança cada parcela no mês da fatura. */
  createPurchase: (purchase: Omit<CardPurchase, 'id'>) => Promise<void>
  removePurchase: (purchase: CardPurchase) => Promise<void>
  removeCard: (card: CreditCard) => Promise<void>
  /** Marca como pagas (ou pendentes) todas as despesas de uma fatura. */
  setInvoicePaid: (items: Transaction[], paid: boolean) => Promise<void>
  removeGoal: (goal: Goal) => Promise<void>
}

const Ctx = createContext<DataApi | null>(null)

/** Tabelas da etapa 2: se ainda não existirem no banco, o app continua funcionando sem elas. */
async function optional<T>(table: TableName, missing: { value: boolean }): Promise<T[]> {
  try { return await store.list<T>(table) } catch { missing.value = true; return [] }
}

async function loadAll(): Promise<AppData & { missing: boolean }> {
  const missing = { value: false }
  const [goals, goalContributions, cards, purchases] = await Promise.all([
    optional<Goal>('goals', missing),
    optional<GoalContribution>('goal_contributions', missing),
    optional<CreditCard>('credit_cards', missing),
    optional<CardPurchase>('card_purchases', missing),
  ])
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
    goals: num(goals, ['target', 'monthly_contribution', 'initial_amount']),
    goalContributions: num(goalContributions, ['amount']).sort((a, b) => (a.date < b.date ? 1 : -1)),
    cards: num(cards, ['limit_total', 'closing_day', 'due_day']),
    purchases: num(purchases, ['total_amount', 'installments']).sort((a, b) => (a.purchase_date < b.purchase_date ? 1 : -1)),
    missing: missing.value,
  }
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [needsMigration, setNeedsMigration] = useState(false)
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
      const { missing: m, ...rest } = d
      setNeedsMigration(m)
      setData(rest)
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
      data, needsMigration, loading, error, reload,
      create: async <T,>(table: TableName, row: Partial<T>) => {
        let created: T | undefined
        await run(async () => { [created] = await store.insert<T>(table, [row]) })
        return created
      },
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
      createPurchase: (purchase) => run(async () => {
        const card = data.cards.find((c) => c.id === purchase.card_id)
        if (!card) throw new Error('Cartão não encontrado')
        const [created] = await store.insert<CardPurchase>('card_purchases', [purchase])
        await store.insert<Transaction>('transactions', installmentTransactions({ ...purchase, ...created, total_amount: purchase.total_amount, installments: purchase.installments }, card))
      }),
      removePurchase: (purchase) => run(async () => {
        for (const t of data.transactions.filter((x) => x.purchase_id === purchase.id)) await store.remove('transactions', t.id)
        await store.remove('card_purchases', purchase.id)
      }),
      removeCard: (card) => run(async () => {
        for (const t of data.transactions.filter((x) => x.card_id === card.id)) await store.remove('transactions', t.id)
        for (const p of data.purchases.filter((x) => x.card_id === card.id)) await store.remove('card_purchases', p.id)
        await store.remove('credit_cards', card.id)
      }),
      setInvoicePaid: (items, paid) => run(async () => {
        for (const t of items) if ((t.status === 'paga') !== paid) await store.update<Transaction>('transactions', t.id, { status: paid ? 'paga' : 'pendente' })
      }),
      removeGoal: (goal) => run(async () => {
        for (const c of data.goalContributions.filter((x) => x.goal_id === goal.id)) await store.remove('goal_contributions', c.id)
        await store.remove('goals', goal.id)
      }),
    }
  }, [data, needsMigration, loading, error, reload])

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useData() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useData fora do DataProvider')
  return v
}
