import { Disciplina } from './Disciplina.js';

/** Um PPC: a lista de disciplinas com períodos, cargas e requisitos. */
export class Curriculo {
  /**
   * @param {string} id ex.: "eco2023"
   * @param {object} dados entrada de data/ppcs.json
   */
  constructor(id, { nome, sigla, optativas_min, disciplinas }) {
    this.id = id;
    this.nome = nome;
    this.sigla = sigla;
    this.optativasMin = optativas_min;
    /** @type {Disciplina[]} */
    this.disciplinas = disciplinas.map((d) => (d instanceof Disciplina ? d : Disciplina.deLinha(d)));
    this.porCodigo = new Map(this.disciplinas.map((d) => [d.codigo, d]));
    this.pesos = this.#calcularPesos();
  }

  tem(codigo) {
    return this.porCodigo.has(codigo);
  }

  /** @returns {Disciplina} */
  get(codigo) {
    return this.porCodigo.get(codigo);
  }

  get codigos() {
    return this.disciplinas.map((d) => d.codigo);
  }

  doPeriodo(p) {
    return this.disciplinas.filter((d) => d.periodo == p);
  }

  /**
   * Quantas matérias dependem desta, direta ou indiretamente (optativas valem 0,2).
   * Usado no desempate: escolher primeiro o que destrava mais o resto do curso.
   */
  destrava(codigo) {
    return this.pesos[codigo] || 0;
  }

  /** Horas de optativas já cumpridas. */
  horasOptativas(feitas) {
    return this.disciplinas.filter((d) => d.optativa && feitas.has(d.codigo)).reduce((t, d) => t + d.ch, 0);
  }

  #calcularPesos() {
    const filhos = {};
    this.disciplinas.forEach((d) =>
      d.prerequisitos.forEach((p) => (filhos[p] = filhos[p] || []).push(d.codigo)),
    );
    const pesos = {};
    for (const d of this.disciplinas) {
      const vistos = new Set(),
        pilha = [d.codigo];
      while (pilha.length)
        (filhos[pilha.pop()] || []).forEach((k) => {
          if (!vistos.has(k) && this.tem(k)) {
            vistos.add(k);
            pilha.push(k);
          }
        });
      pesos[d.codigo] = [...vistos].reduce((t, k) => t + (this.get(k).optativa ? 0.2 : 1), 0);
    }
    return pesos;
  }
}
