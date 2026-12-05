import { describe, expect, it } from 'vitest'
import { categoryLook } from '@/lib/category-look'
import { deriveUserData } from '@/lib/domain/derive'
import { goalSentence, heatmap, hoursText, recommendForHome, streakDays, studyByDay, weekDays } from '@/lib/domain/home'
import { previewState } from '@/lib/domain/preview-state'
import type { Catalog, Course } from '@/lib/types'

const course = (id: string, cat: string, skills: string[], extra: Partial<Course> = {}) =>
  ({
    id, title: 'Curso ' + id, cat, level: 'Iniciante', hours: 2, tone: 'lime', glyph: 'x', plan: 'free', featured: false,
    summary: 'Resumo de ' + id, outcomes: [], skills, project: { title: 'Projeto de ' + id, brief: '', expected: '' },
    modules: [{ id: id + '-m', title: 'Módulo', lessons: [{ id: id + '-1', title: 'A', min: 20 }, { id: id + '-2', title: 'B', min: 40 }] }],
    ...extra,
  }) as Course

const catalog: Catalog = {
  courses: [course('sel', 'carreira', ['Comunicação', 'Currículo']), course('mkt', 'marketing', ['Marketing digital'], { priceCents: 4590 })],
  categories: [
    { id: 'carreira', name: 'Carreira e portfólio', icon: 'Briefcase' },
    { id: 'marketing', name: 'Marketing e comunicação', icon: 'Megaphone' },
  ],
  trails: [],
}

// sábado, 5 de dezembro de 2026, 15h (horário local)
const NOW = new Date(2026, 11, 5, 15, 0)

describe('Início: semana, sequência e ritmo', () => {
  const days = studyByDay(
    [
      { lid: 'sel-1', cid: 'sel', date: '2026-12-03' },
      { lid: 'sel-2', cid: 'sel', date: '2026-12-04' },
      { lid: 'mkt-1', cid: 'mkt', date: '2026-12-04' },
    ],
    catalog,
  )

  it('soma minutos e aulas por dia com a duração do catálogo', () => {
    expect(days['2026-12-04']).toEqual({ min: 60, lessons: 2 })
    expect(days['2026-12-03']).toEqual({ min: 20, lessons: 1 })
  })

  it('sequência conta de ontem quando hoje ainda não teve aula', () => {
    expect(streakDays(days, NOW)).toBe(2)
    expect(streakDays({}, NOW)).toBe(0)
  })

  it('semana vai de segunda a domingo e marca hoje, feitos e futuros', () => {
    const w = weekDays(days, NOW)
    expect(w.map((d) => d.dw)).toEqual(['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'])
    expect(w[0].dn).toBe('30')
    expect(w[3].done).toBe(true)
    expect(w[4].tip).toBe('60 min · 2 aulas')
    expect(w[5]).toMatchObject({ today: true, done: false, tip: 'Hoje: nenhuma aula ainda' })
    expect(w[6]).toMatchObject({ future: true, tip: 'Ainda não chegou' })
  })

  it('mapa de 12 semanas termina no domingo desta semana', () => {
    const h = heatmap(days, NOW)
    expect(h).toHaveLength(84)
    const today = 11 * 7 + 5
    expect(h[today].cls).toBe('hj')
    expect(h[today + 1].cls).toBe('fut')
    expect(h[today - 1].cls).toBe('l2') // 60 min
    expect(h[today - 2].cls).toBe('l1') // 20 min
    expect(hoursText(125)).toBe('2h05')
  })
})

describe('Início: frase do objetivo', () => {
  it('verbo vira "objetivo de" e "meu" vira "seu"', () => {
    expect(goalSentence('Conquistar meu primeiro estágio.', true)).toBe('Que tal dar o primeiro passo rumo ao seu objetivo de conquistar seu primeiro estágio?')
    expect(goalSentence('Um emprego em dezembro', false)).toBe('Vamos continuar rumo ao seu objetivo: “Um emprego em dezembro”?')
  })
})

describe('Início: recomendação por regras simples', () => {
  it('sem respostas, segue a ordem do catálogo e usa o resumo do curso', () => {
    const s = previewState(catalog, false)
    s.user.interests = []
    s.goals.wants = []
    s.goals.text = ''
    const r = recommendForHome(s, deriveUserData(s, catalog), catalog)
    expect(r.personal).toBe(false)
    expect(r.list.map((p) => p.course.id)).toEqual(['sel', 'mkt'])
    expect(r.list[0]).toMatchObject({ cat: 'Carreira', why: 'Resumo de sel', project: 'projeto de sel', free: true })
    expect(r.list[1].free).toBe(false)
  })

  it('interesses, objetivos e texto mudam a ordem e explicam o porquê', () => {
    const s = previewState(catalog, false)
    s.user.interests = ['Marketing', 'Tecnologia']
    s.goals.wants = ['empreender']
    s.goals.text = ''
    const r = recommendForHome(s, deriveUserData(s, catalog), catalog)
    expect(r.personal).toBe(true)
    expect(r.list[0].course.id).toBe('mkt')
    expect(r.list[0].why).toBe('Você marcou Marketing, e o curso ajuda a empreender.')
    expect(r.missing).toEqual(['Tecnologia'])
  })
})

describe('aparência das áreas', () => {
  it('usa a cor do protótipo pelo id e um tom neutro para área nova', () => {
    expect(categoryLook({ id: 'marketing', name: 'Marketing e comunicação' })).toMatchObject({ short: 'Marketing', color: '#B9D4F0' })
    expect(categoryLook({ id: 'nova', name: 'Saúde e bem-estar' })).toMatchObject({ short: 'Saúde', color: '#F0F2F5' })
  })
})
