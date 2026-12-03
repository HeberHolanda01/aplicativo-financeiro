import { useId } from 'react'
import { BRAND } from '../lib/brand'

/** Monograma HH: duas letras H unidas, em dourado sobre azul-marinho. */
export function LogoMark({ size = 40, className = '' }: { size?: number; className?: string }) {
  const gid = `hh-gold-${useId().replace(/:/g, '')}`
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label="HH Investimentos">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ead69f" />
          <stop offset="0.5" stopColor="#cfa748" />
          <stop offset="1" stopColor="#9a7228" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="#0b1a36" />
      <rect x="3" y="3" width="58" height="58" rx="12" fill="none" stroke={`url(#${gid})`} strokeWidth="1.5" />
      <g fill={`url(#${gid})`}>
        <rect x="14" y="16" width="5" height="32" rx="1" />
        <rect x="29.5" y="16" width="5" height="32" rx="1" />
        <rect x="45" y="16" width="5" height="32" rx="1" />
        <rect x="14" y="30" width="36" height="4" rx="1" />
      </g>
      <path d="M44 12 L52 12 L52 20" fill="none" stroke={`url(#${gid})`} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Logo({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark size={compact ? 34 : 40} className="shrink-0" />
      <div className="leading-none">
        <div className={`whitespace-nowrap font-brand text-[21px] font-bold tracking-wide ${light ? 'text-white' : 'text-navy-900 dark:text-white'}`}>
          HH <span className="text-gold-400">Investimentos</span>
        </div>
        {!compact && (
          <div className={`mt-1 whitespace-nowrap text-[9.5px] uppercase tracking-[0.14em] ${light ? 'text-navy-300' : 'text-navy-400'}`}>
            Gestão financeira pessoal
          </div>
        )}
      </div>
    </div>
  )
}

export function Signature({ className = '' }: { className?: string }) {
  return (
    <p className={`text-xs text-navy-400 ${className}`}>
      <span className="font-semibold tracking-[0.14em] text-gold-500">{BRAND.nameUpper}</span>
      <span className="mx-1.5 opacity-50">·</span>
      {BRAND.signature}
    </p>
  )
}
