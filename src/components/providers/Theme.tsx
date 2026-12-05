'use client'

import { useCallback, useEffect, useSyncExternalStore, type MouseEvent } from 'react'
import { THEME_BROWSER_COLOR, THEME_STORAGE_KEY, parseTheme, type Theme } from '@/lib/theme'

/*
 * Tema claro/escuro (identidade "Céu e lima").
 *
 * Quem manda é o atributo data-tema do <html>: o THEME_INIT_SCRIPT (src/lib/theme.ts) acerta ele antes da
 * primeira pintura, e este arquivo só lê e troca. Não precisa de provider: qualquer componente usa useTheme().
 * - Sem escolha salva, acompanha o aparelho (se a pessoa mudar o tema do celular, a Folyo muda junto).
 * - Outra aba trocou o tema: esta acompanha (evento "storage").
 * - A troca tem a animação do protótipo: a cor nova nasce do botão e se espalha em círculo
 *   (View Transitions). Com "reduzir movimento" ligado, troca na hora.
 */

const root = () => document.documentElement

function readTheme(): Theme {
  return parseTheme(root().getAttribute('data-tema')) ?? 'claro'
}

function savedTheme(): Theme | null {
  try {
    return parseTheme(window.localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return null
  }
}

function applyTheme(theme: Theme) {
  const html = root()
  html.setAttribute('data-tema', theme)
  // Telas ainda no visual antigo (src/styles/themes.css) leem data-theme.
  html.setAttribute('data-theme', theme)
  html.style.colorScheme = theme === 'escuro' ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_BROWSER_COLOR[theme])
}

function subscribe(notify: () => void) {
  const mo = new MutationObserver(notify)
  mo.observe(root(), { attributes: true, attributeFilter: ['data-tema'] })
  return () => mo.disconnect()
}

/** Troca o tema com a animação em círculo saindo do ponto (x, y) da tela. */
function switchTheme(next: Theme, x: number, y: number) {
  if (next === readTheme()) return
  const html = root()
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!still && typeof document.startViewTransition === 'function') {
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const vt = document.startViewTransition(() => applyTheme(next))
    vt.ready
      .then(() => {
        html.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
          { duration: 620, easing: 'cubic-bezier(.7,0,.2,1)', pseudoElement: '::view-transition-new(root)' },
        )
      })
      .catch(() => {})
    return
  }
  if (!still) {
    // Sem View Transitions: as cores fazem a transição suave (classe tema-trans em src/styles/fy/tema.css).
    html.classList.add('tema-trans')
    window.setTimeout(() => html.classList.remove('tema-trans'), 650)
  }
  applyTheme(next)
}

/** Avisa quem mostra a escolha do tema (Perfil › Aparência) que ela mudou nesta aba. */
const CHOICE_EVENT = 'folyo:tema'

function subscribeChoice(notify: () => void) {
  window.addEventListener(CHOICE_EVENT, notify)
  window.addEventListener('storage', notify)
  return () => {
    window.removeEventListener(CHOICE_EVENT, notify)
    window.removeEventListener('storage', notify)
  }
}

/**
 * Escolha de tema da pessoa: 'claro', 'escuro' ou 'auto' (sem escolha salva: segue o aparelho).
 * No servidor vale null (a escolha fica no navegador). `choose('auto')` apaga a escolha e volta ao tema do aparelho.
 */
export function useThemeChoice() {
  const choice = useSyncExternalStore(subscribeChoice, () => savedTheme() ?? 'auto', () => null)
  const { setTheme } = useTheme()
  const choose = useCallback(
    (next: Theme | 'auto', from?: { x: number; y: number }) => {
      if (next !== 'auto') return setTheme(next, from)
      try {
        window.localStorage.removeItem(THEME_STORAGE_KEY)
      } catch {}
      window.dispatchEvent(new Event(CHOICE_EVENT))
      const device = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro'
      switchTheme(device, from?.x ?? innerWidth - 40, from?.y ?? 40)
    },
    [setTheme],
  )
  return { choice, choose }
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, readTheme, () => 'claro' as Theme)

  // Outra aba mudou o tema, ou (sem escolha salva) o aparelho mudou: acompanha.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== THEME_STORAGE_KEY) return
      const t = parseTheme(e.newValue)
      if (t) switchTheme(t, innerWidth - 40, 40)
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onDevice = () => {
      if (!savedTheme()) switchTheme(mq.matches ? 'escuro' : 'claro', innerWidth - 40, 40)
    }
    window.addEventListener('storage', onStorage)
    mq.addEventListener('change', onDevice)
    return () => {
      window.removeEventListener('storage', onStorage)
      mq.removeEventListener('change', onDevice)
    }
  }, [])

  /** Escolhe um tema e salva neste navegador. `from` = de onde a animação nasce (o botão clicado). */
  const setTheme = useCallback((next: Theme, from?: { x: number; y: number }) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // Sem localStorage (aba anônima, por exemplo): o tema vale só até fechar a aba.
    }
    window.dispatchEvent(new Event(CHOICE_EVENT))
    switchTheme(next, from?.x ?? innerWidth - 40, from?.y ?? 40)
  }, [])

  return { theme, setTheme }
}

/** Botão sol/lua do protótipo (o visual está em .tema-tg, src/styles/fy/tema.css). */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, setTheme } = useTheme()
  const dark = theme === 'escuro'
  const toggle = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setTheme(dark ? 'claro' : 'escuro', { x: r.left + r.width / 2, y: r.top + r.height / 2 })
  }
  return (
    <button
      type="button"
      className={'tema-tg ' + className}
      aria-pressed={dark}
      aria-label={dark ? 'Modo escuro ativo. Mudar para o modo claro' : 'Modo claro ativo. Mudar para o modo escuro'}
      title={dark ? 'Mudar para o modo claro' : 'Mudar para o modo escuro'}
      onClick={toggle}
      // O servidor não sabe o tema: o rótulo certo só existe no navegador.
      suppressHydrationWarning
    >
      <svg className="tg-sol" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4.2" />
        <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
      </svg>
      <svg className="tg-lua" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />
      </svg>
    </button>
  )
}
