/** Uma disciplina de um PPC. */
export class Disciplina {
  /**
   * @param {object} d
   * @param {string} d.codigo
   * @param {string} d.nome
   * @param {number} d.periodo 0 para optativas
   * @param {number} d.ch carga horária em horas
   * @param {string[]} d.prerequisitos
   * @param {string[]} d.correquisitos
   * @param {'b'|'o'} d.tipo b = obrigatória, o = optativa
   */
  constructor({ codigo, nome, periodo, ch, prerequisitos = [], correquisitos = [], tipo = 'b' }) {
    this.codigo = codigo;
    this.nome = nome;
    this.periodo = periodo;
    this.ch = ch;
    this.prerequisitos = prerequisitos;
    this.correquisitos = correquisitos;
    this.tipo = tipo;
  }

  /** Cria a partir de uma linha de data/ppcs.json: [codigo, nome, periodo, ch, pre, co, tipo]. */
  static deLinha([codigo, nome, periodo, ch, prerequisitos, correquisitos, tipo]) {
    return new Disciplina({ codigo, nome, periodo, ch, prerequisitos, correquisitos, tipo });
  }

  get optativa() {
    return this.tipo === 'o';
  }

  /** Todos os pré-requisitos estão entre as matérias já feitas? */
  liberada(feitas) {
    return this.prerequisitos.every((p) => feitas.has(p));
  }
}
