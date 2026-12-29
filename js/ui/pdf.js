import { DIAS, NOMES_DIAS, INICIO } from '../modelo/horarios.js';
import { carregarScript } from './util.js';
import { celulas, aulasVisiveis } from './grade.js';

// jsPDF 4.2.1, guardado no próprio site: veja "Bibliotecas de terceiros" no README.
export const JSPDF_URL = new URL('../../assets/vendor/jspdf/jspdf.umd.min.js', import.meta.url).href;

const COR = {
  roxo: [76, 29, 149],
  fundo: [43, 10, 45],
  lima: [143, 209, 79],
  tinta: [23, 10, 24],
  mudo: [106, 90, 109],
  celula: [122, 37, 132],
  choque: [179, 38, 30],
};

/** Converte a logo do cabeçalho em PNG para o jsPDF. */
const logoPNG = () =>
  new Promise((ok) => {
    const im = document.querySelector('header img'),
      c = document.createElement('canvas');
    const f = () => {
      c.width = im.naturalWidth;
      c.height = im.naturalHeight;
      c.getContext('2d').drawImage(im, 0, 0);
      ok(c.toDataURL('image/png'));
    };
    im.complete ? f() : (im.onload = f);
  });

/**
 * Gera o PDF da grade (A4 deitado) e devolve um Blob.
 * @param {{plano: object, curriculo: object, oferta: object, modo: 'rec'|'pos'}} p
 */
export async function gerarPdf({ plano, curriculo, oferta, modo }) {
  await carregarScript(JSPDF_URL, 'Não consegui carregar o gerador de PDF');
  const J = window.jspdf.jsPDF,
    r = plano,
    M = (c) => curriculo.get(c),
    doc = new J({ orientation: 'landscape', unit: 'mm', format: 'a4' }),
    W = 297;

  // cabeçalho
  doc.setFillColor(...COR.fundo);
  doc.rect(0, 0, W, 34, 'F');
  doc.setFillColor(...COR.roxo);
  doc.rect(W - 60, 0, 60, 34, 'F');
  try {
    doc.addImage(await logoPNG(), 'PNG', W - 44, 2, 30, 32);
  } catch (e) {}
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('AAIFEC BIÔNICOS', 12, 10);
  doc.setFontSize(22);
  doc.text('Minha grade ' + oferta.semestre, 12, 21);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `${curriculo.nome}  ·  modo ${modo == 'rec' ? 'Recomendável' : 'Possível'}  ·  gerado em ${new Date().toLocaleDateString('pt-BR')}`,
    12,
    29,
  );

  // indicadores
  [
    [r.materias.length, 'matérias'],
    [r.cargaHoraria + 'h', 'no semestre'],
    [r.periodo + 'º', 'período da turma'],
    [r.optativasFeitas + 'h/' + r.optativasMin + 'h', 'optativas feitas'],
  ].forEach(([v, l], i) => {
    const x = 12 + i * 46;
    doc.setTextColor(...COR.celula);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(String(v), x, 45);
    doc.setTextColor(...COR.mudo);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(l, x, 50);
  });

  // grade semanal
  const cell = celulas(r, oferta),
    rows = aulasVisiveis(cell);
  const gx = 12,
    gy = 56,
    cw0 = 18,
    cw = (W - 24 - cw0) / 5,
    rh = Math.min(11, (120 - 8) / rows.length);
  doc.setFillColor(...COR.tinta);
  doc.rect(gx, gy, W - 24, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  NOMES_DIAS.forEach((d, i) => doc.text(d, gx + cw0 + i * cw + cw / 2, gy + 5, { align: 'center' }));
  rows.forEach((a, ri) => {
    const y = gy + 7 + ri * rh;
    doc.setDrawColor(220, 210, 230);
    doc.setTextColor(...COR.mudo);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.rect(gx, y, cw0, rh);
    doc.text(INICIO[a], gx + 2, y + rh / 2 + 1.5);
    DIAS.forEach((d, i) => {
      const x = gx + cw0 + i * cw,
        v = cell[d + a];
      if (v) {
        doc.setFillColor(...(v.length > 1 ? COR.choque : COR.celula));
        doc.rect(x, y, cw, rh, 'FD');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        const t = doc.splitTextToSize(v.map((c) => M(c).nome).join(' / '), cw - 3).slice(0, 2);
        doc.text(t, x + cw / 2, y + rh / 2 + (t.length > 1 ? -0.6 : 1.3), { align: 'center' });
      } else doc.rect(x, y, cw, rh);
    });
  });

  // lista de matérias
  let y = gy + 7 + rows.length * rh + 8;
  const novaPagina = () => {
    doc.addPage();
    y = 16;
  };
  doc.setTextColor(...COR.tinta);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  if (y > 185) novaPagina();
  doc.text('Matérias da grade', 12, y);
  y += 6;
  doc.setFontSize(8);
  doc.setTextColor(...COR.mudo);
  const colunas = [12, 112, 140, 160, 175, 200];
  ['Matéria', 'Código', 'Período', 'CH', 'Turma', 'Professor'].forEach((h, i) => doc.text(h, colunas[i], y));
  y += 2;
  r.materias.forEach((c, i) => {
    if (y > 195) novaPagina();
    y += 5;
    if (i % 2 == 0) {
      doc.setFillColor(246, 241, 247);
      doc.rect(10, y - 3.6, W - 20, 5, 'F');
    }
    doc.setTextColor(...COR.tinta);
    doc.setFont('helvetica', 'normal');
    const d = M(c),
      t = oferta.turma(c);
    [d.nome, c, d.periodo ? d.periodo + 'º' : 'optativa', d.ch + 'h', t.turma, t.professor].forEach((v, j) =>
      doc.text(String(v).slice(0, j ? 28 : 60), colunas[j], y),
    );
  });
  doc.setFillColor(...COR.lima);
  doc.rect(0, 205, W, 5, 'F');
  doc.setTextColor(...COR.tinta);
  doc.setFontSize(7);
  doc.text(
    'Sugestão automática: confirme turmas e equivalências com a coordenação no período de matrícula.',
    12,
    208.5,
  );
  return doc.output('blob');
}
