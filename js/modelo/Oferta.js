/**
 * Turmas oferecidas no semestre. Uma turma vale para todos os códigos
 * equivalentes ao código dela (ex.: turma da ECA servindo a um aluno da ECO).
 */
export class Oferta {
  /**
   * @param {object} dados conteúdo de data/oferta-AAAA-S.json
   * @param {import('./Equivalencias.js').Equivalencias} equivalencias
   */
  constructor({ semestre, horarios_de, paridade = {}, turmas = [] }, equivalencias) {
    this.semestre = semestre;
    this.horariosDe = horarios_de;
    this.paridade = paridade;
    this.equivalencias = equivalencias;
    this.porClasse = {};
    for (const [codigo, turma, professor, horarios, observacao, nome] of turmas) {
      const r = equivalencias.raiz(codigo);
      if (!this.porClasse[r]) this.porClasse[r] = { codigo, turma, professor, horarios, observacao, nome };
    }
  }

  /** Turma que atende este código (ou um equivalente), se houver. */
  turma(codigo) {
    return this.porClasse[this.equivalencias.raiz(codigo)];
  }

  /** 0 se o PPC tem turmas nos períodos pares neste semestre, 1 se nos ímpares. */
  paridadeDe(idCurriculo) {
    return this.paridade[idCurriculo] ?? 0;
  }
}
