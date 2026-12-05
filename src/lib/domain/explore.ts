import { categoryOf, lessonsOf, normalize } from '@/lib/domain/catalog'
import type { Catalog, Course, UserState } from '@/lib/types'

/**
 * Regras do Explorar cursos no visual novo (protótipo da Gigi): relevância de busca + perfil,
 * seções curadas sem repetir curso e os filtros de "Todos os cursos". Funções puras.
 */

/** Curso publicado mas ainda sem aulas: aparece como "Em breve". */
export const isSoon = (course: Course) => lessonsOf(course).length === 0

/** Para quais áreas cada resposta "o que você quer conquistar" aponta. */
const WANT_AREAS: Record<string, string[]> = {
  estagio: ['carreira'],
  emprego: ['carreira'],
  curriculo: ['carreira'],
  portfolio: ['carreira', 'design'],
  crescer: ['carreira', 'gestao'],
  empreender: ['vendas', 'gestao'],
  'mudar-area': ['carreira'],
  processos: ['carreira'],
  entrevistas: ['carreira'],
}

export type Relevance = { pts: number; why: string }

/** Pontos de relevância de um curso para a busca `q` e para o perfil do aluno (e o motivo, se houver). */
export function relevance(course: Course, catalog: Catalog, state: UserState, q: string): Relevance {
  const cat = categoryOf(catalog, course.cat)
  const text = normalize([course.title, cat.name, course.skills.join(' '), course.summary, course.subtitle ?? '', course.project?.title ?? ''].join(' '))
  let pts = 0
  let why = ''
  if (q) {
    for (const w of normalize(q).split(/\s+/).filter(Boolean)) {
      if (normalize(course.title).includes(w)) pts += 6
      else if (text.includes(w)) pts += 3
    }
  }
  const mine = [...state.user.interests, ...state.goals.skills]
  const matched = course.skills.filter((k) => mine.some((m) => normalize(m) === normalize(k)))
  const unique = [...new Set(matched)]
  if (unique.length) {
    pts += unique.length * 2
    why = 'Combina com ' + unique.slice(0, 2).join(' e ')
  }
  const goal = normalize(state.goals.text)
  if (goal && normalize(course.title + ' ' + course.skills.join(' ')).split(/\s+/).some((w) => w.length > 4 && goal.includes(w))) {
    pts += 3
    why = 'Ligado ao seu objetivo'
  }
  if (state.goals.wants.some((w) => (WANT_AREAS[w] ?? []).includes(normalize(course.cat)))) {
    pts += 2
    why = why || 'Ajuda no que você busca na Folyo'
  }
  return { pts, why }
}

export const hasProfile = (state: UserState) => !!(state.user.interests.length || state.goals.skills.length || state.goals.text.trim() || state.goals.wants.length)

export type Section = { t1: string; t2: string; desc: string; items: { course: Course; why: string }[] }

/** Fileiras curadas da biblioteca: cada uma só aparece com curso que ainda não apareceu acima. */
export function curatedSections(courses: Course[], catalog: Catalog, state: UserState, started: (c: Course) => boolean, featured: Course | null) {
  const seen = new Set(featured ? [featured.id] : [])
  const out: Section[] = []
  const add = (t1: string, t2: string, desc: string, list: { course: Course; why: string }[]) => {
    const pick = list.filter((x) => !seen.has(x.course.id)).slice(0, 3)
    if (!pick.length) return
    pick.forEach((x) => seen.add(x.course.id))
    out.push({ t1, t2, desc, items: pick })
  }
  if (hasProfile(state)) {
    add(
      'Para',
      'você',
      'Escolhidos a partir das suas respostas e do seu objetivo. Todo o catálogo continua logo abaixo.',
      courses
        .filter((c) => !started(c))
        .map((c) => ({ course: c, ...relevance(c, catalog, state, '') }))
        .filter((x) => x.pts >= 2)
        .sort((a, b) => b.pts - a.pts)
        .map((x) => ({ course: x.course, why: x.why })),
    )
  }
  const startedCats = new Set(courses.filter(started).map((c) => c.cat))
  if (startedCats.size) {
    add(
      'Continue',
      'explorando',
      'Mais cursos nas áreas que você já estuda.',
      courses.filter((c) => startedCats.has(c.cat) && !started(c)).map((c) => ({ course: c, why: '' })),
    )
  }
  add(
    'Para começar do',
    'zero',
    'Nível básico: não precisa de experiência anterior.',
    courses.filter((c) => c.level === 'Iniciante' && !isSoon(c)).map((c) => ({ course: c, why: '' })),
  )
  return out
}

export type Filters = { level: 'todos' | Course['level']; kind: 'todos' | 'gratis' | 'pagos'; cat: string; band: 'qualquer' | 'ate50' | 'de50a100' | 'mais100'; sort: 'relevantes' | 'menor' | 'maior' }
export const DEFAULT_FILTERS: Filters = { level: 'todos', kind: 'todos', cat: 'todas', band: 'qualquer', sort: 'relevantes' }

const price = (c: Course) => (c.priceCents ?? 0) / 100

/** "Todos os cursos": filtros, busca (só o que tem relevância) e ordenação. */
export function filterCourses(courses: Course[], catalog: Catalog, state: UserState, f: Filters, q: string) {
  const band = {
    qualquer: () => true,
    ate50: (c: Course) => price(c) <= 50,
    de50a100: (c: Course) => price(c) > 50 && price(c) <= 100,
    mais100: (c: Course) => price(c) > 100,
  }[f.band]
  let list = courses.filter(
    (c) =>
      (f.level === 'todos' || c.level === f.level) &&
      (f.cat === 'todas' || c.cat === f.cat) &&
      (f.kind === 'todos' || (f.kind === 'gratis' ? price(c) <= 0 : price(c) > 0)) &&
      band(c),
  )
  const term = q.trim()
  const score = new Map(list.map((c) => [c.id, relevance(c, catalog, state, term).pts]))
  if (term) list = list.filter((c) => (score.get(c.id) ?? 0) >= 3)
  const order = (c: Course) => courses.indexOf(c)
  const sorters = {
    relevantes: (a: Course, b: Course) => (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0) || Number(isSoon(a)) - Number(isSoon(b)) || order(a) - order(b),
    menor: (a: Course, b: Course) => price(a) - price(b) || order(a) - order(b),
    maior: (a: Course, b: Course) => price(b) - price(a) || order(a) - order(b),
  }
  return [...list].sort(sorters[f.sort])
}
