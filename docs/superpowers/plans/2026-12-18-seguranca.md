# Segurança do site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O site deixa de carregar qualquer arquivo de terceiros, usa pdf.js e jsPDF atuais, tem CSP e o Actions roda só com leitura.

**Architecture:** Bibliotecas e fontes copiadas de pacotes npm para `assets/vendor/` e `assets/fonts/` (sem `node_modules` no repositório, sem build). O pdf.js novo é módulo ES e entra por `import()` dinâmico; o jsPDF continua script UMD via `carregarScript`. Um teste em Node vigia URLs externas.

**Tech Stack:** HTML/CSS/JS puro (módulos ES), node:test, GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-18-seguranca-design.md`

## Global Constraints

- pdfjs-dist **6.5.438**, build **legacy** (`legacy/build/pdf.min.mjs`, `legacy/build/pdf.worker.min.mjs`), Apache-2.0.
- jspdf **4.2.1**, `dist/jspdf.umd.min.js`, MIT.
- @fontsource/anton 5.3.1 (400) e @fontsource/barlow 5.3.1 (400, 600, 700), arquivos `*-latin-*-normal.woff2`, OFL-1.1. (Minha decisão: só o subconjunto latin, que já cobre todos os acentos do português.)
- Manter `isEvalSupported: false` no `getDocument`.
- CSP exata: `default-src 'self'; script-src 'self'; worker-src 'self' blob:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'`
- Nenhum `http://` ou `https://` em `index.html`, `css/**`, `js/**` (fora de comentários).
- Visual e comportamento do site inalterados; os 65 testes atuais continuam passando.

## Review Focus

1. Leitura de um histórico real do SIGAA com a CSP ativa: tabela aparece, console sem "Refused to load". (Conferência manual, Task 4.)
2. "Gerar PDF da grade" com a CSP ativa: o arquivo baixa e tem a logo (canvas → `data:` precisa de `img-src data:`). (Manual, Task 4.)
3. Abrir por `file://` continua mostrando o aviso, agora vindo de `js/aviso-local.js`. (Manual, Task 4.)
4. pdf.js legado rodando como módulo carregado de caminho relativo quando o site está numa subpasta do GitHub Pages (`/montador-de-grade/`): caminhos montados com `new URL(..., import.meta.url)`, nunca absolutos. (Teste na Task 1.)
5. Fontes: Anton e Barlow continuam aparecendo (nenhum fallback para Impact/sans-serif). (Manual, Task 4.)

---

### Task 1: pdf.js local e atualizado

**Files:**
- Create: `assets/vendor/pdfjs/pdf.min.mjs`, `assets/vendor/pdfjs/pdf.worker.min.mjs`, `assets/vendor/pdfjs/LICENSE` (copiados de pdfjs-dist 6.5.438 `legacy/build/` e raiz do pacote)
- Modify: `js/ui/leitorPdf.js`
- Test: `test/vendor.test.js`

**Interfaces:**
- Produces: `export const PDFJS_URL: string` e `export const PDFJS_WORKER_URL: string` em `js/ui/leitorPdf.js` (absolutos, via `new URL('../../assets/vendor/pdfjs/…', import.meta.url).href`); `linhasDoPdf(buf: Uint8Array): Promise<string[]>` mantém assinatura.

- [ ] **Step 1: Teste que falha** — em `test/vendor.test.js`, `test('pdf.js aponta para arquivos locais que existem')`: importa `PDFJS_URL` e `PDFJS_WORKER_URL`, `assert.equal(new URL(u).protocol, 'file:')` e `assert.ok(existsSync(fileURLToPath(u)))` para os dois. (Importar `leitorPdf.js` no Node funciona: o módulo só toca `window` dentro da função.)
- [ ] **Step 2:** `npm test` → falha (exports não existem).
- [ ] **Step 3:** Copiar os três arquivos. Em `leitorPdf.js`: remover `PDFJS_BASE` e `carregarScript`; `const pdfjs = await import(PDFJS_URL); pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;` usar `pdfjs.getDocument(...)`. Erro de import vira `new Error('Não consegui carregar o leitor de PDF')`.
- [ ] **Step 4:** `npm test` → tudo passa.
- [ ] **Step 5:** commit `pdf.js 6.5.438 local`.

### Task 2: jsPDF local e atualizado

**Files:**
- Create: `assets/vendor/jspdf/jspdf.umd.min.js`, `assets/vendor/jspdf/LICENSE` (jspdf 4.2.1)
- Modify: `js/ui/pdf.js`
- Test: `test/vendor.test.js`

**Interfaces:**
- Produces: `export const JSPDF_URL: string` em `js/ui/pdf.js`, mesmo padrão `new URL(..., import.meta.url).href`.

- [ ] **Step 1:** `test('jsPDF aponta para arquivo local que existe')`, mesmas asserções da Task 1.
- [ ] **Step 2:** `npm test` → falha.
- [ ] **Step 3:** Copiar arquivos; trocar `JSPDF_URL` pelo caminho local. Chamada `carregarScript(JSPDF_URL, …)` e `window.jspdf.jsPDF` ficam iguais (conferir que o UMD 4.x ainda expõe `window.jspdf`).
- [ ] **Step 4:** `npm test` → passa.
- [ ] **Step 5:** commit `jsPDF 4.2.1 local`.

### Task 3: fontes locais, CSP e vigia de URLs externas

**Files:**
- Create: `assets/fonts/anton-latin-400-normal.woff2`, `assets/fonts/barlow-latin-{400,600,700}-normal.woff2`, `assets/fonts/OFL.txt`, `js/aviso-local.js`, `test/sem-externos.test.js`
- Modify: `index.html`, `css/style.css`

- [ ] **Step 1: Testes que falham** em `test/sem-externos.test.js`:
  - `test('nenhum arquivo do site carrega URL externa')`: percorre `index.html`, `css/`, `js/`; remove comentários (`/* */`, `//` no início da linha, `<!-- -->`); `assert.deepEqual(achados, [])` onde achados = `arquivo: url` de cada `https?://`.
  - `test('index.html tem a CSP combinada')`: o `content` da `<meta http-equiv="Content-Security-Policy">` é igual à string de Global Constraints.
  - `test('index.html não tem script inline')`: nenhum `<script>` sem `src`.
- [ ] **Step 2:** `npm test` → os três falham.
- [ ] **Step 3:** `@font-face` (com `font-display: swap`) no topo de `style.css` para Anton 400 e Barlow 400/600/700; tirar os `<link>` do Google Fonts; mover o script do aviso `file:` para `js/aviso-local.js` (script clássico, `<script src="js/aviso-local.js">` no mesmo lugar); adicionar a `<meta>` CSP logo após `<meta charset>`.
- [ ] **Step 4:** `npm test` → tudo passa.
- [ ] **Step 5:** commit `fontes locais e CSP`.

### Task 4: Actions, README e conferência no navegador

**Files:**
- Modify: `.github/workflows/testes.yml`, `README.md`

- [ ] **Step 1:** No workflow, no nível do topo: `permissions:` / `contents: read`.
- [ ] **Step 2:** README: seção "Bibliotecas de terceiros" com tabela (biblioteca, versão, licença, pasta) e "Como atualizar": `npm pack <pacote>@<versão>`, copiar os arquivos listados em Global Constraints, rodar `npm test`.
- [ ] **Step 3:** `npm run validar && npm test` → passa.
- [ ] **Step 4:** Servir (`python -m http.server 8000`) e conferir os itens 1, 2, 3 e 5 da Review Focus no navegador. Console sem erros de CSP.
- [ ] **Step 5:** commit `Actions só leitura e README das bibliotecas`.
