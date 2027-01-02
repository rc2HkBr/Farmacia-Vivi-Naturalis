import React, { useEffect, useMemo, useState } from 'react';
import {
  createColumnHelper,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import { ArrowUpDown, ChevronLeft, ChevronRight, ImageOff, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatBRL } from '../utils/format.js';

const features = tableFeatures({
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    text: sortFn_text,
  },
});

const columnHelper = createColumnHelper();

function productStock(product) {
  return (product.variants || []).reduce((sum, variant) => sum + Number(variant.stock_qty || 0), 0);
}

function productPrice(product) {
  const prices = (product.variants || [])
    .map((variant) => Number(variant.price_cents || 0))
    .filter((price) => price > 0);
  return prices.length ? Math.min(...prices) : 0;
}

function productStockStatus(product) {
  const variants = product.variants || [];
  const stock = productStock(product);
  const out =
    variants.length > 0 &&
    variants.every((variant) => Number(variant.stock_qty || 0) <= 0 || variant.status === 'esgotado');
  const low =
    !out &&
    variants.some((variant) => Number(variant.stock_qty || 0) <= 2 || variant.status === 'esgotado');
  return { stock, out, low };
}

const STOCK_FILTERS = [
  { id: 'todos', label: 'Todos' },
  { id: 'ativos', label: 'Ativos' },
  { id: 'inativos', label: 'Inativos' },
  { id: 'baixo', label: 'Estoque baixo' },
  { id: 'esgotado', label: 'Esgotados' },
];

function SortHeader({ column, children }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
      className="-ml-2 h-8 px-2"
    >
      {children}
      <ArrowUpDown data-icon="inline-end" />
    </Button>
  );
}

export function ProductDataTable({ products = [], onToggle, onEdit }) {
  const [query, setQuery] = useState('');
  const [sorting, setSorting] = useState([]);
  const [statusFilter, setStatusFilter] = useState('todos');

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return products.filter((product) => {
      if (statusFilter === 'ativos' && !product.active) return false;
      if (statusFilter === 'inativos' && product.active) return false;
      if (statusFilter === 'baixo') {
        const status = productStockStatus(product);
        if (!product.active || !status.low) return false;
      }
      if (statusFilter === 'esgotado') {
        const status = productStockStatus(product);
        if (!product.active || !status.out) return false;
      }
      if (!term) return true;
      const haystack = [
        product.name,
        product.slug,
        product.default_stock_mode,
        ...(product.variants || []).map((variant) => `${variant.sku} ${variant.color_name} ${variant.size}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });
  }, [products, query, statusFilter]);

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor('name', {
          header: ({ column }) => <SortHeader column={column}>Produto</SortHeader>,
          cell: ({ row }) => {
            const images = row.original.images || [];
            const image = images.find((i) => i.view_type === 'frente') || images[0];
            const src = image?.url_thumb || image?.url_card;
            return (
              <div className="flex min-w-[240px] items-center gap-3">
                {src ? (
                  <img className="admin-product-thumb" src={src} alt="" width="48" height="48" loading="lazy" />
                ) : (
                  <span className="admin-product-thumb admin-product-thumb--empty" role="img" aria-label="Sem foto">
                    <ImageOff size={18} aria-hidden="true" />
                  </span>
                )}
                <div className="flex flex-col">
                  <span className="font-semibold">{row.original.name}</span>
                  <span className="text-xs text-muted-foreground">{row.original.slug}</span>
                </div>
              </div>
            );
          },
        }),
        columnHelper.accessor('default_stock_mode', {
          header: 'Modalidade',
          cell: ({ row }) => (
            <Badge variant="secondary">
              {row.original.default_stock_mode === 'pronta_entrega_unai'
                ? 'Pronta entrega'
                : 'Dropshipping'}
            </Badge>
          ),
        }),
        columnHelper.accessor((row) => productStock(row), {
          id: 'stock',
          header: ({ column }) => <SortHeader column={column}>Estoque</SortHeader>,
          cell: ({ row }) => {
            const status = productStockStatus(row.original);
            const tone = status.out ? 'out' : status.low ? 'low' : 'ok';
            return (
              <div className="flex flex-col gap-1">
                <span className={`admin-stock-pill admin-stock-pill--${tone}`}>
                  {status.stock} un.
                </span>
                <span className="text-xs text-muted-foreground">
                  {(row.original.variants || []).length} variação(ões)
                </span>
              </div>
            );
          },
        }),
        columnHelper.accessor((row) => productPrice(row), {
          id: 'price',
          header: ({ column }) => <SortHeader column={column}>Preço</SortHeader>,
          cell: ({ row }) => (
            <span className="font-semibold tabular-nums">{formatBRL(productPrice(row.original))}</span>
          ),
        }),
        columnHelper.accessor('active', {
          header: 'Status',
          cell: ({ row }) => (
            <Badge variant={row.original.active ? 'default' : 'outline'}>
              {row.original.active ? 'Ativo' : 'Inativo'}
            </Badge>
          ),
        }),
        columnHelper.display({
          id: 'actions',
          cell: ({ row }) => (
            <div className="admin-row-actions">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => onEdit?.(row.original)}
              >
                Editar
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onToggle?.(row.original)}
              >
                {row.original.active ? 'Desativar' : 'Ativar'}
              </Button>
            </div>
          ),
        }),
      ]),
    [onToggle, onEdit]
  );

  const table = useTable({
    features,
    data: filtered,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
  });

  useEffect(() => {
    table.setPageIndex(0);
  }, [query, statusFilter]);

  const pageIndex = table.state.pagination?.pageIndex ?? 0;
  const pageCount = Math.max(1, table.getPageCount());
  const rows = table.getRowModel().rows;

  return (
    <div className="admin-data-table">
      <div className="admin-data-table__toolbar">
        <div className="admin-data-table__search">
          <Search aria-hidden="true" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar produto, SKU ou apresentação"
            aria-label="Buscar produtos"
          />
        </div>
        <div className="admin-data-table__filters" role="group" aria-label="Filtrar produtos por estoque">
          {STOCK_FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              className={`admin-filter-pill ${statusFilter === filter.id ? 'is-active' : ''}`}
              aria-pressed={statusFilter === filter.id}
              onClick={() => setStatusFilter(filter.id)}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <span className="admin-data-table__count">
          {filtered.length} {filtered.length === 1 ? 'produto' : 'produtos'}
        </span>
      </div>

      <div className="admin-data-table__wrap">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length ? (
              rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getAllCells().map((cell) => (
                    <TableCell key={cell.id}>
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  Nenhum produto encontrado.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="admin-data-table__footer">
        <span>
          Página {pageIndex + 1} de {pageCount}
        </span>
        <div className="admin-data-table__pagination">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronLeft data-icon="inline-start" /> Anterior
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Próxima <ChevronRight data-icon="inline-end" />
          </Button>
        </div>
      </div>
    </div>
  );
}
