// Gera o site estático do GitHub Pages a partir de public/catalogo.json.
// Sem segredo no artefato: a chave só existe no passo de sincronização.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { programaEm, epgXml, m3u } from "./grade.js";
import { decidirLegenda, webvtt } from "./legendas.js";

const raiz = new URL("../", import.meta.url);
const pub = new URL("public/", raiz);
mkdirSync(new URL("assets/", pub), { recursive: true });
cpSync(new URL("src/grade.js", raiz), new URL("assets/grade.js", pub));
cpSync(new URL("src/legendas.js", raiz), new URL("assets/legendas.js", pub));

const cat = JSON.parse(readFileSync(new URL("catalogo.json", pub), "utf8"));
const itens = (cat.itens || []).filter((i) => i.duracaoSeg > 0);
const agora = Math.floor(Date.now() / 1000);
const p = itens.length ? programaEm(itens, cat.ancoraEpochSeg, agora) : null;
const legenda = p ? decidirLegenda(p.item) : null;

writeFileSync(new URL("agora.json", pub), JSON.stringify(p ? {
  canal: cat.canal, videoId: p.item.videoId, titulo: p.item.titulo,
  offsetSeg: p.offsetSeg, inicioEpochSeg: p.inicioEpochSeg, fimEpochSeg: p.fimEpochSeg,
  proximoTitulo: p.proximo.titulo,
  legenda: { origem: legenda.origem, exibir: legenda.exibir, ficha: legenda.ficha, cues: legenda.cues || null },
  geradoEm: new Date().toISOString(),
} : { erro: "grade aguardando durações (segredo YOUTUBE_API_KEY)", canal: cat.canal, itens: cat.itens?.length || 0, geradoEm: new Date().toISOString() }, null, 2));
writeFileSync(new URL("epg.xml", pub), itens.length
  ? epgXml(cat.canal, itens, cat.ancoraEpochSeg, agora - 3600, 7)
  : `<?xml version="1.0" encoding="UTF-8"?>\n<tv generator-info-name="antonio-tv-youtube-fast"><channel id="${cat.canal.id}"><display-name>${cat.canal.nome}</display-name></channel></tv>\n`);
writeFileSync(new URL("canal.m3u", pub), m3u(cat.canal, "."));
writeFileSync(new URL("legenda.vtt", pub), legenda?.cues ? webvtt(legenda.cues, legenda.origem) : "WEBVTT\nNOTE sem legenda pareada para o programa atual\n");

const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${cat.canal.nome} — YouTube FAST (teste)</title>
<style>body{margin:0;background:#07141c;color:#f4ead5;font-family:system-ui,sans-serif}#palco{position:fixed;inset:0}
#info{position:fixed;left:16px;bottom:12px;max-width:92vw;background:rgba(0,0,0,.62);padding:8px 14px;border-radius:10px}
#info a{color:#ffd54f}#silent{position:fixed;left:8%;right:8%;bottom:9%;text-align:center;font-size:3.6vh;font-weight:700;color:#FFD54F;text-shadow:2px 2px 0 #161616,-2px -2px 0 #161616,2px -2px 0 #161616,-2px 2px 0 #161616;pointer-events:none}</style></head>
<body><div id="palco"></div><div id="silent"></div>
<div id="info">Sintonizando… · <a href="catalogo.json">catálogo</a> · <a href="epg.xml">EPG</a> · <a href="canal.m3u">M3U</a> · <a href="legenda.vtt">legenda</a></div>
<script src="https://www.youtube.com/iframe_api"></script>
<script type="module">
import { programaEm } from './assets/grade.js';
import { decidirLegenda } from './assets/legendas.js';
const cat = await (await fetch('catalogo.json')).json();
const itens = (cat.itens||[]).filter(i=>i.duracaoSeg>0);
let player=null, atual=null, timer=null;
const info=document.getElementById('info');
function mostrar(txt){ info.innerHTML=txt+' · <a href="catalogo.json">catálogo</a> · <a href="epg.xml">EPG</a> · <a href="canal.m3u">M3U</a> · <a href="legenda.vtt">legenda</a>'; }
function sintonizar(){
  clearTimeout(timer);
  if(!itens.length){
    // Sem durações não há grade honesta: toca a playlist pelo embed oficial.
    atual=null;
    mostrar(cat.canal.nome+' · catálogo com '+(cat.itens?.length||0)+' itens · grade aguardando YOUTUBE_API_KEY');
    if(player?.loadPlaylist) player.loadPlaylist({listType:'playlist',list:cat.canal.playlistId});
    else player=new YT.Player('palco',{width:'100%',height:'100%',playerVars:{autoplay:1,rel:0,listType:'playlist',list:cat.canal.playlistId,cc_load_policy:1,cc_lang_pref:'pt-BR',hl:'pt-BR'}});
    return;
  }
  const agora=Math.floor(Date.now()/1000);
  const p=programaEm(itens,cat.ancoraEpochSeg,agora);
  const leg=decidirLegenda(p.item);
  atual={...p,legenda:leg};
  mostrar(p.item.titulo+' · '+leg.ficha+' · a seguir: '+p.proximo.titulo);
  if(player?.loadVideoById) player.loadVideoById(p.item.videoId,p.offsetSeg);
  else player=new YT.Player('palco',{width:'100%',height:'100%',videoId:p.item.videoId,
    playerVars:{autoplay:1,rel:0,start:p.offsetSeg,cc_load_policy:1,cc_lang_pref:'pt-BR',hl:'pt-BR'},
    events:{onStateChange:e=>{if(e.data===YT.PlayerState.ENDED)sintonizar();}}});
  timer=setTimeout(sintonizar,Math.max((p.fimEpochSeg-agora+2)*1000,5000));
}
setInterval(()=>{
  const el=document.getElementById('silent');
  if(!atual||atual.legenda.exibir!=='overlay-silent'||!atual.legenda.cues){el.textContent='';return;}
  const t=player?.getCurrentTime?player.getCurrentTime():atual.offsetSeg;
  const cue=atual.legenda.cues.find(c=>t>=c.inicioSeg&&t<c.fimSeg);
  el.textContent=cue?cue.texto:'';
},250);
window.onYouTubeIframeAPIReady=sintonizar;
if(window.YT?.Player) sintonizar();
</script></body></html>`;
writeFileSync(new URL("index.html", pub), html);
writeFileSync(new URL("player.html", pub), html);
console.log(`Pages: ${cat.itens?.length || 0} itens, ${itens.length} com duração, grade ${p ? "ativa" : "aguardando chave"}`);
