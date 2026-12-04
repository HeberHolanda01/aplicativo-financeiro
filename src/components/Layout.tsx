import {
  ArrowDownCircle, ArrowUpCircle, BarChart3, Bell, BellRing, Brain, Calculator, CalendarDays, CreditCard, Flag, LayoutDashboard, LogOut, Menu, Moon, PiggyBank, Repeat, Settings, Sun, Target, X,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useNotifications } from '../context/NotificationsContext'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { isDemo } from '../lib/supabase'
import { Logo, LogoMark, Signature } from './Logo'

const NAV = [
  { to: '/', label: 'Painel', icon: LayoutDashboard },
  { to: '/receitas', label: 'Receitas', icon: ArrowUpCircle },
  { to: '/despesas', label: 'Despesas', icon: ArrowDownCircle },
  { to: '/recorrentes', label: 'Recorrentes', icon: Repeat },
  { to: '/orcamento', label: 'Orçamento', icon: Target },
  { to: '/reserva', label: 'Reserva', icon: PiggyBank },
  { to: '/metas', label: 'Metas', icon: Flag },
  { to: '/cartoes', label: 'Cartões', icon: CreditCard },
  { to: '/calendario', label: 'Calendário', icon: CalendarDays },
  { to: '/inteligencia', label: 'Inteligência', icon: Brain },
  { to: '/relatorios', label: 'Relatórios', icon: BarChart3 },
  { to: '/notificacoes', label: 'Notificações', icon: BellRing },
  { to: '/simulador', label: 'Simulador', icon: Calculator },
  { to: '/configuracoes', label: 'Configurações', icon: Settings },
]
const MOBILE_MAIN = ['/', '/receitas', '/despesas', '/notificacoes']

export function Layout({ children }: { children: ReactNode }) {
  const { theme, toggle } = useTheme()
  const { email, signOut } = useAuth()
  const [moreOpen, setMoreOpen] = useState(false)
  const { pathname } = useLocation()
  const { unread, list, markRead } = useNotifications()
  const urgent = list.find((n) => n.priority === 'urgente' && !n.read_at)
  const bell = () => (
    <Link to="/notificacoes" className="relative rounded-lg p-2 text-navy-200 hover:bg-white/10" aria-label={`Notificações${unread ? `: ${unread} não lidas` : ''}`}>
      <Bell size={18} />
      {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-expense px-1 text-[10px] font-semibold leading-4 text-white">{unread > 99 ? '99+' : unread}</span>}
    </Link>
  )

  const link = (active: boolean) =>
    `flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${
      active ? 'bg-white/10 text-white shadow-[inset_2px_0_0_var(--color-gold-400)]' : 'text-navy-200 hover:bg-white/5 hover:text-white'
    }`

  return (
    <div className="min-h-dvh lg:flex">
      {/* Menu lateral (computador) */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-navy-950 px-4 py-6 text-white lg:flex">
        <div className="px-2"><Logo light /></div>
        <nav className="mt-7 flex-1 space-y-0.5 overflow-y-auto">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => link(isActive)}>
              <Icon size={18} strokeWidth={1.75} /> {label}
              {to === '/notificacoes' && unread > 0 && <span className="ml-auto rounded-full bg-expense px-1.5 text-[10px] font-semibold text-white">{unread}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-3 border-t border-white/10 pt-4">
          <div className="flex items-center justify-between px-2">
            <span className="truncate text-xs text-navy-300" title={email ?? ''}>{email}</span>
            <div className="flex gap-1">
              <button onClick={toggle} className="rounded-lg p-1.5 text-navy-300 hover:bg-white/10 hover:text-white" aria-label="Alternar tema">
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
              {!isDemo && (
                <button onClick={signOut} className="rounded-lg p-1.5 text-navy-300 hover:bg-white/10 hover:text-white" aria-label="Sair">
                  <LogOut size={16} />
                </button>
              )}
            </div>
          </div>
          <div className="px-2 text-[11px] leading-relaxed text-navy-400">
            <div className="font-semibold tracking-[0.16em] text-gold-400">HH INVESTIMENTOS</div>
            Criado e desenvolvido por Héber Holanda.
          </div>
        </div>
      </aside>

      <div className="flex min-h-dvh flex-1 flex-col">
        {/* Barra superior (celular) */}
        <header className="sticky top-0 z-30 flex items-center justify-between bg-navy-950 px-4 py-3 text-white lg:hidden">
          <Logo compact light />
          <div className="flex items-center">
            {bell()}
            <button onClick={toggle} className="rounded-lg p-2 text-navy-200" aria-label="Alternar tema">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        {isDemo && (
          <div className="bg-gold-100 px-4 py-2 text-center text-xs text-gold-700 dark:bg-gold-400/10 dark:text-gold-300">
            Modo demonstração: os dados ficam só neste navegador. Configure o Supabase para salvar na nuvem e sincronizar.
          </div>
        )}

        {urgent && pathname !== '/notificacoes' && (
          <div className="flex items-center gap-3 bg-expense px-4 py-2.5 text-sm text-white">
            <BellRing size={16} className="shrink-0" />
            <Link to={urgent.link ?? '/notificacoes'} onClick={() => markRead(urgent)} className="min-w-0 flex-1 truncate"><b>{urgent.title}</b> <span className="opacity-90">· {urgent.message}</span></Link>
            <button onClick={() => markRead(urgent)} className="shrink-0 rounded-md px-2 py-0.5 text-xs underline-offset-2 hover:underline">Ok, entendi</button>
          </div>
        )}
        <main key={pathname} className="fade-in mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:pb-10">
          {children}
        </main>

        <footer className="hidden border-t border-navy-100 px-6 py-4 lg:block dark:border-navy-800">
          <Signature className="mx-auto max-w-6xl" />
        </footer>
        <footer className="px-4 pb-24 pt-2 text-center lg:hidden"><Signature /></footer>
      </div>

      {/* Navegação inferior (celular) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-navy-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden dark:border-navy-800 dark:bg-navy-950/95">
        {NAV.filter((n) => MOBILE_MAIN.includes(n.to)).map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex flex-col items-center gap-0.5 py-2.5 text-[11px] ${isActive ? 'text-gold-600 dark:text-gold-300' : 'text-navy-400'}`}>
            <Icon size={20} strokeWidth={1.75} /> {label}
          </NavLink>
        ))}
        <button onClick={() => setMoreOpen(true)} className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] text-navy-400">
          <Menu size={20} strokeWidth={1.75} /> Mais
        </button>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-50 bg-navy-950/50 lg:hidden" onClick={() => setMoreOpen(false)}>
          <div className="fade-in absolute inset-x-0 bottom-0 rounded-t-3xl bg-navy-950 p-5 pb-8 text-white" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2"><LogoMark size={28} /><span className="font-brand text-lg font-bold">Menu</span></div>
              <button onClick={() => setMoreOpen(false)} aria-label="Fechar"><X size={20} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {NAV.filter((n) => !MOBILE_MAIN.includes(n.to)).map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} onClick={() => setMoreOpen(false)} className={({ isActive }) => link(isActive)}>
                  <Icon size={18} strokeWidth={1.75} /> {label}
                </NavLink>
              ))}
              {!isDemo && (
                <button onClick={signOut} className={link(false)}><LogOut size={18} strokeWidth={1.75} /> Sair</button>
              )}
            </div>
            <p className="mt-5 text-[11px] text-navy-400"><span className="font-semibold tracking-[0.16em] text-gold-400">HH INVESTIMENTOS</span> · Criado e desenvolvido por Héber Holanda.</p>
          </div>
        </div>
      )}
    </div>
  )
}
