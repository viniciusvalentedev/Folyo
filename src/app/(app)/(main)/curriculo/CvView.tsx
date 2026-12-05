'use client'

import Link from 'next/link'
import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { PortfolioSubNav } from '@/components/portfolio/PortfolioSubNav'
import { useApp } from '@/components/providers/AppState'
import { formatPhoneBR } from '@/lib/format'
import type { Experience, ResumeSection, SkillType } from '@/lib/types'
import { emailSchema, LIMITS } from '@/lib/validation'
import { CvAssistant } from './CvAssistant'
import { CvPreview, SECTION_TITLES } from './CvPreview'
import { resumeText } from './ResumeSheet'

/*
 * Meu currículo no visual novo (artboard "Currículo" do protótipo da Gigi): etapas à esquerda, formulário no
 * meio e a prévia ao vivo à direita. Tudo grava sozinho pelas ações que já existiam (perfil, listas,
 * competências e ajustes do currículo), com a mesma fila de gravação do resto da plataforma.
 * Ainda sem banco (aparece "em breve"): várias versões, desfazer/refazer, cores e fontes do modelo,
 * link/QR do portfólio no currículo, cursos de fora da Folyo e o PDF de verdade.
 */

type Step = 'dados' | 'resumo' | 'exp' | 'form' | 'cursos' | 'proj' | 'skills' | 'extras' | 'organizar'
const STEPS: [Step, string][] = [
  ['dados', 'Dados pessoais'],
  ['resumo', 'Resumo'],
  ['exp', 'Experiência'],
  ['form', 'Formação'],
  ['cursos', 'Cursos'],
  ['proj', 'Projetos'],
  ['skills', 'Habilidades'],
  ['extras', 'Atividades'],
  ['organizar', 'Esta versão'],
]
const LEVELS = ['Básico (A2)', 'Intermediário (B1)', 'Intermediário avançado (B2)', 'Avançado (C1)', 'Fluente (C2)', 'Nativo']
const SKILL_ROWS: [SkillType, string, string][] = [
  ['tecnica', 'Técnicas', 'Ex.: Excel, edição de vídeo'],
  ['ferramenta', 'Ferramentas', 'Ex.: Canva, Figma'],
  ['comportamental', 'Comportamentais', 'Ex.: comunicação'],
]

/** Campo de texto do formulário (rótulo, "opcional" e dica no padrão do protótipo). */
function Campo(p: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  max: number
  opt?: boolean
  ph?: string
  area?: boolean
  type?: string
  hint?: string
  error?: boolean
}) {
  return (
    <div className="campo">
      <label htmlFor={p.id}>
        {p.label} {p.opt && <small>opcional</small>}
      </label>
      {p.area ? (
        <textarea id={p.id} className="in" maxLength={p.max} placeholder={p.ph} value={p.value} onChange={(e) => p.onChange(e.target.value)} />
      ) : (
        <input
          id={p.id}
          className={'in' + (p.error ? ' erro' : '')}
          type={p.type ?? 'text'}
          maxLength={p.max}
          placeholder={p.ph}
          value={p.value}
          onChange={(e) => p.onChange(e.target.value)}
          aria-invalid={p.error || undefined}
        />
      )}
      {p.hint && <p className="dica">{p.hint}</p>}
    </div>
  )
}

/** Item de lista do formulário: título, subtítulo, etiquetas e botões ↑ ↓ ✎ ✕. */
function Li(p: {
  t: string
  sub?: string
  dim?: boolean
  tags?: { t: string; on: boolean; fn: () => void }[]
  up?: () => void
  down?: () => void
  edit?: () => void
  remove?: () => void
  first?: boolean
  last?: boolean
  name: string
}) {
  return (
    <div className={'li' + (p.dim ? ' ocu' : '')}>
      <span className="th sem" />
      <div>
        <b>{p.t}</b>
        {p.sub && <small>{p.sub}</small>}
        {p.tags && (
          <span className="tgs">
            {p.tags.map((g) => (
              <button key={g.t} type="button" className="tg" aria-pressed={g.on} onClick={g.fn}>
                {g.t}
              </button>
            ))}
          </span>
        )}
      </div>
      <span className="ac">
        {p.up && (
          <button type="button" className="mb" onClick={p.up} disabled={p.first} aria-label={'Subir ' + p.name}>
            ↑
          </button>
        )}
        {p.down && (
          <button type="button" className="mb" onClick={p.down} disabled={p.last} aria-label={'Descer ' + p.name}>
            ↓
          </button>
        )}
        {p.edit && (
          <button type="button" className="mb" onClick={p.edit} aria-label={'Editar ' + p.name}>
            ✎
          </button>
        )}
        {p.remove && (
          <button type="button" className="mb" onClick={p.remove} aria-label={'Remover ' + p.name}>
            ✕
          </button>
        )}
      </span>
    </div>
  )
}

export function CvView() {
  const { s, d, a, catalog, toast, isSaving } = useApp()
  const [step, setStep] = useState<Step>('dados')
  // Item da lista aberto para edição. id null = acabou de ser criado (abre o último da lista).
  const [edit, setEdit] = useState<{ list: 'experiences' | 'education'; kind?: Experience['kind']; id: string | null } | null>(null)
  const [assistant, setAssistant] = useState(false)
  const [skillDraft, setSkillDraft] = useState<Record<string, string>>({})
  const u = s.user

  // Item recém-criado (id null): abre o último da lista (listAdd coloca no fim e gera o id).
  const openId = (() => {
    if (!edit) return null
    if (edit.id) return edit.id
    const list = edit.list === 'education' ? u.education : u.experiences.filter((x) => x.kind === edit.kind)
    return list[list.length - 1]?.id ?? null
  })()

  const go = (k: Step) => {
    setStep(k)
    setEdit(null)
    document.querySelector('.fy-curriculo .form-c')?.scrollTo({ top: 0 })
  }
  const i = STEPS.findIndex((x) => x[0] === step)

  const certCourses = catalog.courses.filter((c) => d.courseStats[c.id]?.started)
  const done: Record<Step, boolean> = {
    dados: !!(u.name.trim() && emailSchema.safeParse(u.email).success),
    resumo: !!(u.objective.trim() || u.bio.trim()),
    exp: u.experiences.some((x) => x.kind === 'profissional'),
    form: u.education.length > 0,
    cursos: s.resume.certs.length > 0,
    proj: d.works.some((w) => w.inCV),
    skills: d.skills.some((k) => k.inCV && k.type !== 'idioma') || u.languages.length > 0,
    extras: u.experiences.some((x) => x.kind === 'extracurricular') || u.achievements.length > 0,
    organizar: false,
  }

  // Reordenar uma lista do perfil: grava a lista inteira na nova ordem.
  const moveIn = (key: 'experiences' | 'education', id: string, dir: -1 | 1, same?: (x: { id: string }) => boolean) => {
    const arr = [...u[key]] as { id: string }[]
    const peers = same ? arr.filter(same) : arr
    const k = peers.findIndex((x) => x.id === id)
    const other = peers[k + dir]
    if (!other) return
    const ia = arr.findIndex((x) => x.id === id)
    const ib = arr.findIndex((x) => x.id === other.id)
    ;[arr[ia], arr[ib]] = [arr[ib], arr[ia]]
    a.setUser({ [key]: arr } as never)
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(resumeText(s, d, catalog))
      toast('Texto do currículo copiado.', 'ok')
    } catch {
      toast('Não deu para copiar aqui. Tente de novo.', 'err')
    }
  }

  const saving = isSaving('resume') || isSaving('profile')
  const emailBad = !!u.email.trim() && !emailSchema.safeParse(u.email).success

  // ---------- conteúdo de cada etapa ----------
  function experienceList(kind: Experience['kind']) {
    const list = u.experiences.filter((x) => x.kind === kind)
    const same = (x: { id: string }) => list.some((y) => y.id === x.id)
    const extra = kind === 'extracurricular'
    if (edit && edit.list === 'experiences' && edit.kind === kind && openId) {
      const it = u.experiences.find((x) => x.id === openId)
      if (it) {
        const up = (patch: Partial<Experience>) => a.listUpdate('experiences', it.id, patch)
        return (
          <>
            <button type="button" className="volta" onClick={() => setEdit(null)}>
              ← Voltar à lista
            </button>
            <div className="blk">
              <Campo id="e-role" label={extra ? 'Atividade' : 'Cargo ou função'} value={it.role} onChange={(v) => up({ role: v })} max={LIMITS.short} ph={extra ? 'Ex.: Voluntária na feira de ciências da escola' : 'Ex.: Atendente'} />
              <Campo id="e-org" label={extra ? 'Onde' : 'Empresa ou organização'} opt={extra} value={it.org} onChange={(v) => up({ org: v })} max={LIMITS.short} />
              <Campo id="e-per" label="Período" opt={extra} value={it.period} onChange={(v) => up({ period: v })} max={LIMITS.short} ph={extra ? 'Ex.: 2025' : 'Ex.: mar/2024 – atual'} />
              <Campo
                id="e-desc"
                label="O que você fez"
                opt
                area
                value={it.desc}
                onChange={(v) => up({ desc: v })}
                max={LIMITS.text}
                ph="Com as suas palavras. A Folyo AI pode ajudar a deixar profissional, perguntando antes."
              />
              <div className="bts">
                <button
                  type="button"
                  className="pill sm perigo"
                  onClick={() => {
                    a.listRemove('experiences', it.id)
                    setEdit(null)
                    toast('Excluído.', 'ok')
                  }}
                >
                  Excluir
                </button>
              </div>
            </div>
          </>
        )
      }
    }
    return (
      <>
        <div className="bts">
          <button
            type="button"
            className="pill ink sm"
            onClick={() => {
              a.listAdd('experiences', { kind, role: '', org: '', period: '', desc: '' })
              setEdit({ list: 'experiences', kind, id: null })
            }}
          >
            {extra ? 'Adicionar atividade' : 'Adicionar experiência'}
          </button>
        </div>
        <div className="lista">
          {list.map((x, n) => (
            <Li
              key={x.id}
              name={x.role || 'item'}
              t={[x.role, x.org].filter(Boolean).join(' — ') || 'Sem título'}
              sub={x.period}
              up={() => moveIn('experiences', x.id, -1, same)}
              down={() => moveIn('experiences', x.id, 1, same)}
              first={n === 0}
              last={n === list.length - 1}
              edit={() => setEdit({ list: 'experiences', kind, id: x.id })}
            />
          ))}
          {list.length === 0 && (
            <p className="nota">{extra ? 'Nada por aqui ainda.' : 'Nunca trabalhou formalmente? Sem problema: use Projetos e Atividades para mostrar o que você já fez.'}</p>
          )}
        </div>
      </>
    )
  }

  function panel(): { title: string; desc: string; body: ReactNode } {
    if (step === 'dados')
      return {
        title: 'Dados pessoais',
        desc: 'Só o necessário para a empresa falar com você. Não pedimos endereço completo, documentos nem data de nascimento.',
        body: (
          <>
            <div className="bts">
              <button
                type="button"
                className="pill sm"
                onClick={() => {
                  // Traz da conta o que ainda está vazio aqui (não sobrescreve o que já foi escrito).
                  const patch: { email?: string; phone?: string } = {}
                  if (!u.email.trim() && s.accountEmail) patch.email = s.accountEmail
                  if (!u.phone.trim() && s.personal?.phone) patch.phone = formatPhoneBR(s.personal.phone)
                  if (Object.keys(patch).length) a.setUser(patch)
                  toast(Object.keys(patch).length ? 'Dados trazidos do seu perfil.' : 'Nada novo para trazer do perfil.', 'ok')
                }}
              >
                Importar do Meu perfil
              </button>
            </div>
            <div className="blk">
              <Campo id="f-nome" label="Nome completo" value={u.name} onChange={(v) => a.setUser({ name: v })} max={80} />
              <Campo id="f-cargo" label="Título profissional" opt value={u.headline} onChange={(v) => a.setUser({ headline: v })} max={LIMITS.title} ph="Ex.: Estudante de Administração" />
              <Campo id="f-cidade" label="Cidade e estado" value={u.city} onChange={(v) => a.setUser({ city: v })} max={80} ph="Ex.: Campinas, SP" />
              <Campo
                id="f-email"
                label="E-mail"
                type="email"
                value={u.email}
                onChange={(v) => a.setUser({ email: v })}
                max={254}
                error={emailBad}
                hint={emailBad ? 'Confira o e-mail: ele está incompleto.' : undefined}
              />
              <Campo
                id="f-tel"
                label="Telefone"
                opt
                type="tel"
                value={formatPhoneBR(u.phone)}
                onChange={(v) => a.setUser({ phone: formatPhoneBR(v) })}
                max={30}
                hint="O telefone só aparece no currículo, nunca no portfólio público."
              />
              <Campo
                id="f-link"
                label="Link"
                opt
                value={u.link}
                onChange={(v) => a.setUser({ link: v })}
                max={200}
                ph="linkedin.com/in/seu-nome"
                hint="LinkedIn, GitHub, Behance ou site pessoal. Por enquanto, cabe um link."
              />
            </div>
            <p className="nota">Quando você publicar o portfólio, o link dele (e o QR Code, se quiser) pode entrar aqui.</p>
          </>
        ),
      }
    if (step === 'resumo')
      return {
        title: 'Resumo profissional',
        desc: 'Duas ou três frases sobre quem você é, o que sabe fazer e o que procura.',
        body: (
          <>
            <div className="blk">
              <Campo id="f-obj" label="Objetivo profissional" opt value={u.objective} onChange={(v) => a.setUser({ objective: v })} max={500} ph="Ex.: Estágio em marketing digital" />
              <Campo
                id="f-res"
                label="Apresentação breve"
                area
                value={u.bio}
                onChange={(v) => a.setUser({ bio: v })}
                max={400}
                ph="Escreva com as suas palavras. Pode ser em tópicos: a Folyo AI ajuda a organizar."
                hint="É o mesmo texto do “sobre você” do perfil público."
              />
            </div>
            <div className="bts">
              <button type="button" className="pill sm" onClick={() => setAssistant(true)}>
                ✦ Escrever com a Folyo AI
              </button>
            </div>
          </>
        ),
      }
    if (step === 'exp')
      return { title: 'Experiência', desc: 'Formal, estágio, informal, autônomo, negócio próprio, voluntariado, monitoria. Tudo isso conta.', body: experienceList('profissional') }
    if (step === 'form') {
      const it = edit?.list === 'education' && openId ? u.education.find((x) => x.id === openId) : undefined
      return {
        title: 'Formação',
        desc: 'Ensino médio, técnico, graduação, pós.',
        body: it ? (
          <>
            <button type="button" className="volta" onClick={() => setEdit(null)}>
              ← Voltar à lista
            </button>
            <div className="blk">
              <Campo id="ed-curso" label="Curso" value={it.course} onChange={(v) => a.listUpdate('education', it.id, { course: v })} max={LIMITS.short} ph="Ex.: Ensino médio, Técnico em Administração" />
              <Campo id="ed-inst" label="Instituição" value={it.inst} onChange={(v) => a.listUpdate('education', it.id, { inst: v })} max={LIMITS.short} />
              <Campo id="ed-per" label="Período" opt value={it.period} onChange={(v) => a.listUpdate('education', it.id, { period: v })} max={LIMITS.short} ph="Ex.: 2023 – 2026 (cursando)" />
              <div className="bts">
                <button
                  type="button"
                  className="pill sm perigo"
                  onClick={() => {
                    a.listRemove('education', it.id)
                    setEdit(null)
                    toast('Excluído.', 'ok')
                  }}
                >
                  Excluir
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="bts">
              <button
                type="button"
                className="pill ink sm"
                onClick={() => {
                  a.listAdd('education', { course: '', inst: '', period: '' })
                  setEdit({ list: 'education', id: null })
                }}
              >
                Adicionar formação
              </button>
            </div>
            <div className="lista">
              {u.education.map((x, n) => (
                <Li
                  key={x.id}
                  name={x.course || 'formação'}
                  t={[x.course, x.inst].filter(Boolean).join(' — ') || 'Sem título'}
                  sub={x.period}
                  up={() => moveIn('education', x.id, -1)}
                  down={() => moveIn('education', x.id, 1)}
                  first={n === 0}
                  last={n === u.education.length - 1}
                  edit={() => setEdit({ list: 'education', id: x.id })}
                />
              ))}
              {u.education.length === 0 && <p className="nota">Nenhuma formação cadastrada.</p>}
            </div>
          </>
        ),
      }
    }
    if (step === 'cursos')
      return {
        title: 'Cursos e certificados',
        desc: 'Os cursos da Folyo entram com o nome e a situação reais (certificado, aulas concluídas ou em andamento).',
        body: (
          <>
            <div className="blk">
              <div className="blk-t" style={{ marginBottom: 10 }}>
                <b>Cursos da Folyo</b>
              </div>
              <div className="lista">
                {certCourses.map((c) => {
                  const st = d.courseStats[c.id]
                  const on = s.resume.certs.includes(c.id)
                  return (
                    <Li
                      key={c.id}
                      name={c.title}
                      t={c.title}
                      sub={st.certified ? 'Certificado de conclusão' : st.complete ? 'Aulas concluídas' : `Em andamento · ${st.pct}%`}
                      dim={!on}
                      tags={[{ t: on ? 'No currículo' : 'Fora do currículo', on, fn: () => a.toggleCertCV(c.id) }]}
                    />
                  )
                })}
                {certCourses.length === 0 && <p className="nota">Você ainda não começou cursos na Folyo.</p>}
              </div>
            </div>
            <div className="blk">
              <div className="blk-t" style={{ marginBottom: 10 }}>
                <b>Cursos de fora da Folyo</b>
              </div>
              <p className="nota">Em breve. Por enquanto, coloque cursos de fora em Atividades.</p>
            </div>
          </>
        ),
      }
    if (step === 'proj')
      return {
        title: 'Projetos',
        desc: 'Ótimo para quem está começando: mostre o que você fez. Os projetos vêm de Projetos e certificados.',
        body: (
          <>
            <div className="bts">
              <Link className="pill ink sm" href="/projetos">
                Adicionar projeto
              </Link>
            </div>
            <div className="lista">
              {d.works.map((w) => (
                <Li
                  key={w.id}
                  name={w.title}
                  t={w.title || 'Projeto'}
                  sub={(w.course ? 'Curso ' + w.course.title : 'Projeto independente') + ' · ' + (w.kind === 'pdf' ? 'PDF' : 'Link')}
                  dim={!w.inCV}
                  tags={[{ t: w.inCV ? 'No currículo' : 'Fora do currículo', on: w.inCV, fn: () => a.toggleWorkCV(w.id) }]}
                />
              ))}
              {d.works.length === 0 && <p className="nota">Nenhum projeto ainda.</p>}
            </div>
          </>
        ),
      }
    if (step === 'skills')
      return {
        title: 'Habilidades',
        desc: 'Sem notas nem barras: só o que você sabe usar.',
        body: (
          <>
            {SKILL_ROWS.map(([type, label, ph]) => {
              const all = d.skills.filter((k) => k.type === type)
              const inCv = all.filter((k) => k.inCV)
              const out = all.filter((k) => !k.inCV)
              const add = () => {
                const name = (skillDraft[type] ?? '').trim()
                if (!name) return
                const found = all.find((k) => k.name.toLowerCase() === name.toLowerCase())
                if (found) a.updateSkill(found.id, { inCV: true })
                else a.addSkill({ name, type })
                setSkillDraft({ ...skillDraft, [type]: '' })
              }
              return (
                <div className="blk" key={type}>
                  <div className="campo">
                    <span className="lb">{label}</span>
                    <div className="chipsed">
                      {inCv.map((k) => (
                        <span key={k.id}>
                          {k.name}
                          <button type="button" onClick={() => a.updateSkill(k.id, { inCV: false })} aria-label={'Tirar ' + k.name + ' do currículo'}>
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    <input
                      className="in"
                      type="text"
                      maxLength={LIMITS.tag}
                      placeholder={ph}
                      value={skillDraft[type] ?? ''}
                      onChange={(e) => setSkillDraft({ ...skillDraft, [type]: e.target.value })}
                      onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          add()
                        }
                      }}
                      aria-label={label}
                    />
                    <p className="dica">Digite e aperte Enter para adicionar.</p>
                    {out.length > 0 && (
                      <span className="tgs" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {out.map((k) => (
                          <button key={k.id} type="button" className="tg" aria-pressed="false" onClick={() => a.updateSkill(k.id, { inCV: true })}>
                            + {k.name}
                          </button>
                        ))}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
            <p className="dica" style={{ marginBottom: 16 }}>
              Tirar do currículo não apaga a competência: ela continua no seu progresso.
            </p>
            <div className="blk">
              <div className="blk-t" style={{ marginBottom: 10 }}>
                <b>Idiomas</b>
              </div>
              <div className="lista">
                {u.languages.map((l) => (
                  <div key={l.id} className="li" style={{ gridTemplateColumns: '1fr 1fr auto' }}>
                    <input className="in" maxLength={40} value={l.name} aria-label="Idioma" placeholder="Ex.: Inglês" onChange={(e) => a.listUpdate('languages', l.id, { name: e.target.value })} />
                    <select className="in" value={l.level} aria-label={'Nível de ' + (l.name || 'idioma')} onChange={(e) => a.listUpdate('languages', l.id, { level: e.target.value })}>
                      {!LEVELS.includes(l.level) && <option value={l.level}>{l.level || 'Nível'}</option>}
                      {LEVELS.map((x) => (
                        <option key={x} value={x}>
                          {x}
                        </option>
                      ))}
                    </select>
                    <span className="ac">
                      <button type="button" className="mb" onClick={() => a.listRemove('languages', l.id)} aria-label={'Remover ' + (l.name || 'idioma')}>
                        ✕
                      </button>
                    </span>
                  </div>
                ))}
              </div>
              <div className="bts">
                <button type="button" className="pill sm" onClick={() => a.listAdd('languages', { name: '', level: LEVELS[1] })}>
                  Adicionar idioma
                </button>
              </div>
            </div>
          </>
        ),
      }
    if (step === 'extras')
      return {
        title: 'Atividades adicionais',
        desc: 'Voluntariado, iniciativas pessoais, projetos independentes, eventos.',
        body: (
          <>
            {experienceList('extracurricular')}
            {!edit && (
              <div className="blk">
                <div className="blk-t" style={{ marginBottom: 10 }}>
                  <b>Conquistas</b>
                  <span>Prêmios, olimpíadas, destaques. Uma por linha.</span>
                </div>
                <div className="lista">
                  {u.achievements.map((x) => (
                    <div key={x.id} className="li" style={{ gridTemplateColumns: '1fr auto' }}>
                      <input className="in" maxLength={LIMITS.short} value={x.text} aria-label="Conquista" onChange={(e) => a.listUpdate('achievements', x.id, { text: e.target.value })} />
                      <span className="ac">
                        <button type="button" className="mb" onClick={() => a.listRemove('achievements', x.id)} aria-label="Remover conquista">
                          ✕
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
                <div className="bts">
                  <button type="button" className="pill sm" onClick={() => a.listAdd('achievements', { text: '' })}>
                    Adicionar conquista
                  </button>
                </div>
              </div>
            )}
          </>
        ),
      }
    // organizar
    const order = s.resume.order
    return {
      title: 'Esta versão',
      desc: 'Como o currículo aparece: ordem das seções, o que fica visível e o modelo.',
      body: (
        <>
          <div className="campo">
            <label htmlFor="v-nome">Nome da versão</label>
            <input id="v-nome" className="in" value="Currículo principal" disabled readOnly />
            <p className="dica">Várias versões (uma para cada vaga) chegam em breve.</p>
          </div>
          <div className="lb" style={{ fontSize: 13, fontWeight: 700, margin: '14px 0 6px' }}>
            Ordem das seções
          </div>
          <div className="lista secs">
            {order.map((k: ResumeSection, n) => {
              const hidden = s.resume.hidden.includes(k)
              return (
                <Li
                  key={k}
                  name={SECTION_TITLES[k]}
                  t={SECTION_TITLES[k]}
                  dim={hidden}
                  tags={[{ t: hidden ? 'Oculta' : 'Visível', on: !hidden, fn: () => a.toggleSection(k) }]}
                  up={() => a.moveSection(k, -1)}
                  down={() => a.moveSection(k, 1)}
                  first={n === 0}
                  last={n === order.length - 1}
                />
              )
            })}
          </div>
          <p className="nota">
            {s.resume.template === 'classico'
              ? 'No modelo tradicional, tudo fica em uma coluna, com fonte padrão e sem ícones: o formato mais fácil para sistemas de triagem (ATS). Ainda assim, nenhum formato garante aprovação.'
              : 'No modelo criativo, contato e habilidades vão para a coluna colorida. Para vagas com triagem automática (ATS), prefira o tradicional.'}
          </p>
          <p className="dica" style={{ marginBottom: 12 }}>
            Cores, fontes e foto do modelo chegam em breve.
          </p>
          <label className="chk" style={{ opacity: 0.55 }}>
            <input type="checkbox" disabled />
            Incluir o link do portfólio
          </label>
          <p className="dica" style={{ marginBottom: 10 }}>
            Disponível depois de publicar o portfólio.
          </p>
          <label className="chk" style={{ opacity: 0.55 }}>
            <input type="checkbox" disabled />
            Incluir QR Code do portfólio
          </label>
          <p className="dica">Publique o portfólio para gerar um QR Code que funcione.</p>
        </>
      ),
    }
  }

  const pnl = panel()
  return (
    <div className="fy-curriculo fy-pg">
      <div className="pg">
        <PortfolioSubNav current="curriculo" />
      </div>

      <div className="cv-top">
        <label className="sr" htmlFor="sel-cv">
          Versão do currículo
        </label>
        <select id="sel-cv" value="principal" onChange={() => {}}>
          <option value="principal">Currículo principal</option>
        </select>
        <button type="button" className="pill sm" disabled title="Em breve">
          Nova versão
        </button>
        <button type="button" className="pill sm" disabled title="Em breve">
          Duplicar
        </button>
        <button type="button" className="ic-b" disabled aria-label="Desfazer (em breve)" title="Desfazer · em breve">
          <svg className="ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 14L4 9l5-5 M4 9h11a5 5 0 0 1 0 10h-3" />
          </svg>
        </button>
        <button type="button" className="ic-b" disabled aria-label="Refazer (em breve)" title="Refazer · em breve">
          <svg className="ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 14l5-5-5-5 M20 9H9a5 5 0 0 0 0 10h3" />
          </svg>
        </button>
        <span className="salvo" role="status">
          {saving ? 'Salvando…' : 'Salvo automaticamente'}
        </span>
        <span className="sp" />
        <span className="seg" role="group" aria-label="Tipo de currículo">
          <button type="button" aria-pressed={s.resume.template === 'classico'} onClick={() => a.setResume({ template: 'classico' })}>
            Tradicional
          </button>
          <button type="button" aria-pressed={s.resume.template === 'moderno'} onClick={() => a.setResume({ template: 'moderno' })}>
            Criativo
          </button>
        </span>
        <button type="button" className="pill sm" onClick={() => setAssistant(true)}>
          ✦ Folyo AI
        </button>
        <button type="button" className="pill sm" onClick={copyText}>
          Copiar texto
        </button>
        <button type="button" className="pill ink sm" disabled title="Em breve">
          Baixar PDF · em breve
        </button>
      </div>

      <div className="cvw">
        <nav className="passos-l" aria-label="Etapas do currículo">
          {STEPS.map(([k, t], n) => (
            <button key={k} type="button" className={'ps' + (done[k] ? ' ok' : '')} aria-current={step === k ? 'step' : undefined} onClick={() => go(k)}>
              <i>{done[k] && step !== k ? '✓' : n + 1}</i>
              <span>{t}</span>
            </button>
          ))}
        </nav>
        <section className="form-c" aria-label={pnl.title}>
          <h2>{pnl.title}</h2>
          <p className="pdesc">{pnl.desc}</p>
          {pnl.body}
          <div className="avanco">
            {i > 0 ? (
              <button type="button" className="pill" onClick={() => go(STEPS[i - 1][0])}>
                ← {STEPS[i - 1][1]}
              </button>
            ) : (
              <span />
            )}
            {i < STEPS.length - 1 && (
              <button type="button" className="pill ink" onClick={() => go(STEPS[i + 1][0])}>
                {STEPS[i + 1][1]} →
              </button>
            )}
          </div>
        </section>
        <aside className="prev" aria-label="Prévia do currículo">
          <div className="prev-t">
            <span>{s.resume.template === 'moderno' ? 'Criativo' : 'Tradicional'} · prévia ao vivo</span>
            <span>A linha vermelha marca o fim aproximado de cada página.</span>
          </div>
          <div className="folha-w">
            <CvPreview s={s} d={d} catalog={catalog} />
          </div>
        </aside>
      </div>

      {assistant && <CvAssistant onClose={() => setAssistant(false)} />}
    </div>
  )
}
