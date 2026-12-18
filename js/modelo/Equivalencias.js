/**
 * Equivalências entre códigos de PPCs diferentes, agrupadas em classes
 * (union-find): se A = B e B = C, as três contam como a mesma matéria.
 */
export class Equivalencias {
  /** @param {[string, string][]} pares */
  constructor(pares = []) {
    this.pai = {};
    pares.forEach(([a, b]) => this.unir(a, b));
  }

  /** Representante da classe de um código. */
  raiz(x) {
    const pai = this.pai;
    while (pai[x] && pai[x] != x) x = pai[x] = pai[pai[x]] || pai[x];
    return x;
  }

  unir(a, b) {
    a = this.raiz(a);
    b = this.raiz(b);
    if (a != b) this.pai[b] = a;
  }

  equivalentes(a, b) {
    return this.raiz(a) == this.raiz(b);
  }
}
