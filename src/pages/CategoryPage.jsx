import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Drawer, Label, ListBox, Select, Tabs } from '@heroui/react';
import { apiClient } from '../api/client.js';
import { navigate } from '../router.js';
import { cartStore } from '../store/cart.js';
import { formatBRL, showToast } from '../utils/format.js';
import { ChoiceChips } from '../components/ChoiceChips.jsx';
import { ProductCard } from '../components/ProductCard.jsx';
import { CatalogPagination } from '../components/AnimatedPagination.jsx';
import { CatalogPageSkeleton, MatrixLoader, ProductCardSkeleton } from '../components/PageLoaders.jsx';
import { ShimmeringText } from '@animate-ui/react/primitives/texts/shimmering';
import { brand, brandHelpers } from '../config/brand.js';

const PAGE_SIZE = 12;
function FilterChips({ legend, options, value, onChange }) {
  return (
    <fieldset className="filter-group">
      <legend className="filter-group-title">{legend}</legend>
      <ChoiceChips label={legend} options={options} value={value} onChange={onChange} />
    </fieldset>
  );
}


function parsePageParam(search = '') {
  const raw = Number(new URLSearchParams(search).get('page') || 1);
  return Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 1;
}

export function CategoryPage({ categorySlug = '', currentUrl = '', settings = {}, onOpenCart }) {
  const urlParams = new URLSearchParams(window.location.search);
  const initialFilters = {
    categoria: categorySlug || urlParams.get('categoria') || '',
    genero: urlParams.get('genero') || '',
    tamanho: urlParams.get('tamanho') || '',
    cor: urlParams.get('cor') || '',
    modalidade: urlParams.get('modalidade') || '',
    max_price: urlParams.get('max_price') || '',
    q: urlParams.get('q') || '',
    lancamento: urlParams.get('lancamento') || '',
    ordenar: urlParams.get('ordenar') || 'relevancia',
  };

  const [filters, setFilters] = useState(initialFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(() => parsePageParam(window.location.search));
  const [data, setData] = useState(null);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState('');
  const toolbarRef = useRef(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setPage(parsePageParam(window.location.search));
    setFilters({
      categoria: categorySlug || p.get('categoria') || '',
      genero: p.get('genero') || '',
      tamanho: p.get('tamanho') || '',
      cor: p.get('cor') || '',
      modalidade: p.get('modalidade') || '',
      max_price: p.get('max_price') || '',
      q: p.get('q') || '',
      lancamento: p.get('lancamento') || '',
      ordenar: p.get('ordenar') || 'relevancia',
    });
  }, [categorySlug, currentUrl]);

  useEffect(() => {
    let active = true;
    setIsFetching(true);
    apiClient
      .getProducts(filters)
      .then((res) => {
        if (active) {
          setError('');
          setData(res);
          setIsFetching(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message);
          setIsFetching(false);
        }
      });
    return () => {
      active = false;
    };
  }, [filters]);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const nextParams = new URLSearchParams();
    for (const [k, v] of fd.entries()) {
      if (v && k !== 'categoria') nextParams.set(k, String(v));
    }
    if (filters.q) nextParams.set('q', filters.q);
    if (filters.ordenar && filters.ordenar !== 'relevancia') nextParams.set('ordenar', filters.ordenar);

    const catVal = String(fd.get('categoria') || '');
    const basePath = catVal ? `/categoria/${encodeURIComponent(catVal)}` : '/catalogo';
    const qs = nextParams.toString();
    setFiltersOpen(false);
    navigate(qs ? `${basePath}?${qs}` : basePath);
  };

  const changeCategory = (slug) => {
    const params = new URLSearchParams(window.location.search);
    params.delete('page');
    params.delete('categoria');
    params.delete('lancamento');
    const news = slug === 'novidades';
    if (news) params.set('lancamento', 'true');
    const path = slug && !news ? `/categoria/${encodeURIComponent(slug)}` : '/catalogo';
    navigate(params.size ? `${path}?${params}` : path);
  };

  const handleSortChange = (nextSort) => {
    const nextParams = new URLSearchParams(window.location.search);
    if (nextSort && nextSort !== 'relevancia') nextParams.set('ordenar', nextSort);
    else nextParams.delete('ordenar');
    nextParams.delete('page');
    const qs = nextParams.toString();
    window.history.replaceState({}, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
    setPage(1);
    setFilters((prev) => ({ ...prev, ordenar: nextSort }));
  };

  const applyFilterPatch = (patch) => {
    const next = { ...filters, ...patch };
    const params = new URLSearchParams(window.location.search);
    Object.entries(patch).forEach(([key, value]) => {
      if (value) params.set(key, String(value));
      else params.delete(key);
    });
    params.delete('page');
    const qs = params.toString();
    window.history.replaceState(
      {},
      '',
      qs ? `${window.location.pathname}?${qs}` : window.location.pathname
    );
    setPage(1);
    setFilters(next);
  };

  const buildPageHref = (targetPage) => {
    const nextParams = new URLSearchParams(window.location.search);
    if (targetPage > 1) nextParams.set('page', String(targetPage));
    else nextParams.delete('page');
    const qs = nextParams.toString();
    return qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
  };

  const handlePageChange = (targetPage) => {
    const nextUrl = buildPageHref(targetPage);
    window.history.replaceState({}, '', nextUrl);
    setPage(targetPage);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    toolbarRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  const handleQuickAdd = (product, variant) => {
    cartStore.addItem({
      variant_id: variant.id,
      product_id: product.id,
      category_id: product.category_id,
      category_slug: product.category_slug,
      slug: product.slug,
      sku: variant.sku,
      name: product.name,
      color_name: variant.color_name,
      color_hex: variant.color_hex,
      size: variant.size,
      stock_mode: variant.stock_mode,
      stock_qty: variant.stock_qty,
      price_cents: variant.price_cents,
      lead_time_min_days: variant.lead_time_min_days,
      lead_time_max_days: variant.lead_time_max_days,
      product_kind: product.product_kind,
      prescription_required: Boolean(product.prescription_required),
      manipulation_days: Number(product.manipulation_days || 0),
      thumb_url: product.images?.[0]?.url_thumb || '',
    });
    showToast(`${product.name} (${variant.size}) adicionado à sacola`, { variant: 'success' });
    onOpenCart?.();
  };

  if (error) {
    return (
      <div className="container" style={{ paddingBlock: '3rem' }}>
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>Erro ao carregar catálogo</Alert.Title>
            <Alert.Description>{error}</Alert.Description>
          </Alert.Content>
        </Alert>
      </div>
    );
  }

  if (!data) {
    return (
      <CatalogPageSkeleton
        statusNode={
          <ShimmeringText
            text="Carregando catálogo..."
            duration={1}
            color="var(--text-secondary)"
            shimmeringColor="var(--foreground)"
          />
        }
      />
    );
  }

  const categories = data.categories || [];
  const activeCategory = categories.find((c) => c.slug === filters.categoria);
  const primaryCategories = categories.filter((category) => !category.parent_slug);
  const primarySlug = activeCategory?.parent_slug || activeCategory?.slug || '';
  const subcategories = categories.filter((category) => category.parent_slug === primarySlug && primarySlug);
  const showingNews = !activeCategory && filters.lancamento === 'true';
  if (categorySlug && !categories.some((category) => category.slug === categorySlug)) {
    return (
      <div className="container catalog-hero">
        <div className="catalog-hero__copy">
          <h1 className="display-heading">Categoria indisponível</h1>
          <p>Explore as categorias disponíveis no catálogo.</p>
          <a href="/catalogo" className="btn btn-outline">Abrir catálogo</a>
        </div>
      </div>
    );
  }

  const title = activeCategory
    ? activeCategory.name
    : filters.modalidade === 'pronta_entrega_unai'
      ? `Manipulado em ${brand.address.city} - ${brand.address.uf}`
      : filters.q
        ? `Busca: "${filters.q}"`
        : showingNews ? 'Novidades' : 'Catálogo Completo';

  const filterChipLabels = {
    unissex: 'Uso adulto',
    feminino: 'Uso feminino',
    masculino: 'Uso masculino',
  };
  const activeChips = [
    ...(filters.modalidade
      ? [{ key: 'modalidade', label: `Manipulado em ${brand.address.city}` }]
      : []),
    ...(filters.genero
      ? [{ key: 'genero', label: filterChipLabels[filters.genero] || filters.genero }]
      : []),
    ...(filters.tamanho ? [{ key: 'tamanho', label: filters.tamanho }] : []),
    ...(filters.cor ? [{ key: 'cor', label: filters.cor }] : []),
    ...(filters.max_price
      ? [{ key: 'max_price', label: `Até ${formatBRL(Number(filters.max_price))}` }]
      : []),
    ...(filters.lancamento === 'true' ? [{ key: 'lancamento', label: 'Lançamentos' }] : []),
    ...(filters.q ? [{ key: 'q', label: `Busca: ${filters.q}` }] : []),
  ];

  const colors = data.facets?.colors || [];
  const sizes = data.facets?.sizes || [];
  const pixBps = settings?.pix_discount_bps ?? 0;
  const allItems = data.items || [];
  const totalPages = Math.max(1, Math.ceil(allItems.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = allItems.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const clearFilters = () =>
    applyFilterPatch({
      genero: '',
      tamanho: '',
      cor: '',
      modalidade: '',
      max_price: '',
      lancamento: '',
      q: '',
    });

  const filterGroups = (
    <>
      <FilterChips
        legend="Destaques"
        value={filters.lancamento}
        onChange={(value) => applyFilterPatch({ lancamento: value })}
        options={[
          { value: '', label: 'Todos' },
          { value: 'true', label: 'Lançamentos' },
        ]}
      />
      <FilterChips
        legend="Disponibilidade"
        value={filters.modalidade}
        onChange={(value) => applyFilterPatch({ modalidade: value })}
        options={[
          { value: '', label: 'Todas' },
          { value: 'pronta_entrega_unai', label: `Manipulado em ${brand.address.city}` },
        ]}
      />
      <FilterChips
        legend="Indicação"
        value={filters.genero}
        onChange={(value) => applyFilterPatch({ genero: value })}
        options={[
          { value: '', label: 'Todas' },
          { value: 'unissex', label: 'Uso adulto' },
          { value: 'feminino', label: 'Uso feminino' },
          { value: 'masculino', label: 'Uso masculino' },
        ]}
      />
      <FilterChips
        legend="Apresentação"
        value={filters.tamanho}
        onChange={(value) => applyFilterPatch({ tamanho: value })}
        options={[
          { value: '', label: 'Todas' },
          ...sizes.map((size) => ({ value: size, label: size })),
        ]}
      />
      <FilterChips
        legend="Embalagem"
        value={filters.cor}
        onChange={(value) => applyFilterPatch({ cor: value })}
        options={[
          { value: '', label: 'Todas' },
          ...colors.map((color) => ({ value: color.name, label: color.name })),
        ]}
      />
      <FilterChips
        legend="Preço máximo"
        value={String(filters.max_price || '')}
        onChange={(value) => applyFilterPatch({ max_price: value })}
        options={[
          { value: '', label: 'Sem limite' },
          { value: '10000', label: 'Até R$ 100' },
          { value: '20000', label: 'Até R$ 200' },
          { value: '30000', label: 'Até R$ 300' },
        ]}
      />
    </>
  );

  return (
    <div className="catalog-page">
      <div className="container catalog-hero">
        <div className="catalog-hero__copy">
          <span className="eyebrow">Catálogo</span>
          <h1 className="display-heading">{title}</h1>
          <p>
            {isFetching
              ? 'Atualizando catálogo…'
              : `${data.total} ${data.total === 1 ? 'produto encontrado' : 'produtos encontrados'}`}
            {' '}· Fórmulas manipuladas e dermocosméticos com retirada em {brand.address.city}.
          </p>
          <div className="catalog-hero__actions">
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="font-semibold"
              onPress={() => navigate('/enviar-receita')}
            >
              Enviar minha receita
            </Button>
            <a
              className="catalog-hero__wa"
              href={brandHelpers.whatsappLink(
                'Olá! Estou no catálogo da Vivi Naturalis e queria ajuda para escolher uma fórmula.'
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              Falar com a farmacêutica
            </a>
          </div>
        </div>
        <ChoiceChips
          label="Categorias de produtos"
          className="catalog-cat-rail"
          size="md"
          value={showingNews ? 'novidades' : primarySlug}
          onChange={changeCategory}
          options={[
            { value: '', label: 'Todas' },
            ...primaryCategories.map((category) => ({ value: category.slug, label: category.name })),
            ...(brand.slug === 'vivinaturalis' ? [{ value: 'novidades', label: 'Novidades' }] : []),
          ]}
        />
        {subcategories.length ? (
          <ChoiceChips
            label="Subcategorias"
            className="catalog-cat-rail"
            size="md"
            value={filters.categoria}
            onChange={(slug) => changeCategory(slug || primarySlug)}
            options={[
              { value: primarySlug, label: 'Ver toda a categoria' },
              ...subcategories.map((category) => ({ value: category.slug, label: category.name })),
            ]}
          />
        ) : null}
      </div>

      <section className="container catalog-layout">
      <Card
        as="aside"
        id="catalog-filters-panel"
        className="filters-panel"
        aria-label="Filtros do catálogo"
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 className="display-heading" style={{ fontSize: '1.25rem' }}>
            Filtros
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="filters-clear"
            onPress={clearFilters}
          >
            Limpar
          </Button>
        </div>

        <div className="filters-groups">{filterGroups}</div>
      </Card>

      <div>
        <div className="catalog-toolbar" ref={toolbarRef}>
          <div className="catalog-toolbar__row">
            <Tabs
              className="catalog-mode-tabs"
              selectedKey={filters.modalidade || 'todas'}
              onSelectionChange={(key) =>
                applyFilterPatch({ modalidade: key === 'todas' ? '' : String(key) })
              }
            >
              <Tabs.ListContainer>
                <Tabs.List aria-label="Filtrar disponibilidade">
                  <Tabs.Tab id="todas">
                    Todas
                    <Tabs.Indicator />
                  </Tabs.Tab>
                  <Tabs.Tab id="pronta_entrega_unai">
                    Manipulado em {brand.address.city}
                    <Tabs.Indicator />
                  </Tabs.Tab>
                </Tabs.List>
              </Tabs.ListContainer>
            </Tabs>

            <div className="catalog-toolbar__actions">
              <Button
                type="button"
                variant="outline"
                className="catalog-filters-toggle font-semibold"
                aria-expanded={filtersOpen}
                onPress={() => setFiltersOpen(true)}
              >
                Filtros{activeChips.length ? <span className="catalog-filters-count">{activeChips.length}</span> : null}
              </Button>
              <Select
                id="catalog-sort"
                aria-label="Ordenar produtos"
                selectedKey={filters.ordenar}
                onSelectionChange={(key) => handleSortChange(String(key))}
                className="catalog-sort"
              >
                <Label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Ordenar:</Label>
                <Select.Trigger className="filter-select">
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    <ListBox.Item id="relevancia" textValue="Relevância">Relevância</ListBox.Item>
                    <ListBox.Item id="lancamentos" textValue="Lançamentos">Lançamentos</ListBox.Item>
                    <ListBox.Item id="menor_preco" textValue="Menor preço">Menor preço</ListBox.Item>
                    <ListBox.Item id="maior_preco" textValue="Maior preço">Maior preço</ListBox.Item>
                    <ListBox.Item id="mais_vendidos" textValue="Mais vendidos">Mais vendidos</ListBox.Item>
                  </ListBox>
                </Select.Popover>
              </Select>
            </div>
          </div>
        </div>

        {activeChips.length ? (
          <div className="catalog-active-filters" aria-label="Filtros ativos">
            <span className="catalog-active-filters__label">Filtros ativos</span>
            {activeChips.map((chip) => (
              <Button
                key={chip.key}
                type="button"
                variant="secondary"
                size="sm"
                className="catalog-active-chip"
                onPress={() => applyFilterPatch({ [chip.key]: '' })}
                aria-label={`Remover filtro ${chip.label}`}
              >
                {chip.label} <span aria-hidden="true">×</span>
              </Button>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="catalog-active-filters__clear"
              onPress={clearFilters}
            >
              Limpar tudo
            </Button>
          </div>
        ) : null}

        <div id="catalog-grid-slot">
          {isFetching ? (
            <ProductCardSkeleton count={8} />
          ) : pageItems.length ? (
            <div className="page-reveal">
              <div className="product-grid">
                {pageItems.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    pixDiscountBps={pixBps}
                    onQuickAdd={handleQuickAdd}
                    sharedTransitionName={`cover-${p.slug}`}
                  />
                ))}
              </div>
              {totalPages > 1 ? (
                <div style={{ marginTop: '2rem' }}>
                  <CatalogPagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={handlePageChange}
                    buildHref={buildPageHref}
                  />
                </div>
              ) : null}
            </div>
          ) : (
            <Card className="catalog-empty">
              <span className="catalog-empty__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.2-3.2" />
                </svg>
              </span>
              {['suplementos', 'higiene-bucal', 'infantil'].includes(categorySlug) ? (
                <>
                  <h2 className="display-heading" style={{ fontSize: '1.4rem' }}>
                    Estamos cadastrando esta categoria
                  </h2>
                  <p style={{ color: 'var(--text-secondary)', margin: '0.5rem 0 1.25rem' }}>
                    Os produtos de {brand.shortName} chegam em breve. Fale com a equipe para saber a
                    disponibilidade e reservar o seu.
                  </p>
                  <div className="ck-actions-center">
                    <Button
                      type="button"
                      variant="primary"
                      className="rounded-sm font-semibold"
                      onPress={() =>
                        window.open(
                          brandHelpers.whatsappLink(
                            `Olá! Quero saber sobre os produtos da categoria ${
                              categorySlug === 'higiene-bucal'
                                ? 'Higiene Bucal'
                                : categorySlug === 'infantil'
                                  ? 'Infantil & Bebê'
                                  : 'Suplementos'
                            }.`
                          ),
                          '_blank',
                          'noopener,noreferrer'
                        )
                      }
                    >
                      Falar com a equipe
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-sm font-semibold"
                      onPress={() => navigate('/catalogo')}
                    >
                      Ver todos os produtos
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="display-heading" style={{ fontSize: '1.4rem' }}>
                    Nenhum produto combinou com esses filtros
                  </h2>
                  <p style={{ color: 'var(--text-secondary)', margin: '0.5rem 0 1.25rem' }}>
                    Tente ampliar a apresentação, embalagem ou disponibilidade para ver todo o catálogo da {brand.name}.
                  </p>
                  <Button
                    type="button"
                    variant="primary"
                    className="rounded-sm font-semibold self-center"
                    onPress={() => navigate('/catalogo')}
                  >
                    Ver todos os produtos
                  </Button>
                </>
              )}
            </Card>
          )}
        </div>
      </div>
    </section>

      <Drawer isOpen={filtersOpen} onOpenChange={setFiltersOpen}>
        <Drawer.Backdrop>
          <Drawer.Content placement="bottom">
            <Drawer.Dialog aria-label="Filtros do catálogo" className="filters-sheet">
              <Drawer.Header className="filters-sheet__head">
                <Drawer.Heading className="display-heading">Filtros</Drawer.Heading>
                <Drawer.CloseTrigger aria-label="Fechar filtros" />
              </Drawer.Header>
              <Drawer.Body className="filters-groups">{filterGroups}</Drawer.Body>
              <Drawer.Footer className="filters-sheet__foot">
                <Button type="button" variant="outline" onPress={clearFilters}>
                  Limpar
                </Button>
                <Button type="button" variant="primary" onPress={() => setFiltersOpen(false)}>
                  Ver {data.total} {data.total === 1 ? 'produto' : 'produtos'}
                </Button>
              </Drawer.Footer>
            </Drawer.Dialog>
          </Drawer.Content>
        </Drawer.Backdrop>
      </Drawer>
    </div>
  );
}
