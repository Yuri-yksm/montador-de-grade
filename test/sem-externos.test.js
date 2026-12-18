import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const CSP =
  "default-src 'self'; script-src 'self'; worker-src 'self' blob:; img-src 'self' data: blob:; " +
  "style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; object-src 'none'; " +
  "base-uri 'self'; form-action 'none'";

const arquivos = (dir) =>
  readdirSync(join(raiz, dir)).flatMap((n) => {
    const rel = join(dir, n);
    return statSync(join(raiz, rel)).isDirectory() ? arquivos(rel) : [rel];
  });

// Só comentários de bloco que começam a linha, para um '/*' dentro de string não esconder nada.
const semComentarios = (s) =>
  s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^\s*\/\*[\s\S]*?\*\//gm, '')
    .replace(/^\s*\/\/.*$/gm, '');

function externos(texto) {
  return semComentarios(texto).match(/(?:https?:)?\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+[^\s'"`)<>]*/gi) || [];
}

test('o detector pega links sem protocolo, de CSS e escondidos atrás de comentário', () => {
  assert.deepEqual(externos('@import url(//fonts.example.com/x.css);'), ['//fonts.example.com/x.css']);
  assert.deepEqual(externos('<script src="//cdn.example.com/a.js"></script>'), ['//cdn.example.com/a.js']);
  assert.deepEqual(externos("const g = '/*';\nimport('https://cdn.example.com/b.js'); // */"), [
    'https://cdn.example.com/b.js',
  ]);
  assert.deepEqual(externos("// https://exemplo.com só no comentário\nconst a = '../../assets/x.js';"), []);
});

const html = readFileSync(join(raiz, 'index.html'), 'utf8');

// Prévia do link (og:*, canonical) precisa de URL absoluta, mas só do próprio site e não carrega nada.
const SITE = 'https://yuri-yksm.github.io/montador-de-grade/';
const metadados = /<(?:meta\s+property="og:[^"]+"\s+content|link\s+rel="canonical"\s+href)="([^"]*)"\s*\/>/g;
const semMetadados = (s) => s.replace(metadados, (m, url) => (url.startsWith(SITE) ? '' : m));

test('prévia do link aponta só para o próprio site e a imagem existe', () => {
  const urls = [...html.matchAll(metadados)].map((m) => m[1]).filter((u) => /^https?:/.test(u));
  assert.ok(urls.length >= 3);
  for (const u of urls) assert.ok(u.startsWith(SITE), u);
  const img = html.match(/<meta\s+property="og:image"\s+content="([^"]*)"/);
  assert.ok(img, 'sem og:image');
  assert.ok(statSync(join(raiz, img[1].slice(SITE.length))).size > 0);
});

test('nenhum arquivo do site carrega URL externa', () => {
  const achados = ['index.html', ...arquivos('css'), ...arquivos('js'), ...arquivos('data')].flatMap((f) =>
    externos(semMetadados(readFileSync(join(raiz, f), 'utf8'))).map((u) => `${f}: ${u}`),
  );
  assert.deepEqual(achados, []);
});

test('index.html tem a CSP combinada', () => {
  const m = html.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"/);
  assert.ok(m, 'sem <meta> de CSP');
  assert.equal(m[1], CSP);
});

test('index.html não tem script inline', () => {
  const inline = [...html.matchAll(/<script\b([^>]*)>/g)].filter(([, attrs]) => !/\bsrc=/.test(attrs));
  assert.equal(inline.length, 0);
});
