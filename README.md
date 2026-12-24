# YouTube FAST simulado — Worker de teste

Canal linear simulado: grade determinística presa ao relógio + EPG/XMLTV +
M3U adaptada, reprodução só pelo **embed oficial** do YouTube no offset da
grade. Sem download, sem yt-dlp, sem reempacotar, sem KV.

Inspiração (desenho, não código): KerrangTV (grade pelo relógio), YTGuide
(grade + embed oficial), Eyevinn/Tunarr (contrato grade→EPG, regras).

## Peças
- `src/grade.js` — função pura (catálogo, âncora, instante) → programa/offset; EPG e M3U.
- `src/worker.js` — Cloudflare Worker separado, **sem KV**: catálogo entra
  como var `CATALOGO_JSON`. Endpoints: `/player.html`, `/agora.json`,
  `/catalogo.json`, `/epg.xml`, `/canal.m3u`.
- `src/sync.mjs` — sincroniza a playlist. Com `YOUTUBE_API_KEY` usa a Data
  API oficial (duração + `embeddable`, fora Shorts <60s); sem chave cai para
  o RSS público (títulos/ordem, `duracaoSeg: null`).
- `.github/workflows/sincronizar.yml` — Actions cron 6h + Pages, para testar
  sem encostar na cota KV do Canivete. Segredo `YOUTUBE_API_KEY` no repo;
  vars `PLAYLIST_ID`/`CANAL_NOME`.

## Prova feita em 2026-12-24
- Testes da grade: 3/3 (entra no meio, determinística/ciclo, EPG sem buracos).
- Playlist pública real sincronizada via RSS: Blender Open Movies
  (`PLav47HAVZMjnTFVZL-aImCQIC0uLZtNCz`), 15 itens com título/ordem.
- Worker exercitado localmente: `/agora.json`, `/epg.xml`, `/canal.m3u` e
  `/player.html` responderam 200 (durações de fixture só para a prova local).

## O que falta para ir ao ar
1. Chave da YouTube Data API (segredo do Worker/repo) para durações reais e
   filtro de incorporáveis — sem ela a grade não fecha.
2. Publicar: Actions+Pages (teste isolado) ou Worker Cloudflare separado
   (casa definitiva, catálogo como var; KV só depois das 21:00 e por hash).
3. No Antonio TV: tipo de canal Live `youtube-grade` abrindo o embed no
   offset, medindo autoplay com som, anúncio inicial e deriva.

## Teste completo no GitHub (antes do Cloudflare)
Workflow `.github/workflows/sincronizar.yml`: testes 8/8 → sincroniza playlist
(segredo `YOUTUBE_API_KEY` opcional; sem ele usa RSS e a grade fica declarada
como aguardando durações) → `src/build-pages.mjs` gera player/index, catálogo,
`agora.json`, `epg.xml`, `canal.m3u`, `legenda.vtt` → confere que o segredo
não entrou no artefato → GitHub Pages. Vars opcionais: `PLAYLIST_ID`,
`CANAL_NOME`, `LEGENDA_CC=1`.

Pages habilitado (Source: GitHub Actions) em 2026-12-24; este commit re-dispara a publicação de teste.
