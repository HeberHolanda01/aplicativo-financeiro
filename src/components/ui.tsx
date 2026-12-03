import { X } from 'lucide-react'
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { formatBRL } from '../lib/format'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
const variants: Record<Variant, string> = {
  primary: 'bg-navy-900 text-white hover:bg-navy-800 dark:bg-gold-400 dark:text-navy-950 dark:hover:bg-gold-300',
  secondary: 'border border-navy-200 bg-white text-navy-800 hover:bg-navy-50 dark:border-navy-700 dark:bg-navy-900 dark:text-navy-100 dark:hover:bg-navy-800',
  ghost: 'text-navy-600 hover:bg-navy-100 dark:text-navy-200 dark:hover:bg-navy-800',
  danger: 'bg-expense text-white hover:brightness-110',
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition active:scale-[0.98] disabled:opacity-50 ${variants[variant]} ${className}`}
    />
  )
}

export function Label({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-navy-500 dark:text-navy-300">{label}</span>
      {children}
      {hint && <span className="block text-xs text-navy-400">{hint}</span>}
    </label>
  )
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/50 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-label={title}
        className="fade-in max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:max-w-lg sm:rounded-3xl dark:bg-navy-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-navy-400 hover:bg-navy-100 dark:hover:bg-navy-800" aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

type Tone = 'income' | 'expense' | 'saving' | 'neutral' | 'gold'
const toneText: Record<Tone, string> = {
  income: 'text-income dark:text-income-dark',
  expense: 'text-expense dark:text-expense-dark',
  saving: 'text-saving dark:text-saving-dark',
  neutral: 'text-navy-900 dark:text-white',
  gold: 'text-gold-600 dark:text-gold-300',
}
const toneIcon: Record<Tone, string> = {
  income: 'bg-income/10 text-income dark:text-income-dark',
  expense: 'bg-expense/10 text-expense dark:text-expense-dark',
  saving: 'bg-saving/10 text-saving dark:text-saving-dark',
  neutral: 'bg-navy-100 text-navy-700 dark:bg-navy-800 dark:text-navy-200',
  gold: 'bg-gold-100 text-gold-700 dark:bg-gold-400/15 dark:text-gold-300',
}

export function StatCard({ label, value, icon, tone = 'neutral', footer }: { label: string; value: number; icon: ReactNode; tone?: Tone; footer?: ReactNode }) {
  return (
    <div className="card fade-in p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-navy-500 dark:text-navy-300">{label}</span>
        <span className={`rounded-lg p-1.5 ${toneIcon[tone]}`}>{icon}</span>
      </div>
      <div className={`mt-2 text-xl font-semibold tracking-tight sm:text-2xl ${toneText[tone]}`}>{formatBRL(value)}</div>
      {footer && <div className="mt-1 text-xs text-navy-400">{footer}</div>}
    </div>
  )
}

export function Progress({ value, tone = 'gold' }: { value: number; tone?: 'gold' | 'income' | 'expense' | 'saving' }) {
  const color = { gold: 'bg-gold-400', income: 'bg-income dark:bg-income-dark', expense: 'bg-expense dark:bg-expense-dark', saving: 'bg-saving dark:bg-saving-dark' }[tone]
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-navy-100 dark:bg-navy-800">
      <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} />
    </div>
  )
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'income' | 'expense' | 'warning' | 'gold' }) {
  const cls = {
    neutral: 'bg-navy-100 text-navy-600 dark:bg-navy-800 dark:text-navy-200',
    income: 'bg-income/10 text-income dark:text-income-dark',
    expense: 'bg-expense/10 text-expense dark:text-expense-dark',
    warning: 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300',
    gold: 'bg-gold-100 text-gold-700 dark:bg-gold-400/15 dark:text-gold-300',
  }[tone]
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{children}</span>
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-navy-500 dark:text-navy-300">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-navy-200 p-8 text-center text-sm text-navy-400 dark:border-navy-700">{children}</div>
}

export function Money({ value, tone }: { value: number; tone?: 'income' | 'expense' }) {
  const cls = tone === 'income' ? 'text-income dark:text-income-dark' : tone === 'expense' ? 'text-expense dark:text-expense-dark' : ''
  return <span className={`font-medium tabular-nums ${cls}`}>{tone === 'expense' ? '− ' : tone === 'income' ? '+ ' : ''}{formatBRL(value)}</span>
}
