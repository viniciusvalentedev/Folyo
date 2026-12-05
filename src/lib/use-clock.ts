'use client'

import { useSyncExternalStore } from 'react'

const MINUTE = 60_000

function subscribe(onChange: () => void) {
  const id = setInterval(onChange, MINUTE / 2)
  return () => clearInterval(id)
}

const minuteNow = () => Math.floor(Date.now() / MINUTE)
const onServer = () => null

/**
 * Data e hora do APARELHO do aluno (vira o minuto sozinha). No servidor e durante a hidratação vale
 * null: o fuso do servidor não é o do aluno, então "Boa noite", a semana e o mapa de estudo só
 * aparecem no navegador (sem diferença entre o HTML do servidor e a tela).
 */
export function useClock(): Date | null {
  const minute = useSyncExternalStore(subscribe, minuteNow, onServer)
  return minute === null ? null : new Date(minute * MINUTE)
}
