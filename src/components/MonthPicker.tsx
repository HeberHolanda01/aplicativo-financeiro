import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addMonths, monthLabel } from '../lib/dates'

export function MonthPicker({ month, onChange, onDark = false }: { month: string; onChange: (m: string) => void; onDark?: boolean }) {
  return (
    <div className={onDark ? 'flex items-center gap-1 rounded-2xl border border-white/15 bg-white/10 p-1 text-white' : 'card flex items-center gap-1 p-1'}>
      <button className="rounded-lg p-1.5 hover:bg-navy-100/20" onClick={() => onChange(addMonths(month, -1))} aria-label="Mês anterior">
        <ChevronLeft size={18} />
      </button>
      <span className="min-w-36 text-center text-sm font-medium">{monthLabel(month, true)}</span>
      <button className="rounded-lg p-1.5 hover:bg-navy-100/20" onClick={() => onChange(addMonths(month, 1))} aria-label="Próximo mês">
        <ChevronRight size={18} />
      </button>
    </div>
  )
}
