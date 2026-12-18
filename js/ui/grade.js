import { DIAS, NOMES_DIAS, INICIO, FIM, slot } from '../modelo/horarios.js';
import { esc, $ } from './util.js';

/** Agrupa as matérias do plano por horário: { "seg11": ["CPB1411"], ... }. */
export function celulas(plano, oferta) {
  const cell = {};
  plano.materias.forEach((c) =>
    oferta.turma(c).horarios.forEach(([d, a]) => (cell[slot(d, a)] = cell[slot(d, a)] || []).push(c)),
  );
  return cell;
}

/** Aulas que aparecem na grade: as ocupadas e todas a partir da 11. */
export const aulasVisiveis = (cell) =>
  Object.keys(INICIO).filter((a) => DIAS.some((d) => cell[slot(d, a)]) || a > 10);

/**
 * Desenha a grade sugerida: tabela, agenda (celular), indicadores e listas.
 * @param {object} p
 */
export function desenharGrade({ plano, curriculo, oferta, forcadas, limite }) {
  const M = (c) => curriculo.get(c),
    cell = celulas(plano, oferta);
  $('tab').innerHTML =
    `<tr><th></th>${NOMES_DIAS.map((d) => `<th>${d}</th>`).join('')}</tr>` +
    aulasVisiveis(cell)
      .map(
        (a) =>
          `<tr><td class="h">${INICIO[a]}</td>${DIAS.map((d) => {
            const x = cell[slot(d, a)];
            return x
              ? `<td class="${x.length > 1 ? 'x' : 'c'}">${x.map((c) => esc(M(c).nome)).join(' / ')}</td>`
              : '<td></td>';
          }).join('')}</tr>`,
      )
      .join('');

  $('agenda').innerHTML = DIAS.map((d, i) => {
    const blocos = [];
    Object.keys(INICIO).forEach((a) => {
      const x = cell[slot(d, a)];
      if (!x) return;
      const k = x.join(),
        ult = blocos[blocos.length - 1];
      if (ult && ult.k == k && ult.e == +a - 1) ult.e = +a;
      else blocos.push({ k, x, s: +a, e: +a });
    });
    return `<div class="day"><h4>${NOMES_DIAS[i]}</h4>${blocos.length ? blocos.map((b) => `<div class="blk${b.x.length > 1 ? ' x' : ''}"><span class="hr">${INICIO[b.s]}–${FIM[b.e]}</span><span>${b.x.map((c) => esc(M(c).nome)).join(' / ')}<small>${b.x.map((c) => esc(oferta.turma(c).turma + ' · ' + oferta.turma(c).professor)).join(' / ')}</small></span></div>`).join('') : '<p class="note">Livre</p>'}</div>`;
  }).join('');

  $('tabres').textContent = `Grade (${plano.materias.length})`;
  const choques = Object.values(cell).filter((x) => x.length > 1).length;
  $('kpi').innerHTML =
    `<div><b>${plano.periodo}º</b>próximo período</div><div><b>${plano.materias.length}</b>matérias</div>` +
    `<div><b>${plano.optativasFeitas}h</b>de ${plano.optativasMin}h de optativas${plano.optativasFaltam ? '' : ' (completo)'}</div>` +
    `<div><b>${plano.cargaHoraria}h</b>de ${limite}h</div>` +
    `<div><b style="color:${choques ? 'var(--warn)' : 'var(--ok)'}">${choques}</b>choques</div>`;

  const item = (c, motivo, botao) => {
    const d = M(c),
      t = oferta.turma(c),
      et = plano.etiqueta(c),
      dv = curriculo.destrava(c);
    return `<li><strong>${esc(d.nome)}</strong><span class="tag">${d.periodo ? d.periodo + 'º' : 'optativa'}</span><span class="tag">${d.ch}h</span>${t ? `<span class="tag">${esc(t.turma)}</span>` : ''}${et ? `<span class="tag${et == 'próximo período' ? ' np' : ''}">${et}</span>` : ''}${dv >= 1 ? `<span class="tag">destrava ${Math.round(dv)}</span>` : ''}${botao}${motivo ? `<span class="why${/Choque|limite/.test(motivo) ? ' w' : ''}">${esc(motivo)}</span>` : ''}</li>`;
  };
  const botao = (c, v, t) => `<button data-f="${esc(c)}" data-v="${v}">${t}</button>`;
  $('in').innerHTML =
    plano.materias
      .map((c) =>
        item(
          c,
          (forcadas[c] == 1 ? 'Incluída por você. ' : '') + (oferta.turma(c).observacao || ''),
          botao(c, -1, 'Tirar'),
        ),
      )
      .join('') || '<li>Nada por enquanto.</li>';
  $('out').innerHTML =
    plano.deFora
      .map((c) =>
        item(c, plano.motivos[c], forcadas[c] == -1 ? botao(c, 0, 'Voltar') : botao(c, 1, 'Incluir')),
      )
      .join('') || '<li>Nenhuma.</li>';
  $('no').innerHTML = plano.semTurma.map((c) => item(c, '', ' ')).join('') || '<li>Nenhuma.</li>';
}
