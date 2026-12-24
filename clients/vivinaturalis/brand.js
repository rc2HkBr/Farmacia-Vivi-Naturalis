/**
 * Vivi Naturalis — Farmácia de Manipulação (Unaí-MG).
 *
 * Identidade extraída do perfil público @vivinaturalis_unai:
 * verde profundo, coral, creme, marca em caligrafia e coração.
 * Dados legais, endereço, horário e produtos ainda não confirmados estão
 * marcados como pendentes e não são exibidos no site quando são placeholders.
 */
export default {
  slug: 'vivinaturalis',

  // Identidade
  name: 'Vivi Naturalis',
  shortName: 'Vivi Naturalis',
  wordmark: 'VIVI NATURALIS',
  legalName: 'Vivi Naturalis (razão social a confirmar)', // TODO cliente
  cnpj: '44.609.392/0001-66',
  segment: 'Farmácia de manipulação',
  foundedYear: null,

  // Web
  domain: 'vivinaturalisunai.com',
  baseUrl: 'https://www.vivinaturalisunai.com',
  email: 'contato@vivinaturalis.com.br' /* TODO confirmar */,
  emailConfirmed: false,
  emailFrom: 'Vivi Naturalis <pedidos@vivinaturalis.com.br>' /* TODO confirmar */,
  instagram: '@vivinaturalis_unai',
  instagramUrl: 'https://www.instagram.com/vivinaturalis_unai/',
  instagramFollowers: '18,4 mil',
  instagramPosts: '590',

  // Contato público (link da bio do Instagram)
  whatsapp: '5538999678072',
  phones: ['(38) 99967-8072'],

  // Endereço e área de entrega local
  address: {
    street: 'Rua Calixto Martins de Melo',
    number: '148',
    district: 'Centro',
    city: 'Unaí',
    uf: 'MG',
    cep: '', // não confirmado no perfil público
    reference: 'em frente à Sorveteria Moranguinhos',
  },
  localDelivery: { cepStart: '38610000', cepEnd: '38629999' },
  shipping: {
    localOnly: true,
    label: 'Entrega em Unaí-MG',
    note: 'Entregamos em Unaí-MG. Para outras cidades, fale com a equipe pelo WhatsApp.',
  },
  hours: {
    full: 'Atendimento pelo WhatsApp',
    short: 'Atendimento pelo WhatsApp',
    schema: [],
  },

  // Responsável técnica
  pharmacist: { name: 'Dra. Viviane S. Loiola', crf: 'CRF-MG 20738' },

  // Navegação principal
  nav: [
    { href: '/catalogo', label: 'Manipulação' },
    { href: '/tv', label: 'Vivi TV' },
    { href: '/blog', label: 'Universo' },
    { href: '/sobre', label: 'Sobre' },
    { href: '/enviar-receita', label: 'Enviar Receita' },
  ],
  menuCategories: [
    { href: '/catalogo', label: 'Todo o catálogo' },
    { href: '/categoria/manipulacao', label: 'Manipulação & Fórmulas' },
    { href: '/categoria/emagrecimento', label: 'Emagrecimento & Metabolismo' },
    { href: '/categoria/dermocosmeticos', label: 'Beleza & Skincare' },
    { href: '/categoria/queda-capilar', label: 'Saúde Capilar' },
    { href: '/categoria/imunidade-vitaminas', label: 'Imunidade & Vitaminas' },
    { href: '/categoria/suplementos', label: 'Suplementos' },
    { href: '/categoria/viver-de-melhor-idade', label: 'Viver de Melhor Idade' },
    { href: '/categoria/sono-ansiedade', label: 'Sono & Bem-estar' },
    { href: '/categoria/chas-ervas', label: 'Chás & Ervas' },
    { href: '/categoria/mel-propolis', label: 'Mel & Própolis' },
    { href: '/categoria/oleos-aromas', label: 'Óleos & Aromas' },
    { href: '/categoria/higiene-banho', label: 'Higiene & Banho' },
    { href: '/enviar-receita', label: 'Enviar receita para orçamento' },
  ],

  // Textos de marketing
  copy: {
    tagline: 'A farmácia de manipulação queridinha de Unaí.',
    announcement:
      'Manipulação com cuidado farmacêutico • Envie sua receita pelo WhatsApp • Unaí-MG',
    heroTitle: { lead: 'Cuidado sob medida', emphasis: 'para o seu objetivo.' },
    kicker: 'Vivi Naturalis · Farmácia de manipulação · Unaí-MG',
    heroIntro:
      'Compre suplementos de pronta entrega ou envie sua receita. A equipe farmacêutica confere, monta o orçamento e responde no WhatsApp em até 1 dia útil — você só paga depois de aprovar.',
    heroMedia: {
      video: '/assets/video/hero-vivi.mp4',
      webm: '/assets/video/hero-vivi.webm',
      poster: '/assets/video/hero-vivi.jpg',
      image: '/assets/media/vivi-hero.jpg',
      caption: 'Filme institucional Vivi Naturalis',
    },
    tvMedia: {
      film: '/assets/video/tv-vivi.mp4',
      webm: '/assets/video/tv-vivi.webm',
      poster: '/assets/video/tv-vivi.jpg',
      mobileFilm: '/assets/video/hero-vivi.mp4',
      mobileWebm: '/assets/video/hero-vivi.webm',
      mobilePoster: '/assets/video/hero-vivi.jpg',
    },
    metaTitle: 'Vivi Naturalis — Farmácia de Manipulação em Unaí-MG',
    metaDescription:
      'Vivi Naturalis, farmácia de manipulação em Unaí-MG. Fórmulas personalizadas, atendimento farmacêutico e a qualidade que você merece. Envie sua receita pelo WhatsApp.',
    ogTitle: 'Vivi Naturalis — manipulação com cuidado em Unaí',
    ogDescription:
      'A farmácia de manipulação queridinha de Unaí. Fórmulas personalizadas, atendimento farmacêutico e cuidado de verdade.',
    footerBlurb:
      'Farmácia de manipulação em Unaí-MG. Fórmulas personalizadas e atendimento farmacêutico próximo.',
    footerAddress: 'Rua Calixto Martins de Melo, 148, Centro, em frente à Sorveteria Moranguinhos — Unaí-MG',
    pickupNote: 'retirada na farmácia, na Rua Calixto Martins de Melo, 148, em Unaí-MG',
    pickupLabel: 'Retirada na farmácia, na Rua Calixto Martins de Melo, 148',
    pickupAddress: 'Vivi Naturalis — Rua Calixto Martins de Melo, 148, Centro, em frente à Sorveteria Moranguinhos, Unaí-MG',
    stockBadge: 'Feito em Unaí',
    story: {
      eyebrow: 'Nossa essência',
      title: 'A farmácia de manipulação queridinha de Unaí.',
      paragraphs: [
        'A Vivi Naturalis nasceu para cuidar de perto: cada fórmula é preparada com atenção, cada receita é conferida pela equipe farmacêutica e cada cliente recebe orientação de verdade, sem pressa.',
        'Somos uma equipe de farmacêuticas que cuida da saúde da mulher, da pele, do cabelo, do emagrecimento e do bem-estar — sempre com fórmula individualizada e conversa de verdade.',
        'Qualidade e confiança que você merece — do primeiro contato à entrega. É esse cuidado que construiu uma comunidade de mais de 18 mil pessoas acompanhando a farmácia todos os dias no Instagram.',
      ],
      facts: [
        { value: 'Unaí-MG', label: 'atendimento local' },
        { value: 'Manipulação', label: 'fórmulas personalizadas' },
        { value: 'Farmacêutico', label: 'conferência e orientação' },
      ],
      image: '/assets/media/vivi-fundadora.jpg',
      imageAlt: 'Vivi, representante da Vivi Naturalis, em frente à farmácia',
      badge: 'Vivi Naturalis',
      cta: { label: 'Falar com a equipe', whatsapp: true },
    },
    aboutHero: {
      title: 'A farmácia de manipulação queridinha de Unaí.',
      text: 'Conheça a história, o cuidado e as pessoas por trás da Vivi Naturalis — uma farmácia feita de atendimento próximo e fórmulas preparadas com atenção.',
    },
    heroSubtitle:
      'Manipulação, suplementos e cuidado farmacêutico em Unaí-MG. Envie sua receita ou fale com a equipe.',
    welcomeCoupon: 'PRIMEIRAVIVI',
    localCoupon: 'UNAI5',
    testimonials: [],
    featured: {
      eyebrow: 'Destaques da Vivi',
      title: 'O que a nossa comunidade está vendo',
      text: 'Conteúdos e produtos que fazem parte da rotina de quem acompanha a Vivi Naturalis.',
      items: [
        {
          name: 'Morosil',
          tag: 'Metabolismo',
          text: 'Extrato da laranja Moro, apresentado pela Vivi nos conteúdos da farmácia.',
          image: '/assets/products/morosil-card.webp',
        },
        {
          name: 'Cactinea',
          tag: 'Rotina',
          text: 'Ativo vegetal que aparece na linha de cuidado da Vivi Naturalis.',
          image: '/assets/products/cactinea-card.webp',
        },
        {
          name: 'Metabody',
          tag: 'Metabolismo',
          text: 'Fórmula de apoio à rotina metabólica, sob orientação farmacêutica.',
          image: '/assets/products/metabody-card.webp',
        },
        {
          name: 'Shake Morosil',
          tag: 'Suplemento',
          text: 'Praticidade para a rotina, com a assinatura Vivi Naturalis.',
          image: '/assets/products/shake-morosil-card.webp',
        },
      ],
      cta: { label: 'Ver catálogo', href: '/catalogo' },
    },
    // Vídeo editado dos bastidores (reel da manipulação das gomas de colágeno)
    processVideo: {
      src: '/assets/video/fabricacao-gomas.mp4',
      poster: '/assets/video/fabricacao-gomas.jpg',
      label: 'Bastidores: manipulação das gomas de colágeno na Vivi Naturalis',
      badge: 'Bastidores da manipulação',
      eyebrow: 'Feito na nossa farmácia',
      title: 'Veja como a sua fórmula é feita.',
      text: 'Do preparo à selagem, cada fórmula é manipulada aqui em Unaí pela nossa equipe farmacêutica, com conferência em cada etapa. É esse cuidado que vai para a sua rotina.',
    },
    // Imagens 3D das embalagens no card "Fórmula personalizada" (abas Creme e Gel).
    formulaVisuals: {
      creme: '/assets/formula/creme.webp',
      gel: '/assets/formula/gel.webp',
    },
    // Mesmas embalagens em 3D girável (arrastar / tocar) no card da fórmula.
    formula3d: {
      capsula: {
        kind: 'capsule',
        name: 'Cápsula manipulada',
        cap: '#2fae5a',
        body: '#f4f2ee',
        powder: '#f3ead8',
        backdrop: '#cfe8d6',
        glow: '#f1faf3',
        rim: '#2fae5a',
      },
      creme: {
        kind: 'cream',
        fill: 'cream',
        backdrop: '#f3d6c8',
        glow: '#fff6ef',
        rim: '#E87363',
        name: 'Creme manipulado',
        labelName: 'Creme',
        subtitle: 'Fórmula personalizada',
        size: '50 g',
        claims: ['Sob prescrição', 'Manipulado', 'Unaí-MG'],
        cap: '#9fd8c7',
        label: { bg: '#fbf8f1', ink: '#1f3a2e', accent: '#E87363' },
      },
      gel: {
        kind: 'cream',
        fill: 'gel',
        backdrop: '#bcd8f2',
        glow: '#f2f8ff',
        rim: '#3f8fd8',
        name: 'Gel manipulado',
        labelName: 'Gel',
        subtitle: 'Fórmula personalizada',
        size: '50 g',
        claims: ['Sob prescrição', 'Manipulado', 'Unaí-MG'],
        cap: '#9fd8c7',
        label: { bg: '#fbf8f1', ink: '#1f3a2e', accent: '#E87363' },
      },
    },
    // Mostruário 3D do hero (Three.js): embalagens modeladas por código, com
    // rótulo de cada produto. kind: 'tub' (pote boca larga) ou 'dropper' (conta-gotas).
    showcase3d: [
      {
        slug: 'shake-morosil',
        name: 'Shake Morosil',
        backdrop: '#f3d6c8',
        glow: '#fff6ef',
        short: 'Shake Morosil',
        badge: 'Mais vendido',
        kind: 'tub',
        body: '#f8f7f3',
        cap: '#f8f7f3',
        label: { bg: '#fbf8f1', ink: '#1f3a2e', accent: '#E87363' },
        labelName: 'Shake Morosil',
        subtitle: 'Suplemento alimentar em pó',
        size: '400 g',
        claims: ['Saciedade', 'Colágeno', 'Praticidade'],
        composition: 'Morosil (extrato de laranja Moro), CactiX, colágeno em peptídeos, Metaboly e picolinato de cromo.',
        usage: 'Preparar conforme orientação da equipe farmacêutica da Vivi.',
      },
      {
        slug: 'progo',
        backdrop: '#f0a65e',
        glow: '#ffe2c2',
        name: 'ProGo',
        short: 'ProGo',
        badge: 'Lançamento',
        kind: 'tub',
        body: '#151515',
        cap: '#151515',
        bodyFinish: { gloss: 0.9, rough: 0.22 },
        capFinish: { gloss: 0.8, rough: 0.28 },
        label: { bg: '#161616', ink: '#f4f1ea', muted: 'rgba(244,241,234,0.62)', accent: '#F28C28', pillInk: '#1a0e02' },
        labelName: 'PROGO',
        subtitle: 'Peptídeos bioativos',
        claims: ['Saciedade', 'Apetite', 'Energia'],
        composition: 'Peptídeos bioativos (vias relacionadas a GIP, GLP-1 e DPP-4).',
        usage: 'Usar conforme orientação da equipe da Vivi, dentro de uma rotina acompanhada.',
      },
      {
        slug: 'creatina-clonapure',
        backdrop: '#9fcfac',
        glow: '#e9f7ec',
        name: 'Creatina Clonapure®',
        short: 'Clonapure',
        badge: 'Novidade',
        kind: 'tub',
        body: '#0f1813',
        cap: '#0f1813',
        bodyFinish: { gloss: 0.85, rough: 0.24 },
        label: { bg: '#111a15', ink: '#eef3ef', muted: 'rgba(238,243,239,0.6)', accent: '#7BC47F', pillInk: '#0e2a1d' },
        labelName: 'CLONAPURE',
        subtitle: 'Creatina · dose única de 1,8 g',
        claims: ['Treino', 'Dose única', 'Energia'],
        composition: 'Creatina Clonapure®.',
        usage: '1,8 g por dia, em dose única, ou conforme orientação farmacêutica.',
      },
      {
        slug: 'serum-ghk-cu',
        backdrop: '#bcd8f2',
        glow: '#f2f8ff',
        name: 'Sérum GHK-Cu',
        short: 'GHK-Cu',
        badge: 'Skincare',
        kind: 'dropper',
        glass: '#eaf3ff',
        liquid: '#3f8fd8',
        collar: '#f3f3f1',
        bulb: '#f3f3f1',
        label: { bg: '#ffffff', ink: '#1d3557', muted: 'rgba(29,53,87,0.6)', accent: '#3f8fd8' },
        labelName: 'GHK-Cu',
        subtitle: 'Sérum com peptídeo de cobre',
        size: '30 ml',
        claims: ['Firmeza', 'Elasticidade', 'Renovação'],
      },
      {
        slug: 'serum-veneno-de-cobra',
        backdrop: '#e8c98f',
        glow: '#fff4dc',
        name: 'Sérum Veneno de Cobra',
        short: 'Veneno de cobra',
        badge: 'Skincare',
        kind: 'dropper',
        glass: '#c98a3a',
        glassDepth: 2.2,
        liquid: '#e0b04f',
        collar: '#d8b56a',
        collarMetal: true,
        bulb: '#1c1c1c',
        label: { bg: '#fbf8f1', ink: '#2b2118', muted: 'rgba(43,33,24,0.6)', accent: '#b8892f' },
        labelName: 'Veneno de Cobra',
        subtitle: 'Sérum SYN®-AKE',
        size: '30 ml',
        claims: ['Linhas de expressão', 'Pele lisa', 'Viço'],
      },
    ],
    // Assuntos extras do WhatsApp do site (widget de triagem), com perguntas rápidas
    // para o cliente chegar mais preparado à equipe da Vivi.
    triageTopics: [
      {
        id: 'saude-mulher',
        label: 'Saúde da mulher',
        hint: 'Menopausa, libido e bem-estar',
        intro: 'Responda rapidinho: assim a farmacêutica já chega na conversa sabendo como te ajudar. 💚',
        questions: [
          {
            id: 'objetivo',
            label: 'O que você quer cuidar?',
            options: ['Libido / desejo', 'Ressecamento ou desconforto', 'Calorões e sono', 'Humor e cansaço', 'Outro'],
          },
          {
            id: 'fase',
            label: 'Em que fase você está?',
            options: ['Antes da menopausa', 'Na menopausa', 'Depois da menopausa', 'Não sei'],
          },
          {
            id: 'reposicao',
            label: 'Faz reposição hormonal?',
            options: ['Sim', 'Não', 'Não sei'],
          },
        ],
      },
    ],
    // Anúncios em destaque na home (carrossel logo abaixo do hero). Remova para ocultar.
    // Textos tirados das legendas do Instagram da Vivi (@vivinaturalis_unai).
    promos: [
      {
        eyebrow: 'Carro-chefe da Vivi',
        productSlug: 'shake-morosil',
        title: 'Shake Morosil',
        emphasis: 'seu aliado na composição corporal.',
        text:
          'Morosil, CactiX, colágeno em peptídeos, Metaboly e picolinato de cromo em um shake prático para o dia a dia. Ativos que podem contribuir para a saciedade e o controle da vontade de comer.',
        bullets: ['Saciedade', 'Controle da vontade de comer', 'Colágeno em peptídeos'],
        video: '/assets/promo/morosil.mp4',
        poster: '/assets/promo/morosil-poster.jpg',
        imageAlt: 'Cliente preparando o Shake Morosil da Vivi Naturalis',
        badge: 'Mais pedido',
        ctaLabel: 'Conhecer o Shake Morosil',
        secondaryLabel: 'Ver fórmulas',
        secondaryHref: '/catalogo',
        disclaimer: 'Não é fórmula milagrosa: é estratégia com constância.',
        duration: 12000,
      },
      {
        eyebrow: 'Novidade',
        productSlug: 'progo',
        title: 'ProGo',
        emphasis: 'mais controle ao longo do dia.',
        text:
          'Suplemento com peptídeos bioativos que atua em mecanismos ligados à saciedade, ao controle do apetite e ao metabolismo, incluindo vias relacionadas a GIP, GLP-1 e DPP-4.',
        bullets: ['Saciedade', 'Controle do apetite', 'Energia e disposição'],
        video: '/assets/promo/progo-reel.mp4',
        poster: '/assets/promo/progo-reel-poster.jpg',
        imageAlt: 'Mulher apresentando o pote do ProGo',
        badge: 'Lançamento',
        ctaLabel: 'Conhecer o ProGo',
        disclaimer: 'Apoio dentro de uma rotina de emagrecimento organizada e acompanhada.',
        background: '#141414',
        accent: '#F28C28',
        accentInk: '#1A0E02',
        duration: 12000,
      },
      {
        eyebrow: 'Sua creatina é',
        productSlug: 'creatina-clonapure',
        title: 'Clonapure®',
        emphasis: 'energia desde a primeira dose.',
        text: 'São só 1,8 g por dia, em dose única, fácil de encaixar na rotina de treino.',
        bullets: ['1,8 g por dia', 'Dose única', 'Prática'],
        image: '/assets/promo/clonapure.jpg',
        aspect: '4 / 5', // arte do post em 4:5: sem cortar o texto
        imageAlt: 'Pote da creatina Clonapure da Vivi Naturalis',
        ctaLabel: 'Conhecer a Clonapure',
        background: '#0F2A22',
      },
      {
        eyebrow: 'Skincare com peptídeos',
        productSlug: 'serum-ghk-cu',
        title: 'GHK-Cu e “veneno de cobra”',
        emphasis: 'pele mais firme, viçosa e renovada.',
        text:
          'O GHK-Cu trabalha firmeza, elasticidade e renovação. O SYN®-AKE é um peptídeo sintético inspirado no veneno da serpente, usado para suavizar a aparência das linhas de expressão.',
        bullets: ['Firmeza', 'Elasticidade', 'Linhas de expressão'],
        image: '/assets/promo/ghk-cu.jpg',
        aspect: '4 / 5', // arte do post em 4:5: sem cortar o texto
        imageAlt: 'Farmacêutica segurando o sérum de GHK-Cu',
        ctaLabel: 'Conhecer o sérum GHK-Cu',
        secondaryLabel: 'Ver o veneno de cobra',
        secondaryHref: '/produto/serum-veneno-de-cobra',
      },
      {
        eyebrow: 'Saúde da mulher',
        triageTopic: 'saude-mulher',
        title: 'Libido na menopausa',
        emphasis: 'não é “coisa da sua cabeça”.',
        text:
          'As mudanças hormonais dessa fase podem afetar o desejo, a lubrificação e o conforto. Na Vivi, o cuidado é individualizado, respeitando as necessidades de cada mulher.',
        bullets: ['Cuidado individualizado', 'Bem-estar', 'Conversa sem tabu'],
        video: '/assets/promo/menopausa.mp4',
        poster: '/assets/promo/menopausa-poster.jpg',
        imageAlt: 'Farmacêutica da Vivi falando sobre libido na menopausa',
        ctaLabel: 'Conversar com a farmacêutica',
        background: '#3B2A20',
        accent: '#E9B98A',
        accentInk: '#2A170B',
        duration: 12000,
      },
    ],
    qualityDelivery: {
      eyebrow: 'Cuidado em cada etapa',
      title: 'Da conferência da receita à sua casa.',
      text: 'Cada fórmula passa pela conferência farmacêutica e é identificada com lote e validade antes de chegar até você.',
      items: [
        {
          title: 'Conferência farmacêutica',
          text: 'Receita, dose e compatibilidade são revisadas antes da manipulação.',
        },
        {
          title: 'Manipulação própria',
          text: 'Fórmulas preparadas com registro de lote e validade.',
        },
        {
          title: 'Atendimento próximo',
          text: 'A equipe acompanha o pedido e responde pelo WhatsApp.',
        },
      ],
      cta: { label: 'Enviar receita', href: '/enviar-receita' },
      delivery: {
        eyebrow: 'Entrega',
        title: 'Como você recebe',
        options: [
          {
            title: 'Entrega em Unaí',
            text: 'Combine o recebimento com a equipe pelo WhatsApp.',
          },
          {
            title: 'Retirada na farmácia',
            text: 'Endereço confirmado no orçamento.',
          },
        ],
        note: 'Entregamos em Unaí-MG. Frete e prazo são confirmados no orçamento, antes de você pagar.',
      },
    },
  },

  // Cores extraídas do logo e do perfil oficial
  colors: {
    ink: '#1B4D3A',
    inkHover: '#143B2C',
    electric: '#E87363',
    electricInk: '#2A1511',
    electricDark: '#D45A4C',
    brand: '#2F6B52',
    background: '#FBF8F2',
  },
};
