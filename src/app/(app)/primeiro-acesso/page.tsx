import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirectIfOnboarded } from '@/lib/data/user'
import { OnboardingView } from './OnboardingView'

export const metadata: Metadata = { title: 'Primeiro acesso' }

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

/**
 * Quem já respondeu vai para o início, a não ser que tenha vindo de "Editar respostas" (?editar=1).
 * Não protege dados (isso é do banco); só evita mostrar o primeiro acesso de novo sem querer.
 */
async function Gate({ searchParams }: Props) {
  const { editar } = await searchParams
  if (editar === '1') return null
  return await redirectIfOnboarded()
}

export default function PrimeiroAcessoPage({ searchParams }: Props) {
  return (
    <>
      <Suspense fallback={null}>
        <Gate searchParams={searchParams} />
      </Suspense>
      {/* Suspense: a tela lê ?editar=1 do endereço. */}
      <Suspense fallback={null}>
        <OnboardingView />
      </Suspense>
    </>
  )
}
