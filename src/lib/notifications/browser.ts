/** Notificações do navegador (computador e celular), sempre respeitando a permissão dada pelo usuário. */
export const browserSupported = () => typeof window !== 'undefined' && 'Notification' in window

export function browserPermission(): NotificationPermission | 'unsupported' {
  return browserSupported() ? Notification.permission : 'unsupported'
}

export async function requestBrowserPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!browserSupported()) return 'unsupported'
  return Notification.requestPermission()
}

export async function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    try { await navigator.serviceWorker.register('/sw.js') } catch { /* sem service worker: segue sem */ }
  }
}

export async function showBrowserNotification(title: string, body: string, url = '/notificacoes', urgent = false) {
  if (!browserSupported() || Notification.permission !== 'granted') return
  const options: NotificationOptions = { body, icon: '/favicon.svg', badge: '/favicon.svg', tag: title, data: { url }, requireInteraction: urgent }
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
  if (reg) await reg.showNotification(title, options)
  else new Notification(title, options)
}
