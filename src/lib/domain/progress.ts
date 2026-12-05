import { localISODate } from '@/lib/format'
import type { Catalog, Derived, UserState } from '@/lib/types'
import { lessonsOf } from './catalog'
import { offersProject, issuesCertificate } from './derive'

/**
 * Dados do "Meu progresso" (visual novo). Tudo sai dos registros reais do aluno: aulas concluídas
 * (com o horário da conclusão), trabalhos enviados e certificados. Nada é estimado ou inventado.
 * O tempo de estudo é a duração das aulas concluídas (como no Início), não o tempo com a página aberta.
 */

export type Session = { dt: Date; min: number; course: string; lessons: number }
export type CourseInfo = { name: string; total: number; project: string; certificate: boolean }
export type ProgressData = {
  sessions: Session[]
  projects: { dt: Date; course: string | null }[]
  certificates: { dt: Date; course: string; title: string }[]
  modules: { dt: Date; course: string }[]
  courses: Record<string, CourseInfo>
}

export const DAY = 864e5
export const dayKey = localISODate

/** Momento em que a aula foi concluída: o horário exato, se houver; senão, meio-dia do dia registrado. */
function doneAt(state: UserState, lessonId: string) {
  const iso = state.completedTime?.[lessonId]
  const exact = iso ? new Date(iso) : null
  if (exact && !Number.isNaN(exact.getTime())) return exact
  const day = state.completed[lessonId]
  const d = day ? new Date(day + 'T12:00:00') : null
  return d && !Number.isNaN(d.getTime()) ? d : null
}

export function progressData(state: UserState, catalog: Catalog, derived: Derived): ProgressData {
  const courses: Record<string, CourseInfo> = {}
  const groups = new Map<string, Session>()
  const modules: ProgressData['modules'] = []
  for (const course of catalog.courses) {
    const lessons = lessonsOf(course)
    courses[course.id] = { name: course.title, total: lessons.length, project: offersProject(course) ? course.project.title : '', certificate: issuesCertificate(course) }
    for (const l of lessons) {
      const at = doneAt(state, l.id)
      if (!at) continue
      const k = dayKey(at) + '|' + course.id
      const g = groups.get(k) ?? { dt: at, min: 0, course: course.id, lessons: 0 }
      g.min += l.min || 0
      g.lessons++
      if (at < g.dt) g.dt = at
      groups.set(k, g)
    }
    for (const m of course.modules) {
      const times = m.lessons.map((l) => doneAt(state, l.id))
      if (m.lessons.length && times.every(Boolean)) modules.push({ dt: new Date(Math.max(...times.map((t) => t!.getTime()))), course: course.id })
    }
  }
  const projects = state.works
    .map((w) => ({ dt: new Date(w.createdAt), course: w.courseId }))
    .filter((p) => !Number.isNaN(p.dt.getTime()))
  const certificates = derived.certificates
    .map((c) => ({ dt: new Date(c.date.length === 10 ? c.date + 'T12:00:00' : c.date), course: c.course.id, title: c.course.title }))
    .filter((c) => !Number.isNaN(c.dt.getTime()))
  return { sessions: [...groups.values()].sort((a, b) => a.dt.getTime() - b.dt.getTime()), projects, certificates, modules, courses }
}

export type DayTotals = { min: number; lessons: number; courses: Set<string>; projects: number }

export function byDay(data: ProgressData) {
  const out: Record<string, DayTotals> = {}
  const get = (k: string) => (out[k] ??= { min: 0, lessons: 0, courses: new Set(), projects: 0 })
  for (const s of data.sessions) {
    const o = get(dayKey(s.dt))
    o.min += s.min
    o.lessons += s.lessons
    o.courses.add(s.course)
  }
  for (const p of data.projects) get(dayKey(p.dt)).projects++
  return out
}

export type Totals = { min: number; lessons: number; days: number; sessions: number; projects: number }

/** Soma do intervalo [ini, fim). */
export function aggregate(data: ProgressData, ini: Date, fim: Date): Totals {
  const days = new Set<string>()
  let min = 0
  let lessons = 0
  let sessions = 0
  let projects = 0
  for (const s of data.sessions) {
    if (s.dt >= ini && s.dt < fim) {
      min += s.min
      lessons += s.lessons
      days.add(dayKey(s.dt))
      sessions++
    }
  }
  for (const p of data.projects) if (p.dt >= ini && p.dt < fim) projects++
  return { min, lessons, days: days.size, sessions, projects }
}

/** Dias seguidos (contando de hoje, ou de ontem se hoje ainda não teve aula) e a maior sequência já feita. */
export function streaks(days: Record<string, DayTotals>, today0: Date) {
  const studied = (d: Date) => {
    const o = days[dayKey(d)]
    return !!(o && (o.lessons || o.projects))
  }
  let current = 0
  const d = new Date(today0)
  if (!studied(d)) d.setDate(d.getDate() - 1)
  while (studied(d)) {
    current++
    d.setDate(d.getDate() - 1)
  }
  let best = 0
  let run = 0
  let prev: Date | null = null
  for (const k of Object.keys(days)
    .filter((k) => days[k].lessons || days[k].projects)
    .sort()) {
    const day = new Date(k + 'T12:00:00')
    run = prev && Math.round((day.getTime() - prev.getTime()) / DAY) === 1 ? run + 1 : 1
    best = Math.max(best, run)
    prev = day
  }
  return { current, best, studied }
}

/** 65 -> "1h05"; 40 -> "40 min" */
export function fmtMin(m: number) {
  return m < 60 ? Math.round(m) + ' min' : Math.floor(m / 60) + 'h' + (Math.round(m % 60) ? String(Math.round(m % 60)).padStart(2, '0') : '')
}

/** Curva suave (Catmull-Rom) que não passa do valor dos pontos vizinhos (sem "barriga" abaixo de zero). */
export function smoothPath(P: [number, number][]) {
  let d = 'M' + P[0][0].toFixed(2) + ' ' + P[0][1].toFixed(2)
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] || P[i]
    const p1 = P[i]
    const p2 = P[i + 1]
    const p3 = P[i + 2] || p2
    const lo = Math.min(p1[1], p2[1])
    const hi = Math.max(p1[1], p2[1])
    const cl = (y: number) => Math.max(lo, Math.min(hi, y))
    d +=
      ' C' +
      (p1[0] + (p2[0] - p0[0]) / 6).toFixed(2) +
      ' ' +
      cl(p1[1] + (p2[1] - p0[1]) / 6).toFixed(2) +
      ' ' +
      (p2[0] - (p3[0] - p1[0]) / 6).toFixed(2) +
      ' ' +
      cl(p2[1] - (p3[1] - p1[1]) / 6).toFixed(2) +
      ' ' +
      p2[0].toFixed(2) +
      ' ' +
      p2[1].toFixed(2)
  }
  return d
}
