// Guarda das MÉTRICAS (Umami, dez/2026) — ver o cabeçalho de assets/metricas.js.
// Rodar:  node --test scripts/metricas.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const ler = (f) => fs.readFileSync(RAIZ + f, 'utf8');
const METRICAS = ler('assets/metricas.js');

/* páginas que NÃO são do público (rascunhos, ferramentas, versões antigas) — não levam métricas */
const FORA = /^(preview\/|_desativado\/|_email\/|canvas\/|engenhoca\/|ui_kits\/|\.claude\/|home-nova\.html|home-mapa\.html|ponte-landing-antiga\.html|Relatorio-Site-Elaine-Narcizo\.html)/;
const todas = execSync('git ls-files "*.html"', { cwd: RAIZ, encoding: 'utf8' }).trim().split('\n')
  .concat(fs.existsSync(RAIZ + 'privacidade/index.html') ? ['privacidade/index.html'] : []);
const reais = [...new Set(todas)].filter((f) => !FORA.test(f));

test('toda página real carrega /assets/metricas.js UMA vez, no <head>, com o MESMO ?v=', () => {
  assert.ok(reais.length >= 31, `só ${reais.length} páginas reais?`);
  const versoes = new Set();
  for (const f of reais) {
    const h = ler(f);
    const m = [...h.matchAll(/<script src="\/assets\/metricas\.js\?v=(\d+)"><\/script>/g)];
    assert.equal(m.length, 1, `${f}: ${m.length} cópias do carregador`);
    assert.ok(m[0].index < h.indexOf('</head>'), `${f}: o carregador precisa ficar no <head>`);
    versoes.add(m[0][1]);
  }
  assert.equal(versoes.size, 1, `versões diferentes do metricas.js: ${[...versoes]} (subir em TODAS)`);
});

test('rascunhos e ferramentas (preview/, engenhoca/…) NÃO carregam métricas', () => {
  for (const f of [...new Set(todas)].filter((f) => FORA.test(f) && fs.existsSync(RAIZ + f)))
    assert.ok(!/assets\/metricas\.js/.test(ler(f)), `${f} não devia carregar métricas`);
});

/* roda o metricas.js num "navegador" mínimo e diz se ele chamou o Umami */
function simula({ host = 'www.elainenarcizo.com.br', busca = '', embutida = false, desligada = false } = {}) {
  const ls = new Map(desligada ? [['umami.disabled', '1']] : []), ss = new Map(), criados = [];
  const no = (tag) => ({ tagName: tag.toUpperCase(), attrs: {}, style: {}, setAttribute(k, v) { this.attrs[k] = v; }, remove() {} });
  const document = {
    readyState: 'complete', body: { appendChild() {} }, head: { appendChild(e) { criados.push(e); } }, documentElement: {},
    createElement: no, addEventListener() {}, querySelectorAll: () => [],
  };
  const w = { document, location: { hostname: host, search: busca, pathname: '/' },
    localStorage: { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) },
    sessionStorage: { getItem: (k) => ss.get(k) ?? null, setItem: (k, v) => ss.set(k, String(v)) },
    URLSearchParams, URL, console: { info() {} }, setTimeout };
  w.self = w; w.top = embutida ? {} : w; w.window = w;
  new Function('window', 'document', 'location', 'localStorage', 'sessionStorage', 'URLSearchParams', 'URL', 'console', 'setTimeout',
    METRICAS)(w, document, w.location, w.localStorage, w.sessionStorage, URLSearchParams, URL, w.console, setTimeout);
  const umami = criados.find((e) => e.tagName === 'SCRIPT' && /cloud\.umami\.is/.test(e.src));
  return { w, umami, ls };
}

test('o carregador só chama o Umami no site de verdade, na página de cima, e respeita o ?metricas=off', () => {
  const ok = simula();
  assert.ok(ok.umami, 'no domínio de verdade o Umami tem de carregar');
  assert.equal(ok.umami.attrs['data-website-id'], 'bac4821f-3f5d-483e-91c4-8fb47d089765');
  assert.match(ok.umami.attrs['data-domains'], /www\.elainenarcizo\.com\.br/);
  assert.ok(simula({ host: 'elainenarcizo.com.br' }).umami, 'sem www também conta');
  assert.ok(!simula({ host: 'localhost' }).umami, 'teste local não pode contar');
  assert.ok(!simula({ host: 'elaine-narcizo-git-main.vercel.app' }).umami, 'prévia da Vercel não pode contar');
  assert.ok(!simula({ embutida: true }).umami, 'página embutida (vitrine da home) não pode contar');
  assert.ok(!simula({ desligada: true }).umami, 'navegador com umami.disabled não pode contar');
  const off = simula({ busca: '?metricas=off' });
  assert.ok(!off.umami); assert.equal(off.ls.get('umami.disabled'), '1');
  assert.equal(typeof simula({ host: 'localhost' }).w.metrica, 'function', 'window.metrica tem de existir sempre (no-op)');
  const dbg = simula({ host: 'localhost', busca: '?metricas=debug' });
  dbg.w.metrica('teste', { a: 1 });
  assert.deepEqual(dbg.w.__metricas, [['teste', { a: 1 }]]);
});

test('🔒 nenhum evento manda o que a pessoa escreveu (só rótulos fixos)', () => {
  const arquivos = [...reais, 'percurso/_motor/motor.js', 'percurso/_motor/motor-passos.js'];
  let chamadas = 0;
  for (const f of arquivos) {
    for (const m of ler(f).matchAll(/\b(?:metrica|conta)\(([^;\n]*)/g)) {
      const args = m[1];
      if (/^\s*(nome|via|nome, dados|MARCOS\[estado\.i\])\s*\)/.test(args) || /^nome\)/.test(args)) continue;   // definições/repasses
      chamadas++;
      assert.ok(!/\.value\b/.test(args.replace(/form\.interesse\.value/g, '')), `${f}: evento usa valor digitado → ${args.slice(0, 90)}`);
      assert.ok(!/estado\.(listas|perguntas|revisoes|respostas)|textContent|innerText/.test(args), `${f}: evento usa conteúdo → ${args.slice(0, 90)}`);
    }
  }
  assert.ok(chamadas >= 8, `achei só ${chamadas} eventos — o teste ficou cego?`);
});

test('percursos: marcos em ordem, ≤ 50 caracteres (limite do Umami) e motores com ?v= novo', () => {
  const marcos = (motor, dados) => {
    const src = ler(`percurso/_motor/${motor}.js`), w = {};
    new Function('window', ler(`percurso/${dados}/dados.js`))(w);
    let passos = w.PERCURSO.passos;
    if (!passos) passos = new Function('P', src.slice(src.indexOf('var passos = [];'), src.indexOf('var TOTAL')) + '; return passos;')(w.PERCURSO);
    return Object.values(new Function('P', 'passos', src.slice(src.indexOf('var MARCOS'), src.indexOf('function conta(')) + '; return MARCOS;')(w.PERCURSO, passos));
  };
  const m = marcos('motor-passos', 'mapeamento'), p = marcos('motor', 'ponte');
  assert.deepEqual(m, ['Mapeamento 1 · começou', 'Mapeamento 2 · Mapeamento das relações', 'Mapeamento 3 · 1º mapa',
    'Mapeamento 4 · Para lembrar como brilho', 'Mapeamento 5 · check-in', 'Mapeamento 6 · De volta ao começo',
    'Mapeamento 7 · 2º mapa', 'Mapeamento 8 · terminou']);
  assert.deepEqual(p, ['Ponte 1 · começou', 'Ponte 2 · exercício 01', 'Ponte 3 · exercício 02', 'Ponte 4 · exercício 03',
    'Ponte 5 · síntese', 'Ponte 6 · terminou']);
  for (const n of [...m, ...p]) assert.ok(n.length <= 50, n);
  assert.match(ler('percurso/mapeamento/index.html'), /motor-passos\.js\?v=6/);
  assert.match(ler('percurso/ponte/index.html'), /motor\.js\?v=8/);
});

test('home: as 8 cenas marcadas pra medir até onde a pessoa rola, em ordem', () => {
  const v = [...ler('index.html').matchAll(/data-metrica-vista="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(v.length, 8);
  v.forEach((n, i) => assert.match(n, new RegExp(`^home 0${i + 1} · `)));
});

test('privacidade: a página existe, explica o essencial e o menu das páginas aponta pra ela', () => {
  const p = ler('privacidade/index.html');
  assert.match(p, /canonical" href="https:\/\/www\.elainenarcizo\.com\.br\/privacidade\/"/);
  for (const t of ['não usa cookies', 'só no navegador do seu próprio aparelho', 'planilha privada', 'LGPD']) assert.ok(p.includes(t), `faltou: ${t}`);
  const corpo = p.slice(p.indexOf('<body>'));
  assert.equal((corpo.match(/<div/g) || []).length, (corpo.match(/<\/div>/g) || []).length, '<div> desbalanceado');
  for (const f of ['index.html', 'mapeamento/index.html', 'ponte/index.html', 'sintonize/index.html', 'produtividade-saudavel/index.html', 'produtividade-saudavel/formulario/index.html']) {
    const h = ler(f), mf = h.slice(h.indexOf('class="mfoot"'), h.indexOf('</div>', h.indexOf('class="mfoot"')));
    assert.match(mf, /href="\/privacidade\/"/, `${f}: menu sem o link da privacidade`);
  }
});
