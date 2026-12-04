// Guarda da hotpage da OFICINA PONTE (/ponte/) — mesmo esqueleto e mesma estratégia da hotpage do Mapeamento.
// Rodar:  node --test scripts/percurso/ponte-hotpage.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const hot = fs.readFileSync(RAIZ + 'ponte/index.html', 'utf8');
const mapa = fs.readFileSync(RAIZ + 'mapeamento/index.html', 'utf8');
const visivel = (h) => h.replace(/<style[\s\S]*?<\/style>/, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '');

test('hotpage PONTE: <div>s balanceados, menu fecha antes do <main>, scripts compilam', () => {
  const corpo = hot.slice(hot.indexOf('<body>'));
  assert.equal((corpo.match(/<div/g) || []).length, (corpo.match(/<\/div>/g) || []).length);
  const antes = hot.slice(hot.indexOf('<body>'), hot.indexOf('<main>'));
  assert.equal((antes.match(/<div/g) || []).length, (antes.match(/<\/div>/g) || []).length, 'há <div> aberto ao chegar no <main> (a página cairia dentro do menu invisível)');
  for (const m of hot.matchAll(/<script>([\s\S]*?)<\/script>/g)) assert.doesNotThrow(() => new Function(m[1]));
});
test('hotpage PONTE: canonical com www e as DUAS CTAs no topo (percurso e lista de espera)', () => {
  assert.match(hot, /canonical" href="https:\/\/www\.elainenarcizo\.com\.br\/ponte\/"/);
  const topo = hot.slice(hot.indexOf('<main>'), hot.indexOf('class="sec perguntas"'));
  assert.match(topo, /href="\/percurso\/ponte\/"/);
  assert.match(topo, /href="#lista"/);
});
test('hotpage PONTE: formulário com os campos que o Apps Script espera, isca anti-robô e aceite', () => {
  for (const nome of ['nome', 'email', 'whatsapp', 'interesse', 'mensagem', 'origem', 'pagina', 'website', 'aceite'])
    assert.match(hot, new RegExp(`name="${nome}"`), `campo ausente: ${nome}`);
  assert.match(hot, /name="pagina" value="\/ponte\/"/, 'a planilha precisa distinguir a página da PONTE');
});
test('hotpage PONTE: FORM_ENDPOINT é a MESMA URL da hotpage do Mapeamento (mesma planilha — colar nas duas)', () => {
  const ep = (h) => h.match(/var FORM_ENDPOINT = '([^']*)'/)[1];
  assert.equal(ep(hot), ep(mapa));
});
test('hotpage PONTE: as 4 portas e as variantes ?para= têm as mesmas chaves da hotpage do Mapeamento', () => {
  for (const id of ['voce', 'profissionais', 'virada', 'grupos']) assert.match(hot, new RegExp(`id="${id}"[^>]*data-para="${id}"`));
  const chaves = (h) => [...h.match(/var VAR = \{([\s\S]*?)\n  \};/)[1].matchAll(/^\s{4}(\w+):/gm)].map((m) => m[1]).join(',');
  assert.equal(chaves(hot), chaves(mapa));
});
test('hotpage PONTE: só os fatos combinados (R$ 50, 2 h, até 10, online) e nada inventado', () => {
  const v = visivel(hot);
  for (const f of ['R$ 50', '2 horas', 'até 10', 'Online', 'folhas em branco e caneta ou lápis', 'Não há restrição de público e idade']) assert.ok(v.includes(f), `faltou: ${f}`);
  assert.ok(!/(PIX|Pix|cartão de crédito|boleto|Zoom|Google Meet|certificado)/.test(v), 'cita pagamento/plataforma/certificado não combinados');
  // só o CONTEÚDO da página (<main>): o menu do site lista os percursos de propósito, inclusive o Mapeamento
  const conteudo = visivel(hot.slice(hot.indexOf('<main>'), hot.indexOf('</main>')));
  assert.ok(!/Mapeamento|mapeamento/.test(conteudo), 'sobrou texto do Mapeamento (o molde) no conteúdo da página');
});
test('hotpage PONTE: a capa usa o vídeo e o pôster da PONTE', () => {
  assert.match(hot, /<video class="hero-video"[^>]*poster="\/assets\/video\/ponte-capa\.jpg"/);
  assert.match(hot, /<source src="\/assets\/video\/ponte-capa\.mp4"/);
  assert.ok(fs.existsSync(RAIZ + 'assets/video/ponte-capa.mp4') && fs.existsSync(RAIZ + 'assets/video/ponte-capa.jpg'));
});
test('o fim do percurso PONTE convida pra hotpage da oficina (o funil percurso → oficina → percurso)', () => {
  const w = {}; new Function('window', fs.readFileSync(RAIZ + 'percurso/ponte/dados.js', 'utf8'))(w);
  const cv = w.PERCURSO.encerramento.convite;
  assert.ok(cv && cv.titulo && cv.texto && cv.rotulo, 'o encerramento da PONTE ficou sem o convite');
  assert.equal(cv.href, '/ponte/');
  assert.match(fs.readFileSync(RAIZ + 'percurso/_motor/motor.js', 'utf8'), /d\.convite \? h\("aside", \{ class: "pc-convite" \}/, 'o motor da PONTE não desenha o convite');
  const idx = fs.readFileSync(RAIZ + 'percurso/ponte/index.html', 'utf8');
  for (const arq of ['percurso.css', 'dados.js', 'motor.js']) assert.match(idx, new RegExp(`${arq.replace('.', '\\.')}\\?v=\\d+`), `${arq} sem ?v=N`);
});
