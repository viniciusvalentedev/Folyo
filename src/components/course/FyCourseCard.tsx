'use client'

import Link from 'next/link'
import { useApp } from '@/components/providers/AppState'
import { useShop } from '@/components/providers/Shop'
import { formatBRL, PROMO, type CourseOffer } from '@/lib/cart'
import { categoryLook } from '@/lib/category-look'
import { categoryOf, lessonsOf } from '@/lib/domain/catalog'
import { issuesCertificate, offersProject } from '@/lib/domain/derive'
import { isSoon } from '@/lib/domain/explore'
import { formatDayMonth } from '@/lib/format'
import type { Course } from '@/lib/types'

/** Cartão de curso do visual novo (Explorar e "Você também pode gostar"), como no protótipo da Gigi. */

const lowerFirst = (s: string) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s)

export type Card = {
  course: Course
  catName: string
  color: string
  level: string
  free: boolean
  soon: boolean
  project: string
  meta: string
  priceTxt: string
  priceSub: string
  cta: string
  why: string
  aria: string
}

/** Preço do cartão conforme a oferta (o banco é quem decide preço e acesso; aqui é só a tela). */
export function priceLabel(course: Course, offer: CourseOffer, soon: boolean, promo: boolean) {
  if (soon) return { txt: 'Em breve', sub: 'ainda em produção' }
  switch (offer.kind) {
    case 'gratuito':
      return { txt: 'Grátis', sub: 'é só começar' }
    case 'comprado':
      return { txt: 'Liberado', sub: 'curso comprado' }
    case 'pre-acesso':
      return { txt: 'Liberado', sub: 'pré-acesso até ' + formatDayMonth(offer.until) }
    case 'equipe':
      return { txt: formatBRL(course.priceCents ?? 0), sub: 'acesso da equipe' }
    default:
      return { txt: formatBRL(offer.priceCents), sub: promo ? 'cupom ' + PROMO.code : '' }
  }
}

/** `compact`: versão de "Você também pode gostar" (sem projeto e sem a linha de aulas). */
export function CourseCardFy({ card, i, withCategory = true, compact }: { card: Card; i: number; withCategory?: boolean; compact?: boolean }) {
  return (
    <Link href={'/cursos/' + card.course.id} className="cc" style={{ '--c': card.color, '--d': (0.15 + i * 0.07).toFixed(2) + 's' }} aria-label={card.aria}>
      <span className="capa">
        <span className="chip">
          {withCategory ? (
            <>
              <span>{card.catName}</span> · <span>{card.level}</span>
            </>
          ) : (
            <span>{card.level}</span>
          )}
        </span>
        {card.free && <span className="chip gr">Grátis</span>}
        {card.soon && !compact && <span className="chip eb">Em breve</span>}
        <span className="grande" aria-hidden="true">
          {withCategory ? card.catName : card.level}
        </span>
      </span>
      <span className="corpo">
        <h3>{card.course.title}</h3>
        {card.why && <span className="mot">{card.why}</span>}
        <p className="res">{card.course.summary}</p>
        {card.project && !compact && (
          <span className="faz">
            <svg className="ic" width="16" height="16" viewBox="0 0 24 24">
              <path d="M6 3h8.5L18 6.5V21H6z M14.5 3v3.5H18" />
            </svg>
            <span>
              <b>Você constrói: </b>
              {card.project}
            </span>
          </span>
        )}
        {!compact && (
          <span className="meta">
            <span>{card.meta || ' '}</span>
          </span>
        )}
        <span className="pe">
          <span>
            <span className="v">{card.priceTxt}</span>
            <span className="s">{card.priceSub}</span>
          </span>
          <span className="ver">
            <span>{card.cta}</span> →
          </span>
        </span>
      </span>
    </Link>
  )
}

/** Monta os dados do cartão a partir do curso, da oferta (comprado, grátis, à venda) e do progresso. */
export function useCourseCard() {
  const { d, catalog } = useApp()
  const { offer, shop } = useShop()
  return (course: Course, why = ''): Card => {
    const cat = categoryOf(catalog, course.cat)
    const soon = isSoon(course)
    const o = offer(course)
    const promo = shop.promoActive && !!course.promo
    const price = priceLabel(course, o, soon, promo)
    const n = lessonsOf(course).length
    const meta = [n ? n + (n === 1 ? ' aula' : ' aulas') : '', offersProject(course) ? 'projeto prático' : '', issuesCertificate(course) ? 'certificado' : ''].filter(Boolean).join(' · ')
    return {
      course,
      catName: cat.name,
      color: categoryLook(cat).color,
      level: course.level,
      free: o.kind === 'gratuito' && !soon,
      soon,
      project: offersProject(course) ? lowerFirst(course.project.title.trim()) : '',
      meta,
      priceTxt: price.txt,
      priceSub: price.sub,
      cta: d.courseStats[course.id]?.started ? 'Continuar' : 'Ver curso',
      why,
      aria: `${course.title}. ${price.txt}`,
    }
  }
}
