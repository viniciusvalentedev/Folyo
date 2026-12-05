import { RequireOnboarded } from '@/components/shell/OnboardingGate'
import { FyShell } from '@/components/shell/FyShell'

/** Páginas com a moldura completa (topo com o menu em pílula; no celular, a barra de baixo). */
export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <RequireOnboarded />
      <FyShell>{children}</FyShell>
    </>
  )
}
