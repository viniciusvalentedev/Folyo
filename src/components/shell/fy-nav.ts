/**
 * Navegação da área logada no visual novo (protótipo da Gigi): as 5 áreas do menu em pílula
 * e da barra de baixo no celular. Perfil e configurações ficam no menu da conta (avatar).
 */
export type FyNavItem = {
  to: string
  label: string
  /** Rótulo curto da barra do celular. */
  short: string
  /** Desenho do ícone da barra do celular (traço, 24 × 24, igual ao protótipo). */
  icon: string
  /** Outras rotas que contam como esta área (o item fica marcado nelas). */
  also?: string[]
}

export const FY_NAV: FyNavItem[] = [
  { to: '/inicio', label: 'Início', short: 'Início', icon: 'M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z', also: ['/objetivos'] },
  { to: '/cursos', label: 'Explorar cursos', short: 'Explorar', icon: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M20 20l-4-4', also: ['/aula', '/carrinho', '/comprar', '/finalizar'] },
  { to: '/progresso', label: 'Meu progresso', short: 'Progresso', icon: 'M4 20V10 M10 20V4 M16 20v-7 M21 20H3', also: ['/competencias'] },
  { to: '/projetos', label: 'Projetos e certificados', short: 'Projetos', icon: 'M4 6.5h6l2 2h8V19H4z', also: ['/certificados'] },
  // Enquanto a tela "Meu portfólio" não existe, o item leva ao currículo (que no protótipo fica dentro do portfólio).
  { to: '/curriculo', label: 'Meu portfólio', short: 'Portfólio', icon: 'M4 5h16v10H4z M9 19h6 M12 15v4', also: ['/portfolio', '/publico'] },
]

const under = (path: string, base: string) => path === base || path.startsWith(base + '/')

/** Item do menu que corresponde à rota atual (ou null em telas de fora das 5 áreas, como o perfil). */
export function activeNav(path: string | null): FyNavItem | null {
  if (!path) return null
  return FY_NAV.find((n) => under(path, n.to) || n.also?.some((a) => under(path, a))) ?? null
}

/** Variações do topo por tela (no protótipo, cada página tinha largura e espaçamento um pouco diferentes). */
export function topVariant(path: string | null): string {
  if (!path) return ''
  if (under(path, '/inicio')) return 'inicio'
  if (['/perfil', '/configuracoes', '/compras', '/curriculo', '/portfolio', '/publico'].some((b) => under(path, b))) return 'estreita compacta funnel'
  if (['/projetos', '/certificados'].some((b) => under(path, b))) return 'estreita'
  return ''
}
