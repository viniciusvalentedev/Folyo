import { describe, expect, it } from 'vitest'
import { deriveUserData } from '@/lib/domain/derive'
import { previewState } from '@/lib/domain/preview-state'
import { aggregate, byDay, fmtMin, progressData, streaks } from '@/lib/domain/progress'
import type { Catalog, Course } from '@/lib/types'

const course = {
  id: 'mkt', title: 'Marketing', cat: 'marketing', level: 'Iniciante', hours: 2, tone: 'lime', glyph: 'm', plan: 'free', featured: false,
  summary: '', outcomes: [], skills: [], project: { title: 'Plano de campanha', brief: '', expected: '' },
  modules: [
    { id: 'm1', title: 'Começo', lessons: [{ id: 'a1', title: 'A', min: 20 }, { id: 'a2', title: 'B', min: 40 }] },
    { id: 'm2', title: 'Fim', lessons: [{ id: 'a3', title: 'C', min: 15 }] },
  ],
} as Course
const catalog: Catalog = { courses: [course], categories: [], trails: [] }

describe('Meu progresso: dados reais', () => {
  const s = previewState(catalog, false)
  s.completed = { a1: '2026-12-03', a2: '2026-12-04', a3: '2026-12-04' }
  s.completedTime = { a1: new Date(2026, 11, 3, 9, 0).toISOString(), a2: new Date(2026, 11, 4, 20, 0).toISOString() }
  const data = progressData(s, catalog, deriveUserData(s, catalog))

  it('agrupa as aulas por dia e curso, com a duração do catálogo e o horário da conclusão', () => {
    expect(data.sessions).toHaveLength(2)
    expect(data.sessions[0]).toMatchObject({ min: 20, lessons: 1, course: 'mkt' })
    expect(data.sessions[0].dt.getHours()).toBe(9)
    // a3 não tem horário: vale o meio-dia do dia registrado, e o grupo começa no mais cedo
    expect(data.sessions[1]).toMatchObject({ min: 55, lessons: 2 })
    expect(data.sessions[1].dt.getHours()).toBe(12)
  })

  it('módulo concluído quando todas as aulas dele foram concluídas', () => {
    expect(data.modules.map((m) => m.course)).toEqual(['mkt', 'mkt'])
    expect(data.courses.mkt).toEqual({ name: 'Marketing', total: 3, project: 'Plano de campanha', certificate: true })
  })

  it('soma períodos e calcula as sequências', () => {
    const t = aggregate(data, new Date(2026, 11, 4), new Date(2026, 11, 5))
    expect(t).toMatchObject({ min: 55, lessons: 2, days: 1 })
    const days = byDay(data)
    expect(streaks(days, new Date(2026, 11, 5)).current).toBe(2)
    expect(streaks(days, new Date(2026, 11, 7)).current).toBe(0)
    expect(streaks(days, new Date(2026, 11, 7)).best).toBe(2)
    expect(fmtMin(65)).toBe('1h05')
    expect(fmtMin(60)).toBe('1h')
  })
})
