'use client'

import Image from 'next/image'
import { Fragment, useCallback, useState, type MouseEvent } from 'react'
import { FolyoLogo } from '@/components/brand/Logo'
import { ThemeToggle } from '@/components/providers/Theme'
import { SignInDialog, SignUpDialog } from './AuthDialogs'
import { INSTAGRAM_URL, LANDING_AREAS, LANDING_COURSES, LANDING_FAQ } from './data'
import { useLandingMotion } from './useLandingMotion'

/*
 * Página pública da Folyo (landing), igual ao protótipo da Gigi (artboard "Landing page FOLYO").
 * Os movimentos (céu que acompanha o cursor, menu que marca a seção, títulos que se revelam com a rolagem,
 * as três telas de "Como funciona", o texto da fundadora que acende) ficam em useLandingMotion.
 * Com "reduzir movimento" ligado, tudo já aparece pronto.
 */

type Dialog = { kind: 'cadastro' | 'entrar'; x: number; y: number } | null

/** Ponto de onde a janela nasce: o clique (ou o meio da tela, pelo teclado). */
function originOf(e?: MouseEvent) {
  const x = e && e.clientX > 0 ? e.clientX : window.innerWidth / 2
  const y = e && e.clientY > 0 ? e.clientY : window.innerHeight / 2
  return { x: Math.round(x), y: Math.round(y) }
}

export function Landing() {
  const root = useLandingMotion()
  const [aberto, setAberto] = useState(0)
  const [faq, setFaq] = useState(-1)
  const [dialog, setDialog] = useState<Dialog>(null)

  const abrirCad = useCallback((e?: MouseEvent) => setDialog({ kind: 'cadastro', ...originOf(e) }), [])
  const abrirLg = useCallback((e?: MouseEvent) => setDialog({ kind: 'entrar', ...originOf(e) }), [])
  const fechar = useCallback(() => setDialog(null), [])

  const cursos = LANDING_AREAS.map((c, i) => {
    const lista = LANDING_COURSES.filter((k) => k.area === c.id)
    const real = lista.find((k) => k.disp) ?? lista[0]
    return {
      ...c,
      cls: i === aberto ? 'cat open' : 'cat',
      exp: i === aberto,
      pid: 'curso-' + i,
      bgImg: 'url(/img/ceu.jpg)',
      semVidTxt: real ? 'Prévia de “' + real.nome + '” em breve' : 'Prévia em vídeo desta área em breve',
      cursosArea: lista.map((k) => ({
        ...k,
        breve: !k.disp,
        href: '/cursos/' + k.id,
        // Quem vê a landing ainda não tem conta: "Ver curso" abre o cadastro.
        ir: (e: MouseEvent) => {
          e.preventDefault()
          abrirCad(e)
        },
      })),
      temCursos: lista.length > 0,
      semCursos: lista.length === 0,
      notaConta: 'Para ver o conteúdo completo de um curso, crie sua conta grátis.',
      toggle: () => setAberto((a) => (a === i ? -1 : i)),
    }
  })
  const faqsTodas = LANDING_FAQ.map(([q, a], i) => ({
    q,
    a,
    cls: i === faq ? 'faq open' : 'faq',
    exp: i === faq,
    pid: 'faq-' + i,
    toggle: () => setFaq((f) => (f === i ? -1 : i)),
  }))
  const meio = Math.ceil(faqsTodas.length / 2)
  const faqsA = faqsTodas.slice(0, meio)
  const faqsB = faqsTodas.slice(meio)

  return (
    <div className="fy fy-landing fy-pg">
<div className="folyo-root" ref={root} style={{ overflowX: 'clip', position: 'relative' }}>
<div className="topbar fd" style={{ '--d': '1.1s' }}>
<nav className="wrap" aria-label="Principal" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', paddingTop: '22px', paddingBottom: '22px', position: 'relative', zIndex: '4' }}>
<a href="#topo" aria-label="FOLYO, início" style={{ display: 'block', lineHeight: '0', padding: '4px 0' }}><FolyoLogo style={{ height: 'clamp(34px,3.2vw,44px)', width: 'auto', display: 'block' }} /></a>
<div className="nl" style={{ display: 'flex', gap: '2px', padding: '5px', borderRadius: '999px', background: 'rgba(var(--vidro-rgb,255,255,255),.38)', border: '1px solid rgba(var(--linha-rgb,255,255,255),.6)', backdropFilter: 'blur(8px)' }}><span className="ind" aria-hidden="true"></span><a href="#como-funciona">Como funciona</a><a href="#cursos">O que aprender</a><a href="#portfolio-gratis" className="dest">Crie seu portfólio <b>grátis</b></a><a href="#sobre">A fundadora</a><a href="#faq">Dúvidas</a></div>
<div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><ThemeToggle /><button type="button" className="ent" onClick={abrirLg} style={{ color: 'var(--ink,#131313)', fontWeight: '600', fontSize: '15px', padding: '14px 14px' }}>Entrar</button><button type="button" className="btn lime big nav-cta" onClick={abrirCad}><span className="lbl"><span>Criar conta grátis</span><span aria-hidden="true">Criar conta grátis</span></span><span className="ico"><span className="ar"><svg className="ic" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style={{ strokeWidth: '2.2' }}><path d="M5 12h14M13 6l6 6-6 6"></path></svg></span></span></button></div>
</nav>
</div>

<header id="topo" className="frame hero" style={{ position: 'relative', overflow: 'hidden', background: 'var(--sup-2,#C3C8CE)', minHeight: 'max(660px,min(100dvh,900px))', display: 'flex', flexDirection: 'column', color: 'var(--ink,#131313)' }}>
<div className="aper" aria-hidden="true" style={{ position: 'absolute', inset: '0', overflow: 'hidden' }}>
<div className="bgl sky"></div>
<div className="ceu-veu"></div>
</div>
<div className="wrap hc" style={{ flex: '1', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', paddingTop: 'calc(clamp(36px,9vh,110px) + 92px)', paddingBottom: '40px', position: 'relative', zIndex: '3' }}>
<h1 className="f" aria-label="Chega de colecionar certificado. Aqui você cria." style={{ margin: '0', fontSize: 'clamp(42px,6.4vw,96px)', lineHeight: '.98', letterSpacing: '-.045em', fontWeight: '700', maxWidth: '12em', marginLeft: 'auto', marginRight: 'auto', textWrap: 'balance' }}><span className="w" aria-hidden="true"><span style={{ '--d': '0.75s' }}>Chega</span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '0.84s' }}>de</span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '0.93s' }}>colecionar</span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '1.02s' }}>certificado.</span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '1.11s' }}>Aqui</span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '1.20s' }}>você</span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '1.29s' }}><span className="acc">cria.</span></span></span></h1>
<p className="fd" style={{ '--d': '1.35s', margin: '24px 0 0', fontSize: 'clamp(17px,1.45vw,20px)', lineHeight: '1.45', maxWidth: '40ch', color: 'var(--ink,#131313)', fontWeight: '500' }}>Aprenda em aulas curtas, pratique com projetos e monte, de graça, o seu próprio site de portfólio.</p>
<ul className="hpil fd" style={{ '--d': '1.45s' }} aria-label="O que a Folyo oferece"><li><a href="#cursos"><i aria-hidden="true"><svg className="ic" width="18" height="18" viewBox="0 0 24 24"><path d="M7 4v16l13-8z"></path></svg></i><span><b>Cursos práticos</b><small>Aulas curtas e objetivas</small></span></a></li><li><a href="#como-funciona"><i aria-hidden="true"><svg className="ic" width="18" height="18" viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"></path></svg></i><span><b>Projetos guiados</b><small>Pratique enquanto aprende</small></span></a></li><li><a href="#portfolio-gratis"><i aria-hidden="true"><svg className="ic" width="18" height="18" viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"></path></svg></i><span><b>Portfólio grátis</b><small>Seu site, com link só seu</small></span></a></li></ul>
<div className="fd" style={{ '--d': '1.5s', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '12px', marginTop: '26px' }}><button type="button" className="btn lime big mag" onClick={abrirCad}><span className="lbl"><span>Criar conta grátis</span><span aria-hidden="true">Criar conta grátis</span></span><span className="ico"><span className="ar"><svg className="ic" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style={{ strokeWidth: '2.2' }}><path d="M5 12h14M13 6l6 6-6 6"></path></svg></span></span></button><a className="btn deep" href="#cursos" style={{ minHeight: '60px', padding: '0 26px' }}><span className="lbl"><span>Ver o que dá para aprender</span><span aria-hidden="true">Ver o que dá para aprender</span></span></a></div>
</div>
</header>

<div style={{ padding: '0 12px' }}><section id="como-funciona" className="opn" style={{ position: 'relative', overflow: 'hidden', color: 'var(--ink,#131313)', padding: 'clamp(80px,10vw,150px) 0', borderRadius: 'clamp(24px,4vw,48px)' }}>
<div className="cf-ceu" aria-hidden="true"></div>
<div className="wrap" style={{ position: 'relative' }}>
<div className="g2" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.35fr) minmax(0,1fr)', gap: '32px 56px', alignItems: 'end' }}>
<div><p className="cf-kick">Chega de só assistir.</p><h2 className="f wipe" style={{ margin: '0', fontSize: 'clamp(44px,7vw,104px)', lineHeight: '.95', letterSpacing: '-.045em', fontWeight: '700', textWrap: 'balance', maxWidth: '12em' }}>Aprenda. Pratique. Conquiste.</h2></div>
<p style={{ margin: '0 0 8px', fontSize: '18px', lineHeight: '1.5', maxWidth: '34ch', color: 'var(--ink,#131313)', fontWeight: '500' }}>Aulas curtas, prática de verdade e algo seu no fim: assim você sai sabendo fazer, e não só ter assistido.</p>
</div>
<div className="story st1 st2 st3 st4" style={{ position: 'relative', marginTop: '64px' }}>
<div className="cf-palco">

<article className="m m1 cf-c" data-m="1">
<header className="cf-h"><h3 className="cf-t">Aprenda</h3><span className="cf-n">01</span></header>
<p className="cf-p">Aulas curtas e objetivas, para entender o essencial sem passar horas parado.</p>
<div className="cf-tela">
<div className="skyc" style={{ aspectRatio: '16/10', borderRadius: '14px', backgroundSize: 'cover', backgroundPosition: '50% 46%', position: 'relative', display: 'grid', placeItems: 'center' }}><span className="vic"><svg className="pl" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8z" fill="#131313"></path></svg><svg className="dn ic" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" style={{ color: 'var(--ink,#131313)', strokeWidth: '2.6' }}><path d="M5 12l5 5L20 7"></path></svg></span><span style={{ position: 'absolute', left: '12px', bottom: '12px', fontSize: '13px', fontWeight: '500', color: '#fff', background: 'rgba(var(--ink-rgb,19,19,19),.78)', padding: '5px 11px', borderRadius: '999px' }}>Aula · exemplo de aula</span></div>
<div style={{ height: '5px', background: 'var(--sup-azul,#F0F2F5)', borderRadius: '5px', margin: '14px 4px 10px', overflow: 'hidden' }}><div className="vbar" style={{ height: '100%', background: '#085B94', borderRadius: '5px', '--ink': '#131313', '--ink-rgb': '19,19,19', '--azul': '#131313', '--roxo': '#131313', color: 'var(--ink)' }}></div></div>
<div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: 'var(--ink,#131313)', padding: '0 4px 2px' }}><span>Curso de exemplo</span><span>Módulo 2</span></div>
</div>
</article>

<article className="m m2 cf-c" data-m="2">
<header className="cf-h"><h3 className="cf-t">Pratique</h3><span className="cf-n">02</span></header>
<p className="cf-p">Faça um projeto enquanto aprende, com passos guiados.</p>
<div className="cf-tela" style={{ padding: '18px 18px 16px' }}>
<div style={{ fontSize: '13px', fontWeight: '600' }}>Projeto do módulo</div>
<div className="f" style={{ fontSize: '24px', fontWeight: '700', letterSpacing: '-.03em', marginTop: '2px' }}>Seu primeiro projeto</div>
<div style={{ display: 'grid', gap: '8px', margin: '14px 0 16px' }}><div className="bar" style={{ height: '8px', borderRadius: '4px', background: '#EDF0F3', width: '100%', '--ink': '#131313', '--ink-rgb': '19,19,19', '--azul': '#131313', '--roxo': '#131313', color: 'var(--ink)' }}></div><div className="bar" style={{ '--d': '.12s', height: '8px', borderRadius: '4px', background: '#EDF0F3', width: '84%', '--ink': '#131313', '--ink-rgb': '19,19,19', '--azul': '#131313', '--roxo': '#131313', color: 'var(--ink)' }}></div><div className="bar" style={{ '--d': '.24s', height: '8px', borderRadius: '4px', background: '#EDF0F3', width: '62%', '--ink': '#131313', '--ink-rgb': '19,19,19', '--azul': '#131313', '--roxo': '#131313', color: 'var(--ink)' }}></div></div>
<div style={{ display: 'grid', gap: '10px', fontSize: '15px' }}>
<div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><span className="ckc" style={{ '--d': '.2s' }}><svg className="ic" width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" style={{ strokeWidth: '3' }}><path className="tick" d="M5 12l5 5L20 7"></path></svg></span>Passo 1: entender o desafio</div>
<div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><span className="ckc" style={{ '--d': '.45s' }}><svg className="ic" width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" style={{ strokeWidth: '3' }}><path className="tick" d="M5 12l5 5L20 7"></path></svg></span>Passo 2: fazer a sua versão</div>
<div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><span className="ckc" style={{ '--d': '.7s' }}><svg className="ic" width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" style={{ strokeWidth: '3' }}><path className="tick" d="M5 12l5 5L20 7"></path></svg></span>Passo 3: revisar e enviar</div>
</div>
<div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '16px', padding: '10px 12px', borderRadius: '12px', background: 'var(--sup-azul,#F4F6F8)', fontSize: '14px' }}><svg className="ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H6v18h12V7z M14 3v4h4"></path></svg><span style={{ flex: '1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>projeto-exemplo.pdf</span><span className="chip" style={{ fontSize: '12px', fontWeight: '600', background: '#0A72B9', color: 'var(--ink)', padding: '3px 8px', borderRadius: '999px', '--ink': '#FFFFFF', '--ink-rgb': '255,255,255', '--azul': '#131313', '--roxo': '#131313' }}><span className="roll"><span>enviando…</span><span>anexado</span></span></span></div>
</div>
</article>

<article className="m m3 cf-c" data-m="3">
<header className="cf-h"><h3 className="cf-t">Conquiste</h3><span className="cf-n">03</span></header>
<p className="cf-p">Termine com algo que você sabe fazer e pode mostrar.</p>
<div className="cf-tela" style={{ padding: '14px' }}>
<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '2px 4px 12px' }}><span className="f" style={{ fontSize: '19px', fontWeight: '700', letterSpacing: '-.02em' }}>Seu portfólio</span><span style={{ fontSize: '13px' }}><span className="roll cnt"><span>3 projetos</span><span>4 projetos</span></span></span></div>
<div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: '8px' }}>
<div className="nt" style={{ aspectRatio: '4/3', borderRadius: '12px', background: '#0A72B9', color: 'var(--ink)', padding: '10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', outline: '2px solid var(--ink,#131313)', outlineOffset: '-2px', '--ink': '#FFFFFF', '--ink-rgb': '255,255,255', '--azul': '#131313', '--roxo': '#131313' }}><span className="nb" style={{ alignSelf: 'flex-start', fontSize: '11px', fontWeight: '600', background: 'var(--smalt,#131313)', color: '#DCEFFF', padding: '2px 7px', borderRadius: '999px' }}>novo</span><span style={{ fontSize: '13px', fontWeight: '600', lineHeight: '1.2' }}>Meu primeiro projeto</span></div>
<div className="skyc" style={{ aspectRatio: '4/3', borderRadius: '12px', backgroundSize: 'cover', backgroundPosition: '50% 62%', padding: '10px', display: 'flex', alignItems: 'flex-end', color: 'var(--ink,#131313)' }}><span style={{ fontSize: '13px', fontWeight: '600', lineHeight: '1.2', background: 'rgba(var(--vidro-rgb,255,255,255),.85)', padding: '2px 6px', borderRadius: '6px' }}>Campanha de exemplo</span></div>
<div style={{ aspectRatio: '4/3', borderRadius: '12px', background: '#EDF0F3', color: 'var(--ink)', padding: '10px', display: 'flex', alignItems: 'flex-end', '--ink': '#131313', '--ink-rgb': '19,19,19', '--azul': '#131313', '--roxo': '#131313' }}><span style={{ fontSize: '13px', fontWeight: '600', lineHeight: '1.2' }}>Identidade visual</span></div>
<div style={{ aspectRatio: '4/3', borderRadius: '12px', background: '#EDF0F3', color: 'var(--ink)', padding: '10px', display: 'flex', alignItems: 'flex-end', '--ink': '#131313', '--ink-rgb': '19,19,19', '--azul': '#131313', '--roxo': '#131313' }}><span style={{ fontSize: '13px', fontWeight: '600', lineHeight: '1.2' }}>Currículo</span></div>
</div>
</div>
</article>

</div>
</div>
<p style={{ margin: '56px 0 0', fontSize: '13px', color: 'var(--ink,#131313)', fontWeight: '500' }}><span style={{ background: 'rgba(var(--vidro-rgb,255,255,255),.6)', padding: '5px 10px', borderRadius: '999px' }}>Telas ilustrativas. Os nomes de aulas e projetos são exemplos e não representam cursos já publicados.</span></p>
</div>
</section></div>

<section id="cursos" style={{ padding: 'clamp(64px,8vw,120px) 0' }}>
<div className="wrap">
<div className="g2" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.35fr) minmax(0,1fr)', gap: '32px 56px', alignItems: 'end' }}>
<div><p className="kick" style={{ color: 'var(--roxo,#0A72B9)', marginBottom: '14px' }}>O que dá para aprender</p><h2 className="f wipe" style={{ margin: '0', fontSize: 'clamp(38px,5.4vw,80px)', lineHeight: '.98', letterSpacing: '-.045em', fontWeight: '700', textWrap: 'balance' }}>Temos algo para cada curiosidade. <span className="acc">O que você quer aprender hoje?</span></h2></div>
<div><p style={{ margin: '0 0 8px', fontSize: '18px', lineHeight: '1.5', maxWidth: '34ch' }}>Dez áreas, cada uma com cursos curtos e um projeto no final. O que ainda não foi publicado aparece como “em breve”.</p><div className="preco"><span className="pselo" aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M96.0,50.0L95.7,51.6L94.8,53.1L93.5,54.6L92.0,55.9L90.5,57.1L89.3,58.4L88.5,59.6L88.1,60.9L88.2,62.4L88.7,64.1L89.4,65.9L90.0,67.8L90.4,69.7L90.4,71.5L89.8,73.0L88.8,74.2L87.3,75.1L85.4,75.7L83.4,76.1L81.5,76.5L79.9,76.9L78.5,77.5L77.5,78.5L76.9,79.9L76.5,81.5L76.1,83.4L75.7,85.4L75.1,87.3L74.2,88.8L73.0,89.8L71.5,90.4L69.7,90.4L67.8,90.0L65.9,89.4L64.1,88.7L62.4,88.2L60.9,88.1L59.6,88.5L58.4,89.3L57.1,90.5L55.9,92.0L54.6,93.5L53.1,94.8L51.6,95.7L50.0,96.0L48.4,95.7L46.9,94.8L45.4,93.5L44.1,92.0L42.9,90.5L41.6,89.3L40.4,88.5L39.1,88.1L37.6,88.2L35.9,88.7L34.1,89.4L32.2,90.0L30.3,90.4L28.5,90.4L27.0,89.8L25.8,88.8L24.9,87.3L24.3,85.4L23.9,83.4L23.5,81.5L23.1,79.9L22.5,78.5L21.5,77.5L20.1,76.9L18.5,76.5L16.6,76.1L14.6,75.7L12.7,75.1L11.2,74.2L10.2,73.0L9.6,71.5L9.6,69.7L10.0,67.8L10.6,65.9L11.3,64.1L11.8,62.4L11.9,60.9L11.5,59.6L10.7,58.4L9.5,57.1L8.0,55.9L6.5,54.6L5.2,53.1L4.3,51.6L4.0,50.0L4.3,48.4L5.2,46.9L6.5,45.4L8.0,44.1L9.5,42.9L10.7,41.6L11.5,40.4L11.9,39.1L11.8,37.6L11.3,35.9L10.6,34.1L10.0,32.2L9.6,30.3L9.6,28.5L10.2,27.0L11.2,25.8L12.7,24.9L14.6,24.3L16.6,23.9L18.5,23.5L20.1,23.1L21.5,22.5L22.5,21.5L23.1,20.1L23.5,18.5L23.9,16.6L24.3,14.6L24.9,12.7L25.8,11.2L27.0,10.2L28.5,9.6L30.3,9.6L32.2,10.0L34.1,10.6L35.9,11.3L37.6,11.8L39.1,11.9L40.4,11.5L41.6,10.7L42.9,9.5L44.1,8.0L45.4,6.5L46.9,5.2L48.4,4.3L50.0,4.0L51.6,4.3L53.1,5.2L54.6,6.5L55.9,8.0L57.1,9.5L58.4,10.7L59.6,11.5L60.9,11.9L62.4,11.8L64.1,11.3L65.9,10.6L67.8,10.0L69.7,9.6L71.5,9.6L73.0,10.2L74.2,11.2L75.1,12.7L75.7,14.6L76.1,16.6L76.5,18.5L76.9,20.1L77.5,21.5L78.5,22.5L79.9,23.1L81.5,23.5L83.4,23.9L85.4,24.3L87.3,24.9L88.8,25.8L89.8,27.0L90.4,28.5L90.4,30.3L90.0,32.2L89.4,34.1L88.7,35.9L88.2,37.6L88.1,39.1L88.5,40.4L89.3,41.6L90.5,42.9L92.0,44.1L93.5,45.4L94.8,46.9L95.7,48.4L96.0,50.0Z" fill="#DCEFFF"></path></svg><b>R$</b></span><span><span className="ptx1">Conta grátis · <b>há curso gratuito</b></span><span className="ptx2">Nos cursos pagos, o preço aparece na página de cada um, antes da inscrição.</span></span></div></div>
</div>
<div style={{ marginTop: 'clamp(32px,4vw,52px)', borderTop: '1.5px solid var(--ink,#131313)' }}>
{cursos.map((c, cI) => (<Fragment key={cI}>
<div className={c.cls}>
<button className="row" type="button" aria-expanded={c.exp} aria-controls={c.pid} onClick={c.toggle}><span style={{ flex: '1 1 auto', display: 'flex', alignItems: 'center', gap: '18px' }}><span className="f nm" style={{ fontSize: 'clamp(30px,4.4vw,60px)', fontWeight: '700', letterSpacing: '-.04em' }}><span className="nmr"><span>{c.n}</span><span aria-hidden="true" style={{ color: 'var(--azul,#0A72B9)' }}>{c.n}</span></span></span></span><span className="desc" style={{ flex: '0 1 26ch', textAlign: 'right', fontSize: '15px', lineHeight: '1.4' }}>{c.d}</span><span className="pm" aria-hidden="true"><i></i><i></i></span></button>
<div className="pan" id={c.pid} role="region" aria-label={c.n}><div className="pin"><div>
<div className="pvw">

{(<><div className="win skyc pv-vazio" style={{ backgroundSize: 'cover', backgroundPosition: c.pos2, backgroundImage: c.bgImg }}><span className="pv-l">{c.semVidTxt}</span></div></>)}
</div>
<div className="ptx"><p className="f ptx-l">{c.l}</p><p className="ptx-p">{c.p}</p>
{c.temCursos && (<><ul className="lcs">{c.cursosArea.map((k, kI) => (<Fragment key={kI}><li><div><b>{k.nome}</b><span>{k.curta}</span></div><div className="lcs-d"><span className="lcs-p">{k.preco}</span>{k.disp && (<><a className="lcs-b" href={k.href} onClick={k.ir}>Ver curso<svg className="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg></a></>)}{k.breve && (<><span className="lcs-e">Em breve</span></>)}</div></li></Fragment>))}</ul></>)}
{c.semCursos && (<><p className="lcs-v">Os cursos desta área ainda estão sendo preparados. Quando forem publicados, aparecem aqui.</p></>)}
<p className="lcs-n">{c.notaConta}</p>
</div>
</div></div></div>
</div>
</Fragment>))}
</div>
</div>
</section>


<section id="portfolio-gratis" className="pfg" aria-labelledby="pfg-t">
<div className="pfg-w">
<header className="pfg-h"><div><span className="pfg-selo"><b>Grátis</b>sem marca d’água · sem precisar comprar curso</span>
<h2 id="pfg-t"><span>Seu portfólio.</span> <span>Seu estilo.</span> <span className="acc">Seu próprio link.</span></h2></div>
<p className="pfg-lead">Crie uma conta <b>grátis</b>, adicione os projetos que você já fez e monte um site profissional de verdade, com endereço só seu para mandar para recrutadores, empresas e clientes. Não precisa saber programar nem comprar nenhum curso.</p></header>
<ol className="pfg-pas" aria-label="Como criar o portfólio">
<li><b>Adicione seus dados</b><small>Nome, resumo e contatos.</small></li>
<li><b>Escolha um modelo</b><small>Do clássico ao experimental.</small></li>
<li><b>Coloque seus projetos</b><small>Imagens, textos e habilidades.</small></li>
<li><b>Personalize</b><small>Cores, fontes e seções do seu jeito.</small></li>
<li><b>Publique e compartilhe</b><small>Receba o link: folyo.com/seu-nome</small></li>
</ol>
<div className="pfg-exh"><h3>Seis jeitos de ter a sua cara</h3><p>Exemplos ilustrativos, com pessoas e projetos fictícios.</p></div>
<div className="pfg-gr">
<figure className="sx"><div className="sx-bar" aria-hidden="true"><i></i><i></i><i></i><span>folyo.com/helena-prado</span></div><div className="sx-pg sx-cl" role="img" aria-label="Exemplo de portfólio clássico"><div className="t"><span>Início</span><b>Helena Prado</b><span>Projetos</span></div><div className="c"><div className="im"></div><div><em>Arquitetura e interiores</em><h4>Espaços com memória e cuidado.</h4><p>Projetos residenciais e reformas em Campinas.</p><u>Ver projetos</u></div></div></div><figcaption><b>Clássico</b>marrom, bege e off-white</figcaption></figure>
<figure className="sx"><div className="sx-bar" aria-hidden="true"><i></i><i></i><i></i><span>folyo.com/lia-mendes</span></div><div className="sx-pg sx-mi" role="img" aria-label="Exemplo de portfólio minimalista"><div className="t"><span>Lia Mendes</span><span>projetos &nbsp; sobre &nbsp; contato</span></div><h4>Lia<i>Mendes</i></h4><ol><li>Casa no campo <span>2026</span></li><li>Livro de receitas <span>2025</span></li><li>Marca Atelier Sol <span>2025</span></li></ol></div><figcaption><b>Minimalista</b>muito branco e tipografia elegante</figcaption></figure>
<figure className="sx"><div className="sx-bar" aria-hidden="true"><i></i><i></i><i></i><span>folyo.com/duda-lins</span></div><div className="sx-pg sx-cr" role="img" aria-label="Exemplo de portfólio criativo"><span className="b1"></span><span className="b2"></span><span className="b3"></span><h4>Duda<i>Lins</i></h4><span className="st">olha o meu<br />trabalho!</span><div className="tg"><span>design</span><span>ilustração</span><span>cor</span></div></div><figcaption><b>Criativo</b>colorido e cheio de personalidade</figcaption></figure>
<figure className="sx"><div className="sx-bar" aria-hidden="true"><i></i><i></i><i></i><span>folyo.com/caio-nunes</span></div><div className="sx-pg sx-te" role="img" aria-label="Exemplo de portfólio tecnológico"><div className="t"><b>~/caio-nunes</b><span>projetos · skills · contato</span></div><h4>&gt; olá, eu sou<br /><span>Caio Nunes_</span></h4><p>dev web em formação · gosta de automatizar</p><div className="g"><div><b>01</b>app de tarefas</div><div><b>02</b>bot de estudo</div><div><b>03</b>site de bairro</div></div></div><figcaption><b>Tecnológico</b>escuro, com elementos digitais</figcaption></figure>
<figure className="sx"><div className="sx-bar" aria-hidden="true"><i></i><i></i><i></i><span>folyo.com/tomas-ribeiro</span></div><div className="sx-pg sx-ed" role="img" aria-label="Exemplo de portfólio editorial"><div className="m"><span>Nº 04 · Outono</span><b>Tomás Ribeiro</b><span>Fotografia</span></div><div className="h"><h4>Luz de<br /><i>fim de tarde</i></h4></div><div className="f"><div><b>Serra</b>ensaio, 2026</div><div><b>Feira</b>reportagem, 2025</div><div><b>Retratos</b>série, 2025</div></div></div><figcaption><b>Editorial</b>imagens grandes, composição de revista</figcaption></figure>
<figure className="sx"><div className="sx-bar" aria-hidden="true"><i></i><i></i><i></i><span>folyo.com/marina-duarte</span></div><div className="sx-pg sx-ex" role="img" aria-label="Exemplo de portfólio moderno e experimental"><div className="mq">PORTFÓLIO ✦ MARKETING ✦ MARINA ✦ PORTFÓLIO ✦ MARKETING ✦</div><span className="o"></span><h4>Mari<span>na</span></h4><span className="q">ver<br />campanhas</span><p className="n">Marketing e conteúdo. Campanhas que saem do papel.</p></div><figcaption><b>Moderno e experimental</b>formas, tipografia gigante e contraste</figcaption></figure>
</div>
<div className="pfg-ac"><button type="button" className="pfg-btn" onClick={abrirCad}>Criar meu portfólio grátis</button>{/* O exemplo completo de portfólio público entra junto com o portfólio (precisa de banco). */}<span className="pfg-lk pfg-breve" aria-disabled="true">Ver um portfólio completo <small>em breve</small></span></div>
<p className="pfg-nota">Os cursos continuam sendo o coração da Folyo: o portfólio mostra o que você constrói com eles, mas funciona mesmo sem nenhum curso.</p>
</div>
</section>
<section id="sobre" className="sobre" aria-labelledby="sb-tit">
<div className="sb-luz" aria-hidden="true"></div>
<div className="wrap sb-g">
<div className="sb-col">
<h2 className="sb-lab" id="sb-tit"><span aria-hidden="true"></span>Quem criou a Folyo</h2>
<figure className="sb-fig"><span className="sb-anel" aria-hidden="true"></span><Image className="sb-img" src="/img/fundadora.jpg" alt="Giovanna Cavalcanti, fundadora da Folyo" width={1088} height={1445} sizes="(max-width: 900px) 70vw, 360px" /></figure>
</div>
<figure className="sb-fala">
<div className="sb-hist">
<p className="f lit sb-t1"><span className="wd">A</span> <span className="wd">Folyo</span> <span className="wd">nasceu</span> <span className="wd">de</span> <span className="wd">uma</span> <span className="wd">dificuldade</span> <span className="wd">que</span> <span className="wd">eu</span> <span className="wd">mesma</span> <span className="wd">vivi:</span> <span className="wd">eu</span> <span className="wd">queria</span> <span className="wd">aprender,</span> <span className="wd hl">praticar</span> <span className="wd">e</span> <span className="wd">ter</span> <span className="wd">projetos</span> <span className="wd">reais</span> <span className="wd">para</span> <span className="wd">mostrar.</span></p>
<p className="sb-t2">Eu tinha vontade de desenvolver minhas habilidades e construir projetos que mostrassem o que eu sabia fazer, mas muitas vezes não sabia por onde começar. Entre assistir a aulas, juntar conhecimento e transformar isso em algo concreto para mostrar às pessoas, existia uma distância enorme.</p>
<p className="sb-t2" style={{ marginTop: '12px' }}>Foi dessa inquietação que surgiu a Folyo. Não chego aqui com todas as respostas: estou construindo e aprendendo junto com você, e vou compartilhando por aqui o que descobrir, conselhos e experiências no caminho.</p>

</div>
<figcaption className="sb-ass"><b>Giovanna Cavalcanti</b><span>Fundadora da Folyo</span></figcaption>
</figure>
</div>
</section>

<section id="para-quem" className="pq" aria-labelledby="pq-t" style={{ padding: 'clamp(24px,4vw,56px) 0 0' }}><div className="wrap"><div className="pq-n"><h3 id="pq-t">O que a Folyo não é</h3><ul><li>Não é uma faculdade e não substitui a graduação.</li><li>Não promete estágio, emprego ou clientes.</li><li>Não transforma ninguém em profissional com um curso livre: a prática vem com o tempo.</li><li>Não usa autoridade que não tem: a credibilidade vem de quem ensina e da revisão técnica.</li><li>Não é um catálogo de qualquer assunto: cada curso precisa terminar em um projeto de verdade.</li></ul></div></div></section>
<section id="faq" style={{ padding: 'clamp(56px,7vw,100px) 0 clamp(72px,9vw,130px)' }}>
<div className="wrap">
<div className="faqh" style={{ maxWidth: '640px', marginBottom: 'clamp(24px,3vw,40px)' }}>
<h2 className="f wipe" style={{ margin: '0', fontSize: 'clamp(40px,5vw,72px)', lineHeight: '.95', letterSpacing: '-.045em', fontWeight: '700', textWrap: 'balance' }}>Perguntas frequentes</h2>
<p style={{ margin: '16px 0 0', fontSize: '18px', lineHeight: '1.5', maxWidth: '36ch' }}>Tudo o que você precisa saber antes de começar.</p>
</div>
<div className="faqc">
<div className="faqcol">
{faqsA.map((q, qI) => (<Fragment key={qI}>
<div className={q.cls}>
<button className="fq" type="button" aria-expanded={q.exp} aria-controls={q.pid} onClick={q.toggle}><span>{q.q}</span><span className="pm" aria-hidden="true"><i></i><i></i></span></button>
<div className="pan" id={q.pid} role="region" aria-label={q.q}><div className="pin"><p style={{ margin: '0', padding: '0 64px 22px 16px', fontSize: '16px', lineHeight: '1.6', maxWidth: '62ch' }}>{q.a}</p></div></div>
</div>
</Fragment>))}
</div>
<div className="faqcol">
{faqsB.map((q, qI) => (<Fragment key={qI}>
<div className={q.cls}>
<button className="fq" type="button" aria-expanded={q.exp} aria-controls={q.pid} onClick={q.toggle}><span>{q.q}</span><span className="pm" aria-hidden="true"><i></i><i></i></span></button>
<div className="pan" id={q.pid} role="region" aria-label={q.q}><div className="pin"><p style={{ margin: '0', padding: '0 64px 22px 16px', fontSize: '16px', lineHeight: '1.6', maxWidth: '62ch' }}>{q.a}</p></div></div>
</div>
</Fragment>))}
</div>
</div>
</div>
</section>

<section className="frame cta" style={{ position: 'relative', overflow: 'hidden', background: 'var(--sup-2,#C3C8CE)', minHeight: 'clamp(640px,90vh,840px)', display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', color: 'var(--ink,#131313)', textAlign: 'center' }}>
<div className="ctab sky2" aria-hidden="true"></div>
<div className="wrap" style={{ position: 'relative', zIndex: '2', paddingTop: 'clamp(80px,12vh,130px)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
<p className="kick" style={{ marginBottom: '16px' }}>Menos teoria acumulada. Mais coisas que você sabe fazer.</p>
<h2 className="f" aria-label="Escolha o que quer aprender. A gente guia você na prática." style={{ margin: '0', fontSize: 'clamp(40px,6.2vw,92px)', lineHeight: '.98', letterSpacing: '-.045em', fontWeight: '700', maxWidth: '11em', textWrap: 'balance' }}><span className="w" aria-hidden="true"><span style={{ '--d': '0.00s' }}>Escolha</span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '0.09s' }}>o</span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '0.18s' }}>que</span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '0.27s' }}>quer</span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '0.36s' }}>aprender.</span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '0.45s' }}>A</span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '0.54s' }}>gente</span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '0.63s' }}><span className="acc">guia</span></span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '0.72s' }}>você</span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '0.81s' }}>na</span></span> <span className="w" aria-hidden="true"><span style={{ '--d': '0.90s' }}>prática.</span></span></h2>
<p style={{ margin: '24px 0 0', fontSize: 'clamp(17px,1.4vw,20px)', lineHeight: '1.45', maxWidth: '38ch', fontWeight: '500' }}>Escolha uma área, aprenda com aulas curtas e coloque em prática com projetos que viram portfólio. Criar a conta e o portfólio é grátis.</p>
<div style={{ marginTop: '32px' }}><button type="button" className="btn lime big mag" onClick={abrirCad}><span className="lbl"><span>Criar conta grátis</span><span aria-hidden="true">Criar conta grátis</span></span><span className="ico"><span className="ar"><svg className="ic" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style={{ strokeWidth: '2.2' }}><path d="M5 12h14M13 6l6 6-6 6"></path></svg></span></span></button></div>
<p style={{ margin: '14px 0 0', fontSize: '14px', fontWeight: '500', opacity: '.85' }}>Você escolhe os cursos depois, com o preço à vista na página de cada um.</p>
</div>
</section>

<footer style={{ background: 'var(--papel,#FAFAFA)', color: 'var(--ink,#131313)', padding: '56px 0 28px' }}>
<div className="wrap">
<div className="g3" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.6fr) minmax(0,1fr) minmax(0,1fr)', gap: '36px' }}>
<div><a href="#topo" data-logo-prancheta="" aria-label="FOLYO, voltar ao topo" style={{ display: 'inline-block', lineHeight: '0' }}><FolyoLogo height={56} style={{ height: '56px', width: 'auto', display: 'block' }} /></a><p style={{ margin: '14px 0 0', fontSize: '16px', lineHeight: '1.5' }}>Aprenda, crie, conquiste.<br />Aprender fazendo, na prática.</p></div>
<div><p style={{ margin: '0 0 12px', fontSize: '14px', fontWeight: '600', color: 'var(--azul,#0A72B9)' }}>Navegação</p><div style={{ display: 'grid', gap: '4px', fontSize: '15px' }}><a href="#cursos" style={{ textDecoration: 'none', padding: '4px 0' }}>O que aprender</a><a href="#para-quem" style={{ textDecoration: 'none', padding: '4px 0' }}>Por onde começar</a><a href="#como-funciona" style={{ textDecoration: 'none', padding: '4px 0' }}>Como funciona</a><a href="#sobre" style={{ textDecoration: 'none', padding: '4px 0' }}>A fundadora</a><a href="#faq" style={{ textDecoration: 'none', padding: '4px 0' }}>Perguntas frequentes</a></div></div>
<div><p style={{ margin: '0 0 12px', fontSize: '14px', fontWeight: '600', color: 'var(--azul,#0A72B9)' }}>Redes</p><div style={{ display: 'grid', gap: '4px', fontSize: '15px' }}><a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', padding: '4px 0' }}>Instagram · @use.folyo</a><a href="https://www.usefolyo.com" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', padding: '4px 0' }}>usefolyo.com</a></div></div>
</div>
<div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '10px', marginTop: '56px', paddingTop: '22px', borderTop: '1px solid rgba(var(--ink-rgb,19,19,19),.15)', fontSize: '13px' }}><span>© 2026 FOLYO. Todos os direitos reservados.</span><span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}><a href="/quem-esta-por-tras" className="ft-q" style={{ textDecoration: 'underline', textUnderlineOffset: '3px', minHeight: '44px', display: 'inline-flex', alignItems: 'center' }}>Quem está por trás disso?</a></span></div>
</div>
</footer>
{dialog?.kind === 'cadastro' && <SignUpDialog origin={dialog} onClose={fechar} />}
{dialog?.kind === 'entrar' && (
  <SignInDialog origin={dialog} onClose={fechar} onSignUp={(e?: MouseEvent) => setDialog({ kind: 'cadastro', ...originOf(e) })} />
)}
</div>
    </div>
  )
}
