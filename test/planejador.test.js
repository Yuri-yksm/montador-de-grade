import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Planejador } from '../js/modelo/Planejador.js';
import { slot } from '../js/modelo/horarios.js';
import { dadosReais } from './ajuda.js';

const { catalogo, oferta } = dadosReais();

/** Cenários: cada PPC com os períodos 1..k já feitos. */
function* cenarios() {
  for (const id of catalogo.ids)
    for (const k of [0, 1, 2, 4, 6]) {
      const cur = catalogo.curriculo(id);
      const feitas = new Set(
        cur.disciplinas.filter((d) => d.periodo > 0 && d.periodo <= k).map((d) => d.codigo),
      );
      for (const limite of [300, 420]) yield { cur, feitas, limite, nome: `${id}, até o ${k}º, ${limite}h` };
    }
}

for (const { cur, feitas, limite, nome } of cenarios()) {
  test(`grade válida: ${nome}`, () => {
    const pl = new Planejador(cur, oferta);
    const rec = pl.melhorPlano('rec', { feitas, limite });
    const pos = pl.melhorPlano('pos', { feitas, limite });
    for (const r of [rec, pos]) {
      // sem choque de horário
      const slots = r.materias.flatMap((c) => oferta.turma(c).horarios.map(([d, a]) => slot(d, a)));
      assert.equal(new Set(slots).size, slots.length, 'choque de horário');
      // dentro do limite e com a soma certa
      assert.ok(r.cargaHoraria <= limite);
      assert.equal(
        r.cargaHoraria,
        r.materias.reduce((t, c) => t + cur.get(c).ch, 0),
      );
      for (const c of r.materias) {
        const d = cur.get(c);
        assert.ok(!feitas.has(c), `${c} já foi feita`);
        assert.ok(d.liberada(feitas), `${c} sem pré-requisito`);
        // co-requisitos pendentes entram juntos
        for (const co of d.correquisitos)
          assert.ok(feitas.has(co) || r.materias.includes(co), `${c} sem ${co}`);
      }
    }
    // Possível nunca tem menos horas que o Recomendável
    assert.ok(pos.cargaHoraria >= rec.cargaHoraria);
  });
}

test('Sistemas Digitais e SD Experimentais entram juntas', () => {
  const cur = catalogo.curriculo('eco2023');
  const feitas = new Set(cur.disciplinas.filter((d) => d.periodo > 0 && d.periodo <= 3).map((d) => d.codigo));
  const r = new Planejador(cur, oferta).melhorPlano('rec', { feitas, limite: 600 });
  assert.equal(r.materias.includes('CPB1422'), r.materias.includes('CPB1423'));
});

test('matéria tirada pelo aluno não entra e ganha motivo', () => {
  const cur = catalogo.curriculo('eco2023');
  const pl = new Planejador(cur, oferta);
  const feitas = new Set(cur.doPeriodo(1).map((d) => d.codigo));
  const antes = pl.melhorPlano('rec', { feitas });
  const tirada = antes.materias[0];
  const depois = pl.melhorPlano('rec', { feitas, forcadas: { [tirada]: -1 } });
  assert.ok(!depois.materias.includes(tirada));
  assert.equal(depois.motivos[tirada], 'Você tirou da grade');
});

test('próximo período respeita a paridade das turmas do semestre', () => {
  const eco = new Planejador(catalogo.curriculo('eco2023'), oferta);
  const p = eco.proximoPeriodo(new Set());
  assert.equal(p % 2, oferta.paridadeDe('eco2023') % 2 === 0 ? 0 : 1);
});
