import type { Metadata } from 'next'
import { CvView } from './CvView'

export const metadata: Metadata = { title: 'Currículo' }

export default function CurriculoPage() {
  return <CvView />
}
