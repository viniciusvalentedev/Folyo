import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { getPublicConfig } from '@/lib/data/config'
import { SITE_NAME, SITE_URL } from '@/lib/seo'
import { THEME_INIT_SCRIPT } from '@/lib/theme'

import '@/styles/tokens.css'
import '@/styles/base.css'
import '@/styles/layout.css'
import '@/styles/components.css'
import '@/styles/pages/inicio.css'
import '@/styles/pages/explorar.css'
import '@/styles/pages/curso.css'
import '@/styles/pages/aula.css'
import '@/styles/pages/projetos.css'
import '@/styles/pages/curriculo.css'
import '@/styles/pages/progresso.css'
import '@/styles/pages/perfil.css'
import '@/styles/pages/publico.css'
import '@/styles/pages/certificados.css'
import '@/styles/pages/objetivos.css'
import '@/styles/pages/configuracoes.css'
import '@/styles/pages/entrada.css'
import '@/styles/pages/primeiro-acesso.css'
import '@/styles/pages/concluir-cadastro.css'
import '@/styles/pages/admin.css'
import '@/styles/pages/legal.css'
import '@/styles/pages/loja.css'
import '@/styles/pages/compras.css'
import '@/styles/pages/pagamento.css'
import '@/styles/responsive.css'
import '@/styles/motion.css'
import '@/styles/themes.css'
import '@/styles/fy/global.css'
import '@/styles/fy/tema.css'
import '@/styles/fy/shell.css'
import '@/styles/fy/landing.css'
import '@/styles/fy/agradecimentos.css'
import '@/styles/fy/primeiro-acesso.css'
import '@/styles/fy/inicio.css'
import '@/styles/fy/explorar.css'
import '@/styles/fy/progresso.css'
import '@/styles/fy/projetos.css'
import '@/styles/fy/perfil.css'
import '@/styles/fy/curriculo.css'

/*
 * Fontes servidas pelo próprio site (arquivos em src/app/fonts).
 * Assim o navegador do aluno não precisa falar com o Google Fonts:
 * mais rápido, mais privado e compatível com a política de segurança (CSP).
 */
const inter = localFont({
  src: './fonts/inter-latin-var.woff2',
  weight: '100 900',
  variable: '--font-inter',
  display: 'swap',
})

const poppins = localFont({
  src: [
    { path: './fonts/poppins-latin-500-normal.woff2', weight: '500' },
    { path: './fonts/poppins-latin-600-normal.woff2', weight: '600' },
    { path: './fonts/poppins-latin-700-normal.woff2', weight: '700' },
  ],
  variable: '--font-poppins',
  display: 'swap',
})

const mono = localFont({
  src: './fonts/jetbrains-mono-latin-var.woff2',
  weight: '100 800',
  variable: '--font-jetbrains-mono',
  display: 'swap',
})

/*
 * Fontes da identidade "Céu e lima" (protótipo da Gigi). As folhas novas (src/styles/fy) usam as variáveis.
 * Só as três que aparecem em quase toda tela são pré-carregadas; as outras baixam quando alguma tela usa.
 */
const bricolage = localFont({
  src: './fonts/bricolage-grotesque-latin-var.woff2',
  weight: '200 800',
  variable: '--font-bricolage',
  display: 'swap',
})

const fraunces = localFont({
  src: './fonts/fraunces-latin-italic-var.woff2',
  weight: '100 900',
  style: 'italic',
  variable: '--font-fraunces',
  display: 'swap',
})

const caveat = localFont({
  src: [
    { path: './fonts/caveat-latin-500-normal.woff2', weight: '500' },
    { path: './fonts/caveat-latin-700-normal.woff2', weight: '700' },
  ],
  variable: '--font-caveat',
  display: 'swap',
  preload: false,
})

const funnelDisplay = localFont({
  src: './fonts/funnel-display-latin-var.woff2',
  weight: '300 800',
  variable: '--font-funnel-display',
  display: 'swap',
  preload: false,
})

const funnelSans = localFont({
  src: './fonts/funnel-sans-latin-var.woff2',
  weight: '300 800',
  variable: '--font-funnel-sans',
  display: 'swap',
  preload: false,
})

const plexMono = localFont({
  src: [
    { path: './fonts/ibm-plex-mono-latin-400-normal.woff2', weight: '400' },
    { path: './fonts/ibm-plex-mono-latin-500-normal.woff2', weight: '500' },
  ],
  variable: '--font-plex-mono',
  display: 'swap',
  preload: false,
})

const fontVars = [inter, poppins, mono, bricolage, fraunces, caveat, funnelDisplay, funnelSans, plexMono].map((f) => f.variable).join(' ')

/** Nome e frase vêm das Configurações do painel (em cache; sem elas, valem os padrões da Folyo). */
export async function generateMetadata(): Promise<Metadata> {
  const config = await getPublicConfig()
  return {
    // Base dos endereços de imagem de compartilhamento e dos links canônicos.
    metadataBase: new URL(SITE_URL),
    applicationName: SITE_NAME,
    title: { default: config.name, template: `%s · ${config.name}` },
    description: config.tagline,
    // Padrão do site: NÃO indexar. Só a landing, os Termos e a Privacidade ligam a indexação
    // (publicRobots em src/lib/seo.ts), e só na produção. Telas de login e área do aluno ficam fechadas.
    robots: { index: false, follow: false },
    openGraph: { type: 'website', siteName: SITE_NAME, locale: 'pt_BR' },
    twitter: { card: 'summary_large_image' },
  }
}

export const viewport: Viewport = {
  // O script do tema troca esta cor para a do tema escolhido antes da primeira pintura.
  themeColor: '#F4F4F4',
  colorScheme: 'light dark',
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: o script do tema muda atributos do <html> antes do React chegar.
    <html lang="pt-BR" suppressHydrationWarning className={fontVars}>
      <head>
        {/* Roda antes da primeira pintura: a página já abre no tema certo (claro, escuro ou o do aparelho). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
