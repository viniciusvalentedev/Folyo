'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { CourseCardFy, useCourseCard } from '@/components/course/FyCourseCard'
import { useApp } from '@/components/providers/AppState'
import { useShop } from '@/components/providers/Shop'
import { Icon } from '@/components/ui/Icon'
import { seloShape } from '@/components/ui/selo'
import { PROMO } from '@/lib/cart'
import { categoryLook } from '@/lib/category-look'
import { categoryOf, isListed, normalize } from '@/lib/domain/catalog'
import { curatedSections, DEFAULT_FILTERS, filterCourses, isSoon, relevance, type Filters } from '@/lib/domain/explore'
import type { Category } from '@/lib/types'

/*
 * Explorar cursos no visual novo (artboard "Explorar" do protótipo da Gigi).
 * Duas vistas na mesma rota: a biblioteca (/cursos) e a pasta de uma área (/cursos?area=<id>).
 * A página de cada curso fica em /cursos/<id>. Ao trocar de vista, a nova "abre" a partir do ponto tocado.
 */

const SELO_10 = seloShape(10, 0.08, 46, 2)
const SELO_12 = seloShape(12, 0.06, 46, 2)
const SHORTCUTS = ['entrevista', 'currículo', 'campanha', 'inglês', 'identidade visual']
const LEVELS: [Filters['level'], string][] = [
  ['todos', 'Todos os níveis'],
  ['Iniciante', 'Iniciante'],
  ['Intermediário', 'Intermediário'],
  ['Avançado', 'Avançado'],
]
const KINDS: [Filters['kind'], string][] = [
  ['todos', 'Todos'],
  ['gratis', 'Grátis'],
  ['pagos', 'Pagos'],
]
const BANDS: [Filters['band'], string][] = [
  ['qualquer', 'Qualquer preço'],
  ['ate50', 'Até R$ 50'],
  ['de50a100', 'R$ 50 a R$ 100'],
  ['mais100', 'Acima de R$ 100'],
]

/** Ícone da área: o traço do protótipo ou, para área nova, o ícone escolhido no painel. */
function AreaIcon({ cat, size }: { cat: Category; size?: number }) {
  const look = categoryLook(cat)
  if (look.icon) {
    return (
      <svg className="ic" width={size} height={size} viewBox="0 0 24 24">
        <path d={look.icon} />
      </svg>
    )
  }
  return <Icon name={cat.icon} size={size ?? 22} />
}

export function ExploreView() {
  const { s, d, catalog } = useApp()
  const { offer, shop } = useShop()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const areaId = params.get('area')
  const rootRef = useRef<HTMLDivElement>(null)
  const [origin, setOrigin] = useState({ ox: '50%', oy: '0px' })

  // ---------- catálogo ----------
  const courses = useMemo(() => catalog.courses.filter((c) => isListed(c, d.courseStats[c.id]?.started)), [catalog.courses, d.courseStats])
  const categories = useMemo(() => catalog.categories.filter((c) => c.active !== false), [catalog.categories])
  const countOf = (catId: string) => courses.filter((c) => c.cat === catId).length
  const withCourses = categories.filter((c) => countOf(c.id) > 0)
  const empty = categories.filter((c) => countOf(c.id) === 0)
  const available = courses.filter((c) => !isSoon(c))

  const toCard = useCourseCard()

  // ---------- navegação entre vistas (a nova vista "abre" do ponto tocado) ----------
  const go = (href: string, e?: ReactMouseEvent) => {
    const r = rootRef.current?.getBoundingClientRect()
    if (e && r) setOrigin({ ox: e.clientX - r.left + 'px', oy: e.clientY - r.top + 'px' })
    else setOrigin({ ox: '50%', oy: '0px' })
    router.push(href)
  }
  const area = areaId ? (categories.find((c) => c.id === areaId) ?? null) : null

  // ---------- busca ----------
  const [q, setQ] = useState('')
  const [fq, setFq] = useState('')
  const [focus, setFocus] = useState(false)
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const setF = <K extends keyof Filters>(k: K, v: Filters[K]) => setFilters((f) => ({ ...f, [k]: v }))
  const search = (term: string) => {
    setQ(term)
    setFq(term.trim())
    setFocus(false)
    if (term.trim()) setF('sort', 'relevantes')
    setTimeout(() => document.getElementById('todos')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30)
  }
  useEffect(() => {
    if (!focus) return
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.('.busca')) setFocus(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [focus])

  const qn = normalize(q.trim())
  const suggestions =
    qn.length < 2
      ? []
      : [
          ...withCourses
            .filter((c) => normalize(c.name).includes(qn))
            .map((c) => ({ key: 'a-' + c.id, t: c.name, sub: `Pasta · ${countOf(c.id)} ${countOf(c.id) === 1 ? 'curso' : 'cursos'}`, c: categoryLook(c).color, href: '/cursos?area=' + c.id })),
          ...courses
            .map((c) => ({ c, r: relevance(c, catalog, s, q.trim()).pts }))
            .filter((x) => x.r >= 3)
            .sort((a, b) => b.r - a.r)
            .slice(0, 5)
            .map(({ c }) => {
              const cat = categoryOf(catalog, c.cat)
              return { key: 'c-' + c.id, t: c.title, sub: cat.name + ' · ' + c.level, c: categoryLook(cat).color, href: '/cursos/' + c.id }
            }),
        ]

  const featured = available.find((c) => c.featured) ?? null
  const sections = useMemo(() => curatedSections(courses, catalog, s, (c) => !!d.courseStats[c.id]?.started, featured), [courses, catalog, s, d.courseStats, featured])
  const results = useMemo(() => filterCourses(courses, catalog, s, filters, fq), [courses, catalog, s, filters, fq])

  // ---------- vista: pasta da área ----------
  if (area) {
    const look = categoryLook(area)
    const list = courses.filter((c) => c.cat === area.id).sort((a, b) => ['Iniciante', 'Intermediário', 'Avançado'].indexOf(a.level) - ['Iniciante', 'Intermediário', 'Avançado'].indexOf(b.level))
    const n = list.length
    const siblings = withCourses.filter((c) => c.id !== area.id).slice(0, 3)
    return (
      <div className="fy-explorar fy-pg" ref={rootRef}>
        <div className="pg">
          <main className="vw" key={'area-' + area.id} style={{ '--ox': origin.ox, '--oy': origin.oy }}>
            <nav className="migalha" aria-label="Você está em">
              <button type="button" onClick={(e) => go(pathname, e)}>
                Explorar cursos
              </button>
              <span aria-hidden="true">/</span>
              <span className="at" aria-current="page">
                {area.name}
              </span>
            </nav>
            <section className="ptopo" style={{ '--c': look.color, '--c2': look.ink }}>
              <span className="kick" style={{ background: 'rgba(var(--vidro-rgb,255,255,255),.6)', boxShadow: 'none' }}>
                {n ? `${n} ${n === 1 ? 'curso' : 'cursos'}` : 'Em breve'}
              </span>
              <h1>{area.name}</h1>
              <p>{look.desc}</p>
              <span className="selo ico" aria-hidden="true">
                <svg className="shp" viewBox="0 0 100 100">
                  <path d={SELO_12} fill="#fff" />
                </svg>
                <AreaIcon cat={area} />
              </span>
            </section>
            {n > 0 ? (
              <section className="sec">
                <div className="sech">
                  <div>
                    <h2>
                      Os cursos<span className="acc acc-gap">desta pasta</span>
                    </h2>
                    {n > 1 && <p>Do nível básico ao avançado: escolha por onde entrar.</p>}
                  </div>
                </div>
                <div className="trilho">
                  {list.map((c, i) => (
                    <CourseCardFy key={c.id} card={toCard(c)} i={i} withCategory={false} />
                  ))}
                </div>
              </section>
            ) : (
              <div className="vazio">
                <h3>{area.name} ainda está sendo montada</h3>
                <p className="sm" style={{ margin: 0 }}>
                  Os cursos desta pasta ainda não foram publicados. Enquanto isso, que tal dar uma olhada nestas áreas?
                </p>
                <div className="atalhos">
                  {siblings.map((c) => (
                    <button type="button" key={c.id} onClick={(e) => go('/cursos?area=' + c.id, e)}>
                      {c.name}
                    </button>
                  ))}
                  <button type="button" onClick={(e) => go(pathname, e)}>
                    Ver todas as áreas
                  </button>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    )
  }

  // ---------- vista: biblioteca ----------
  const destCard = featured ? toCard(featured) : null
  const destPromo = !!featured && shop.promoActive && !!featured.promo && offer(featured).kind === 'a-venda'
  const opt = (arr: [string, string, boolean?][]) =>
    arr.map(([v, t, dis]) => (
      <option key={v} value={v} disabled={dis}>
        {t}
      </option>
    ))
  const seg = <K extends 'level' | 'kind'>(arr: [Filters[K], string][], k: K) =>
    arr.map(([v, t]) => (
      <button key={String(v)} type="button" className={filters[k] === v ? 'on' : ''} aria-pressed={filters[k] === v} onClick={() => setF(k, v)}>
        {t}
      </button>
    ))
  const clearAll = () => {
    setQ('')
    setFq('')
    setFilters(DEFAULT_FILTERS)
  }

  return (
    <div className="fy-explorar fy-pg" ref={rootRef}>
      <div className="pg">
        <main className="vw" key="home" style={{ '--ox': origin.ox, '--oy': origin.oy }}>
          <section className="hero">
            <div>
              <span className="kick">
                {available.length} {available.length === 1 ? 'curso disponível' : 'cursos disponíveis'} · {withCourses.length} {withCourses.length === 1 ? 'área' : 'áreas'}
              </span>
              <h1>
                O que você quer <span className="acc">aprender</span> agora?
              </h1>
              <p className="lead">Abra uma pasta, pesquise uma habilidade ou veja tudo de uma vez. Cada curso termina com um projeto seu.</p>
            </div>
            <div className="busca">
              <div className="bx">
                <svg className="ic" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5" />
                </svg>
                <input
                  type="search"
                  id="busca"
                  aria-label="Pesquisar cursos, áreas ou habilidades"
                  placeholder="Pesquise: entrevista, campanha, inglês…"
                  value={q}
                  maxLength={80}
                  onChange={(e) => {
                    setQ(e.target.value)
                    setFocus(true)
                  }}
                  onFocus={() => setFocus(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      search(q)
                    }
                    if (e.key === 'Escape') setFocus(false)
                  }}
                  autoComplete="off"
                />
                <button type="button" className="pill ink" onClick={() => search(q)}>
                  Buscar
                </button>
              </div>
              <div className="sug" role="listbox" aria-label="Sugestões" hidden={!(focus && qn.length >= 2)}>
                {suggestions.map((g) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={false}
                    key={g.key}
                    onClick={(e) => {
                      setFocus(false)
                      go(g.href, e)
                    }}
                  >
                    <span className="dot" style={{ '--c': g.c }} />
                    <span>
                      <b>{g.t}</b>
                      <small>{g.sub}</small>
                    </span>
                  </button>
                ))}
                {!suggestions.length && <p className="nada">Ainda não temos nada com “{q}”. Experimente uma destas áreas ou veja todos os cursos.</p>}
              </div>
              <div className="atalhos" aria-label="Pesquisas rápidas">
                {SHORTCUTS.map((t) => (
                  <button type="button" key={t} onClick={() => search(t)}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {featured && destCard && (
            <section className="dest" style={{ '--c': destCard.color }} aria-label="Destaque">
              <div>
                <span className="tag">
                  <svg className="ic" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" />
                  </svg>
                  Escolha da equipe Folyo
                </span>
                <h2>{featured.title}</h2>
                <p className="cham">{featured.subtitle?.trim() || featured.summary}</p>
                {destCard.project && (
                  <div className="proj">
                    <span className="selo" aria-hidden="true">
                      <svg className="shp" viewBox="0 0 100 100">
                        <path d={SELO_10} fill="#fff" />
                      </svg>
                      <svg className="ic" width="22" height="22" viewBox="0 0 24 24">
                        <path d="M6 3h8.5L18 6.5V21H6z M14.5 3v3.5H18 M9 12h6 M9 15.5h6" />
                      </svg>
                    </span>
                    <span>
                      <b>
                        Você termina com <span>{destCard.project}</span>
                      </b>
                      <span>Um projeto real para anexar ao portfólio e ao currículo.</span>
                    </span>
                  </div>
                )}
              </div>
              <div className="lado">
                <div className="preco">
                  <span className="v">{destCard.priceTxt}</span>
                  <span className="s">{destPromo ? '' : destCard.priceSub}</span>
                </div>
                {destPromo && (
                  <p className="promo">
                    Cupom de lançamento <b>{PROMO.code} </b> dá 1 mês de acesso grátis.
                  </p>
                )}
                <button type="button" className="pill ink" onClick={(e) => go('/cursos/' + featured.id, e)}>
                  Conhecer o curso
                </button>
              </div>
            </section>
          )}

          <section className="sec" aria-labelledby="t-areas">
            <div className="sech">
              <div>
                <h2 id="t-areas">
                  Áreas de <span className="acc">conhecimento</span>
                </h2>
                <p>Cada pasta guarda os cursos de uma área.</p>
              </div>
            </div>
            <div className="pastas">
              {withCourses.map((cat, i) => {
                const look = categoryLook(cat)
                const inside = courses.filter((c) => c.cat === cat.id)
                const n = inside.length
                const qt = `${n} ${n === 1 ? 'curso' : 'cursos'}`
                return (
                  <button
                    type="button"
                    key={cat.id}
                    className="pasta"
                    style={{ '--c': look.color, '--c2': look.ink, '--d': (0.1 + i * 0.07).toFixed(2) + 's' }}
                    aria-label={`Abrir pasta ${cat.name}, ${qt}`}
                    onClick={(e) => go('/cursos?area=' + cat.id, e)}
                  >
                    <span className="tras" aria-hidden="true" />
                    <span className="aba" aria-hidden="true">
                      <span>Folyo · {String(i + 1).padStart(2, '0')}</span>
                    </span>
                    <span className="fl f1" aria-hidden="true">
                      <b>{inside[0]?.title ?? ''}</b>
                      <i />
                      <i />
                    </span>
                    <span className="fl f2" aria-hidden="true">
                      <b>{inside[1]?.title ?? ''}</b>
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="frente">
                      <span className="qt">{qt}</span>
                      <h3>{cat.name}</h3>
                      <p>{look.desc}</p>
                    </span>
                    <span className="selo ico" aria-hidden="true">
                      <svg className="shp" viewBox="0 0 100 100">
                        <path d={SELO_10} fill="#fff" />
                      </svg>
                      <AreaIcon cat={cat} size={22} />
                    </span>
                  </button>
                )
              })}
            </div>
            {empty.length > 0 && (
              <div className="embreve" aria-label="Áreas que ainda não têm cursos">
                <span className="t">Chegando à biblioteca:</span>
                {empty.map((c) => (
                  <span className="e" key={c.id} style={{ '--c': categoryLook(c).color }}>
                    <span>{c.name}</span>
                  </span>
                ))}
              </div>
            )}
          </section>

          {sections.map((sx) => (
            <section className="sec" key={sx.t1 + sx.t2}>
              <div className="sech">
                <div>
                  <h2>
                    {sx.t1}
                    <span className="acc acc-gap">{sx.t2}</span>
                  </h2>
                  <p>{sx.desc}</p>
                </div>
              </div>
              <div className="trilho">
                {sx.items.map((x, i) => (
                  <CourseCardFy key={x.course.id} card={toCard(x.course, x.why)} i={i} />
                ))}
              </div>
            </section>
          ))}

          <section className="sec" id="todos" aria-labelledby="t-todos">
            <div className="sech">
              <div>
                <h2 id="t-todos">
                  Todos os <span className="acc">cursos</span>
                </h2>
                <p>O catálogo inteiro, de todas as áreas. Use os filtros se quiser afunilar.</p>
              </div>
              <span className="sm">{results.length + (results.length === 1 ? ' curso' : ' cursos')}</span>
            </div>
            <div className="filtros">
              {fq && (
                <span className="qtag">
                  “{fq}”
                  <button
                    type="button"
                    aria-label="Limpar pesquisa"
                    onClick={() => {
                      setFq('')
                      setQ('')
                    }}
                  >
                    <svg className="ic" width="12" height="12" viewBox="0 0 24 24" style={{ strokeWidth: 3 }}>
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                </span>
              )}
              <div className="seg" role="group" aria-label="Nível">
                {seg(LEVELS, 'level')}
              </div>
              <div className="seg" role="group" aria-label="Preço">
                {seg(KINDS, 'kind')}
              </div>
              <label className="sel">
                <select aria-label="Categoria" value={filters.cat} onChange={(e) => setF('cat', e.target.value)}>
                  {opt([['todas', 'Todas as áreas'], ...withCourses.map((c): [string, string] => [c.id, c.name])])}
                </select>
              </label>
              <label className="sel">
                <select aria-label="Faixa de preço" value={filters.band} onChange={(e) => setF('band', e.target.value as Filters['band'])}>
                  {opt(BANDS)}
                </select>
              </label>
              <label className="sel ord">
                <select aria-label="Ordenar por" value={filters.sort} onChange={(e) => setF('sort', e.target.value as Filters['sort'])}>
                  {opt(
                    [
                      ['relevantes', 'Mais relevantes'],
                      ['populares', 'Mais populares', true],
                      ['recentes', 'Mais recentes', true],
                      ['menor', 'Menor preço'],
                      ['maior', 'Maior preço'],
                  ])}
                </select>
              </label>
            </div>
            {filters.sort === 'relevantes' && (
              <p className="nota">“Mais populares” e “Mais recentes” ficam disponíveis quando houver dados suficientes para comparar. Não mostramos números inventados.</p>
            )}
            {results.length > 0 ? (
              <div className="trilho">
                {results.map((c, i) => (
                  <CourseCardFy key={c.id} card={toCard(c)} i={i} />
                ))}
              </div>
            ) : (
              <div className="vazio">
                <h3>{fq ? `Ainda não temos “${fq}”` : 'Nada por aqui com esses filtros'}</h3>
                <p className="sm" style={{ margin: 0 }}>
                  {fq ? `Nada de “${fq}” com esses filtros. Tente outra palavra ou tire algum filtro.` : 'Tente tirar algum filtro ou experimente uma destas buscas.'}
                </p>
                {fq && (
                  <div className="sugerir" role="group" aria-label="Sugerir um curso">
                    <p className="sug-msg">Você buscou “{fq}”. Em breve vai dar para sugerir esse curso para a equipe Folyo.</p>
                    <button type="button" className="pill lime" aria-disabled="true" disabled>
                      Sugerir este curso · em breve
                    </button>
                  </div>
                )}
                <div className="atalhos">
                  <button type="button" onClick={clearAll}>
                    Limpar filtros
                  </button>
                  {SHORTCUTS.map((t) => (
                    <button type="button" key={t} onClick={() => search(t)}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
          {!courses.length && (
            <div className="vazio">
              <h3>Os primeiros cursos estão chegando</h3>
              <p className="sm" style={{ margin: 0 }}>
                A biblioteca da Folyo está sendo montada. Volte logo para ver os cursos publicados.
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
