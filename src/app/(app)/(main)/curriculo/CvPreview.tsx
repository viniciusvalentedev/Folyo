'use client'

import type { ReactNode } from 'react'
import { formatPhoneBR } from '@/lib/format'
import type { Catalog, Derived, ResumeSection, UserState } from '@/lib/types'
import { safeUrl } from '@/lib/validation'
import { resumeData } from './ResumeSheet'

/*
 * Prévia ao vivo do currículo (folha A4 do protótipo da Gigi): Tradicional = uma coluna, fonte padrão,
 * sem ícones (melhor para sistemas de triagem); Criativo = coluna lateral colorida com contato e habilidades.
 * Só entra o que o aluno marcou para o currículo. É uma prévia na tela: o PDF de verdade ainda não existe.
 */

export const SECTION_TITLES: Record<ResumeSection, string> = {
  objetivo: 'Resumo profissional',
  experiencia: 'Experiência',
  formacao: 'Formação',
  cursos: 'Cursos e certificados',
  projetos: 'Projetos',
  competencias: 'Habilidades',
  idiomas: 'Idiomas',
  conquistas: 'Atividades adicionais',
}

/** Cores fixas de cada modelo (paleta própria chega quando houver onde guardar). */
const ACCENT = { classico: '#1B2F7A', moderno: '#2449D8' }

type Item = { t: string; meta: string; d: string }
type Line = { t: string; v: string }
type Sec = { k: ResumeSection; t: string; obj?: string; txt?: string; itens?: Item[]; linhas?: Line[] }

/** Nome do link pelo endereço (o cadastro guarda um link só). */
function linkName(url: string) {
  const h = url.replace(/^https?:\/\/(www\.)?/, '')
  if (/^linkedin\./.test(h)) return 'LinkedIn'
  if (/^github\./.test(h)) return 'GitHub'
  if (/^behance\./.test(h)) return 'Behance'
  return 'Site'
}

/** Seções do currículo com conteúdo, na ordem escolhida (as ocultas e as vazias ficam de fora). */
export function cvSections(s: UserState, d: Derived, catalog: Catalog): Sec[] {
  const r = resumeData(s, d, catalog)
  const u = s.user
  const byType = (type: string) => r.skills.filter((k) => k.type === type).map((k) => k.name)
  const out: Sec[] = []
  for (const k of r.order) {
    const t = SECTION_TITLES[k]
    if (k === 'objetivo') {
      if (u.objective.trim() || u.bio.trim()) out.push({ k, t, obj: u.objective.trim(), txt: u.bio.trim() })
    } else if (k === 'experiencia') {
      const itens = u.experiences
        .filter((x) => x.kind === 'profissional')
        .map((x) => ({ t: [x.role, x.org].filter(Boolean).join(' — '), meta: x.period, d: x.desc }))
      if (itens.length) out.push({ k, t, itens })
    } else if (k === 'formacao') {
      const itens = u.education.map((x) => ({ t: [x.course, x.inst].filter(Boolean).join(' — '), meta: x.period, d: '' }))
      if (itens.length) out.push({ k, t, itens })
    } else if (k === 'cursos') {
      const itens = r.courses.map((c) => ({ t: c.title + ' — Folyo', meta: c.detail.replace(/^Folyo · /, ''), d: '' }))
      if (itens.length) out.push({ k, t, itens })
    } else if (k === 'projetos') {
      const itens = d.works
        .filter((w) => w.inCV)
        .map((w) => ({ t: w.title || 'Projeto', meta: w.course ? 'Projeto do curso ' + w.course.title : 'Projeto independente', d: w.desc }))
      if (itens.length) out.push({ k, t, itens })
    } else if (k === 'competencias') {
      const linhas = (
        [
          ['Técnicas', byType('tecnica')],
          ['Ferramentas', byType('ferramenta')],
          ['Comportamentais', byType('comportamental')],
        ] as [string, string[]][]
      )
        .filter(([, v]) => v.length)
        .map(([lt, v]) => ({ t: lt, v: v.join(', ') }))
      if (linhas.length) out.push({ k, t, linhas })
    } else if (k === 'idiomas') {
      const v = u.languages.filter((x) => x.name.trim()).map((x) => x.name + (x.level ? ' (' + x.level + ')' : ''))
      if (v.length) out.push({ k, t, linhas: [{ t: 'Idiomas', v: v.join(', ') }] })
    } else if (k === 'conquistas') {
      const itens = [
        ...u.experiences
          .filter((x) => x.kind === 'extracurricular')
          .map((x) => ({ t: [x.role, x.org].filter(Boolean).join(' — '), meta: x.period, d: x.desc })),
        ...u.achievements.filter((x) => x.text.trim()).map((x) => ({ t: x.text, meta: '', d: '' })),
      ]
      if (itens.length) out.push({ k, t, itens })
    }
  }
  return out
}

export function CvPreview({ s, d, catalog }: { s: UserState; d: Derived; catalog: Catalog }) {
  const u = s.user
  const creative = s.resume.template === 'moderno'
  const ac = ACCENT[s.resume.template]
  const secs = cvSections(s, d, catalog)
  const contacts = [u.city.trim(), u.email.trim(), formatPhoneBR(u.phone)].filter(Boolean)
  // Link só vira clicável se for http(s) de verdade.
  const raw = u.link.trim()
  const href = raw ? safeUrl(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw) : null
  const links = href ? [{ t: linkName(href), u: href, v: href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') }] : []
  const side = creative
  const sideLines = side ? secs.filter((x) => x.k === 'competencias' || x.k === 'idiomas').flatMap((x) => x.linhas ?? []) : []
  const main = side ? secs.filter((x) => x.k !== 'competencias' && x.k !== 'idiomas') : secs
  const name = u.name.trim() || 'Seu nome'
  const linkEl = (l: (typeof links)[number], children: ReactNode) => (
    <a key={l.u} href={l.u} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  )
  return (
    <div className={'cv ' + (creative ? 'cr-coluna' : 'trad')} style={{ '--ac': ac, '--act': '#FFFFFF' }}>
      {side && (
        <aside className="cv-lado">
          <h1>{name}</h1>
          {u.headline.trim() && <p>{u.headline}</p>}
          <span className="lb">Contato</span>
          {contacts.map((t) => (
            <p key={t}>{t}</p>
          ))}
          {links.map((l) =>
            linkEl(
              l,
              <>
                <b>{l.t}</b>
                <br />
                {l.v}
              </>,
            ),
          )}
          {sideLines.map((l) => (
            <div key={l.t} style={{ display: 'contents' }}>
              <span className="lb">{l.t}</span>
              <p>{l.v}</p>
            </div>
          ))}
        </aside>
      )}
      <header className="cv-h">
        <div>
          <h1>{name}</h1>
          {u.headline.trim() && <p className="cv-c">{u.headline}</p>}
          <p className="cv-ct">
            {contacts.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </p>
          <p className="cv-lk">{links.map((l) => linkEl(l, `${l.t}: ${l.v}`))}</p>
        </div>
      </header>
      <div className="cv-m">
        {main.map((sec) => (
          <section key={sec.k}>
            <h2>{sec.t}</h2>
            {sec.obj && (
              <p className="cv-ln">
                <b>Objetivo: </b>
                {sec.obj}
              </p>
            )}
            {sec.txt && <p>{sec.txt}</p>}
            {sec.linhas?.map((l) => (
              <p key={l.t} className="cv-ln">
                <b>{l.t}: </b>
                {l.v}
              </p>
            ))}
            {sec.itens?.map((it, i) => (
              <div key={i} className="cv-it">
                <b>{it.t}</b>
                {it.meta && <small>{it.meta}</small>}
                {it.d && <p>{it.d}</p>}
              </div>
            ))}
          </section>
        ))}
        {main.length === 0 && sideLines.length === 0 && <p style={{ opacity: 0.5, marginTop: 20 }}>Preencha as etapas ao lado: o currículo vai aparecendo aqui.</p>}
      </div>
    </div>
  )
}
