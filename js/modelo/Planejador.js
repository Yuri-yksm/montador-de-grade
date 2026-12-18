import { slot } from './horarios.js';

/** Limite de nós da busca, para a página nunca travar. */
const MAX_NOS = 2_000_000;

/**
 * Monta a grade sugerida para um aluno num currículo e numa oferta.
 *
 * Modos:
 * - "rec" (Recomendável): primeiro o máximo de horas do período da turma do aluno,
 *   depois obrigatórias, depois o total de horas.
 * - "pos" (Possível): o máximo de horas que cabe sem choque.
 * Em empate, ganha a combinação que destrava mais matérias à frente.
 */
export class Planejador {
  /**
   * @param {import('./Curriculo.js').Curriculo} curriculo
   * @param {import('./Oferta.js').Oferta} oferta
   */
  constructor(curriculo, oferta) {
    this.curriculo = curriculo;
    this.oferta = oferta;
  }

  /**
   * Período em que o aluno deveria estar: o seguinte ao último período com pelo menos
   * metade das matérias feitas, ajustado para a paridade das turmas do semestre.
   */
  proximoPeriodo(feitas) {
    let n = 1;
    for (let p = 1; p <= 10; p++) {
      const cs = this.curriculo.doPeriodo(p);
      if (cs.filter((d) => feitas.has(d.codigo)).length * 2 >= cs.length) n = p + 1;
    }
    if (n % 2 != this.oferta.paridadeDe(this.curriculo.id) % 2) n++;
    return Math.min(n, 10);
  }

  /**
   * Plano do modo pedido. No Possível, nunca devolve menos horas que o Recomendável.
   * @param {'rec'|'pos'} modo
   * @param {OpcoesPlano} opcoes
   */
  melhorPlano(modo, opcoes) {
    const r = this.planejar(modo, opcoes);
    if (modo != 'pos') return r;
    const r2 = this.planejar('rec', opcoes);
    return r2.cargaHoraria > r.cargaHoraria ? Object.assign(r2, { motivos: r.motivos }) : r;
  }

  /**
   * @typedef {object} OpcoesPlano
   * @property {Set<string>} feitas matérias já cursadas
   * @property {number} [limite] carga horária máxima (padrão 420)
   * @property {boolean} [incluirOptativas] (padrão true)
   * @property {number} [periodo] próximo período; vazio = automático
   * @property {Record<string, 1|-1>} [forcadas] 1 = incluir, -1 = tirar
   */

  /**
   * @param {'rec'|'pos'} modo
   * @param {OpcoesPlano} opcoes
   */
  planejar(modo, { feitas, limite, incluirOptativas = true, periodo, forcadas = {} }) {
    const C = this.curriculo,
      M = (c) => C.get(c),
      turma = (c) => this.oferta.turma(c);
    const L = +limite || 420,
      NP = +periodo || this.proximoPeriodo(feitas),
      REC = modo == 'rec';
    const optDone = C.horasOptativas(feitas),
      optRem = Math.max(0, C.optativasMin - optDone);

    const elegiveis = C.codigos.filter(
      (c) => !feitas.has(c) && M(c).liberada(feitas) && (!M(c).optativa || (incluirOptativas && optRem > 0)),
    );
    const offered = elegiveis.filter((c) => turma(c)),
      semTurma = elegiveis.filter((c) => !turma(c));

    // prioridade: 3 = período da turma, 2 = adiantada ou optativa, 1 = atrasada
    const pri = (c) => {
      const p = M(c).periodo;
      return p == NP ? 3 : !p || p > NP ? 2 : 1;
    };
    const val = (c) => C.destrava(c) * 100 + pri(c) * 10;
    const why = {};
    offered.forEach((c) => {
      if (forcadas[c] == -1) why[c] = 'Você tirou da grade';
    });

    // unidades: matéria + co-requisitos que ainda faltam (fechamento)
    const clo = (c) => {
      const s = new Set([c]),
        st = [c];
      while (st.length)
        M(st.pop()).correquisitos.forEach((x) => {
          if (!feitas.has(x) && !s.has(x)) {
            s.add(x);
            st.push(x);
          }
        });
      return [...s];
    };
    const units = [],
      seen = new Set();
    for (const c of offered) {
      if (why[c]) continue;
      const u = clo(c),
        k = u.slice().sort().join();
      const bad = u.find((x) => !offered.includes(x) || why[x]);
      if (bad) {
        why[c] = bad == c ? why[c] : 'Precisa cursar junto ' + M(bad).nome;
        continue;
      }
      if (!seen.has(k)) {
        seen.add(k);
        units.push(u);
      }
    }

    const slots = (c) => turma(c).horarios.map(([d, a]) => slot(d, a));
    const isO = (c) => M(c).optativa;
    const soma = (f) => (u) => u.reduce((t, c) => t + f(c), 0);
    const H = soma((c) => M(c).ch),
      OH = soma((c) => (isO(c) ? M(c).ch : 0)),
      BH = soma((c) => (isO(c) ? 0 : M(c).ch)),
      NH = soma((c) => (pri(c) == 3 ? M(c).ch : 0)),
      V = soma(val);

    const fixed = new Set(units.filter((u) => u.some((c) => forcadas[c] == 1)).flat());
    const free = units.filter((u) => !u.every((c) => fixed.has(c)));
    free.sort((a, b) => (REC ? NH(b) - NH(a) || BH(b) - BH(a) : H(b) - H(a)) || V(b) - V(a));

    // objetivo lexicográfico, codificado em um número
    const obj = (h, nh, bh) => (REC ? nh * 1e8 + bh * 1e4 + h : h * 1e4 + bh);
    const pick = new Set(),
      used = new Set();
    for (const c of fixed) {
      pick.add(c);
      slots(c).forEach((s) => used.add(s));
    }
    const fx = [...fixed];
    const [h0, n0, s0, b0, o0] = [H(fx), NH(fx), V(fx), BH(fx), OH(fx)];

    // somas dos sufixos, para o limite superior da poda
    const suf = [];
    for (let i = free.length, a = [0, 0, 0, 0]; i >= 0; i--) {
      suf[i] = a.slice();
      if (i) {
        const u = free[i - 1];
        a = [a[0] + H(u), a[1] + NH(u), a[2] + V(u), a[3] + BH(u)];
      }
    }

    // branch and bound sobre as unidades
    let best = [...pick],
      bo = obj(h0, n0, b0),
      bs = s0,
      nodes = 0;
    const rec = (i, h, nh, bh, oh, s) => {
      if (++nodes > MAX_NOS) return;
      const o = obj(h, nh, bh);
      if (o > bo || (o == bo && s > bs)) {
        bo = o;
        bs = s;
        best = [...pick];
      }
      if (i >= free.length) return;
      const ub = obj(Math.min(L, h + suf[i][0]), nh + suf[i][1], Math.min(L, bh + suf[i][3]));
      if (ub < bo || (ub == bo && s + suf[i][2] <= bs)) return;
      const add = free[i].filter((c) => !pick.has(c)),
        ss = add.flatMap(slots),
        dh = H(add),
        dO = OH(add);
      if (
        add.length &&
        h + dh <= L &&
        (!dO || oh < optRem) &&
        ss.every((x) => !used.has(x)) &&
        new Set(ss).size == ss.length
      ) {
        add.forEach((c) => pick.add(c));
        ss.forEach((x) => used.add(x));
        rec(i + 1, h + dh, nh + NH(add), bh + BH(add), oh + dO, s + V(add));
        add.forEach((c) => pick.delete(c));
        ss.forEach((x) => used.delete(x));
      }
      rec(i + 1, h, nh, bh, oh, s);
    };
    rec(0, h0, n0, b0, o0, s0);

    // explica por que cada matéria possível ficou de fora
    const occ = {};
    best.forEach((c) => slots(c).forEach((s) => (occ[s] = occ[s] || c)));
    const ch = H(best);
    for (const c of offered)
      if (!best.includes(c) && !why[c]) {
        const u = clo(c),
          b = u
            .flatMap(slots)
            .map((s) => occ[s])
            .find((x) => x && !u.includes(x));
        const ex =
          u.length > 1
            ? ' (junto com ' +
              u
                .filter((x) => x != c)
                .map((x) => M(x).nome)
                .join(', ') +
              ')'
            : '';
        why[c] =
          isO(c) && OH(best) >= optRem
            ? 'Optativas suficientes para completar o mínimo'
            : b
              ? 'Choque de horário com ' + M(b).nome + ex
              : ch + H(u.filter((x) => !best.includes(x))) > L
                ? `Passaria do limite de ${L}h` + ex
                : REC
                  ? 'Ficou de fora para priorizar o próximo período'
                  : 'Ficou de fora para manter mais horas na grade';
      }

    return {
      materias: best,
      cargaHoraria: ch,
      motivos: why,
      semTurma,
      deFora: offered.filter((c) => !best.includes(c)),
      periodo: NP,
      etiqueta: (c) => (pri(c) == 3 ? 'próximo período' : pri(c) == 1 ? 'atrasada' : ''),
      optativasFeitas: optDone,
      optativasFaltam: optRem,
      optativasMin: C.optativasMin,
    };
  }
}
