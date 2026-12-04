import { AlertOctagon, AlertTriangle, Info, Lightbulb, ThumbsUp } from 'lucide-react'
import type { Insight, InsightKind } from '../lib/insights'

const STYLE: Record<InsightKind, { icon: typeof Info; cls: string; label: string }> = {
  alerta: { icon: AlertOctagon, cls: 'bg-expense/10 text-expense dark:text-expense-dark', label: 'Alerta' },
  atencao: { icon: AlertTriangle, cls: 'bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300', label: 'Atenção' },
  dica: { icon: Lightbulb, cls: 'bg-gold-100 text-gold-700 dark:bg-gold-400/15 dark:text-gold-300', label: 'Dica' },
  info: { icon: Info, cls: 'bg-saving/10 text-saving dark:text-saving-dark', label: 'Informação' },
  positivo: { icon: ThumbsUp, cls: 'bg-income/10 text-income dark:text-income-dark', label: 'Ponto positivo' },
}

export function InsightCard({ insight, compact = false }: { insight: Insight; compact?: boolean }) {
  const { icon: Icon, cls, label } = STYLE[insight.kind]
  return (
    <div className={`flex gap-3 ${compact ? 'rounded-xl border border-navy-100 p-3 dark:border-navy-800' : 'card p-4'}`}>
      <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${cls}`} title={label}><Icon size={17} /><span className="sr-only">{label}</span></span>
      <div className="min-w-0">
        <div className="text-sm font-semibold">{insight.title}</div>
        <p className={`mt-0.5 text-sm text-navy-500 dark:text-navy-300 ${compact ? 'line-clamp-3' : ''}`}>{insight.text}</p>
      </div>
    </div>
  )
}
