import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { LogoMark } from './components/Logo'
import { useAuth } from './context/AuthContext'
import { DataProvider, useData } from './context/DataContext'
import { MonthProvider } from './context/MonthContext'
import { NotificationsProvider } from './context/NotificationsContext'
import { registerServiceWorker } from './lib/notifications/browser'
const About = lazy(() => import('./pages/About'))
const Budget = lazy(() => import('./pages/Budget'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
import Login from './pages/Login'
const Recurring = lazy(() => import('./pages/Recurring'))
const Reports = lazy(() => import('./pages/Reports'))
const Reserve = lazy(() => import('./pages/Reserve'))
const Settings = lazy(() => import('./pages/Settings'))
const TransactionsPage = lazy(() => import('./pages/Transactions'))
const Goals = lazy(() => import('./pages/Goals'))
const Cards = lazy(() => import('./pages/Cards'))
const Calendar = lazy(() => import('./pages/Calendar'))
const Insights = lazy(() => import('./pages/Insights'))
const Notifications = lazy(() => import('./pages/Notifications'))
const NotificationPrefs = lazy(() => import('./pages/NotificationPrefs'))
const Simulator = lazy(() => import('./pages/Simulator'))

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center bg-navy-950">
      <LogoMark size={64} className="animate-pulse" />
    </div>
  )
}

registerServiceWorker()

function Shell() {
  const { loading, error, reload, needsMigration } = useData()
  if (loading) return <Splash />
  return (
    <Layout>
      {error && (
        <div className="mb-4 rounded-xl border border-expense/30 bg-expense/5 p-3 text-sm text-expense">
          Algo deu errado ao falar com o banco de dados: {error}{' '}
          <button className="underline" onClick={reload}>Tentar de novo</button>
        </div>
      )}
      {needsMigration && (
        <div className="mb-4 rounded-xl border border-gold-300 bg-gold-50 p-3 text-sm text-gold-700 dark:bg-gold-400/10 dark:text-gold-300">
          Falta atualizar o banco de dados para usar metas e cartões: no Supabase, abra o SQL Editor, cole o arquivo
          <b> supabase/migracao-etapa-2.sql</b> e clique em Run. Depois recarregue esta página.
        </div>
      )}
      <Suspense fallback={<div className="py-20 text-center text-sm text-navy-400">Carregando…</div>}>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/receitas" element={<TransactionsPage key="income" type="income" />} />
        <Route path="/despesas" element={<TransactionsPage key="expense" type="expense" />} />
        <Route path="/recorrentes" element={<Recurring />} />
        <Route path="/orcamento" element={<Budget />} />
        <Route path="/reserva" element={<Reserve />} />
        <Route path="/metas" element={<Goals />} />
        <Route path="/cartoes" element={<Cards />} />
        <Route path="/calendario" element={<Calendar />} />
        <Route path="/inteligencia" element={<Insights />} />
        <Route path="/notificacoes" element={<Notifications />} />
        <Route path="/notificacoes/preferencias" element={<NotificationPrefs />} />
        <Route path="/alertas" element={<Navigate to="/notificacoes/preferencias" replace />} />
        <Route path="/simulador" element={<Simulator />} />
        <Route path="/relatorios" element={<Reports />} />
        <Route path="/configuracoes" element={<Settings />} />
        <Route path="/sobre" element={<About />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </Layout>
  )
}

export default function App() {
  const { ready, signedIn } = useAuth()
  if (!ready) return <Splash />
  if (!signedIn) return <Login />
  return (
    <DataProvider>
      <MonthProvider>
        <NotificationsProvider>
          <Shell />
        </NotificationsProvider>
      </MonthProvider>
    </DataProvider>
  )
}
