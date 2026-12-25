# Mídia da Vivi Naturalis

Esta pasta organiza o tratamento audiovisual da farmácia.

## Estrutura

```
media/
  originais/     arquivos brutos recebidos da farmácia (não versionados)
  tratados/      versões intermediárias de edição
public/assets/video/
  tv/            MP4 e WebM dos vídeos da página Sobre
  thumbs/        capas dos vídeos
  legendas/      arquivos .srt/.vtt
```

## Autorização

Use apenas vídeos, fotos e áudios **enviados ou autorizados pela Vivi Naturalis**.
O perfil público `@vivinaturalis_unai` foi usado como referência de identidade e
como fonte dos posts incorporados. Não trate um vídeo de banco de imagens como se
fosse da farmácia.

## fluxo de tratamento

1. Coloque o bruto em `media/originais/`.
2. Rode:

```bash
./scripts/vivi-media.sh media/originais/arquivo.mp4 bastidores-01 \
  public/assets/video/legendas/bastidores-01.srt
```

O script:

- normaliza o áudio (`loudnorm` a -16 LUFS);
- limita a largura a 1080 px;
- gera MP4 H.264 com `faststart`;
- gera WebM VP9;
- extrai a thumbnail;
- gera uma versão com legendas embutidas (quando o `.srt` é informado).

3. Informe os caminhos em `src/data/viviContent.js`:

```js
{
  id: 'bastidores-01',
  title: 'Bastidores da manipulação',
  video: '/assets/video/tv/bastidores-01.mp4',
  poster: '/assets/video/thumbs/bastidores-01.jpg',
  duration: '2 min',
}
```

4. O vídeo aparece em `/sobre#videos` quando entra na lista `PHARMACY_VIDEOS`.

## Correção de cor e enquadramento

O script não aplica LUT de marca. Se a farmácia quiser um padrão visual, use:

```bash
ffmpeg -i entrada.mp4 -vf "eq=contrast=1.05:saturation=1.04:gamma=1.02,scale=1080:-2" ...
```

Para enquadramento vertical (9:16), recorte no centro:

```bash
-vf "crop=ih*9/16:ih,scale=1080:1920"
```

Sempre confira o resultado antes de publicar. Rostos e rótulos não podem ficar
cortados.

## Player

Só entram na lista vídeos que já existem e têm autorização. O endereço antigo `/tv`
leva para `/sobre#videos`.
