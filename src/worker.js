// Worker Cloudflare separado (sem KV): catálogo embutido via CATALOGO_JSON (var)
// ou arquivo gerado pelo Actions/Pages. Reprodução só pelo embed oficial.
import { programaEm, epgXml, m3u } from "./grade.js";
import { decidirLegenda, webvtt } from "./legendas.js";

function catalogo(env) {
  return JSON.parse(env.CATALOGO_JSON || '{"canal":{"id":"yt-fast-teste","nome":"YouTube FAST (teste)"},"ancoraEpochSeg":0,"itens":[]}');
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const cat = catalogo(env);
    const agora = Math.floor(Date.now() / 1000);
    const json = (o) => new Response(JSON.stringify(o), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=60" } });

    if (url.pathname === "/catalogo.json") return json(cat);
    if (url.pathname === "/agora.json") {
      const p = programaEm(cat.itens, cat.ancoraEpochSeg, agora);
      return json(p ? { canal: cat.canal, videoId: p.item.videoId, titulo: p.item.titulo, offsetSeg: p.offsetSeg, inicioEpochSeg: p.inicioEpochSeg, fimEpochSeg: p.fimEpochSeg, proximoTitulo: p.proximo.titulo, legenda: (()=>{const d=decidirLegenda(p.item);return {origem:d.origem,exibir:d.exibir,ficha:d.ficha,cues:d.cues||null};})() } : { erro: "grade vazia" });
    }
    if (url.pathname === "/epg.xml") {
      return new Response(epgXml(cat.canal, cat.itens, cat.ancoraEpochSeg, agora - 3600, 7), { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
    }
    if (url.pathname === "/canal.m3u") {
      return new Response(m3u(cat.canal, url.origin), { headers: { "content-type": "audio/x-mpegurl; charset=utf-8" } });
    }
    if (url.pathname === "/legenda.vtt") {
      const p = programaEm(cat.itens, cat.ancoraEpochSeg, agora);
      const d = p ? decidirLegenda(p.item) : null;
      return new Response(d?.cues ? webvtt(d.cues, d.origem) : "WEBVTT\n", { headers: { "content-type": "text/vtt; charset=utf-8" } });
    }
    if (url.pathname === "/" || url.pathname === "/player.html") {
      return new Response(paginaPlayer(), { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    return new Response("não encontrado", { status: 404 });
  },
};

function paginaPlayer() {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<title>YouTube FAST simulado</title><style>body{margin:0;background:#07141c;color:#f4ead5;font-family:sans-serif}
#palco{position:fixed;inset:0}#info{position:fixed;left:16px;bottom:12px;background:rgba(0,0,0,.55);padding:8px 14px;border-radius:10px}</style></head>
<body><div id="palco"></div><div id="info">Sintonizando…</div><div id="silent" style="position:fixed;left:8%;right:8%;bottom:9%;text-align:center;font-size:3.6vh;font-weight:700;color:#FFD54F;text-shadow:2px 2px 0 #161616,-2px -2px 0 #161616,2px -2px 0 #161616,-2px 2px 0 #161616;pointer-events:none"></div>
<script src="https://www.youtube.com/iframe_api"></script>
<script>
let player, atual=null;
async function sintonizar(){
  const a = await (await fetch('/agora.json')).json();
  if(a.erro){document.getElementById('info').textContent=a.erro;return;}
  atual=a;
  document.getElementById('info').textContent=a.titulo+' · '+(a.legenda?a.legenda.ficha:'')+' · a seguir: '+a.proximoTitulo;
  if(player){player.loadVideoById(a.videoId, a.offsetSeg);}
  else{
    player=new YT.Player('palco',{width:'100%',height:'100%',videoId:a.videoId,
      playerVars:{autoplay:1,rel:0,cc_load_policy:1,cc_lang_pref:'pt-BR',hl:'pt-BR',start:a.offsetSeg},
      events:{onStateChange:e=>{if(e.data===YT.PlayerState.ENDED)sintonizar();}}});
  }
  const resta=(a.fimEpochSeg-Math.floor(Date.now()/1000)+2)*1000;
  setTimeout(sintonizar, Math.max(resta,5000));
}
setInterval(()=>{ if(!atual||!atual.legenda||atual.legenda.exibir!=='overlay-silent'||!atual.legenda.cues){document.getElementById('silent').textContent='';return;}
  const t=(player&&player.getCurrentTime)?player.getCurrentTime():atual.offsetSeg+(Date.now()/1000-atual.inicioEpochSeg-atual.offsetSeg);
  const cue=atual.legenda.cues.find(c=>t>=c.inicioSeg&&t<c.fimSeg);
  document.getElementById('silent').textContent=cue?cue.texto:''; },250);
function onYouTubeIframeAPIReady(){sintonizar();}
</script></body></html>`;
}
