import { Suspense } from 'react'
import { requireOnboarded } from '@/lib/data/user'

/**
 * Portão do primeiro acesso (roda no servidor). O do próprio primeiro acesso fica na página dele.
 * Não protege dados (isso é papel da camada de dados e do RLS); só garante
 * que o aluno passe pelo primeiro acesso uma vez, e nunca mais.
 */
export function RequireOnboarded() {
  return (
    <Suspense fallback={null}>
      <OnboardedCheck />
    </Suspense>
  )
}

async function OnboardedCheck() {
  return await requireOnboarded()
}
