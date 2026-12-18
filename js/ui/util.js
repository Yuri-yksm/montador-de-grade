/** Escapa texto para inserir em HTML. */
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

export const $ = (id) => document.getElementById(id);

/** Carrega um script clássico (bibliotecas via CDN) uma única vez. */
const carregados = {};
export function carregarScript(src, erro) {
  return (carregados[src] ||= new Promise((ok, falha) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = () => {
      delete carregados[src];
      falha(new Error(erro));
    };
    document.head.appendChild(s);
  }));
}
