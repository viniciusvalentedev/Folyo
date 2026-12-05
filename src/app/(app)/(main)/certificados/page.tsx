import type { Metadata } from 'next'
import { ProjectsView } from '@/app/(app)/(main)/projetos/ProjectsView'

export const metadata: Metadata = { title: 'Certificados' }

/** Os certificados agora moram no mural de Projetos e certificados; aqui ele já abre na aba deles. */
export default function CertificadosPage() {
  return <ProjectsView initialTab="certificados" />
}
