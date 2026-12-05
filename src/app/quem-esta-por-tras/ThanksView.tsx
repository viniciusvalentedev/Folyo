'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

/*
 * Carta da fundadora (protótipo da Gigi, artboard "Quem está por trás disso?").
 * Os textos são os rascunhos do protótipo: a Giovanna confere se é assim que ela fala. A parte "sua história"
 * só entra quando ela escrever (no protótipo, ficava escondida enquanto era um espaço a preencher).
 * O canto dobrado abre o bilhete. No protótipo ele podia trazer um cupom guardado na conta; isso depende do
 * banco (cupons por conta) e entra depois: por enquanto o bilhete vem sem cupom, exatamente como o protótipo
 * mostra quando não há cupom ativo.
 */
const TEXT = {
  titulo: 'Quem está por trás disso?',
  abertura:
    'Oi, eu sou a Giovanna, a pessoa por trás da Folyo. Se você chegou até aqui, é porque foi curiosa(o) o bastante para clicar num link pequenininho no rodapé. Gostei de você.',
  agradecimento:
    'Obrigada por estar aqui. A Folyo ainda é pequena e está sendo construída com calma e com cuidado, e cada pessoa que testa, sugere e reclama ajuda a deixá-la melhor.',
  assinatura: 'Giovanna',
}

export function ThanksView() {
  const params = useSearchParams()
  const [open, setOpen] = useState(params.get('bilhete') === '1')
  const title = useRef<HTMLHeadingElement>(null)

  // Ao abrir, o foco vai para o bilhete (e a página rola até ele).
  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => {
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      title.current?.focus({ preventScroll: true })
      title.current?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' })
    }, 80)
    return () => window.clearTimeout(t)
  }, [open])

  return (
    <div className="fy fy-agr fy-pg">
      <main className="pg">
        <div className="top">
          <Link className="marca" href="/" aria-label="Folyo, voltar para a página inicial">
            folyo
          </Link>
          <Link className="volta" href="/">
            ← Voltar à Folyo
          </Link>
        </div>
        <article className="carta" aria-labelledby="agr-t">
          <h1 id="agr-t">{TEXT.titulo}</h1>
          <p>{TEXT.abertura}</p>
          <p>{TEXT.agradecimento}</p>
          <p className="assina">{TEXT.assinatura}</p>
          <button
            type="button"
            className="dobra"
            aria-label="Um canto de papel dobrado, no fim da carta. Abrir"
            aria-expanded={open}
            aria-controls="bilhete"
            onClick={() => setOpen(!open)}
          >
            <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
              <path d="M62 2v40c0 12-8 20-20 20H2z" fill="#FBEFD0" stroke="#131313" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
              <path d="M62 2L2 62" stroke="#131313" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="3 5" />
              <path d="M42 62c0-12 8-20 20-20" fill="none" stroke="#131313" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        </article>
        {open && (
          <section className="bil" id="bilhete" aria-labelledby="bil-t">
            <h2 id="bil-t" tabIndex={-1} ref={title}>
              Você achou o bilhete.
            </h2>
            <p>Dessa vez o bilhete veio sem cupom. Mesmo assim, obrigada por procurar com tanto cuidado.</p>
          </section>
        )}
      </main>
    </div>
  )
}
