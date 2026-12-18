# Montador de grade

Ferramenta web para alunos de **Engenharia de Computação (ECO)** e **Engenharia de Controle e Automação (ECA)** do IFC São Bento do Sul montarem a grade do próximo semestre.

O aluno escolhe o PPC, marca o que já cursou (ou envia o histórico do SIGAA em PDF) e o site sugere a melhor grade possível: respeita pré-requisitos e co-requisitos, evita choque de horário e prioriza as matérias que destravam o resto do curso.

**Acesse:** https://yuri-yksm.github.io/montador-de-grade/

## Funcionalidades

- **5 PPCs** (ECO 2017 e 2023, ECA 2020, 2023 e 2026), com equivalências entre eles.
- **Leitura do histórico do SIGAA** em PDF, feita inteiramente no navegador: o arquivo não sai do computador do aluno.
- **Dois modos de sugestão:**
  - *Recomendável*: segue a turma do curso no semestre, coloca primeiro o que o aluno já pode cursar desse período (obrigatórias antes de optativas) e depois completa as horas.
  - *Possível*: o máximo de horas que cabe sem choque, nunca menos que o Recomendável.
- **Desempate inteligente:** entre opções com as mesmas horas, ganha a que destrava mais matérias à frente na cadeia de pré-requisitos.
- Ajuste manual (incluir ou tirar matérias), limite de carga horária e escolha do próximo período.
- **Exportação da grade em PDF.**
- Versão para celular (abas, períodos recolhíveis e agenda por dia).
- Marcações salvas no próprio navegador (`localStorage`), sem cadastro e sem servidor.

## Arquitetura

O código é dividido em duas camadas. O **modelo** (`js/modelo/`) tem as regras do curso e não depende do navegador, por isso é testado direto no Node. A **interface** (`js/ui/`) só desenha a página e repassa os cliques para o modelo.

| Classe | Responsabilidade |
| --- | --- |
| `Disciplina` | Uma matéria: período, carga horária, pré e co-requisitos, se é optativa. |
| `Curriculo` | Um PPC. Calcula quantas matérias cada uma "destrava" na cadeia de pré-requisitos. |
| `Equivalencias` | Agrupa códigos equivalentes entre PPCs com union-find (se A = B e B = C, as três são a mesma matéria). |
| `Catalogo` | Todos os PPCs juntos: equivalentes em outros cursos e importação de marcações. |
| `Oferta` | Turmas e horários do semestre, encontradas também por código equivalente. |
| `Planejador` | Monta a grade com busca *branch and bound*: maximiza o objetivo do modo escolhido sem choque, dentro do limite de horas, com co-requisitos juntos. |
| `Historico` | Lê o texto do histórico do SIGAA, identifica o PPC e decide o que marcar. |

```
├── index.html
├── css/style.css
├── js/
│   ├── main.js              Ponto de entrada
│   ├── aviso-local.js       Aviso para quem abre o arquivo direto do disco
│   ├── dados.js             Carrega /data e monta o modelo
│   ├── modelo/              Regras (sem DOM, testáveis no Node)
│   │   ├── Disciplina.js  Curriculo.js  Equivalencias.js  Catalogo.js
│   │   ├── Oferta.js  Planejador.js  Historico.js  horarios.js
│   └── ui/                  Interface
│       ├── App.js           Estado, armazenamento local e eventos
│       ├── lista.js         Lista de matérias por período
│       ├── grade.js         Grade semanal, agenda e indicadores
│       ├── historico.js     Tabela do histórico lido
│       ├── leitorPdf.js     Texto do PDF via pdf.js
│       └── pdf.js           Exportação da grade via jsPDF
├── data/
│   ├── config.json          Qual arquivo de oferta está em uso
│   ├── ppcs.json            Disciplinas de cada PPC
│   ├── equivalencias.json   Equivalências entre códigos de PPCs diferentes
│   └── oferta-2027-1.json   Turmas, professores e horários do semestre
├── test/                    Testes automáticos (node:test)
├── scripts/
│   ├── validar-dados.mjs
│   └── gerar-og.py          Gera a imagem da prévia do link
└── assets/
    ├── logo.webp
    ├── fonts/               Anton e Barlow (woff2)
    └── vendor/              pdf.js e jsPDF
```

Os dados ficam separados do código: atualizar o semestre não exige mexer no JavaScript.

## Testes

Os testes usam o executor nativo do Node (20 ou mais recente), sem dependências:

```bash
npm test          # todos os testes
npm run validar   # só a checagem dos arquivos de /data
```

Eles conferem, em vários cenários com os dados reais, que a grade nunca tem choque de horário, respeita o limite de horas, pré e co-requisitos, e que o modo Possível nunca tem menos horas que o Recomendável. Também cobrem equivalências, importação entre PPCs e leitura do histórico. O GitHub Actions roda tudo a cada push.

## Como rodar localmente

O site usa módulos JavaScript e carrega os dados com `fetch`, então precisa de um servidor local (abrir o `index.html` direto pelo arquivo não funciona). Na pasta do projeto:

```bash
python -m http.server 8000
```

e abra http://localhost:8000. Qualquer servidor estático serve, por exemplo `npx serve`.

## Como atualizar para um novo semestre

1. Crie `data/oferta-AAAA-S.json` copiando o atual e troque `semestre`, `horarios_de` e a lista `turmas`.
   Cada turma é `[código, turma, professor, [[dia, aula], ...], observação, nome no horário]`, com dia em `seg` a `sex` e aula de 9 a 16.
2. Ajuste `paridade`: em quais períodos cada PPC tem turma no semestre (`0` = pares, `1` = ímpares).
3. Aponte `data/config.json` para o novo arquivo.
4. Rode `npm run validar` (ou `npm test`) para conferir códigos, requisitos e horários.

Para adicionar um PPC, inclua uma entrada em `data/ppcs.json` (com `nome`, `sigla`, `optativas_min` e `disciplinas`), a paridade dele na oferta e as equivalências em `data/equivalencias.json`.

## Tecnologias

HTML, CSS e JavaScript puros (módulos ES e classes), sem framework e sem etapa de build. Hospedado no GitHub Pages.

## Bibliotecas de terceiros

Tudo fica dentro do próprio site: nenhum arquivo é carregado de CDN ou do Google, e o histórico enviado nunca sai do navegador.

| Biblioteca | Versão | Licença | Pasta | Para quê |
| --- | --- | --- | --- | --- |
| [pdf.js](https://mozilla.github.io/pdf.js/) (pdfjs-dist, build legado) | 6.5.438 | Apache-2.0 | `assets/vendor/pdfjs/` | ler o histórico do SIGAA |
| [jsPDF](https://github.com/parallax/jsPDF) | 4.2.1 | MIT | `assets/vendor/jspdf/` | gerar o PDF da grade |
| [Anton](https://fontsource.org/fonts/anton) e [Barlow](https://fontsource.org/fonts/barlow) (Fontsource) | 5.3.1 | OFL-1.1 | `assets/fonts/` | fontes do site |

A página tem uma política de conteúdo (CSP, na `<meta>` do `index.html`) que só deixa rodar scripts do próprio site. O teste `test/sem-externos.test.js` falha se algum arquivo voltar a apontar para fora. A única exceção são as tags da prévia do link (`og:*` e `canonical`), que precisam do endereço completo do próprio site e não carregam nada.

## Prévia do link

As tags `og:*` do `index.html` fazem o link aparecer com título, descrição e imagem no WhatsApp, Instagram e afins. A imagem é `assets/og.jpg` (1200×630), gerada por `python scripts/gerar-og.py` (precisa de `pip install pillow fonttools brotli`). Se o endereço do site mudar, troque a URL nas tags e em `test/sem-externos.test.js`.

### Como atualizar uma biblioteca

1. Baixe o pacote: `npm pack pdfjs-dist@<versão>` (ou `jspdf@<versão>`, `@fontsource/barlow@<versão>`) e descompacte o `.tgz`.
2. Copie os arquivos:
   - pdf.js: `package/legacy/build/pdf.min.mjs` e `pdf.worker.min.mjs` para `assets/vendor/pdfjs/`;
   - jsPDF: `package/dist/jspdf.umd.min.js` para `assets/vendor/jspdf/`;
   - fontes: `package/files/*-latin-<peso>-normal.woff2` para `assets/fonts/`.
3. Atualize a versão no comentário de `js/ui/leitorPdf.js` ou `js/ui/pdf.js` e nesta tabela.
4. Rode `npm test` e teste no navegador: ler um histórico e gerar o PDF da grade.

## Aviso

A sugestão é automática e serve como apoio. Confirme turmas e equivalências com a coordenação do curso antes da matrícula.

Feito pela AAIFEC Biônicos.
