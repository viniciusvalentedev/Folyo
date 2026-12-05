/**
 * O "selo" ondulado da identidade Folyo (forma recortada, como um adesivo), num quadrado 100 × 100.
 * Igual ao do protótipo da Gigi: um círculo de raio 46 com `waves` ondas de amplitude `amp`.
 */
export function seloShape(waves: number, amp: number, radius = 46, digits = 1): string {
  const p: string[] = []
  for (let i = 0; i <= 180; i++) {
    const t = (i / 180) * Math.PI * 2
    const r = radius * (1 - amp + amp * Math.cos(waves * t))
    p.push((50 + r * Math.cos(t)).toFixed(digits) + ',' + (50 + r * Math.sin(t)).toFixed(digits))
  }
  return 'M' + p.join('L') + 'Z'
}

/** Selo padrão: 10 ondas, amplitude de 8%. */
export const SELO_PATH = seloShape(10, 0.08)
