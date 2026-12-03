import type { BudgetItem, RecurringRule, ReserveGoal, Settings } from '../types'
import { currentMonth } from './dates'
import { store } from './store'

/** Planejamento inicial da Maria, criado automaticamente no primeiro acesso. Tudo é editável depois. */
export async function seedInitialData() {
  const month = currentMonth()
  await store.insert<Settings>('settings', [{ monthly_income: 1300, reserve_monthly: 300, opening_balance: 0, alert_days: 5 }])
  await store.insert<RecurringRule>('recurring_rules', [
    { type: 'income', name: 'Salário', amount: 1300, category: 'Salário', day_of_month: 5, start_month: month, end_month: null, payment_method: 'Transferência', active: true, skipped_months: [] },
    { type: 'expense', name: 'Academia', amount: 100, category: 'Academia', day_of_month: 10, start_month: month, end_month: null, payment_method: 'Pix', active: true, skipped_months: [] },
    { type: 'expense', name: 'Plano de saúde', amount: 320, category: 'Saúde', day_of_month: 10, start_month: month, end_month: null, payment_method: 'Boleto', active: true, skipped_months: [] },
    { type: 'expense', name: 'Celular', amount: 200, category: 'Telefone e internet', day_of_month: 10, start_month: month, end_month: null, payment_method: 'Débito automático', active: true, skipped_months: [] },
  ])
  await store.insert<BudgetItem>('budget_items', [
    { name: 'Despesas fixas', amount: 620, source: 'fixed', categories: [], sort: 1 },
    { name: 'Reserva de emergência', amount: 300, source: 'reserve', categories: [], sort: 2 },
    { name: 'Objetivos pessoais', amount: 150, source: 'categories', categories: ['Objetivos', 'Educação'], sort: 3 },
    { name: 'Lazer', amount: 130, source: 'categories', categories: ['Lazer', 'Restaurantes', 'Assinaturas'], sort: 4 },
    { name: 'Dinheiro livre', amount: 100, source: 'other', categories: [], sort: 5 },
  ])
  await store.insert<ReserveGoal>('reserve_goals', [
    { target: 1000, sort: 1 }, { target: 2000, sort: 2 }, { target: 3000, sort: 3 },
  ])
}
