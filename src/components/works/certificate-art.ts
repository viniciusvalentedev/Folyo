'use client'

import { FOLYO } from '@/components/brand/logo-paths'

/**
 * Miniatura do certificado no mural (A4 paisagem desenhado no navegador), igual à do protótipo da Gigi.
 * É só uma imagem para a tela: o certificado em PDF de verdade ainda não existe (ver CLAUDE.md).
 */
export type CertArt = { student: string; course: string; hours: number | null; date: string; code: string }

let logoImg: Promise<HTMLImageElement | null> | null = null
function logo() {
  logoImg ??= new Promise((ok) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FOLYO.w} ${FOLYO.h}"><path fill="#042C8F" d="${FOLYO.d}"/></svg>`
    const img = new Image()
    img.onload = () => ok(img)
    img.onerror = () => ok(null)
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  })
  return logoImg
}

const css = (name: string, fallback: string) => {
  const v = typeof document !== 'undefined' ? getComputedStyle(document.documentElement).getPropertyValue(name).trim() : ''
  return v ? `${v}, ${fallback}` : fallback
}

function spaced(x: CanvasRenderingContext2D, txt: string, cx: number, y: number, gap: number) {
  const chars = [...txt]
  const w = chars.reduce((a, ch) => a + x.measureText(ch).width, 0) + gap * (chars.length - 1)
  let px = cx - w / 2
  x.textAlign = 'left'
  for (const ch of chars) {
    x.fillText(ch, px, y)
    px += x.measureText(ch).width + gap
  }
  x.textAlign = 'center'
}

function wrap(x: CanvasRenderingContext2D, txt: string, maxW: number) {
  const out: string[] = []
  let line = ''
  for (const w of txt.split(' ')) {
    const t = line ? line + ' ' + w : w
    if (x.measureText(t).width > maxW && line) {
      out.push(line)
      line = w
    } else line = t
  }
  if (line) out.push(line)
  return out
}

/** Desenha e devolve a imagem (JPEG em data URL) da miniatura do certificado. */
export async function drawCertificate(c: CertArt): Promise<string | null> {
  if (typeof document === 'undefined') return null
  const bricolage = css('--font-bricolage', 'sans-serif')
  const inter = css('--font-inter', 'sans-serif')
  try {
    await Promise.all([`800 60px ${bricolage}`, `600 30px ${bricolage}`, `500 30px ${inter}`].map((f) => document.fonts.load(f)))
  } catch {}
  const lg = await logo()
  const W = 1754
  const H = 1240
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const x = cv.getContext('2d')
  if (!x) return null
  const INK = '#131313'
  x.fillStyle = '#FAFAFA'
  x.fillRect(0, 0, W, H)
  x.strokeStyle = 'rgba(19,19,19,.16)'
  x.lineWidth = 2
  x.strokeRect(38, 38, W - 76, H - 76)
  // painel lateral: céu desfocado nas cores da Folyo
  const px = 88
  const py = 88
  const pw = 470
  const ph = H - 176
  x.save()
  x.beginPath()
  x.rect(px, py, pw, ph)
  x.clip()
  x.fillStyle = '#F4F6F8'
  x.fillRect(px, py, pw, ph)
  x.filter = 'blur(70px)'
  ;(
    [
      [px + 120, py + 160, 260, '#0A72B9'],
      [px + 380, py + 420, 300, '#0A72B9'],
      [px + 80, py + 640, 260, '#EDF0F3'],
      [px + 330, py + 880, 240, '#0A72B9'],
      [px + 160, py + 1000, 220, '#EDF0F3'],
    ] as [number, number, number, string][]
  ).forEach(([cx, cy, r, col], i) => {
    x.globalAlpha = i === 1 ? 0.55 : 0.8
    x.fillStyle = col
    x.beginPath()
    x.ellipse(cx, cy, r, r * 1.5, i * 0.7, 0, Math.PI * 2)
    x.fill()
  })
  x.filter = 'none'
  x.globalAlpha = 1
  x.restore()
  // selo circular da marca (decorativo, não é selo de verificação)
  const sx = px + pw / 2
  const sy = py + ph - 190
  const R = 104
  x.save()
  x.fillStyle = INK
  x.font = `600 25px ${bricolage}`
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  const ring = 'APRENDA · CRIE · CONQUISTE · APRENDA · CRIE · CONQUISTE · '
  for (let i = 0; i < ring.length; i++) {
    const a = -Math.PI / 2 + (i / ring.length) * Math.PI * 2
    x.save()
    x.translate(sx + Math.cos(a) * R, sy + Math.sin(a) * R)
    x.rotate(a + Math.PI / 2)
    x.fillText(ring[i], 0, 0)
    x.restore()
  }
  x.beginPath()
  x.arc(sx, sy, R - 30, 0, Math.PI * 2)
  x.strokeStyle = 'rgba(19,19,19,.35)'
  x.lineWidth = 1.5
  x.stroke()
  x.font = `800 34px ${bricolage}`
  x.fillText('folyo', sx, sy - 6)
  x.font = `500 17px ${inter}`
  x.fillText('cursos práticos', sx, sy + 26)
  x.restore()
  // conteúdo
  const cx = (px + pw + W - 88) / 2
  const larg = W - 88 - (px + pw) - 120
  x.textAlign = 'center'
  x.textBaseline = 'alphabetic'
  x.fillStyle = INK
  if (lg) {
    const lh = 64
    const lw = (FOLYO.w * lh) / FOLYO.h
    x.drawImage(lg, cx - lw / 2, 150, lw, lh)
  } else {
    x.font = `800 60px ${bricolage}`
    x.fillText('folyo', cx, 205)
  }
  x.font = `800 128px ${bricolage}`
  spaced(x, 'CERTIFICADO', cx, 380, 4)
  x.font = `500 40px ${bricolage}`
  spaced(x, 'DE CONCLUSÃO', cx, 446, 19)
  x.font = `500 30px ${inter}`
  x.fillText('Este certificado é concedido a', cx, 548)
  let fs = 112
  x.font = `400 ${fs}px "Great Vibes", cursive`
  while (x.measureText(c.student).width > larg && fs > 60) {
    fs -= 6
    x.font = `400 ${fs}px "Great Vibes", cursive`
  }
  x.fillText(c.student, cx, 670)
  x.font = `500 30px ${inter}`
  x.fillText('por concluir o curso', cx, 750)
  x.font = `700 44px ${bricolage}`
  const lines = wrap(x, c.course.toUpperCase(), larg)
  lines.slice(0, 2).forEach((l, i) => spaced(x, l, cx, 812 + i * 56, 2))
  const yb = 812 + Math.min(2, lines.length) * 56 + 6
  x.font = `500 28px ${inter}`
  x.fillText((c.hours ? `com carga horária de ${c.hours} ${c.hours === 1 ? 'hora' : 'horas'}, ` : '') + 'na Folyo', cx, yb)
  // data e assinatura institucional
  const by = 1060
  const lx1 = cx - 380
  const lx2 = cx + 250
  x.font = `500 34px ${inter}`
  x.fillText(c.date, lx1, by - 18)
  x.font = '400 96px "Mrs Saint Delafield", cursive'
  x.fillText('Folyo', lx2, by - 12)
  x.strokeStyle = INK
  x.lineWidth = 2
  for (const [lx, w] of [
    [lx1, 170],
    [lx2, 210],
  ]) {
    x.beginPath()
    x.moveTo(lx - w, by)
    x.lineTo(lx + w, by)
    x.stroke()
  }
  x.font = `500 23px ${inter}`
  x.fillText('Data de conclusão', lx1, by + 38)
  x.fillText('Equipe Folyo', lx2, by + 38)
  x.font = `500 19px ${inter}`
  x.globalAlpha = 0.7
  x.fillText('Código ' + c.code, cx, H - 80)
  x.globalAlpha = 1
  return cv.toDataURL('image/jpeg', 0.85)
}
