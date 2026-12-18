/** Leitura do histórico escolar do SIGAA (texto já extraído do PDF). */

/** Situações que contam como aprovação. */
export const APROVADAS = new Set(['APR', 'APRN', 'CUMP', 'TRANS', 'DISP', 'INCORP', 'APROVADO', 'AP']);
/** Situações de matrícula em curso. */
export const CURSANDO = new Set(['MATR', 'MAT', 'CURS']);

/**
 * Extrai as linhas de disciplinas ("AAAA.S ... CÓDIGO ... SITUAÇÃO") e o currículo.
 * @param {string[]} linhas
 * @returns {{curriculo: {prefixo: string, ano: number} | null, linhas: {semestre: string, codigo: string, situacao: string}[]}}
 */
export function lerHistorico(linhas) {
  let curriculo = null;
  const rows = [];
  linhas.forEach((l) => {
    const m = l.match(/Curr[íi]culo:\s*([A-Z]+)\d*?(20\d\d)/);
    if (m && !curriculo) curriculo = { prefixo: m[1], ano: +m[2] };
    if (!/^\d{4}\.\d\b/.test(l)) return;
    const c = l.match(/\b([A-Z]{3})\s?(\d{4})\b/),
      t = l.trim().split(/\s+/).pop();
    if (c) rows.push({ semestre: l.slice(0, 6), codigo: c[1] + c[2], situacao: t });
  });
  return { curriculo, linhas: rows };
}

/**
 * Descobre o PPC pelo currículo do histórico (ex.: "CP142023" → ECO 2023):
 * o PPC mais recente do curso que não seja posterior ao ano do currículo.
 * @param {{prefixo: string, ano: number} | null} curriculo
 * @param {string[]} ids ids dos PPCs, como "eco2023"
 */
export function identificarPPC(curriculo, ids) {
  if (!curriculo) return null;
  const doCurso = ids.filter((k) => k.startsWith(curriculo.prefixo.startsWith('CP') ? 'eco' : 'eca'));
  const ano = doCurso
    .map((k) => +k.slice(3))
    .filter((v) => v <= curriculo.ano)
    .sort((a, b) => b - a)[0];
  return ano ? doCurso.find((k) => +k.slice(3) == ano) : null;
}

/** Texto curto para a situação. */
export function rotuloSituacao(s) {
  return APROVADAS.has(s)
    ? 'aprovada'
    : CURSANDO.has(s)
      ? 'cursando'
      : /^REP/.test(s)
        ? 'reprovada'
        : s.toLowerCase();
}

/**
 * Cruza o histórico com um currículo: o que conta como feito e em quais códigos marca.
 * Para cada código vale a última ocorrência, exceto se já houve aprovação antes.
 * @param {ReturnType<typeof lerHistorico>} historico
 * @param {import('./Curriculo.js').Curriculo} curriculo
 * @param {import('./Catalogo.js').Catalogo} catalogo
 * @param {boolean} contarCursando
 */
export function aplicarHistorico(historico, curriculo, catalogo, contarCursando) {
  const ultima = {};
  historico.linhas.forEach((r) => {
    const o = ultima[r.codigo];
    if (!o || !APROVADAS.has(o.situacao)) ultima[r.codigo] = r;
  });
  const linhas = Object.values(ultima).map((r) => {
    const ok = APROVADAS.has(r.situacao) || (contarCursando && CURSANDO.has(r.situacao));
    return { ...r, ok, alvos: catalogo.correspondentes(curriculo, r.codigo) };
  });
  const marcar = [...new Set(linhas.filter((r) => r.ok).flatMap((r) => r.alvos))];
  return { linhas, marcar, semEquivalente: linhas.filter((r) => r.ok && !r.alvos.length).length };
}
