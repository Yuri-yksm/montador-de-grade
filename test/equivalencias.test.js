import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Equivalencias } from '../js/modelo/Equivalencias.js';
import { Catalogo } from '../js/modelo/Catalogo.js';
import { dadosReais } from './ajuda.js';

test('equivalência é transitiva', () => {
  const eq = new Equivalencias([
    ['A', 'B'],
    ['B', 'C'],
  ]);
  assert.ok(eq.equivalentes('A', 'C'));
  assert.ok(!eq.equivalentes('A', 'D'));
});

test('código sem equivalência é a própria raiz', () => {
  assert.equal(new Equivalencias().raiz('X'), 'X');
});

test('Sistemas Embarcados do ECO 2017 equivale ao do ECO 2023', () => {
  const { catalogo } = dadosReais();
  assert.ok(catalogo.equivalencias.equivalentes('CPA1452', 'CPB1453'));
  assert.ok(catalogo.equivalentesEmOutros('CPB1453').includes('ECO 2017 CPA1452'));
});

test('importa marcações de outro PPC, incluindo combinações', () => {
  const ppcs = {
    a: {
      nome: 'A',
      sigla: 'A',
      optativas_min: 0,
      disciplinas: [
        ['A1', 'Um', 1, 60, [], [], 'b'],
        ['A2', 'Dois', 1, 60, [], [], 'b'],
      ],
    },
    b: {
      nome: 'B',
      sigla: 'B',
      optativas_min: 0,
      disciplinas: [
        ['B1', 'Um', 1, 60, [], [], 'b'],
        ['B2', 'Junta', 1, 60, [], [], 'b'],
      ],
    },
  };
  const cat = new Catalogo(ppcs, { pares: [['A1', 'B1']], combinacoes: [[['A1', 'A2'], 'B2']] });
  const novas = cat.importarMarcacoes(cat.curriculo('b'), new Set(), ['A1', 'A2']);
  assert.deepEqual(novas, ['B1', 'B2']);
  assert.deepEqual(cat.importarMarcacoes(cat.curriculo('b'), new Set(['B1']), ['A1']), []);
});
