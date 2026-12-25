import React, { useMemo, useState } from 'react';
import { Button } from '@heroui/react';
import { Link } from '../components/Link.jsx';
import { navigate } from '../router.js';
import { brand } from '../config/brand.js';
import { BLOG_CATEGORIES, BLOG_POSTS } from '../data/viviContent.js';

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

function ArticleCard({ post, featured = false }) {
  return (
    <Link
      href={`/blog/${post.slug}`}
      className={`vivi-blog-card${featured ? ' vivi-blog-card--featured' : ''}`}
    >
      <div className="vivi-blog-card__media">
        <img
          src={post.image}
          alt={post.imageAlt || ''}
          loading="lazy"
          style={{ objectPosition: post.imagePosition || 'center' }}
        />
      </div>
      <div className="vivi-blog-card__body">
        <span className="vivi-blog-card__cat">{post.category}</span>
        <h3 style={featured ? { fontSize: '1.7rem' } : undefined}>{post.title}</h3>
        <p>{post.excerpt}</p>
        <span className="vivi-blog-card__meta">
          {formatDate(post.date)} · {post.readingTime}
        </span>
      </div>
    </Link>
  );
}

function ArticleView({ post }) {
  const related = BLOG_POSTS.filter((item) => item.slug !== post.slug).slice(0, 2);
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
        className="vivi-article__cover"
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
          <div className="vivi-blog-list" style={{ marginTop: '1rem' }}>
            {related.map((item) => (
              <ArticleCard key={item.slug} post={item} />
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}

export function ViviBlogPage({ slug = '' }) {
  const [category, setCategory] = useState('Todos');
  const post = slug ? BLOG_POSTS.find((item) => item.slug === slug) : null;

  const filtered = useMemo(() => {
    if (category === 'Todos') return BLOG_POSTS;
    return BLOG_POSTS.filter((item) => item.category === category);
  }, [category]);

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

  const [lead, ...rest] = filtered;

  return (
    <div className="vivi-blog-page">
      <div className="container">
        <header className="vivi-blog-hero">
          <div>
            <span className="eyebrow">Dicas da farmácia</span>
            <h1>
              Informação
              <br />
              <em>que cuida.</em>
            </h1>
            <p>
              Um espaço para entender melhor a manipulação, a rotina de cuidado e o que acontece
              nos bastidores da farmácia. Conteúdo claro, sem promessa milagrosa.
            </p>
          </div>
          <div className="vivi-blog-hero__note">
            Conteúdo editorial da Vivi Naturalis. Antes de publicar, cada texto passa pela validação
            da equipe farmacêutica.
          </div>
        </header>

        <div className="vivi-blog-cats" role="group" aria-label="Filtrar artigos por categoria">
          {BLOG_CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              className={`vivi-blog-cat${category === item ? ' is-active' : ''}`}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>

        {lead ? (
          <div className="vivi-blog-list">
            <ArticleCard post={lead} featured />
            {rest.map((item) => (
              <ArticleCard key={item.slug} post={item} />
            ))}
          </div>
        ) : (
          <div className="vivi-blog-empty">Nenhum artigo nesta categoria ainda.</div>
        )}

        <section
          style={{
            marginTop: '3rem',
            padding: '1.6rem',
            borderRadius: '22px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          <div>
            <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem' }}>
              Acompanhe os bastidores no Instagram
            </strong>
            <p style={{ margin: '0.3rem 0 0', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              Vídeos, novidades e a rotina da farmácia.
            </p>
          </div>
          <a
            href={brand.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <InstagramIcon /> {brand.instagram}
          </a>
        </section>
      </div>
    </div>
  );
}
