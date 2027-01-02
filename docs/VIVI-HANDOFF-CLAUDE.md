# Continuação do projeto Vivi Naturalis

A cópia de trabalho na branch `vida-main` contém alterações de várias etapas, inclusive arquivos novos. Leia `AGENTS.md`, `docs/VIVI-ECOMMERCE.md` e `docs/VIVI-PENDENCIAS.md` antes de editar. Use `git status --short` e `git diff` para revisar o que já existe. Preserve alterações locais e mantenha contratos e credenciais fora de commits e deploys.

## Última entrega local

- Home em `src/pages/ViviHomePage.jsx`. A seção “Quem responde pela sua fórmula” vem após o FAQ, imediatamente antes do rodapé. O antigo bloco de vídeo institucional saiu da home.
- Rodapé em `src/components/StoreFooter.jsx`. O mapa aparece na coluna Contato, com carregamento sob demanda e link externo de rota. O endereço vem da configuração da loja e dos dados da marca. `vercel.json` inclui a origem do mapa na política de frames. Verificar visualmente o mapa e o destino da rota em celular e no ambiente hospedado.
- Sobre em `src/pages/ViviAboutPage.jsx`. O laboratório vem primeiro, com vídeo e etapas do processo. A apresentação da Dra. Viviane tem destaque próprio. Os demais vídeos ficam em “Mais vídeos da Vivi”. A consulta oficial à Anvisa é um link, sem selo de aprovação da farmácia.
- O destaque usa `clients/vivinaturalis/public/assets/video/como-produzimos.mp4` e a capa WebP correspondente. São 55 segundos com a explicação original da Dra. Viviane e cenas de pesagem, preparo, envase e encapsulamento. Os vídeos editados estão no projeto e as cópias dos Reels das gomas estão em `Videos Instagram Vivi/`.

## Retomar e validar

- Rodar `CLIENT=vivinaturalis npm run dev -- --host 127.0.0.1` se o servidor local estiver parado. Abrir `http://127.0.0.1:5230/` e `http://127.0.0.1:5230/sobre#videos`.
- A compilação passou após o ajuste da home e do rodapé. O arquivo do vídeo respondeu como MP4 no servidor local. Fazer a revisão visual final e o teste de reprodução no navegador.
- Para o fluxo de atendimento, consultar `docs/VIVI-PLANO-EXPERIENCIA.md` e `docs/VIVI-JORNADA.html`. Ainda falta comprovar em homologação a chegada automática de uma compra comum do site ao App Vivi.
- As últimas mudanças foram verificadas localmente. Conferir o estado do Coolify antes de afirmar que estão publicadas.
