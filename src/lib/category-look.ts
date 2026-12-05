import { normalize } from '@/lib/domain/catalog'
import type { Category } from '@/lib/types'

/**
 * Aparência de cada área do catálogo no visual novo (protótipo da Gigi): nome curto, cor pastel
 * de fundo e a cor do texto/acento. O banco ainda não guarda cor de categoria, então a cor vem
 * daqui pelo id (os mesmos ids do catálogo da Folyo). Área nova cai no tom neutro.
 * `icon`: traço do ícone do protótipo (viewBox 24); sem ele, a tela usa o ícone escolhido no painel.
 */
export type CategoryLook = { short: string; color: string; ink: string; desc: string; icon?: string }

const LOOKS: Record<string, CategoryLook> = {
  carreira: { short: 'Carreira', color: '#FBEFD0', ink: '#8A5A00', desc: 'Currículo, portfólio, processos seletivos e desenvolvimento profissional.', icon: 'M3.5 8h17v11h-17z M8.5 8V5.5h7V8 M3.5 13h17' },
  marketing: { short: 'Marketing', color: '#B9D4F0', ink: '#0A72B9', desc: 'Estratégia, conteúdo e campanhas que saem do papel.', icon: 'M3 10v4h3l7 4V6l-7 4H3z M16.5 9.5a3.5 3.5 0 0 1 0 5 M19 7a7 7 0 0 1 0 10' },
  vendas: { short: 'Vendas', color: '#DCEFFF', ink: '#085B94', desc: 'Vender, negociar e começar o seu próprio negócio.', icon: 'M4 18l5-5 4 3 7-8 M15 8h5v5' },
  design: { short: 'Design', color: '#EDF0F3', ink: '#0A72B9', desc: 'Identidade visual, design gráfico e digital.', icon: 'M12 3a9 9 0 1 0 0 18c1 0 1.6-.8 1.3-1.7-.4-1.1.3-2.3 1.5-2.3H17a4 4 0 0 0 4-4c0-5-4-10-9-10z M7.5 11h.01 M10 7h.01 M15 7.5h.01' },
  arquitetura: { short: 'Arquitetura', color: '#B9D4F0', ink: '#085B94', desc: 'Desenho, modelagem e ferramentas para quem projeta espaços.', icon: 'M3 20h18 M5 20V10l7-6 7 6v10 M10 20v-5h4v5' },
  fotovideo: { short: 'Foto e vídeo', color: '#EEF1F4', ink: '#8A5A00', desc: 'Fotografia e audiovisual para criar com o que você já tem.', icon: 'M4 8h3l2-3h6l2 3h3v11H4z M12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z' },
  programacao: { short: 'Programação', color: '#DCEFFF', ink: '#085B94', desc: 'Lógica, código e ferramentas digitais.', icon: 'M8 7l-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16' },
  ia: { short: 'IA', color: '#E3E8ED', ink: '#2B2F33', desc: 'IA para trabalhar, criar e aprender melhor.', icon: 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z' },
  gestao: { short: 'Gestão', color: '#FBEFD0', ink: '#8A5A00', desc: 'Produtividade, organização e dinheiro.', icon: 'M12 3v18 M16 7H10a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6H8' },
  idiomas: { short: 'Idiomas', color: '#C7DCEE', ink: '#063E69', desc: 'Falar outra língua no estudo e no trabalho.', icon: 'M4 5h16v11H10l-5 4v-4H4z M9 10.5h.01 M12 10.5h.01 M15 10.5h.01' },
}

/** Ids antigos ou parecidos que apontam para a mesma área. */
const ALIASES: Record<string, string> = { tecnologia: 'programacao', financas: 'gestao', foto: 'fotovideo', 'foto-video': 'fotovideo', negocios: 'vendas' }

export function categoryLook(category: Pick<Category, 'id' | 'name'>): CategoryLook {
  const id = normalize(category.id)
  const known = LOOKS[id] ?? LOOKS[ALIASES[id] ?? '']
  if (known) return known
  const first = (category.name || '').split(/\s+e\s+|,/)[0].trim()
  return { short: first || 'Curso', color: '#F0F2F5', ink: '#0A72B9', desc: '' }
}
