'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, Suspense, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { signOutAction } from '@/app/(auth)/actions'
import { FolyoLogo } from '@/components/brand/Logo'
import { PromoLaunchModal } from '@/components/cart/PromoLaunchModal'
import { useApp } from '@/components/providers/AppState'
import { useShop } from '@/components/providers/Shop'
import { ThemeToggle } from '@/components/providers/Theme'
import { RouteFocus, useMenuFocus } from '@/lib/a11y'
import { formatDayMonth, plural } from '@/lib/format'
import { FY_NAV, activeNav, topVariant } from './fy-nav'

/** Id do espaço do topo onde uma página pode colocar botões próprios (ex.: "Arrumar página" no Início). */
export const TOP_ACTIONS_ID = 'topo-acoes'

/** O espaço do topo (ou null antes de existir). Guardado pela moldura para as páginas usarem via <TopActions>. */
const TopSlot = createContext<HTMLElement | null>(null)
type SetSlot = (el: HTMLDivElement | null) => void

/** Coloca botões da página no topo, entre o menu e o sol/lua (como no protótipo). */
export function TopActions({ children }: { children: ReactNode }) {
  const slot = useContext(TopSlot)
  return slot ? createPortal(children, slot) : null
}

/**
 * Menu em pílula do topo. A pílula azul fica embaixo do item da página atual e desliza:
 * - ao trocar de página (o topo continua montado, então ela anda do item antigo até o novo);
 * - ao passar o mouse (visita o item e volta quando o mouse sai).
 * Com "reduzir movimento", fica parada.
 */
function CapsNav({ path }: { path: string | null }) {
  const current = activeNav(path)
  const navRef = useRef<HTMLElement>(null)
  const indRef = useRef<HTMLSpanElement>(null)
  /** Já foi medida uma vez? (a primeira posição aparece sem animação) */
  const placed = useRef(false)
  const [hover, setHover] = useState<string | null>(null)
  const target = hover ?? current?.to ?? null

  const place = useCallback(() => {
    const nav = navRef.current
    const ind = indRef.current
    if (!nav || !ind) return
    const el = target ? nav.querySelector<HTMLElement>(`[data-to="${target}"]`) : null
    // "pronta" = a pílula assumiu o lugar do fundo azul fixo do item atual.
    nav.classList.toggle('pronta', !!el && !!current)
    if (!el) return
    ind.style.transition = placed.current ? '' : 'none'
    ind.style.width = el.offsetWidth + 'px'
    ind.style.transform = `translateX(${el.offsetLeft}px)`
    placed.current = true
  }, [target, current])

  useLayoutEffect(place, [place])

  useEffect(() => {
    const again = () => {
      placed.current = false
      place()
    }
    window.addEventListener('resize', again)
    document.fonts?.ready.then(again).catch(() => {})
    return () => window.removeEventListener('resize', again)
  }, [place])

  return (
    <nav
      ref={navRef}
      className="caps"
      aria-label="Navegação da plataforma"
      onPointerLeave={() => setHover(null)}
    >
      <span className="ind" ref={indRef} aria-hidden="true" />
      {FY_NAV.map((n) => {
        const on = current?.to === n.to
        return (
          <Link
            key={n.to}
            href={n.to}
            data-to={n.to}
            className={'tb' + (on ? ' on' : '') + (hover === n.to ? ' sob' : '')}
            aria-current={on ? 'page' : undefined}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(n.to)}
            onClick={() => setHover(null)}
          >
            {n.label}
          </Link>
        )
      })}
    </nav>
  )
}

/** Carrinho no topo (o protótipo não tinha; mantido a pedido do Vini). O número vem do carrinho do servidor. */
function TopCart() {
  const { cart } = useShop()
  const n = cart.ready ? cart.count : 0
  return (
    <Link href="/carrinho" className="tema-tg top-ic" aria-label={n ? `Carrinho, ${plural(n, 'curso', 'cursos')}` : 'Carrinho'}>
      <svg className="ic" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 8h14l-1.2 12H6.2z M9 8V7a3 3 0 0 1 6 0v1" />
      </svg>
      {n > 0 && (
        // A chave muda com o número: a animação do contador roda de novo a cada mudança.
        <span key={n} className="top-n" aria-hidden="true">
          {n}
        </span>
      )}
    </Link>
  )
}

/** Sino com os avisos do aluno (o protótipo não tinha; mantido a pedido do Vini). */
function TopBell() {
  const { s, a } = useApp()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useMenuFocus(ref, open, close, '.cm-i')
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])
  const unread = s.notifications.filter((n) => !n.read).length
  return (
    <div className="conta" ref={ref}>
      <button
        type="button"
        className="tema-tg top-ic"
        aria-label={`Notificações${unread ? `, ${unread} não lidas` : ''}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen(!open)}
      >
        <svg className="ic" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z M10 20.5a2 2 0 0 0 4 0" />
        </svg>
        {unread > 0 && <i className="top-dot" aria-hidden="true" />}
      </button>
      {open && (
        <div className="conta-m nt-m" role="menu" aria-label="Notificações">
          <div className="nt-h">
            <b>Notificações</b>
            {unread > 0 && (
              <button type="button" className="nt-todas" onClick={a.markAllRead}>
                Marcar todas como lidas
              </button>
            )}
          </div>
          {s.notifications.length === 0 && <p className="nt-vazio">Tudo em dia por aqui.</p>}
          {s.notifications.slice(0, 6).map((n) => (
            <button
              key={n.id}
              type="button"
              role="menuitem"
              className={'cm-i nt-i' + (n.read ? '' : ' nova')}
              onClick={() => {
                a.markNotification(n.id)
                setOpen(false)
                if (n.to) router.push(n.to)
              }}
            >
              <span>{n.text}</span>
              <small>{formatDayMonth(n.date)}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Avatar com o menu da conta (perfil, painel da equipe e sair). */
function AccountMenu() {
  const { s } = useApp()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  // Teclado: o foco entra no menu, setas percorrem, Esc fecha e volta para o avatar.
  useMenuFocus(ref, open, close, '.cm-i')

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const initial = (s.user.first || s.user.name || 'F').trim().charAt(0).toUpperCase()
  return (
    <div className="conta" ref={ref}>
      <button type="button" className="me" aria-haspopup="menu" aria-expanded={open} aria-label="Abrir menu da conta" onClick={() => setOpen(!open)}>
        <span aria-hidden="true">{initial}</span>
      </button>
      {open && (
        <div className="conta-m" role="menu" aria-label="Conta">
          <div className="cm-h">
            <span className="cm-av" aria-hidden="true">
              {initial}
            </span>
            <span>
              <b>{s.user.name}</b>
              <small>{s.accountEmail}</small>
            </span>
          </div>
          <Link role="menuitem" className="cm-i" href="/perfil" onClick={close}>
            <svg className="ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
            </svg>
            Perfil e configurações
          </Link>
          {/* Só aparece para a equipe; quem protege o painel é o banco (papel + MFA). */}
          {s.role !== 'aluno' && (
            <Link role="menuitem" className="cm-i" href="/admin" onClick={close}>
              <svg className="ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z" />
                <path d="M9 12l2 2 4-4" />
              </svg>
              Painel administrativo
            </Link>
          )}
          <div className="cm-sep" aria-hidden="true" />
          {/* Sair de verdade: a sessão é encerrada no servidor. */}
          <form action={signOutAction} className="cm-form">
            <button type="submit" role="menuitem" className="cm-i">
              <svg className="ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h10" />
              </svg>
              Sair da conta
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

/** Barra de baixo no celular e tablet (até 1100 px): as mesmas 5 áreas, com ícone. */
function BottomBar({ path }: { path: string | null }) {
  const current = activeNav(path)
  return (
    <nav className="fbar" aria-label="Navegação principal">
      {FY_NAV.map((n) => {
        const on = current?.to === n.to
        return (
          <Link key={n.to} href={n.to} aria-current={on ? 'page' : undefined}>
            <i aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d={n.icon} />
              </svg>
            </i>
            {n.short}
          </Link>
        )
      })}
    </nav>
  )
}

function Header({ path, setSlot }: { path: string | null; setSlot: SetSlot }) {
  return (
    <div className={topVariant(path)}>
      <div className="pgtop">
        <a
          href="#main"
          className="pular"
          onClick={(e) => {
            e.preventDefault()
            document.getElementById('main')?.focus()
          }}
        >
          Pular para o conteúdo
        </a>
        <header className="top">
          <Link href="/inicio" className="marca" aria-label="Folyo, ir para o início">
            <FolyoLogo />
          </Link>
          <CapsNav path={path} />
          <div className="acoes" id={TOP_ACTIONS_ID} ref={setSlot} />
          <span className="lado">
            <TopCart />
            <TopBell />
            <ThemeToggle />
            <AccountMenu />
          </span>
        </header>
      </div>
    </div>
  )
}

function HeaderWithPath({ setSlot }: { setSlot: SetSlot }) {
  return <Header path={usePathname()} setSlot={setSlot} />
}

function BottomBarWithPath() {
  return <BottomBar path={usePathname()} />
}

/**
 * Moldura da área logada no visual novo: topo (logo, menu em pílula, sol/lua, conta), conteúdo e,
 * no celular, a barra de baixo. Substitui o menu lateral escuro do visual antigo.
 */
export function FyShell({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)
  return (
    <div className="fy fy-app">
      {/* Suspense: em rotas com parâmetros ainda desconhecidos, o item ativo aparece depois. */}
      <div className="fy-shell fy-pg">
        <Suspense fallback={<Header path={null} setSlot={setSlot} />}>
          <HeaderWithPath setSlot={setSlot} />
        </Suspense>
      </div>
      <main id="main" tabIndex={-1}>
        <TopSlot.Provider value={slot}>{children}</TopSlot.Provider>
      </main>
      <div className="fy-shell fy-pg">
        <Suspense fallback={<BottomBar path={null} />}>
          <BottomBarWithPath />
        </Suspense>
      </div>
      <Suspense fallback={null}>
        <PromoLaunchModal />
      </Suspense>
      <Suspense fallback={null}>
        <RouteFocus target="main" />
      </Suspense>
    </div>
  )
}
