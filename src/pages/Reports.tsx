import { useMemo, useState } from 'react'
import { CategoryBars, MonthlyBars, StackedBars, TrendArea, useChartColors } from '../components/charts'
import { PageHeader } from '../components/ui'
import { PdfExportButton } from '../components/PdfExport'
import { useData } from '../context/DataContext'
import { categoriesFor } from '../lib/categories'
import { addMonths, currentMonth, monthLabel, monthOf, monthsBetween } from '../lib/dates'
import { balanceEvolution, categoryBreakdown, monthlySeries, monthSummary, reserveEvolution } from '../lib/finance'
import { formatBRL, formatPercent } from '../lib/format'
import type { AppData } from '../types'

type Period = '3' | '6' | '12' | 'ano' | 'custom'

export default function Reports() {
  const { data } = useData()
  const c = useChartColors()
  const now = currentMonth()
  const [period, setPeriod] = useState<Period>('6')
  const [from, setFrom] = useState(addMonths(now, -5))
  const [to, setTo] = useState(now)
  const [category, setCategory] = useState('')
  const [type, setType] = useState<'' | 'income' | 'expense'>('')

  const [start, end] = period === 'custom' ? [from <= to ? from : to, from <= to ? to : from]
    : period === 'ano' ? [`${now.slice(0, 4)}-01`, now]
      : [addMonths(now, -(Number(period) - 1)), now]
  const months = monthsBetween(start, end)

  // Filtros por categoria e tipo valem para as movimentações.
  const filtered: AppData = useMemo(() => ({
    ...data,
    transactions: data.transactions.filter((t) => (!category || t.category === category) && (!type || t.type === type)),
  }), [data, category, type])

  const series = monthlySeries(filtered, months)
  const periodTx = filtered.transactions.filter((t) => monthOf(t.date) >= start && monthOf(t.date) <= end)
  const income = periodTx.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0)
  const expenses = periodTx.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0)
  const fixed = periodTx.filter((t) => t.type === 'expense' && t.expense_kind === 'fixa').reduce((a, t) => a + t.amount, 0)
  const byCategory = categoryBreakdown(periodTx, 'expense')
  const byIncome = categoryBreakdown(periodTx, 'income')

  // Total economizado no ano (sempre sem filtros, do ano atual)
  const yearMonths = monthsBetween(`${now.slice(0, 4)}-01`, now)
  const savedYear = yearMonths.reduce((a, m) => a + monthSummary(data.transactions, data.reserveMovements, m).saved, 0)

  const allCategories = [...new Set([...categoriesFor('expense'), ...categoriesFor('income')])]

  return (
    <>
      <PageHeader title="Relatórios" subtitle="Tudo calculado automaticamente a partir dos seus lançamentos." actions={<PdfExportButton />} />

      <div className="card mb-5 flex flex-wrap items-end gap-3 p-3">
        <label className="space-y-1 text-xs text-navy-500">
          <span>Período</span>
          <select className="field" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
            <option value="3">Últimos 3 meses</option>
            <option value="6">Últimos 6 meses</option>
            <option value="12">Últimos 12 meses</option>
            <option value="ano">Este ano</option>
            <option value="custom">Personalizado</option>
          </select>
        </label>
        {period === 'custom' && <>
          <label className="space-y-1 text-xs text-navy-500"><span>De</span><input type="month" className="field" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="space-y-1 text-xs text-navy-500"><span>Até</span><input type="month" className="field" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        </>}
        <label className="space-y-1 text-xs text-navy-500">
          <span>Tipo</span>
          <select className="field" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
            <option value="">Receitas e despesas</option>
            <option value="income">Só receitas</option>
            <option value="expense">Só despesas</option>
          </select>
        </label>
        <label className="space-y-1 text-xs text-navy-500">
          <span>Categoria</span>
          <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Todas</option>
            {allCategories.map((x) => <option key={x}>{x}</option>)}
          </select>
        </label>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Receitas no período" value={formatBRL(income)} cls="text-income dark:text-income-dark" />
        <Kpi label="Despesas no período" value={formatBRL(expenses)} cls="text-expense dark:text-expense-dark" />
        <Kpi label="Saldo do período" value={formatBRL(income - expenses)} />
        <Kpi label="Renda comprometida" value={formatPercent(income ? expenses / income : 0)} hint={`Fixas: ${formatPercent(income ? fixed / income : 0)} da renda`} />
        <Kpi label={`Economizado em ${now.slice(0, 4)}`} value={formatBRL(savedYear)} cls="text-saving dark:text-saving-dark" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Receitas e despesas por mês">
          <MonthlyBars data={series} series={[
            ...(type !== 'expense' ? [{ key: 'receitas', name: 'Receitas', color: c.income }] : []),
            ...(type !== 'income' ? [{ key: 'despesas', name: 'Despesas', color: c.expense }] : []),
          ]} />
        </Panel>
        <Panel title="Despesas por categoria">
          {byCategory.length ? <CategoryBars data={byCategory.slice(0, 10)} color={c.expense} /> : <NoData />}
        </Panel>
        <Panel title="Evolução do saldo (fim de cada mês)">
          <TrendArea data={balanceEvolution(data, months)} dataKey="saldo" name="Saldo" color={c.gold} />
        </Panel>
        <Panel title="Evolução da reserva">
          <TrendArea data={reserveEvolution(data.reserveMovements, months)} dataKey="total" name="Reserva" color={c.saving} />
        </Panel>
        <Panel title="Gastos fixos × variáveis">
          <StackedBars data={series} series={[{ key: 'fixas', name: 'Fixas', color: c.fixed }, { key: 'variaveis', name: 'Variáveis', color: c.variable }]} />
        </Panel>
        <Panel title="Receitas por fonte">
          {byIncome.length ? <CategoryBars data={byIncome} color={c.income} /> : <NoData />}
        </Panel>
      </div>

      <div className="card mt-5 overflow-x-auto">
        <h2 className="px-4 pt-4 font-semibold">Comparação entre meses</h2>
        <table className="mt-3 w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs text-navy-400">
            <tr className="border-b border-navy-100 dark:border-navy-800">
              <th className="px-4 py-2 font-medium">Mês</th>
              <th className="px-4 py-2 text-right font-medium">Receitas</th>
              <th className="px-4 py-2 text-right font-medium">Despesas</th>
              <th className="px-4 py-2 text-right font-medium">Fixas</th>
              <th className="px-4 py-2 text-right font-medium">Variáveis</th>
              <th className="px-4 py-2 text-right font-medium">Saldo</th>
              <th className="px-4 py-2 text-right font-medium">Comprometido</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {[...series].reverse().map((r) => (
              <tr key={r.month} className="border-b border-navy-50 last:border-0 dark:border-navy-800/60">
                <td className="px-4 py-2">{monthLabel(r.month, true)}</td>
                <td className="px-4 py-2 text-right text-income dark:text-income-dark">{formatBRL(r.receitas)}</td>
                <td className="px-4 py-2 text-right text-expense dark:text-expense-dark">{formatBRL(r.despesas)}</td>
                <td className="px-4 py-2 text-right">{formatBRL(r.fixas)}</td>
                <td className="px-4 py-2 text-right">{formatBRL(r.variaveis)}</td>
                <td className={`px-4 py-2 text-right font-medium ${r.saldo < 0 ? 'text-expense dark:text-expense-dark' : ''}`}>{formatBRL(r.saldo)}</td>
                <td className="px-4 py-2 text-right">{formatPercent(r.comprometido)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function Kpi({ label, value, cls = '', hint }: { label: string; value: string; cls?: string; hint?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-navy-400">{label}</div>
      <div className={`mt-1 text-lg font-semibold tabular-nums sm:text-xl ${cls}`}>{value}</div>
      {hint && <div className="text-xs text-navy-400">{hint}</div>}
    </div>
  )
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="card p-5"><h2 className="mb-3 font-semibold">{title}</h2>{children}</div>
}

function NoData() {
  return <p className="py-12 text-center text-sm text-navy-400">Sem dados no período.</p>
}
