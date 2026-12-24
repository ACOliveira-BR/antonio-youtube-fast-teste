// Grade determinística presa ao relógio (inspiração KerrangTV/Tunarr, código próprio).
// Função pura de (catálogo, âncora, instante): restart nunca dessincroniza.

export function cicloSegundos(itens) {
  return itens.reduce((s, i) => s + i.duracaoSeg, 0);
}

export function programaEm(itens, ancoraEpochSeg, instanteEpochSeg) {
  if (!itens.length) return null;
  const ciclo = cicloSegundos(itens);
  if (ciclo <= 0) return null;
  let pos = (instanteEpochSeg - ancoraEpochSeg) % ciclo;
  if (pos < 0) pos += ciclo;
  let acc = 0;
  for (let idx = 0; idx < itens.length; idx++) {
    const item = itens[idx];
    if (pos < acc + item.duracaoSeg) {
      const offsetSeg = Math.floor(pos - acc);
      const inicio = instanteEpochSeg - offsetSeg;
      return {
        indice: idx,
        item,
        offsetSeg,
        inicioEpochSeg: inicio,
        fimEpochSeg: inicio + item.duracaoSeg,
        proximo: itens[(idx + 1) % itens.length],
      };
    }
    acc += item.duracaoSeg;
  }
  return null;
}

export function gradeJanela(itens, ancoraEpochSeg, deEpochSeg, ateEpochSeg) {
  const out = [];
  let t = deEpochSeg;
  while (t < ateEpochSeg) {
    const p = programaEm(itens, ancoraEpochSeg, t);
    if (!p) break;
    out.push({
      videoId: p.item.videoId,
      titulo: p.item.titulo,
      inicioEpochSeg: p.inicioEpochSeg,
      fimEpochSeg: p.fimEpochSeg,
    });
    t = p.fimEpochSeg;
  }
  return out;
}

function escXml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function xmltvData(epochSeg) {
  const d = new Date(epochSeg * 1000);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())} +0000`;
}

export function epgXml(canal, itens, ancoraEpochSeg, deEpochSeg, dias = 7) {
  const grade = gradeJanela(itens, ancoraEpochSeg, deEpochSeg, deEpochSeg + dias * 86400);
  const linhas = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<tv generator-info-name="antonio-tv-youtube-fast">',
    `  <channel id="${escXml(canal.id)}"><display-name>${escXml(canal.nome)}</display-name></channel>`,
  ];
  for (const g of grade) {
    linhas.push(
      `  <programme start="${xmltvData(g.inicioEpochSeg)}" stop="${xmltvData(g.fimEpochSeg)}" channel="${escXml(canal.id)}">` +
      `<title lang="pt">${escXml(g.titulo)}</title></programme>`
    );
  }
  linhas.push("</tv>");
  return linhas.join("\n");
}

export function m3u(canal, baseUrl) {
  return [
    "#EXTM3U",
    `#EXTINF:-1 tvg-id="${canal.id}" tvg-logo="${canal.logo || ""}" group-title="YouTube FAST",${canal.nome}`,
    `${baseUrl}/player.html?canal=${encodeURIComponent(canal.id)}`,
    "",
  ].join("\n");
}
