// Confere se os arquivos de /data estão consistentes antes de publicar.
// Uso: node scripts/validar-dados.mjs
import { readFileSync } from 'node:fs';

const ler = (f) => JSON.parse(readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const cfg = ler('data/config.json');
const ppcs = ler('data/ppcs.json');
const eq = ler('data/equivalencias.json');
const oferta = ler(cfg.oferta_atual);

const erros = [];
const avisos = [];
const codigos = new Set();
const DIAS = new Set(['seg', 'ter', 'qua', 'qui', 'sex']);

for (const [id, p] of Object.entries(ppcs)) {
  if (!p.nome || !p.sigla || typeof p.optativas_min !== 'number') erros.push(`${id}: falta nome, sigla ou optativas_min`);
  const meus = new Set(p.disciplinas.map((d) => d[0]));
  for (const [cod, nome, per, ch, pre, co, tipo] of p.disciplinas) {
    if (codigos.has(cod)) erros.push(`${id}: código ${cod} repetido`);
    codigos.add(cod);
    if (!nome || !Number.isInteger(per) || !(ch > 0)) erros.push(`${id} ${cod}: nome, período ou CH inválido`);
    if (!['b', 'o'].includes(tipo)) erros.push(`${id} ${cod}: tipo deve ser "b" ou "o"`);
    for (const r of [...pre, ...co]) if (!meus.has(r)) erros.push(`${id} ${cod}: requisito ${r} não existe neste PPC`);
  }
  if (!(id in oferta.paridade)) erros.push(`${id}: sem paridade na oferta ${oferta.semestre}`);
}

for (const [a, b] of eq.pares) for (const c of [a, b]) if (!codigos.has(c)) avisos.push(`equivalência cita ${c}, que não está em nenhum PPC`);
for (const [orig, alvo] of eq.combinacoes) for (const c of [...orig, alvo]) if (!codigos.has(c)) avisos.push(`combinação cita ${c}, que não está em nenhum PPC`);

for (const [cod, turma, , horarios] of oferta.turmas) {
  if (!codigos.has(cod)) avisos.push(`turma ${turma}: ${cod} não está em nenhum PPC`);
  for (const [dia, aula] of horarios) if (!DIAS.has(dia) || !(aula >= 9 && aula <= 16)) erros.push(`turma ${turma} ${cod}: horário inválido ${dia} ${aula}`);
}

avisos.forEach((a) => console.warn('aviso:', a));
erros.forEach((e) => console.error('erro:', e));
console.log(`${Object.keys(ppcs).length} PPCs, ${codigos.size} disciplinas, ${eq.pares.length} equivalências, ${oferta.turmas.length} turmas em ${oferta.semestre}.`);
process.exit(erros.length ? 1 : 0);
