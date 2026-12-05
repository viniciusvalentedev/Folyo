'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { Fragment, useEffect, useMemo, useRef, useState, useTransition, type KeyboardEvent, type MouseEvent } from 'react'
import { FolyoLogo } from '@/components/brand/Logo'
import { useApp } from '@/components/providers/AppState'
import { ThemeToggle } from '@/components/providers/Theme'
import { completeOnboardingAction, skipOnboardingAction } from '@/lib/actions/profile'
import { SELO_PATH } from '@/components/ui/selo'
import { AREAS, LIFE_STAGES, MAX_INTERESTS, MAX_WANTS, WANTS } from '@/lib/trails'

/*
 * Primeiro acesso (protótipo da Gigi, artboard "Primeiro acesso · 3 perguntas"):
 * 1) a placa de rua (em que ponto da jornada você está: escolha única);
 * 2) a pasta (o que você procura na Folyo: guarde quantos cartões quiser, até 6);
 * 3) "o que forma a sua Folyo" (skills e áreas em volta do selo, até 15).
 * As respostas são gravadas no banco ao tocar em "Concluir" (antes da tela de parabéns).
 * Com ?editar=1 (link "Editar respostas" do Início e do Perfil), as escolhas atuais voltam marcadas.
 */

/** Visual de cada placa (cores, lado e altura no poste), na ordem de LIFE_STAGES. */
const PLACAS = [
  { bg: '#0A72B9', fg: '#FFFFFF', side: 'dir', top: '104px', r: '-3deg', ri: '-28deg', ic: 'M7 10a5 5 0 0 1 10 0v9a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1z M9.5 5.6V4h5v1.6 M9.5 14h5v3.5h-5z' },
  { bg: '#B9D4F0', fg: '#131313', side: 'esq', top: '200px', r: '4deg', ri: '28deg', ic: 'M12 3v18 M12 5.5h6.5l2 2.5-2 2.5H12 M12 12.5H5.5l-2 2.5 2 2.5H12 M8.5 21h7' },
  { bg: '#B9D4F0', fg: '#131313', side: 'dir', top: '296px', r: '-2deg', ri: '-28deg', ic: 'M2.5 9 12 4.5 21.5 9 12 13.5z M6.5 11v4.6c0 1.3 2.5 2.9 5.5 2.9s5.5-1.6 5.5-2.9V11 M21.5 9v5' },
  { bg: '#CCFB55', fg: '#131313', side: 'esq', top: '392px', r: '3deg', ri: '28deg', ic: 'M4 5.5h12.5a2.5 2.5 0 0 1 0 5H4a2.5 2.5 0 0 1 0-5z M6.5 10.5V18h10.5 M15 14.5a2 2 0 1 0 0 .01 M14 16.3 13.3 20l1.7-1 1.7 1-.7-3.7' },
  { bg: '#0A72B9', fg: '#FFFFFF', side: 'dir', top: '488px', r: '-4deg', ri: '-28deg', ic: 'M3.5 8h17v11h-17z M8.5 8V5.5h7V8 M3.5 13h17 M11 13v2h2v-2' },
]

/** Cartões da pasta (pergunta 2), na ordem das opções que aparecem (WANTS sem as antigas). */
const CARTOES: Record<string, { b: string; f: string; ic: string }> = {
  estagio: { b: '#0A72B9', f: '#DCEFFF', ic: 'M7.5 3.5h9v17h-9z M10 3.5v2.5h4V3.5 M12 10.6a1.9 1.9 0 1 0 0 .01 M9.6 16.2c.5-1.5 1.4-2.2 2.4-2.2s1.9.7 2.4 2.2' },
  emprego: { b: '#085B94', f: '#CCFB55', ic: 'M15 3.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10z M11.4 12.1 3.5 20v.5h3v-2h2v-2h2l1.9-1.9 M16.2 7.2h.01' },
  habilidades: { b: '#0A72B9', f: '#EDF0F3', ic: 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z' },
  curriculo: { b: '#085B94', f: '#B9D4F0', ic: 'M6 3h8.5L18 6.5V21H6z M14.5 3v3.5H18 M9 11h6 M9 14.5h6 M9 18h3.5 M10.8 7.3a1.3 1.3 0 1 0 0 .01' },
  portfolio: { b: '#0A72B9', f: '#8FC4F0', ic: 'M3.5 6.5h7v6h-7z M13.5 4h7v9h-7z M3.5 15.5h7v4.5h-7z M13.5 16h7v4h-7z' },
  crescer: { b: '#0A72B9', f: '#DCEFFF', ic: 'M3.5 20h4.5v-4.5h4.5V11h4.5V6.5h3.5 M15 3.5h5v5' },
  empreender: { b: '#085B94', f: '#EDF0F3', ic: 'M12 3c3.5 1.2 6 4.5 6 8.5 0 1.8-.5 3.4-1.4 4.7H7.4A8 8 0 0 1 6 11.5C6 7.5 8.5 4.2 12 3z M9.5 20h5 M10.5 16.2V20 M13.5 16.2V20 M12 8.5a1.6 1.6 0 1 0 0 .01' },
  'mudar-area': { b: '#0A72B9', f: '#B9D4F0', ic: 'M4 8h13 M13.5 4.5 17 8l-3.5 3.5 M20 16H7 M10.5 12.5 7 16l3.5 3.5' },
}
const OBJ = WANTS.filter((w) => !w.legacy)

/** Posição (em % do palco) e formato de cada skill em volta do selo, na ordem de AREAS. */
const SKILL_POS: Record<string, [number, number, string]> = {
  criatividade: [38, 8, 'pill'], comunicacao: [62, 8, 'tag'], 'resolucao-problemas': [15, 22, 'card'], 'trabalho-equipe': [85, 22, 'card'],
  design: [33, 31, 'circ'], marketing: [67, 31, 'pill'], tecnologia: [9, 44, 'tag'], programacao: [25, 49, 'pill'], vendas: [75, 49, 'circ'],
  idiomas: [91, 44, 'pill'], organizacao: [33, 66, 'pill'], escrita: [67, 66, 'circ'], ia: [11, 63, 'card'], 'foto-video': [89, 63, 'tag'],
  empreendedorismo: [18, 79, 'card'], financas: [82, 79, 'tag'], lideranca: [38, 92, 'tag'], arquitetura: [62, 92, 'pill'],
}
const CORES = ['#DCEFFF', '#EDF0F3', '#EDF0F3', '#0A72B9', '#085B94', '#0A72B9']
const SLOT = [[12, 12], [37, 10], [63, 10], [88, 12], [9, 38], [91, 38], [9, 64], [91, 64]]
const MSLOT = [[27, 8], [73, 8], [27, 24.5], [73, 24.5], [27, 41], [73, 41], [27, 57.5], [73, 57.5]]
const RR = ['-4deg', '3deg', '-2deg', '4deg', '-3deg', '2deg', '3deg', '-3deg']

const Arrow = () => (
  <span className="ico">
    <svg className="ic" width="18" height="18" viewBox="0 0 24 24" style={{ strokeWidth: 2.4 }} aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  </span>
)

/** Título que entra palavra por palavra; a palavra marcada com * vira a itálica de destaque. */
function Q({ words, start = 0.1, step = 0.06 }: { words: string; start?: number; step?: number }) {
  return (
    <>
      {words.split(' ').map((w, i) => {
        const acc = w.startsWith('*')
        return (
          <Fragment key={i}>
            {i > 0 && ' '}
            <span className="w">
              <span className={acc ? 'acc' : undefined} style={{ '--d': (start + i * step).toFixed(2) + 's' }}>
                {acc ? w.slice(1) : w}
              </span>
            </span>
          </Fragment>
        )
      })}
    </>
  )
}

export function OnboardingView() {
  const { s, a, toast } = useApp()
  const router = useRouter()
  const editing = useSearchParams().get('editar') === '1'
  const root = useRef<HTMLDivElement>(null)

  // Editando: as respostas atuais voltam marcadas.
  const [momento, setMomento] = useState(() => (editing ? LIFE_STAGES.findIndex((x) => x.id === s.user.stage) : -1))
  const [objetivos, setObjetivos] = useState<string[]>(() => (editing ? s.goals.wants.filter((w) => OBJ.some((o) => o.id === w)) : []))
  const [skills, setSkills] = useState<string[]>(() =>
    editing ? AREAS.filter((x) => s.user.interests.some((i) => i.toLowerCase() === x.label.toLowerCase())).map((x) => x.id) : [],
  )
  const [passo, setPasso] = useState(1)
  const [dir, setDir] = useState(1)
  const [sai, setSai] = useState(false)
  const [erro, setErro] = useState('')
  const [pop, setPop] = useState(0)
  const [pronto, setPronto] = useState(false)
  const [saving, startSaving] = useTransition()
  const timer = useRef(0)

  useEffect(() => {
    const t = window.setTimeout(() => setPronto(true), 1700)
    return () => {
      window.clearTimeout(t)
      window.clearTimeout(timer.current)
    }
  }, [])

  const ir = (n: number) => {
    if (sai) return
    setDir(n > passo ? 1 : -1)
    setSai(true)
    setErro('')
    timer.current = window.setTimeout(() => {
      setPasso(n)
      setSai(false)
      window.scrollTo(0, 0)
    }, 320)
  }

  const escolher = (i: number) => {
    setMomento(i)
    setErro('')
  }
  const alternar = (id: string) => {
    setErro('')
    if (objetivos.includes(id)) return setObjetivos(objetivos.filter((x) => x !== id))
    if (objetivos.length >= MAX_WANTS) return setErro(`Dá para guardar até ${MAX_WANTS} cartões.`)
    setObjetivos([...objetivos, id])
    setPop((p) => p + 1)
  }
  const alternarSkill = (id: string) => {
    setErro('')
    if (skills.includes(id)) return setSkills(skills.filter((x) => x !== id))
    if (skills.length >= MAX_INTERESTS) return setErro(`Dá para escolher até ${MAX_INTERESTS}.`)
    setSkills([...skills, id])
  }

  /** "Concluir": grava no banco e só então mostra os parabéns. */
  const concluir = () => {
    const answers = { stage: LIFE_STAGES[momento].id, areas: skills, wants: objetivos }
    startSaving(async () => {
      const result = await completeOnboardingAction(answers)
      if (!result.ok) {
        setErro(result.error)
        return
      }
      a.completeOnboarding(answers)
      ir(4)
    })
  }

  const avancar = () => {
    if (saving) return
    if (passo === 1 && momento < 0) return setErro('Escolha uma placa para continuar.')
    if (passo === 2 && !objetivos.length) return setErro('Guarde pelo menos um cartão.')
    if (passo === 3 && !skills.length) return setErro('Escolha pelo menos uma skill.')
    if (passo === 3) return concluir()
    ir(passo + 1)
  }

  const pular = (e: MouseEvent) => {
    e.preventDefault()
    // Editando, ou já salvou (tela de parabéns): só volta ao início.
    if (editing || passo === 4) return router.push('/inicio')
    startSaving(async () => {
      const result = await skipOnboardingAction()
      if (!result.ok) return toast(result.error, 'err')
      router.replace('/inicio')
      router.refresh()
    })
  }

  // Teclado na placa: setas trocam a escolha (padrão de grupo de opções).
  const onPlacaKey = (e: KeyboardEvent) => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return
    e.preventDefault()
    const n = LIFE_STAGES.length
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
    const i = ((momento < 0 ? 0 : momento + d) + n) % n
    escolher(i)
    window.setTimeout(() => root.current?.querySelector<HTMLButtonElement>(`[data-livro="${i}"]`)?.focus(), 0)
  }

  const p = passo
  const primeiro = s.user.first || 'você'
  const nObj = objetivos.length
  const nSk = skills.length
  const nIn = nObj
  const meio = (nIn - 1) / 2
  const sp = nIn > 1 ? Math.min(8, 30 / (nIn - 1)) : 0
  const msp = nIn > 1 ? Math.min(13, 50 / (nIn - 1)) : 0

  const resumo = useMemo(() => {
    const r: { t: string; c: string }[] = []
    if (momento >= 0) r.push({ t: LIFE_STAGES[momento].title, c: '#fff' })
    objetivos.forEach((id) => r.push({ t: WANTS.find((w) => w.id === id)?.label ?? id, c: '#EDF0F3' }))
    skills.slice(0, 6).forEach((id, i) => r.push({ t: AREAS.find((x) => x.id === id)?.label ?? id, c: ['#DCEFFF', '#EDF0F3', '#0A72B9'][i % 3] }))
    if (skills.length > 6) r.push({ t: '+' + (skills.length - 6) + ' skills', c: '#fff' })
    return r
  }, [momento, objetivos, skills])

  const bloq = (p === 1 && momento < 0) || (p === 2 && !nObj) || (p === 3 && !nSk) || saving
  const msg = erro || (p === 1 ? (momento < 0 ? 'Escolha um' : '') : p === 2 ? (nObj ? '' : 'Escolha quantos quiser') : p === 3 ? (nSk ? '' : 'Escolha quantas quiser') : '')

  return (
    <div className="fy fy-onb fy-pg">
      <div className="root" ref={root}>
        <div className="grain" aria-hidden="true" />
        <svg className={'fio p' + Math.min(p, 3)} viewBox="0 0 1400 300" preserveAspectRatio="none" aria-hidden="true">
          <path d="M-20 200C140 260 240 60 380 120s100 170 230 150 140-210 290-200 120 150 250 130 140-120 270-110" />
        </svg>

        <header className="top">
          <FolyoLogo height={30} />
          <div className="prog" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={Math.min(p, 3)} aria-label={p <= 3 ? `Pergunta ${p} de 3` : 'Perguntas respondidas'}>
            <span className="t">{p <= 3 ? '0' + p + ' / 03' : 'pronto'}</span>
            {[1, 2, 3].map((n) => (
              <span key={n} className={'b' + (n === p ? ' on' : n < p ? ' ok' : '')} />
            ))}
          </div>
          <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ThemeToggle />
            <a className="skip" href="/inicio" onClick={pular}>
              {editing && p <= 3 ? 'Voltar ao início' : 'Pular por agora'}
            </a>
          </span>
        </header>

        <main className={'stage' + (sai ? ' sai' : '')} style={{ '--dir': dir }}>
          {p === 1 && (
            <div className="step">
              <div className="p1g">
                <div>
                  <span className="kick">pergunta 01</span>
                  <h1 className="q">
                    <Q words="Em qual *ponto da jornada você está?" />
                  </h1>
                  <p className="hint">Cada placa aponta para um caminho. Escolha o seu.</p>
                  <div className="pick" aria-live="polite">
                    {momento >= 0 && (
                      <span className="pl2">
                        <i>
                          <svg className="ic" width="12" height="12" viewBox="0 0 24 24" style={{ strokeWidth: 3.4 }} aria-hidden="true">
                            <path d="M5 12l5 5L20 7" />
                          </svg>
                        </i>
                        {LIFE_STAGES[momento].title}
                      </span>
                    )}
                  </div>
                </div>
                <div className={'post' + (pronto ? ' pronto' : '') + (momento >= 0 ? ' tem' : '')} role="radiogroup" aria-label="Etapa da jornada" onKeyDown={onPlacaKey}>
                  <span className="pole" aria-hidden="true" />
                  <span className="base" aria-hidden="true" />
                  <span className="cap" aria-hidden="true">
                    <svg viewBox="0 0 100 100">
                      <path d={SELO_PATH} fill="#0A72B9" />
                    </svg>
                    <span>você está aqui?</span>
                  </span>
                  {LIFE_STAGES.map((m, i) => {
                    const v = PLACAS[i]
                    const on = momento === i
                    return (
                      <button
                        key={m.id}
                        type="button"
                        className={'pg ' + v.side + (on ? ' on' : '')}
                        role="radio"
                        aria-checked={on}
                        aria-label={m.title + ', ' + m.desc}
                        tabIndex={on || (momento < 0 && i === 0) ? 0 : -1}
                        data-livro={i}
                        style={{ '--t': v.top, '--r': v.r, '--ri': v.ri, '--bg': v.bg, '--fg': v.fg, '--d': (0.5 + i * 0.09).toFixed(2) + 's' }}
                        onClick={() => escolher(i)}
                      >
                        <span className="pl">
                          <span className="ico" aria-hidden="true">
                            <svg className="ic" width="20" height="20" viewBox="0 0 24 24">
                              <path d={v.ic} />
                            </svg>
                          </span>
                          <span className="tx">
                            <b>{m.title}</b>
                            <small>{m.desc}</small>
                          </span>
                        </span>
                        <span className="ok" aria-hidden="true">
                          <svg className="shp" viewBox="0 0 100 100">
                            <path d={SELO_PATH} fill="#0A72B9" />
                          </svg>
                          <svg className="ic" width="14" height="14" viewBox="0 0 24 24" style={{ strokeWidth: 3.4 }}>
                            <path d="M5 12l5 5L20 7" />
                          </svg>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {p === 2 && (
            <div className="step">
              <div className="p2g">
                <div>
                  <span className="kick">pergunta 02</span>
                  <h1 className="q">
                    <Q words="O que você *procura na Folyo?" />
                  </h1>
                  <p className="hint">Toque nos cartões para guardar seus objetivos na pasta. Toque de novo para tirar.</p>
                  <div className="cnt" aria-live="polite">
                    <b className={pop % 2 ? 'pop' : ''}>{nObj}</b>
                    <span>{nObj === 1 ? 'objetivo na pasta' : 'objetivos na pasta'}</span>
                  </div>
                </div>
                <div className="mesa" role="group" aria-label="O que você procura">
                  <span className="pb" aria-hidden="true" />
                  {OBJ.map((o, i) => {
                    const k = objetivos.indexOf(o.id)
                    const on = k >= 0
                    const c = CARTOES[o.id]
                    return (
                      <button
                        key={o.id}
                        type="button"
                        className={'cd' + (on ? ' in' : '')}
                        aria-pressed={on}
                        aria-label={o.label + (on ? ', guardado na pasta' : '')}
                        style={{
                          '--sx': SLOT[i][0] + '%',
                          '--sy': SLOT[i][1] + '%',
                          '--px': (50 + (k - meio) * sp).toFixed(1) + '%',
                          '--py': 64 - (k % 2) * 3 + '%',
                          '--msx': MSLOT[i][0] + '%',
                          '--msy': MSLOT[i][1] + '%',
                          '--mpx': (50 + (k - meio) * msp).toFixed(1) + '%',
                          '--mpy': 73 - (k % 2) * 2 + '%',
                          '--r': RR[i],
                          '--pr': on ? ((k % 2 ? 1 : -1) * (3 + k * 1.3)).toFixed(1) + 'deg' : '0deg',
                          '--bg': c.f,
                          '--d': (0.35 + i * 0.07).toFixed(2) + 's',
                        }}
                        onClick={() => alternar(o.id)}
                      >
                        <b>{o.label}</b>
                        <span className="ln" aria-hidden="true">
                          <i />
                          <i />
                        </span>
                        <span className="ico" aria-hidden="true">
                          <svg className="shp" viewBox="0 0 100 100">
                            <path d={SELO_PATH} fill="#fff" />
                          </svg>
                          <svg className="ic" width="20" height="20" viewBox="0 0 24 24">
                            <path d={c.ic} />
                          </svg>
                        </span>
                      </button>
                    )
                  })}
                  <span className="pf" aria-hidden="true">
                    <span className="tt">
                      <b>Meus objetivos</b>
                      <small>{nObj ? (nObj === 1 ? 'guardado aqui' : 'guardados aqui') : 'Toque nos cartões para guardar aqui'}</small>
                    </span>
                    <span className="num">{nObj}</span>
                  </span>
                </div>
              </div>
            </div>
          )}

          {p === 3 && (
            <div className="step">
              <div className="p3">
                <span className="kick">pergunta 03</span>
                <h1 className="q">
                  <Q words="O que forma a *sua Folyo?" step={0.05} />
                </h1>
                <p className="hint">Cole na sua Folyo as skills e áreas que você enxerga em você ou quer desenvolver. Não é prova: é ponto de partida.</p>
                <div className="orb" role="group" aria-label="Skills e áreas de interesse">
                  <svg className="fios" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                    {AREAS.map((k) => (
                      <line key={k.id} className={skills.includes(k.id) ? 'on' : ''} x1="50" y1="50" x2={SKILL_POS[k.id][0]} y2={SKILL_POS[k.id][1]} />
                    ))}
                  </svg>
                  <div className="nucleo" style={{ '--k': (1 + Math.min(nSk, 10) * 0.03).toFixed(2) }} aria-hidden="true">
                    <span className="sl">
                      <svg viewBox="0 0 100 100">
                        <path d={SELO_PATH} fill="#0A72B9" />
                      </svg>
                    </span>
                    <span className="nm">
                      <b>
                        Sua
                        <br />
                        <span className="acc">Folyo</span>
                      </b>
                      <small>{nSk ? nSk + (nSk === 1 ? ' skill escolhida' : ' skills escolhidas') : 'toque nas ideias em volta'}</small>
                    </span>
                  </div>
                  {AREAS.map((k, i) => {
                    const [x, y, f] = SKILL_POS[k.id]
                    const on = skills.includes(k.id)
                    return (
                      <button
                        key={k.id}
                        type="button"
                        className={'sk ' + f + (on ? ' on' : '')}
                        aria-pressed={on}
                        style={{
                          '--x': x + '%',
                          '--y': y + '%',
                          '--c': CORES[i % CORES.length],
                          '--d': (0.3 + i * 0.045).toFixed(2) + 's',
                          '--fd': (7 + ((i * 1.7) % 5)).toFixed(1) + 's',
                          '--fx': ((i % 3) - 1) * 3 + 'px',
                          '--fy': (i % 2 ? -5 : 5) + 'px',
                          '--r0': ((i % 3) - 1) * 1.5 + 'deg',
                          '--r1': (i % 2 ? 5 : -5) + (i % 3) + 'deg',
                        }}
                        onClick={() => alternarSkill(k.id)}
                      >
                        {k.label}
                        <span className="ck" aria-hidden="true">
                          <svg className="ic" width="12" height="12" viewBox="0 0 24 24" style={{ strokeWidth: 4 }}>
                            <path d="M5 12l5 5L20 7" />
                          </svg>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {p === 4 && (
            <div className="step">
              <div className="p4">
                <div className="burst" aria-hidden="true">
                  {Array.from({ length: 10 }, (_, i) => (
                    <i key={i} className="dot" style={{ '--a': i * 36 + 'deg', '--r': 100 + (i % 3) * 18 + 'px', '--c': CORES[i % CORES.length] }} />
                  ))}
                  <span className="sl">
                    <svg viewBox="0 0 100 100">
                      <path d={SELO_PATH} fill="#0A72B9" />
                    </svg>
                  </span>
                  <span className="ok">
                    <svg className="ic" width="56" height="56" viewBox="0 0 24 24" style={{ strokeWidth: 2.6 }}>
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                </div>
                <h1 className="q">
                  <span className="w">
                    <span style={{ '--d': '.5s' }}>Parabéns,</span>
                  </span>{' '}
                  <span className="w">
                    <span style={{ '--d': '.58s' }}>{primeiro}!</span>
                  </span>
                  <br />
                  <span className="w">
                    <span className="acc" style={{ '--d': '.7s' }}>
                      Vamos
                    </span>
                  </span>{' '}
                  <span className="w">
                    <span className="acc" style={{ '--d': '.78s' }}>
                      começar?
                    </span>
                  </span>
                </h1>
                <p className="hint">Você acabou de montar o primeiro pedacinho da sua Folyo. Agora é aprender, praticar e ver ela crescer.</p>
                <div className="resumo" aria-label="Suas respostas">
                  {resumo.map((r, i) => (
                    <span key={i} style={{ '--c': r.c, '--d': (1.1 + i * 0.06).toFixed(2) + 's' }}>
                      {r.t}
                    </span>
                  ))}
                </div>
                <div className="fim">
                  <a
                    className="btn lime"
                    href="/inicio"
                    onClick={(e) => {
                      e.preventDefault()
                      router.replace('/inicio')
                    }}
                  >
                    Começar minha jornada
                    <Arrow />
                  </a>
                  <p className="sm">Dá para mudar essas respostas quando quiser, em “Editar respostas” na página inicial.</p>
                </div>
              </div>
            </div>
          )}
        </main>

        <footer className="act">
          {p > 1 && (
            <button type="button" className="back" aria-label="Voltar para a pergunta anterior" disabled={saving} onClick={() => ir(p - 1)}>
              <svg className="ic" width="20" height="20" viewBox="0 0 24 24" style={{ strokeWidth: 2.2 }} aria-hidden="true">
                <path d="M19 12H5M11 6l-6 6 6 6" />
              </svg>
            </button>
          )}
          <span className={'msg' + (erro ? ' err' : '')} aria-live="polite">
            {msg}
          </span>
          {p <= 3 && (
            <button type="button" className="btn" aria-disabled={bloq} aria-busy={saving} onClick={avancar}>
              {p === 3 ? (saving ? 'Salvando…' : 'Concluir') : 'Continuar'}
              <Arrow />
            </button>
          )}
        </footer>
      </div>
    </div>
  )
}
