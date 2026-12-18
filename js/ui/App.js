import { Planejador } from '../modelo/Planejador.js';
import { lerHistorico, identificarPPC } from '../modelo/Historico.js';
import { $, esc } from './util.js';
import { desenharLista, sincronizarLista } from './lista.js';
import { desenharGrade } from './grade.js';
import { desenharHistorico } from './historico.js';
import { linhasDoPdf } from './leitorPdf.js';
import { gerarPdf } from './pdf.js';

const CHAVE = 'grade-v1';
const PPC_PADRAO = 'eco2023';

/** Liga o modelo à página: estado, armazenamento local e eventos. */
export class App {
  /**
   * @param {import('../modelo/Catalogo.js').Catalogo} catalogo
   * @param {import('../modelo/Oferta.js').Oferta} oferta
   */
  constructor(catalogo, oferta) {
    this.catalogo = catalogo;
    this.oferta = oferta;
    /** marcações por PPC: { eco2023: [...códigos] } */
    this.marcacoes = {};
    this.feitas = new Set();
    this.forcadas = {};
    this.modo = 'rec';
    this.abertos = new Set();
    this.historico = null;
    this.paraMarcar = [];
    /** marcações guardadas pelo Limpar tudo, para o Desfazer */
    this.antesDeLimpar = null;
  }

  iniciar() {
    const salvo = this.#lerSalvo();
    this.marcacoes = salvo.DONE || {};
    if (salvo.done && !this.marcacoes.eco2023) this.marcacoes.eco2023 = salvo.done;
    this.forcadas = salvo.force || {};
    if (salvo.lim) $('lim').value = salvo.lim;
    if (salvo.opt === false) $('opt').checked = false;
    if (salvo.per) $('per').value = salvo.per;
    if (salvo.mode) this.modo = salvo.mode;
    $('ppc').innerHTML = this.catalogo.ids
      .map((id) => `<option value="${id}">${esc(this.catalogo.curriculo(id).nome)}</option>`)
      .join('');
    this.usarPPC(salvo.ppc || PPC_PADRAO);
    this.#ligarEventos();
    this.mostrarAba(location.hash == '#grade' ? 'res' : location.hash == '#historico' ? 'hist' : 'sel');
    this.desenharLista();
    this.desenharPlano();
  }

  // ---------- estado ----------

  usarPPC(id) {
    this.curriculo = this.catalogo.curriculo(id) || this.catalogo.curriculo(PPC_PADRAO);
    this.planejador = new Planejador(this.curriculo, this.oferta);
    $('ppc').value = this.curriculo.id;
    this.feitas = new Set(this.marcacoes[this.curriculo.id] || []);
  }

  #lerSalvo() {
    try {
      return JSON.parse(localStorage.getItem(CHAVE) || '{}');
    } catch (e) {
      return {};
    }
  }

  salvar() {
    this.marcacoes[this.curriculo.id] = [...this.feitas];
    try {
      localStorage.setItem(
        CHAVE,
        JSON.stringify({
          DONE: this.marcacoes,
          ppc: this.curriculo.id,
          force: this.forcadas,
          lim: +$('lim').value,
          opt: $('opt').checked,
          per: $('per').value,
          mode: this.modo,
        }),
      );
    } catch (e) {}
  }

  esconderDesfazer() {
    this.antesDeLimpar = null;
    $('desfazer').hidden = true;
  }

  plano() {
    return this.planejador.melhorPlano(this.modo, {
      feitas: this.feitas,
      limite: +$('lim').value,
      incluirOptativas: $('opt').checked,
      periodo: +$('per').value,
      forcadas: this.forcadas,
    });
  }

  importarDeOutrosPPCs() {
    const deOutros = Object.entries(this.marcacoes)
      .filter(([k]) => k != this.curriculo.id)
      .flatMap(([, v]) => v);
    const novas = this.catalogo.importarMarcacoes(this.curriculo, this.feitas, deOutros);
    novas.forEach((c) => this.feitas.add(c));
    $('imsg').textContent = novas.length
      ? `${novas.length} matérias marcadas a partir dos outros PPCs.`
      : 'Nada novo para trazer dos outros PPCs.';
  }

  // ---------- desenho ----------

  desenharLista() {
    desenharLista($('list'), {
      curriculo: this.curriculo,
      catalogo: this.catalogo,
      feitas: this.feitas,
      filtro: $('q').value,
      abertos: this.abertos,
    });
  }

  desenharPlano() {
    $('modes')
      .querySelectorAll('button')
      .forEach((b) => (b.className = b.dataset.m == this.modo ? 'pri' : ''));
    $('mnote').textContent =
      this.modo == 'rec'
        ? 'Segue a turma do seu curso: tudo o que der do período em que você deveria estar, depois completa as horas.'
        : 'O máximo de horas que dá pra encaixar, sem choque.';
    desenharGrade({
      plano: this.plano(),
      curriculo: this.curriculo,
      oferta: this.oferta,
      forcadas: this.forcadas,
      limite: +$('lim').value,
    });
  }

  atualizar() {
    this.salvar();
    this.desenharPlano();
  }

  mostrarAba(v) {
    document.body.dataset.v = v;
    $('tabsel').className = v == 'sel' ? 'on' : '';
    $('tabhist').className = v == 'hist' ? 'on' : '';
    $('tabres').className = v == 'res' ? 'on' : '';
    scrollTo(0, 0);
    try {
      history.replaceState(
        null,
        '',
        v == 'res' ? '#grade' : v == 'hist' ? '#historico' : location.pathname + location.search,
      );
    } catch (e) {}
  }

  mostrarHistorico() {
    if (!this.historico) {
      $('hres').innerHTML = '';
      $('happly').hidden = true;
      return;
    }
    this.paraMarcar = desenharHistorico($('hres'), {
      historico: this.historico,
      curriculo: this.curriculo,
      catalogo: this.catalogo,
      contarCursando: $('hcur').checked,
    });
    $('happly').hidden = !this.paraMarcar.length;
    $('happly').textContent = `Marcar ${this.paraMarcar.length} matérias`;
  }

  // ---------- eventos ----------

  #ligarEventos() {
    const list = $('list');
    list.addEventListener('change', (e) => {
      const c = e.target.dataset.c;
      if (!c) return;
      e.target.checked ? this.feitas.add(c) : this.feitas.delete(c);
      sincronizarLista(list, this.curriculo, this.feitas);
      this.atualizar();
    });
    list.addEventListener(
      'toggle',
      (e) => {
        const g = e.target.dataset && e.target.dataset.g;
        if (g != null) e.target.open ? this.abertos.add(g) : this.abertos.delete(g);
      },
      true,
    );
    list.addEventListener('click', (e) => {
      const p = e.target.dataset.p;
      if (p == null) return;
      e.preventDefault();
      const cs = this.curriculo.doPeriodo(p).map((d) => d.codigo);
      const marcar = !cs.every((c) => this.feitas.has(c));
      cs.forEach((c) => (marcar ? this.feitas.add(c) : this.feitas.delete(c)));
      sincronizarLista(list, this.curriculo, this.feitas);
      this.atualizar();
    });
    $('res').addEventListener('click', (e) => {
      const c = e.target.dataset.f;
      if (!c) return;
      const v = +e.target.dataset.v;
      if (v) this.forcadas[c] = v;
      else delete this.forcadas[c];
      this.atualizar();
    });
    $('q').addEventListener('input', () => this.desenharLista());
    $('lim').addEventListener('input', () => this.atualizar());
    $('opt').addEventListener('change', () => this.atualizar());
    $('per').addEventListener('change', () => this.atualizar());
    $('modes').addEventListener('click', (e) => {
      const m = e.target.dataset.m;
      if (m) {
        this.modo = m;
        this.atualizar();
      }
    });
    $('clr').addEventListener('click', () => {
      if (!this.feitas.size && !Object.keys(this.forcadas).length) return;
      this.antesDeLimpar = { ppc: this.curriculo.id, feitas: [...this.feitas], forcadas: this.forcadas };
      this.feitas.clear();
      this.forcadas = {};
      $('desfazer').hidden = false;
      this.desenharLista();
      this.atualizar();
    });
    $('undo').addEventListener('click', () => {
      const a = this.antesDeLimpar;
      this.esconderDesfazer();
      if (!a || a.ppc != this.curriculo.id) return;
      this.feitas = new Set(a.feitas);
      this.forcadas = a.forcadas;
      this.desenharLista();
      this.atualizar();
    });
    $('ppc').addEventListener('change', () => {
      this.esconderDesfazer();
      this.salvar();
      this.usarPPC($('ppc').value);
      $('imsg').textContent = '';
      $('per').value = '';
      this.desenharLista();
      this.atualizar();
    });
    $('imp').addEventListener('click', () => {
      this.importarDeOutrosPPCs();
      this.desenharLista();
      this.atualizar();
    });

    // abas (celular) e painel do histórico (desktop)
    $('tabsel').addEventListener('click', () => this.mostrarAba('sel'));
    $('tabhist').addEventListener('click', () => this.mostrarAba('hist'));
    $('tabres').addEventListener('click', () => this.mostrarAba('res'));
    $('hbtn').addEventListener('click', () => {
      document.body.dataset.h = document.body.dataset.h ? '' : '1';
      $('hbtn').className = document.body.dataset.h ? 'pri' : '';
    });

    // histórico em PDF
    $('hfile').addEventListener('change', () => this.#lerArquivoHistorico());
    $('hcur').addEventListener('change', () => this.mostrarHistorico());
    $('happly').addEventListener('click', () => {
      if (!this.historico) return;
      this.paraMarcar.forEach((c) => this.feitas.add(c));
      this.desenharLista();
      this.atualizar();
      $('hmsg').textContent = `${this.paraMarcar.length} matérias marcadas. Confira na aba Matérias.`;
    });

    // PDF da grade
    $('pdfb').addEventListener('click', () => this.#baixarPdf());
  }

  async #lerArquivoHistorico() {
    const f = $('hfile').files[0],
      msg = $('hmsg');
    if (!f) return;
    msg.textContent = 'Lendo o histórico…';
    try {
      this.historico = lerHistorico(await linhasDoPdf(new Uint8Array(await f.arrayBuffer())));
      if (!this.historico.linhas.length) {
        msg.textContent = 'Não encontrei matérias nesse PDF. Ele é o histórico do SIGAA?';
        this.historico = null;
        this.mostrarHistorico();
        return;
      }
      const g = identificarPPC(this.historico.curriculo, this.catalogo.ids);
      if (g && g != this.curriculo.id) {
        this.salvar();
        this.usarPPC(g);
        $('per').value = '';
        this.desenharLista();
        this.desenharPlano();
      }
      msg.textContent = g
        ? `Currículo identificado: ${this.catalogo.curriculo(g).nome}.`
        : 'Não identifiquei o currículo; usando o PPC escolhido.';
      this.mostrarHistorico();
    } catch (e) {
      msg.textContent = 'Não consegui ler esse PDF' + (e && e.message ? ': ' + e.message : '.');
      this.historico = null;
      this.mostrarHistorico();
    }
  }

  async #baixarPdf() {
    const msg = $('pmsg');
    msg.textContent = 'Gerando o PDF…';
    try {
      const blob = await gerarPdf({
          plano: this.plano(),
          curriculo: this.curriculo,
          oferta: this.oferta,
          modo: this.modo,
        }),
        nome = 'minha-grade-' + this.oferta.semestre.replace('/', '-') + '.pdf';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nome;
      document.body.appendChild(a);
      a.click();
      a.remove();
      msg.textContent = 'PDF gerado.';
    } catch (e) {
      msg.textContent = 'Não deu para gerar o PDF aqui' + (e && e.message ? ': ' + e.message : '.');
    }
  }
}
