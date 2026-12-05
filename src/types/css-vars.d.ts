import 'react'

/**
 * Variáveis CSS (--alguma-coisa) direto no style dos componentes, como o protótipo da Gigi faz o tempo todo
 * (ex.: style={{ '--d': '.3s' }} para o atraso de uma animação). Sem isto, o TypeScript recusa a chave.
 */
declare module 'react' {
  interface CSSProperties {
    [key: `--${string}`]: string | number | undefined
  }
}
