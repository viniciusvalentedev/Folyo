'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { useApp } from '@/components/providers/AppState'
import { drawCertificate } from '@/components/works/certificate-art'
import { useFocusTrap } from '@/lib/a11y'
import { categoryLook } from '@/lib/category-look'
import { useClock } from '@/lib/use-clock'
import { categoryOf, findCourse } from '@/lib/domain/catalog'
import { formatFileSize, hostOf, pdfUrl } from '@/lib/pdf-file'
import { WORK_DESC_MAX } from '@/lib/validation'

/*
 * Projetos e certificados no visual novo (artboard "Projetos" do protótipo da Gigi): um mural de cortiça
 * com os trabalhos (PDF ou link) e os certificados. Abrir um item faz ele "sair" do mural.
 * Os trabalhos são os mesmos da página do curso (enviar, editar, substituir, excluir); quem guarda e
 * confere o arquivo é o servidor. O que depende do banco e ainda não existe aparece como "em breve":
 * tirar do mural, capa própria, data de criação e o certificado em PDF.
 */

type Tab = 'todos' | 'projetos' | 'certificados'
type Item = {
  id: string
  kind: 'projeto' | 'certificado'
  name: string
  desc: string
  courseId: string | null
  cat: string
  at: string
  format: 'PDF' | 'LINK'
  fileName: string
  size: number | null
  url: string | null
  code?: string
  student?: string
  hours?: number | null
}

const PINS = ['#0A72B9', '#0A72B9', '#DCEFFF', '#085B94', '#EDF0F3', '#0A72B9']
const TITLE_MAX = 80
const brDate = (iso: string) => {
  const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR')
}
/** Inclinação fixa por item (o protótipo sorteava e guardava; aqui sai do id, sempre igual). */
const tilt = (id: string) => {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0
  return +(((Math.abs(h) % 500) / 100 - 2.5).toFixed(2))
}

export function ProjectsView({ initialTab = 'todos' }: { initialTab?: Tab }) {
  const { s, d, a, toast, catalog } = useApp()
  const [tab, setTab] = useState<Tab>(initialTab)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [f, setF] = useState({ course: '', cat: '', type: '', per: '', ord: 'rec' })
  const [open, setOpen] = useState<{ id: string; dx: number; dy: number; s: string; rot: number } | null>(null)
  const [closing, setClosing] = useState(false)
  const [mode, setMode] = useState<'ler' | 'editar'>('ler')
  const [confirm, setConfirm] = useState(false)
  const [edit, setEdit] = useState({ name: '', desc: '', url: '' })
  const [editErr, setEditErr] = useState('')
  const [adding, setAdding] = useState<{ ox: string; oy: string } | null>(null)
  const [addClosing, setAddClosing] = useState(false)
  const [form, setForm] = useState({ kind: 'pdf' as 'pdf' | 'link', name: '', desc: '', course: '', url: '' })
  const [file, setFile] = useState<File | null>(null)
  const [formErr, setFormErr] = useState('')
  const [saving, setSaving] = useState(false)
  const [fresh, setFresh] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [art, setArt] = useState<Record<string, string>>({})
  const clock = useClock()

  // ---------- itens do mural ----------
  const catOfCourse = (cid: string | null) => (cid ? (findCourse(catalog, cid)?.cat ?? 'outros') : 'outros')
  const all: Item[] = useMemo(
    () => [
      ...s.works.map(
        (w): Item => ({
          id: w.id,
          kind: 'projeto',
          name: w.title,
          desc: w.desc,
          courseId: w.courseId,
          cat: w.courseId ? (findCourse(catalog, w.courseId)?.cat ?? 'outros') : 'outros',
          at: w.updatedAt || w.createdAt,
          format: w.kind === 'pdf' ? 'PDF' : 'LINK',
          fileName: w.file?.name ?? '',
          size: w.file?.size ?? null,
          url: w.kind === 'link' ? w.url : null,
        }),
      ),
      ...d.certificates.map(
        (c): Item => ({
          id: 'cert-' + c.id,
          kind: 'certificado',
          name: c.course.title,
          desc: '',
          courseId: c.course.id,
          cat: c.course.cat,
          at: c.date,
          format: 'PDF',
          fileName: '',
          size: null,
          url: null,
          code: c.code,
          student: s.user.name,
          hours: c.course.certificate?.hours || c.course.hours || null,
        }),
      ),
    ],
    [s.works, s.user.name, d.certificates, catalog],
  )
  const catName = (cat: string) => (cat === 'outros' ? 'Outros' : categoryOf(catalog, cat).name)
  const catColor = (cat: string) => (cat === 'outros' ? '#F0F2F5' : categoryLook(categoryOf(catalog, cat)).color)
  const courseName = (cid: string | null) => (cid ? (findCourse(catalog, cid)?.title ?? '') : '')

  // miniaturas dos certificados (desenhadas uma vez no navegador)
  const certKey = all
    .filter((i) => i.kind === 'certificado')
    .map((i) => i.id + i.student + i.at)
    .join('|')
  useEffect(() => {
    let alive = true
    ;(async () => {
      const out: Record<string, string> = {}
      for (const it of all.filter((i) => i.kind === 'certificado')) {
        const u = await drawCertificate({ student: it.student ?? '', course: it.name, hours: it.hours ?? null, date: brDate(it.at), code: it.code ?? '' })
        if (u) out[it.id] = u
      }
      if (alive) setArt(out)
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a chave já resume o que muda no desenho
  }, [certKey])

  // filtro de período só no navegador (o relógio do servidor não é o do aluno)
  const now = clock?.getTime() ?? 0
  let list = all.filter((t) => tab === 'todos' || (tab === 'projetos' ? t.kind === 'projeto' : t.kind === 'certificado'))
  list = list.filter(
    (t) =>
      (!f.course || (f.course === 'indep' ? !t.courseId : t.courseId === f.course)) &&
      (!f.cat || t.cat === f.cat) &&
      (!f.type || (f.type === 'cert' ? t.kind === 'certificado' : t.kind === 'projeto' && t.format === f.type.toUpperCase())) &&
      (!f.per || !now || (now - new Date(t.at).getTime()) / 864e5 <= +f.per),
  )
  list.sort((x, y) => (new Date(y.at).getTime() - new Date(x.at).getTime()) * (f.ord === 'ant' ? -1 : 1))
  const projects = all.filter((t) => t.kind === 'projeto')
  const certs = all.filter((t) => t.kind === 'certificado')
  const courseCount = new Set(projects.filter((p) => p.courseId).map((p) => p.courseId)).size
  const last = [...projects].sort((x, y) => new Date(y.at).getTime() - new Date(x.at).getTime())[0]
  const filtering = !!(f.course || f.cat || f.type || f.per)
  const emptyAll = all.length === 0
  const emptyTab = !emptyAll && list.length === 0
  const pad = (n: number) => String(n).padStart(2, '0')

  // ---------- abrir / fechar um item ----------
  const openItem = (it: Item, i: number, e: ReactMouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const vw = window.innerWidth
    setOpen({
      id: it.id,
      dx: Math.round(r.left + r.width / 2 - vw / 2),
      dy: Math.round(r.top + r.height / 2 - window.innerHeight / 2),
      s: Math.max(0.2, Math.min(0.8, r.width / Math.min(1040, vw))).toFixed(2),
      rot: it.kind === 'certificado' ? (i % 2 ? 0.6 : -0.6) : tilt(it.id),
    })
    setClosing(false)
    setMode('ler')
    setConfirm(false)
  }
  const close = () => {
    if (!open || closing) return
    setClosing(true)
    setTimeout(() => {
      setOpen(null)
      setClosing(false)
      setMode('ler')
      setConfirm(false)
    }, 300)
  }
  const current = open ? all.find((t) => t.id === open.id) : undefined
  const viewTrap = useFocusTrap(!!open, () => (confirm ? setConfirm(false) : close()))

  // ---------- adicionar ----------
  const openAdd = (e?: ReactMouseEvent) => {
    let ox = '50%'
    let oy = '30%'
    if (e && e.clientX) {
      ox = Math.round((e.clientX / window.innerWidth) * 100) + '%'
      oy = Math.round((e.clientY / window.innerHeight) * 100) + '%'
    }
    setForm({ kind: 'pdf', name: '', desc: '', course: '', url: '' })
    setFile(null)
    setFormErr('')
    setAddClosing(false)
    setAdding({ ox, oy })
  }
  const closeAdd = () => {
    if (!adding || addClosing) return
    setAddClosing(true)
    setTimeout(() => {
      setAdding(null)
      setAddClosing(false)
    }, 300)
  }
  const addTrap = useFocusTrap(!!adding, () => closeAdd())

  async function saveNew() {
    if (saving) return
    if (form.kind === 'pdf' && !file) return setFormErr('Escolha o arquivo do projeto.')
    if (form.kind === 'link' && !form.url.trim()) return setFormErr('Cole o endereço do link.')
    if (!form.name.trim()) return setFormErr('Dê um nome ao projeto.')
    setSaving(true)
    setFormErr('')
    let id: string | null = null
    if (form.kind === 'pdf' && file) {
      const r = await a.uploadPdf(file, { courseId: form.course || null, title: form.name.trim() })
      if (!r.ok) {
        setSaving(false)
        return setFormErr(r.error)
      }
      id = r.id
      if (form.desc.trim()) a.updateWork(r.id, { desc: form.desc.trim() })
    } else {
      const r = a.addLinkWork({ courseId: form.course || null, title: form.name.trim(), desc: form.desc, url: form.url, public: false })
      if (!r.ok) {
        setSaving(false)
        return setFormErr(r.error)
      }
      id = r.id
    }
    setSaving(false)
    setAdding(null)
    if (tab === 'certificados') setTab('todos')
    setFresh(id)
    setTimeout(() => setFresh(null), 1400)
    toast('Projeto preso no mural.')
  }

  // ---------- editar / substituir / excluir ----------
  function saveEdit() {
    if (!current) return
    if (!edit.name.trim()) return setEditErr('O projeto precisa de um nome.')
    const patch: { title: string; desc: string; url?: string } = { title: edit.name.trim(), desc: edit.desc.trim() }
    if (current.format === 'LINK') patch.url = edit.url
    const r = a.updateWork(current.id, patch)
    if (r && !r.ok) return setEditErr(r.error)
    setMode('ler')
    setEditErr('')
    toast('Alterações salvas.')
  }
  async function replaceFile(fl: File) {
    if (!current) return
    setBusy(true)
    const r = await a.replacePdf(current.id, fl)
    setBusy(false)
    toast(r.ok ? 'Arquivo substituído. O título e a descrição continuam os mesmos.' : r.error, r.ok ? 'ok' : 'err')
  }
  function remove() {
    if (!current) return
    const id = current.id
    close()
    setTimeout(() => {
      a.removeWork(id)
      toast('Projeto e arquivo excluídos.')
    }, 320)
  }

  // ---------- opções dos filtros ----------
  const coursesUsed = [...new Set(all.map((t) => t.courseId).filter((x): x is string => !!x))]
  const catsUsed = [...new Set(all.map((t) => t.cat))]
  const myCourses = catalog.courses.filter((c) => d.courseStats[c.id]?.started || s.works.some((w) => w.courseId === c.id))
  const cert = current?.kind === 'certificado'
  const facts = current
    ? cert
      ? [
          ['Nome no certificado', current.student],
          ['Curso', current.name],
          ['Conclusão', brDate(current.at)],
          ['Carga horária', current.hours ? current.hours + ' h' : ''],
          ['Código', current.code],
        ]
      : [
          ['Área', catName(current.cat)],
          ['Enviado em', brDate(current.at)],
          ['Formato', current.format === 'PDF' ? 'PDF' + (current.size ? ' · ' + formatFileSize(current.size) : '') : 'Link · ' + hostOf(current.url ?? '')],
          ['Arquivo', current.fileName],
          ['Status', 'Enviado'],
        ]
    : []

  return (
    <div className="fy-projetos fy-pg">
      <div className="pg">
        <section className="cab">
          <div>
            <h1>
              Projetos <span className="acc">e certificados</span>
            </h1>
            <p className="frase">Cada projeto conta uma parte da sua história.</p>
            <p className="sub">Tudo o que você aprendeu, criou e conquistou na Folyo, preso num mural só seu.</p>
          </div>
          {!emptyAll && (
            <div className="nums" aria-label="Resumo">
              <div className="num l">
                <b>{pad(projects.length)}</b>
                <span>{projects.length === 1 ? 'projeto enviado' : 'projetos enviados'}</span>
                <small>{last ? 'último em ' + brDate(last.at) : 'nenhum ainda'}</small>
              </div>
              <div className="num s">
                <b>{pad(certs.length)}</b>
                <span>{certs.length === 1 ? 'certificado' : 'certificados'}</span>
                <small>emitidos pela Folyo</small>
              </div>
              <div className="num">
                <b>{pad(courseCount)}</b>
                <span>{courseCount === 1 ? 'curso' : 'cursos'}</span>
                <small>com projeto no mural</small>
              </div>
            </div>
          )}
        </section>

        <div className="ctrl">
          <div className="abas" role="tablist" aria-label="O que mostrar">
            {(
              [
                ['todos', 'Todos', all.length],
                ['projetos', 'Meus projetos', projects.length],
                ['certificados', 'Meus certificados', certs.length],
              ] as [Tab, string, number][]
            ).map(([id, t, n]) => (
              <button type="button" role="tab" key={id} className={'aba' + (tab === id ? ' on' : '')} aria-selected={tab === id} onClick={() => setTab(id)}>
                {t}
                <i>{n}</i>
              </button>
            ))}
          </div>
          <span className="esp" />
          <button type="button" className="pill out" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen}>
            <svg className="ic" width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 6h16 M7 12h10 M10 18h4" />
            </svg>
            {filtering ? 'Filtros ativos' : 'Filtrar'}
          </button>
          <button type="button" className="pill lima" onClick={openAdd}>
            <svg className="ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ strokeWidth: 2.4 }}>
              <path d="M12 5v14M5 12h14" />
            </svg>
            Adicionar projeto
          </button>
        </div>

        {filtersOpen && (
          <div className="filtros">
            <label>
              Curso
              <select className="sel" value={f.course} onChange={(e) => setF({ ...f, course: e.target.value })}>
                <option value="">Todos os cursos</option>
                <option value="indep">Projetos independentes</option>
                {coursesUsed.map((cid) => (
                  <option key={cid} value={cid}>
                    {courseName(cid)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Área
              <select className="sel" value={f.cat} onChange={(e) => setF({ ...f, cat: e.target.value })}>
                <option value="">Todas as áreas</option>
                {catsUsed.map((c) => (
                  <option key={c} value={c}>
                    {catName(c)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tipo de arquivo
              <select className="sel" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
                <option value="">Todos os tipos</option>
                <option value="pdf">PDF</option>
                <option value="link">Link</option>
                <option value="cert">Certificados</option>
              </select>
            </label>
            <label>
              Período
              <select className="sel" value={f.per} onChange={(e) => setF({ ...f, per: e.target.value })}>
                <option value="">Desde o início</option>
                <option value="30">Últimos 30 dias</option>
                <option value="90">Últimos 3 meses</option>
                <option value="365">Último ano</option>
              </select>
            </label>
            <label>
              Ordem
              <select className="sel" value={f.ord} onChange={(e) => setF({ ...f, ord: e.target.value })}>
                <option value="rec">Mais recentes primeiro</option>
                <option value="ant">Mais antigos primeiro</option>
              </select>
            </label>
            {filtering && (
              <button type="button" className="lnk" onClick={() => setF({ course: '', cat: '', type: '', per: '', ord: f.ord })}>
                Limpar filtros
              </button>
            )}
          </div>
        )}

        <section className="mural" aria-label="Mural de projetos e certificados">
          <svg className="grao" aria-hidden="true" preserveAspectRatio="none">
            <filter id="cortica">
              <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="7" />
              <feColorMatrix values="0 0 0 0 .45  0 0 0 0 .3  0 0 0 0 .14  0 0 0 .55 0" />
            </filter>
            <rect width="100%" height="100%" filter="url(#cortica)" />
          </svg>

          {emptyAll && (
            <div className="vazio">
              <div>
                <div className="moldes" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </div>
                <h2>Seu mural começa com uma primeira conquista.</h2>
                <p style={{ fontWeight: 700 }}>A prancheta está vazia, mas não por muito tempo.</p>
                <p>Explore os cursos, coloque o conhecimento em prática e reúna aqui tudo o que você construir pelo caminho.</p>
                <div className="acoes">
                  <Link className="pill ink" href="/cursos">
                    Explorar cursos
                  </Link>
                  <button type="button" className="pill" onClick={openAdd}>
                    Começar meu primeiro projeto
                  </button>
                </div>
              </div>
            </div>
          )}

          {emptyTab && (
            <div className="vazio-aba">
              <b>{filtering ? 'Nada com esses filtros' : tab === 'certificados' ? 'Seu primeiro certificado ainda vai chegar' : 'Nenhum projeto no mural ainda'}</b>
              <span>
                {filtering
                  ? 'Tente limpar algum filtro.'
                  : tab === 'certificados'
                    ? 'Ele é emitido quando você conclui todas as aulas de um curso com certificado e envia o projeto.'
                    : 'Envie pelo curso ou adicione aqui mesmo: um trabalho da escola, da faculdade ou feito por conta própria também vale.'}
              </span>
              {!filtering && tab !== 'certificados' && (
                <button type="button" className="pill ink" onClick={openAdd}>
                  Adicionar projeto
                </button>
              )}
              {!filtering && tab === 'certificados' && (
                <Link className="pill ink" href="/cursos">
                  Explorar cursos
                </Link>
              )}
            </div>
          )}

          <div className="quadro">
            {list.map((t, i) => {
              const isCert = t.kind === 'certificado'
              const img = isCert ? art[t.id] : undefined
              return (
                <article
                  key={t.id}
                  className={'item' + (fresh === t.id ? ' novo' : '')}
                  id={t.id}
                  style={{ '--r': `${isCert ? (i % 2 ? 0.6 : -0.6) : tilt(t.id)}deg`, '--pin': isCert ? '#131313' : PINS[i % PINS.length], '--d': `${Math.min(i * 0.04, 0.6).toFixed(2)}s` }}
                >
                  <button type="button" className={'doc ' + (isCert ? 'cert' : 'folha')} onClick={(e) => openItem(t, i, e)} aria-label={(isCert ? 'Certificado: ' : 'Projeto: ') + t.name + '. Abrir.'}>
                    <span className="tach" aria-hidden="true" />
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element -- imagem desenhada no navegador (data URL)
                      <img className="capa" src={img} alt="" />
                    ) : (
                      <span className="capa-alt" style={{ '--c': catColor(t.cat) }}>
                        <b>{t.format}</b>
                        <span>{t.name}</span>
                      </span>
                    )}
                    <span className="leg">
                      <span className="tipo">{isCert ? 'Certificado' : t.courseId ? 'Projeto · ' + catName(t.cat) : 'Projeto independente'}</span>
                      <b>{t.name}</b>
                      <small>{isCert ? 'Emitido em ' + brDate(t.at) : brDate(t.at) + ' · ' + t.format}</small>
                    </span>
                  </button>
                </article>
              )
            })}
          </div>
        </section>
      </div>

      {/* ===== ver um documento (sai do mural a partir da posição dele) ===== */}
      {open && current && (
        <div className={'ov' + (closing ? ' sai' : '')} role="dialog" aria-modal="true" aria-label={current.name}>
          <div className="bd" onClick={close} />
          <div className="painel" ref={viewTrap} style={{ '--dx': `${open.dx}px`, '--dy': `${open.dy}px`, '--s': open.s, '--rr': `${open.rot}deg` }}>
            <button type="button" className="pill fx" onClick={close}>
              Fechar
            </button>
            <div className="ver">
              <div className="vista">
                {cert && art[current.id] ? (
                  // eslint-disable-next-line @next/next/no-img-element -- imagem desenhada no navegador (data URL)
                  <img src={art[current.id]} alt={'Certificado de ' + current.student} />
                ) : current.format === 'PDF' && !cert ? (
                  <iframe src={pdfUrl(current.id)} title={'Prévia de ' + current.name} />
                ) : (
                  <span
                    className="capa-alt"
                    style={{ '--c': catColor(current.cat), display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 8, aspectRatio: '3/4', padding: 22, position: 'relative' }}
                  >
                    <b style={{ position: 'absolute', left: 18, top: 16, font: "800 13px/1 var(--font-bricolage),sans-serif", letterSpacing: '.08em', padding: '7px 10px', borderRadius: 8, background: '#131313', color: '#50ACEF' }}>
                      {current.format}
                    </b>
                    <span style={{ font: '800 24px/1.08 var(--font-bricolage),sans-serif', letterSpacing: '-.02em' }}>{current.name}</span>
                  </span>
                )}
              </div>
              <div className="info">
                {mode === 'ler' ? (
                  <>
                    <span className="tipo">{cert ? 'Certificado de conclusão' : current.courseId ? 'Projeto · ' + catName(current.cat) : 'Projeto independente'}</span>
                    <h2>{current.name}</h2>
                    {!cert && current.desc && <p className="desc">{current.desc}</p>}
                    {current.courseId && courseName(current.courseId) && (
                      <p className="curso">
                        <span>{cert ? 'Curso:' : 'Desenvolvido no curso:'}</span>
                        <Link className="lnk" href={'/cursos/' + current.courseId}>
                          {courseName(current.courseId)}
                        </Link>
                      </p>
                    )}
                    <dl className="dados">
                      {facts
                        .filter((x) => x[1])
                        .map(([t, v]) => (
                          <div key={t} style={{ display: 'contents' }}>
                            <dt>{t}</dt>
                            <dd>{v}</dd>
                          </div>
                        ))}
                    </dl>
                    {cert && (
                      <p className="aviso">
                        Emitido automaticamente na conclusão do curso. A verificação online do código ainda não existe; por isso não há QR code nem selo de verificação.
                      </p>
                    )}
                    <div className="acoes-v">
                      {cert ? (
                        <button type="button" className="pill ink" aria-disabled="true" disabled>
                          Baixar PDF · em breve
                        </button>
                      ) : current.format === 'PDF' ? (
                        <a className="pill ink" href={pdfUrl(current.id, true)}>
                          <svg className="ic" width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 4v12 M7 11l5 5 5-5 M4 20h16" />
                          </svg>
                          Baixar arquivo
                        </a>
                      ) : (
                        current.url && (
                          <a className="pill ink" href={current.url} target="_blank" rel="noopener noreferrer">
                            Abrir link
                          </a>
                        )
                      )}
                      {!cert && (
                        <>
                          <button
                            type="button"
                            className="pill out"
                            onClick={() => {
                              setEdit({ name: current.name, desc: current.desc, url: current.url ?? '' })
                              setEditErr('')
                              setMode('editar')
                            }}
                          >
                            Editar
                          </button>
                          {current.format === 'PDF' && (
                            <>
                              <label className={'pill out' + (busy ? ' load' : '')} htmlFor="in-subst">
                                {busy ? 'Enviando…' : 'Substituir arquivo'}
                              </label>
                              <input
                                id="in-subst"
                                className="fileh"
                                type="file"
                                accept="application/pdf,.pdf"
                                onChange={(e) => {
                                  const fl = e.target.files?.[0]
                                  e.target.value = ''
                                  if (fl) void replaceFile(fl)
                                }}
                              />
                            </>
                          )}
                        </>
                      )}
                      <button type="button" className="pill out" aria-disabled="true" disabled>
                        Tirar do mural · em breve
                      </button>
                      {!cert && (
                        <button type="button" className="pill perigo" onClick={() => setConfirm(true)}>
                          Excluir
                        </button>
                      )}
                    </div>
                    {confirm && (
                      <div className="conf" role="alertdialog" aria-label="Excluir este projeto de vez?">
                        <b>Excluir este projeto de vez?</b>
                        <p>O projeto e o arquivo serão apagados e não dá para desfazer.</p>
                        <div className="acoes-v">
                          <button type="button" className="pill out" onClick={() => setConfirm(false)}>
                            Cancelar
                          </button>
                          <button type="button" className="pill perigo" onClick={remove}>
                            Excluir de vez
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <h2>Editar projeto</h2>
                    <div className="g2" style={{ marginTop: 16 }}>
                      <div className="campo full">
                        <label htmlFor="e-nome">Nome do projeto</label>
                        <input
                          id="e-nome"
                          className={'in' + (editErr && !edit.name.trim() ? ' erro' : '')}
                          type="text"
                          maxLength={TITLE_MAX}
                          value={edit.name}
                          onChange={(e) => setEdit({ ...edit, name: e.target.value })}
                        />
                      </div>
                      <div className="campo full">
                        <label htmlFor="e-desc">
                          Descrição <span>opcional</span>
                        </label>
                        <textarea id="e-desc" className="in" maxLength={WORK_DESC_MAX} value={edit.desc} onChange={(e) => setEdit({ ...edit, desc: e.target.value })} />
                      </div>
                      {current.format === 'LINK' && (
                        <div className="campo full">
                          <label htmlFor="e-url">Endereço do link</label>
                          <input id="e-url" className="in" type="url" value={edit.url} onChange={(e) => setEdit({ ...edit, url: e.target.value })} />
                        </div>
                      )}
                    </div>
                    {editErr && (
                      <p className="err" role="alert" style={{ marginTop: 12 }}>
                        {editErr}
                      </p>
                    )}
                    <div className="rodape">
                      <button type="button" className="pill out" onClick={() => setMode('ler')}>
                        Cancelar
                      </button>
                      <button type="button" className="pill ink" onClick={saveEdit}>
                        Salvar alterações
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== adicionar projeto ===== */}
      {adding && (
        <div className={'ov' + (addClosing ? ' sai' : '')} role="dialog" aria-modal="true" aria-label="Adicionar projeto">
          <div className="bd" onClick={closeAdd} />
          <div className="painel form" ref={addTrap} style={{ '--ox': adding.ox, '--oy': adding.oy }}>
            <button type="button" className="pill fx" onClick={closeAdd}>
              Fechar
            </button>
            <div className="frm">
              <h2>
                Adicionar <span className="acc">projeto</span>
              </h2>
              <p className="intro">Ele entra no seu mural na hora. Só você vê.</p>
              <div className="g2">
                <div className="campo full">
                  <span className="lb">
                    {form.kind === 'pdf' ? 'Arquivo' : 'Link'} <span>obrigatório</span>
                  </span>
                  {form.kind === 'pdf' ? (
                    <>
                      <label className={'drop' + (file ? ' tem' : '')} htmlFor="n-arq">
                        <span className="ico" aria-hidden="true">
                          <svg className="ic" width="22" height="22" viewBox="0 0 24 24">
                            <path d="M12 16V4 M7 9l5-5 5 5 M4 16v4h16v-4" />
                          </svg>
                        </span>
                        <span>
                          <b>{file ? file.name : 'Escolher arquivo'}</b>
                          <small>PDF · até 20 MB</small>
                        </span>
                      </label>
                      <input
                        id="n-arq"
                        className="fileh"
                        type="file"
                        accept="application/pdf,.pdf"
                        onChange={(e) => {
                          const fl = e.target.files?.[0]
                          e.target.value = ''
                          if (!fl) return
                          setFile(fl)
                          setForm((v) => ({ ...v, name: v.name || fl.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').slice(0, TITLE_MAX) }))
                          setFormErr('')
                        }}
                      />
                    </>
                  ) : (
                    <input
                      id="n-url"
                      className="in"
                      type="url"
                      inputMode="url"
                      placeholder="https://"
                      value={form.url}
                      onChange={(e) => setForm({ ...form, url: e.target.value })}
                      aria-label="Endereço do link"
                    />
                  )}
                  <button type="button" className="lnk" style={{ marginTop: 4, fontSize: 13, alignSelf: 'flex-start' }} onClick={() => setForm({ ...form, kind: form.kind === 'pdf' ? 'link' : 'pdf' })}>
                    {form.kind === 'pdf' ? 'Prefere enviar um link?' : 'Prefere enviar um PDF?'}
                  </button>
                </div>
                <div className="campo full">
                  <label htmlFor="n-nome">Nome do projeto</label>
                  <input
                    id="n-nome"
                    className={'in' + (formErr && !form.name.trim() ? ' erro' : '')}
                    type="text"
                    maxLength={TITLE_MAX}
                    placeholder="Ex.: Plano de campanha para a padaria do bairro"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="campo full">
                  <label htmlFor="n-desc">
                    Descrição <span>opcional</span>
                  </label>
                  <textarea
                    id="n-desc"
                    className="in"
                    maxLength={WORK_DESC_MAX}
                    placeholder="O que você fez, para quem e o que aprendeu."
                    value={form.desc}
                    onChange={(e) => setForm({ ...form, desc: e.target.value })}
                  />
                </div>
                <div className="campo">
                  <label htmlFor="n-curso">Curso relacionado</label>
                  <select id="n-curso" className="in" value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })}>
                    <option value="">Projeto independente (sem curso)</option>
                    {myCourses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="campo">
                  <span className="lb">Área</span>
                  <select className="in" value={catOfCourse(form.course || null)} disabled aria-label="Área (vem do curso)">
                    <option value={catOfCourse(form.course || null)}>{catName(catOfCourse(form.course || null))}</option>
                  </select>
                </div>
                <div className="campo">
                  <label htmlFor="n-data">
                    Data de criação <span>em breve</span>
                  </label>
                  <input id="n-data" className="in" type="text" value="Hoje" disabled />
                </div>
                <div className="campo">
                  <span className="lb">
                    Capa <span>em breve</span>
                  </span>
                  <button type="button" className="pill out" disabled aria-disabled="true" style={{ justifyContent: 'flex-start' }}>
                    Escolher capa
                  </button>
                </div>
                <p className="ajuda full" style={{ gridColumn: '1/-1' }}>
                  A área vem do curso escolhido. O mural mostra uma capa com o formato e o nome; capa própria e data de criação chegam em breve. Visibilidade: por enquanto, só você vê.
                </p>
              </div>
              {formErr && (
                <p className="err" role="alert" style={{ marginTop: 12 }}>
                  {formErr}
                </p>
              )}
              <div className="rodape">
                <button type="button" className="pill out" onClick={closeAdd}>
                  Cancelar
                </button>
                <button type="button" className={'pill ink' + (saving ? ' load' : '')} onClick={saveNew}>
                  {saving ? 'Prendendo no mural…' : 'Adicionar ao mural'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
