import {
  AlertTriangle, ArrowDownCircle, ArrowDownRight, ArrowUpCircle, ArrowUpRight, BellRing, PiggyBank, Plus, Sparkles, TrendingUp,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CategoryBars, MonthlyBars, useChartColors } from '../components/charts'
import { LogoMark } from '../components/Logo'
import { MonthPicker } from '../components/MonthPicker'
import { TransactionForm } from '../components/TransactionForm'
import { Badge, Button, Modal, StatCard } from '../components/ui'
import { useData } from '../context/DataContext'
import { useMonth } from '../context/MonthContext'
import { BRAND } from '../lib/brand'
import { addMonths, currentMonth, formatDate, monthLabel, monthOf, todayISO } from '../lib/dates'
import {
  availableBalance, budgetUsage, categoryBreakdown, change, forecastEndOfMonth, inMonth, monthlySeries, monthSummary, netMovements, reserveTotal, upcomingBills,
} from '../lib/finance'
import { buildInsights } from '../lib/insights'
import { InsightCard } from '../components/InsightCard'
import { formatBRL, formatPercent } from '../lib/format'
import type { TxType } from '../types'

export default function Dashboard() {
  const { data } = useData()
  const { month, setMonth } = useMonth()
  const c = useChartColors()
  const [adding, setAdding] = useState<TxType | null>(null)

  const s = monthSummary(data.transactions, data.reserveMovements, month)
  const prev = monthSummary(data.transactions, data.reserveMovements, addMonths(month, -1))
  const balance = availableBalance(data.settings, data.transactions, data.reserveMovements, data.goalContributions)
  const fc = forecastEndOfMonth(data.settings, data.transactions, data.reserveMovements, currentMonth(), data.goals, data.goalContributions)
  const reserve = reserveTotal(data.reserveMovements)
  const bills = upcomingBills(data.transactions, todayISO(), data.settings?.alert_days ?? 5)
  const overBudget = budgetUsage(data.budget, data.transactions, data.reserveMovements, month, data.settings?.monthly_income ?? 0, data.goalContributions).filter((b) => b.over)
  const months = Array.from({ length: 6 }, (_, i) => addMonths(month, i - 5))
  const series = monthlySeries(data, months)
  const categories = categoryBreakdown(data.transactions.filter((t) => monthOf(t.date) === month), 'expense').slice(0, 6)
  const isCurrent = month === currentMonth()
  const goalsNet = netMovements(inMonth(data.goalContributions, month))
  const insights = buildInsights(data, month).filter((i) => i.id !== 'previsao').slice(0, 3)

  return (
    <>
      {/* Destaque da marca + saldo */}
      <section className="relative mb-5 overflow-hidden rounded-3xl bg-navy-950 p-6 text-white sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-gold-400/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 right-24 size-56 rounded-full bg-navy-500/20 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div>
            <div className="flex items-center gap-3">
              <LogoMark size={44} />
              <div>
                <div className="font-brand text-2xl font-bold leading-none tracking-wide">HH <span className="text-gold-300">Investimentos</span></div>
                <div className="mt-1 text-xs text-navy-300">{BRAND.slogan}</div>
              </div>
            </div>
            <div className="mt-7 text-xs uppercase tracking-[0.18em] text-navy-300">Saldo disponível</div>
            <div className={`mt-1 text-4xl font-semibold tracking-tight sm:text-5xl ${balance < 0 ? 'text-expense-dark' : ''}`}>{formatBRL(balance)}</div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-navy-200">
              <span>Previsão no fim do mês: <b className={fc.forecast < 0 ? 'text-expense-dark' : 'text-gold-300'}>{formatBRL(fc.forecast)}</b></span>
              <span>Reserva: <b className="text-white">{formatBRL(reserve)}</b></span>
            </div>
            {balance < 0 && !data.settings?.opening_balance && (
              <Link to="/configuracoes" className="mt-2 inline-block text-xs text-gold-300 underline-offset-2 hover:underline">Informe seu saldo inicial em Configurações para o saldo ficar certo →</Link>
            )}
          </div>
          <div className="flex flex-col items-end gap-3">
            <MonthPicker month={month} onChange={setMonth} onDark />
            <div className="flex gap-2">
              <Button variant="secondary" className="!border-white/15 !bg-white/10 !text-white hover:!bg-white/20" onClick={() => setAdding('income')}><Plus size={16} /> Receita</Button>
              <Button className="!bg-gold-400 !text-navy-950 hover:!bg-gold-300" onClick={() => setAdding('expense')}><Plus size={16} /> Despesa</Button>
            </div>
          </div>
        </div>
        <p className="relative mt-6 text-[11px] text-navy-400"><span className="font-semibold tracking-[0.16em] text-gold-400">HH INVESTIMENTOS</span> · {BRAND.signature}</p>
      </section>

      {/* Alertas */}
      {(bills.length > 0 || overBudget.length > 0) && (
        <section className="mb-5 grid gap-3 md:grid-cols-2">
          {bills.length > 0 && (
            <div className="card p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold"><BellRing size={16} className="text-gold-500" /> Contas a vencer</div>
              <ul className="space-y-1.5 text-sm">
                {bills.slice(0, 5).map(({ tx, days }) => (
                  <li key={tx.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{tx.name} <span className="text-xs text-navy-400">· {formatDate(tx.due_date ?? tx.date)}</span></span>
                    <span className="flex items-center gap-2">
                      <Badge tone={days < 0 ? 'expense' : days <= 1 ? 'warning' : 'neutral'}>
                        {days < 0 ? `atrasada ${-days}d` : days === 0 ? 'vence hoje' : days === 1 ? 'amanhã' : `em ${days} dias`}
                      </Badge>
                      <span className="tabular-nums">{formatBRL(tx.amount)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {overBudget.length > 0 && (
            <div className="card border-expense/30 p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold"><AlertTriangle size={16} className="text-expense" /> Limite do orçamento ultrapassado</div>
              <ul className="space-y-1.5 text-sm">
                {overBudget.map((b) => (
                  <li key={b.item.id} className="flex justify-between">
                    <span>{b.item.name}</span>
                    <span className="text-expense dark:text-expense-dark">{formatBRL(b.spent)} de {formatBRL(b.item.amount)}</span>
                  </li>
                ))}
              </ul>
              <Link to="/orcamento" className="mt-2 inline-block text-xs text-gold-600 hover:underline dark:text-gold-300">Ver orçamento →</Link>
            </div>
          )}
        </section>
      )}

      {/* Indicadores */}
      <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Renda do mês" value={s.income} tone="income" icon={<ArrowUpCircle size={16} />} footer={<Delta value={change(s.income, prev.income)} good="up" />} />
        <StatCard label="Despesas do mês" value={s.expenses} tone="expense" icon={<ArrowDownCircle size={16} />}
          footer={<>Pagas {formatBRL(s.expensesPaid)} · Pendentes {formatBRL(s.expensesPending)}</>} />
        <StatCard label="Economizado no mês" value={s.saved} tone="saving" icon={<TrendingUp size={16} />} footer={<Delta value={change(s.saved, prev.saved)} good="up" />} />
        <StatCard label="Destinado à reserva e metas" value={s.reserveNet + goalsNet} tone="gold" icon={<PiggyBank size={16} />}
          footer={<>Reserva {formatBRL(s.reserveNet)} · Metas {formatBRL(goalsNet)}</>} />
      </section>

      <section className="grid gap-5 lg:grid-cols-5">
        <div className="card p-5 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Receitas × despesas</h2>
            <span className="text-xs text-navy-400">últimos 6 meses</span>
          </div>
          <MonthlyBars data={series} series={[{ key: 'receitas', name: 'Receitas', color: c.income }, { key: 'despesas', name: 'Despesas', color: c.expense }]} />
        </div>
        <div className="card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Para onde foi o dinheiro</h2>
            <span className="text-xs text-navy-400">{monthLabel(month, true)}</span>
          </div>
          {categories.length ? <CategoryBars data={categories} color={c.expense} /> : <p className="py-10 text-center text-sm text-navy-400">Sem despesas neste mês.</p>}
        </div>
      </section>

      {insights.length > 0 && (
        <section className="card mt-5 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold"><Sparkles size={16} className="text-gold-500" /> Inteligência financeira</h2>
            <Link to="/inteligencia" className="text-xs text-gold-600 hover:underline dark:text-gold-300">Ver todas as análises →</Link>
          </div>
          <div className="grid gap-3 md:grid-cols-3">{insights.map((i) => <InsightCard key={i.id} insight={i} compact />)}</div>
        </section>
      )}

      {/* Comparação com o mês anterior */}
      <section className="card mt-5 p-5">
        <h2 className="mb-3 flex items-center gap-2 font-semibold"><Sparkles size={16} className="text-gold-500" /> Comparação com {monthLabel(addMonths(month, -1), true).toLowerCase()}</h2>
        <div className="grid gap-4 text-sm sm:grid-cols-4">
          <Compare label="Receitas" now={s.income} before={prev.income} good="up" />
          <Compare label="Despesas" now={s.expenses} before={prev.expenses} good="down" />
          <Compare label="Despesas variáveis" now={s.variable} before={prev.variable} good="down" />
          <div>
            <div className="text-navy-400">Renda comprometida</div>
            <div className="mt-0.5 text-lg font-semibold">{formatPercent(s.committed)}</div>
            <div className="text-xs text-navy-400">antes: {formatPercent(prev.committed)}</div>
          </div>
        </div>
        {!isCurrent && <p className="mt-3 text-xs text-navy-400">O saldo disponível e a previsão sempre consideram hoje; os demais números são do mês selecionado.</p>}
      </section>

      <Modal open={!!adding} onClose={() => setAdding(null)} title={adding === 'income' ? 'Nova receita' : 'Nova despesa'}>
        {adding && <TransactionForm type={adding} onDone={() => setAdding(null)} />}
      </Modal>
    </>
  )
}

function Delta({ value, good }: { value: number | null; good: 'up' | 'down' }) {
  if (value === null) return <span>sem dados do mês anterior</span>
  const up = value >= 0
  const positive = good === 'up' ? up : !up
  return (
    <span className={`inline-flex items-center gap-0.5 ${positive ? 'text-income dark:text-income-dark' : 'text-expense dark:text-expense-dark'}`}>
      {up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{formatPercent(Math.abs(value))} vs. mês anterior
    </span>
  )
}

function Compare({ label, now, before, good }: { label: string; now: number; before: number; good: 'up' | 'down' }) {
  return (
    <div>
      <div className="text-navy-400">{label}</div>
      <div className="mt-0.5 text-lg font-semibold tabular-nums">{formatBRL(now)}</div>
      <div className="text-xs text-navy-400">antes: {formatBRL(before)} · <Delta value={change(now, before)} good={good} /></div>
    </div>
  )
}
