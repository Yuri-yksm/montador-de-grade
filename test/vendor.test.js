import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const confereLocal = (u) => {
  assert.equal(new URL(u).protocol, 'file:', u);
  assert.ok(existsSync(fileURLToPath(u)), `arquivo não existe: ${u}`);
};

test('pdf.js aponta para arquivos locais que existem', async () => {
  const { PDFJS_URL, PDFJS_WORKER_URL } = await import('../js/ui/leitorPdf.js');
  confereLocal(PDFJS_URL);
  confereLocal(PDFJS_WORKER_URL);
});

test('jsPDF aponta para arquivo local que existe', async () => {
  const { JSPDF_URL } = await import('../js/ui/pdf.js');
  confereLocal(JSPDF_URL);
});
