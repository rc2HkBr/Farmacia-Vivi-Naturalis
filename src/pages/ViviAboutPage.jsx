import React, { useEffect, useRef } from 'react';
import { Button } from '@heroui/react';
import { brand, brandHelpers } from '../config/brand.js';
import { navigate } from '../router.js';
import { PHARMACY_VIDEOS } from '../data/viviContent.js';

const INSTITUTIONAL_REEL = 'https://www.instagram.com/reel/DaSfh4FxsCM/';

const IconCheck = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 13 4 4L19 7" />
  </svg>
);

const IconFlask = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9.75 3.104v5.714a2.25 2.25 0 0 1-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 0 1 4.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0 1 12 15a9.065 9.065 0 0 0-6.23-.693L5 14.5m14.8.8 1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0 1 12 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5" />
  </svg>
);

const IconHeart = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" />
  </svg>
);

const IconUsers = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const IconSpark = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3v3M12 18v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M3 12h3M18 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
    <circle cx="12" cy="12" r="3.5" />
  </svg>
);

const aboutFilms = [
  {
    id: 'processo-vivi',
    title: 'Como as fórmulas ganham forma',
    text: 'A Dra. Viviane explica o processo e mostra como a equipe prepara as fórmulas no laboratório.',
    video: '/assets/video/como-produzimos.mp4',
    poster: '/assets/video/como-produzimos.webp',
    duration: '55 s',
  },
  ...PHARMACY_VIDEOS,
];

function FilmPlayer({ film, autoPlay = false }) {
  const videoRef = useRef(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!autoPlay || !video || typeof IntersectionObserver === 'undefined') return undefined;
    // toca sem som e só enquanto o vídeo aparece na tela
    video.muted = true;
    let pausedByUs = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (pausedByUs) video.play?.().catch(() => {});
          pausedByUs = false;
        } else if (!video.paused) {
          pausedByUs = true;
          video.pause();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [autoPlay]);

  return (
    <video
      ref={videoRef}
      controls
      playsInline
      muted={autoPlay}
      data-autoplay={autoPlay ? 'true' : undefined}
      preload={autoPlay ? 'metadata' : 'none'}
      poster={film.poster}
      aria-label={film.title}
    >
      {film.webm && <source src={film.webm} type="video/webm" />}
      <source src={film.video} type="video/mp4" />
    </video>
  );
}

function PharmacyVideos() {
  const sectionRef = useRef(null);

  useEffect(() => {
    const goToVideos = () => {
      if (window.location.hash !== '#videos') return;
      requestAnimationFrame(() => sectionRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' }));
    };
    goToVideos();
    window.addEventListener('store:routechange', goToVideos);
    window.addEventListener('hashchange', goToVideos);
    return () => {
      window.removeEventListener('store:routechange', goToVideos);
      window.removeEventListener('hashchange', goToVideos);
    };
  }, []);

  return (
    <section
      id="videos"
      ref={sectionRef}
      className="container vivi-about-videos"
      aria-labelledby="vivi-about-videos-title"
    >
      <div className="vivi-about-videos__head">
        <div>
          <h2 className="section-title" id="vivi-about-videos-title">
            Por dentro da Vivi Naturalis
          </h2>
          <p>Conheça a equipe e veja o que acontece na bancada do laboratório.</p>
        </div>
        <a className="btn btn-outline" href={brand.instagramUrl} target="_blank" rel="noopener noreferrer">
          Mais no Instagram
        </a>
      </div>
      <div className="vivi-film-gallery" onPlayCapture={(event) => {
        // o autoplay (sem som) não pausa os outros; só um play feito pela pessoa pausa
        if (event.target.dataset.autoplay) return;
        for (const player of event.currentTarget.querySelectorAll('video')) {
          if (player !== event.target) player.pause();
        }
      }}>
        <div className="vivi-film-gallery__features">
          {aboutFilms.slice(0, 2).map((film) => (
            <article key={film.id} className={`vivi-film-gallery__feature vivi-film-gallery__feature--${film.id === 'processo-vivi' ? 'lab' : 'profile'}`}>
              <FilmPlayer film={film} autoPlay />
              <div className="vivi-film-gallery__caption">
                <span>{film.id === 'processo-vivi' ? 'No laboratório' : 'Com a farmacêutica'} · {film.duration}</span>
                <h3>{film.title}</h3>
                <p>{film.text}</p>
                {film.id === 'processo-vivi' && (
                  <>
                    <ol className="vivi-film-gallery__steps">
                      <li>Pesagem</li>
                      <li>Preparo</li>
                      <li>Envase</li>
                      <li>Encapsulamento</li>
                    </ol>
                    <a className="vivi-film-gallery__anvisa" href="https://www.gov.br/anvisa/pt-br/sistemas/consulta-de-drogarias-e-farmacias" target="_blank" rel="noopener noreferrer">
                      <IconCheck /> Consulta oficial da Anvisa <span aria-hidden="true">↗</span>
                    </a>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
        <details className="vivi-film-gallery__more" onToggle={(event) => {
          if (!event.currentTarget.open) {
            for (const player of event.currentTarget.querySelectorAll('video')) player.pause();
          }
        }}>
          <summary>Mais vídeos da Vivi</summary>
          <ul>
            {aboutFilms.slice(2).map((film) => (
              <li key={film.id}>
                <FilmPlayer film={film} />
                <h3>{film.title}</h3>
                <p>{film.duration}</p>
              </li>
            ))}
          </ul>
          <a href={INSTITUTIONAL_REEL} target="_blank" rel="noopener noreferrer">
            Ver o institucional no Instagram ↗
          </a>
        </details>
      </div>
    </section>
  );
}

export function ViviAboutPage() {
  const whatsappHref = brandHelpers.whatsappLink(
    'Olá! Vim pelo site da Vivi Naturalis e queria falar com a equipe.'
  );

  return (
    <div className="vivi-about page-reveal">
      <section className="vivi-about-hero" aria-labelledby="vivi-about-title">
        <div className="container vivi-about-hero__inner">
          <div className="vivi-about-hero__copy">
            <span className="eyebrow">Sobre a {brand.name}</span>
            <h1 id="vivi-about-title">
              Farmácia de manipulação com <em>cuidado de perto.</em>
            </h1>
            <p>
              Em Unaí-MG, fórmulas personalizadas, atendimento farmacêutico e um jeito de cuidar
              que começa na conversa e continua até a entrega.
            </p>
            <div className="vivi-about-hero__actions">
              <Button
                variant="primary"
                size="lg"
                className="font-semibold"
                onPress={() => navigate('/enviar-receita')}
              >
                Enviar minha receita
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="font-semibold"
                onPress={() => navigate('/catalogo')}
              >
                Ver catálogo
              </Button>
            </div>
            <ul className="vivi-about-stats" aria-label="Destaques da farmácia">
              <li>
                <strong>Unaí-MG</strong>
                <span>atendimento local</span>
              </li>
              <li>
                <strong>{brand.instagramFollowers}</strong>
                <span>seguidores no Instagram</span>
              </li>
              <li>
                <strong>100%</strong>
                <span>conferência farmacêutica</span>
              </li>
              <li>
                <strong>Pix e cartão</strong>
                <span>pagamento facilitado</span>
              </li>
            </ul>
          </div>

          <div className="vivi-about-hero__visual" aria-hidden="true">
            <div className="vivi-about-hero__photo">
              <img
                src="/assets/media/fabricacao-cartelas.jpg"
                alt=""
                width="600"
                height="635"
                loading="eager"
              />
            </div>
            <div className="vivi-about-hero__product">
              <img src="/assets/products/pill-food-turbinado-com-siliciumax.webp" alt="" width="360" height="450" />
            </div>
            <span className="vivi-about-hero__seal">
              <IconHeart /> Manipulação própria
            </span>
          </div>
        </div>
      </section>

      <PharmacyVideos />

      <section className="container vivi-about-story" aria-labelledby="vivi-about-story-title">
        <div className="vivi-about-story__copy">
          <span className="eyebrow">Nossa essência</span>
          <h2 id="vivi-about-story-title">
            Cuidado que começa na fórmula e termina no seu dia.
          </h2>
          <p>
            A Vivi Naturalis nasceu para cuidar de perto: cada fórmula é preparada com atenção,
            cada receita é conferida pela equipe farmacêutica e cada cliente recebe orientação de
            verdade, sem pressa.
          </p>
          <p>
            Somos uma equipe de farmacêuticas que cuida da saúde da mulher, da pele, do cabelo, do
            emagrecimento e do bem-estar — sempre com fórmula individualizada e conversa de verdade.
          </p>
          <p>
            Qualidade e confiança do primeiro contato à entrega. É esse cuidado que construiu uma
            comunidade de mais de 18 mil pessoas acompanhando a farmácia todos os dias.
          </p>
          <ul className="vivi-about-story__list">
            <li><IconCheck /> Fórmulas personalizadas sob prescrição</li>
            <li><IconCheck /> Manipulação própria com lote e validade</li>
            <li><IconCheck /> Conferência e orientação farmacêutica</li>
          </ul>
        </div>

        <div className="vivi-about-story__visual">
          <div className="vivi-about-story__card">
            <img
              src="/assets/products/serum-pele-de-porcelana-ghk-cu.webp"
              alt="Sérum Pele de Porcelana GHK-Cu da Vivi Naturalis"
              width="600"
              height="750"
              loading="lazy"
            />
          </div>
          <div className="vivi-about-story__quote">
            <IconSpark />
            <p>“Cada fórmula é preparada com atenção e conferida antes de chegar até você.”</p>
          </div>
          <span className="vivi-about-story__badge">Unaí-MG</span>
        </div>
      </section>

      <section className="vivi-about-values" aria-labelledby="vivi-about-values-title">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Como cuidamos</span>
              <h2 className="section-title" id="vivi-about-values-title">
                Três compromissos em cada pedido.
              </h2>
            </div>
          </div>
          <div className="vivi-about-values__grid">
            <article>
              <span className="vivi-about-values__icon"><IconFlask /></span>
              <h3>Manipulação própria</h3>
              <p>Fórmulas preparadas na farmácia, com lote, validade e controle de qualidade.</p>
            </article>
            <article>
              <span className="vivi-about-values__icon"><IconCheck /></span>
              <h3>Conferência farmacêutica</h3>
              <p>Receita, dose e compatibilidade revisadas antes de manipular.</p>
            </article>
            <article>
              <span className="vivi-about-values__icon"><IconUsers /></span>
              <h3>Atendimento próximo</h3>
              <p>Você fala com a equipe pelo WhatsApp e acompanha o pedido do orçamento à entrega.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="container vivi-about-community" aria-labelledby="vivi-about-community-title">
        <div className="vivi-about-community__media">
          <img
            src="/assets/media/vivi-fundadora.jpg"
            alt="Dra. Viviane em frente à sede do Projeto Viver de Melhor Idade"
            width="360"
            height="640"
            loading="lazy"
          />
          <span className="vivi-about-community__tag">Comunidade</span>
        </div>
        <div className="vivi-about-community__copy">
          <span className="eyebrow">Projeto Viver de Melhor Idade</span>
          <h2 id="vivi-about-community-title">
            Cuidado que também acontece fora da farmácia.
          </h2>
          <p>
            Informação, acolhimento e atenção para quem está na melhor idade. O projeto aproxima a
            farmácia da comunidade de Unaí e leva o cuidado para além do balcão.
          </p>
          <p>
            A farmácia também recebeu uma Moção de Congratulação da Câmara de Unaí e apoia projetos
            comunitários de exercício e bem-estar.
          </p>
          <Button
            variant="outline"
            className="font-semibold"
            onPress={() => navigate('/blog/projeto-viver-melhor-idade')}
          >
            Ler a matéria
          </Button>
        </div>
      </section>


      <section className="vivi-about-cta">
        <div className="container vivi-about-cta__inner">
          <div>
            <span className="eyebrow">Vamos cuidar de você</span>
            <h2>Tem uma receita? A gente cuida.</h2>
            <p>
              Envie a receita pelo site ou WhatsApp. A equipe confere, monta o orçamento e responde
              em até 1 dia útil. Você só paga depois de aprovar.
            </p>
          </div>
          <div className="vivi-about-cta__actions">
            <Button
              variant="primary"
              size="lg"
              className="font-semibold"
              onPress={() => navigate('/enviar-receita')}
            >
              Enviar minha receita
            </Button>
            <a
              className="btn btn-outline"
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              Falar no WhatsApp
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
