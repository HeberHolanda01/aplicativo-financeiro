export type TxType = 'income' | 'expense'
export type TxStatus = 'paga' | 'pendente'
export type ExpenseKind = 'fixa' | 'variavel'

export interface Settings {
  id: string
  monthly_income: number
  reserve_monthly: number
  opening_balance: number
  alert_days: number
}

export interface Transaction {
  id: string
  type: TxType
  name: string
  amount: number
  category: string
  date: string // AAAA-MM-DD
  due_date: string | null
  payment_method: string | null
  description: string | null
  expense_kind: ExpenseKind | null
  status: TxStatus
  recurring_id: string | null
  recurring_month: string | null
  created_at?: string
}

export interface RecurringRule {
  id: string
  type: TxType
  name: string
  amount: number
  category: string
  day_of_month: number
  start_month: string // AAAA-MM
  end_month: string | null
  payment_method: string | null
  active: boolean
  skipped_months: string[]
}

export type BudgetSource = 'fixed' | 'reserve' | 'categories' | 'other'

export interface BudgetItem {
  id: string
  name: string
  amount: number
  source: BudgetSource
  categories: string[]
  sort: number
}

export interface ReserveMovement {
  id: string
  kind: 'deposito' | 'retirada'
  amount: number
  date: string
  note: string | null
}

export interface ReserveGoal {
  id: string
  target: number
  sort: number
}

export interface AppData {
  settings: Settings | null
  transactions: Transaction[]
  recurring: RecurringRule[]
  budget: BudgetItem[]
  reserveMovements: ReserveMovement[]
  reserveGoals: ReserveGoal[]
}

export type TableName =
  | 'settings'
  | 'transactions'
  | 'recurring_rules'
  | 'budget_items'
  | 'reserve_movements'
  | 'reserve_goals'
