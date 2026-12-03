const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatBRL(value: number): string {
  return brl.format(Number.isFinite(value) ? value : 0)
}

export function formatPercent(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return '0%'
  return `${(value * 100).toLocaleString('pt-BR', { maximumFractionDigits: digits, minimumFractionDigits: digits })}%`
}

/** Aceita "1.300,50", "1300.5", "1300" etc. */
export function parseMoney(input: string): number {
  const s = input.trim().replace(/[R$\s]/g, '')
  if (!s) return 0
  const normalized = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s
  const n = Number(normalized)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN
}

export function money(n: number): string {
  return (Math.round(n * 100) / 100).toFixed(2).replace('.', ',')
}
