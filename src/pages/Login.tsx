import { useState, type FormEvent } from 'react'
import { LogoMark } from '../components/Logo'
import { Button, Label } from '../components/ui'
import { BRAND } from '../lib/brand'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [mode, setMode] = useState<'entrar' | 'criar'>('entrar')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setMsg(null)
    const { error, data } = mode === 'entrar'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } })
    setBusy(false)
    if (error) {
      const t = error.message.includes('Invalid login') ? 'E-mail ou senha incorretos.'
        : error.message.includes('already registered') ? 'Este e-mail já tem conta. Entre com sua senha.'
          : error.message.includes('Password should') ? 'A senha precisa ter pelo menos 6 caracteres.'
            : error.message
      setMsg({ ok: false, text: t })
    } else if (mode === 'criar' && !data.session) {
      setMsg({ ok: true, text: 'Conta criada! Confirme pelo link enviado ao seu e-mail e depois entre.' })
      setMode('entrar')
    }
  }

  async function forgot() {
    if (!supabase || !email) return setMsg({ ok: false, text: 'Digite seu e-mail primeiro.' })
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
    setMsg({ ok: true, text: 'Se o e-mail tiver conta, você receberá um link para redefinir a senha.' })
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-navy-950 p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -left-20 top-1/3 size-96 rounded-full bg-gold-400/10 blur-3xl" />
        <div className="relative flex items-center gap-3"><LogoMark size={44} /><span className="font-brand text-2xl font-bold tracking-wide">HH <span className="text-gold-300">Investimentos</span></span></div>
        <div className="relative">
          <h1 className="font-brand text-5xl font-bold leading-tight">{BRAND.slogan}</h1>
          <p className="mt-4 max-w-md text-navy-200">{BRAND.description}</p>
        </div>
        <p className="relative text-xs text-navy-400"><span className="font-semibold tracking-[0.16em] text-gold-400">{BRAND.nameUpper}</span> · {BRAND.signature}</p>
      </div>

      <div className="flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 text-center lg:hidden">
            <LogoMark size={64} className="mx-auto" />
            <div className="mt-3 font-brand text-2xl font-bold">HH <span className="text-gold-500">Investimentos</span></div>
            <p className="text-xs text-navy-400">{BRAND.slogan}</p>
          </div>
          <h2 className="text-2xl font-semibold">{mode === 'entrar' ? 'Entrar' : 'Criar conta'}</h2>
          <p className="mb-6 text-sm text-navy-500 dark:text-navy-300">{mode === 'entrar' ? 'Acesse seu painel financeiro.' : 'Leva menos de um minuto.'}</p>
          <form onSubmit={submit} className="space-y-4">
            <Label label="E-mail"><input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Label>
            <Label label="Senha"><input className="field" type="password" autoComplete={mode === 'entrar' ? 'current-password' : 'new-password'} minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required /></Label>
            {msg && <p className={`text-sm ${msg.ok ? 'text-income dark:text-income-dark' : 'text-expense'}`}>{msg.text}</p>}
            <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Aguarde…' : mode === 'entrar' ? 'Entrar' : 'Criar conta'}</Button>
          </form>
          <div className="mt-4 flex justify-between text-sm">
            <button className="text-gold-600 hover:underline dark:text-gold-300" onClick={() => { setMode(mode === 'entrar' ? 'criar' : 'entrar'); setMsg(null) }}>
              {mode === 'entrar' ? 'Criar uma conta' : 'Já tenho conta'}
            </button>
            {mode === 'entrar' && <button className="text-navy-400 hover:underline" onClick={forgot}>Esqueci a senha</button>}
          </div>
          <p className="mt-10 text-center text-xs text-navy-400 lg:hidden"><span className="font-semibold tracking-[0.14em] text-gold-500">{BRAND.nameUpper}</span><br />{BRAND.signature}</p>
        </div>
      </div>
    </div>
  )
}
