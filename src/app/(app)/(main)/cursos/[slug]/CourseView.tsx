'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { CourseCardFy, useCourseCard } from '@/components/course/FyCourseCard'
import { useApp } from '@/components/providers/AppState'
import { useShop } from '@/components/providers/Shop'
import { LinkForm } from '@/components/works/LinkForm'
import { canWatch, formatBRL, formatDateBR, PROMO } from '@/lib/cart'
import { categoryOf, findCourse, isListed, lessonsOf } from '@/lib/domain/catalog'
import { issuesCertificate, offersProject } from '@/lib/domain/derive'
import { isSoon } from '@/lib/domain/explore'
import { blockingIndex, followsSequence } from '@/lib/domain/sequence'
import { formatDate } from '@/lib/format'

/*
 * Página do curso no visual novo (vista "curso" do artboard "Explorar" do protótipo da Gigi):
 * apresentação e compra no topo, "Estudar e enviar o projeto" para quem já tem acesso, e a página de
 * venda (o que vai aprender, o que está incluído, conteúdo, projeto, para quem é, investimento).
 * Só aparece o que está cadastrado no curso: nada de seção vazia nem texto inventado.
 * Quem libera aula e vídeo é o banco; aqui os botões só levam para a compra ou para a aula.
 */

const CHECK = (
  <i>
    <svg className="ic" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style={{ strokeWidth: 3 }}>
      <path d="M5 12l5 5L20 7" />
    </svg>
  </i>
)

const durText = (min: number) => (min >= 60 ? Math.floor(min / 60) + 'h' + (min % 60 ? String(min % 60).padStart(2, '0') : '') : min + ' min')

export function CourseView({ id }: { id: string }) {
  const { s, d, a, toast, catalog } = useApp()
  const { offer: offerOf, shop } = useShop()
  const router = useRouter()
  const toCard = useCourseCard()
  const course = findCourse(catalog, id)
  const [openMod, setOpenMod] = useState(0)
  const [busy, setBusy] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [desc, setDesc] = useState('')
  const [error, setError] = useState('')
  const [linkOpen, setLinkOpen] = useState(false)
  const pageRef = useRef<HTMLElement>(null)
  const buyRef = useRef<HTMLElement>(null)

  // Barra de compra do celular: só aparece quando o cartão de compra sai da tela (nunca dois botões ao mesmo tempo).
  useEffect(() => {
    const target = buyRef.current
    const page = pageRef.current
    if (!target || !page || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((es) => page.classList.toggle('cp-ve-compra', es.some((e) => e.isIntersecting)), { threshold: 0.15 })
    io.observe(target)
    return () => io.disconnect()
  }, [course?.id])

  if (!course) {
    return (
      <div className="fy-explorar fy-pg">
        <div className="pg">
          <div className="vazio">
            <h3>Curso não encontrado</h3>
            <p className="sm" style={{ margin: 0 }}>
              Ele pode ter sido despublicado ou removido do catálogo.
            </p>
            <div className="atalhos">
              <button type="button" onClick={() => router.push('/cursos')}>
                Explorar cursos
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const st = d.courseStats[course.id]
  const cat = categoryOf(catalog, course.cat)
  const card = toCard(course)
  const lessons = lessonsOf(course)
  const minutes = lessons.reduce((sum, l) => sum + (l.min || 0), 0)
  const soon = isSoon(course)
  const archived = course.status === 'arquivado'
  // Curso arquivado: quem já começou continua; ninguém novo entra.
  const locked = archived && !st.started
  const offer = offerOf(course)
  const mustBuy = offer.kind === 'a-venda'
  const promo = mustBuy && shop.promoActive && !!course.promo
  const hasProject = offersProject(course)
  const cert = issuesCertificate(course)
  const sequential = followsSequence(s.role)
  const blockerOf = (lessonId: string) =>
    sequential ? blockingIndex(lessons, lessons.findIndex((x) => x.id === lessonId), (lid) => !!s.completed[lid]) : -1

  const buy = () => router.push('/comprar/' + course.id)
  const openLesson = (lessonId: string) => {
    if (mustBuy) return buy()
    if (locked) return
    const blocker = blockerOf(lessonId)
    if (blocker >= 0) {
      toast(`Conclua a aula ${blocker + 1} antes de abrir esta.`, 'info')
      return
    }
    a.openLesson(course.id, lessonId)
    if (!st.started) toast(`Curso iniciado: ${course.title}.`, 'ok')
    router.push(`/aula/${course.id}/${lessonId}`)
  }
  const toStudy = () => document.getElementById('estudo')?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  // ---------- botão principal ----------
  let ctaTxt: string
  let ctaShort: string
  let ctaCls = 'pill lime'
  let ctaDisabled = false
  let act: () => void
  if (st.started) {
    ctaTxt = 'Continuar estudando'
    ctaShort = 'Continuar'
    act = toStudy
  } else if (locked) {
    ctaTxt = 'Curso arquivado'
    ctaShort = 'Arquivado'
    ctaCls = 'pill out'
    ctaDisabled = true
    act = () => toast('Este curso não recebe novas matrículas.', 'info')
  } else if (soon) {
    ctaTxt = 'Em breve'
    ctaShort = 'Em breve'
    ctaCls = 'pill out'
    ctaDisabled = true
    act = () => toast('Este curso ainda está em produção.', 'info')
  } else if (mustBuy) {
    ctaTxt = 'Comprar curso · ' + formatBRL(offer.priceCents)
    ctaShort = 'Comprar'
    act = buy
  } else {
    ctaTxt = offer.kind === 'gratuito' ? 'Começar grátis' : 'Começar curso'
    ctaShort = ctaTxt
    act = () => openLesson(st.resume.id)
  }
  const payText = soon
    ? 'Preço divulgado no lançamento.'
    : offer.kind === 'gratuito'
      ? 'Sem custo. Basta ter uma conta Folyo.'
      : offer.kind === 'comprado'
        ? 'Curso comprado: já está liberado na sua conta.'
        : offer.kind === 'pre-acesso'
          ? `Pré-acesso de lançamento até ${formatDateBR(offer.until)}.`
          : offer.kind === 'equipe'
            ? 'Acesso liberado para a equipe Folyo.'
            : 'Pagamento pelo Mercado Pago.'

  // ---------- conteúdo da página de venda ----------
  const audience = (course.audience || '')
    .split(/\n+|;\s*/)
    .map((x) => x.trim().replace(/\.$/, ''))
    .filter(Boolean)
  const prerequisites = (course.prerequisites ?? []).map((pid) => findCourse(catalog, pid)?.title).filter(Boolean)
  const facts = [
    { t: 'Nível do curso', v: course.level, s: '' },
    course.instructor ? { t: 'Instrutor', v: course.instructor, s: '' } : null,
    course.language ? { t: 'Idioma', v: course.language, s: '' } : null,
    prerequisites.length ? { t: 'Antes, faça', v: prerequisites.join(' · '), s: '' } : null,
    cert && course.certificate?.note ? { t: 'Certificado', v: course.certificate.note, s: '' } : null,
  ].filter((x): x is { t: string; v: string; s: string } => !!x)
  const included = [
    course.modules.length ? { t: 'Módulos', v: String(course.modules.length), s: '' } : null,
    lessons.length ? { t: 'Aulas', v: String(lessons.length), s: '' } : null,
    minutes ? { t: 'Duração', v: durText(minutes), s: 'soma das aulas' } : null,
    hasProject ? { t: 'Projeto prático', v: 'Incluído', s: course.project.title } : null,
    cert ? { t: 'Certificado', v: 'Incluído', s: hasProject ? 'ao concluir aulas e projeto' : 'ao concluir as aulas' } : null,
  ].filter((x): x is { t: string; v: string; s: string } => !!x)
  const includes = soon
    ? []
    : [
        lessons.length ? (lessons.length === 1 ? 'A aula do curso' : `Todas as ${lessons.length} aulas`) : 'Todas as aulas do curso',
        hasProject ? 'Projeto prático: ' + course.project.title : '',
        cert ? 'Certificado de conclusão' : '',
        'Acesso pelo celular ou computador',
      ].filter(Boolean)
  const summaryLine = [lessons.length ? `${lessons.length} ${lessons.length === 1 ? 'aula curta' : 'aulas curtas'}` : 'Aulas curtas', hasProject ? 'um projeto prático seu' : '', cert ? 'certificado' : '']
    .filter(Boolean)
    .join(' · ')
  const contentLine = [
    course.modules.length ? `${course.modules.length} ${course.modules.length === 1 ? 'módulo' : 'módulos'}` : '',
    lessons.length ? `${lessons.length} ${lessons.length === 1 ? 'aula' : 'aulas'}` : '',
    minutes ? durText(minutes) : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const phrase = course.subtitle?.trim() || course.summary
  const shortText = course.subtitle?.trim() ? course.summary : ''
  const related = catalog.courses
    .filter((x) => x.id !== course.id && isListed(x, d.courseStats[x.id]?.started))
    .map((x) => ({ x, p: (x.cat === course.cat ? 3 : 0) + x.skills.filter((k) => course.skills.includes(k)).length + (isSoon(x) ? 0 : 1) }))
    .filter((o) => o.p >= 2)
    .sort((m, n) => n.p - m.p)
    .slice(0, 3)
    .map((o) => toCard(o.x))

  // ---------- estudar e enviar o projeto (só com acesso ao curso) ----------
  const canStudy = canWatch(offer) && !locked && !soon
  const works = s.works.filter((w) => w.courseId === course.id)
  const sent = works[0] ?? null
  const next = lessons.find((l) => !s.completed[l.id])
  const sendProject = async () => {
    if (!file || busy) return
    setBusy(true)
    setError('')
    const result = await a.uploadPdf(file, { courseId: course.id, title: '' })
    if (result.ok && desc.trim()) a.updateWork(result.id, { desc: desc.trim() })
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setFile(null)
    setDesc('')
    toast('Projeto enviado. Já está no seu mural de Projetos e certificados.', 'ok')
  }
  let certTitle: string
  let certText: string
  if (st.certified) {
    certTitle = 'Certificado emitido em ' + formatDate(st.certDate)
    certText = 'Ele já está no seu mural de Projetos e certificados.'
  } else if (!cert) {
    certTitle = 'Este curso não tem certificado'
    certText = 'O projeto continua indo para o seu mural.'
  } else {
    const left = st.total - st.done
    certTitle = 'Como liberar o certificado'
    certText = [left ? (left === 1 ? 'assistir mais 1 aula' : `assistir mais ${left} aulas`) : 'aulas concluídas', hasProject ? (st.delivered ? 'projeto enviado' : 'enviar o projeto') : '']
      .filter(Boolean)
      .join(' · ')
  }

  return (
    <div className="fy-explorar fy-pg">
      <div className="pg">
        <main className="vw cp" ref={pageRef} style={{ '--c': card.color }}>
          <nav className="migalha" aria-label="Você está em">
            <Link href="/cursos" className="mlink">
              Explorar cursos
            </Link>
            <span aria-hidden="true">/</span>
            <Link href={'/cursos?area=' + cat.id} className="mlink">
              {cat.name}
            </Link>
            <span aria-hidden="true">/</span>
            <span className="at" aria-current="page">
              {course.title}
            </span>
          </nav>

          <section className="cp-hero">
            <div className="cp-hl">
              <p className="cp-meta">
                <span>{cat.name}</span>
                <span>Nível {course.level.toLowerCase()}</span>
                {card.free && <span className="gr">Grátis</span>}
                {soon && <span>Em breve</span>}
                {archived && <span>Arquivado</span>}
              </p>
              <h1>{course.title}</h1>
              {phrase && <p className="cp-frase">{phrase}</p>}
              {shortText && <p className="cp-curta">{shortText}</p>}
              {audience.length > 0 && (
                <p className="cp-para">
                  <b>Indicado para </b>
                  {audience.slice(0, 2).join(' · ')}
                </p>
              )}
              <p className="cp-resumo">{summaryLine}</p>
            </div>
            <aside className="cp-compra" aria-label="Preço e compra" ref={buyRef}>
              <div className="cp-vis" aria-hidden="true">
                {course.images?.cover && (
                  // eslint-disable-next-line @next/next/no-img-element -- imagem pública do Storage, escolhida no painel
                  <img src={course.images.cover.url} alt="" style={{ objectPosition: `${course.images.cover.x}% ${course.images.cover.y}%` }} />
                )}
                <span className="cp-vis-t">{cat.name}</span>
                <span className="cp-vis-n">{lessons.length ? `${lessons.length} ${lessons.length === 1 ? 'aula' : 'aulas'}` : ''}</span>
              </div>
              <div className="cp-preco">
                <b>{card.priceTxt}</b>
                <span>{promo ? '' : card.priceSub}</span>
              </div>
              {promo && (
                <p className="cp-promo">
                  Cupom de lançamento <b>{PROMO.code}</b> dá 1 mês de pré-acesso grátis. Use no carrinho.
                </p>
              )}
              <button type="button" className={ctaCls} aria-disabled={ctaDisabled} onClick={act}>
                {ctaTxt}
              </button>
              <p className="cp-pag">{payText}</p>
            </aside>
          </section>

          {canStudy && (
            <section className="bloco estudo" id="estudo">
              <div className="es-h">
                <h2>
                  Estudar <span className="acc">{hasProject ? 'e enviar o projeto' : 'as aulas'}</span>
                </h2>
              </div>
              <p className="es-p">
                {hasProject
                  ? 'Assista às aulas e envie o projeto deste curso. Ele vai direto para o seu mural de Projetos e certificados.'
                  : 'Assista às aulas no seu ritmo. O progresso fica salvo na sua conta.'}
              </p>
              {lessons.length > 0 && (
                <>
                  <div className="es-prog">
                    <div className="es-bar" aria-hidden="true">
                      <i style={{ width: `${st.pct}%` }} />
                    </div>
                    <b>
                      {st.done} de {st.total} aulas
                    </b>
                  </div>
                  <button type="button" className="pill ink es-go" onClick={() => openLesson((next ?? lessons[0]).id)}>
                    {!st.done ? 'Começar a primeira aula' : next ? 'Continuar: ' + next.title : 'Rever as aulas'}
                  </button>
                  <div className="es-aulas">
                    {lessons.map((l) => {
                      const done = !!s.completed[l.id]
                      const blocked = blockerOf(l.id) >= 0
                      return (
                        <button
                          type="button"
                          key={l.id}
                          className={'es-a' + (done ? ' on' : '')}
                          aria-disabled={blocked || undefined}
                          onClick={() => openLesson(l.id)}
                          aria-label={`${l.title}${done ? ', concluída' : blocked ? ', bloqueada até concluir as anteriores' : ''}. Abrir aula`}
                        >
                          <span className="es-ck">
                            <svg className="ic" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style={{ strokeWidth: 3 }}>
                              <path d="M5 12l5 5L20 7" />
                            </svg>
                          </span>
                          <span className="es-t">
                            <small>{l.module}</small>
                            {l.title}
                          </span>
                          <span className="es-m">{l.min ? l.min + ' min' : ''}</span>
                        </button>
                      )
                    })}
                  </div>
                </>
              )}
              {hasProject && (
                <div className="es-envio">
                  <div className="es-proj">
                    <h3>{course.project.title}</h3>
                    {course.project.brief && <p>{course.project.brief}</p>}
                    {course.project.expected && (
                      <>
                        <b className="es-lb">O que entregar</b>
                        <p>{course.project.expected}</p>
                      </>
                    )}
                    <p className="es-meta">Formatos: PDF (até 20 MB) ou um link · sem prazo de entrega</p>
                  </div>
                  <div className="es-form">
                    {sent && (
                      <div className="es-ok">
                        <b>Projeto enviado em {formatDate(sent.createdAt)}</b>
                        <span>
                          {sent.kind === 'pdf' ? (sent.file?.name ?? 'PDF') : sent.url} · {works.length === 1 ? '1 material' : `${works.length} materiais`}
                        </span>
                        <Link className="pill out" href="/projetos">
                          Ver no meu mural
                        </Link>
                      </div>
                    )}
                    {st.started ? (
                      <>
                        <h3 className="es-ft">{sent ? 'Enviar nova versão' : 'Enviar projeto'}</h3>
                        <label className={'es-drop' + (file ? ' tem' : '')} htmlFor="es-arq">
                          <svg className="ic" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 16V4 M7 9l5-5 5 5 M4 16v4h16v-4" />
                          </svg>
                          <span>{file ? file.name : 'Escolher arquivo'}</span>
                          <small>{file ? 'Toque para trocar' : 'PDF · até 20 MB'}</small>
                        </label>
                        <input
                          id="es-arq"
                          className="fileh"
                          type="file"
                          accept="application/pdf,.pdf"
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            e.target.value = ''
                            if (!f) return
                            setFile(f)
                            setError('')
                          }}
                        />
                        <label className="es-l" htmlFor="es-desc">
                          Descrição <span>opcional</span>
                        </label>
                        <textarea
                          id="es-desc"
                          className="es-in"
                          rows={3}
                          maxLength={400}
                          placeholder="Conte em poucas linhas o que você fez."
                          value={desc}
                          onChange={(e) => setDesc(e.target.value.slice(0, 400))}
                        />
                        {error && (
                          <p className="es-erro" role="alert">
                            {error}
                          </p>
                        )}
                        <button type="button" className={'pill ink' + (busy ? ' load' : '')} onClick={sendProject} disabled={busy || !file}>
                          {busy ? 'Enviando…' : sent ? 'Enviar nova versão' : 'Enviar projeto'}
                        </button>
                        <button type="button" className="lnk es-link" onClick={() => setLinkOpen(true)}>
                          Prefere enviar um link?
                        </button>
                        <LinkForm open={linkOpen} onClose={() => setLinkOpen(false)} cid={course.id} item={null} />
                      </>
                    ) : (
                      <p className="es-p" style={{ margin: 0 }}>
                        Comece o curso para enviar o seu projeto.
                      </p>
                    )}
                  </div>
                </div>
              )}
              <div className={'es-cert' + (st.certified ? ' on' : '')}>
                <span className="es-ci" aria-hidden="true">
                  <svg className="ic" width="22" height="22" viewBox="0 0 24 24">
                    <circle cx="12" cy="9" r="6" />
                    <path d="M8.5 14L7 22l5-3 5 3-1.5-8" />
                  </svg>
                </span>
                <div>
                  <b>{certTitle}</b>
                  <span>{certText}</span>
                </div>
                {st.certified && (
                  <Link className="pill lime" href="/certificados">
                    Ver certificado
                  </Link>
                )}
              </div>
            </section>
          )}

          {course.outcomes.length > 0 && (
            <section className="cp-sec" aria-labelledby="cp-apr">
              <h2 id="cp-apr">
                Ao longo do curso, você vai <span className="acc">aprender a</span>
              </h2>
              <ul className="cp-check">
                {course.outcomes.map((x) => (
                  <li key={x}>
                    {CHECK}
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
              {course.skills.length > 0 && (
                <p className="cp-sk">
                  <b>Habilidades </b>
                  {course.skills.join(' · ')}
                </p>
              )}
            </section>
          )}

          {course.description && course.description !== course.summary && (
            <section className="cp-sec" aria-labelledby="cp-sob">
              <h2 id="cp-sob">
                Sobre o <span className="acc">curso</span>
              </h2>
              {course.description.split(/\n+/).map((p, i) => (
                <p className="cp-prob" key={i}>
                  {p}
                </p>
              ))}
            </section>
          )}

          {facts.length > 1 && (
            <section className="cp-sec" aria-labelledby="cp-fic">
              <h2 id="cp-fic">
                Ficha do <span className="acc">curso</span>
              </h2>
              <dl className="cp-inc">
                {facts.map((x) => (
                  <div key={x.t}>
                    <dt>{x.t}</dt>
                    <dd>{x.v}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <section className="cp-sec" aria-labelledby="cp-inc">
            <h2 id="cp-inc">
              O que está <span className="acc">incluído</span>
            </h2>
            <dl className="cp-inc">
              {included.map((x) => (
                <div key={x.t}>
                  <dt>{x.t}</dt>
                  <dd>
                    {x.v}
                    {x.s && <small>{x.s}</small>}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {course.modules.length > 0 && (
            <section className="cp-sec" aria-labelledby="cp-con">
              <div className="cp-h">
                <h2 id="cp-con">
                  Conteúdo do <span className="acc">curso</span>
                </h2>
                <span>{contentLine}</span>
              </div>
              <div className="cp-acc">
                {course.modules.map((m, i) => {
                  const open = openMod === i
                  return (
                    <div className={'mod' + (open ? ' on' : '')} key={m.id}>
                      <button type="button" aria-expanded={open} onClick={() => setOpenMod(open ? -1 : i)}>
                        <b>{String(i + 1).padStart(2, '0')}</b>
                        <span>{m.title}</span>
                        <small>{m.lessons.length + (m.lessons.length === 1 ? ' aula' : ' aulas')}</small>
                        <svg className="ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M6 9l6 6 6-6" />
                        </svg>
                      </button>
                      {open && (
                        <ol>
                          {m.lessons.map((l) => (
                            <li key={l.id}>
                              <div className="cp-al">
                                <span className="t">{l.title}</span>
                                <span className="d">{l.min ? l.min + ' min' : ''}</span>
                              </div>
                              {l.desc && <p>{l.desc}</p>}
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {hasProject && (
            <section className="cp-proj" aria-labelledby="cp-pj">
              <div className="cp-pj-h">
                <span className="cp-k">Projeto prático</span>
                <h2 id="cp-pj">{course.project.title}</h2>
                {course.project.brief && <p>{course.project.brief}</p>}
              </div>
              {course.project.expected && (
                <div className="cp-pj-g">
                  <div>
                    <h3>O que você entrega</h3>
                    <p>{course.project.expected}</p>
                  </div>
                </div>
              )}
              <p className="cp-pj-f">Ao entregar, o projeto vai para o seu mural de projetos e pode entrar no seu portfólio e no seu currículo.</p>
            </section>
          )}

          {audience.length > 0 && (
            <section className="cp-sec" aria-labelledby="cp-pq">
              <h2 id="cp-pq">
                Para quem é <span className="acc">este curso</span>
              </h2>
              <ul className="cp-check">
                {audience.map((x) => (
                  <li key={x}>
                    {CHECK}
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="cp-inv" id="investimento" aria-labelledby="cp-iv">
            <div>
              <span className="cp-k">Investimento</span>
              <h2 id="cp-iv">{course.title}</h2>
              <ul className="cp-check">
                {includes.map((x) => (
                  <li key={x}>
                    {CHECK}
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="cp-iv-c">
              <div className="cp-preco">
                <b>{card.priceTxt}</b>
                <span>{promo ? '' : card.priceSub}</span>
              </div>
              <button type="button" className={ctaCls} aria-disabled={ctaDisabled} onClick={act}>
                {ctaTxt}
              </button>
              <p className="cp-pag">{payText}</p>
            </div>
          </section>

          {related.length > 0 && (
            <section className="bloco" style={{ background: 'transparent', paddingLeft: 0, paddingRight: 0 }}>
              <h2>
                Você também pode <span className="acc">gostar</span>
              </h2>
              <div className="trilho">
                {related.map((c, i) => (
                  <CourseCardFy key={c.course.id} card={c} i={i} compact />
                ))}
              </div>
            </section>
          )}
          <div className="barra">
            <div>
              <span className="v">{card.priceTxt}</span>
              <small>{card.priceSub}</small>
            </div>
            <button type="button" className={ctaCls} aria-disabled={ctaDisabled} onClick={act}>
              {ctaShort}
            </button>
          </div>
        </main>
      </div>
    </div>
  )
}
