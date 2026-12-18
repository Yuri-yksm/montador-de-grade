// Aviso para quem abre o index.html direto do disco (módulos ES não carregam por file://).
if (location.protocol === 'file:') {
  const e = document.getElementById('erro');
  e.hidden = false;
  e.textContent =
    'Abra o site por um servidor local (veja o README): navegadores não carregam módulos direto do disco.';
}
