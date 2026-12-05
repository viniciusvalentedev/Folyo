'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, useTransition, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { resendConfirmationAction, signInAction, signUpAction, type AuthFormState } from '@/app/(auth)/actions'
import { Captcha, captchaEnabled } from '@/app/(auth)/Captcha'
import { FolyoLogo } from '@/components/brand/Logo'
import { useFocusTrap } from '@/lib/a11y'

/*
 * Janelas de criar conta (em 3 etapas) e de entrar, iguais às do protótipo da landing, mas de verdade:
 * - quem cria a conta e quem confere a senha é o servidor (signUpAction / signInAction, com limites por IP e por e-mail);
 * - o "não sou um robô" é o CAPTCHA da Cloudflare (Turnstile), conferido pelo Supabase;
 * - a senha nunca fica guardada no navegador: só existe no campo enquanto a janela está aberta.
 */

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/
/** E-mail: parte local sem espaços/pontos duplicados + domínio com ponto e final de 2+ letras. */
const emailOk = (v: string) => EMAIL_RE.test(v) && !/\.\./.test(v) && !/^\.|\.@/.test(v)
const DOMAINS = ['gmail.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'yahoo.com']

/** Sugestões de domínio: completam o que a pessoa digitou (nunca trocam o endereço). */
function emailSuggestions(v: string) {
  const x = v.trim()
  if (!x || /\s/.test(x)) return []
  const at = x.indexOf('@')
  if (at === 0 || (at > -1 && x.indexOf('@', at + 1) > -1)) return []
  const local = at < 0 ? x : x.slice(0, at)
  const dom = at < 0 ? '' : x.slice(at + 1).toLowerCase()
  if (!local) return []
  return DOMAINS.filter((d) => d.startsWith(dom) && d !== dom).map((d) => ({ ini: local + '@' + dom, fim: d.slice(dom.length), v: local + '@' + d }))
}

const passwordReqs = (p: string) => [p.length >= 8, /[A-Z]/.test(p), /[0-9]/.test(p)]
const fill = (v: string, n: number) => Math.min(v.length / n, 1).toFixed(2)
const css = (o: Record<string, string | number>) => o as CSSProperties

/** Título que entra palavra por palavra (classe .w do protótipo). */
function Words({ text, step = 0.06, className = 'q' }: { text: string; step?: number; className?: string }) {
  const words = text.split(' ')
  return (
    <h2 className={className}>
      {words.map((w, i) => (
        <span key={i}>
          {i > 0 && ' '}
          <span className="w">
            <span style={i ? css({ '--d': (i * step).toFixed(2) + 's' }) : undefined}>{w}</span>
          </span>
        </span>
      ))}
    </h2>
  )
}

function Arrow() {
  return (
    <span className="ico">
      <span className="ar">
        <svg className="ic" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style={{ strokeWidth: 2.2 }}>
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </span>
    </span>
  )
}

/** Botão do protótipo: o texto "rola" para cima no hover (duas cópias, a segunda só para o efeito). */
function BtnLabel({ children }: { children: string }) {
  return (
    <span className="lbl">
      <span>{children}</span>
      <span aria-hidden="true">{children}</span>
    </span>
  )
}

function FieldError({ text }: { text?: string }) {
  if (!text) return null
  return (
    <p className="em" role="alert">
      <b>!</b>
      {text}
    </p>
  )
}

function Eye({ visible, onClick }: { visible: boolean; onClick: () => void }) {
  return (
    <button type="button" className={'eye' + (visible ? ' vis' : '')} aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'} onClick={onClick}>
      <svg className="ic" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
        <path className="lid" d="M3 3l18 18" />
      </svg>
    </button>
  )
}

function CloseX({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="xb" aria-label={label} onClick={onClick}>
      <i />
      <i />
    </button>
  )
}

/** Moldura das duas janelas: abre em círculo a partir do clique, fecha com animação, prende o foco. */
function Overlay({
  label,
  origin,
  closing,
  onClose,
  cardClass,
  children,
}: {
  label: string
  origin: { x: number; y: number }
  closing: boolean
  onClose: () => void
  cardClass: string
  children: ReactNode
}) {
  // Teclado: o Tab fica dentro da janela, Esc fecha e o foco volta para o botão que abriu.
  const trap = useFocusTrap<HTMLDivElement>(true, onClose)
  // Enquanto a janela está aberta, a página de trás não rola.
  useEffect(() => {
    const html = document.documentElement
    const before = html.style.overflow
    html.style.overflow = 'hidden'
    return () => {
      html.style.overflow = before
    }
  }, [])
  return (
    <div className={'ov' + (closing ? ' fech' : '')} style={css({ '--ox': origin.x + 'px', '--oy': origin.y + 'px' })} role="dialog" aria-modal="true" aria-label={label}>
      <div className="bd" aria-hidden="true" onClick={onClose} />
      <div className={cardClass} ref={trap}>
        {children}
      </div>
    </div>
  )
}

/** Leva o foco para o campo principal da etapa depois da animação de entrada. */
function useAutoFocus(key: unknown, delay: number) {
  useEffect(() => {
    const t = window.setTimeout(() => {
      document.querySelector<HTMLInputElement>('.ov [data-auto]')?.focus({ preventScroll: true })
    }, delay)
    return () => window.clearTimeout(t)
  }, [key, delay])
}

type Step = 1 | 2 | 3 | 5

export function SignUpDialog({ origin, onClose }: { origin: { x: number; y: number }; onClose: () => void }) {
  const [step, setStep] = useState<Step>(1)
  const [leaving, setLeaving] = useState(false)
  const [closing, setClosing] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [err, setErr] = useState<Record<string, string>>({})
  const [tries, setTries] = useState(0)
  const [human, setHuman] = useState(!captchaEnabled)
  const [captchaRound, setCaptchaRound] = useState(0)
  const [sentNote, setSentNote] = useState('')
  const [pending, startTransition] = useTransition()
  const timer = useRef(0)
  useAutoFocus(step, step === 1 ? 750 : 420)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const close = () => {
    if (closing) return
    setClosing(true)
    timer.current = window.setTimeout(onClose, 480)
  }
  const goTo = (n: Step) => {
    if (leaving) return
    setLeaving(true)
    timer.current = window.setTimeout(() => {
      setStep(n)
      setLeaving(false)
      setErr({})
    }, 320)
  }
  const field = (k: string) => {
    if (!err[k]) return
    const next = { ...err }
    delete next[k]
    setErr(next)
  }
  const fail = (e: Record<string, string>) => {
    setErr(e)
    setTries((t) => t + 1)
  }

  const validate = (s: Step) => {
    const e: Record<string, string> = {}
    if (s === 1 && name.trim().length < 2) e.nome = 'Conta pra gente como você se chama.'
    if (s === 2) {
      if (!email.trim()) e.email = 'Precisamos do seu e-mail para criar a conta.'
      else if (!emailOk(email.trim())) e.email = 'Hmm, esse e-mail parece incompleto. Confira o que vem depois do @.'
    }
    if (s === 3) {
      if (!passwordReqs(password).every(Boolean)) e.s1 = 'Sua senha precisa cumprir os três requisitos.'
      if (!human) e.hum = 'Espere a verificação anti-robô terminar.'
    }
    return e
  }

  const submit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    if (leaving || pending) return
    const e = validate(step)
    if (Object.keys(e).length) return fail(e)
    if (step === 1) return goTo(2)
    if (step === 2) return goTo(3)
    // Etapa 3: o servidor cria a conta. O formulário leva nome, e-mail, senha e o comprovante do CAPTCHA.
    const fd = new FormData(ev.currentTarget)
    fd.set('name', name.trim())
    fd.set('email', email.trim())
    startTransition(async () => {
      const r: AuthFormState = await signUpAction({}, fd)
      setCaptchaRound((n) => n + 1)
      if (r.sent) return goTo(5)
      const fe = r.errors ?? {}
      if (fe.name) {
        setStep(1)
        return fail({ nome: fe.name })
      }
      if (fe.email) {
        setStep(2)
        return fail({ email: fe.email })
      }
      fail({ s1: fe.password ?? r.message ?? 'Não foi possível criar a conta agora. Tente de novo em alguns minutos.' })
    })
  }

  const resend = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    const fd = new FormData(ev.currentTarget)
    fd.set('email', email.trim())
    startTransition(async () => {
      const r = await resendConfirmationAction({}, fd)
      setCaptchaRound((n) => n + 1)
      setSentNote(r.message ?? '')
    })
  }

  const shk = tries % 2 ? ' shkA' : ' shkB'
  const fld = (k: string) => 'fld' + (err[k] ? ' bad' + shk : '')
  const first = name.trim().split(/\s+/)[0] || ''
  const reqs = passwordReqs(password)
  const sugs = emailSuggestions(email)
  const n = name.length
  const nameSize = n <= 8 ? 'clamp(54px,8.5vw,92px)' : n <= 14 ? 'clamp(46px,7vw,76px)' : n <= 22 ? 'clamp(36px,5.2vw,58px)' : 'clamp(28px,4vw,42px)'

  return (
    <Overlay label="Criar conta na Folyo" origin={origin} closing={closing} onClose={close} cardClass={'card' + (step === 5 ? ' fim' : '') + (leaving ? ' sai' : '')}>
      {step !== 5 ? (
        <form className="frm" noValidate onSubmit={submit}>
          <div className="top">
            <div className="prog" aria-hidden="true">
              {[1, 2, 3].map((i) => (
                <span key={i} className={'seg' + (i === step ? ' on' : i < step ? ' ok' : '')} />
              ))}
            </div>
            <span className="stl">Etapa {step} de 3</span>
            <CloseX label="Fechar cadastro" onClick={close} />
          </div>
          <div className="stage">
            {step === 1 && (
              <div>
                <h2 className="q xl">
                  <span className="w">
                    <span>Prazer,</span>
                  </span>
                </h2>
                <div className="fl" style={css({ '--d': '.35s' })}>
                  <div className={fld('nome')} style={css({ '--f': fill(name, 10) })}>
                    <label htmlFor="cad-nome" className="lab" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
                      Seu nome
                    </label>
                    <input
                      id="cad-nome"
                      data-auto="1"
                      className="bin"
                      type="text"
                      autoComplete="given-name"
                      placeholder="seu nome"
                      maxLength={40}
                      value={name}
                      style={css({ '--nf': nameSize })}
                      onChange={(e) => {
                        setName(e.target.value.slice(0, 40))
                        field('nome')
                      }}
                    />
                    <div className="ul">
                      <i />
                    </div>
                  </div>
                  <FieldError text={err.nome} />
                  <p className="hint">Como você gosta de ser chamado(a)?</p>
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <Words text="Como podemos encontrar você?" />
                <div className="fl ml" style={css({ '--d': '.3s' })}>
                  <div className={fld('email')} style={css({ '--f': fill(email, 18) })}>
                    <label htmlFor="cad-email" className="lab">
                      Seu e-mail
                    </label>
                    <input
                      id="cad-email"
                      data-auto="1"
                      className="min"
                      type="text"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder="voce@email.com"
                      maxLength={254}
                      value={email}
                      onChange={(e) => {
                        const v = e.target.value.trim()
                        setEmail(v ? v.charAt(0).toLowerCase() + v.slice(1) : v)
                        field('email')
                      }}
                    />
                    <div className="ul">
                      <i />
                    </div>
                  </div>
                  {sugs.length > 0 && (
                    <div className="sug" role="group" aria-label="Sugestões para completar o e-mail">
                      {sugs.map((g) => (
                        <button
                          key={g.v}
                          type="button"
                          className="sg"
                          onClick={() => {
                            setEmail(g.v)
                            field('email')
                          }}
                        >
                          <span className="sg-d">{g.ini}</span>
                          <b>{g.fim}</b>
                        </button>
                      ))}
                    </div>
                  )}
                  <FieldError text={err.email} />
                </div>
                <p className="hint fl" style={css({ '--d': '.42s' })}>
                  Usamos seu e-mail só para a sua conta e avisos importantes.
                </p>
              </div>
            )}

            {step === 3 && (
              <div>
                <Words text="Crie sua senha" step={0.07} />
                <div className="fl ml" style={css({ '--d': '.3s' })}>
                  <div className={fld('s1')} style={css({ '--f': fill(password, 8) })}>
                    <label htmlFor="cad-s1" className="lab">
                      Criar senha
                    </label>
                    <div className="pw">
                      <input
                        id="cad-s1"
                        name="password"
                        data-auto="1"
                        className="min"
                        type={showPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="••••••••"
                        maxLength={72}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value)
                          field('s1')
                        }}
                      />
                      <Eye visible={showPw} onClick={() => setShowPw(!showPw)} />
                    </div>
                    <div className="ul">
                      <i />
                    </div>
                  </div>
                  <div className="rqs">
                    {(['8+ caracteres', '1 letra maiúscula', '1 número'] as const).map((t, i) => (
                      <span key={t} className={'rq' + (reqs[i] ? ' ok' : '')}>
                        <i />
                        {t}
                      </span>
                    ))}
                  </div>
                  <FieldError text={err.s1} />
                </div>
                <div className="fl" style={css({ '--d': '.58s' })}>
                  {/* No protótipo era um "não sou um robô" de mentira; aqui é o CAPTCHA de verdade. */}
                  <Captcha action="signup" resetSignal={captchaRound} onReady={setHuman} />
                  <FieldError text={err.hum} />
                  <p className="note">
                    Ao criar a conta, você concorda com os{' '}
                    <Link href="/termos" target="_blank">
                      Termos de Uso
                    </Link>{' '}
                    e com a{' '}
                    <Link href="/privacidade" target="_blank">
                      Política de Privacidade
                    </Link>
                    .
                  </p>
                </div>
              </div>
            )}
          </div>
          <div className="act">
            {(step === 2 || step === 3) && (
              <button type="button" className="vb" onClick={() => goTo((step - 1) as Step)}>
                ← Voltar
              </button>
            )}
            <span style={{ flex: 1 }} />
            <button type="submit" className="btn lime big" disabled={pending} aria-busy={pending}>
              <BtnLabel>{step === 3 ? (pending ? 'Criando sua conta…' : 'Criar minha conta') : 'Próximo'}</BtnLabel>
              <Arrow />
            </button>
          </div>
        </form>
      ) : (
        <form className="frm" noValidate onSubmit={resend}>
          <div className="top">
            <span style={{ flex: 1 }} />
            <CloseX label="Fechar" onClick={close} />
          </div>
          <div className="stage">
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '14px' }}>
              <span className="okc" aria-hidden="true">
                <svg className="ic" width="30" height="30" viewBox="0 0 24 24" style={{ strokeWidth: 2.6 }}>
                  <path className="tick" d="M5 12l5 5L20 7" />
                </svg>
              </span>
              <Words text={`Tudo pronto pra decolar, ${first}!`} step={0.07} className="q" />
              <p className="proto fl" style={css({ margin: 0, '--d': '.45s' })} role="status">
                Enviamos um link para <b>{email}</b>. Abra o e-mail e toque em <b>Confirmar meu e-mail</b> para ativar a conta
                (olhe também o spam). Depois, três perguntas rápidas deixam a Folyo com a sua cara.
              </p>
              {sentNote && (
                <p className="note" role="status">
                  {sentNote}
                </p>
              )}
              <div className="fl" style={css({ '--d': '.55s' })}>
                <Captcha action="resend" resetSignal={captchaRound} onReady={setHuman} />
                <button type="submit" className="btn deep" disabled={pending || !human} style={{ minHeight: '52px', marginTop: '10px' }}>
                  <BtnLabel>{pending ? 'Reenviando…' : 'Reenviar e-mail'}</BtnLabel>
                </button>
              </div>
            </div>
          </div>
        </form>
      )}
    </Overlay>
  )
}

export function SignInDialog({ origin, onClose, onSignUp }: { origin: { x: number; y: number }; onClose: () => void; onSignUp: () => void }) {
  const [closing, setClosing] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [err, setErr] = useState<Record<string, string>>({})
  const [tries, setTries] = useState(0)
  const [human, setHuman] = useState(!captchaEnabled)
  const [captchaRound, setCaptchaRound] = useState(0)
  const [pending, startTransition] = useTransition()
  const timer = useRef(0)
  useAutoFocus('entrar', 450)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const close = () => {
    if (closing) return
    setClosing(true)
    timer.current = window.setTimeout(onClose, 420)
  }
  const fail = (e: Record<string, string>) => {
    setErr(e)
    setTries((t) => t + 1)
  }
  const field = (k: string) => {
    if (!err[k]) return
    const next = { ...err }
    delete next[k]
    setErr(next)
  }

  const submit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    if (pending) return
    const e: Record<string, string> = {}
    if (!email.trim()) e.email = 'Digite o e-mail da sua conta.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) e.email = 'Hmm, esse e-mail parece incompleto.'
    if (!password) e.senha = 'Digite sua senha.'
    else if (!human) e.senha = 'Espere a verificação anti-robô terminar.'
    if (Object.keys(e).length) return fail(e)
    const fd = new FormData(ev.currentTarget)
    fd.set('email', email.trim())
    // Deu certo: o servidor já manda para o início (ou para a página que a pessoa tentou abrir).
    startTransition(async () => {
      const r = await signInAction({}, fd)
      setCaptchaRound((n) => n + 1)
      const fe = r.errors ?? {}
      if (fe.email) return fail({ email: fe.email })
      fail({ senha: fe.password ?? r.message ?? 'Não foi possível entrar agora. Tente de novo em alguns minutos.' })
    })
  }

  const shk = tries % 2 ? ' shkA' : ' shkB'
  const fld = (k: string) => 'fld' + (err[k] ? ' bad' + shk : '')
  return (
    <Overlay label="Entrar na Folyo" origin={origin} closing={closing} onClose={close} cardClass="card">
      <form className="frm" noValidate onSubmit={submit}>
        <div className="top">
          <FolyoLogo height={28} style={{ height: '28px', width: 'auto' }} />
          <CloseX label="Fechar" onClick={close} />
        </div>
        <div className="stage">
          <div>
            <Words text="Que bom te ver de novo!" />
            <div className="fl ml" style={css({ '--d': '.3s' })}>
              <div className={fld('email')} style={css({ '--f': fill(email, 18) })}>
                <label htmlFor="lg-email" className="lab">
                  E-mail
                </label>
                <input
                  id="lg-email"
                  name="email"
                  data-auto="1"
                  className="min"
                  type="text"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="voce@email.com"
                  maxLength={254}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value.trim())
                    field('email')
                  }}
                />
                <div className="ul">
                  <i />
                </div>
              </div>
              <FieldError text={err.email} />
            </div>
            <div className="fl ml" style={css({ '--d': '.42s' })}>
              <div className={fld('senha')} style={css({ '--f': fill(password, 8) })}>
                <label htmlFor="lg-senha" className="lab">
                  Senha
                </label>
                <div className="pw">
                  <input
                    id="lg-senha"
                    name="password"
                    className="min"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    maxLength={72}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      field('senha')
                    }}
                  />
                  <Eye visible={showPw} onClick={() => setShowPw(!showPw)} />
                </div>
                <div className="ul">
                  <i />
                </div>
              </div>
              <FieldError text={err.senha} />
              <div className="lgf">
                <Link className="lkb" href="/esqueci-senha">
                  Esqueci minha senha
                </Link>
              </div>
            </div>
            <div className="fl" style={css({ '--d': '.55s', marginTop: '18px' })}>
              <Captcha action="login" resetSignal={captchaRound} onReady={setHuman} />
            </div>
          </div>
        </div>
        <div className="act">
          <span style={{ fontSize: '14px' }}>
            Ainda não tem conta?{' '}
            <button type="button" className="lkb" onClick={onSignUp}>
              Criar conta grátis
            </button>
          </span>
          <span style={{ flex: 1 }} />
          <button type="submit" className="btn lime big" disabled={pending} aria-busy={pending}>
            <BtnLabel>{pending ? 'Entrando…' : 'Entrar'}</BtnLabel>
            <Arrow />
          </button>
        </div>
      </form>
    </Overlay>
  )
}
