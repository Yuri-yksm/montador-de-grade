import { Catalogo } from './modelo/Catalogo.js';
import { Oferta } from './modelo/Oferta.js';

const getJSON = async (url) => {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`não consegui carregar ${url} (${r.status})`);
  return r.json();
};

/**
 * Carrega os arquivos de /data e monta o modelo.
 * @returns {Promise<{catalogo: Catalogo, oferta: Oferta}>}
 */
export async function carregarDados(base = 'data/') {
  const cfg = await getJSON(base + 'config.json');
  const [ppcs, equivalencias, oferta] = await Promise.all([
    getJSON(base + 'ppcs.json'),
    getJSON(base + 'equivalencias.json'),
    getJSON(cfg.oferta_atual),
  ]);
  const catalogo = new Catalogo(ppcs, equivalencias);
  return { catalogo, oferta: new Oferta(oferta, catalogo.equivalencias) };
}
