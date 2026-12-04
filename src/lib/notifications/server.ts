// Ponto de entrada do motor de notificações para a Vercel (empacotado em api/_motor.js).
export { generateNotifications, normalizeData } from './engine'
export { mergePrefs, shouldPush } from './prefs'
export { PRIORITY_INFO } from './types'
export { fetchDollar, nowInBrazil, sendNtfy, tagFor } from './services'
