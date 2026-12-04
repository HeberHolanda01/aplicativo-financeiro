import { CheckCircle2, Calculator, AlertTriangle, ShieldAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, Label, PageHeader } from '../components/ui'
import { useData } from '../context/DataContext'
import { EXPENSE_CATEGORIES, suggestCategory } from '../lib/categories'
import { monthLabel, todayISO } from '../lib/dates'
import { formatBRL, formatPercent, parseMoney } from '../lib/format'
import { simulatePurchase } from '../lib/simulate'

const VERDICT = {
  tranquilo: { icon: CheckCircle2, cls: 'bg-income/10 text-income dark:text-income-dark', label: 'Cabe no orçamento' },
  atencao: { icon: AlertTriangle, cls: 'bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300', label: 'Cabe, mas com atenção' },
  arriscado: { icon: ShieldAlert, cls: 'bg-expense/10 text-expense dark:text-expense-dark', label: 'Pode apertar as contas' },
}

export default function Simulator() {
  const { data } = useData()
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [n, setN] = useState('1')
  const [category, setCategory] = useState('')
  const [card, setCard] = useState<string>('')
  const [date, setDate] = useState(todayISO())
  const [run, setRun] = useState(false)
  const value = parseMoney(amount || '0')
  const cat = category || suggestCategory(name, 'expense', data.transactions) || 'Compras'
  const result = useMemo(() => (run && value > 0 ? simulatePurchase(data, { amount: value, installments: Number(n) || 1, category: cat, cardId: card || null, date }, todayISO()) : null),
    [run, value, n, cat, card, date, data])

  return (
    <>
      <PageHeader title="Simulador de compras" subtitle="Veja o impacto de uma compra antes de fazer. Nada é lançado de verdade." />
      <div className="grid gap-5 lg:grid-cols-5">
        <div className="card space-y-4 p-5 lg:col-span-2">
          <Label label="O que você quer comprar"><input className="field" value={name} onChange={(e) => { setName(e.target.value); setRun(false) }} placeholder="Ex.: Fone de ouvido" /></Label>
          <div className="grid grid-cols-2 gap-3">
            <Label label="Valor total (R$)"><input className="field" inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setRun(false) }} placeholder="0,00" /></Label>
            <Label label="Parcelas"><input className="field" type="number" min={1} max={48} value={n} onChange={(e) => { setN(e.target.value); setRun(false) }} /></Label>
          </div>
          <Label label="Categoria">
            <select className="field" value={cat} onChange={(e) => { setCategory(e.target.value); setRun(false) }}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          </Label>
          <div className="grid grid-cols-2 gap-3">
            <Label label="Como pagar">
              <select className="field" value={card} onChange={(e) => { setCard(e.target.value); setRun(false) }}>
                <option value="">À vista / Pix / débito</option>
                {data.cards.map((c) => <option key={c.id} value={c.id}>Cartão: {c.name}</option>)}
              </select>
            </Label>
            <Label label="Data da compra"><input type="date" className="field" value={date} onChange={(e) => { setDate(e.target.value); setRun(false) }} /></Label>
          </div>
          <Button className="w-full" onClick={() => setRun(true)} disabled={!(value > 0)}><Calculator size={16} /> Simular</Button>
        </div>

        <div className="lg:col-span-3">
          {!result ? (
            <div className="card grid h-full min-h-64 place-items-center p-8 text-center text-sm text-navy-400">
              Preencha o valor e toque em Simular para ver como a compra afeta seu saldo, seu orçamento e suas metas.
            </div>
          ) : (() => {
            const V = VERDICT[result.verdict]
            return (
              <div className="space-y-4">
                <div className={`flex items-center gap-3 rounded-2xl p-4 ${V.cls}`}>
                  <V.icon size={24} />
                  <div>
                    <div className="font-semibold">{V.label}</div>
                    <div className="text-sm opacity-90">{name || 'Compra'} de {formatBRL(value)}{Number(n) > 1 ? ` em ${n}x de ${formatBRL(result.perInstallment)}` : ''}</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="card p-4"><div className="text-xs text-navy-400">Previsão do fim do mês</div><div className="mt-1 text-sm text-navy-400 line-through">{formatBRL(result.forecastBefore)}</div><div className={`text-xl font-semibold ${result.forecastAfter < 0 ? 'text-expense' : ''}`}>{formatBRL(result.forecastAfter)}</div></div>
                  {result.budget ? (
                    <div className="card p-4"><div className="text-xs text-navy-400">Orçamento: {result.budget.name}</div><div className="mt-1 text-sm text-navy-400">{formatBRL(result.budget.before)} → </div><div className={`text-xl font-semibold ${result.budget.over ? 'text-expense' : ''}`}>{formatBRL(result.budget.after)} <span className="text-sm font-normal text-navy-400">de {formatBRL(result.budget.limit)}</span></div></div>
                  ) : <div className="card p-4 text-sm text-navy-400">Sem categoria de orçamento ligada a esta compra.</div>}
                </div>
                {result.months.length > 1 && (
                  <div className="card overflow-x-auto p-4">
                    <div className="mb-2 text-sm font-semibold">Renda comprometida nos próximos meses</div>
                    <table className="w-full text-sm">
                      <thead className="text-left text-xs text-navy-400"><tr><th className="py-1 font-medium">Mês</th><th className="py-1 text-right font-medium">Hoje</th><th className="py-1 text-right font-medium">Com a compra</th><th className="py-1 text-right font-medium">Sobra</th></tr></thead>
                      <tbody className="tabular-nums">
                        {result.months.map((m) => (
                          <tr key={m.month} className="border-t border-navy-100 dark:border-navy-800">
                            <td className="py-1.5">{monthLabel(m.month)}</td><td className="py-1.5 text-right">{formatPercent(m.committedBefore)}</td>
                            <td className={`py-1.5 text-right font-medium ${m.committedAfter > 1 ? 'text-expense' : ''}`}>{formatPercent(m.committedAfter)}</td>
                            <td className={`py-1.5 text-right ${m.balanceAfter < 0 ? 'text-expense' : ''}`}>{formatBRL(m.balanceAfter)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="card space-y-2 p-4 text-sm">{result.messages.map((m, i) => <p key={i}>{m}</p>)}</div>
              </div>
            )
          })()}
        </div>
      </div>
    </>
  )
}
