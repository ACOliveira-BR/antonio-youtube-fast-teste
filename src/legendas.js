// Legendas FAST: ingestão decide a origem ANTES, exibição sincroniza pela grade.
// Ordem: CC oficial pt-BR > OpenSubtitles pareado forte (cache) > Whisper offline
// declarado > nenhuma. Legenda incerta nunca entra como certa.

export const ORIGENS = {
  "cc-oficial": "Legenda oficial (YouTube CC pt-BR)",
  "opensubtitles": "Legenda pareada (OpenSubtitles)",
  "whisper-automatica": "Legenda automática (Whisper, sem revisão)",
  "nenhuma": "Sem legenda",
};

// Pareamento forte: identidade + duração da edição. Duração divergente = outro
// corte = legenda errada, pior que nenhuma.
export function pareamentoForte(item, cand) {
  if (!cand) return false;
  const idOk = (item.imdbId && cand.imdbId === item.imdbId) ||
               (item.tmdbId && cand.tmdbId === item.tmdbId) ||
               (item.moviehash && cand.moviehash === item.moviehash);
  if (!idOk) return false;
  if (!item.duracaoSeg || !cand.duracaoSeg) return false;
  const dif = Math.abs(item.duracaoSeg - cand.duracaoSeg);
  return dif <= Math.max(2, item.duracaoSeg * 0.005);
}

// item.legenda = { origem, idioma, cues?: [{inicioSeg,fimSeg,texto}], urlVtt? }
// Decisão pura a partir do que a ingestão apurou; sem rede aqui.
export function decidirLegenda(item) {
  const l = item.legenda || {};
  if (l.ccPtBr) return { origem: "cc-oficial", exibir: "embed-cc", ficha: ORIGENS["cc-oficial"] };
  if (l.opensubtitles && pareamentoForte(item, l.opensubtitles) && (l.opensubtitles.cues?.length || l.opensubtitles.urlVtt))
    return { origem: "opensubtitles", exibir: "overlay-silent", ficha: ORIGENS.opensubtitles, cues: l.opensubtitles.cues || null, urlVtt: l.opensubtitles.urlVtt || null };
  if (l.whisper && (l.whisper.cues?.length || l.whisper.urlVtt))
    return { origem: "whisper-automatica", exibir: "overlay-silent", ficha: ORIGENS["whisper-automatica"], cues: l.whisper.cues || null, urlVtt: l.whisper.urlVtt || null };
  return { origem: "nenhuma", exibir: "nenhuma", ficha: ORIGENS.nenhuma };
}

export function cueEm(cues, tempoProgramaSeg, delaySeg = 0) {
  if (!cues?.length) return null;
  const t = tempoProgramaSeg - delaySeg;
  // busca binária: cues ordenadas por inicioSeg
  let lo = 0, hi = cues.length - 1, achada = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].inicioSeg <= t) { achada = cues[mid]; lo = mid + 1; } else hi = mid - 1;
  }
  return achada && t < achada.fimSeg ? achada : null;
}

function tsVtt(seg) {
  const ms = Math.round((seg % 1) * 1000);
  const s = Math.floor(seg) % 60, m = Math.floor(seg / 60) % 60, h = Math.floor(seg / 3600);
  const p = (n, w = 2) => String(n).padStart(w, "0");
  return `${p(h)}:${p(m)}:${p(s)}.${p(ms, 3)}`;
}

// WebVTT do programa inteiro; em FAST HLS próprio vai segmentado no manifesto
// (EXT-X-MEDIA TYPE=SUBTITLES + X-TIMESTAMP-MAP) compartilhando o relógio.
export function webvtt(cues, origem) {
  const linhas = ["WEBVTT", `NOTE origem: ${ORIGENS[origem] || origem}`, ""];
  for (const c of cues || []) linhas.push(`${tsVtt(c.inicioSeg)} --> ${tsVtt(c.fimSeg)}`, c.texto, "");
  return linhas.join("\n");
}
