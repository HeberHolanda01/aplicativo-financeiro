export type NotifCategory = 'vencimentos' | 'orcamento' | 'gastos' | 'saldo' | 'metas' | 'resumos' | 'sugestoes' | 'investimentos'
export type Priority = 'urgente' | 'alta' | 'normal' | 'baixa'
export type Frequency = 'tudo' | 'importantes' | 'essencial'

export interface NotifPrefs {
  /** Categorias geradas na central */
  categories: Record<NotifCategory, boolean>
  /** Categorias enviadas para o celular / navegador */
  push: Record<NotifCategory, boolean>
  frequency: Frequency
  quietStart: string // "22:00"
  quietEnd: string // "08:00"
  /** Urgentes podem tocar durante o horário silencioso */
  urgentInQuiet: boolean
  browser: boolean
  /** Dia do resumo semanal (0 = domingo … 6 = sábado) */
  weeklyDay: number
  /** % do limite do orçamento para o aviso de "perto do limite" */
  budgetWarnPct: number
}

export interface NotificationCandidate {
  key: string
  category: NotifCategory
  priority: Priority
  title: string
  message: string
  link?: string
  details?: { label: string; value: string }[]
}

export interface AppNotification extends NotificationCandidate {
  id: string
  pushed: boolean
  read_at: string | null
  created_at: string
}

export const CATEGORY_INFO: Record<NotifCategory, { label: string; description: string }> = {
  vencimentos: { label: 'Contas e faturas', description: 'Contas e faturas de cartão perto do vencimento ou atrasadas' },
  orcamento: { label: 'Orçamento', description: 'Categorias perto do limite ou ultrapassadas' },
  gastos: { label: 'Gastos', description: 'Despesas incomuns e comparação com meses anteriores' },
  saldo: { label: 'Saldo e previsão', description: 'Previsão do fim do mês e sinais de aperto financeiro' },
  metas: { label: 'Metas e reserva', description: 'Metas alcançadas e acompanhamento da reserva de emergência' },
  resumos: { label: 'Resumos', description: 'Resumo semanal e fechamento mensal' },
  sugestoes: { label: 'Sugestões', description: 'Dicas personalizadas para economizar' },
  investimentos: { label: 'Investimentos', description: 'Dólar abaixo do valor que você escolheu' },
}

export const PRIORITY_INFO: Record<Priority, { label: string; ntfy: number; rank: number }> = {
  urgente: { label: 'Urgente', ntfy: 5, rank: 0 },
  alta: { label: 'Alta', ntfy: 4, rank: 1 },
  normal: { label: 'Normal', ntfy: 3, rank: 2 },
  baixa: { label: 'Baixa', ntfy: 2, rank: 3 },
}
