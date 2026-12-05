import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ThanksView } from './ThanksView'

export const metadata: Metadata = {
  title: 'Quem está por trás disso?',
  description: 'Um bilhete da Giovanna, a pessoa por trás da Folyo.',
}

/** "Quem está por trás disso?" (link pequenininho no rodapé da landing): a carta da fundadora e o bilhete escondido. */
export default function ThanksPage() {
  return (
    // Suspense: a tela lê ?bilhete=1 do endereço (abre já com o bilhete aberto).
    <Suspense fallback={null}>
      <ThanksView />
    </Suspense>
  )
}
