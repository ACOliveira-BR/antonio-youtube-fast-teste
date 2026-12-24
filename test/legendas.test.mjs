import { test } from "node:test";
import assert from "node:assert";
import { decidirLegenda, pareamentoForte, cueEm, webvtt } from "../src/legendas.js";

const cues = [{ inicioSeg: 10, fimSeg: 12, texto: "Olá" }, { inicioSeg: 20, fimSeg: 23, texto: "Mundo" }];

test("CC oficial vence tudo", () => {
  const d = decidirLegenda({ duracaoSeg: 3600, legenda: { ccPtBr: true, whisper: { cues } } });
  assert.equal(d.origem, "cc-oficial"); assert.equal(d.exibir, "embed-cc");
});
test("OpenSubtitles só com pareamento forte", () => {
  const item = { duracaoSeg: 3600, imdbId: "tt1", legenda: { opensubtitles: { imdbId: "tt1", duracaoSeg: 3601, cues } } };
  assert.equal(decidirLegenda(item).origem, "opensubtitles");
  item.legenda.opensubtitles.duracaoSeg = 3400; // outro corte
  assert.equal(decidirLegenda(item).origem, "nenhuma");
  assert.equal(pareamentoForte({ duracaoSeg: 3600 }, { duracaoSeg: 3600 }), false); // sem identidade
});
test("Whisper declarado como automática", () => {
  const d = decidirLegenda({ duracaoSeg: 3600, legenda: { whisper: { cues } } });
  assert.match(d.ficha, /automática/);
});
test("cue pela grade com delay", () => {
  assert.equal(cueEm(cues, 11).texto, "Olá");
  assert.equal(cueEm(cues, 15), null);
  assert.equal(cueEm(cues, 13, 2).texto, "Olá");
});
test("WebVTT com origem", () => {
  const v = webvtt(cues, "whisper-automatica");
  assert.match(v, /^WEBVTT/); assert.match(v, /00:00:10\.000 --> 00:00:12\.000/); assert.match(v, /automática/);
});
