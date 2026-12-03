import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { LogoMark } from './components/Logo'
import { useAuth } from './context/AuthContext'
import { DataProvider, useData } from './context/DataContext'
import { MonthProvider } from './context/MonthContext'
const About = lazy(() => import('./pages/About'))
const Budget = lazy(() => import('./pages/Budget'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
import Login from './pages/Login'
const Recurring = lazy(() => import('./pages/Recurring'))
const Reports = lazy(() => import('./pages/Reports'))
const Reserve = lazy(() => import('./pages/Reserve'))
const Settings = lazy(() => import('./pages/Settings'))
const TransactionsPage = lazy(() => import('./pages/Transactions'))

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center bg-navy-950">
      <LogoMark size={64} className="animate-pulse" />
    </div>
  )
}

function Shell() {
  const { loading, error, reload } = useData()
  if (loading) return <Splash />
  return (
    <Layout>
      {error && (
        <div className="mb-4 rounded-xl border border-expense/30 bg-expense/5 p-3 text-sm text-expense">
          Algo deu errado ao falar com o banco de dados: {error}{' '}
          <button className="underline" onClick={reload}>Tentar de novo</button>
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
        <Shell />
      </MonthProvider>
    </DataProvider>
  )
}
