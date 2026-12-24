import { test } from "node:test";
import assert from "node:assert/strict";
import { programaEm, gradeJanela, epgXml } from "../src/grade.js";

const itens = [
  { videoId: "a", titulo: "A", duracaoSeg: 600 },
  { videoId: "b", titulo: "B", duracaoSeg: 300 },
  { videoId: "c", titulo: "C", duracaoSeg: 900 },
];
const ancora = 1735689600;

test("entra no meio do programa pelo relógio", () => {
  const p = programaEm(itens, ancora, ancora + 650);
  assert.equal(p.item.videoId, "b");
  assert.equal(p.offsetSeg, 50);
  assert.equal(p.proximo.videoId, "c");
});

test("determinística: mesmo instante, mesmo programa; ciclo repete", () => {
  const t = ancora + 123456;
  assert.deepEqual(programaEm(itens, ancora, t), programaEm(itens, ancora, t));
  assert.equal(programaEm(itens, ancora, t).item.videoId, programaEm(itens, ancora, t + 1800).item.videoId);
});

test("janela e EPG sem buracos", () => {
  const g = gradeJanela(itens, ancora, ancora, ancora + 3600);
  for (let i = 1; i < g.length; i++) assert.equal(g[i].inicioEpochSeg, g[i - 1].fimEpochSeg);
  const xml = epgXml({ id: "yt", nome: "Teste" }, itens, ancora, ancora, 1);
  assert.match(xml, /<programme /);
  assert.match(xml, /<title lang="pt">A<\/title>/);
});
