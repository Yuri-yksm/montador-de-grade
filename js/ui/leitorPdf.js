// pdf.js 6.5.438 (build legado), guardado no próprio site: veja "Bibliotecas de terceiros" no README.
export const PDFJS_URL = new URL('../../assets/vendor/pdfjs/pdf.min.mjs', import.meta.url).href;
export const PDFJS_WORKER_URL = new URL('../../assets/vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;

/** Extrai o texto de um PDF em linhas, na ordem de leitura (usa pdf.js, carregado sob demanda). */
export async function linhasDoPdf(buf) {
  let pdfjs;
  try {
    pdfjs = await import(PDFJS_URL);
  } catch (e) {
    throw new Error('Não consegui carregar o leitor de PDF');
  }
  pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
  const doc = await pdfjs.getDocument({ data: buf, isEvalSupported: false }).promise,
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
