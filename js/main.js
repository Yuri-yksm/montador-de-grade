// Ponto de entrada do site: carrega os dados, monta o modelo e inicia a interface.
import { carregarDados } from './dados.js';
import { App } from './ui/App.js';

function preencherSemestre(oferta) {
  document.querySelectorAll('[data-sem]').forEach((el) => (el.textContent = oferta.semestre));
  document.querySelectorAll('[data-fonte]').forEach((el) => (el.textContent = oferta.horariosDe));
  document.title = `Montador de grade · ${oferta.semestre}`;
}

carregarDados()
  .then(({ catalogo, oferta }) => {
    preencherSemestre(oferta);
    new App(catalogo, oferta).iniciar();
  })
  .catch((e) => {
    console.error(e);
    const el = document.getElementById('erro');
    el.hidden = false;
    el.textContent = 'Não consegui carregar os dados do site. ' + e.message;
  });
