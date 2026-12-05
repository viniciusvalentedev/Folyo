import type { Metadata } from 'next'
import { ProfileView } from './ProfileView'

export const metadata: Metadata = { title: 'Perfil público' }

/**
 * Editor do perfil público (título, cidade, sobre você) no visual antigo. Saiu de /perfil, que agora é
 * "Perfil e configurações"; fica aqui até o Meu portfólio do visual novo assumir essa parte.
 */
export default function PerfilPublicoPage() {
  return <ProfileView />
}
