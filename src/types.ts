export type TxType = 'income' | 'expense'
export type TxStatus = 'paga' | 'pendente'
export type ExpenseKind = 'fixa' | 'variavel'

export interface Settings {
  id: string
  monthly_income: number
  reserve_monthly: number
  opening_balance: number
  alert_days: number
  /** Alertas no celular (ntfy) — colunas criadas pelo migracao-alertas.sql */
  alert_topic?: string | null
  alert_dollar_on?: boolean
  alert_dollar_below?: number | null
  alert_spending_on?: boolean
  alert_spending_pct?: number
  alert_cards_on?: boolean
  alert_card_days?: number
  notif_prefs?: unknown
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
  /** Etapa 2: parcelas de cartão */
  card_id?: string | null
  purchase_id?: string | null
  installment?: number | null
  installments?: number | null
  invoice_month?: string | null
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

export type BudgetSource = 'fixed' | 'reserve' | 'categories' | 'other' | 'goals'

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

export interface Goal {
  id: string
  name: string
  target: number
  deadline: string | null
  monthly_contribution: number
  /** Valor já guardado antes de usar o app (não mexe no saldo) */
  initial_amount: number
  icon: string
  archived: boolean
  created_at?: string
}

export interface GoalContribution {
  id: string
  goal_id: string
  kind: 'deposito' | 'retirada'
  amount: number
  date: string
  note: string | null
}

export interface CreditCard {
  id: string
  name: string
  limit_total: number
  closing_day: number
  due_day: number
  color: string
}

export interface CardPurchase {
  id: string
  card_id: string
  name: string
  total_amount: number
  installments: number
  purchase_date: string
  category: string
  description: string | null
}

export interface AppData {
  settings: Settings | null
  transactions: Transaction[]
  recurring: RecurringRule[]
  budget: BudgetItem[]
  reserveMovements: ReserveMovement[]
  reserveGoals: ReserveGoal[]
  goals: Goal[]
  goalContributions: GoalContribution[]
  cards: CreditCard[]
  purchases: CardPurchase[]
}

export type TableName =
  | 'settings'
  | 'transactions'
  | 'recurring_rules'
  | 'budget_items'
  | 'reserve_movements'
  | 'reserve_goals'
  | 'goals'
  | 'goal_contributions'
  | 'credit_cards'
  | 'card_purchases'
  | 'notifications'
