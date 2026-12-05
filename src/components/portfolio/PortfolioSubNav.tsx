import Link from 'next/link'

/*
 * Sub-navegação do "Meu portfólio" (protótipo da Gigi): Portfólio, Currículo, Identidade e compartilhamento,
 * Documentos e versões. Enquanto o Meu portfólio do visual novo não chega, "Portfólio" leva à prévia do
 * perfil público (/publico) e as outras duas abas aparecem como "em breve".
 */
export function PortfolioSubNav({ current }: { current: 'portfolio' | 'curriculo' }) {
  return (
    <nav className="sub" aria-label="Meu portfólio">
      <Link href="/publico" className={current === 'portfolio' ? 'on' : undefined} aria-current={current === 'portfolio' ? 'page' : undefined}>
        Portfólio
      </Link>
      <Link href="/curriculo" className={current === 'curriculo' ? 'on' : undefined} aria-current={current === 'curriculo' ? 'page' : undefined}>
        Currículo
      </Link>
      <span className="em-breve" aria-disabled="true" title="Em breve">
        Identidade e compartilhamento
      </span>
      <span className="em-breve" aria-disabled="true" title="Em breve">
        Documentos e versões
      </span>
      <span className="gratis">Gratuito · sem marca d&apos;água</span>
    </nav>
  )
}
