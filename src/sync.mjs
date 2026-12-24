// Sincronizador de catálogo (Actions ou local). Com YOUTUBE_API_KEY usa a
// Data API oficial (duração + embeddable). Sem chave, cai para o RSS público
// da playlist (títulos/ordem) e marca duracaoSeg=null — grade só fecha com chave.
import { writeFileSync } from "node:fs";

const playlistId = process.env.PLAYLIST_ID || "PLav47HAVZMjnTFVZL-aImCQIC0uLZtNCz";
const nome = process.env.CANAL_NOME || "Blender Open Movies";
const chave = process.env.YOUTUBE_API_KEY || "";

function iso8601Seg(s) {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(s || "");
  return m ? (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + (+(m[3] || 0)) : 0;
}

async function viaApi() {
  const ids = [];
  let page = "";
  do {
    const u = `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=${playlistId}&key=${chave}${page ? `&pageToken=${page}` : ""}`;
    const r = await (await fetch(u)).json();
    if (r.error) throw new Error(r.error.message);
    for (const i of r.items) ids.push(i.contentDetails.videoId);
    page = r.nextPageToken || "";
  } while (page);
  const itens = [];
  for (let i = 0; i < ids.length; i += 50) {
    const lote = ids.slice(i, i + 50).join(",");
    const u = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,status&id=${lote}&key=${chave}`;
    const r = await (await fetch(u)).json();
    const porId = new Map(r.items.map((v) => [v.id, v]));
    for (const id of ids.slice(i, i + 50)) {
      const v = porId.get(id);
      if (!v || v.status.embeddable === false || v.status.privacyStatus !== "public") continue;
      const dur = iso8601Seg(v.contentDetails.duration);
      if (dur < 60) continue; // fora Shorts/curtos
      const item = { videoId: id, titulo: v.snippet.title, duracaoSeg: dur, capa: v.snippet.thumbnails?.medium?.url || "",
        legenda: { ccDisponivel: v.contentDetails.caption === "true", ccPtBr: false } };
      // captions.list custa 50 unidades/vídeo: só com LEGENDA_CC=1, uma vez na
      // ingestão, resultado cacheado no catálogo (nunca a cada sintonia).
      if (process.env.LEGENDA_CC === "1" && item.legenda.ccDisponivel) {
        const c = await (await fetch(`https://www.googleapis.com/youtube/v3/captions?part=snippet&videoId=${id}&key=${chave}`)).json();
        item.legenda.ccPtBr = (c.items || []).some((x) => /^pt/i.test(x.snippet.language || ""));
      }
      itens.push(item);
    }
  }
  return itens;
}

async function viaRss() {
  const xml = await (await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${playlistId}`)).text();
  const itens = [];
  for (const m of xml.matchAll(/<entry>[\s\S]*?<yt:videoId>([^<]+)<\/yt:videoId>[\s\S]*?<title>([^<]+)<\/title>/g)) {
    itens.push({ videoId: m[1], titulo: m[2], duracaoSeg: null, capa: "" });
  }
  return itens;
}

const itens = chave ? await viaApi() : await viaRss();
const catalogo = {
  canal: { id: "yt-fast-teste", nome, playlistId },
  ancoraEpochSeg: 1735689600, // 2025-01-01T00:00:00Z, âncora fixa da grade
  fonte: chave ? "youtube-data-api" : "rss-sem-duracao",
  geradoEm: new Date().toISOString(),
  itens,
};
writeFileSync(new URL("../public/catalogo.json", import.meta.url), JSON.stringify(catalogo, null, 2));
console.log(`${itens.length} itens (${catalogo.fonte})`);
