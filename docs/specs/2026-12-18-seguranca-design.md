# Segurança do site: bibliotecas locais, CSP e Actions

Data: 18/12/2026 · Pedido do yuri, a partir da revisão de segurança da v11.

## Por quê

O site vai ser aberto para outros alunos, que enviam o próprio histórico do SIGAA. O aviso
"o arquivo não é enviado para lugar nenhum" precisa ser verdade por inteiro, e nenhum código de
terceiros deve rodar com acesso a esse histórico sem controle.

## Objetivos

- Nenhum arquivo carregado de fora do próprio site (scripts, fontes).
- Bibliotecas nas versões atuais, sem as falhas conhecidas (pdf.js CVE-2024-4367; jsPDF CVE-2025-29907,
  CVE-2025-57810 e seguintes).
- Política de conteúdo (CSP) que só aceite scripts do próprio site.
- GitHub Actions só com permissão de leitura.

## Fora do escopo

- Mudar o que o site faz, o visual ou as regras da grade.
- Cabeçalhos HTTP (o GitHub Pages não permite configurar; a CSP vai por `<meta>`).

## Anti-objetivos

- Leitura do histórico ou PDF da grade deixarem de funcionar no celular.
- O visual mudar (as fontes têm de ficar idênticas).

## Abordagens consideradas

- **A. Guardar tudo dentro do site (escolhida pelo yuri).** pdf.js, jsPDF e fontes copiados para
  `assets/vendor/` e `assets/fonts/`. Sem dependência de terceiros; aviso de privacidade fica 100% certo;
  funciona mesmo se o CDN cair. Custo: o repositório cresce (~1,5 MB) e atualizar exige copiar arquivos.
- **B. Manter o CDN com SRI.** Menos arquivos no repositório, mas visitantes continuam passando por cdnjs e
  Google, e o SRI precisa ser refeito a cada troca de versão.

## Desenho

1. **pdf.js 6.5.438** (pdfjs-dist, Apache-2.0) em `assets/vendor/pdfjs/`: `pdf.min.mjs` e
   `pdf.worker.min.mjs`. `js/ui/leitorPdf.js` passa a usar `import()` dinâmico (o pdf.js novo é módulo ES)
   e `GlobalWorkerOptions.workerSrc` apontando para o worker local. Mantém `isEvalSupported: false`.
2. **jsPDF 4.2.1** (MIT) em `assets/vendor/jspdf/jspdf.umd.min.js`, carregado sob demanda como hoje por
   `carregarScript`, agora do caminho local.
3. **Fontes** Anton e Barlow (400/600/700, subconjunto latin e latin-ext, OFL-1.1) em `assets/fonts/` como
   woff2, com `@font-face` em `css/style.css`. Saem os `<link>` do Google Fonts.
4. **CSP** em `<meta http-equiv="Content-Security-Policy">`:
   `default-src 'self'; script-src 'self'; worker-src 'self' blob:; img-src 'self' data: blob:;
   style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; object-src 'none';
   base-uri 'self'; form-action 'none'`.
   O script inline do `index.html` (aviso de `file:`) vai para `js/aviso-local.js`.
   `style-src` mantém `'unsafe-inline'` porque há atributos `style=` no HTML e no desenho da grade;
   isso não abre brecha para scripts.
5. **Actions**: `permissions: contents: read` no workflow.
6. **README**: seção "Bibliotecas de terceiros" com versão, licença e como atualizar. Licenças copiadas
   junto dos arquivos.
7. **Teste**: um teste em Node que falha se algum `.html`/`.js`/`.css` do site referenciar `http(s)://`
   fora de comentários, para ninguém reintroduzir CDN sem querer.

## Deixado para quem for construir

- Build legado ou normal do pdf.js: minha escolha é o **legado** (`legacy/build`), por funcionar em
  celulares com navegador mais antigo; trocar só se o legado não rodar como módulo local.
- Conferência final: ler um histórico real e gerar o PDF da grade no navegador, com a CSP ativa e o
  console sem erros de bloqueio.
