import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ExploreView } from './ExploreView'

export const metadata: Metadata = { title: 'Explorar cursos' }

/** Suspense: a vista (biblioteca ou pasta de uma área) depende de ?area=, que só existe na visita. */
export default function CursosPage() {
  return (
    <Suspense fallback={null}>
      <ExploreView />
    </Suspense>
  )
}
