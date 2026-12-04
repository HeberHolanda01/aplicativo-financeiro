import { Brain, PiggyBank } from 'lucide-react'
import { InsightCard } from '../components/InsightCard'
import { MonthPicker } from '../components/MonthPicker'
import { Empty, PageHeader } from '../components/ui'
import { useData } from '../context/DataContext'
import { useMonth } from '../context/MonthContext'
import { buildInsights } from '../lib/insights'
import { formatBRL } from '../lib/format'

export default function Insights() {
  const { data } = useData()
  const { month, setMonth } = useMonth()
  const insights = buildInsights(data, month)
  const potential = insights.find((i) => i.id === 'potencial')?.saving

  return (
    <>
      <PageHeader title="Inteligência financeira" subtitle="Análises calculadas só com os seus lançamentos reais. Nada é inventado."
        actions={<MonthPicker month={month} onChange={setMonth} />} />

      <section className="relative mb-5 overflow-hidden rounded-3xl bg-navy-950 p-6 text-white">
        <div className="pointer-events-none absolute -right-10 -top-16 size-56 rounded-full bg-gold-400/15 blur-2xl" />
        <div className="relative flex flex-wrap items-center gap-5">
          <span className="grid size-14 place-items-center rounded-2xl bg-white/10 text-gold-300"><Brain size={28} /></span>
          <div className="flex-1">
            <div className="text-xs uppercase tracking-[0.16em] text-navy-300">Resumo da análise</div>
            <div className="mt-1 text-lg font-semibold">
              {insights.length === 0 ? 'Ainda não há dados suficientes para analisar este mês.' : `${insights.length} ${insights.length === 1 ? 'ponto encontrado' : 'pontos encontrados'} nas suas finanças`}
            </div>
            <div className="text-sm text-navy-300">As comparações usam os 3 meses anteriores. Quanto mais meses registrados, mais precisas ficam.</div>
          </div>
          {potential && (
            <div className="rounded-2xl bg-white/10 px-4 py-3 text-right">
              <div className="flex items-center justify-end gap-1.5 text-xs text-navy-300"><PiggyBank size={14} /> Potencial de economia</div>
              <div className="text-2xl font-semibold text-gold-300">{formatBRL(potential)}</div>
            </div>
          )}
        </div>
      </section>

      {insights.length === 0 ? <Empty>Continue registrando receitas e despesas. As análises aparecem assim que houver dados para comparar.</Empty> : (
        <div className="grid gap-3 md:grid-cols-2">{insights.map((i) => <InsightCard key={i.id} insight={i} />)}</div>
      )}
    </>
  )
}
