import type { Transaction, TxType } from '../types'

export const EXPENSE_CATEGORIES = [
  'Academia',
  'Saúde',
  'Telefone e internet',
  'Assinaturas',
  'Lazer',
  'Restaurantes',
  'Mercado',
  'Compras',
  'Roupas',
  'Beleza e cuidados',
  'Educação',
  'Transporte',
  'Presentes',
  'Objetivos',
  'Outros',
]

export const INCOME_CATEGORIES = ['Salário', 'Renda extra', 'Freelance', 'Trabalho eventual', 'Outros']

export const PAYMENT_METHODS = ['Pix', 'Cartão de débito', 'Cartão de crédito', 'Dinheiro', 'Boleto', 'Transferência', 'Débito automático']

export function categoriesFor(type: TxType): string[] {
  return type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const KEYWORDS: Record<string, string[]> = {
  Academia: ['academia', 'smart fit', 'smartfit', 'crossfit', 'pilates', 'natacao', 'musculacao', 'gym'],
  Saúde: ['plano de saude', 'unimed', 'hapvida', 'amil', 'farmacia', 'drogaria', 'remedio', 'medico', 'consulta', 'exame', 'dentista', 'psicolog', 'terapia'],
  'Telefone e internet': ['celular', 'telefone', 'internet', 'vivo', 'claro', 'tim', 'oi ', 'fibra', 'recarga'],
  Assinaturas: ['netflix', 'spotify', 'prime video', 'amazon prime', 'disney', 'hbo', 'max', 'youtube premium', 'globoplay', 'icloud', 'google one', 'assinatura', 'deezer', 'chatgpt', 'claude'],
  Restaurantes: ['ifood', 'restaurante', 'lanche', 'lanchonete', 'pizza', 'hamburguer', 'burger', 'acai', 'sorvete', 'padaria', 'cafe', 'delivery', 'rappi', 'mcdonalds', 'bk'],
  Lazer: ['cinema', 'show', 'bar', 'festa', 'viagem', 'passeio', 'ingresso', 'balada', 'jogo', 'parque', 'teatro', 'steam', 'playstation', 'xbox'],
  Mercado: ['mercado', 'supermercado', 'atacadao', 'assai', 'carrefour', 'hortifruti', 'feira'],
  Compras: ['shopee', 'mercado livre', 'magalu', 'amazon', 'shein', 'aliexpress', 'americanas', 'loja'],
  Roupas: ['roupa', 'camisa', 'calca', 'vestido', 'tenis', 'sapato', 'renner', 'riachuelo', 'cea', 'zara'],
  'Beleza e cuidados': ['salao', 'cabelo', 'manicure', 'unha', 'maquiagem', 'perfume', 'boticario', 'natura', 'cosmetico', 'skincare', 'barbearia'],
  Educação: ['curso', 'livro', 'faculdade', 'escola', 'udemy', 'alura', 'apostila', 'mensalidade', 'ingles'],
  Transporte: ['uber', '99', 'onibus', 'metro', 'gasolina', 'combustivel', 'estacionamento', 'passagem'],
  Presentes: ['presente', 'aniversario', 'natal', 'lembranca'],
  Salário: ['salario', 'pagamento', 'holerite', 'ordenado'],
  Freelance: ['freela', 'freelance', 'projeto', 'cliente', 'job'],
  'Renda extra': ['extra', 'venda', 'vendi', 'bonus', 'comissao', 'cashback', 'rendimento'],
  'Trabalho eventual': ['bico', 'diaria', 'eventual', 'temporario'],
}

/**
 * Sugere uma categoria: primeiro olha os registros anteriores com nome parecido
 * (a categoria mais usada), depois as palavras-chave conhecidas.
 */
export function suggestCategory(name: string, type: TxType, history: Transaction[]): string | null {
  const n = normalize(name)
  if (n.length < 2) return null
  const allowed = new Set(categoriesFor(type))

  const sameType = history.filter((t) => t.type === type)
  const firstWord = n.split(' ')[0]
  const pick = (list: Transaction[]) => {
    const counts = new Map<string, number>()
    for (const t of list) if (allowed.has(t.category)) counts.set(t.category, (counts.get(t.category) ?? 0) + 1)
    let best: string | null = null
    let max = 0
    for (const [c, k] of counts) if (k > max) { best = c; max = k }
    return best
  }
  const exact = pick(sameType.filter((t) => normalize(t.name) === n))
  if (exact) return exact
  if (firstWord.length >= 3) {
    const similar = pick(sameType.filter((t) => normalize(t.name).split(' ')[0] === firstWord))
    if (similar) return similar
  }

  const padded = ` ${n} `
  for (const [cat, words] of Object.entries(KEYWORDS)) {
    if (!allowed.has(cat)) continue
    if (words.some((w) => padded.includes(` ${w.trim()}`) )) return cat
  }
  return null
}
