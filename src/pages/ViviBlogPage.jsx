import React from 'react';
import { Button } from '@heroui/react';
import { Link } from '../components/Link.jsx';
import { navigate } from '../router.js';
import { brand, brandHelpers } from '../config/brand.js';
import { BLOG_POSTS } from '../data/viviContent.js';

function formatDate(iso) {
  try {
    return new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" />
    </svg>
  );
}

function ArticleLink({ post, lead = false }) {
  const Title = lead ? 'h2' : 'h3';
  return (
    <Link href={`/blog/${post.slug}`} className={`vivi-dica${lead ? ' vivi-dica--lead' : ''}`}>
      <div className={`vivi-dica__media${post.imageFit === 'contain' ? ' is-contain' : ''}`}>
        <img
          src={post.image}
          alt=""
          loading={lead ? 'eager' : 'lazy'}
          style={{ objectPosition: post.imagePosition || 'center' }}
        />
      </div>
      <div className="vivi-dica__text">
        <span className="vivi-dica__cat">{post.category}</span>
        <Title>{post.title}</Title>
        <p>{post.excerpt}</p>
        <span className="vivi-dica__meta">{post.readingTime} de leitura</span>
      </div>
    </Link>
  );
}

function ArticleView({ post }) {
  const related = BLOG_POSTS.filter((item) => item.slug !== post.slug).slice(0, 3);
  return (
    <article className="vivi-article">
      <Link href="/blog" className="vivi-article__back">
        ← Voltar para as dicas
      </Link>
      <span className="vivi-article__cat">{post.category}</span>
      <h1>{post.title}</h1>
      <div className="vivi-article__meta">
        <span>{formatDate(post.date)}</span>
        <span>{post.readingTime} de leitura</span>
        <span>Equipe Vivi Naturalis</span>
      </div>
      <img
        className={`vivi-article__cover${post.imageFit === 'contain' ? ' is-contain' : ''}`}
        src={post.image}
        alt={post.imageAlt || ''}
        style={{ objectPosition: post.imagePosition || 'center' }}
      />
      <div className="vivi-article__body">
        {post.paragraphs.map((paragraph) => (
          <p key={paragraph.slice(0, 40)}>{paragraph}</p>
        ))}
      </div>
      <div className="vivi-article__disclaimer">
        Conteúdo informativo. Não substitui a avaliação de um profissional habilitado nem a
        prescrição de medicamentos. Fale com a equipe da Vivi Naturalis pelo WhatsApp antes de
        iniciar qualquer tratamento.
      </div>

      {related.length ? (
        <section style={{ marginTop: '2.5rem' }} aria-labelledby="vivi-related-title">
          <h2 id="vivi-related-title" className="section-title" style={{ fontSize: '2rem' }}>
            Continue lendo
          </h2>
          <div className="vivi-dicas__list" style={{ marginTop: '1rem' }}>
            {related.map((item) => (
              <ArticleLink key={item.slug} post={item} />
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}

export function ViviBlogPage({ slug = '' }) {
  const post = slug ? BLOG_POSTS.find((item) => item.slug === slug) : null;
  if (slug && !post) {
    return (
      <section className="container" style={{ paddingBlock: '4rem' }}>
        <h1 className="section-title" style={{ fontSize: '2.4rem' }}>
          Artigo não encontrado
        </h1>
        <p style={{ color: 'var(--text-secondary)', margin: '0.75rem 0 1.5rem' }}>
          Este conteúdo saiu do ar ou o endereço está incorreto.
        </p>
        <Button variant="primary" onPress={() => navigate('/blog')}>
          Ver todos os artigos
        </Button>
      </section>
    );
  }

  if (post) {
    return (
      <div className="vivi-blog-page">
        <ArticleView post={post} />
      </div>
    );
  }

  const [lead, ...rest] = BLOG_POSTS;

  return (
    <div className="vivi-blog-page">
      <div className="container">
        <header className="vivi-dicas-head">
          <h1>Dicas da farmácia</h1>
          <p>Como uma fórmula é feita, como enviar sua receita e o que acontece por aqui em Unaí.</p>
        </header>

        <div className="vivi-dicas">
          <ArticleLink post={lead} lead />
          <div className="vivi-dicas__list">
            {rest.map((item) => (
              <ArticleLink key={item.slug} post={item} />
            ))}
          </div>
        </div>

        <section className="vivi-dicas-ask" aria-labelledby="vivi-dicas-ask-title">
          <div>
            <h2 id="vivi-dicas-ask-title">Ficou com alguma dúvida?</h2>
            <p>Pergunte para a equipe da farmácia pelo WhatsApp.</p>
          </div>
          <div className="vivi-dicas-ask__actions">
            <a
              href={brandHelpers.whatsappLink('Olá! Li as dicas no site e fiquei com uma dúvida.')}
              target="_blank"
              rel="noopener noreferrer"
              className="vivi-dicas-ask__wa"
            >
              Perguntar no WhatsApp
            </a>
            <a
              href={brand.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="vivi-dicas-ask__ig"
            >
              <InstagramIcon /> {brand.instagram}
            </a>
          </div>
        </section>

        <p className="vivi-dicas-aviso">
          Conteúdo informativo. Não substitui a avaliação de um profissional habilitado nem a
          prescrição de medicamentos.
        </p>
      </div>
    </div>
  );
}
