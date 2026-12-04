// Cotação atual do dólar (usada pela tela de Alertas). Pública, sem dados pessoais.
import { fetchDollar } from './_alertas-core.js'

export default async function handler(req, res) {
  const q = await fetchDollar()
  res.setHeader('Cache-Control', 's-maxage=300')
  return q ? res.status(200).json(q) : res.status(502).json({ erro: 'Cotação indisponível' })
}
