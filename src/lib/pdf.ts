import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { AppData } from '../types'
import { BRAND } from './brand'
import { formatDate, monthLabel, monthOf, monthsBetween, todayISO } from './dates'
import { balanceEvolution, categoryBreakdown, monthlySeries, netMovements, reserveEvolution, reserveProgress, reserveTotal } from './finance'
import { formatBRL, formatPercent } from './format'
import { goalStatus } from './goals'

// Paleta HH Investimentos
const NAVY: [number, number, number] = [11, 26, 54]
const NAVY_SOFT: [number, number, number] = [95, 127, 176]
const GOLD: [number, number, number] = [207, 167, 72]
const GOLD_DARK: [number, number, number] = [154, 114, 40]
const LIGHT: [number, number, number] = [242, 245, 250]
const INCOME: [number, number, number] = [10, 143, 60]
const EXPENSE: [number, number, number] = [216, 57, 59]
const SAVING: [number, number, number] = [37, 125, 224]
const TEXT: [number, number, number] = [11, 26, 54]

const W = 210
const H = 297
const M = 16

function monogram(doc: jsPDF, x: number, y: number, s: number) {
  doc.setFillColor(...NAVY)
  doc.roundedRect(x, y, s, s, s * 0.23, s * 0.23, 'F')
  doc.setDrawColor(...GOLD)
  doc.setLineWidth(0.35)
  doc.roundedRect(x + s * 0.05, y + s * 0.05, s * 0.9, s * 0.9, s * 0.18, s * 0.18, 'S')
  doc.setFillColor(...GOLD)
  const u = s / 64
  doc.rect(x + 14 * u, y + 16 * u, 5 * u, 32 * u, 'F')
  doc.rect(x + 29.5 * u, y + 16 * u, 5 * u, 32 * u, 'F')
  doc.rect(x + 45 * u, y + 16 * u, 5 * u, 32 * u, 'F')
  doc.rect(x + 14 * u, y + 30 * u, 36 * u, 4 * u, 'F')
  doc.setLineWidth(0.4)
  doc.lines([[8 * u, 0], [0, 8 * u]], x + 44 * u, y + 12 * u, [1, 1], 'S')
}

function sectionTitle(doc: jsPDF, y: number, title: string): number {
  doc.setFillColor(...GOLD)
  doc.rect(M, y - 3.6, 1.2, 4.6, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...TEXT)
  doc.text(title, M + 3.5, y)
  return y + 5
}

function ensureSpace(doc: jsPDF, y: number, needed: number): number {
  if (y + needed > H - 22) { doc.addPage(); return 24 }
  return y
}

function axisLabel(v: number) {
  return Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : Math.round(v).toLocaleString('pt-BR')
}

/** Barras agrupadas (receitas × despesas por mês). */
function groupedBars(doc: jsPDF, x: number, y: number, w: number, h: number, rows: { label: string; a: number; b: number }[]) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.a, r.b])) * 1.1
  doc.setDrawColor(225, 232, 243)
  doc.setLineWidth(0.2)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...NAVY_SOFT)
  for (let i = 0; i <= 4; i++) {
    const gy = y + h - (h * i) / 4
    doc.line(x + 14, gy, x + w, gy)
    doc.text(axisLabel((max * i) / 4), x + 12, gy + 1, { align: 'right' })
  }
  const slot = (w - 16) / rows.length
  const bw = Math.min(7, slot / 3)
  rows.forEach((r, i) => {
    const cx = x + 16 + slot * i + slot / 2
    const ha = (r.a / max) * h, hb = (r.b / max) * h
    doc.setFillColor(...INCOME); if (ha > 0) doc.roundedRect(cx - bw - 0.4, y + h - ha, bw, ha, 0.6, 0.6, 'F')
    doc.setFillColor(...EXPENSE); if (hb > 0) doc.roundedRect(cx + 0.4, y + h - hb, bw, hb, 0.6, 0.6, 'F')
    doc.setTextColor(...NAVY_SOFT)
    doc.text(r.label, cx, y + h + 4, { align: 'center' })
  })
  // legenda
  doc.setFillColor(...INCOME); doc.circle(x + w - 40, y - 3, 1, 'F')
  doc.setTextColor(...TEXT); doc.text('Receitas', x + w - 38, y - 2.2)
  doc.setFillColor(...EXPENSE); doc.circle(x + w - 20, y - 3, 1, 'F')
  doc.text('Despesas', x + w - 18, y - 2.2)
}

/** Barras horizontais por categoria. */
function hBars(doc: jsPDF, x: number, y: number, w: number, rows: { label: string; value: number }[], color: [number, number, number]): number {
  const max = Math.max(1, ...rows.map((r) => r.value))
  const labelW = 38, valueW = 26
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  rows.forEach((r, i) => {
    const ry = y + i * 7
    doc.setTextColor(...NAVY_SOFT)
    doc.text(r.label, x + labelW - 2, ry + 3, { align: 'right' })
    const bw = ((w - labelW - valueW) * r.value) / max
    doc.setFillColor(...color)
    doc.roundedRect(x + labelW, ry, Math.max(0.8, bw), 4, 0.6, 0.6, 'F')
    doc.setTextColor(...TEXT)
    doc.text(formatBRL(r.value), x + labelW + bw + 2, ry + 3)
  })
  return y + rows.length * 7
}

/** Linha simples (evolução). */
function lineChart(doc: jsPDF, x: number, y: number, w: number, h: number, pts: { label: string; v: number }[], color: [number, number, number]) {
  const max = Math.max(1, ...pts.map((p) => p.v)) * 1.1
  const min = Math.min(0, ...pts.map((p) => p.v))
  const range = max - min || 1
  doc.setDrawColor(225, 232, 243); doc.setLineWidth(0.2)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...NAVY_SOFT)
  for (let i = 0; i <= 3; i++) {
    const gy = y + h - (h * i) / 3
    doc.line(x + 14, gy, x + w, gy)
    doc.text(axisLabel(min + (range * i) / 3), x + 12, gy + 1, { align: 'right' })
  }
  const step = pts.length > 1 ? (w - 18) / (pts.length - 1) : 0
  const px = (i: number) => x + 16 + step * i
  const py = (v: number) => y + h - ((v - min) / range) * h
  doc.setDrawColor(...color); doc.setLineWidth(0.6)
  for (let i = 1; i < pts.length; i++) doc.line(px(i - 1), py(pts[i - 1].v), px(i), py(pts[i].v))
  pts.forEach((p, i) => {
    doc.setFillColor(...color); doc.circle(px(i), py(p.v), 0.8, 'F')
    doc.setTextColor(...NAVY_SOFT); doc.text(p.label, px(i), y + h + 4, { align: 'center' })
  })
}

function kpi(doc: jsPDF, x: number, y: number, w: number, label: string, value: string, color: [number, number, number]) {
  doc.setFillColor(...LIGHT)
  doc.roundedRect(x, y, w, 18, 2, 2, 'F')
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...NAVY_SOFT)
  doc.text(label, x + 3.5, y + 6)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...color)
  doc.text(value, x + 3.5, y + 13.5)
}

export function generateReport(data: AppData, from: string, to: string, userEmail?: string | null): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const months = monthsBetween(from, to)
  const periodLabel = from === to ? monthLabel(from, true) : `${monthLabel(from, true)} a ${monthLabel(to, true)}`
  const inPeriod = <T extends { date: string }>(xs: T[]) => xs.filter((t) => monthOf(t.date) >= from && monthOf(t.date) <= to)
  const txs = inPeriod(data.transactions)
  const income = txs.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0)
  const expenses = txs.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0)
  const reserveNet = netMovements(inPeriod(data.reserveMovements))
  const goalsNet = netMovements(inPeriod(data.goalContributions))
  const finalBalance = balanceEvolution(data, [to])[0]?.saldo ?? 0

  // Cabeçalho
  doc.setFillColor(...NAVY)
  doc.rect(0, 0, W, 44, 'F')
  doc.setFillColor(...GOLD)
  doc.rect(0, 44, W, 0.8, 'F')
  monogram(doc, M, 11, 20)
  doc.setFont('times', 'bold'); doc.setFontSize(20); doc.setTextColor(255, 255, 255)
  doc.text('HH', M + 25, 20)
  doc.setTextColor(...GOLD)
  doc.text('INVESTIMENTOS', M + 25 + doc.getTextWidth('HH '), 20)
  doc.setFont('helvetica', 'italic'); doc.setFontSize(8.5); doc.setTextColor(195, 208, 229)
  doc.text(BRAND.slogan, M + 25, 26.5)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(148, 171, 207)
  doc.text(`Relatório financeiro · ${periodLabel}`, M + 25, 33)
  doc.setFontSize(7.5)
  doc.text(`Emitido em ${formatDate(todayISO())}`, W - M, 20, { align: 'right' })
  if (userEmail) doc.text(userEmail, W - M, 25, { align: 'right' })

  // Resumo
  let y = 56
  y = sectionTitle(doc, y, 'Resumo financeiro do período')
  const kw = (W - 2 * M - 9) / 4
  kpi(doc, M, y, kw, 'Receitas totais', formatBRL(income), INCOME)
  kpi(doc, M + (kw + 3), y, kw, 'Despesas totais', formatBRL(expenses), EXPENSE)
  kpi(doc, M + 2 * (kw + 3), y, kw, 'Saldo do período', formatBRL(income - expenses), income - expenses < 0 ? EXPENSE : TEXT)
  kpi(doc, M + 3 * (kw + 3), y, kw, 'Guardado (reserva + metas)', formatBRL(reserveNet + goalsNet), SAVING)
  y += 22
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...TEXT)
  const fixed = txs.filter((t) => t.type === 'expense' && t.expense_kind === 'fixa').reduce((a, t) => a + t.amount, 0)
  doc.text(
    `Saldo acumulado ao final do período: ${formatBRL(finalBalance)}   ·   Renda comprometida: ${formatPercent(income ? expenses / income : 0)}   ·   Fixas: ${formatBRL(fixed)}   ·   Variáveis: ${formatBRL(expenses - fixed)}`,
    M, y + 2,
  )
  y += 10

  // Gráficos
  const series = monthlySeries(data, months.slice(-12))
  if (series.length > 1) {
    y = sectionTitle(doc, y, 'Receitas × despesas por mês')
    groupedBars(doc, M, y + 6, W - 2 * M, 42, series.map((s) => ({ label: monthLabel(s.month), a: s.receitas, b: s.despesas })))
    y += 58
  }
  const cats = categoryBreakdown(txs, 'expense').slice(0, 8)
  if (cats.length) {
    y = ensureSpace(doc, y, 14 + cats.length * 7)
    y = sectionTitle(doc, y, 'Despesas por categoria')
    y = hBars(doc, M, y + 2, W - 2 * M, cats.map((c) => ({ label: c.category, value: c.total })), EXPENSE) + 6
  }

  // Despesas detalhadas
  const exp = txs.filter((t) => t.type === 'expense').sort((a, b) => a.date.localeCompare(b.date))
  y = ensureSpace(doc, y, 30)
  y = sectionTitle(doc, y, 'Despesas detalhadas')
  autoTable(doc, {
    startY: y,
    margin: { top: 22, left: M, right: M, bottom: 22 },
    head: [['Data', 'Despesa', 'Categoria', 'Tipo', 'Pagamento', 'Status', 'Valor']],
    body: exp.length ? exp.map((t) => [
      formatDate(t.date), t.installments && t.installments > 1 ? `${t.name} (${t.installment}/${t.installments})` : t.name, t.category,
      t.expense_kind === 'fixa' ? 'Fixa' : 'Variável', t.payment_method ?? '-', t.status === 'paga' ? 'Paga' : 'Pendente', formatBRL(t.amount),
    ]) : [['-', 'Nenhuma despesa no período', '', '', '', '', '']],
    showFoot: 'lastPage',
    foot: exp.length ? [['', 'Total', '', '', '', '', formatBRL(expenses)]] : undefined,
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.8, textColor: TEXT, lineColor: [225, 232, 243], lineWidth: 0.1 },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: LIGHT, textColor: TEXT, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 253] },
    columnStyles: { 6: { halign: 'right' } },
  })
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10

  // Receitas
  const inc = txs.filter((t) => t.type === 'income').sort((a, b) => a.date.localeCompare(b.date))
  y = ensureSpace(doc, y, 30)
  y = sectionTitle(doc, y, 'Receitas')
  autoTable(doc, {
    startY: y,
    margin: { top: 22, left: M, right: M, bottom: 22 },
    head: [['Data', 'Fonte', 'Categoria', 'Status', 'Valor']],
    body: inc.length ? inc.map((t) => [formatDate(t.date), t.name, t.category, t.status === 'paga' ? 'Recebida' : 'A receber', formatBRL(t.amount)]) : [['-', 'Nenhuma receita no período', '', '', '']],
    showFoot: 'lastPage',
    foot: inc.length ? [['', 'Total', '', '', formatBRL(income)]] : undefined,
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.8, textColor: TEXT, lineColor: [225, 232, 243], lineWidth: 0.1 },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255] },
    footStyles: { fillColor: LIGHT, textColor: TEXT, fontStyle: 'bold' },
    columnStyles: { 4: { halign: 'right' } },
  })
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10

  // Metas
  const goals = data.goals.filter((g) => !g.archived).map((g) => goalStatus(g, data.goalContributions))
  if (goals.length) {
    y = ensureSpace(doc, y, 30)
    y = sectionTitle(doc, y, 'Metas financeiras')
    autoTable(doc, {
      startY: y,
      margin: { top: 22, left: M, right: M, bottom: 22 },
      head: [['Meta', 'Valor desejado', 'Acumulado', 'Progresso', 'Prazo', 'Previsão']],
      body: goals.map((s) => [s.goal.name, formatBRL(s.goal.target), formatBRL(s.saved), formatPercent(s.pct),
        s.goal.deadline ? formatDate(s.goal.deadline) : '-', s.reached ? 'Concluída' : s.eta ? monthLabel(s.eta, true) : '-']),
      styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.8, textColor: TEXT, lineColor: [225, 232, 243], lineWidth: 0.1 },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255] },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10
  }

  // Reserva de emergência
  y = ensureSpace(doc, y, 80)
  y = sectionTitle(doc, y, 'Evolução da reserva de emergência')
  const total = reserveTotal(data.reserveMovements.filter((r) => monthOf(r.date) <= to))
  const stages = reserveProgress(data.reserveGoals, total, data.settings?.reserve_monthly ?? 0, to)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...TEXT)
  doc.text(`Acumulado ao final do período: ${formatBRL(total)}   ·   Meta mensal: ${formatBRL(data.settings?.reserve_monthly ?? 0)}`, M, y + 1)
  y += 6
  stages.forEach((st, i) => {
    doc.setTextColor(...TEXT); doc.text(`Etapa ${i + 1}: ${formatBRL(st.goal.target)}`, M, y + 3)
    doc.setFillColor(...LIGHT); doc.roundedRect(M + 40, y, 100, 3.5, 1.2, 1.2, 'F')
    doc.setFillColor(...(st.reached ? INCOME : GOLD)); if (st.pct > 0) doc.roundedRect(M + 40, y, 100 * st.pct, 3.5, 1.2, 1.2, 'F')
    doc.setTextColor(...NAVY_SOFT); doc.text(`${formatPercent(st.pct)}${st.reached ? ' · concluída' : ''}`, M + 143, y + 3)
    y += 6.5
  })
  const evo = reserveEvolution(data.reserveMovements, months.slice(-12))
  if (evo.length > 1) {
    lineChart(doc, M, y + 4, W - 2 * M, 34, evo.map((e) => ({ label: monthLabel(e.month), v: e.total })), SAVING)
    y += 46
  }

  // Rodapé em todas as páginas
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setDrawColor(...GOLD); doc.setLineWidth(0.3)
    doc.line(M, H - 14, W - M, H - 14)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(...GOLD_DARK)
    doc.text(BRAND.nameUpper, M, H - 9.5)
    doc.setFont('helvetica', 'normal'); doc.setTextColor(...NAVY_SOFT)
    doc.text(`·  ${BRAND.signature}`, M + doc.getTextWidth(BRAND.nameUpper) + 1.5, H - 9.5)
    doc.text(`Página ${i} de ${pages}`, W - M, H - 9.5, { align: 'right' })
    if (i > 1) {
      monogram(doc, M, 8, 8)
      doc.setFont('times', 'bold'); doc.setFontSize(10); doc.setTextColor(...NAVY)
      doc.text('HH INVESTIMENTOS', M + 10, 13.5)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...NAVY_SOFT)
      doc.text(`Relatório financeiro · ${periodLabel}`, W - M, 13.5, { align: 'right' })
    }
  }
  return doc
}
