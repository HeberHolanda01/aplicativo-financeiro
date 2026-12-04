import type { AppData } from '../types'
import { normalize } from './categories'
import { addMonths, daysInMonth, monthLabel, monthOf, todayISO } from './dates'
import { budgetUsage, categoryBreakdown, forecastEndOfMonth, inMonth, monthSummary } from './finance'
import { formatBRL, formatPercent } from './format'

export type InsightKind = 'alerta' | 'atencao' | 'dica' | 'positivo' | 'info'
export interface Insight {
  id: string
  kind: InsightKind
  title: string
  text: string
  /** Valor em R$ que pode ser economizado, quando aplicável */
  saving?: number
}

const r2 = (n: number) => Math.round(n * 100) / 100
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

/**
 * Análises calculadas só com os lançamentos reais. Sem dados suficientes, a análise simplesmente não aparece.
 * `month` é o mês analisado; os 3 meses anteriores servem de comparação.
 */
export function buildInsights(data: AppData, month: string, today = todayISO()): Insight[] {
  const out: Insight[] = []
  const txs = data.transactions
  const prevMonths = [1, 2, 3].map((i) => addMonths(month, -i))
  const monthsWithData = prevMonths.filter((m) => inMonth(txs, m).length > 0)
  const cur = monthSummary(txs, data.reserveMovements, month)
  const isCurrent = month === monthOf(today)

  // 1) Previsão de saldo e ritmo de gastos variáveis
  if (isCurrent) {
    const fc = forecastEndOfMonth(data.settings, txs, data.reserveMovements, month, data.goals, data.goalContributions)
    out.push({
      id: 'previsao',
      kind: fc.forecast < 0 ? 'alerta' : 'info',
      title: `Previsão de saldo no fim do mês: ${formatBRL(fc.forecast)}`,
      text: `Considera ${formatBRL(fc.pendingIncome)} a receber, ${formatBRL(fc.pendingExpenses)} em contas pendentes` +
        (fc.reserveToGo + fc.goalsToGo > 0 ? ` e ${formatBRL(fc.reserveToGo + fc.goalsToGo)} que ainda faltam guardar na reserva e nas metas.` : '.') +
        (fc.forecast < 0 ? ' Vale segurar os gastos variáveis até o fim do mês.' : ''),
    })
    const day = Number(today.slice(8, 10))
    const dim = daysInMonth(month)
    const variableSoFar = r2(inMonth(txs, month).filter((t) => t.type === 'expense' && t.expense_kind !== 'fixa' && t.date <= today).reduce((a, t) => a + t.amount, 0))
    const prevVariable = avg(monthsWithData.map((m) => monthSummary(txs, data.reserveMovements, m).variable))
    if (day >= 5 && day < dim && variableSoFar > 0 && prevVariable > 0) {
      const projected = r2((variableSoFar / day) * dim)
      if (projected > prevVariable * 1.15) {
        out.push({
          id: 'ritmo',
          kind: 'atencao',
          title: 'Gastos variáveis em ritmo acelerado',
          text: `Até hoje foram ${formatBRL(variableSoFar)}. Nesse ritmo o mês fecha em cerca de ${formatBRL(projected)}, acima da sua média de ${formatBRL(prevVariable)}.`,
        })
      }
    }
  }

  // 2) Despesas totais subiram em relação à média
  if (monthsWithData.length > 0) {
    const prevExp = avg(monthsWithData.map((m) => monthSummary(txs, data.reserveMovements, m).expenses))
    if (prevExp > 0 && cur.expenses > prevExp * 1.1 && cur.expenses - prevExp >= 30) {
      out.push({
        id: 'aumento',
        kind: 'alerta',
        title: `Despesas ${formatPercent((cur.expenses - prevExp) / prevExp)} acima da média`,
        text: `Em ${monthLabel(month, true).toLowerCase()} as despesas somam ${formatBRL(cur.expenses)}, contra uma média de ${formatBRL(prevExp)} nos meses anteriores.`,
      })
    } else if (prevExp > 0 && cur.expenses < prevExp * 0.9 && cur.expenses > 0) {
      out.push({
        id: 'reducao',
        kind: 'positivo',
        title: 'Você está gastando menos',
        text: `Despesas de ${formatBRL(cur.expenses)}, ${formatPercent((prevExp - cur.expenses) / prevExp)} abaixo da média de ${formatBRL(prevExp)}.`,
      })
    }
  }

  // 3) Categorias com gasto alto (acima da média) — e quanto dá para economizar
  if (monthsWithData.length > 0) {
    const now = categoryBreakdown(inMonth(txs, month).filter((t) => t.expense_kind !== 'fixa'), 'expense')
    let potential = 0
    for (const c of now) {
      const hist = avg(monthsWithData.map((m) => inMonth(txs, m).filter((t) => t.type === 'expense' && t.expense_kind !== 'fixa' && t.category === c.category).reduce((a, t) => a + t.amount, 0)))
      const extra = r2(c.total - hist)
      if (hist > 0 && c.total > hist * 1.25 && extra >= 20) {
        potential += extra
        out.push({
          id: `cat-${c.category}`,
          kind: 'atencao',
          title: `Gasto alto em ${c.category}`,
          text: `${formatBRL(c.total)} neste mês, ${formatPercent(extra / hist)} acima da sua média de ${formatBRL(hist)}. Voltando à média, sobram ${formatBRL(extra)}.`,
          saving: extra,
        })
      }
    }
    if (potential > 0) {
      out.push({
        id: 'potencial',
        kind: 'dica',
        title: `Você pode economizar até ${formatBRL(r2(potential))} por mês`,
        text: 'É a soma do que passou da sua média nas categorias acima. Mantendo esses gastos no nível habitual, esse valor pode ir para a reserva ou para as metas.',
        saving: r2(potential),
      })
    }
  }

  // 4) Categorias que pesam muito na renda
  if (cur.income > 0) {
    for (const c of categoryBreakdown(inMonth(txs, month), 'expense').slice(0, 3)) {
      const share = c.total / cur.income
      if (share >= 0.25 && !out.some((i) => i.id === `cat-${c.category}`)) {
        out.push({ id: `peso-${c.category}`, kind: 'info', title: `${c.category} consome ${formatPercent(share)} da renda`, text: `${formatBRL(c.total)} de ${formatBRL(cur.income)} recebidos no mês.` })
      }
    }
  }

  // 5) Orçamento: limites estourados e sugestão de ajuste
  const income = data.settings?.monthly_income ?? 0
  const usageNow = budgetUsage(data.budget, txs, data.reserveMovements, month, income, data.goalContributions)
  const usagePrev = monthsWithData.map((m) => budgetUsage(data.budget, txs, data.reserveMovements, m, income, data.goalContributions))
  for (const u of usageNow) {
    const overCount = (u.over ? 1 : 0) + usagePrev.filter((list) => list.find((x) => x.item.id === u.item.id)?.over).length
    if (u.over && overCount >= 2) {
      const spentAvg = avg([u.spent, ...usagePrev.map((l) => l.find((x) => x.item.id === u.item.id)?.spent ?? 0)])
      const slack = usageNow.filter((x) => x.item.source !== 'fixed' && x.item.source !== 'reserve' && x.item.id !== u.item.id && x.remaining > 0).sort((a, b) => b.remaining - a.remaining)[0]
      out.push({
        id: `orc-${u.item.id}`,
        kind: 'dica',
        title: `Ajuste sugerido no orçamento: ${u.item.name}`,
        text: `O limite de ${formatBRL(u.item.amount)} foi ultrapassado em ${overCount} dos últimos meses (média gasta: ${formatBRL(spentAvg)}). ` +
          (slack ? `Considere subir para ${formatBRL(Math.ceil(spentAvg / 10) * 10)} e reduzir "${slack.item.name}", que tem sobrado ${formatBRL(slack.remaining)}.` : `Considere subir o limite para ${formatBRL(Math.ceil(spentAvg / 10) * 10)} ou reduzir esses gastos.`),
      })
    } else if (u.over) {
      out.push({ id: `orc-${u.item.id}`, kind: 'alerta', title: `Limite de ${u.item.name} ultrapassado`, text: `${formatBRL(u.spent)} gastos para um limite de ${formatBRL(u.item.amount)}.` })
    }
  }

  // 6) Gastos que se repetem todo mês e ainda não estão como recorrentes
  const recurringNames = new Set(data.recurring.map((r) => normalize(r.name)))
  const seen = new Map<string, { name: string; months: Set<string>; total: number }>()
  for (const m of [month, ...prevMonths]) {
    for (const t of inMonth(txs, m)) {
      if (t.type !== 'expense' || t.recurring_id || t.purchase_id) continue
      const key = normalize(t.name)
      if (!key || recurringNames.has(key)) continue
      const e = seen.get(key) ?? { name: t.name, months: new Set(), total: 0 }
      e.months.add(m); e.total += t.amount
      seen.set(key, e)
    }
  }
  for (const [key, e] of seen) {
    if (e.months.size >= 3) {
      out.push({
        id: `rec-${key}`,
        kind: 'dica',
        title: `"${e.name}" aparece todo mês`,
        text: `Foi lançado em ${e.months.size} dos últimos 4 meses (média de ${formatBRL(e.total / e.months.size)}). Cadastre como recorrente para ele entrar sozinho e aparecer nas previsões.`,
      })
    }
  }

  // 7) Taxa de economia comparada com os meses anteriores
  if (cur.income > 0 && monthsWithData.length > 0) {
    const rate = cur.saved / cur.income
    const prevRates = monthsWithData.map((m) => monthSummary(txs, data.reserveMovements, m)).filter((s) => s.income > 0).map((s) => s.saved / s.income)
    if (prevRates.length) {
      const prevRate = avg(prevRates)
      const better = rate >= prevRate
      out.push({
        id: 'taxa',
        kind: better ? 'positivo' : 'atencao',
        title: `Você está guardando ${formatPercent(Math.max(0, rate))} da renda`,
        text: `Nos meses anteriores a média foi ${formatPercent(Math.max(0, prevRate))}. ${better ? 'Seu comportamento financeiro melhorou.' : 'Ficou abaixo do habitual neste mês.'}`,
      })
    }
  }

  // 8) Renda comprometida
  if (cur.income > 0 && cur.committed > 0.9) {
    out.push({ id: 'comprometida', kind: 'alerta', title: `${formatPercent(cur.committed)} da renda comprometida`, text: 'Quase toda a renda do mês já está destinada a despesas. Evite novas compras parceladas por enquanto.' })
  }

  const order: Record<InsightKind, number> = { alerta: 0, atencao: 1, dica: 2, info: 3, positivo: 4 }
  return out.sort((a, b) => order[a.kind] - order[b.kind])
}
