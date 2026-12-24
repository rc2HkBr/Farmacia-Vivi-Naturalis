# Fotos dos produtos: como gerar e importar

## 1. Prompt para gerar cada foto (use em qualquer gerador de imagem)

> Fotografia de produto realista de um frasco âmbar de farmácia de manipulação, tampa branca,
> rótulo branco minimalista com o texto "{NOME DO PRODUTO}" em tipografia sem serifa.
> Fundo branco-off, luz de estúdio suave, sombra realista embaixo do frasco, foco nítido,
> proporção vertical 3:4, sem pessoas, sem mãos, sem texto extra além do rótulo.

Troque `{NOME DO PRODUTO}` pelo nome do produto. Gere uma imagem por produto.

## 2. Nomeie os arquivos pelo slug do produto

Use o slug que aparece no `seed.js` do cliente (ex.: `metabolismo-ativo`):

```
metabolismo-ativo.jpg
serum-vitamina-c.png
gel-creme-hialuronico.webp
```

## 3. Importe

Coloque todas as imagens numa pasta e rode, para cada cliente:

```bash
export NVM_DIR="$HOME/.nvm" && . "$NVM_DIR/nvm.sh"
cd ~/Documents/clientes/Farmacia-de-maniupalcao
CLIENT=colatto node scripts/import-product-photos.mjs ~/Desktop/fotos-colatto
CLIENT=vivinaturalis node scripts/import-product-photos.mjs ~/Desktop/fotos-vivi
```

Produtos sem foto continuam com a ilustração padrão.

## 4. Tamanhos gerados

| Tamanho | Largura x altura | Uso |
|---|---|---|
| thumb | 300 x 400 | cards pequenos e carrinho |
| card | 600 x 800 | listagem e vitrine |
| full | 1200 x 1600 | página do produto |

Todas saem em WebP, proporção 3:4.
