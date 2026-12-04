import type { TableName } from '../types'
import { supabase } from './supabase'

/** Acesso genérico às tabelas. Supabase quando configurado; localStorage no modo demonstração. */
export interface Store {
  list<T>(table: TableName): Promise<T[]>
  insert<T>(table: TableName, rows: Partial<T>[]): Promise<T[]>
  update<T>(table: TableName, id: string, patch: Partial<T>): Promise<T>
  remove(table: TableName, id: string): Promise<void>
}

/** Tabelas onde inserir algo repetido é simplesmente ignorado. */
const CONFLICT: Partial<Record<TableName, string>> = {
  transactions: 'recurring_id,recurring_month',
  notifications: 'user_id,key',
}

const supabaseStore = (): Store => {
  const db = supabase!
  return {
    async list<T>(table: TableName) {
      const { data, error } = await db.from(table).select('*').order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as T[]
    },
    async insert<T>(table: TableName, rows: Partial<T>[]) {
      if (rows.length === 0) return []
      const conflict = CONFLICT[table]
      const q = conflict
        ? db.from(table).upsert(rows as object[], { onConflict: conflict, ignoreDuplicates: true })
        : db.from(table).insert(rows as object[])
      const { data, error } = await q.select('*')
      if (error) throw error
      return (data ?? []) as T[]
    },
    async update<T>(table: TableName, id: string, patch: Partial<T>) {
      const { data, error } = await db.from(table).update(patch as object).eq('id', id).select('*').single()
      if (error) throw error
      return data as T
    },
    async remove(table: TableName, id: string) {
      const { error } = await db.from(table).delete().eq('id', id)
      if (error) throw error
    },
  }
}

const KEY = 'mcf-demo-db'
const localStore = (): Store => {
  const read = (): Record<string, Record<string, unknown>[]> => {
    try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} }
  }
  const write = (db: Record<string, unknown>) => localStorage.setItem(KEY, JSON.stringify(db))
  return {
    async list<T>(table: TableName) { return (read()[table] ?? []) as T[] },
    async insert<T>(table: TableName, rows: Partial<T>[]) {
      const db = read()
      const list = db[table] ?? []
      const keys = new Set(table === 'notifications' ? list.map((r) => r.key) : [])
      const fresh = table === 'notifications' ? rows.filter((r) => !keys.has((r as Record<string, unknown>).key)) : rows
      const created = fresh.map((r) => ({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...r }))
      db[table] = [...list, ...created]
      write(db)
      return created as T[]
    },
    async update<T>(table: TableName, id: string, patch: Partial<T>) {
      const db = read()
      let out: unknown
      db[table] = (db[table] ?? []).map((r) => (r.id === id ? (out = { ...r, ...patch }) : r)) as Record<string, unknown>[]
      write(db)
      return out as T
    },
    async remove(table: TableName, id: string) {
      const db = read()
      db[table] = (db[table] ?? []).filter((r) => r.id !== id)
      write(db)
    },
  }
}

export const store: Store = supabase ? supabaseStore() : localStore()
export const resetDemo = () => localStorage.removeItem(KEY)
