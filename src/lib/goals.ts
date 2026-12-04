import type { Goal, GoalContribution } from '../types'
import { addMonths, diffDays, monthOf, todayISO } from './dates'
import { netMovements } from './finance'

export interface GoalStatus {
  goal: Goal
  saved: number
  missing: number
  pct: number
  reached: boolean
  /** Mês previsto para concluir, no ritmo da contribuição mensal planejada */
  eta: string | null
  monthsLeft: number | null
  /** Quanto precisaria guardar por mês para cumprir o prazo */
  neededMonthly: number | null
  onTrack: boolean | null
  lastContribution: string | null
}

export function goalStatus(goal: Goal, contribs: GoalContribution[], today = todayISO()): GoalStatus {
  const mine = contribs.filter((c) => c.goal_id === goal.id)
  const saved = Math.round((Number(goal.initial_amount ?? 0) + netMovements(mine)) * 100) / 100
  const missing = Math.max(0, Math.round((goal.target - saved) * 100) / 100)
  const reached = missing === 0
  const thisMonth = monthOf(today)
  const monthsLeft = reached ? 0 : goal.monthly_contribution > 0 ? Math.ceil(missing / goal.monthly_contribution) : null
  const eta = monthsLeft ? addMonths(thisMonth, monthsLeft - 1) : null
  let neededMonthly: number | null = null
  let onTrack: boolean | null = null
  if (goal.deadline && !reached) {
    const monthsToDeadline = Math.max(1, (Number(goal.deadline.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(goal.deadline.slice(5, 7)) - Number(today.slice(5, 7)) + 1)
    neededMonthly = diffDays(today, goal.deadline) < 0 ? missing : Math.ceil((missing / monthsToDeadline) * 100) / 100
    onTrack = eta !== null && eta <= monthOf(goal.deadline)
  }
  const last = [...mine].sort((a, b) => (a.date < b.date ? 1 : -1))[0]
  return { goal, saved, missing, pct: goal.target > 0 ? Math.min(1, saved / goal.target) : 0, reached, eta, monthsLeft, neededMonthly, onTrack, lastContribution: last?.date ?? null }
}
