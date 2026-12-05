/**
 * Temas da Folyo: Claro e Escuro (identidade "Céu e lima").
 *
 * - No primeiro acesso vale o tema do aparelho (prefers-color-scheme). Depois que a pessoa usa o
 *   botão sol/lua, a escolha fica salva neste navegador (localStorage) e vale para todas as páginas.
 * - O tema vira o atributo `data-tema` no <html> (o CSS novo, src/styles/fy/tema.css, lê esse atributo).
 * - Enquanto houver telas no visual antigo, o mesmo valor também vai para `data-theme` (src/styles/themes.css).
 *   Quando a última tela antiga sair, isso pode ser removido.
 */
export const THEMES = ['claro', 'escuro'] as const
export type Theme = (typeof THEMES)[number]

export const THEME_STORAGE_KEY = 'folyo.tema'
/** Chave da versão anterior (três temas). Lida uma vez para não perder a escolha de quem já tinha. */
export const LEGACY_THEME_STORAGE_KEY = 'folyo-theme'

/** Cor da barra do navegador no celular (meta theme-color) em cada tema. */
export const THEME_BROWSER_COLOR: Record<Theme, string> = {
  claro: '#F4F4F4',
  escuro: '#080C11',
}

/** Só "claro" e "escuro" valem; qualquer outra coisa é "sem escolha". */
export function parseTheme(value: unknown): Theme | null {
  return value === 'claro' || value === 'escuro' ? value : null
}

/**
 * Script que roda no <head>, ANTES da primeira pintura de qualquer página, para a tela já abrir no
 * tema certo (sem piscar o claro antes de virar escuro). Precisa continuar em uma linha, sem
 * dependências: ele é inserido direto no HTML (é o único dangerouslySetInnerHTML do projeto, e é constante).
 */
export const THEME_INIT_SCRIPT = `try{var d=document.documentElement,k=${JSON.stringify(THEME_STORAGE_KEY)},t=null;try{t=localStorage.getItem(k);if(t!=='claro'&&t!=='escuro'){var o=localStorage.getItem(${JSON.stringify(LEGACY_THEME_STORAGE_KEY)});t=o==='claro'||o==='escuro'?o:null;if(t)localStorage.setItem(k,t)}}catch(e){t=null}if(!t)t=window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'escuro':'claro';d.setAttribute('data-tema',t);d.setAttribute('data-theme',t);d.style.colorScheme=t==='escuro'?'dark':'light';var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',t==='escuro'?${JSON.stringify(THEME_BROWSER_COLOR.escuro)}:${JSON.stringify(THEME_BROWSER_COLOR.claro)})}catch(e){}`
