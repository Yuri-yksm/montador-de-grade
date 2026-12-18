import { esc } from './util.js';

/**
 * Lista de matérias do currículo agrupada por período, com caixas de marcar.
 * @param {HTMLElement} el
 * @param {{curriculo: import('../modelo/Curriculo.js').Curriculo, catalogo: import('../modelo/Catalogo.js').Catalogo,
 *   feitas: Set<string>, filtro: string, abertos: Set<string>}} p
 */
export function desenharLista(el, { curriculo, catalogo, feitas, filtro, abertos }) {
  const f = filtro.trim().toLowerCase(),
    grupos = {};
  curriculo.disciplinas.forEach(({ codigo, nome, periodo }) => {
    if (f && !(nome.toLowerCase().includes(f) || codigo.toLowerCase().includes(f))) return;
    (grupos[periodo] = grupos[periodo] || []).push(codigo);
  });
  const largo = matchMedia('(min-width:1000px)').matches;
  el.innerHTML = Object.keys(grupos)
    .sort((a, b) => (+a || 99) - (+b || 99))
    .map((p) => {
      const cs = curriculo.doPeriodo(p),
        nd = cs.filter((d) => feitas.has(d.codigo)).length,
        aberto = f || largo || abertos.has(p);
      const itens = grupos[p]
        .map((c) => {
          const e = catalogo.equivalentesEmOutros(c);
          return `<label class="d"><input type="checkbox" data-c="${esc(c)}"${feitas.has(c) ? ' checked' : ''}><span>${esc(curriculo.get(c).nome)}${e.length ? `<span class="eq">equivale a ${esc(e.join(' · '))}</span>` : ''}</span><span class="cod">${esc(c)}</span></label>`;
        })
        .join('');
      return `<details class="pg" data-g="${p}"${aberto ? ' open' : ''}><summary><span class="pt">${+p ? p + 'º período' : 'Optativas'}</span><span class="cnt${nd == cs.length ? ' all' : ''}">${nd}/${cs.length}</span><button type="button" class="mk" data-p="${p}">${nd == cs.length ? 'Desmarcar' : 'Marcar'} todas</button></summary><div class="per">${itens}</div></details>`;
    })
    .join('');
}

/** Atualiza contadores e caixas sem redesenhar a lista (mantém a rolagem). */
export function sincronizarLista(el, curriculo, feitas) {
  el.querySelectorAll('details.pg').forEach((dt) => {
    const cs = curriculo.doPeriodo(dt.dataset.g),
      nd = cs.filter((d) => feitas.has(d.codigo)).length,
      todas = nd == cs.length;
    dt.querySelectorAll('input[data-c]').forEach((i) => (i.checked = feitas.has(i.dataset.c)));
    const ct = dt.querySelector('.cnt');
    ct.textContent = nd + '/' + cs.length;
    ct.className = 'cnt' + (todas ? ' all' : '');
    dt.querySelector('.mk').textContent = (todas ? 'Desmarcar' : 'Marcar') + ' todas';
  });
}
