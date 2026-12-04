import { FileDown } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useData } from '../context/DataContext'
import { addMonths, currentMonth, monthLabel } from '../lib/dates'
import { Segmented } from './TransactionForm'
import { Button, Label, Modal } from './ui'

export function PdfExportButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}><FileDown size={16} /> Exportar PDF</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Relatório em PDF">
        {open && <PdfForm onDone={() => setOpen(false)} />}
      </Modal>
    </>
  )
}

function PdfForm({ onDone }: { onDone: () => void }) {
  const { data } = useData()
  const { email } = useAuth()
  const now = currentMonth()
  const [mode, setMode] = useState<'mes' | 'periodo'>('mes')
  const [month, setMonth] = useState(now)
  const [from, setFrom] = useState(addMonths(now, -5))
  const [to, setTo] = useState(now)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function generate() {
    const [a, b] = mode === 'mes' ? [month, month] : from <= to ? [from, to] : [to, from]
    if (!a || !b) return setErr('Escolha o período.')
    setBusy(true)
    try {
      const { generateReport } = await import('../lib/pdf')
      const doc = generateReport(data, a, b, email && email !== 'modo demonstração' ? email : null)
      const name = a === b ? a : `${a}_a_${b}`
      doc.save(`HH-Investimentos-relatorio-${name}.pdf`)
      onDone()
    } catch (e) {
      setErr(`Não foi possível gerar o PDF: ${e instanceof Error ? e.message : String(e)}`)
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <Segmented value={mode} onChange={setMode} options={[['mes', 'Um mês'], ['periodo', 'Período']]} />
      {mode === 'mes' ? (
        <Label label="Mês"><input type="month" className="field" value={month} onChange={(e) => setMonth(e.target.value)} /></Label>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Label label="De"><input type="month" className="field" value={from} onChange={(e) => setFrom(e.target.value)} /></Label>
          <Label label="Até"><input type="month" className="field" value={to} onChange={(e) => setTo(e.target.value)} /></Label>
        </div>
      )}
      <p className="text-xs text-navy-400">
        O PDF traz resumo, receitas, despesas detalhadas, gráficos, metas e evolução da reserva
        {mode === 'mes' && month ? ` de ${monthLabel(month, true).toLowerCase()}` : ''}, com a marca HH Investimentos.
      </p>
      {err && <p className="text-sm text-expense">{err}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>Cancelar</Button>
        <Button onClick={generate} disabled={busy}><FileDown size={16} /> {busy ? 'Gerando…' : 'Gerar PDF'}</Button>
      </div>
    </div>
  )
}
