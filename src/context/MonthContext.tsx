import { createContext, useContext, useState, type ReactNode } from 'react'
import { currentMonth } from '../lib/dates'

const Ctx = createContext<{ month: string; setMonth: (m: string) => void } | null>(null)

export function MonthProvider({ children }: { children: ReactNode }) {
  const [month, setMonth] = useState(currentMonth())
  return <Ctx.Provider value={{ month, setMonth }}>{children}</Ctx.Provider>
}

export function useMonth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useMonth fora do MonthProvider')
  return v
}
