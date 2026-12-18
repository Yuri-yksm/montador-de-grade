import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerHistorico, identificarPPC, aplicarHistorico } from '../js/modelo/Historico.js';
import { dadosReais } from './ajuda.js';

const LINHAS = [
  'Currículo: CP142023',
  '2026.2 CPB1401 Introdução a Engenharia de Computação 15 9,0 APR',
  '2026.2 CPB1404 Cálculo I 90 3,0 REP',
  '2027.1 CPB1404 Cálculo I 90 -- MATR',
  '2026.2 CPA1452 Sistemas Embarcados 45 8,0 APR',
];

test('lê linhas e currículo do histórico do SIGAA', () => {
  const h = lerHistorico(LINHAS);
  assert.deepEqual(h.curriculo, { prefixo: 'CP', ano: 2023 });
  assert.equal(h.linhas.length, 4);
  assert.deepEqual(h.linhas[0], { semestre: '2026.2', codigo: 'CPB1401', situacao: 'APR' });
});

test('identifica o PPC pelo currículo', () => {
  const ids = ['eco2023', 'eco2017', 'eca2020', 'eca2023', 'eca2026'];
  assert.equal(identificarPPC({ prefixo: 'CP', ano: 2023 }, ids), 'eco2023');
  assert.equal(identificarPPC({ prefixo: 'CP', ano: 2019 }, ids), 'eco2017');
  assert.equal(identificarPPC({ prefixo: 'EC', ano: 2024 }, ids), 'eca2023');
  assert.equal(identificarPPC(null, ids), null);
});

test('marca aprovadas, cursando só se pedido, e mapeia equivalentes', () => {
  const { catalogo } = dadosReais();
  const cur = catalogo.curriculo('eco2023');
  const h = lerHistorico(LINHAS);
  const sem = aplicarHistorico(h, cur, catalogo, false);
  assert.deepEqual(sem.marcar.sort(), ['CPB1401', 'CPB1453']);
  const com = aplicarHistorico(h, cur, catalogo, true);
  assert.ok(com.marcar.includes('CPB1404'));
});
