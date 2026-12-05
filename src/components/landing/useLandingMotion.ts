'use client'

import { useEffect, useRef } from 'react'

/**
 * Movimentos da landing (copiados do protótipo). Só mexem em classes e variáveis CSS do próprio DOM, sem estado do React:
 * - topo: fica "scrolled" (pílula clara) depois de 40 px de rolagem;
 * - menu em pílula: a pílula marca a seção que está no meio da tela e visita o item sob o mouse;
 * - céu do topo e do convite final: acompanham o cursor (--mx/--my) e a rolagem (--sp, --z);
 * - "Como funciona": abre (--open) e as três telas entram por etapas (st1…st4);
 * - títulos com .wipe se revelam (--w); o texto da fundadora acende palavra por palavra;
 * - botões: o preenchimento nasce do ponto do mouse (--x/--y), "press" no clique e os magnéticos (.mag) seguem o cursor.
 * Com "reduzir movimento": nada se mexe, só o menu continua marcando a seção atual.
 */
export function useLandingMotion() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = ref.current
    if (!root) return
    const offs: (() => void)[] = []
    const on = <T extends EventTarget>(t: T, ev: string, fn: EventListener, o?: AddEventListenerOptions) => {
      t.addEventListener(ev, fn, o)
      offs.push(() => t.removeEventListener(ev, fn, o))
    }
    const mm = (q: string) => window.matchMedia(q).matches
    const still = mm('(prefers-reduced-motion: reduce)')
    const fine = mm('(hover: hover) and (pointer: fine)')
    const $ = <E extends Element = HTMLElement>(s: string) => root.querySelector<E & HTMLElement>(s)
    const $$ = (s: string) => Array.from(root.querySelectorAll<HTMLElement>(s))
    const clamp = (v: number) => Math.max(0, Math.min(1, v))

    // Botões: ponto de entrada do preenchimento + resposta ao clique.
    on(root, 'pointerover', (e) => {
      const b = (e.target as Element).closest?.<HTMLElement>('.btn')
      if (!b) return
      const r = b.getBoundingClientRect()
      const p = e as PointerEvent
      b.style.setProperty('--x', p.clientX - r.left + 'px')
      b.style.setProperty('--y', p.clientY - r.top + 'px')
    })
    on(root, 'pointerdown', (e) => {
      const b = (e.target as Element).closest?.<HTMLElement>('.btn')
      if (!b) return
      b.classList.remove('press')
      void b.offsetWidth
      b.classList.add('press')
      window.setTimeout(() => b.classList.remove('press'), 650)
    })

    const bar = $('.topbar')
    const barState = () => bar?.classList.toggle('scrolled', (window.scrollY || document.documentElement.scrollTop || 0) > 40)
    on(window, 'scroll', barState, { passive: true })
    barState()

    const nl = $('.nl')
    const ind = nl?.querySelector<HTMLElement>('.ind') ?? null
    const secIds = ['como-funciona', 'cursos', 'portfolio-gratis', 'sobre', 'faq']
    const secs = secIds.map((id) => [id, root.querySelector<HTMLElement>('#' + id)] as const).filter((x): x is readonly [string, HTMLElement] => !!x[1])
    let ativo: HTMLElement | null = null
    let hovering = false
    /** Põe a pílula sob um item; `marca` = também vira o item atual (aria-current). */
    const pill = (a: HTMLElement | null, marca = true) => {
      if (!ind || !nl) return
      if (marca && a !== ativo) {
        ativo?.removeAttribute('aria-current')
        ativo = a
        if (a) {
          a.setAttribute('aria-current', 'location')
          if (nl.scrollWidth > nl.clientWidth + 2) nl.scrollTo({ left: Math.max(0, a.offsetLeft - 24), behavior: still ? 'auto' : 'smooth' })
        }
      }
      if (!a) {
        ind.style.opacity = '0'
        return
      }
      ind.style.width = a.offsetWidth + 'px'
      ind.style.transform = 'translateX(' + a.offsetLeft + 'px)'
      ind.style.opacity = '1'
    }
    const currentSection = () => {
      const vh = window.innerHeight || 800
      let cur: string | null = null
      secs.forEach(([id, el]) => {
        const r = el.getBoundingClientRect()
        if (r.top < vh * 0.45 && r.bottom > vh * 0.45) cur = id
      })
      return cur ? nl?.querySelector<HTMLElement>(`a[href="#${cur}"]`) ?? null : null
    }

    if (still) {
      const upd = () => {
        if (!hovering) pill(currentSection())
      }
      on(window, 'scroll', upd, { passive: true })
      on(window, 'resize', upd)
      upd()
      return () => offs.forEach((f) => f())
    }

    root.classList.add('mo')
    let raf2 = requestAnimationFrame(() => (raf2 = requestAnimationFrame(() => root.classList.add('loaded'))))
    offs.push(() => cancelAnimationFrame(raf2))

    const hero = $('.hero')
    const como = $('.opn')
    const story = $('.story')
    const cta = $('.cta')
    const lit = $('.lit')
    const wipes = $$('.wipe')
    const words = lit ? Array.from(lit.querySelectorAll<HTMLElement>('.wd')) : []
    let lastStage = -1
    let lastLit = -1
    let raf = 0

    const frame = () => {
      raf = 0
      const vh = window.innerHeight || 800
      if (nl && !hovering) pill(currentSection())
      if (hero) {
        const r = hero.getBoundingClientRect()
        hero.style.setProperty('--sp', clamp(-r.top / r.height).toFixed(3))
      }
      if (como) {
        const r = como.getBoundingClientRect()
        como.style.setProperty('--open', clamp((vh - r.top) / (vh * 0.55)).toFixed(3))
      }
      wipes.forEach((w) => {
        const r = w.getBoundingClientRect()
        w.style.setProperty('--w', clamp((vh * 0.95 - r.top) / (vh * 0.38)).toFixed(3))
      })
      if (story) {
        const r = story.getBoundingClientRect()
        let stage: number
        let p: number
        if (window.innerWidth > 900) {
          p = clamp((vh * 0.82 - r.top) / (r.height + vh * 0.2))
          stage = p > 0.74 ? 4 : p > 0.54 ? 3 : p > 0.32 ? 2 : p > 0.1 ? 1 : 0
        } else {
          const t = (k: number) => story.querySelector(`[data-m="${k}"]`)?.getBoundingClientRect().top ?? 1e9
          const t1 = t(1)
          const t2 = t(2)
          const t3 = t(3)
          stage = t3 < vh * 0.65 ? 4 : t2 < vh * 0.42 ? 3 : t2 < vh * 0.7 ? 2 : t1 < vh * 0.65 ? 1 : 0
          p = stage / 4
        }
        story.style.setProperty('--rp', p.toFixed(3))
        if (stage !== lastStage) {
          lastStage = stage
          for (let i = 1; i <= 4; i++) story.classList.toggle('st' + i, stage >= i)
        }
      }
      if (lit && words.length) {
        const r = lit.getBoundingClientRect()
        const n = Math.round(clamp((vh * 0.82 - r.top) / (r.height + vh * 0.3)) * words.length * 1.1)
        if (n !== lastLit) {
          lastLit = n
          words.forEach((w, i) => w.classList.toggle('on', i < n))
        }
      }
      if (cta) {
        const r = cta.getBoundingClientRect()
        const z = clamp((vh - r.top) / vh)
        cta.style.setProperty('--z', z.toFixed(3))
        cta.classList.toggle('show', z > 0.38)
      }
    }
    const req = () => {
      if (!raf) raf = requestAnimationFrame(frame)
    }
    on(window, 'scroll', req, { passive: true })
    on(window, 'resize', req)
    frame()
    offs.push(() => raf && cancelAnimationFrame(raf))

    if (fine) {
      // Profundidade do céu seguindo o cursor (topo e convite final).
      ;[hero, cta].forEach((sec) => {
        if (!sec) return
        on(sec, 'pointermove', (e) => {
          const r = sec.getBoundingClientRect()
          const p = e as PointerEvent
          sec.style.setProperty('--mx', (((p.clientX - r.left) / r.width) * 2 - 1).toFixed(3))
          sec.style.setProperty('--my', (((p.clientY - r.top) / r.height) * 2 - 1).toFixed(3))
        })
        on(sec, 'pointerleave', () => {
          sec.style.setProperty('--mx', '0')
          sec.style.setProperty('--my', '0')
        })
      })
      // Botões magnéticos.
      $$('.mag').forEach((b) => {
        on(b, 'pointermove', (e) => {
          const r = b.getBoundingClientRect()
          const p = e as PointerEvent
          const dx = p.clientX - (r.left + r.width / 2)
          const dy = p.clientY - (r.top + r.height / 2)
          b.style.transform = `translate(${(dx * 0.18).toFixed(1)}px,${(dy * 0.3).toFixed(1)}px)`
        })
        on(b, 'pointerleave', () => {
          b.style.transform = ''
        })
      })
      // Pílula do menu visita o item sob o mouse.
      if (nl && ind) {
        nl.querySelectorAll<HTMLElement>('a').forEach((a) =>
          on(a, 'pointerenter', () => {
            hovering = true
            pill(a, false)
          }),
        )
        on(nl, 'pointerleave', () => {
          hovering = false
          req()
        })
      }
    }
    return () => offs.forEach((f) => f())
  }, [])

  return ref
}
