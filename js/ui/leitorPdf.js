import { carregarScript } from './util.js';

const PDFJS_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';

/** Extrai o texto de um PDF em linhas, na ordem de leitura (usa pdf.js, carregado sob demanda). */
export async function linhasDoPdf(buf) {
  const erro = 'Não consegui carregar o leitor de PDF';
  await carregarScript(PDFJS_BASE + 'pdf.min.js', erro);
  await carregarScript(PDFJS_BASE + 'pdf.worker.min.js', erro);
  const doc = await window.pdfjsLib.getDocument({ data: buf, isEvalSupported: false }).promise,
    linhas = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const tc = await (await doc.getPage(i)).getTextContent(),
      porY = {};
    tc.items.forEach((it) => {
      const y = Math.round(it.transform[5] / 2) * 2;
      (porY[y] = porY[y] || []).push(it);
    });
    Object.keys(porY)
      .sort((a, b) => b - a)
      .forEach((y) =>
        linhas.push(
          porY[y]
            .sort((a, b) => a.transform[4] - b.transform[4])
            .map((t) => t.str)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim(),
        ),
      );
  }
  return linhas;
}
