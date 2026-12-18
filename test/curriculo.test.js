import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Curriculo } from '../js/modelo/Curriculo.js';

const c = new Curriculo('x', {
  nome: 'X',
  sigla: 'X',
  optativas_min: 60,
  disciplinas: [
    ['C1', 'Cálculo I', 1, 90, [], [], 'b'],
    ['C2', 'Cálculo II', 2, 60, ['C1'], [], 'b'],
    ['C3', 'Cálculo III', 3, 60, ['C2'], [], 'b'],
    ['OP', 'Optativa', 0, 60, ['C1'], [], 'o'],
  ],
});

test('peso "destrava" conta descendentes, optativas valem 0,2', () => {
  assert.equal(c.destrava('C1'), 2.2);
  assert.equal(c.destrava('C2'), 1);
  assert.equal(c.destrava('C3'), 0);
});

test('disciplina liberada só com pré-requisitos feitos', () => {
  assert.ok(c.get('C2').liberada(new Set(['C1'])));
  assert.ok(!c.get('C3').liberada(new Set(['C1'])));
});

test('horas de optativas cumpridas', () => {
  assert.equal(c.horasOptativas(new Set(['OP', 'C1'])), 60);
});
