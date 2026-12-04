import { BarChart3, BellRing, Brain, Calculator, CalendarDays, CreditCard, FileDown, Flag, Lock, PiggyBank, Repeat, Smartphone, Target } from 'lucide-react'
import { LogoMark } from '../components/Logo'
import { BRAND } from '../lib/brand'
import { formatDate } from '../lib/dates'
import { isDemo } from '../lib/supabase'

const FEATURES = [
  { icon: BarChart3, title: 'Painel e relatórios', text: 'Indicadores e gráficos calculados automaticamente a cada lançamento.' },
  { icon: Repeat, title: 'Recorrências', text: 'Contas fixas e salário lançados sozinhos todos os meses.' },
  { icon: Target, title: 'Orçamento', text: 'Distribuição da renda com alertas quando um limite é ultrapassado.' },
  { icon: PiggyBank, title: 'Reserva de emergência', text: 'Metas em etapas, progresso e previsão de conclusão.' },
  { icon: Flag, title: 'Metas e objetivos', text: 'Notebook, viagens, cursos: progresso e previsão de conclusão de cada sonho.' },
  { icon: CreditCard, title: 'Cartões e parcelas', text: 'Limite, faturas e parcelas futuras lançadas automaticamente.' },
  { icon: CalendarDays, title: 'Calendário financeiro', text: 'Recebimentos, vencimentos e parcelas em um só lugar.' },
  { icon: Brain, title: 'Inteligência financeira', text: 'Alertas e sugestões calculados com os seus dados reais.' },
  { icon: FileDown, title: 'Relatórios em PDF', text: 'Documento profissional com a marca HH Investimentos.' },
  { icon: BellRing, title: 'Notificações inteligentes', text: 'Avisos no celular e no navegador, só quando importa.' },
  { icon: Calculator, title: 'Simulador de compras', text: 'Veja o impacto de uma compra antes de fazer.' },
  { icon: Lock, title: 'Privacidade', text: 'Conta própria e dados protegidos: só você acessa suas informações.' },
  { icon: Smartphone, title: 'Computador e celular', text: 'Interface adaptada e dados sincronizados entre dispositivos.' },
]

export default function About() {
  return (
    <div className="mx-auto max-w-3xl">
      <section className="relative overflow-hidden rounded-3xl bg-navy-950 px-6 py-12 text-center text-white sm:px-12">
        <div className="pointer-events-none absolute left-1/2 top-0 size-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-400/15 blur-3xl" />
        <LogoMark size={88} className="relative mx-auto" />
        <h1 className="relative mt-6 font-brand text-4xl font-bold tracking-[0.08em] sm:text-5xl">HH <span className="text-gold-300">INVESTIMENTOS</span></h1>
        <p className="relative mt-2 text-sm italic text-gold-200">{BRAND.slogan}</p>
        <p className="relative mx-auto mt-6 max-w-xl text-navy-200">{BRAND.description}</p>
        <div className="relative mx-auto mt-8 h-px w-24 bg-gradient-to-r from-transparent via-gold-400 to-transparent" />
        <p className="relative mt-6 text-sm text-navy-200">Idealizada e desenvolvida por <span className="font-semibold text-white">{BRAND.author}</span>.</p>
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-2">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="card flex gap-3 p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold-100 text-gold-700 dark:bg-gold-400/15 dark:text-gold-300"><Icon size={18} /></span>
            <div><div className="font-medium">{title}</div><p className="text-sm text-navy-500 dark:text-navy-300">{text}</p></div>
          </div>
        ))}
      </section>

      <section className="card mt-6 grid gap-4 p-5 text-sm sm:grid-cols-3">
        <div><div className="text-xs text-navy-400">Versão</div><div className="font-medium">{BRAND.version}</div></div>
        <div><div className="text-xs text-navy-400">Última atualização</div><div className="font-medium">{formatDate(BRAND.updatedAt)}</div></div>
        <div><div className="text-xs text-navy-400">Armazenamento</div><div className="font-medium">{isDemo ? 'Neste navegador (demonstração)' : 'Nuvem segura (Supabase)'}</div></div>
      </section>

      <p className="mt-6 text-center text-xs text-navy-400">
        <span className="font-semibold tracking-[0.16em] text-gold-500">{BRAND.nameUpper}</span> · {BRAND.signature} © {BRAND.updatedAt.slice(0, 4)}
      </p>
    </div>
  )
}
