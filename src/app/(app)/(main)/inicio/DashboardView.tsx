'use client'

import Link from 'next/link'
import { Fragment, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { SkillBubbles } from '@/components/dashboard/SkillBubbles'
import { useApp } from '@/components/providers/AppState'
import { TopActions } from '@/components/shell/FyShell'
import { seloShape } from '@/components/ui/selo'
import { useFocusTrap } from '@/lib/a11y'
import { categoryLook } from '@/lib/category-look'
import { categoryOf } from '@/lib/domain/catalog'
import { goalSentence, heatmap, hoursText, longDate, recommendForHome, streakDays, studyByDay, weekDays } from '@/lib/domain/home'
import { plural } from '@/lib/format'
import { useClock } from '@/lib/use-clock'

/*
 * Início no visual novo (artboard "Inicio2" do protótipo da Gigi).
 * Blocos: Sua semana, Estudando agora (ou "Comece por aqui"), Seus cursos, Suas skills e Seu ritmo.
 * Tudo vem dos dados reais do aluno (aulas concluídas, respostas do primeiro acesso, objetivo escrito).
 * A arrumação da página (ordem e blocos escondidos) fica salva só neste navegador por enquanto:
 * guardar no perfil depende do banco (etapa seguinte).
 */

type ModId = 'semana' | 'agora' | 'cursos' | 'skills' | 'ritmo'
const MODS: ModId[] = ['semana', 'agora', 'cursos', 'skills', 'ritmo']
const COL: Record<ModId, string> = { semana: 'c12', agora: 'c6', cursos: 'c6', skills: 'c6', ritmo: 'c6' }
/** Skills e ritmo também aparecem em Meu progresso: por padrão ficam guardados em "Arrumar página". */
const DEFAULT_LAYOUT = { order: MODS, hidden: ['skills', 'ritmo'] as ModId[] }
const LAYOUT_KEY = 'folyo.inicio.layout'
const REMINDER_KEY = 'folyo.cadastro.min'

const PHRASES = ['Que tal aprender algo novo hoje?', 'Mais um dia para chegar mais longe.', 'Seu próximo projeto começa aqui.', 'Continue construindo suas habilidades.']
const SELO_8 = seloShape(8, 0.1, 46, 2)
const SELO_10 = seloShape(10, 0.08, 46, 2)
const EYE_ON = 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z'
const EYE_OFF = 'M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.6M6.4 7.6A17 17 0 0 0 2.5 12S6 18 12 18a9 9 0 0 0 3.9-.9'
const FLAME = 'M12 2.5c.8 3 4.6 5.2 4.6 10.1A4.6 4.6 0 0 1 12 17.2a4.6 4.6 0 0 1-4.6-4.6c0-2.3 1.3-3.4 2.3-4.6.1 2 1 3 2.1 3.1.2-3.1-.8-5.4.2-8.6z'
const FLAME_BASE = 'M12 21.5a3.2 3.2 0 0 1-3.2-3.2c0-1.6 1.3-2.4 2-3.4.3 1.2 1 1.8 1.8 1.8.6 0 1.2-.5 1.4-1.3.9 1 1.2 1.9 1.2 2.9a3.2 3.2 0 0 1-3.2 3.2z'

// ---------- preferências deste navegador (lidas só no navegador, sem diferença na hidratação) ----------

const storeListeners = new Set<() => void>()
function subscribeStore(cb: () => void) {
  storeListeners.add(cb)
  window.addEventListener('storage', cb)
  return () => {
    storeListeners.delete(cb)
    window.removeEventListener('storage', cb)
  }
}
function readStore(kind: 'local' | 'session', key: string) {
  try {
    return (kind === 'local' ? window.localStorage : window.sessionStorage).getItem(key)
  } catch {
    return null
  }
}
function writeStore(kind: 'local' | 'session', key: string, value: string) {
  let ok = true
  try {
    ;(kind === 'local' ? window.localStorage : window.sessionStorage).setItem(key, value)
  } catch {
    ok = false
  }
  storeListeners.forEach((cb) => cb())
  return ok
}
const useStored = (kind: 'local' | 'session', key: string) =>
  useSyncExternalStore(
    subscribeStore,
    () => readStore(kind, key),
    () => null,
  )

function parseLayout(raw: string | null) {
  try {
    const v = raw ? JSON.parse(raw) : null
    if (v && Array.isArray(v.order)) {
      const order = (v.order as string[]).filter((x): x is ModId => MODS.includes(x as ModId))
      MODS.forEach((x) => {
        if (!order.includes(x)) order.push(x)
      })
      const hidden = Array.isArray(v.hidden) ? (v.hidden as string[]).filter((x): x is ModId => MODS.includes(x as ModId)) : []
      return { order, hidden }
    }
  } catch {}
  return DEFAULT_LAYOUT
}

type Layout = { order: ModId[]; hidden: ModId[] }

export function DashboardView() {
  const { s, d, a, catalog, toast } = useApp()
  const now = useClock()
  const minute = now ? Math.floor(now.getTime() / 60_000) : null
  const rootRef = useRef<HTMLDivElement>(null)

  // ---------- dados de estudo ----------
  const days = useMemo(() => studyByDay(d.doneLog, catalog), [d.doneLog, catalog])
  const rec = useMemo(() => recommendForHome(s, d, catalog), [s, d, catalog])
  const time = useMemo(() => {
    if (minute === null) return null
    const at = new Date(minute * 60_000)
    return { at, week: weekDays(days, at), heat: heatmap(days, at), streak: streakDays(days, at) }
  }, [days, minute])

  const lessonsDone = d.lessonsDone
  const fresh = lessonsDone === 0
  const studying = d.inProgress
    .map((course) => ({ course, st: d.courseStats[course.id] }))
    .filter((x) => x.st && x.st.done > 0 && x.st.done < x.st.total)
  const current = studying[0] ?? null
  const look = (courseCat: string) => categoryLook(categoryOf(catalog, courseCat))
  const totalMin = Object.values(days).reduce((sum, x) => sum + x.min, 0)
  const studiedDays = Object.keys(days).length
  const studiedToday = !!time?.week.find((w) => w.today)?.done
  const streak = time?.streak ?? 0

  // ---------- topo: saudação e objetivo ----------
  const first = (s.user.first || s.user.name || 'Você').trim().split(/\s+/)[0]
  const hour = time?.at.getHours()
  const hello = hour === undefined ? 'Olá,' : hour >= 5 && hour < 12 ? 'Bom dia,' : hour >= 12 && hour < 18 ? 'Boa tarde,' : 'Boa noite,'
  const goal = s.goals.text.trim()
  const lead = goal
    ? goalSentence(goal, fresh)
    : fresh
      ? 'Seu primeiro projeto começa na primeira aula.'
      : PHRASES[time ? time.at.getDate() % PHRASES.length : 0]
  const [editingGoal, setEditingGoal] = useState(false)
  const [draftGoal, setDraftGoal] = useState('')
  const showGoalInput = editingGoal || !goal

  function saveGoal() {
    const t = draftGoal.trim().slice(0, 120)
    if (!t) {
      if (goal) {
        a.setGoalText('')
        setEditingGoal(false)
        toast('Objetivo removido. Você pode definir outro quando quiser.')
      }
      return
    }
    a.setGoalText(t)
    setEditingGoal(false)
    toast('Objetivo salvo. Suas recomendações já levam ele em conta.')
  }

  // ---------- lembrete de cadastro ----------
  const profileChecks = [!!s.personal?.phone, !!s.personal?.birthDate, !!s.user.stage, s.goals.wants.length > 0, s.user.interests.length > 0]
  const profileDone = profileChecks.filter(Boolean).length
  const profileMissing = profileChecks.length - profileDone
  const profilePct = Math.round((profileDone / profileChecks.length) * 100)
  const profileHref = s.personal ? '/primeiro-acesso?editar=1' : '/concluir-cadastro'
  const reminderMin = useStored('session', REMINDER_KEY) === '1'

  // ---------- arrumar página ----------
  const saved = parseLayout(useStored('local', LAYOUT_KEY))
  const [draft, setDraft] = useState<Layout | null>(null)
  const [grabbed, setGrabbed] = useState<ModId | null>(null)
  const layout = draft ?? saved
  const draftRef = useRef(layout)
  useLayoutEffect(() => {
    draftRef.current = layout
  })
  const pendingFlip = useRef<Map<Element, DOMRect> | null>(null)

  /** Guarda a posição dos blocos antes da mudança, para animarem até o lugar novo (FLIP). */
  function withFlip(next: Layout) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!calm && rootRef.current) {
      const els = [...rootRef.current.querySelectorAll('[data-mod]')]
      pendingFlip.current = new Map(els.map((e) => [e, e.getBoundingClientRect()]))
    }
    setDraft(next)
  }
  useLayoutEffect(() => {
    const before = pendingFlip.current
    if (!before) return
    pendingFlip.current = null
    before.forEach((r0, el) => {
      const r1 = el.getBoundingClientRect()
      if (!r0.width || !r1.width) return
      const dx = r0.left - r1.left
      const dy = r0.top - r1.top
      if (Math.abs(dx) + Math.abs(dy) < 2) return
      el.animate([{ transform: `translate(${dx}px,${dy}px)`, filter: 'blur(3px)' }, { transform: 'none', filter: 'blur(0)' }], {
        duration: 560,
        easing: 'cubic-bezier(.2,.8,.2,1)',
      })
    })
  }, [layout])

  const arranging = draft !== null
  const move = (id: ModId, dir: number) => {
    const order = [...layout.order]
    const i = order.indexOf(id)
    const j = i + dir
    if (j < 0 || j >= order.length) return
    order.splice(i, 1)
    order.splice(j, 0, id)
    withFlip({ ...layout, order })
  }
  const toggleEye = (id: ModId) =>
    withFlip({ ...layout, hidden: layout.hidden.includes(id) ? layout.hidden.filter((x) => x !== id) : [...layout.hidden, id] })
  const openArrange = () => setDraft({ order: [...saved.order], hidden: [...saved.hidden] })
  const cancelArrange = () => {
    if (rootRef.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      pendingFlip.current = new Map([...rootRef.current.querySelectorAll('[data-mod]')].map((e) => [e, e.getBoundingClientRect()]))
    }
    setDraft(null)
  }
  const saveArrange = () => {
    const ok = writeStore('local', LAYOUT_KEY, JSON.stringify(layout))
    setDraft(null)
    toast(ok ? 'Página arrumada e salva neste navegador.' : 'Arrumação aplicada (não deu para salvar neste navegador).')
  }
  const restoreArrange = () => withFlip({ order: [...MODS], hidden: [] })
  const drawerRef = useFocusTrap<HTMLElement>(arranging, cancelArrange)

  /** Arrastar um item da gaveta: o bloco muda de lugar enquanto o dedo/cursor passa pelos outros. */
  function startDrag(e: ReactPointerEvent<HTMLButtonElement>, id: ModId) {
    e.preventDefault()
    setGrabbed(id)
    const onMove = (ev: PointerEvent) => {
      const items = [...(drawerRef.current?.querySelectorAll('[data-item]') ?? [])]
      let target = items.length - 1
      for (let k = 0; k < items.length; k++) {
        const r = items[k].getBoundingClientRect()
        if (ev.clientY < r.top + r.height / 2) {
          target = k
          break
        }
      }
      const cur = draftRef.current
      const order = [...cur.order]
      const i = order.indexOf(id)
      if (target !== i) {
        order.splice(i, 1)
        order.splice(target, 0, id)
        withFlip({ ...cur, order })
      }
    }
    const end = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      setGrabbed(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  // ---------- blocos ----------
  const names: Record<ModId, string> = {
    semana: 'Sua semana',
    agora: fresh ? 'Comece por aqui' : 'Estudando agora',
    cursos: !fresh ? 'Seus cursos' : studying.length > 1 ? 'Seus cursos' : rec.personal ? 'Recomendados para você' : 'Bons pontos de partida',
    skills: 'Suas skills',
    ritmo: 'Seu ritmo',
  }
  const modCls = (id: ModId) => COL[id] + (layout.hidden.includes(id) ? ' off' : '')
  const modOrder = (id: ModId): CSSProperties => ({ order: layout.order.indexOf(id) })

  const pick0 = rec.list[0] ?? rec.all[0] ?? null
  const lessonHref = (courseId: string, lessonId: string | undefined) => (lessonId ? `/aula/${courseId}/${lessonId}` : `/cursos/${courseId}`)
  const c0 = current
    ? {
        nome: current.course.title,
        cat: look(current.course.cat).short,
        p: current.st.pct,
        big: current.st.pct + '%',
        k: 'ESTUDANDO AGORA · ' + (current.st.nextLesson?.module ?? ''),
        les1: 'Próxima aula: ',
        les2: current.st.nextLesson?.title ?? '',
        les3: current.st.nextLesson?.min ? ` · ${current.st.nextLesson.min} min.` : '.',
        aula: `Aula ${current.st.done + 1} de ${current.st.total}`,
        why: '',
        acao: 'Continuar aprendendo',
        acao1: 'Continuar',
        acao2: 'aprendendo',
        sub: 'Abre a próxima aula',
        href: lessonHref(current.course.id, current.st.nextLesson?.id ?? current.st.resume?.id),
      }
    : pick0
      ? {
          nome: pick0.course.title,
          cat: pick0.cat,
          p: 0,
          big: '1ª',
          k: 'COMECE POR AQUI · ' + (rec.personal ? 'recomendado para você' : 'um bom ponto de partida'),
          les1: pick0.project ? 'Projeto final: ' : '',
          les2: pick0.project,
          les3: pick0.project ? '.' : pick0.course.summary,
          aula: '',
          why: pick0.why,
          acao: 'Ver o curso',
          acao1: 'Ver',
          acao2: 'o curso',
          sub: pick0.free ? 'Gratuito: dá para começar agora' : 'Veja aulas, projeto e preço',
          href: '/cursos/' + pick0.course.id,
        }
      : null

  const POS = [
    { r: '-3deg', t: '0px', l: '0%', rr: '6%' },
    { r: '2.5deg', t: '204px', l: '6%', rr: '0%' },
  ]
  type Card = { key: string; nome: string; cat: string; bg: string; href: string; aria: string } & (
    | { kind: 'prog'; p: number; ult: string }
    | { kind: 'rec'; rk: string; why: string; project: string }
  )
  const cards: Card[] = studying.slice(current ? 1 : 0, 2).map(({ course, st }) => ({
    key: course.id,
    kind: 'prog',
    nome: course.title,
    cat: look(course.cat).short,
    bg: look(course.cat).color,
    p: st.pct,
    ult: `aula ${st.done} de ${st.total}`,
    href: lessonHref(course.id, st.nextLesson?.id ?? st.resume?.id),
    aria: `${course.title}, ${st.pct}% concluído. Continuar estudando.`,
  }))
  rec.list.slice(0, 2 - cards.length).forEach((p, i) =>
    cards.push({
      key: 'rec-' + p.course.id,
      kind: 'rec',
      nome: p.course.title,
      cat: p.cat,
      bg: i ? '#DCEFFF' : '#EDF0F3',
      rk: i || cards.length ? 'Também combina' : 'Próximo curso',
      why: p.why,
      project: p.project,
      href: '/cursos/' + p.course.id,
      aria: `Recomendado: ${p.course.title}. ${p.why}${p.project ? ' Projeto final: ' + p.project : ''}`,
    }),
  )
  const cursosT = studying.length > 1 ? ['Seus', 'cursos'] : rec.personal ? ['Recomendados', 'para você'] : ['Bons pontos', 'de partida']
  const missingText = rec.missing.length ? `Ainda não temos cursos de ${rec.missing.join(' e ')}. Guardamos esse interesse para quando chegarem.` : ''
  const canEditAnswers = fresh && !!s.user.stage

  const metaTxt = lessonsDone
    ? `Esta semana: ${plural(time?.week.filter((w) => w.done).length ?? 0, 'dia', 'dias')} com estudo`
    : 'Sua primeira aula concluída começa o seu histórico.'
  const studyHref = current ? c0!.href : '/cursos'

  return (
    <div className="fy-inicio fy-pg" ref={rootRef}>
      <TopActions>
        <button type="button" className="pill" onClick={openArrange} aria-label="Arrumar página">
          <svg className="ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 6h16M4 12h10M4 18h6" />
          </svg>
          <span>Arrumar página</span>
        </button>
      </TopActions>

      <div className="pg">
        <section className="head">
          <div className="focus" style={{ '--d': '.1s' }}>
            <p className="date">
              <span className="selo" style={{ width: 22, height: 22 }} aria-hidden="true">
                <svg className="shp" viewBox="0 0 100 100">
                  <path d={SELO_8} fill="#0A72B9" />
                </svg>
              </span>
              {time ? longDate(time.at) : ' '}
            </p>
            <h1 className="hi">
              {hello}{' '}
              <span className="who">
                <span className="acc">{first}</span>.
              </span>
            </h1>
            <p className="lead">{lead}</p>
            {/* Meu objetivo: uma linha só, opcional, texto livre. Fica no perfil (objetivo escrito). */}
            <div className="objl">
              {!showGoalInput ? (
                <>
                  <span className="objlab">Seu objetivo:</span>
                  <span className="objtxt">“{goal}”</span>
                  <button
                    type="button"
                    className="lnk"
                    onClick={() => {
                      setDraftGoal(goal)
                      setEditingGoal(true)
                    }}
                  >
                    Editar
                  </button>
                </>
              ) : (
                <>
                  <label className="objlab" htmlFor="obj-in">
                    O que você deseja conquistar?
                  </label>
                  <span className="objbox">
                    <input
                      id="obj-in"
                      className="objin"
                      type="text"
                      maxLength={120}
                      autoComplete="off"
                      placeholder="Ex.: conseguir um emprego até dezembro"
                      value={draftGoal}
                      onChange={(e) => setDraftGoal(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          saveGoal()
                        }
                      }}
                    />
                    <button type="button" className="objsv" aria-disabled={!draftGoal.trim() && !goal} aria-label="Salvar objetivo" onClick={saveGoal}>
                      <svg className="ic" width="16" height="16" viewBox="0 0 24 24" style={{ strokeWidth: 2.6 }} aria-hidden="true">
                        <path d="M5 12h14M13 6l6 6-6 6" />
                      </svg>
                    </button>
                  </span>
                  {!!goal && (
                    <button type="button" className="lnk" onClick={() => setEditingGoal(false)}>
                      Cancelar
                    </button>
                  )}
                </>
              )}
            </div>
            {profileMissing > 0 && (
              <div className={'lemb' + (reminderMin ? ' min' : '')} role="note">
                <span className="lanel" style={{ '--p': profilePct }} aria-hidden="true">
                  <b>{profilePct}%</b>
                </span>
                {!reminderMin ? (
                  <>
                    <div className="ltx">
                      <b>Complete seu cadastro!</b>
                      <span>
                        Faltam {plural(profileMissing, 'informação', 'informações')} no seu perfil. Não é obrigatório para estudar: ajuda a Folyo a recomendar
                        melhor.
                      </span>
                    </div>
                    <Link className="pill ink" href={profileHref} style={{ minHeight: 40, fontSize: 13, textDecoration: 'none' }}>
                      Completar no perfil
                    </Link>
                  </>
                ) : (
                  <Link className="lmin" href={profileHref}>
                    Complete seu cadastro
                  </Link>
                )}
                <button
                  type="button"
                  className="ar"
                  aria-label={reminderMin ? 'Mostrar o lembrete' : 'Recolher o lembrete por agora'}
                  aria-expanded={!reminderMin}
                  onClick={() => writeStore('session', REMINDER_KEY, reminderMin ? '0' : '1')}
                >
                  <svg className="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                    <path d={reminderMin ? 'M6 9l6 6 6-6' : 'M6 15l6-6 6 6'} />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </section>

        <div className="grid">
          {/* Sua semana: calendário + sequência (só conta aula concluída) */}
          <section className={modCls('semana')} data-mod="semana" style={modOrder('semana')} aria-label="Sua semana">
            <div className="semana mod focus" style={{ '--d': '.4s' }}>
              <div>
                <div className="lbl" style={{ marginBottom: 10 }}>
                  <h2>
                    Sua <span className="acc">semana</span>
                  </h2>
                </div>
                {streak > 0 ? (
                  <div className="sq" aria-label={`${streak} dias seguidos de estudo`}>
                    <span className="flm" aria-hidden="true">
                      <svg width="28" height="28" viewBox="0 0 24 24">
                        <path d={FLAME} fill="#131313" />
                        <path d={FLAME_BASE} fill="#0A72B9" />
                      </svg>
                    </span>
                    <span className="odo" aria-hidden="true">
                      {String(streak)
                        .split('')
                        .map((g, i) => (
                          <span className="dg" key={i}>
                            <span style={{ '--n': g }}>
                              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                                <span key={n}>{n}</span>
                              ))}
                            </span>
                          </span>
                        ))}
                    </span>
                    <span className="stl">
                      <span className="acc">{streak === 1 ? '1 dia' : `${streak} dias seguidos`}</span>de estudo real
                    </span>
                  </div>
                ) : (
                  <div className="sq">
                    <span className="flm apagada" aria-hidden="true">
                      <svg width="28" height="28" viewBox="0 0 24 24">
                        <path d={FLAME} fill="none" stroke="#131313" style={{ strokeWidth: 1.6, strokeDasharray: '3 3' }} />
                      </svg>
                    </span>
                    <span className="stl" style={{ fontSize: 15, maxWidth: '22ch' }}>
                      <span className="acc" style={{ fontSize: 20 }}>
                        Sua chama acende
                      </span>
                      na sua primeira aula.
                    </span>
                  </div>
                )}
              </div>
              <div className="wk">
                {(time?.week ?? []).map((w) => (
                  <button
                    type="button"
                    key={w.key}
                    className={'day' + (w.done ? ' ok' : '') + (w.today ? ' hoje' : '') + (w.future ? ' fut' : '')}
                    aria-label={w.label}
                    onClick={() => toast(w.tip + (w.today && !w.done ? '. Conclua uma aula para o dia contar.' : ''), 'info')}
                  >
                    <span className="dw">{w.dw}</span>
                    <span className="dn">{w.dn}</span>
                    <span className="dot">
                      <svg className="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ strokeWidth: 3 }}>
                        <path className="tick" d="M5 12l5 5L20 7" />
                      </svg>
                    </span>
                    <span className="tipd">{w.tip}</span>
                  </button>
                ))}
              </div>
              <div className="semft">
                <span className="sm">{metaTxt}</span>
                {time && !studiedToday && (
                  <Link className="pill ink" style={{ minHeight: 40, fontSize: 13 }} href={studyHref}>
                    {current ? 'Estudar agora' : 'Escolher um curso'}
                  </Link>
                )}
                {studiedToday && (
                  <span className="sm" style={{ opacity: 1, fontWeight: 600 }}>
                    Dia de estudo garantido ✓
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Estudando agora: o curso em andamento; antes da primeira aula vira "Comece por aqui" */}
          {c0 && (
            <section className={modCls('agora')} data-mod="agora" style={modOrder('agora')} aria-label={names.agora}>
              <div className="agora mod focus" style={{ '--d': '.55s' }}>
                <div className="cover">
                  <span className="tag selo">
                    <svg className="shp" viewBox="0 0 100 100" aria-hidden="true">
                      <path d={SELO_10} fill="#DCEFFF" />
                    </svg>
                    <span>{c0.cat}</span>
                  </span>
                  <span className="big" aria-hidden="true">
                    {c0.big}
                  </span>
                </div>
                <div className="np">
                  <span className="k">
                    <i />
                    {c0.k}
                  </span>
                  <h3>{c0.nome}</h3>
                  <p className="les" style={{ margin: 0 }}>
                    {c0.les1}
                    <b>{c0.les2}</b>
                    {c0.les3}
                  </p>
                  {current && (
                    <>
                      <div
                        className="scrub"
                        style={{ '--p': `${c0.p}%` }}
                        role="progressbar"
                        aria-valuenow={c0.p}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label="Progresso do curso"
                      >
                        <i />
                        <b />
                      </div>
                      <div className="meta">
                        <span>{c0.p}% do curso</span>
                        <span>{c0.aula}</span>
                      </div>
                    </>
                  )}
                  {!studying.length && c0.why && (
                    <div className="why">
                      <span className="sm" style={{ opacity: 1, fontWeight: 700 }}>
                        Por que este curso
                      </span>
                      <span>{c0.why}</span>
                    </div>
                  )}
                  <div className="ctrl">
                    <Link className="play" href={c0.href} aria-label={c0.acao}>
                      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M7 4v16l13-8z" fill="currentColor" />
                      </svg>
                    </Link>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 17 }}>
                        {c0.acao1}
                        <span className="acc acc-gap">{c0.acao2}</span>
                      </div>
                      <div className="sm">{c0.sub}</div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Seus cursos: em andamento + próximo curso (ou recomendações, para quem ainda não começou) */}
          {cards.length > 0 && (
            <section className={modCls('cursos')} data-mod="cursos" style={modOrder('cursos')} aria-label={names.cursos}>
              <div className="cursos mod focus" style={{ '--d': '.65s' }}>
                <div className="lbl">
                  <h2>
                    {cursosT[0]}
                    <span className="acc acc-gap">{cursosT[1]}</span>
                    <sup className="n">({cards.length})</sup>
                  </h2>
                  {canEditAnswers ? (
                    <Link className="lnk" href="/primeiro-acesso?editar=1">
                      Editar respostas
                    </Link>
                  ) : (
                    <Link className="lnk" href="/cursos" style={{ textDecoration: 'none' }}>
                      Explorar mais
                    </Link>
                  )}
                </div>
                <div className="deck">
                  {cards.map((c, i) => (
                    <Link
                      key={c.key}
                      className="card"
                      href={c.href}
                      style={{ '--bg': c.bg, '--r': POS[i].r, '--t': POS[i].t, '--l': POS[i].l, '--rr': POS[i].rr, '--d': (0.8 + i * 0.12).toFixed(2) + 's' }}
                      aria-label={c.aria}
                    >
                      <span className="row1">
                        <span className="ct">{c.cat}</span>
                        {c.kind === 'prog' ? <span className="pc">{c.p}%</span> : <span className="rk">{c.rk}</span>}
                      </span>
                      <span className="t">{c.nome}</span>
                      {c.kind === 'prog' ? (
                        <>
                          <span className="mbar" style={{ '--p': `${c.p}%` }}>
                            <i />
                          </span>
                          <span className="s">Última aula: {c.ult}</span>
                          <span className="go">Continuar estudando →</span>
                        </>
                      ) : (
                        <>
                          <span className="s">
                            <b>Por que: </b>
                            {c.why}
                          </span>
                          {c.project && <span className="s">Projeto final: {c.project}</span>}
                        </>
                      )}
                    </Link>
                  ))}
                </div>
                {missingText && (
                  <p className="sm" style={{ margin: '14px 0 0', opacity: 0.85 }}>
                    {missingText}
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Suas skills: bolhas (o gráfico da 1ª versão da Folyo, agora num céu claro) */}
          <section className={modCls('skills')} data-mod="skills" style={modOrder('skills')} aria-label="Suas skills">
            <div className="skills mod focus" style={{ '--d': '.75s' }}>
              <div className="lbl">
                <h2>
                  Suas <span className="acc">skills</span>
                </h2>
              </div>
              <p className="sm" style={{ margin: '-6px 0 14px', fontSize: 14, maxWidth: '52ch' }}>
                Como as aulas que você concluiu se distribuem entre as skills dos cursos. É a sua trajetória de aprendizado até aqui.
              </p>
              {!layout.hidden.includes('skills') && <SkillBubbles variant="ceu" />}
            </div>
          </section>

          {/* Seu ritmo: as últimas 12 semanas */}
          <section className={modCls('ritmo')} data-mod="ritmo" style={modOrder('ritmo')} aria-label="Seu ritmo">
            <div className="ritmo mod focus" style={{ '--d': '.85s' }}>
              <div className="lbl">
                <h2>
                  Seu <span className="acc">ritmo</span>
                </h2>
                <span className="sm">últimas 12 semanas</span>
              </div>
              <div className="tot">
                <span className="n">{hoursText(totalMin)}</span>
                <span style={{ fontWeight: 600, maxWidth: '24ch' }}>{fresh ? 'por enquanto. Seu ritmo começa na primeira aula.' : 'de aulas concluídas'}</span>
              </div>
              <div
                className="heat"
                style={{ '--w': '12' }}
                role="img"
                aria-label={lessonsDone ? `Mapa de atividade das últimas 12 semanas: ${plural(lessonsDone, 'aula concluída', 'aulas concluídas')}` : 'Mapa de atividade ainda vazio'}
              >
                {(time?.heat ?? []).map((h, i) => (
                  <i key={i} className={h.cls || undefined} style={{ '--d': h.delay }} />
                ))}
              </div>
              <div className="scale" aria-hidden="true">
                menos <i style={{ background: 'rgba(var(--vidro-rgb,255,255,255),.55)' }} />
                <i style={{ background: 'var(--sup,#fff)' }} />
                <i style={{ background: '#0A72B9', color: '#131313' }} />
                <i style={{ background: '#0A72B9' }} />
                <i style={{ background: 'var(--smalt,#0A72B9)' }} /> mais · <i className="hatch" style={{ backgroundColor: '#0A72B9', '--ink': '#FFFFFF', color: '#FFFFFF' }} />{' '}
                hoje
              </div>
              {!fresh ? (
                <div className="kp">
                  <div>
                    <b>{lessonsDone}</b>
                    <span>{lessonsDone === 1 ? 'aula concluída' : 'aulas concluídas'}</span>
                  </div>
                  <div>
                    <b>{studying.length}</b>
                    <span>{studying.length === 1 ? 'curso em andamento' : 'cursos em andamento'}</span>
                  </div>
                  <div>
                    <b>{d.metrics.projectsAdded}</b>
                    <span>projetos práticos</span>
                  </div>
                  <div>
                    <b>{studiedDays}</b>
                    <span>{studiedDays === 1 ? 'dia de estudo' : 'dias de estudo'}</span>
                  </div>
                </div>
              ) : (
                <p className="sknote" style={{ marginTop: 18 }}>
                  Cada quadradinho é um dia. O de hoje, com listras, pode ser o primeiro a ganhar cor.
                </p>
              )}
            </div>
          </section>
        </div>
        <p className="proto">Recomendações por regras simples a partir das suas respostas e do que você estuda.</p>
      </div>

      {arranging && (
        <>
          <div className="veil" aria-hidden="true" onClick={cancelArrange} />
          <aside className="drw" role="dialog" aria-modal="true" aria-labelledby="drw-t" ref={drawerRef}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 id="drw-t">
                Arrumar <span className="acc">página</span>
              </h2>
              <button type="button" className="ar" aria-label="Fechar sem salvar" onClick={cancelArrange}>
                <svg className="ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <p className="sm" style={{ margin: 0, fontSize: 14 }}>
              Arraste para mudar a ordem e use o olho para mostrar ou esconder. A página muda enquanto você arruma.
            </p>
            <div className="list">
              {layout.order.map((id) => {
                const visible = !layout.hidden.includes(id)
                return (
                  <Fragment key={id}>
                    <div className={'it' + (grabbed === id ? ' pegando' : '') + (visible ? '' : ' hid')} data-item={id}>
                      <button type="button" className="dr" aria-label={`Arrastar ${names[id]}`} onPointerDown={(e) => startDrag(e, id)}>
                        <svg className="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" style={{ strokeWidth: 3 }} />
                        </svg>
                      </button>
                      <span className="nm">{names[id]}</span>
                      <button type="button" className="ar" aria-label={`Subir ${names[id]}`} onClick={() => move(id, -1)}>
                        <svg className="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M6 15l6-6 6 6" />
                        </svg>
                      </button>
                      <button type="button" className="ar" aria-label={`Descer ${names[id]}`} onClick={() => move(id, 1)}>
                        <svg className="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M6 9l6 6 6-6" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="ar"
                        aria-label={(visible ? 'Esconder ' : 'Mostrar ') + names[id]}
                        aria-pressed={visible}
                        onClick={() => toggleEye(id)}
                      >
                        <svg className="ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                          <path d={visible ? EYE_ON : EYE_OFF} />
                        </svg>
                      </button>
                    </div>
                  </Fragment>
                )
              })}
            </div>
            <div className="acts">
              <button type="button" className="pill" style={{ background: 'var(--papel,#F4F4F4)' }} onClick={restoreArrange}>
                Restaurar padrão
              </button>
              <span style={{ flex: 1 }} />
              <button type="button" className="pill lime" onClick={saveArrange}>
                Salvar
              </button>
            </div>
          </aside>
        </>
      )}
    </div>
  )
}
