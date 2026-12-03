import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { useTheme } from '../context/ThemeContext'
import { monthLabel } from '../lib/dates'
import { formatBRL } from '../lib/format'

export function useChartColors() {
  const dark = useTheme().theme === 'dark'
  return {
    income: dark ? '#2fbf6a' : '#0a8f3c',
    expense: dark ? '#f06a6b' : '#d8393b',
    saving: dark ? '#4f9cf0' : '#257de0',
    gold: dark ? '#ddbd6b' : '#b98e33',
    fixed: dark ? '#9887ef' : '#6a4ce2',
    variable: dark ? '#e76624' : '#f47230',
    grid: dark ? '#12264a' : '#e1e8f3',
    axis: dark ? '#94abcf' : '#5f7fb0',
    surface: dark ? '#0b1a36' : '#ffffff',
    text: dark ? '#f2f5fa' : '#0b1a36',
  }
}

const compact = (v: number) =>
  Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : v.toLocaleString('pt-BR')

function TooltipBox({ active, payload, label, labelFormatter }: {
  active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; labelFormatter?: (l: string) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-navy-100 bg-white px-3 py-2 text-xs shadow-lg dark:border-navy-700 dark:bg-navy-900">
      <div className="mb-1 font-medium">{labelFormatter ? labelFormatter(String(label)) : label}</div>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          <span className="text-navy-500 dark:text-navy-300">{p.name}</span>
          <span className="ml-auto pl-3 font-medium tabular-nums">{formatBRL(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

interface SeriesDef { key: string; name: string; color: string }

/** Barras agrupadas por mês (ex.: receitas × despesas). */
export function MonthlyBars({ data, series, height = 260 }: { data: Record<string, unknown>[]; series: SeriesDef[]; height?: number }) {
  const c = useChartColors()
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} barGap={2} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis dataKey="month" tickFormatter={(m) => monthLabel(m)} tick={{ fill: c.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={compact} tick={{ fill: c.axis, fontSize: 12 }} axisLine={false} tickLine={false} width={56} />
        <Tooltip cursor={{ fill: c.grid, opacity: 0.5 }} content={<TooltipBox labelFormatter={(m) => monthLabel(m, true)} />} />
        {series.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: c.axis }} />}
        {series.map((s) => <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={28} />)}
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Barras empilhadas (ex.: fixas + variáveis). */
export function StackedBars({ data, series, height = 260 }: { data: Record<string, unknown>[]; series: SeriesDef[]; height?: number }) {
  const c = useChartColors()
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis dataKey="month" tickFormatter={(m) => monthLabel(m)} tick={{ fill: c.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={compact} tick={{ fill: c.axis, fontSize: 12 }} axisLine={false} tickLine={false} width={56} />
        <Tooltip cursor={{ fill: c.grid, opacity: 0.5 }} content={<TooltipBox labelFormatter={(m) => monthLabel(m, true)} />} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: c.axis }} />
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.name} stackId="a" fill={s.color} stroke={c.surface} strokeWidth={2}
            radius={i === series.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]} maxBarSize={32} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Linha com área (ex.: evolução do saldo, evolução da reserva). */
export function TrendArea({ data, dataKey, name, color, height = 240 }: { data: Record<string, unknown>[]; dataKey: string; name: string; color: string; height?: number }) {
  const c = useChartColors()
  const id = `grad-${dataKey}`
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity={0.25} />
            <stop offset="1" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis dataKey="month" tickFormatter={(m) => monthLabel(m)} tick={{ fill: c.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={compact} tick={{ fill: c.axis, fontSize: 12 }} axisLine={false} tickLine={false} width={56} />
        <Tooltip cursor={{ stroke: c.axis, strokeDasharray: '3 3' }} content={<TooltipBox labelFormatter={(m) => monthLabel(m, true)} />} />
        <Area type="monotone" dataKey={dataKey} name={name} stroke={color} strokeWidth={2} fill={`url(#${id})`}
          dot={false} activeDot={{ r: 5, stroke: c.surface, strokeWidth: 2 }} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

/** Barras horizontais por categoria (uma série só, sem legenda). */
export function CategoryBars({ data, color, height }: { data: { category: string; total: number }[]; color: string; height?: number }) {
  const c = useChartColors()
  const h = height ?? Math.max(120, data.length * 34 + 16)
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 80, left: 0, bottom: 0 }}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="category" width={128} tick={{ fill: c.axis, fontSize: 12 }} axisLine={false} tickLine={false} />
        <Tooltip cursor={{ fill: c.grid, opacity: 0.5 }} content={<TooltipBox />} />
        <Bar dataKey="total" name="Total" fill={color} radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false}>
          <LabelList dataKey="total" position="right" fill={c.text} fontSize={12} formatter={(v: unknown) => formatBRL(Number(v))} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
