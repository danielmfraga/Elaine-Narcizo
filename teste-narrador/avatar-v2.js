/* ═══════════════════════════════════════════════════════════════════════
   avatar-v2.js — bonequinho narrador, VERSÃO 2 (TESTE, dez/2026, branch experimento/audio-ingles)

   Igual à Versão 1 (avatar.js — que continua intocado) na BOCA: mesma linha do tempo
   (window.AVATAR_BOCA, de gerar-boca.mjs), mesmo áudio, mesmas regras. Muda:
     1. piscada ~24% mais frequente: em média a cada 3,8 s (V1: 4,8 s), ainda esperando a boca fechar;
     2. braços gesticulando de leve: cada braço é uma camada própria (separar-bracos.mjs) que
        gira em torno do ombro (window.AVATAR_BRACOS). Mais movimento quando há fala, quase
        parado nas pausas (o gesto "segura a pose"). O giro é contínuo (ondas lentas cujo
        relógio anda com a energia da fala), então não treme; e como o pivô é a ponta do
        braço encostada no triângulo, a junção não descola.

   Uso: igual ao da V1 —
     var av = AvatarNarradorV2.criar({ pasta: "", boca: "boas-vindas", audio: a, aoTrocar: fn, aoGirar: fn });
   Camadas (de baixo pra cima): braço esq · braço dir · corpo-1…6 (só um visível).
   Com "reduzir movimento" ligado no aparelho, fica parado (corpo-1, braços em repouso).
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  var CSS =
    ".av2-narrador{position:relative;width:var(--av-tam,160px);aspect-ratio:1/1;flex:none;user-select:none;pointer-events:none}" +
    ".av2-narrador img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}" +
    ".av2-narrador img.av2-corpo{visibility:hidden}" +
    ".av2-narrador img.av2-corpo.on{visibility:visible}" +
    ".av2-narrador img.av2-braco{will-change:transform}";

  function injetaCss() {
    if (document.getElementById("av2-narrador-css")) return;
    var s = document.createElement("style");
    s.id = "av2-narrador-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ---- piscada (mesma forma da V1, mais frequente) ---- */
  var PISCA = [[5, 70], [6, 110], [5, 70]];   /* [quadro, ms] */
  var ESPERA_MAX = 600;                      /* ms esperando a boca fechar antes de piscar */
  var SORTEIO_MIN = 2300, SORTEIO_MAX = 3900;
  /* Mesma regra da V1, com o sorteio encurtado (V1: 3,0–5,0 s → V2: 2,3–3,9 s).
     Na prática a piscada ainda espera a boca fechar (até 0,6 s) e dura 0,25 s, então o
     intervalo real é maior que o sorteio. Simulado contra esta linha do tempo (3 h de loop):
       V1: média 4,78 s (3,3–5,9 s)   V2: média 3,84 s (2,6–4,8 s)  → 24% mais frequente. */
  function sorteiaIntervalo() { return SORTEIO_MIN + Math.random() * (SORTEIO_MAX - SORTEIO_MIN); }

  /* ---- gesto dos braços ----
     Como gente gesticulando: o "relógio do gesto" só anda enquanto há fala (velocidade
     proporcional à energia da fala). Numa pausa ele quase para, e o braço SEGURA a pose onde
     estava, em vez de voltar ao repouso (voltar também seria movimento). A amplitude só
     volta ao repouso, devagar, quando o áudio para. */
  var ENERGIA = { 1: 0, 3: 0.55, 4: 0.55, 2: 1 };   /* quanto cada quadro de boca "puxa" o gesto */
  var JANELA = 0;          /* só o passo atual da boca: as pausas desse áudio são curtas (0,3–0,5 s) */
  var SOBE = 0.1, DESCE = 0.1;    /* s: o relógio do gesto acelera/freia rápido nas falas e pausas */
  var RITMO_PAUSA = 0.08;  /* nas pausas o gesto anda a 8% da velocidade: quase parado */
  var AMPL = 4.5;          /* graus de gesto (no máx. ~6,5°: pouco, e o braço continua no lugar) */
  var PRESENCA_SOBE = 0.6, PRESENCA_DESCE = 1.5;    /* s: entra no play, volta ao repouso no fim */
  var REPOUSO = 0.5;       /* graus de "respiração" quase parada, sempre */

  function criar(o) {
    injetaCss();
    var pasta = o.pasta || "";
    var dados = (window.AVATAR_BOCA || {})[o.boca] || null;
    var ombro = window.AVATAR_BRACOS || { esq: { x: 41.7, y: 54.8 }, dir: { x: 55.4, y: 55.8 } };
    var a = o.audio;
    var parado = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

    var el = document.createElement("div");
    el.className = "av2-narrador";
    el.setAttribute("aria-hidden", "true");
    function img(arq, cls) {
      var im = document.createElement("img");
      im.src = pasta + arq; im.alt = ""; im.decoding = "async"; im.className = cls;
      el.appendChild(im);
      return im;
    }
    var bEsq = img("braco-esq.png", "av2-braco");
    var bDir = img("braco-dir.png", "av2-braco");
    bEsq.style.transformOrigin = ombro.esq.x + "% " + ombro.esq.y + "%";
    bDir.style.transformOrigin = ombro.dir.x + "% " + ombro.dir.y + "%";
    var corpos = [];
    for (var i = 1; i <= 6; i++) corpos.push(img("corpo-" + i + ".png", "av2-corpo"));

    var atual = 0;
    function mostra(q) {
      if (q === atual) return;
      if (atual) corpos[atual - 1].classList.remove("on");
      corpos[q - 1].classList.add("on");
      atual = q;
      if (o.aoTrocar) o.aoTrocar(q);
    }
    mostra(1);
    if (parado) return { el: el, parar: function () {} };

    /* energia de fala pré-calculada por passo: média móvel da "abertura" da boca */
    var energiaPasso = [];
    if (dados) {
      var Q = dados.quadros, n = Q.length;
      for (var k = 0; k < n; k++) {
        var s = 0, c = 0;
        for (var j = k - JANELA; j <= k + JANELA; j++) if (j >= 0 && j < n) { s += ENERGIA[Q.charAt(j)] || 0; c++; }
        energiaPasso.push(s / c);
      }
    }

    /* relógio suave do áudio (igual à V1) */
    var ultCT = -1, ultAgora = 0;
    function tempoAudio(agora) {
      var ct = a.currentTime;
      if (ct !== ultCT) { ultCT = ct; ultAgora = agora; return ct; }
      return ct + Math.min(0.25, (agora - ultAgora) / 1000) * (a.playbackRate || 1);
    }
    function tocando() { return a && dados && !a.paused && !a.ended; }

    var proxPiscada = performance.now() + sorteiaIntervalo();
    var piscaIni = 0;
    var energia = 0, presenca = 0, relogio = 0, antes = 0;
    var fase1 = Math.random() * 6.28, fase2 = Math.random() * 6.28, fase3 = Math.random() * 6.28, fase4 = Math.random() * 6.28;
    var vivo = true, raf = 0;

    function quadro(agora) {
      if (!vivo) return;
      if (!el.isConnected && el.dataset.montado) { parar(); return; }
      if (el.isConnected) el.dataset.montado = "1";
      var dt = antes ? Math.min(0.1, (agora - antes) / 1000) : 0;
      antes = agora;

      /* boca + piscada */
      var q = 1, alvo = 0;
      if (tocando()) {
        var kk = Math.floor(tempoAudio(agora) / dados.passo);
        var ch = dados.quadros.charAt(kk);
        q = ch ? +ch : 1;
        alvo = energiaPasso[Math.min(kk, energiaPasso.length - 1)] || 0;
      }
      if (!piscaIni && agora >= proxPiscada && (q === 1 || agora - proxPiscada > ESPERA_MAX)) piscaIni = agora;
      if (piscaIni) {
        var d = agora - piscaIni, soma = 0, pq = 0;
        for (var j = 0; j < PISCA.length; j++) { soma += PISCA[j][1]; if (d < soma) { pq = PISCA[j][0]; break; } }
        if (pq) q = pq;
        else { piscaIni = 0; proxPiscada = agora + sorteiaIntervalo(); }
      }
      mostra(q);

      /* braços: tudo suavizado (exponencial), nada salta de um quadro pro outro */
      energia += (alvo - energia) * (1 - Math.exp(-dt / (alvo > energia ? SOBE : DESCE)));
      var alvoP = tocando() ? 1 : 0;
      presenca += (alvoP - presenca) * (1 - Math.exp(-dt / (alvoP > presenca ? PRESENCA_SOBE : PRESENCA_DESCE)));
      relogio += dt * (RITMO_PAUSA + (1 - RITMO_PAUSA) * Math.min(1, energia / ENERGIA[3]));
      var r = relogio * 2 * Math.PI;
      var gE = Math.sin(r * 0.55 + fase1) * 0.7 + Math.sin(r * 1.15 + fase2) * 0.3;   /* um ritmo por braço */
      var gD = Math.sin(r * 0.47 + fase3) * 0.7 + Math.sin(r * 1.05 + fase4) * 0.3;
      var resp = Math.sin(agora / 1000 * 2 * Math.PI * 0.25) * REPOUSO;
      /* positivo no esquerdo = mão sobe; no direito o sinal inverte (espelho). O "+0,35" puxa o gesto pra cima. */
      var angE = presenca * AMPL * (gE + 0.35) + resp;
      var angD = -(presenca * AMPL * (gD + 0.35) + resp);
      bEsq.style.transform = "rotate(" + angE.toFixed(2) + "deg)";
      bDir.style.transform = "rotate(" + angD.toFixed(2) + "deg)";
      if (o.aoGirar) o.aoGirar(angE, angD, energia);

      raf = requestAnimationFrame(quadro);
    }
    function parar() { vivo = false; cancelAnimationFrame(raf); }
    raf = requestAnimationFrame(quadro);

    return { el: el, parar: parar };
  }

  window.AvatarNarradorV2 = { criar: criar };
})();
