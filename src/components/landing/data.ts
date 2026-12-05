/**
 * Textos e dados fixos da página pública (landing), copiados do protótipo da Gigi (artboard "Landing page FOLYO").
 *
 * Quem vê a landing não está logado, e o banco só entrega o catálogo para quem está (RLS de categories/courses:
 * `to authenticated`). Por isso a lista de cursos de cada área é um retrato fixo do catálogo. Publicou, despublicou,
 * mudou preço ou nome de um curso? Atualize LANDING_COURSES aqui.
 */

/** Link do Instagram da Folyo (rodapé e dados estruturados). */
export const INSTAGRAM_URL = 'https://www.instagram.com/use.folyo/'

/** Seções do menu em pílula do topo: [id da seção, nome]. */
export const LANDING_NAV = [
  ['como-funciona', 'Como funciona'],
  ['cursos', 'O que aprender'],
  ['portfolio-gratis', 'Crie seu portfólio'],
  ['sobre', 'A fundadora'],
  ['faq', 'Dúvidas'],
] as const

export type LandingArea = {
  id: string
  /** Nome, frase curta da linha, chamada e texto do painel aberto. */
  n: string
  d: string
  l: string
  p: string
  /** Posição da foto do céu no painel sem vídeo. */
  pos2: string
}

/** As dez áreas, na ordem do protótipo. */
export const LANDING_AREAS: readonly LandingArea[] = [
  { id: 'marketing', n: 'Marketing e comunicação', d: 'Estratégia, conteúdo e campanhas.', l: 'Para quem quer divulgar e comunicar bem.', p: 'Do plano à campanha publicada. Temas: Marketing e divulgação · Marketing digital e redes · Comunicação.', pos2: '50% 30%' },
  { id: 'design', n: 'Design e criação', d: 'Identidade visual, gráfico e digital.', l: 'Para quem quer criar com intenção.', p: 'Cor, tipografia, composição e referências. Temas: Identidade visual · Design digital · Criatividade.', pos2: '50% 40%' },
  { id: 'vendas', n: 'Vendas e negócios', d: 'Vender, negociar e empreender.', l: 'Para quem quer fazer o trabalho render.', p: 'Conversar, orçar, fechar e testar uma ideia. Temas: Vendas e propostas · Empreender.', pos2: '50% 62%' },
  { id: 'programacao', n: 'Programação e tecnologia', d: 'Lógica, código e ferramentas.', l: 'Para quem quer construir com tecnologia.', p: 'Pensar como quem programa e criar algo que funciona. Temas: Lógica · Web · Ferramentas digitais.', pos2: '50% 22%' },
  { id: 'ia', n: 'Inteligência artificial', d: 'IA para trabalhar, criar e aprender.', l: 'Para quem quer usar IA com critério.', p: 'Onde a IA ajuda, e onde não ajuda, no estudo e no trabalho. Temas: IA no trabalho · IA para criar · Assistentes e automações.', pos2: '50% 28%' },
  { id: 'carreira', n: 'Carreira e portfólio', d: 'Currículo, portfólio e entrevistas.', l: 'Para quem quer se apresentar bem.', p: 'Prepara você para mostrar o seu trabalho. Não promete vaga nem contratação. Temas: Currículo e portfólio · Processos seletivos e entrevistas · LinkedIn · Desenvolvimento profissional.', pos2: '50% 80%' },
  { id: 'fotovideo', n: 'Foto e vídeo', d: 'Criar com o que você já tem.', l: 'Para quem quer contar histórias em imagem.', p: 'Luz, enquadramento, roteiro e edição. Temas: Fotografia · Audiovisual e edição.', pos2: '50% 52%' },
  { id: 'arquitetura', n: 'Arquitetura', d: 'Desenho, modelagem e ferramentas.', l: 'Para quem projeta ou quer projetar espaços.', p: 'Desenho técnico, 3D, croqui e ferramentas do dia a dia. Temas: Desenho técnico · Modelagem e renderização · Croqui e apresentação.', pos2: '50% 70%' },
  { id: 'gestao', n: 'Gestão e finanças', d: 'Produtividade, organização e dinheiro.', l: 'Para quem quer organizar a vida e o trabalho.', p: 'Rotina, planejamento e primeiras decisões com dinheiro. Temas: Produtividade · Finanças pessoais · Organização.', pos2: '50% 60%' },
  { id: 'idiomas', n: 'Idiomas', d: 'Falar outra língua no estudo e no trabalho.', l: 'Para quem quer se comunicar além do português.', p: 'Inglês e outros idiomas, com foco em situações reais. Temas: Inglês · Outros idiomas.', pos2: '50% 38%' },
]

export type LandingCourse = {
  /** Id do curso no banco (para o link /cursos/<id>); vazio = ainda não publicado. */
  id: string
  area: string
  nome: string
  curta: string
  /** Preço como aparece ("Grátis", "R$ 45,90"); vazio nos que ainda vão sair. */
  preco: string
  /** false = aparece como "Em breve". */
  disp: boolean
}

/** Cursos mostrados em cada área (retrato do catálogo publicado). */
export const LANDING_COURSES: readonly LandingCourse[] = [
  { id: 'descomplicando-processos-seletivos', area: 'carreira', nome: 'Descomplicando Processos Seletivos', curta: 'Chegue ao processo seletivo sabendo o que fazer.', preco: 'Grátis', disp: true },
  { id: 'marketing-na-pratica-da-estrategia', area: 'marketing', nome: 'Marketing na Prática: da Estratégia à Campanha', curta: 'Do público à campanha no ar.', preco: 'R$ 45,90', disp: true },
  { id: '', area: 'design', nome: 'Design Gráfico — Identidade Visual na Prática', curta: 'Do conceito à identidade visual completa de uma marca.', preco: '', disp: false },
]

/** Perguntas frequentes (a primeira metade fica na coluna da esquerda). */
export const LANDING_FAQ: readonly (readonly [string, string])[] = [
  ['O que é a Folyo?', 'A Folyo é uma plataforma de aprendizado prático para jovens que querem se desenvolver pessoal e profissionalmente. Tem cursos curtos que terminam em um projeto, em várias áreas, e um portfólio grátis para você reunir o que já fez.'],
  ['A Folyo substitui a escola ou a faculdade?', 'Não. A Folyo não é uma escola nem uma faculdade e não pretende reproduzir uma graduação. Os cursos complementam a sua formação, antecipam conhecimentos úteis e ajudam a desenvolver habilidades práticas.'],
  ['A Folyo garante estágio ou emprego?', 'Não. Os cursos ajudam você a se preparar, por exemplo com currículo, portfólio e entrevistas, mas ninguém promete vaga, contratação ou resultado profissional.'],
  ['Para quem são os cursos?', 'Para quem quer aprender na prática: quem está no ensino médio, na faculdade, procurando o primeiro estágio ou emprego, mudando de área ou já trabalhando. Cada curso mostra, na sua página, para quem ele é e qual nível é necessário.'],
  ['Os cursos possuem projetos práticos?', 'Esse é o princípio da Folyo: cada curso deve terminar com um projeto concreto, que pode entrar no seu portfólio. A página de cada curso mostra qual é o projeto.'],
  ['Posso adicionar meus projetos ao meu portfólio?', 'Sim. Os projetos feitos nos cursos, e também os seus trabalhos de aula e pessoais, podem compor o seu portfólio.'],
  ['Preciso ter experiência para começar?', 'Depende do curso. Cada página informa o nível necessário e o que você consegue fazer ao final. Há cursos para quem está começando do zero e cursos para quem já atua.'],
  ['O que é grátis e o que é pago?', 'Criar a conta é grátis. Montar e publicar o seu portfólio, baixar o PDF e criar currículos também é grátis, sem marca d’água. Alguns cursos são gratuitos; os outros são pagos, e o preço aparece na página de cada curso antes da inscrição.'],
  ['Recebo certificado ao concluir um curso?', 'Só nos cursos que oferecem certificado. A página do curso informa se há certificado e quais são os critérios para recebê-lo.'],
  ['Os cursos ficam atualizados?', 'A Folyo trabalha para manter os conteúdos atualizados. Quando um curso usa programas ou ferramentas, a página mostra as versões usadas e a data da última atualização.'],
  ['Como faço para me inscrever em um curso?', 'Crie sua conta, abra a área que combina com o que você quer aprender, escolha o curso e siga as instruções de inscrição da página dele.'],
]
