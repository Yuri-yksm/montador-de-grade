import { aplicarHistorico, rotuloSituacao } from '../modelo/Historico.js';
import { esc } from './util.js';

/**
 * Mostra a tabela do histórico lido e devolve os códigos que serão marcados.
 * @returns {string[]}
 */
export function desenharHistorico(el, { historico, curriculo, catalogo, contarCursando }) {
  const r = aplicarHistorico(historico, curriculo, catalogo, contarCursando);
  el.innerHTML = `<p class="hsum"><b>${r.linhas.length}</b> matérias lidas · <b>${r.marcar.length}</b> para marcar no ${esc(curriculo.nome)}${r.semEquivalente ? ` · <b>${r.semEquivalente}</b> sem equivalente neste PPC` : ''}</p>
 <div class="scroll"><table class="stack"><thead><tr><th>Semestre</th><th>Código</th><th>Matéria</th><th>Situação</th><th>Marca no seu PPC</th></tr></thead><tbody>${r.linhas
   .map(
     (l) =>
       `<tr class="${l.ok ? (l.alvos.length ? 'hok' : 'hmiss') : 'hno'}"><td>${esc(l.semestre)}</td><td>${esc(l.codigo)}</td><td>${esc(catalogo.nome(l.codigo))}</td><td>${esc(rotuloSituacao(l.situacao))} (${esc(l.situacao)})</td><td>${l.ok ? (l.alvos.length ? esc(l.alvos.join(', ')) : 'sem equivalente') : 'não marca'}</td></tr>`,
   )
   .join('')}</tbody></table></div>`;
  return r.marcar;
}
