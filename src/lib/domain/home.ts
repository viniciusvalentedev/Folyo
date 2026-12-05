import { categoryLook } from '@/lib/category-look'
import { localISODate } from '@/lib/format'
import { LIFE_STAGES } from '@/lib/trails'
import type { Catalog, Course, Derived, DoneEntry, UserState } from '@/lib/types'
import { categoryOf, isListed, lessonsOf, normalize, sameText } from './catalog'
import { significantWords } from './derive'

/**
 * Contas do Início (visual novo). Funções puras: recebem os dados reais do aluno (aulas concluídas,
 * respostas do primeiro acesso) e devolvem o que a tela mostra. Nada aqui é inventado: sem aula
 * concluída, a semana, a sequência e o ritmo ficam vazios.
 */

/** Dia no fuso do aparelho, no mesmo formato das datas de conclusão (AAAA-MM-DD). */
const dayKey = localISODate

const addDays = (d: Date, n: number) => {
  const out = new Date(d)
  out.setDate(out.getDate() + n)
  return out
}

const startOfDay = (d: Date) => {
  const out = new Date(d)
  out.setHours(0, 0, 0, 0)
  return out
}

export type StudyDay = { min: number; lessons: number }

/** Minutos e aulas concluídas por dia (a duração é a da aula no catálogo). */
export function studyByDay(doneLog: DoneEntry[], catalog: Catalog) {
  const minutes = new Map<string, number>()
  for (const course of catalog.courses) for (const lesson of lessonsOf(course)) minutes.set(course.id + ':' + lesson.id, lesson.min || 0)
  const days: Record<string, StudyDay> = {}
  for (const e of doneLog) {
    const day = (days[e.date] ??= { min: 0, lessons: 0 })
    day.min += minutes.get(e.cid + ':' + e.lid) ?? 0
    day.lessons++
  }
  return days
}

/** Dias seguidos com estudo, contando de hoje (ou de ontem, se hoje ainda não teve aula). */
export function streakDays(days: Record<string, StudyDay>, now: Date) {
  const today = startOfDay(now)
  let n = days[dayKey(today)] ? 0 : 1
  let count = 0
  while (days[dayKey(addDays(today, -n))]) {
    count++
    n++
  }
  return count
}

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const LONG_WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** "sábado, 5 de dezembro" */
export function longDate(d: Date) {
  return `${LONG_WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`
}

export type WeekDay = { key: string; dw: string; dn: string; done: boolean; today: boolean; future: boolean; tip: string; label: string }

/** A semana atual, de segunda a domingo. */
export function weekDays(days: Record<string, StudyDay>, now: Date): WeekDay[] {
  const today = startOfDay(now)
  const monday = addDays(today, -((today.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i)
    const diff = Math.round((today.getTime() - d.getTime()) / 864e5)
    const study = days[dayKey(d)]
    const future = diff < 0
    const isToday = diff === 0
    const tip = future
      ? 'Ainda não chegou'
      : study
        ? `${study.min} min · ${study.lessons} ${study.lessons === 1 ? 'aula' : 'aulas'}`
        : isToday
          ? 'Hoje: nenhuma aula ainda'
          : 'Sem estudo'
    return { key: dayKey(d), dw: WEEKDAYS[d.getDay()], dn: String(d.getDate()), done: !!study, today: isToday, future, tip, label: `${longDate(d)}: ${tip}` }
  })
}

/** Mapa das últimas 12 semanas (84 dias, a última coluna termina no domingo desta semana). */
export function heatmap(days: Record<string, StudyDay>, now: Date) {
  const today = startOfDay(now)
  const todayIndex = 11 * 7 + ((today.getDay() + 6) % 7)
  return Array.from({ length: 84 }, (_, i) => {
    const diff = todayIndex - i
    const study = diff >= 0 ? days[dayKey(addDays(today, -diff))] : undefined
    const cls = diff === 0 ? 'hj' : diff < 0 ? 'fut' : !study ? '' : study.min > 30 ? 'l2' : 'l1'
    return { cls, delay: (0.9 + (i % 7) * 0.03 + Math.floor(i / 7) * 0.04).toFixed(2) + 's' }
  })
}

/** 125 -> "2h05" */
export function hoursText(min: number) {
  return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`
}

/** Frase do topo a partir do objetivo escrito pelo aluno ("conquistar meu estágio" -> "...rumo ao seu objetivo de conquistar seu estágio?"). */
export function goalSentence(text: string, firstSteps: boolean) {
  const clean = text.trim().replace(/[\s.!?…]+$/, '')
  const first = (clean.split(/\s+/)[0] || '').toLowerCase()
  const isVerb = first.length >= 3 && /(ar|er|ir|or)$/.test(first) && !/^(meu|minha|um|uma|por|bar)$/.test(first)
  const second = (x: string) =>
    x.replace(/(^|[^\p{L}])(meu|minha|meus|minhas)(?=$|[^\p{L}])/giu, (_m, pre: string, w: string) => pre + ({ meu: 'seu', minha: 'sua', meus: 'seus', minhas: 'suas' } as Record<string, string>)[w.toLowerCase()])
  const lowered = /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]/.test(clean) ? clean.charAt(0).toLowerCase() + clean.slice(1) : clean
  const target = isVerb ? 'ao seu objetivo de ' + second(lowered) : `ao seu objetivo: “${clean}”`
  return firstSteps ? `Que tal dar o primeiro passo rumo ${target}?` : `Vamos continuar rumo ${target}?`
}

// ---------- Recomendação (regras simples, sem IA), como no protótipo ----------

/** O que cada resposta "o que você quer conquistar" vira na explicação. */
const WANT_PHRASE: Record<string, string> = {
  estagio: 'conseguir o primeiro estágio',
  emprego: 'conseguir o primeiro emprego',
  habilidades: 'aprender novas habilidades',
  curriculo: 'montar o currículo',
  portfolio: 'montar o portfólio',
  crescer: 'crescer na carreira',
  empreender: 'empreender',
  'mudar-area': 'mudar de área',
  processos: 'se preparar para processos seletivos',
  entrevistas: 'se destacar em entrevistas',
}

/** Para quais respostas cada área do catálogo ajuda mais (na ordem de importância) e para quais momentos de vida. */
const AREA_FIT: Record<string, { wants: string[]; stages: number[] }> = {
  carreira: { wants: ['emprego', 'estagio', 'curriculo', 'processos', 'entrevistas'], stages: [1, 2, 3] },
  marketing: { wants: ['crescer', 'empreender', 'habilidades'], stages: [2, 3, 4] },
  vendas: { wants: ['crescer', 'empreender', 'habilidades'], stages: [2, 3, 4] },
  design: { wants: ['portfolio', 'habilidades'], stages: [0, 1, 2] },
}

/** Interesse marcado no primeiro acesso -> área do catálogo que trata dele. */
const INTEREST_AREA: Record<string, string> = {
  Criatividade: 'design', Design: 'design', Comunicação: 'marketing', Marketing: 'marketing', Escrita: 'marketing',
  Tecnologia: 'programacao', Programação: 'programacao', 'Resolução de problemas': 'programacao', Vendas: 'vendas',
  Empreendedorismo: 'vendas', Idiomas: 'idiomas', Organização: 'gestao', Finanças: 'gestao', Liderança: 'gestao',
  'Trabalho em equipe': 'gestao', Arquitetura: 'arquitetura', 'Inteligência artificial': 'ia', 'Foto e vídeo': 'fotovideo',
}

/** Interesses que costumam não ter curso ainda: se nenhum curso cobre, a tela avisa que eles ficaram guardados. */
const MAYBE_MISSING = ['Tecnologia', 'Programação', 'Idiomas', 'Finanças', 'Foto e vídeo', 'Inteligência artificial', 'Arquitetura', 'Liderança', 'Vendas']

export type HomePick = {
  course: Course
  /** Nome curto da área e cores do cartão. */
  cat: string
  color: string
  why: string
  project: string
  free: boolean
  score: number
}

const lowerFirst = (s: string) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s)
const upperFirst = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

export function recommendForHome(state: UserState, derived: Derived, catalog: Catalog) {
  const interests = state.user.interests
  const wants = state.goals.wants
  const text = state.goals.text.trim()
  const words = significantWords(text)
  const stageIdx = LIFE_STAGES.findIndex((s) => s.id === state.user.stage)
  const started = (c: Course) => (derived.courseStats[c.id]?.done ?? 0) > 0
  const courses = catalog.courses.filter((c) => {
    const st = derived.courseStats[c.id]
    return isListed(c, !!st?.started) && !st?.complete
  })
  const doneTags = new Set(courses.filter(started).flatMap((c) => c.skills.map(normalize)))
  const personal = !!(interests.length || wants.length || text || courses.some(started))

  const all: HomePick[] = courses.map((course, order) => {
    const category = categoryOf(catalog, course.cat)
    const look = categoryLook(category)
    const area = normalize(category.id)
    const tags = [look.short, ...course.skills]
    const fit = AREA_FIT[area] ?? { wants: ['habilidades'], stages: [0, 1, 2, 3, 4] }
    const why: string[] = []
    const matched = interests.filter((i) => tags.some((t) => sameText(t, i)) || INTEREST_AREA[i] === area)
    let score = matched.length * 3
    const haystack = normalize([course.title, course.summary, category.name, course.skills.join(' ')].join(' '))
    if (words.some((w) => haystack.includes(w))) {
      score += 5
      why.push('tem tudo a ver com o seu objetivo')
    }
    if (matched.length) why.push('você marcou ' + matched.slice(0, 2).join(' e '))
    const goals = wants.filter((w) => fit.wants.includes(w)).sort((a, b) => fit.wants.indexOf(a) - fit.wants.indexOf(b))
    for (const w of goals) score += Math.max(1, 4 - fit.wants.indexOf(w))
    if (goals.length && why.length < 2) why.push('ajuda a ' + goals.slice(0, 2).map((w) => WANT_PHRASE[w]).join(' e a '))
    if (stageIdx >= 0 && fit.stages.includes(stageIdx)) score += 2
    const near = course.skills.filter((s) => doneTags.has(normalize(s)))
    if (near.length) {
      score += 1
      if (!why.length) why.push('complementa o que você já estuda, em ' + near.slice(0, 2).join(' e '))
    }
    const reason = why.length ? why.slice(0, 2).join(', e o curso ') + '.' : course.summary
    return {
      course,
      cat: look.short,
      color: look.color,
      why: upperFirst(reason),
      project: lowerFirst(course.project?.title?.trim() || ''),
      free: !course.priceCents,
      score: score * 1000 - order,
    }
  })
  all.sort((a, b) => b.score - a.score)
  const fresh = all.filter((p) => !started(p.course))
  const covered = new Set(courses.flatMap((c) => [...c.skills.map(normalize), normalize(categoryOf(catalog, c.cat).id)]))
  const missing = interests.filter((i) => MAYBE_MISSING.includes(i) && !covered.has(normalize(i)) && !covered.has(INTEREST_AREA[i] ?? '-'))
  return { list: fresh, all, missing, personal }
}
