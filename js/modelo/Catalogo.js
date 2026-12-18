import { Curriculo } from './Curriculo.js';
import { Equivalencias } from './Equivalencias.js';

/** Todos os PPCs juntos, com as equivalências entre eles. */
export class Catalogo {
  /**
   * @param {object} ppcs conteúdo de data/ppcs.json
   * @param {{pares: [string,string][], combinacoes: [string[], string][]}} equivalencias
   */
  constructor(ppcs, { pares = [], combinacoes = [] } = {}) {
    this.equivalencias = new Equivalencias(pares);
    this.combinacoes = combinacoes;
    /** @type {Map<string, Curriculo>} */
    this.curriculos = new Map(Object.entries(ppcs).map(([id, p]) => [id, new Curriculo(id, p)]));
    this.ppcDoCodigo = {};
    this.classes = {};
    for (const c of this.curriculos.values())
      for (const d of c.disciplinas) {
        this.ppcDoCodigo[d.codigo] = c.id;
        const r = this.equivalencias.raiz(d.codigo);
        (this.classes[r] = this.classes[r] || []).push(d.codigo);
      }
  }

  get ids() {
    return [...this.curriculos.keys()];
  }

  /** @returns {Curriculo} */
  curriculo(id) {
    return this.curriculos.get(id);
  }

  raiz(codigo) {
    return this.equivalencias.raiz(codigo);
  }

  /** Códigos equivalentes em outros PPCs, no formato "ECO 2017 CPA1452". */
  equivalentesEmOutros(codigo) {
    const dono = this.ppcDoCodigo[codigo];
    return (this.classes[this.raiz(codigo)] || [])
      .filter((x) => this.ppcDoCodigo[x] != dono)
      .map((x) => this.curriculo(this.ppcDoCodigo[x]).sigla + ' ' + x);
  }

  /** Nome de um código em qualquer PPC. */
  nome(codigo) {
    const id = this.ppcDoCodigo[codigo];
    return id ? this.curriculo(id).get(codigo).nome : '';
  }

  /** Códigos deste currículo que correspondem a um código de qualquer PPC. */
  correspondentes(curriculo, codigo) {
    if (curriculo.tem(codigo)) return [codigo];
    const r = this.raiz(codigo);
    return curriculo.codigos.filter((c) => this.raiz(c) == r);
  }

  /**
   * Matérias de `curriculo` que podem ser marcadas a partir do que foi cursado em outros PPCs.
   * @param {Curriculo} curriculo
   * @param {Set<string>} feitas marcações atuais neste currículo
   * @param {Iterable<string>} deOutros códigos marcados nos outros PPCs
   * @returns {string[]} códigos novos, na ordem do currículo
   */
  importarMarcacoes(curriculo, feitas, deOutros) {
    const outros = [...new Set(deOutros)];
    const raizes = new Set(outros.map((c) => this.raiz(c)));
    const novas = [];
    const tem = (c) => feitas.has(c) || novas.includes(c);
    for (const c of curriculo.codigos) if (!tem(c) && raizes.has(this.raiz(c))) novas.push(c);
    for (const [origem, alvo] of this.combinacoes)
      if (curriculo.tem(alvo) && !tem(alvo) && origem.every((s) => raizes.has(this.raiz(s))))
        novas.push(alvo);
    return novas;
  }
}
