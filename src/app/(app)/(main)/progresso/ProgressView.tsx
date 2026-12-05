'use client'

import Link from 'next/link'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { useApp } from '@/components/providers/AppState'
import { seloShape } from '@/components/ui/selo'
import { useFocusTrap } from '@/lib/a11y'
import { aggregate, byDay, DAY, dayKey, fmtMin, progressData, smoothPath, streaks } from '@/lib/domain/progress'
import { useClock } from '@/lib/use-clock'

/*
 * Meu progresso no visual novo (artboard "Progresso" do protótipo da Gigi): uma grade de widgets que a
 * pessoa organiza (ordem, tamanho, ocultar e adicionar). Os números vêm das aulas concluídas, dos
 * trabalhos enviados e dos certificados. A organização fica salva só neste navegador por enquanto
 * (guardar no perfil depende do banco). Metas pessoais também dependem do banco: aparecem "em breve".
 */

type Size = 'P' | 'M' | 'G' | 'XG'
type WId = 'kpis' | 't_barras' | 't_semanas' | 'f_seq' | 'a_total' | 'f_cal' | 'a_curso' | 'a_dia' | 'h_periodo' | 'p_proj' | 'm_metas' | 'trilha' | 'ramos' | 'funil' | 'boas'
type WDef = { cat: string; t: string; tams: Size[]; d: Size; bg: string; per?: boolean; desc: string; pv: string; onlyNew?: boolean }
type Item = { id: WId; tam: Size }
type WBody = { body: ReactNode; seg?: ReactNode; glass?: boolean }

const W: Record<WId, WDef> = {
  kpis: { cat: 'Resumo', t: 'Resumo do período', tams: ['XG', 'G'], d: 'XG', bg: '#fff', per: true, desc: 'Tempo, aulas, dias e projetos do período, com a variação em relação ao período anterior.', pv: 'M3 20V12h5v8z M10 20V6h5v14z M17 20v-9h5v9z' },
  t_barras: { cat: 'Tempo de estudo', t: 'Tempo de estudo', tams: ['G', 'XG', 'M'], d: 'G', bg: '#fff', desc: 'Curva suave por dia, semana ou mês, com a sua média e o valor de cada ponto.', pv: 'M3 22V14h5V8h5v6h5V4h5v10h5V10h4v12' },
  t_semanas: { cat: 'Tempo de estudo', t: 'Semana a semana, por curso', tams: ['G', 'XG', 'M'], d: 'G', bg: '#fff', desc: 'Uma curva por curso: quanto tempo foi para cada um em cada semana.', pv: 'M2 22V16h8v-4h8v-6h8v4h6v12z' },
  f_seq: { cat: 'Frequência', t: 'Dias seguidos', tams: ['P', 'M'], d: 'P', bg: '#0A72B9', desc: 'Sua sequência atual e a maior que você já fez.', pv: 'M17 3c2 5 8 7 8 14a8 8 0 0 1-16 0c0-4 3-6 4-8' },
  a_total: { cat: 'Aulas', t: 'Aulas concluídas', tams: ['P', 'M'], d: 'P', bg: '#EDF0F3', per: true, desc: 'Aulas no período escolhido, no mês e desde o começo.', pv: 'M6 13l6 6 14-14' },
  f_cal: { cat: 'Frequência', t: 'Calendário de estudos', tams: ['XG', 'G'], d: 'XG', bg: '#fff', desc: 'Mês a mês: quanto mais escuro o dia, mais tempo de estudo.', pv: 'M4 4h8v8H4z M14 4h8v8h-8z M24 4h8v8h-8z' },
  a_curso: { cat: 'Aulas', t: 'Onde você mais estudou', tams: ['M', 'G', 'P'], d: 'M', bg: '#fff', per: true, desc: 'Divisão das aulas entre os seus cursos.', pv: 'M17 3a10 10 0 1 0 10 10H17z' },
  a_dia: { cat: 'Aulas', t: 'Aulas por dia', tams: ['M', 'G'], d: 'M', bg: '#fff', desc: 'Quantas aulas você concluiu em cada um dos últimos dias.', pv: 'M5 22V16 M12 22V9 M19 22V13 M26 22V6' },
  h_periodo: { cat: 'Hábitos', t: 'Manhã, tarde ou noite', tams: ['P', 'M'], d: 'P', bg: '#fff', per: true, desc: 'Como o seu estudo se divide ao longo do dia.', pv: 'M4 7h20 M4 13h10 M4 19h26' },
  p_proj: { cat: 'Projetos', t: 'Projetos e certificados', tams: ['M', 'G'], d: 'M', bg: '#DCEFFF', desc: 'Projetos enviados, certificados e o que falta fazer nos seus cursos.', pv: 'M8 3h12l6 6v14H8z M20 3v6h6' },
  m_metas: { cat: 'Metas', t: 'Minhas metas', tams: ['M', 'G'], d: 'M', bg: '#EDF0F3', desc: 'Metas pessoais e opcionais, com o quanto falta para cada uma.', pv: 'M6 22V4 M6 4h16l-3 5 3 5H6' },
  trilha: { cat: 'Trajetória', t: 'Sua trilha', tams: ['XG', 'G'], d: 'XG', bg: '#fff', desc: 'Seus marcos reais num caminho desenhado à mão: primeira aula, projetos, certificados.', pv: 'M2 20c6-14 10 4 16-8s10-2 14-6' },
  ramos: { cat: 'Trajetória', t: 'Seus cursos em crescimento', tams: ['G', 'M', 'XG'], d: 'G', bg: '#fff', desc: 'Cada curso é um ramo: uma folha por aula concluída, um fruto por projeto enviado.', pv: 'M3 18c8-2 16-2 28-6 M10 17l2-6 M18 15l3-7 M26 13l1-6' },
  funil: { cat: 'Trajetória', t: 'Do primeiro passo ao certificado', tams: ['M', 'G', 'P'], d: 'M', bg: '#fff', desc: 'Até onde você chegou nos seus cursos: iniciado, módulo concluído, projeto enviado, certificado.', pv: 'M3 4h26l-6 8h-14z M11 12h10l-3 8h-4z' },
  boas: { cat: 'Começo', t: 'Boas-vindas', tams: ['XG', 'G'], d: 'XG', bg: '#fff', desc: 'Apresenta o que esta página vai mostrar.', pv: 'M6 13h22', onlyNew: true },
}
const IDS = Object.keys(W) as WId[]
const SPAN: Record<Size, number> = { P: 1, M: 2, G: 3, XG: 4 }
const SIZE_NAME: Record<Size, string> = { P: 'pequeno', M: 'médio', G: 'grande', XG: 'extra grande' }
const DEFAULT_WITH: Item[] = (
  [
    ['kpis', 'XG'], ['t_barras', 'G'], ['a_curso', 'P'], ['trilha', 'XG'], ['ramos', 'G'], ['f_seq', 'P'], ['t_semanas', 'G'],
    ['h_periodo', 'P'], ['a_dia', 'M'], ['funil', 'M'], ['f_cal', 'XG'], ['p_proj', 'M'], ['m_metas', 'M'],
  ] as [WId, Size][]
).map(([id, tam]) => ({ id, tam }))
const DEFAULT_EMPTY: Item[] = (
  [['boas', 'XG'], ['trilha', 'XG'], ['ramos', 'G'], ['f_cal', 'XG'], ['m_metas', 'M'], ['p_proj', 'M']] as [WId, Size][]
).map(([id, tam]) => ({ id, tam }))
const LAYOUT_KEY = 'folyo.progresso.layout'
const CATS = ['todas', 'Resumo', 'Trajetória', 'Tempo de estudo', 'Aulas', 'Frequência', 'Hábitos', 'Projetos', 'Metas']
const SELO_10 = seloShape(10, 0.08, 46, 2)
const DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const DSL = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

type Period = 'hoje' | '7d' | '30d' | 'semana' | 'mes' | '3m' | 'ano' | 'tudo'
const PERIODS: Period[] = ['hoje', '7d', '30d', 'semana', 'mes', '3m', 'ano', 'tudo']

const short = (d: Date) => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0')
const dmy = (d: Date) => `${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`
const dmShort = (d: Date) => `${d.getDate()} de ${MONTHS_SHORT[d.getMonth()]}`
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const shortName = (name: string) => name.split(':')[0].split(' — ')[0]

// ---------- preferências deste navegador ----------
const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => {
  listeners.add(cb)
  window.addEventListener('storage', cb)
  return () => {
    listeners.delete(cb)
    window.removeEventListener('storage', cb)
  }
}
const readLayout = () => {
  try {
    return window.localStorage.getItem(LAYOUT_KEY)
  } catch {
    return null
  }
}
function writeLayout(items: Item[] | null) {
  let ok = true
  try {
    if (items) window.localStorage.setItem(LAYOUT_KEY, JSON.stringify({ itens: items }))
    else window.localStorage.removeItem(LAYOUT_KEY)
  } catch {
    ok = false
  }
  listeners.forEach((cb) => cb())
  return ok
}
function parseLayout(raw: string | null): Item[] | null {
  try {
    const v = raw ? JSON.parse(raw) : null
    if (!v || !Array.isArray(v.itens)) return null
    return (v.itens as { id: string; tam: string }[])
      .filter((x) => IDS.includes(x.id as WId))
      .map((x) => ({ id: x.id as WId, tam: (['P', 'M', 'G', 'XG'].includes(x.tam) ? x.tam : W[x.id as WId].d) as Size }))
  } catch {
    return null
  }
}

/** Gráfico de área do protótipo: curvas suaves em degradê, grade, média e balão no ponto escolhido. */
function AreaChart({
  id,
  labels,
  tips,
  extras,
  series,
  media,
  mediaTxt,
  chips,
  sel,
  onSel,
}: {
  id: string
  labels: string[]
  tips: string[]
  extras: string[]
  series: { t: string; k: number; v: number[] }[]
  media: number | null
  mediaTxt?: string
  chips: { t: string; v: string; s?: string }[]
  sel: number | null
  onSel: (i: number) => void
}) {
  const n = labels.length
  const mx = Math.max(...series.flatMap((x) => x.v), 1)
  const st = [1, 2, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 360, 480, 720].find((q) => q * 4 >= mx) || Math.ceil(mx / 4)
  const top = st * 4
  const X = (i: number) => ((i + 0.5) / n) * 100
  const Y = (v: number) => 100 - (v / top) * 100
  let last = n - 1
  for (let i = n - 1; i >= 0; i--) {
    if (series.some((x) => x.v[i])) {
      last = i
      break
    }
  }
  const si = sel != null && sel < n ? sel : last
  const yTxt = (m: number) => (m === 0 ? '0' : m < 60 ? m + ' min' : fmtMin(m).replace(/^(\d+)h$/, '$1 h'))
  const ys = [0, 1, 2, 3, 4].map((q) => ({ t: yTxt(q * st), b: q * 25 + '%' }))
  const alt = Math.max(...series.map((x) => 100 - Y(x.v[si])))
  const ax = X(si)
  return (
    <>
      <div className="archips">
        {chips.map((c) => (
          <div className="chip" key={c.t}>
            <span>{c.t}</span>
            <b>{c.v}</b>
            <small>{c.s ?? ''}</small>
          </div>
        ))}
      </div>
      <div className="arleg">
        {series.map((x) => (
          <span className={'s' + x.k} key={x.t}>
            <i />
            {x.t}
          </span>
        ))}
      </div>
      <div className="ar" role="img" aria-label={'Gráfico de área. ' + tips[si] + ': ' + series.map((x) => x.t + ' ' + fmtMin(x.v[si])).join(', ')}>
        <div className="ary" aria-hidden="true">
          {ys.map((y) => (
            <span key={y.b} style={{ bottom: y.b }}>
              {y.t}
            </span>
          ))}
        </div>
        <div className="arp">
          <div className="arg" aria-hidden="true">
            {ys.map((y) => (
              <i key={y.b} style={{ bottom: y.b }} />
            ))}
          </div>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              {series.map((x, k) => (
                <linearGradient key={k} id={`ag-${id}-${k}`} className={'s' + x.k} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" style={{ stopColor: 'var(--sc)', stopOpacity: 0.5 }} />
                  <stop offset="1" style={{ stopColor: 'var(--sc)', stopOpacity: 0 }} />
                </linearGradient>
              ))}
            </defs>
            {series.map((x, k) => {
              const line = smoothPath(x.v.map((v, i) => [X(i), Y(v)]))
              return (
                <g className={'s' + x.k} key={k}>
                  <path className="fa" d={line + ' L' + X(n - 1).toFixed(2) + ' 100 L' + X(0).toFixed(2) + ' 100 Z'} style={{ fill: `url(#ag-${id}-${k})` }} />
                  <path className="la" d={line} />
                </g>
              )
            })}
          </svg>
          {media != null && media > 0 && (
            <span className="armed" style={{ bottom: ((media / top) * 100).toFixed(1) + '%' }}>
              <em>{mediaTxt}</em>
            </span>
          )}
          <span className="argu" style={{ left: ax.toFixed(2) + '%' }} aria-hidden="true" />
          {series.map((x, k) => (
            <i key={k} className={'pt s' + x.k} style={{ left: X(si).toFixed(2) + '%', bottom: (100 - Y(x.v[si])).toFixed(1) + '%' }} aria-hidden="true" />
          ))}
          <div className={'bub' + (ax < 16 ? ' l' : ax > 84 ? ' r' : '') + (alt > 66 ? ' dn' : '')} style={{ left: ax.toFixed(2) + '%' }} aria-live="polite">
            <b>{tips[si]}</b>
            {series.map((x) => (
              <span className={'s' + x.k} key={x.t}>
                <i />
                {x.t}
                <em>{fmtMin(x.v[si])}</em>
              </span>
            ))}
            <small>{extras[si]}</small>
          </div>
          {tips.map((tp, i) => (
            <button
              type="button"
              key={i}
              className={'ac' + (i === si ? ' on' : '')}
              style={{ left: ((i * 100) / n).toFixed(2) + '%', width: (100 / n).toFixed(2) + '%' }}
              aria-label={tp + ': ' + series.map((x) => fmtMin(x.v[i])).join(', ')}
              onClick={() => onSel(i)}
              onMouseEnter={() => onSel(i)}
            />
          ))}
        </div>
      </div>
      <div className="arx">
        <div className="ary2" />
        <div className="arxl" aria-hidden="true">
          {labels.map((l, i) => (
            <span key={i}>{l}</span>
          ))}
        </div>
      </div>
    </>
  )
}

function Bars({
  cls,
  bars,
  tip,
}: {
  cls: string
  bars: { h: string; lab: string; val: string; cls: string; tip: string; ic?: string; go: () => void }[]
  tip: string
}) {
  return (
    <>
      <div className={cls} role="img" aria-label={bars.map((b) => b.tip).join(', ')}>
        {bars.map((b, i) => (
          <button type="button" key={i} className={b.cls} style={{ '--h': b.h, '--d': (0.2 + i * 0.04).toFixed(2) + 's' }} aria-label={b.tip} onClick={b.go} onMouseEnter={b.go}>
            <span className="vl">{b.val}</span>
            <i />
            <small>
              {b.ic && (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={b.ic} />
                </svg>
              )}
              {b.lab}
            </small>
          </button>
        ))}
      </div>
      <p className="tip" aria-live="polite">
        {tip}
      </p>
    </>
  )
}

const Empty = ({ t, txt }: { t: string; txt: string }) => (
  <div className="vazio">
    <b>{t}</b>
    <span>{txt}</span>
  </div>
)
const NO_HISTORY = <Empty t="Aparece depois da sua primeira aula" txt="Este widget se preenche sozinho conforme você estuda." />

export function ProgressView() {
  const { s, d, catalog, toast } = useApp()
  const now = useClock()
  const rootRef = useRef<HTMLDivElement>(null)
  const data = useMemo(() => progressData(s, catalog, d), [s, catalog, d])
  const hasData = data.sessions.length > 0
  const [period, setPeriod] = useState<Period>('7d')
  const [editing, setEditing] = useState(false)
  const [libOpen, setLibOpen] = useState(false)
  const [libCat, setLibCat] = useState('todas')
  const [savedMsg, setSavedMsg] = useState('')
  const [sel, setSel] = useState<Record<string, number | null>>({})
  const [view, setView] = useState<Record<string, string>>({})
  const [calOff, setCalOff] = useState(0)
  const [calDay, setCalDay] = useState<string | null>(null)
  const [grabbed, setGrabbed] = useState<WId | null>(null)
  const stored = parseLayout(useSyncExternalStore(subscribe, readLayout, () => null))
  const layout = stored ?? (hasData ? DEFAULT_WITH : DEFAULT_EMPTY)
  const items = layout.filter((x) => !W[x.id].onlyNew || !hasData || stored)
  const itemsRef = useRef(items)
  useLayoutEffect(() => {
    itemsRef.current = items
  })
  const pick = (id: string, i: number) => () => setSel((v) => (v[id] === i ? v : { ...v, [id]: i }))
  const libRef = useFocusTrap<HTMLElement>(libOpen, () => setLibOpen(false))

  // ---------- organizar a grade (FLIP: os widgets deslizam até o lugar novo) ----------
  const pendingFlip = useRef<Map<string, DOMRect> | null>(null)
  const save = (next: Item[] | null, msg?: string) => {
    if (rootRef.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      pendingFlip.current = new Map([...rootRef.current.querySelectorAll('[data-w]')].map((e) => [e.getAttribute('data-w')!, e.getBoundingClientRect()]))
    }
    const ok = writeLayout(next)
    setSavedMsg(msg ?? (ok ? 'Salvo automaticamente' : 'Não deu para salvar neste navegador'))
  }
  useLayoutEffect(() => {
    const before = pendingFlip.current
    if (!before || !rootRef.current) return
    pendingFlip.current = null
    for (const el of rootRef.current.querySelectorAll('[data-w]')) {
      const r0 = before.get(el.getAttribute('data-w')!)
      if (!r0) continue
      const r1 = el.getBoundingClientRect()
      const dx = r0.left - r1.left
      const dy = r0.top - r1.top
      if (Math.abs(dx) + Math.abs(dy) < 2) continue
      el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' })
    }
  })
  const move = (id: WId, dir: number) => {
    const it = [...items]
    const i = it.findIndex((x) => x.id === id)
    const j = i + dir
    if (j < 0 || j >= it.length) return
    const [x] = it.splice(i, 1)
    it.splice(j, 0, x)
    save(it)
  }
  useEffect(() => {
    if (!libOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setLibOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [libOpen])
  /** Arrastar (mouse e toque): o widget mais perto do dedo troca de lugar com o que está sendo arrastado. */
  function startDrag(e: ReactPointerEvent, id: WId) {
    if (!editing) return
    e.preventDefault()
    setGrabbed(id)
    let pending = false
    const onMove = (ev: PointerEvent) => {
      if (pending) return
      pending = true
      requestAnimationFrame(() => {
        pending = false
        let target: string | null = null
        let best = 1e9
        for (const el of rootRef.current?.querySelectorAll('[data-w]') ?? []) {
          const r = el.getBoundingClientRect()
          const dist = Math.hypot(ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2))
          if (dist < best) {
            best = dist
            target = el.getAttribute('data-w')
          }
        }
        if (!target || target === id) return
        const it = [...itemsRef.current]
        const i = it.findIndex((x) => x.id === id)
        const j = it.findIndex((x) => x.id === target)
        if (i < 0 || j < 0) return
        const [x] = it.splice(i, 1)
        it.splice(j, 0, x)
        save(it)
      })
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

  const phrase = hasData
    ? 'Tudo o que você está construindo, em números e gráficos. Organize a página do seu jeito.'
    : 'Acompanhe aqui a sua evolução: tempo de estudo, aulas, dias seguidos, projetos e os seus horários. Tudo começa na primeira aula.'

  const widgets = now ? buildWidgets(now) : null

  function buildWidgets(nowDate: Date) {
    const today0 = new Date(nowDate)
    today0.setHours(0, 0, 0, 0)
    const endNow = new Date(nowDate.getTime() + 1)
    const days = byDay(data)
    const monday = new Date(today0)
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
    const month0 = new Date(today0.getFullYear(), today0.getMonth(), 1)
    const year0 = new Date(today0.getFullYear(), 0, 1)
    const first = data.sessions.length ? data.sessions[0].dt : today0
    const back = (dt: Date, ms: number) => new Date(dt.getTime() - ms)
    const PER: Record<Period, [string, Date, string, ((i: Date, f: Date) => [Date, Date]) | null]> = {
      hoje: ['Hoje', today0, 'ontem até esta hora', (i, f) => [back(i, DAY), back(f, DAY)]],
      '7d': ['7 dias', new Date(today0.getTime() - 6 * DAY), 'os 7 dias anteriores', (i, f) => [back(i, 7 * DAY), back(f, 7 * DAY)]],
      '30d': ['30 dias', new Date(today0.getTime() - 29 * DAY), 'os 30 dias anteriores', (i, f) => [back(i, 30 * DAY), back(f, 30 * DAY)]],
      semana: ['Esta semana', monday, 'o mesmo trecho da semana passada', (i, f) => [back(i, 7 * DAY), back(f, 7 * DAY)]],
      mes: [
        'Este mês',
        month0,
        'o mesmo trecho do mês passado',
        (i) => {
          const a = new Date(i.getFullYear(), i.getMonth() - 1, 1)
          return [a, new Date(a.getTime() + (endNow.getTime() - i.getTime()))]
        },
      ],
      '3m': ['3 meses', new Date(today0.getTime() - 89 * DAY), 'os 3 meses anteriores', (i, f) => [back(i, 90 * DAY), back(f, 90 * DAY)]],
      ano: [
        'Este ano',
        year0,
        'o mesmo trecho do ano passado',
        (i) => {
          const a = new Date(i.getFullYear() - 1, 0, 1)
          return [a, new Date(a.getTime() + (endNow.getTime() - i.getTime()))]
        },
      ],
      tudo: ['Tudo', first, '', null],
    }
    const [perName, ini, cmpTxt, prevOf] = PER[period]
    const A = aggregate(data, ini, endNow)
    const B = prevOf ? aggregate(data, ...prevOf(ini, endNow)) : null
    const total = aggregate(data, new Date(0), endNow)
    const { current: seq, best, studied } = streaks(days, today0)
    const weekAgg = (off: number) => aggregate(data, new Date(monday.getTime() - off * 7 * DAY), new Date(monday.getTime() - (off - 1) * 7 * DAY))
    const courseKeys = Object.keys(data.courses)
    const cIdx = (k: string) => Math.max(0, courseKeys.indexOf(k)) % 4
    const startedCourses = courseKeys.filter((k) => data.sessions.some((x) => x.course === k))
    const projOf = (k: string) => data.projects.some((p) => p.course === k)
    const certOf = (k: string) => data.certificates.some((c) => c.course === k)
    const lessonsIn = (k: string) => data.sessions.filter((x) => x.course === k).reduce((a, x) => a + x.lessons, 0)

    const C: Partial<Record<WId, () => WBody>> = {
      kpis: () => {
        if (!hasData) return { body: NO_HISTORY }
        const last14 = Array.from({ length: 14 }, (_, i) => days[dayKey(new Date(today0.getTime() - (13 - i) * DAY))] ?? { min: 0, lessons: 0, projects: 0 })
        const defs: [string, number, number | undefined, string, number[], string][] = [
          ['Tempo de estudo', A.min, B?.min, fmtMin(A.min), last14.map((o) => o.min), 'M12 7v5l3 2 M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'],
          ['Aulas concluídas', A.lessons, B?.lessons, String(A.lessons), last14.map((o) => o.lessons), 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z M9 9h6 M9 13h6'],
          ['Dias com estudo', A.days, B?.days, String(A.days), last14.map((o) => (o.lessons || o.projects ? 1 : 0)), 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4'],
          ['Projetos enviados', A.projects, B?.projects, String(A.projects), last14.map((o) => o.projects), 'M6 21V4 M6 4h12l-2 4 2 4H6'],
        ]
        return {
          glass: true,
          body: (
            <div className="kp">
              {defs.map(([t, a, b, v, serie, ic], i) => {
                let dt = ''
                let dc = 'eq'
                if (B) {
                  if (!b && a) {
                    dt = 'primeiros registros'
                    dc = 'up'
                  } else if (!b) dt = 'sem registros antes'
                  else {
                    const pc = Math.round(((a - b) / b) * 100)
                    dc = pc > 0 ? 'up' : pc < 0 ? 'down' : 'eq'
                    dt = pc === 0 ? 'igual a ' + cmpTxt : (pc > 0 ? '↑ ' : '↓ ') + Math.abs(pc) + '% vs. ' + cmpTxt
                  }
                }
                const mx = Math.max(...serie, 1)
                const line = smoothPath(serie.map((y, k) => [(k * 100) / 13, 88 - (y / mx) * 76]))
                return (
                  <div className="kpc" key={t} style={{ '--d': (0.1 + i * 0.07).toFixed(2) + 's' }}>
                    <div className="kph">
                      <span className="kpi" aria-hidden="true">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d={ic} />
                        </svg>
                      </span>
                      <div>
                        <span className="kl">{t}</span>
                        <b>{v}</b>
                      </div>
                    </div>
                    <svg className="spk" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                      <defs>
                        <linearGradient id={'kp' + i} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0" style={{ stopColor: 'var(--sc0)', stopOpacity: 0.45 }} />
                          <stop offset="1" style={{ stopColor: 'var(--sc0)', stopOpacity: 0 }} />
                        </linearGradient>
                      </defs>
                      <path d={line + ' L100 100 L0 100 Z'} style={{ fill: `url(#kp${i})` }} />
                      <path className="spl" d={line} />
                    </svg>
                    {dt && <em className={dc}>{dt}</em>}
                  </div>
                )
              })}
            </div>
          ),
        }
      },
      t_barras: () => {
        if (!hasData) return { body: NO_HISTORY }
        const v = view.t_barras || 'dia'
        let its: { v: number; lab: string; tip: string; extra: string }[]
        const lessonsTxt = (n: number) => (n ? plural(n, 'aula', 'aulas') : '')
        if (v === 'dia') {
          its = Array.from({ length: 14 }, (_, i) => {
            const dd = new Date(today0.getTime() - (13 - i) * DAY)
            const o = days[dayKey(dd)]
            return { v: o ? o.min : 0, lab: i % 2 ? '' : String(dd.getDate()), tip: DSL[dd.getDay()] + ', ' + short(dd), extra: lessonsTxt(o?.lessons ?? 0) }
          })
        } else if (v === 'semana') {
          its = Array.from({ length: 10 }, (_, i) => {
            const w = 9 - i
            const a = weekAgg(w)
            const dd = new Date(monday.getTime() - w * 7 * DAY)
            return { v: a.min, lab: i % 2 ? '' : short(dd), tip: w ? 'Semana de ' + short(dd) : 'Esta semana (até hoje)', extra: lessonsTxt(a.lessons) }
          })
        } else {
          its = Array.from({ length: 6 }, (_, i) => {
            const a0 = new Date(today0.getFullYear(), today0.getMonth() - (5 - i), 1)
            const a1 = new Date(today0.getFullYear(), today0.getMonth() - (4 - i), 1)
            const a = aggregate(data, a0, a1 < endNow ? a1 : endNow)
            return { v: a.min, lab: MONTHS_SHORT[a0.getMonth()], tip: MONTHS[a0.getMonth()] + ' de ' + a0.getFullYear(), extra: lessonsTxt(a.lessons) }
          })
        }
        const withStudy = its.filter((x) => x.v)
        const sum = its.reduce((a, x) => a + x.v, 0)
        const media = withStudy.length ? sum / withStudy.length : 0
        const top = its.reduce((m, x) => (x.v > m.v ? x : m), its[0])
        const un = v === 'dia' ? 'dia' : v === 'semana' ? 'semana' : 'mês'
        return {
          glass: true,
          seg: (
            <span className="seg" role="group" aria-label="Visualização">
              {(
                [
                  ['dia', 'Dia'],
                  ['semana', 'Semana'],
                  ['mes', 'Mês'],
                ] as const
              ).map(([k, t]) => (
                <button
                  type="button"
                  key={k}
                  className={k === v ? 'on' : ''}
                  aria-pressed={k === v}
                  onClick={() => {
                    setView((o) => ({ ...o, t_barras: k }))
                    setSel((o) => ({ ...o, t_barras: null }))
                  }}
                >
                  {t}
                </button>
              ))}
            </span>
          ),
          body: (
            <AreaChart
              id="t_barras"
              labels={its.map((x) => x.lab)}
              tips={its.map((x) => x.tip)}
              extras={its.map((x) => x.extra)}
              series={[{ t: 'Tempo de estudo', k: 0, v: its.map((x) => x.v) }]}
              media={media}
              mediaTxt={'média ' + fmtMin(media)}
              chips={[
                { t: 'Total no gráfico', v: fmtMin(sum) },
                { t: 'Média por ' + un + ' com estudo', v: fmtMin(media) },
                { t: 'Melhor ' + un, v: fmtMin(top.v), s: top.v ? top.tip : '' },
              ]}
              sel={sel.t_barras ?? null}
              onSel={(i) => pick('t_barras', i)()}
            />
          ),
        }
      },
      t_semanas: () => {
        if (!hasData) return { body: NO_HISTORY }
        const n = 10
        const cols = Array.from({ length: n }, (_, i) => {
          const w = n - 1 - i
          const i0 = new Date(monday.getTime() - w * 7 * DAY)
          const i1 = new Date(i0.getTime() + 7 * DAY)
          const por: Record<string, number> = {}
          for (const x of data.sessions) if (x.dt >= i0 && x.dt < i1) por[x.course] = (por[x.course] || 0) + x.min
          return { w, d: i0, por, tot: startedCourses.reduce((a, k) => a + (por[k] || 0), 0) }
        })
        const totC = startedCourses.map((k): [string, number] => [k, cols.reduce((a, c) => a + (c.por[k] || 0), 0)]).sort((a, b) => b[1] - a[1])
        const sum = cols.reduce((a, c) => a + c.tot, 0)
        return {
          glass: true,
          body: (
            <AreaChart
              id="t_semanas"
              labels={cols.map((c, i) => (i % 2 ? '' : c.w ? short(c.d) : 'esta'))}
              tips={cols.map((c) => (c.w ? 'Semana de ' + short(c.d) : 'Esta semana (até hoje)'))}
              extras={cols.map(() => '')}
              series={startedCourses.map((k) => ({ t: shortName(data.courses[k].name), k: cIdx(k), v: cols.map((c) => c.por[k] || 0) }))}
              media={null}
              chips={[
                { t: 'Total em 10 semanas', v: fmtMin(sum) },
                { t: 'Semanas com estudo', v: cols.filter((c) => c.tot).length + ' de ' + n },
                { t: 'Curso com mais tempo', v: totC[0] && totC[0][1] ? shortName(data.courses[totC[0][0]].name) : '—' },
              ]}
              sel={sel.t_semanas ?? null}
              onSel={(i) => pick('t_semanas', i)()}
            />
          ),
        }
      },
      funil: () => {
        const cs = startedCourses
        if (!cs.length) return { body: <Empty t="Ainda não há cursos iniciados" txt="O funil mostra, curso a curso, até onde você chegou: primeira aula, módulo, projeto e certificado." /> }
        const mods = new Set(data.modules.map((m) => m.course))
        const n0 = cs.length
        const steps: [string, number, string][] = [
          ['Cursos iniciados', n0, 'M8 5l12 7-12 7z'],
          ['Módulo concluído', cs.filter((k) => mods.has(k)).length, 'M5 12l5 5 9-10'],
          ['Projeto enviado', cs.filter(projOf).length, 'M6 21V4 M6 4h12l-2 4 2 4H6'],
          ['Certificado', cs.filter(certOf).length, 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z'],
        ]
        return {
          glass: true,
          body: (
            <>
              <div className="fun">
                {steps.map(([t, q, ic], i) => {
                  const pc = Math.round((q / n0) * 100)
                  return (
                    <div className="fr" key={t} style={{ '--d': (0.15 + i * 0.1).toFixed(2) + 's' }}>
                      <div className={'fe f' + i} style={{ width: (46 + (54 * pc) / 100).toFixed(0) + '%' }}>
                        <span className="fi" aria-hidden="true">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d={ic} />
                          </svg>
                        </span>
                        <span className="ft">
                          <b>{t}</b>
                          <small>{q + (n0 === 1 ? ' de 1 curso' : ' de ' + n0 + ' cursos')}</small>
                        </span>
                      </div>
                      <span className="fp">{pc}%</span>
                    </div>
                  )
                })}
              </div>
              <p className="tip" style={{ fontWeight: 500, opacity: 0.72 }}>
                Conta cursos, não aulas. A largura de cada etapa acompanha a porcentagem.
              </p>
            </>
          ),
        }
      },
      f_cal: () => {
        const months = [2, 1, 0].map((m) => {
          const m0 = new Date(today0.getFullYear(), today0.getMonth() - m - calOff, 1)
          const dim = new Date(m0.getFullYear(), m0.getMonth() + 1, 0).getDate()
          const pad = (m0.getDay() + 6) % 7
          let tot = 0
          let active = 0
          const cells: ReactNode[] = Array.from({ length: pad }, (_, i) => <button type="button" key={'v' + i} className="vz" aria-hidden="true" tabIndex={-1} />)
          for (let dd = 1; dd <= dim; dd++) {
            const day = new Date(m0.getFullYear(), m0.getMonth(), dd)
            const k = dayKey(day)
            const o = days[k]
            const fut = day > today0
            const mm = o ? o.min : 0
            const nv = !mm ? 0 : mm < 10 ? 1 : mm < 13 ? 2 : mm < 16 ? 3 : 4
            tot += mm
            if (mm) active++
            const tip = `${DSL[day.getDay()]}, ${dd} de ${MONTHS[day.getMonth()]}: ` + (fut ? 'ainda não chegou' : o ? fmtMin(mm) + ', ' + plural(o.lessons, 'aula', 'aulas') : 'sem estudo')
            cells.push(
              <button
                type="button"
                key={k}
                className={'dc' + (fut ? ' fut' : nv ? ' n' + nv : '') + (+day === +today0 ? ' hj' : '') + (calDay === k ? ' sel' : '')}
                aria-label={tip}
                onClick={fut ? undefined : () => setCalDay(calDay === k ? null : k)}
              >
                {dd}
              </button>,
            )
          }
          return { key: m0.getTime(), name: MONTHS[m0.getMonth()], year: m0.getFullYear() !== today0.getFullYear() ? String(m0.getFullYear()) : '', tot: tot ? fmtMin(tot) + ' · ' + plural(active, 'dia', 'dias') : 'sem estudo', cells }
        })
        const o = calDay ? days[calDay] : undefined
        const dd = calDay ? new Date(calDay + 'T12:00:00') : null
        return {
          body: (
            <>
              <div className="mnav">
                <button
                  type="button"
                  aria-label="Meses anteriores"
                  onClick={() => {
                    setCalOff(calOff + 1)
                    setCalDay(null)
                  }}
                >
                  ‹
                </button>
                {calOff > 0 && (
                  <button
                    type="button"
                    aria-label="Meses seguintes"
                    onClick={() => {
                      setCalOff(Math.max(0, calOff - 1))
                      setCalDay(null)
                    }}
                  >
                    ›
                  </button>
                )}
              </div>
              <div className="meses3">
                {months.map((m) => (
                  <div className="mes" key={m.key}>
                    <div className="mt">
                      <b className="acc">{m.name}</b>
                      <span>{m.year}</span>
                    </div>
                    <span className="mtot">{m.tot}</span>
                    <div className="mg" aria-hidden="true">
                      {['s', 't', 'q', 'q', 's', 's', 'd'].map((l, i) => (
                        <span key={i}>{l}</span>
                      ))}
                    </div>
                    <div className="mg">{m.cells}</div>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span className="sm">
                  {hasData ? 'Quanto mais escuro, mais tempo de estudo naquele dia. Toque num dia para ver os detalhes.' : 'O dia de hoje, com contorno, pode ser o primeiro a ganhar cor.'}
                </span>
                <span className="escala" aria-hidden="true">
                  menos <i style={{ background: 'var(--papel,#F4F4F4)' }} />
                  <i style={{ background: 'var(--sup-azul,#EDF0F3)' }} />
                  <i style={{ background: '#B9D4F0' }} />
                  <i style={{ background: '#0A72B9' }} />
                  <i style={{ background: 'var(--smalt,#0A72B9)' }} /> mais
                </span>
              </div>
              {calDay && dd && (
                <div className="det" aria-live="polite">
                  <span className="dd">{`${DS[dd.getDay()]}., ${dd.getDate()} de ${MONTHS_SHORT[dd.getMonth()]}.`}</span>
                  {[
                    { t: 'Tempo estudado', v: o ? fmtMin(o.min) : '—' },
                    { t: 'Aulas concluídas', v: o ? String(o.lessons) : '0' },
                    { t: 'Cursos', v: o ? [...o.courses].map((c) => shortName(data.courses[c]?.name ?? '')).join(', ') : '—' },
                    { t: 'Projetos enviados', v: o ? String(o.projects) : '0' },
                  ].map((r) => (
                    <div key={r.t}>
                      <span>{r.t}</span>
                      <b>{r.v}</b>
                    </div>
                  ))}
                </div>
              )}
            </>
          ),
        }
      },
      a_total: () => {
        if (!hasData) return { body: NO_HISTORY }
        return {
          body: (
            <>
              <div className="num">
                <b>{A.lessons}</b>
                <span>{A.lessons === 1 ? 'aula concluída' : 'aulas concluídas'}</span>
              </div>
              <div className="mini">
                {[
                  { t: 'Desde o começo', v: String(total.lessons) },
                  { t: 'Neste mês', v: String(aggregate(data, month0, endNow).lessons) },
                ].map((r) => (
                  <div key={r.t}>
                    <span>{r.t}</span>
                    <b>{r.v}</b>
                  </div>
                ))}
              </div>
            </>
          ),
        }
      },
      a_curso: () => {
        if (!hasData) return { body: NO_HISTORY }
        const porC: Record<string, number> = {}
        for (const x of data.sessions) if (x.dt >= ini && x.dt < endNow) porC[x.course] = (porC[x.course] || 0) + x.lessons
        const ks = Object.keys(porC).sort((a, b) => porC[b] - porC[a])
        const tot = ks.reduce((a, k) => a + porC[k], 0)
        if (!tot) return { body: <Empty t="Nenhuma aula neste período" txt="Escolha um período maior lá em cima para ver a divisão entre os seus cursos." /> }
        const C2 = 2 * Math.PI * 46
        const si = sel.a_curso
        let off = 0
        return {
          glass: true,
          body: (
            <>
              <div className="rosca">
                <span className="rc">
                  <svg viewBox="0 0 120 120" aria-hidden="true">
                    <circle className="trk" cx="60" cy="60" r="46" />
                    {ks.map((k, i) => {
                      const len = (porC[k] / tot) * C2
                      const el = (
                        <circle
                          key={k}
                          className={'s' + cIdx(k)}
                          cx="60"
                          cy="60"
                          r="46"
                          style={{ strokeDasharray: Math.max(0, len - 5).toFixed(1) + ' ' + C2.toFixed(1), strokeDashoffset: (-off).toFixed(1), opacity: si == null || si === i ? 1 : 0.28 }}
                        />
                      )
                      off += len
                      return el
                    })}
                  </svg>
                  <span className="ct">
                    <b>{tot}</b>
                    {tot === 1 ? 'aula' : 'aulas'}
                  </span>
                </span>
                <div className="leg">
                  {ks.map((k, i) => (
                    <button type="button" key={k} className={'s' + cIdx(k)} onClick={pick('a_curso', i)} onMouseEnter={pick('a_curso', i)}>
                      <i />
                      <span>
                        {shortName(data.courses[k].name)}
                        <small>{plural(porC[k], 'aula', 'aulas')}</small>
                      </span>
                      <b>{Math.round((porC[k] / tot) * 100)}%</b>
                    </button>
                  ))}
                </div>
              </div>
              <p className="tip" aria-live="polite">
                {si != null && ks[si] ? `${plural(porC[ks[si]], 'aula', 'aulas')} em ${data.courses[ks[si]].name}.` : 'Toque num curso para destacar.'}
              </p>
            </>
          ),
        }
      },
      a_dia: () => {
        if (!hasData) return { body: NO_HISTORY }
        const its = Array.from({ length: 10 }, (_, i) => {
          const dd = new Date(today0.getTime() - (9 - i) * DAY)
          const o = days[dayKey(dd)]
          return { v: o ? o.lessons : 0, lab: DS[dd.getDay()], tip: DSL[dd.getDay()] + ', ' + short(dd), hoje: +dd === +today0 }
        })
        const mx = Math.max(...its.map((x) => x.v), 1)
        const si = sel.a_dia
        return {
          glass: true,
          body: (
            <Bars
              cls="bars rot"
              bars={its.map((x, i) => ({
                h: ((x.v / mx) * 100).toFixed(1) + '%',
                lab: x.lab,
                val: x.v ? String(x.v) : '',
                cls: 'bar' + (x.v ? '' : ' zero') + (x.hoje ? ' hoje' : '') + (si === i ? ' on' : ''),
                tip: x.tip + ': ' + plural(x.v, 'aula', 'aulas'),
                go: pick('a_dia', i),
              }))}
              tip={si != null ? its[si].tip + ': ' + plural(its[si].v, 'aula', 'aulas') : 'Últimos 10 dias.'}
            />
          ),
        }
      },
      h_periodo: () => {
        if (!hasData) return { body: NO_HISTORY }
        const per: [string, number][] = [
          ['Manhã', 0],
          ['Tarde', 0],
          ['Noite', 0],
        ]
        for (const x of data.sessions) {
          if (x.dt >= ini && x.dt < endNow) {
            const h = x.dt.getHours()
            per[h < 12 ? 0 : h < 18 ? 1 : 2][1] += x.min
          }
        }
        const tot = per.reduce((a, q) => a + q[1], 0)
        if (!tot) return { body: <Empty t="Nada neste período" txt="Escolha um período maior lá em cima." /> }
        const mx = Math.max(...per.map((q) => q[1]))
        const si = sel.h_periodo
        const IC = [
          'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z M12 2v2 M12 20v2 M4 12H2 M22 12h-2 M5 5l1.5 1.5 M17.5 17.5L19 19 M5 19l1.5-1.5 M17.5 6.5L19 5',
          'M3 18h18 M6 18a6 6 0 0 1 12 0 M12 6v2 M4.5 10l1.5 1.5 M19.5 10L18 11.5',
          'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
        ]
        return {
          glass: true,
          body: (
            <Bars
              cls="bars rot tres"
              bars={per.map(([lab, v], i) => ({
                h: Math.max(6, Math.round((v / mx) * 100)) + '%',
                lab,
                val: Math.round((v / tot) * 100) + '%',
                cls: 'bar p' + i + (v ? '' : ' zero') + (si === i ? ' on' : ''),
                ic: IC[i],
                tip: `${lab}: ${fmtMin(v)} (${Math.round((v / tot) * 100)}%)`,
                go: pick('h_periodo', i),
              }))}
              tip={si != null && per[si] ? `${per[si][0]}: ${fmtMin(per[si][1])} no período.` : 'Manhã até 12h · tarde 12h–18h · noite depois das 18h.'}
            />
          ),
        }
      },
      f_seq: () => {
        const dots = Array.from({ length: 14 }, (_, i) => {
          const dd = new Date(today0.getTime() - (13 - i) * DAY)
          return studied(dd) ? 'ok' : +dd === +today0 ? 'hj' : ''
        })
        return {
          body: (
            <>
              <div className="seq">
                <span className="selo fl" aria-hidden="true">
                  <svg className="shp" viewBox="0 0 100 100">
                    <path d={SELO_10} fill="#fff" />
                  </svg>
                  <svg width="28" height="28" viewBox="0 0 24 24">
                    <path d="M12 2.5c.8 3 4.6 5.2 4.6 10.1A4.6 4.6 0 0 1 12 17.2a4.6 4.6 0 0 1-4.6-4.6c0-2.3 1.3-3.4 2.3-4.6.1 2 1 3 2.1 3.1.2-3.1-.8-5.4.2-8.6z" fill="#131313" />
                    <path d="M12 21.5a3.2 3.2 0 0 1-3.2-3.2c0-1.6 1.3-2.4 2-3.4.3 1.2 1 1.8 1.8 1.8.6 0 1.2-.5 1.4-1.3.9 1 1.2 1.9 1.2 2.9a3.2 3.2 0 0 1-3.2 3.2z" fill="#0A72B9" />
                  </svg>
                </span>
                <div>
                  <b>{seq}</b> <span>{seq === 1 ? 'dia seguido' : 'dias seguidos'}</span>
                </div>
              </div>
              <div className="sem" aria-hidden="true">
                {Array.from({ length: 7 }, (_, i) => {
                  const dd = new Date(today0.getTime() - (6 - i) * DAY)
                  return (
                    <span key={i} className={(studied(dd) ? 'ok' : '') + (+dd === +today0 ? ' hj' : '')}>
                      <i>
                        <svg viewBox="0 0 24 24">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                      </i>
                      {DS[dd.getDay()].charAt(0).toUpperCase()}
                    </span>
                  )
                })}
              </div>
              <p className="sm" style={{ margin: 0 }}>
                {hasData
                  ? (studied(today0) ? 'Hoje já conta. ' : seq ? 'Hoje ainda não teve aula. ' : '') +
                    `Maior sequência: ${plural(best, 'dia', 'dias')}. Só conta dia com aula concluída ou atividade enviada.`
                  : 'Sua sequência começa no primeiro dia com aula concluída.'}
              </p>
              <div className="pontos" aria-hidden="true">
                {dots.map((p, i) => (
                  <i key={i} className={p || undefined} />
                ))}
              </div>
            </>
          ),
        }
      },
      p_proj: () => {
        const sent = data.projects.length
        const list = startedCourses.filter((k) => data.courses[k].project).map((k) => ({ k, t: data.courses[k].project, st: projOf(k) ? 'enviado' : 'a fazer', sub: 'Projeto de ' + data.courses[k].name }))
        return {
          body: (
            <>
              <div className="nums" style={{ '--c2': 'rgba(255,255,255,.7)' }}>
                {[
                  { v: sent, t: sent === 1 ? 'projeto enviado' : 'projetos enviados' },
                  { v: data.certificates.length, t: data.certificates.length === 1 ? 'certificado' : 'certificados' },
                  { v: list.filter((l) => l.st === 'a fazer').length, t: 'por fazer nos seus cursos' },
                ].map((n) => (
                  <div key={n.t}>
                    <b>{n.v}</b>
                    <span>{n.t}</span>
                  </div>
                ))}
              </div>
              {list.length > 0 && (
                <div className="cursos">
                  {list.map((c) => (
                    <div className="cur" key={c.k}>
                      <b>{c.t}</b>
                      <small>{c.st}</small>
                      <small style={{ gridColumn: '1/-1' }}>{c.sub}</small>
                    </div>
                  ))}
                </div>
              )}
              <p className="sm" style={{ margin: 0 }}>
                {sent
                  ? 'Todos aparecem no mural de Projetos e certificados.'
                  : list.length
                    ? 'Cada curso termina com um projeto seu. Quando você enviar o primeiro, ele aparece aqui e no seu mural.'
                    : 'Seus projetos aparecem aqui quando você começar um curso.'}
              </p>
            </>
          ),
        }
      },
      m_metas: () => ({
        body: (
          <div className="metas">
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.4 }}>Metas são opcionais. Se quiser, escolha uma para acompanhar aqui.</p>
            <button type="button" className="pill out" style={{ alignSelf: 'flex-start', minHeight: 36 }} aria-disabled="true" disabled>
              + Nova meta · em breve
            </button>
          </div>
        ),
      }),
      trilha: () => trail(),
      ramos: () => branches(),
      boas: () => ({
        body: (
          <div className="boas">
            <div>
              <h2>
                Seu progresso começa <span className="acc">na primeira aula</span>
              </h2>
              <p style={{ fontWeight: 700 }}>O caminho está desenhado, falta só o primeiro passo: a primeira aula.</p>
              <p>Assim que você concluir uma aula, esta página começa a se preencher: tempo de estudo, dias seguidos, cursos, projetos e os seus horários.</p>
              <Link className="pill ink" href="/cursos">
                Escolher meu primeiro curso
              </Link>
            </div>
            <div className="previa">
              {[
                ['Tempo de estudo', 'por dia, semana e mês'],
                ['Aulas concluídas', 'e o que avançou em cada curso'],
                ['Calendário', 'os dias em que você estudou'],
                ['Projetos', 'o que você construiu'],
                ['Horários', 'quando você costuma estudar'],
                ['Metas', 'se você quiser definir'],
              ].map(([b, t]) => (
                <div key={b}>
                  <b>{b}</b>
                  {t}
                </div>
              ))}
            </div>
          </div>
        ),
      }),
    }

    // ---------- trilha: marcos reais num caminho desenhado à mão ----------
    function trail() {
      const rnd = (sd: number) => {
        let a = sd
        return () => (a = (a * 9301 + 49297) % 233280) / 233280
      }
      const curve = (P: number[][]) => {
        let dd = 'M' + P[0][0].toFixed(1) + ' ' + P[0][1].toFixed(1)
        for (let i = 0; i < P.length - 1; i++) {
          const a = P[i - 1] || P[i]
          const b = P[i]
          const c = P[i + 1]
          const e = P[i + 2] || c
          dd += ` C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`
        }
        return dd
      }
      const IC: Record<string, string> = {
        play: 'M9.5 6.5v11l8.5-5.5z',
        livro: 'M5 5.5h6.5v13H5z M12.5 5.5H19v13h-6.5',
        check: 'M5.5 12.5l4.5 4.5 8.5-9.5',
        bandeira: 'M6.5 21V4 M6.5 5h11l-2.5 3.5 2.5 3.5h-11',
        estrela: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.7 1.1-6.1L3.2 9.4l6.1-.8z',
        pino: 'M12 21s6-5.6 6-10.5a6 6 0 0 0-12 0C6 15.4 12 21 12 21z M12 8.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
        mais: 'M12 6v12 M6 12h12',
      }
      type Mark = { dt?: Date; t: string; ic: string; det: string; pri?: number; cls?: string; fant?: boolean; dtTxt?: string }
      const name = (k: string | null) => (k && data.courses[k] ? shortName(data.courses[k].name) : '')
      let marks: Mark[] = []
      let cta = ''
      if (hasData) {
        const ses = data.sessions
        const M: Mark[] = [{ dt: ses[0].dt, t: 'Primeira aula', ic: 'play', det: `Você começou ${name(ses[0].course)} em ${dmy(ses[0].dt)}.`, pri: 1 }]
        let cum = 0
        let ai = 0
        const goals = [10, 25, 50, 100, 200]
        for (const x of ses) {
          cum += x.lessons
          while (ai < goals.length && cum >= goals[ai]) {
            M.push({ dt: x.dt, t: goals[ai] + ' aulas', ic: 'livro', det: `Você chegou a ${goals[ai]} aulas concluídas em ${dmy(x.dt)}.`, pri: 3 })
            ai++
          }
        }
        for (const m of data.modules) M.push({ dt: m.dt, t: 'Módulo concluído', ic: 'check', det: `Módulo concluído em ${name(m.course)}, em ${dmy(m.dt)}.`, pri: 4 })
        for (const p of data.projects) M.push({ dt: p.dt, t: 'Projeto enviado', ic: 'bandeira', cls: 'lima', det: `${p.course ? 'Projeto de ' + name(p.course) : 'Projeto'} enviado em ${dmy(p.dt)}.`, pri: 2 })
        for (const c of data.certificates) M.push({ dt: c.dt, t: 'Certificado', ic: 'estrela', cls: 'lima', det: `Certificado de ${c.title} emitido em ${dmy(c.dt)}.`, pri: 1 })
        marks = M.sort((a, b) => a.pri! - b.pri! || a.dt!.getTime() - b.dt!.getTime())
          .slice(0, 7)
          .sort((a, b) => a.dt!.getTime() - b.dt!.getTime())
        marks.push({
          dt: today0,
          t: 'Hoje',
          ic: 'pino',
          cls: 'azul',
          det: `Até hoje: ${plural(total.lessons, 'aula concluída', 'aulas concluídas')}, ${fmtMin(total.min)} de estudo, ${plural(total.days, 'dia', 'dias')} com estudo.`,
          dtTxt: plural(total.lessons, 'aula', 'aulas'),
        })
        const doing = courseKeys
          .map((k) => ({ k, done: lessonsIn(k), last: Math.max(0, ...data.sessions.filter((x) => x.course === k).map((x) => +x.dt)) }))
          .filter((o) => o.done && data.courses[o.k].total && o.done < data.courses[o.k].total)
          .sort((a, b) => b.last - a.last)[0]
        if (doing) {
          const f = data.courses[doing.k].total - doing.done
          marks.push({ t: 'Próximo marco', ic: 'mais', cls: 'fantasma', fant: true, dtTxt: 'faltam ' + plural(f, 'aula', 'aulas'), det: `Faltam ${plural(f, 'aula', 'aulas')} para concluir ${name(doing.k)}.` })
        } else {
          marks.push({ t: 'Próximo curso', ic: 'mais', cls: 'fantasma', fant: true, dtTxt: 'você escolhe', det: 'Escolha o próximo curso em Explorar cursos.' })
          cta = 'Explorar cursos'
        }
      } else {
        marks = [
          { t: 'Você está aqui', ic: 'pino', cls: 'azul', dtTxt: 'hoje', det: 'Seu caminho começa na primeira aula.' },
          { t: 'Primeira aula', ic: 'play', cls: 'fantasma', fant: true, dtTxt: 'ainda por vir', det: 'Quando você concluir a primeira aula, ela vira o primeiro marco.' },
          { t: 'Primeiro módulo', ic: 'check', cls: 'fantasma', fant: true, dtTxt: 'ainda por vir', det: 'Cada módulo concluído ganha um marco.' },
          { t: 'Primeiro projeto', ic: 'bandeira', cls: 'fantasma', fant: true, dtTxt: 'ainda por vir', det: 'Cada curso termina com um projeto seu.' },
          { t: 'Certificado', ic: 'estrela', cls: 'fantasma', fant: true, dtTxt: 'ainda por vir', det: 'Ao concluir um curso, o certificado aparece no caminho.' },
        ]
        cta = 'Escolher um curso'
      }
      const n = marks.length
      const R = rnd(7)
      const pts = marks.map((_, i) => [60 + (i * 680) / Math.max(1, n - 1), i % 2 ? 92 + R() * 22 : 150 + R() * 24])
      const R2 = rnd(23)
      const pts2 = pts.map((q) => [q[0] + (R2() - 0.5) * 9, q[1] + (R2() - 0.5) * 9])
      const sol = hasData ? pts.slice(0, n - 1) : pts.slice(0, 1)
      const sol2 = hasData ? pts2.slice(0, n - 1) : pts2.slice(0, 1)
      const lineOf = (P: number[][]) => curve(P.length > 1 ? P : [P[0], [P[0][0] + 0.1, P[0][1]]])
      const si = sel.trilha
      const label = (m: Mark) => (m.dt && !m.dtTxt ? dmShort(m.dt) : m.dtTxt || '')
      return {
        body: (
          <div className="trl">
            <div className="trw">
              <svg className="tr" viewBox="0 0 800 260" role="img" aria-label={`Trajetória de estudo com ${n} marcos: ${marks.map((m) => m.t).join(', ')}`}>
                <path className="tf" d={hasData ? curve(pts.slice(n - 2)) : curve(pts)} />
                <path className="t2" d={lineOf(sol2)} />
                <path className="t1" d={lineOf(sol)} />
                {marks.map((m, i) => {
                  const [x, y] = pts[i]
                  const high = i % 2 === 1
                  return (
                    <g key={i}>
                      <path className={'mk ' + (m.cls || '')} d={SELO_10} transform={`translate(${(x - 22).toFixed(1)} ${(y - 22).toFixed(1)}) scale(.44)`} />
                      <path className={'ico' + (m.cls === 'azul' ? ' br' : '')} d={IC[m.ic]} transform={`translate(${(x - 10).toFixed(1)} ${(y - 10).toFixed(1)}) scale(.834)`} />
                      <text className="dt" x={x.toFixed(1)} y={(high ? y - 46 : y + 42).toFixed(1)} textAnchor="middle">
                        {label(m)}
                      </text>
                      <text x={x.toFixed(1)} y={(high ? y - 28 : y + 60).toFixed(1)} textAnchor="middle">
                        {m.t}
                      </text>
                    </g>
                  )
                })}
              </svg>
              {marks.map((m, i) => (
                <button
                  type="button"
                  key={i}
                  className={'mkb' + (si === i ? ' on' : '')}
                  style={{ left: (pts[i][0] / 8).toFixed(2) + '%', top: (pts[i][1] / 2.6).toFixed(2) + '%' }}
                  aria-label={m.t + (label(m) ? ', ' + label(m) : '')}
                  onClick={pick('trilha', i)}
                />
              ))}
            </div>
            <p className="tip" aria-live="polite">
              {si != null && marks[si]
                ? marks[si].det
                : hasData
                  ? 'Toque num marco para ver o que aconteceu. Só aparece aqui o que você realmente fez.'
                  : 'Cada marco só aparece depois de acontecer de verdade. Nada é preenchido antes.'}
            </p>
            <ol className="trlist">
              {marks.map((m, i) => (
                <li key={i} className={m.fant ? 'fant' : m.cls === 'lima' ? 'lima' : undefined}>
                  <b>{m.t}</b>
                  <span>{label(m)}</span>
                </li>
              ))}
            </ol>
            {cta && (
              <Link className="pill ink tr-cta" href="/cursos" style={{ textDecoration: 'none' }}>
                {cta}
              </Link>
            )}
          </div>
        ),
      }
    }

    // ---------- ramos: um por curso, uma folha por aula concluída, um fruto por projeto ----------
    function branches() {
      const rnd = (sd: number) => {
        let a = sd
        return () => (a = (a * 9301 + 49297) % 233280) / 233280
      }
      const curve = (P: number[][]) => {
        let dd = 'M' + P[0][0].toFixed(1) + ' ' + P[0][1].toFixed(1)
        for (let i = 0; i < P.length - 1; i++) {
          const a = P[i - 1] || P[i]
          const b = P[i]
          const c = P[i + 1]
          const e = P[i + 2] || c
          dd += ` C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`
        }
        return dd
      }
      const LEAF = 'M0 0 C6 -11 20 -11 27 0 C20 11 6 11 0 0Z'
      const STAR = 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.7 1.1-6.1L3.2 9.4l6.1-.8z'
      const branch = (sd: number, slots: number, full: number, nome: string, info: string, sent: boolean, cert: boolean, aria: string) => {
        const R = rnd(sd)
        const x0 = 14
        const x1 = 346
        const ph = Array.from({ length: 7 }, (_, i) => [x0 + (i * (x1 - x0)) / 6, 44 + Math.sin(i * 1.1 + sd) * 7 + (R() - 0.5) * 4])
        const yAt = (x: number) => {
          const j = Math.min(5, Math.max(0, Math.floor((x - x0) / ((x1 - x0) / 6))))
          const a = ph[j]
          const b = ph[j + 1]
          return a[1] + (b[1] - a[1]) * ((x - a[0]) / (b[0] - a[0]))
        }
        const leaves = Array.from({ length: slots }, (_, i) => {
          const x = 30 + (i + 0.5) * (312 / slots)
          const ang = (i % 2 ? 40 : -40) + (R() - 0.5) * 14
          return { cls: 'fo ' + (i < full ? 'c' : 'v'), tf: `translate(${x.toFixed(1)} ${yAt(x).toFixed(1)}) rotate(${ang.toFixed(0)}) scale(${slots > 10 ? '.78' : '.95'})` }
        })
        return (
          <div className="rm" key={sd}>
            <div className="rh">
              <b>{nome}</b>
              <span>{info}</span>
            </div>
            <svg viewBox="0 0 400 78" role="img" aria-label={aria}>
              <path className="ha" d={curve(ph)} />
              {leaves.map((f, i) => (
                <path key={i} className={f.cls} d={LEAF} transform={f.tf} />
              ))}
              <circle className={'fr ' + (sent ? 'c' : 'v')} cx="368" cy={yAt(346).toFixed(1)} r="9" />
              {cert && <path className="es" d={STAR} transform={`translate(381 ${(yAt(346) - 8).toFixed(1)}) scale(.66)`} />}
            </svg>
          </div>
        )
      }
      const legend = (note: string) => (
        <p className="rmleg">
          <span>
            <i className="lgc" />
            aula concluída
          </span>
          <span>
            <i style={{ borderStyle: 'dashed', opacity: 0.6 }} />
            ainda por vir
          </span>
          <span>
            <i style={{ background: '#CCFB55' }} />
            projeto enviado
          </span>
          <span>{note}</span>
        </p>
      )
      const ks = startedCourses
        .map((k) => ({ k, last: Math.max(...data.sessions.filter((x) => x.course === k).map((x) => +x.dt)) }))
        .sort((a, b) => b.last - a.last)
        .slice(0, 5)
        .map((o) => o.k)
      if (!ks.length) {
        return {
          body: (
            <div className="rms">
              {branch(11, 8, 0, 'Seu primeiro curso', 'a primeira folha nasce na primeira aula', false, false, 'Ramo vazio: ainda não há aulas concluídas')}
              {legend('')}
              <Link className="pill ink tr-cta" href="/cursos" style={{ textDecoration: 'none' }}>
                Escolher um curso
              </Link>
            </div>
          ),
        }
      }
      let grouped = false
      const rows = ks.map((k, i) => {
        const total2 = data.courses[k].total
        const done = Math.min(lessonsIn(k), total2 || 1e9)
        const slots = total2 ? Math.min(total2, 14) : Math.max(1, Math.min(done, 14))
        const full = total2 ? (done >= total2 ? slots : Math.min(slots - 1, Math.max(1, Math.round((done / total2) * slots)))) : slots
        if (total2 > 14) grouped = true
        const sent = projOf(k)
        const cert = certOf(k)
        const nm = shortName(data.courses[k].name)
        const info = done + (total2 ? ' de ' + total2 + ' aulas' : done === 1 ? ' aula' : ' aulas') + (total2 && done >= total2 ? ' · concluído' : '') + (sent ? ' · projeto enviado' : '') + (cert ? ' · certificado' : '')
        return branch(11 + i * 5, slots, full, nm, info, sent, cert, `${nm}: ${done}${total2 ? ' de ' + total2 : ''} aulas concluídas${sent ? ', projeto enviado' : ''}${cert ? ', certificado emitido' : ''}`)
      })
      return {
        body: (
          <div className="rms">
            {rows}
            {legend(grouped ? 'Em cursos longos, cada folha agrupa várias aulas.' : '')}
          </div>
        ),
      }
    }

    return { perName, C }
  }

  // ---------- biblioteca de widgets ----------
  const onPage = new Set(items.map((x) => x.id))
  const libItems = IDS.filter((id) => !W[id].onlyNew && (libCat === 'todas' || W[id].cat === libCat))

  return (
    <div className="fy-progresso fy-pg" ref={rootRef}>
      <div className="pg">
        <section className="head">
          <div>
            <h1>
              Meu <span className="acc">progresso</span>
            </h1>
            <p>{phrase}</p>
          </div>
        </section>

        <div className="barra">
          {hasData && (
            <div className="per" role="group" aria-label="Período">
              {PERIODS.map((k) => (
                <button type="button" key={k} className={k === period ? 'on' : ''} aria-pressed={k === period} onClick={() => setPeriod(k)}>
                  {{ hoje: 'Hoje', '7d': '7 dias', '30d': '30 dias', semana: 'Esta semana', mes: 'Este mês', '3m': '3 meses', ano: 'Este ano', tudo: 'Tudo' }[k]}
                </button>
              ))}
            </div>
          )}
          <div className="dir">
            {editing && (
              <>
                <span className="salvo" aria-live="polite">
                  {savedMsg}
                </span>
                <button type="button" className="pill out" onClick={() => save(null, 'Organização padrão restaurada')}>
                  Restaurar padrão
                </button>
                <button type="button" className="pill out" onClick={() => setLibOpen(true)}>
                  + Adicionar widgets
                </button>
              </>
            )}
            <button
              type="button"
              className={'pill ' + (editing ? 'ink' : 'out')}
              aria-pressed={editing}
              onClick={() => {
                setEditing(!editing)
                setLibOpen(false)
                setSavedMsg('')
              }}
            >
              {editing ? 'Concluir' : 'Personalizar página'}
            </button>
          </div>
        </div>

        <div className={'grade' + (editing ? ' editando' : '')}>
          {widgets &&
            items.map((x, i) => {
              const w = W[x.id]
              const tam = w.tams.includes(x.tam) ? x.tam : w.d
              const c: WBody = widgets.C[x.id]?.() ?? { body: NO_HISTORY }
              return (
                <section
                  key={x.id}
                  className={'wd s' + SPAN[tam] + (c.glass ? ' gl' : '') + (grabbed === x.id ? ' pega' : '')}
                  data-w={x.id}
                  style={{ '--s': String(SPAN[tam]), '--bg': w.bg, '--d': (0.1 + i * 0.05).toFixed(2) + 's' }}
                  aria-label={w.t}
                >
                  <div className="ctl" aria-label={`Editar widget ${w.t}`}>
                    <span className="g">
                      <button type="button" className="dr" aria-label={`Arrastar ${w.t}`} onPointerDown={(e) => startDrag(e, x.id)}>
                        <svg className="ic" width="16" height="16" viewBox="0 0 24 24" style={{ strokeWidth: 3 }}>
                          <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
                        </svg>
                      </button>
                      <button type="button" aria-label="Mover para antes" onClick={() => move(x.id, -1)}>
                        ←
                      </button>
                      <button type="button" aria-label="Mover para depois" onClick={() => move(x.id, 1)}>
                        →
                      </button>
                    </span>
                    <span className="g" role="group" aria-label="Tamanho">
                      {(['P', 'M', 'G', 'XG'] as Size[])
                        .filter((t) => w.tams.includes(t))
                        .map((t) => (
                          <button
                            type="button"
                            key={t}
                            className={t === tam ? 'on' : ''}
                            aria-pressed={t === tam}
                            aria-label={'Tamanho ' + SIZE_NAME[t]}
                            onClick={() => save(items.map((y) => (y.id === x.id ? { ...y, tam: t } : y)))}
                          >
                            {t}
                          </button>
                        ))}
                    </span>
                    <span className="g">
                      <button
                        type="button"
                        aria-label={`Ocultar ${w.t}`}
                        onClick={() => {
                          save(items.filter((y) => y.id !== x.id))
                          toast(w.t + ' foi ocultado. Ele continua na biblioteca.')
                        }}
                      >
                        <svg className="ic" width="16" height="16" viewBox="0 0 24 24">
                          <path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.6M6.4 7.6A17 17 0 0 0 2.5 12S6 18 12 18a9 9 0 0 0 3.9-.9" />
                        </svg>
                      </button>
                    </span>
                  </div>
                  <div className="wh">
                    <div>
                      <span className="k">{w.cat + (w.per && hasData ? ' · ' + widgets.perName.toLowerCase() : '')}</span>
                      <h3>{w.t}</h3>
                    </div>
                    {c.seg && !editing && c.seg}
                  </div>
                  <div className="corpo" style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
                    {c.body}
                  </div>
                </section>
              )
            })}
        </div>

        <details className="como">
          <summary>Como contamos o seu tempo de estudo</summary>
          <ul>
            <li>O tempo de estudo é a soma da duração das aulas que você concluiu (não o tempo com a página aberta).</li>
            <li>Um dia de estudo é um dia com pelo menos uma aula concluída ou um projeto enviado. Só entrar na plataforma não conta.</li>
            <li>O horário (manhã, tarde ou noite) é o momento em que você concluiu a aula.</li>
            <li>As comparações usam períodos equivalentes: “esta semana até hoje” é comparada com o mesmo trecho da semana passada.</li>
          </ul>
        </details>
      </div>

      {libOpen && (
        <>
          <div className="veil" aria-hidden="true" onClick={() => setLibOpen(false)} />
          <aside className="lib" role="dialog" aria-modal="true" aria-labelledby="lib-t" ref={libRef}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 id="lib-t">
                Biblioteca de <span className="acc">widgets</span>
              </h2>
              <button type="button" className="pill out" style={{ minHeight: 36, width: 36, padding: 0 }} aria-label="Fechar" onClick={() => setLibOpen(false)}>
                <svg className="ic" width="16" height="16" viewBox="0 0 24 24">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <div className="cats" role="group" aria-label="Categorias">
              {CATS.map((c) => (
                <button type="button" key={c} className={c === libCat ? 'on' : ''} aria-pressed={c === libCat} onClick={() => setLibCat(c)}>
                  {c === 'todas' ? 'Todos' : c}
                </button>
              ))}
            </div>
            <div className="lista">
              {libItems.map((id) => {
                const w = W[id]
                const there = onPage.has(id)
                return (
                  <div className="li" key={id}>
                    <span className="pv" style={{ '--bg': w.bg === '#fff' ? '#F4F4F4' : w.bg }} aria-hidden="true">
                      <svg className="ic" width="34" height="26" viewBox="0 0 34 26">
                        <path d={w.pv} />
                      </svg>
                    </span>
                    <span>
                      <b>{w.t}</b>
                      <span>{w.desc}</span>
                    </span>
                    <button
                      type="button"
                      className={there ? 'pill out' : 'pill ink'}
                      aria-disabled={there}
                      onClick={() => {
                        if (there) return
                        save([...items, { id, tam: w.d }])
                        toast(w.t + ' foi adicionado ao fim da página.')
                      }}
                    >
                      {there ? 'Na página' : 'Adicionar'}
                    </button>
                  </div>
                )
              })}
            </div>
          </aside>
        </>
      )}
    </div>
  )
}

