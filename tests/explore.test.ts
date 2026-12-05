import { describe, expect, it } from 'vitest'
import { curatedSections, DEFAULT_FILTERS, filterCourses, isSoon, relevance } from '@/lib/domain/explore'
import { previewState } from '@/lib/domain/preview-state'
import type { Catalog, Course } from '@/lib/types'

const course = (id: string, cat: string, skills: string[], extra: Partial<Course> = {}) =>
  ({
    id, title: 'Curso ' + id, cat, level: 'Iniciante', hours: 2, tone: 'lime', glyph: 'x', plan: 'free', featured: false,
    summary: 'Resumo', outcomes: [], skills, project: { title: '', brief: '', expected: '' },
    modules: [{ id: id + '-m', title: 'M', lessons: [{ id: id + '-1', title: 'A', min: 5 }] }],
    ...extra,
  }) as Course

const sel = course('sel', 'carreira', ['Comunicação', 'Currículo'], { title: 'Processos seletivos' })
const mkt = course('mkt', 'marketing', ['Marketing'], { title: 'Marketing na prática', priceCents: 4590 })
const dsg = course('dsg', 'design', ['Design'], { title: 'Identidade visual', priceCents: 12990, level: 'Intermediário' })
const novo = course('novo', 'design', ['Design'], { modules: [] })
const catalog: Catalog = {
  courses: [sel, mkt, dsg, novo],
  categories: [
    { id: 'carreira', name: 'Carreira e portfólio', icon: 'Briefcase' },
    { id: 'marketing', name: 'Marketing e comunicação', icon: 'Megaphone' },
    { id: 'design', name: 'Design e criação', icon: 'Palette' },
  ],
  trails: [],
}

const blank = () => {
  const s = previewState(catalog, false)
  s.user.interests = []
  s.goals = { ...s.goals, skills: [], wants: [], text: '' }
  return s
}

describe('Explorar: relevância e filtros', () => {
  it('curso sem aulas é "Em breve"', () => {
    expect(isSoon(novo)).toBe(true)
    expect(isSoon(sel)).toBe(false)
  })

  it('busca pesa mais no título e o perfil explica o motivo', () => {
    const s = blank()
    expect(relevance(mkt, catalog, s, 'marketing').pts).toBe(6)
    expect(relevance(sel, catalog, s, 'currículo').pts).toBe(3)
    s.user.interests = ['Marketing']
    expect(relevance(mkt, catalog, s, '')).toEqual({ pts: 2, why: 'Combina com Marketing' })
    s.goals.wants = ['emprego']
    s.user.interests = []
    expect(relevance(sel, catalog, s, '').why).toBe('Ajuda no que você busca na Folyo')
    expect(relevance(mkt, catalog, s, '').pts).toBe(0)
  })

  it('filtra por nível, preço e faixa, e a busca só deixa o que tem relação', () => {
    const s = blank()
    const ids = (f = DEFAULT_FILTERS, q = '') => filterCourses(catalog.courses, catalog, s, f, q).map((c) => c.id)
    expect(ids({ ...DEFAULT_FILTERS, kind: 'gratis' })).toEqual(['sel', 'novo'])
    expect(ids({ ...DEFAULT_FILTERS, level: 'Intermediário' })).toEqual(['dsg'])
    expect(ids({ ...DEFAULT_FILTERS, band: 'mais100' })).toEqual(['dsg'])
    expect(ids({ ...DEFAULT_FILTERS, sort: 'maior' })).toEqual(['dsg', 'mkt', 'sel', 'novo'])
    expect(ids(DEFAULT_FILTERS, 'marketing')).toEqual(['mkt'])
  })

  it('fileiras curadas não repetem curso nem o destaque', () => {
    const s = blank()
    s.user.interests = ['Marketing', 'Design']
    const rows = curatedSections(catalog.courses, catalog, s, () => false, mkt)
    const all = rows.flatMap((r) => r.items.map((x) => x.course.id))
    expect(new Set(all).size).toBe(all.length)
    expect(all).not.toContain('mkt')
    expect(rows[0].t2).toBe('você')
  })
})
