import type { Metadata } from 'next'
import { PerfilView } from './PerfilView'

export const metadata: Metadata = { title: 'Perfil e configurações' }

export default function PerfilPage() {
  return <PerfilView />
}
