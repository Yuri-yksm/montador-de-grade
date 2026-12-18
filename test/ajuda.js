// Carrega os dados reais de /data para os testes.
import { readFileSync } from 'node:fs';
import { Catalogo } from '../js/modelo/Catalogo.js';
import { Oferta } from '../js/modelo/Oferta.js';

const ler = (f) => JSON.parse(readFileSync(new URL('../' + f, import.meta.url), 'utf8'));

export function dadosReais() {
  const cfg = ler('data/config.json');
  const catalogo = new Catalogo(ler('data/ppcs.json'), ler('data/equivalencias.json'));
  const oferta = new Oferta(ler(cfg.oferta_atual), catalogo.equivalencias);
  return { catalogo, oferta };
}
