import { Download, Info, Moon, Sun } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { LogoMark } from '../components/Logo'
import { Button, Label, PageHeader } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useData } from '../context/DataContext'
import { useTheme } from '../context/ThemeContext'
import { BRAND } from '../lib/brand'
import { formatDate, todayISO } from '../lib/dates'
import { money, parseMoney } from '../lib/format'
import { isDemo } from '../lib/supabase'
import type { Settings as S } from '../types'

function download(name: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  URL.revokeObjectURL(url)
}

export default function Settings() {
  const { data, update } = useData()
  const { theme, toggle } = useTheme()
  const { email } = useAuth()
  const st = data.settings
  const [opening, setOpening] = useState(money(st?.opening_balance ?? 0))
  const [income, setIncome] = useState(money(st?.monthly_income ?? 0))
  const [alertDays, setAlertDays] = useState(String(st?.alert_days ?? 5))
  const [saved, setSaved] = useState(false)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!st) return
    await update<S>('settings', st.id, {
      opening_balance: parseMoney(opening) || 0, monthly_income: parseMoney(income) || 0, alert_days: Math.max(0, Number(alertDays) || 0),
    })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  function exportJSON() {
    download(`hh-investimentos-backup-${todayISO()}.json`, JSON.stringify({ app: BRAND.name, exportedAt: new Date().toISOString(), ...data }, null, 2), 'application/json')
  }
  function exportCSV() {
    const head = ['tipo', 'nome', 'valor', 'categoria', 'data', 'vencimento', 'forma_pagamento', 'fixa_variavel', 'status', 'descricao']
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const rows = data.transactions.map((t) => [
      t.type === 'income' ? 'receita' : 'despesa', t.name, String(t.amount).replace('.', ','), t.category, formatDate(t.date),
      t.due_date ? formatDate(t.due_date) : '', t.payment_method, t.expense_kind, t.status, t.description,
    ].map(esc).join(';'))
    download(`hh-investimentos-movimentacoes-${todayISO()}.csv`, '﻿' + [head.join(';'), ...rows].join('\n'), 'text/csv')
  }

  return (
    <>
      <PageHeader title="Configurações" subtitle={email ?? undefined} />
      <div className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={save} className="card space-y-4 p-5">
          <h2 className="font-semibold">Dados financeiros</h2>
          <Label label="Saldo inicial (R$)" hint="Quanto você tinha em conta quando começou a usar o app. Entra no cálculo do saldo disponível.">
            <input className="field" inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value)} />
          </Label>
          <Label label="Renda mensal planejada (R$)"><input className="field" inputMode="decimal" value={income} onChange={(e) => setIncome(e.target.value)} /></Label>
          <Label label="Avisar contas que vencem em até (dias)"><input className="field" type="number" min={0} max={31} value={alertDays} onChange={(e) => setAlertDays(e.target.value)} /></Label>
          <div className="flex items-center justify-end gap-3">
            {saved && <span className="text-sm text-income dark:text-income-dark">Salvo!</span>}
            <Button type="submit">Salvar</Button>
          </div>
        </form>

        <div className="space-y-5">
          <div className="card space-y-3 p-5">
            <h2 className="font-semibold">Aparência</h2>
            <Button variant="secondary" onClick={toggle}>{theme === 'dark' ? <><Sun size={16} /> Usar modo claro</> : <><Moon size={16} /> Usar modo escuro</>}</Button>
          </div>
          <div className="card space-y-3 p-5">
            <h2 className="font-semibold">Backup e exportação</h2>
            <p className="text-sm text-navy-500 dark:text-navy-300">
              {isDemo ? 'No modo demonstração os dados ficam só neste navegador. Faça backup com frequência.' : 'Seus dados ficam salvos na nuvem (Supabase) e sincronizados entre computador e celular. Você também pode baixar uma cópia.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={exportJSON}><Download size={16} /> Backup completo (JSON)</Button>
              <Button variant="secondary" onClick={exportCSV}><Download size={16} /> Movimentações (planilha CSV)</Button>
            </div>
          </div>
        </div>

        <section className="card relative overflow-hidden p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-5">
            <LogoMark size={64} />
            <div className="min-w-0 flex-1">
              <h2 className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-navy-400"><Info size={14} /> Sobre o aplicativo</h2>
              <div className="mt-1 font-brand text-2xl font-bold tracking-wide">{BRAND.nameUpper}</div>
              <p className="text-sm text-navy-500 dark:text-navy-300">{BRAND.signature}</p>
              <p className="mt-1 text-xs text-navy-400">Versão {BRAND.version} · atualizado em {formatDate(BRAND.updatedAt)}</p>
            </div>
            <Link to="/sobre"><Button variant="secondary">Saiba mais</Button></Link>
          </div>
        </section>
      </div>
    </>
  )
}
