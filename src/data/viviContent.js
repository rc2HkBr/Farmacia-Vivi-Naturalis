/**
 * Conteúdo editorial da Vivi Naturalis.
 *
 * Vídeos: o player próprio está preparado para receber os arquivos oficiais
 * autorizados em /assets/video/tv/. Enquanto a farmácia não envia os MP4/WebM,
 * os cards mostram o estado "em produção" e o perfil oficial é a fonte pública.
 *
 * Posts do Instagram: códigos públicos do perfil @vivinaturalis_unai,
 * usados para incorporar ou abrir a publicação original.
 */

export const INSTAGRAM_PROFILE = 'https://www.instagram.com/vivinaturalis_unai/';

export const INSTAGRAM_POSTS = [
  { code: 'Dgc75tYR65j', kind: 'video', date: '2026-12-02' },
  { code: 'DgYCxE4RUMq', kind: 'video', date: '2026-11-30' },
  { code: 'DgKzVabhSdb', kind: 'video', date: '2026-11-25' },
  { code: 'Df0Dpkejxeb', kind: 'photo', date: '2026-11-16' },
  { code: 'Dfha8SDRAYU', kind: 'video', date: '2026-11-09' },
  { code: 'DfaeQWqxj1U', kind: 'video', date: '2026-11-06' },
  { code: 'DfX4MiwRdbM', kind: 'photo', date: '2026-11-05' },
  { code: 'DfSaTrqR2au', kind: 'photo', date: '2026-11-03' },
  { code: 'DfH4AzxFPq7', kind: 'photo', date: '2026-10-30' },
  { code: 'DfDLswpxp3u', kind: 'photo', date: '2026-10-28' },
  { code: 'DfAnT9GkYGv', kind: 'photo', date: '2026-10-24' },
  { code: 'De2JofKROL5', kind: 'video', date: '2026-10-20' },
];

export const OFFICIAL_VIDEOS = [
  {
    id: 'oficial-01',
    code: 'Dgc75tYR65j',
    date: '2026-12-02',
    title: 'Publicação oficial · 02/12',
    duration: '1 min 33 s',
    video: '/assets/video/tv/oficial-01.mp4',
    webm: '/assets/video/tv/oficial-01.webm',
    poster: '/assets/video/thumbs/oficial-01.jpg',
  },
  {
    id: 'oficial-02',
    code: 'DgKzVabhSdb',
    date: '2026-11-25',
    title: 'Publicação oficial · 25/11',
    duration: '33 s',
    video: '/assets/video/tv/oficial-02.mp4',
    webm: '/assets/video/tv/oficial-02.webm',
    poster: '/assets/video/thumbs/oficial-02.jpg',
  },
  {
    id: 'oficial-03',
    code: 'DfaeQWqxj1U',
    date: '2026-11-06',
    title: 'Publicação oficial · 06/11',
    duration: '40 s',
    video: '/assets/video/tv/oficial-03.mp4',
    webm: '/assets/video/tv/oficial-03.webm',
    poster: '/assets/video/thumbs/oficial-03.jpg',
  },
  {
    id: 'oficial-04',
    code: 'DfH4AzxFPq7',
    date: '2026-10-30',
    title: 'Publicação oficial · 30/10',
    duration: '8 s',
    video: '/assets/video/tv/oficial-04.mp4',
    webm: '/assets/video/tv/oficial-04.webm',
    poster: '/assets/video/thumbs/oficial-04.jpg',
  },
  {
    id: 'oficial-05',
    code: 'DfAnT9GkYGv',
    date: '2026-10-24',
    title: 'Publicação oficial · 24/10',
    duration: '43 s',
    video: '/assets/video/tv/oficial-05.mp4',
    webm: '/assets/video/tv/oficial-05.webm',
    poster: '/assets/video/thumbs/oficial-05.jpg',
  },
];

export const TV_CATEGORIES = ['Todos', 'Bastidores', 'Vivi responde', 'Rotina', 'Beleza', 'Comunidade'];

export const TV_PROGRAMS = [
  {
    id: 'bastidores-manipulacao',
    title: 'Bastidores da manipulação',
    category: 'Bastidores',
    description:
      'Como a equipe recebe a receita, confere cada ativo e prepara a fórmula antes de liberar para você.',
    duration: 'Em produção',
    accent: 'green',
    icon: 'flask',
    poster: '/assets/media/vivi-hero.jpg',
    video: '',
  },
  {
    id: 'vivi-responde',
    title: 'Vivi responde',
    category: 'Vivi responde',
    description:
      'A representante da farmácia responde às dúvidas mais comuns sobre fórmulas, prazos e atendimento.',
    duration: 'Em produção',
    accent: 'coral',
    icon: 'chat',
  },
  {
    id: 'viver-melhor-idade',
    title: 'Projeto Viver de Melhor Idade',
    category: 'Comunidade',
    description:
      'Um olhar especial para a melhor idade, com informação, acolhimento e cuidado de perto.',
    duration: 'Em produção',
    accent: 'sand',
    icon: 'heart',
  },
  {
    id: 'rotina-morosil',
    title: 'Morosil, Cactinea e Metabody',
    category: 'Rotina',
    description:
      'A linha que aparece na rotina de quem acompanha a Vivi, apresentada com orientação farmacêutica.',
    duration: 'Em produção',
    accent: 'green',
    icon: 'leaf',
  },
  {
    id: 'enviar-receita',
    title: 'Como enviar sua receita',
    category: 'Vivi responde',
    description:
      'O passo a passo para fotografar a receita, enviar pelo WhatsApp e acompanhar o orçamento.',
    duration: 'Em produção',
    accent: 'coral',
    icon: 'document',
  },
  {
    id: 'cuidados-pele',
    title: 'Cuidados com a pele',
    category: 'Beleza',
    description:
      'Rotina simples de skincare e a importância da avaliação antes de escolher uma fórmula.',
    duration: 'Em produção',
    accent: 'sand',
    icon: 'drop',
  },
];

export const BLOG_CATEGORIES = [
  'Todos',
  'Saúde e bem-estar',
  'Curiosidades farmacêuticas',
  'Bastidores do laboratório',
  'Beleza e cuidados pessoais',
  'Novidades',
  'Vídeos e informações educativas',
];

export const BLOG_POSTS = [
  {
    slug: 'caminho-da-receita',
    title: 'O caminho da sua receita até a fórmula pronta',
    category: 'Bastidores do laboratório',
    excerpt:
      'Da conferência farmacêutica ao envase: entenda as etapas que garantem segurança e qualidade em uma fórmula manipulada.',
    date: '2026-12-01',
    readingTime: '4 min',
    image: '/assets/media/vivi-fundadora.jpg',
    imageAlt: 'Vivi, representante da Vivi Naturalis, em frente à farmácia',
    imagePosition: 'center 58%',
    paragraphs: [
      'Uma fórmula manipulada começa muito antes da pesagem. A receita chega, é lida com atenção e passa pela conferência da equipe farmacêutica. Nessa etapa, são verificados dados do paciente, ativos, doses, forma farmacêutica e possíveis incompatibilidades.',
      'Depois da conferência, a fórmula é organizada para manipulação. Cada ativo é identificado e pesado em ambiente controlado, com registro do lote. O processo é acompanhado por procedimentos internos de qualidade.',
      'Na etapa seguinte vêm o encapsulamento ou envase, a identificação e a conferência final. O rótulo recebe as informações da fórmula, lote e validade.',
      'Só então o pedido é liberado para retirada ou entrega. Se houver qualquer dúvida no caminho, a equipe fala com você antes de continuar — esse contato faz parte do cuidado.',
    ],
  },
  {
    slug: 'avaliacao-farmaceutica',
    title: 'Por que a avaliação farmacêutica vem antes do orçamento',
    category: 'Curiosidades farmacêuticas',
    excerpt:
      'Entender a prescrição é o primeiro passo para um orçamento correto. Veja o que a farmacêutica analisa antes de responder.',
    date: '2026-11-24',
    readingTime: '3 min',
    image: '/assets/products/pill-food-turbinado-com-siliciumax.webp',
    imageAlt: 'Cápsulas manipuladas pela Vivi Naturalis',
    imagePosition: 'center 34%',
    paragraphs: [
      'O orçamento de uma fórmula não é apenas multiplicar quantidade por preço. Antes de responder, a farmacêutica precisa entender o que foi prescrito, em qual forma farmacêutica e por quanto tempo.',
      'A avaliação também considera a disponibilidade dos ativos, o prazo de manipulação e a forma de apresentação. Isso evita surpresas e garante que o valor enviado corresponda exatamente ao que será produzido.',
      'Em alguns casos, a equipe pode precisar de uma informação complementar: a apresentação do ativo, a concentração ou a quantidade de cápsulas. Por isso, uma receita legível e completa acelera o atendimento.',
      'Nosso compromisso é responder com clareza. Você recebe o valor, o prazo e as opções de retirada ou entrega antes de decidir.',
    ],
  },
  {
    slug: 'enviar-receita-com-seguranca',
    title: 'Como enviar sua receita com segurança',
    category: 'Saúde e bem-estar',
    excerpt:
      'Fotografe, confira os dados e envie pelo canal certo. Um guia simples para agilizar seu orçamento sem expor informações desnecessárias.',
    date: '2026-11-18',
    readingTime: '3 min',
    image: '/assets/products/serum-pele-de-porcelana-ghk-cu.webp',
    imageAlt: 'Sérum Pele de Porcelana GHK-Cu da Vivi Naturalis',
    imagePosition: 'center 34%',
    paragraphs: [
      'Antes de fotografar a receita, apoie o papel em uma superfície plana e procure uma luz uniforme. Verifique se o nome, a data, a assinatura e todas as informações da fórmula estão legíveis.',
      'Envie apenas o que for necessário para o orçamento. Não compartilhe a receita em grupos ou redes sociais. O canal oficial da farmácia é o WhatsApp divulgado no perfil e no site.',
      'Inclua seu nome e um telefone para contato na mensagem. Se a receita for para outra pessoa, avise a equipe para que o atendimento seja direcionado corretamente.',
      'Depois do envio, a equipe confere a prescrição e responde com o valor e o prazo. Guarde a conversa até a entrega do pedido.',
    ],
  },
  {
    slug: 'projeto-viver-melhor-idade',
    title: 'Projeto Viver de Melhor Idade: cuidado que aproxima',
    category: 'Novidades',
    excerpt:
      'Conheça o projeto que a Vivi Naturalis leva para a comunidade de Unaí e o que ele representa no atendimento da farmácia.',
    date: '2026-11-10',
    readingTime: '2 min',
    image: '/assets/media/vivi-hero.jpg',
    imageAlt: 'Vivi em frente ao projeto Viver de Melhor Idade',
    imagePosition: 'center 60%',
    paragraphs: [
      'O Projeto Viver de Melhor Idade faz parte da comunicação da Vivi Naturalis com a comunidade de Unaí. A proposta é aproximar informação, acolhimento e cuidado de quem está na melhor idade.',
      'Na farmácia, esse olhar aparece no atendimento paciente, na explicação sobre o uso correto das fórmulas e no acompanhamento de cada pedido.',
      'Se você tem dúvidas sobre a sua receita ou quer entender melhor o processo de manipulação, fale com a equipe pelo WhatsApp. Estamos aqui para orientar.',
    ],
  },
];

export function instagramPostUrl(code) {
  return `https://www.instagram.com/p/${code}/`;
}

export function instagramEmbedUrl(code) {
  return `https://www.instagram.com/p/${code}/embed/`;
}
