/* ═══════════════════════════════════════════════════════════════════════
   avatar.js — bonequinho narrador (TESTE, dez/2026, branch experimento/audio-ingles)

   Mexe a boca do bonequinho em sincronia com um <audio>, usando a linha do tempo
   gerada por gerar-boca.mjs (window.AVATAR_BOCA[id]), e pisca sozinho a cada 3–5 s.

   Uso:
     var av = AvatarNarrador.criar({
       pasta: "/percurso/mapeamento/avatar/",  // onde estão quadro-1.png … quadro-6.png
       boca:  "boas-vindas",                     // chave em window.AVATAR_BOCA
       audio: elementoAudio,                     // HTMLAudioElement (new Audio() serve)
       aoTrocar: function (q) {}                 // opcional: avisa o quadro mostrado (1–6)
     });
     algumLugar.appendChild(av.el);

   Quadros: 1 boca fechada · 2 "A" · 3 "O" · 4 "E" · 5 olhos meio fechados · 6 olhos fechados.
   A piscada (5 → 6 → 5) espera a boca fechar (até 0,6 s) pra não "engolir" uma sílaba.
   Com "reduzir movimento" ligado no aparelho, o bonequinho fica parado (quadro 1).
   Para sozinho quando o elemento sai da página (troca de tela no percurso).
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";

  var CSS =
    ".av-narrador{position:relative;width:var(--av-tam,160px);aspect-ratio:1/1;flex:none;user-select:none;pointer-events:none}" +
    ".av-narrador img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;visibility:hidden}" +
    ".av-narrador img.on{visibility:visible}";   /* os PNGs têm fundo transparente */

  function injetaCss() {
    if (document.getElementById("av-narrador-css")) return;
    var s = document.createElement("style");
    s.id = "av-narrador-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  var PISCA = [[5, 70], [6, 110], [5, 70]];   /* [quadro, ms] */
  var ESPERA_MAX = 600;                      /* ms esperando a boca fechar antes de piscar */

  /* 3,0–4,4 s sorteados + até 0,6 s esperando a boca fechar = sempre entre 3 e 5 s */
  function sorteiaIntervalo() { return 3000 + Math.random() * (2000 - ESPERA_MAX); }

  function criar(o) {
    injetaCss();
    var pasta = o.pasta || "";
    var dados = (window.AVATAR_BOCA || {})[o.boca] || null;
    var a = o.audio;
    var parado = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

    var el = document.createElement("div");
    el.className = "av-narrador";
    el.setAttribute("aria-hidden", "true");
    var imgs = [];
    for (var i = 1; i <= 6; i++) {
      var im = document.createElement("img");
      im.src = pasta + "quadro-" + i + ".png";
      im.alt = "";
      im.decoding = "async";
      el.appendChild(im);
      imgs.push(im);
    }

    var atual = 0;
    function mostra(q) {
      if (q === atual) return;
      if (atual) imgs[atual - 1].classList.remove("on");
      imgs[q - 1].classList.add("on");
      atual = q;
      if (o.aoTrocar) o.aoTrocar(q);
    }
    mostra(1);
    if (parado) return { el: el, parar: function () {} };

    /* relógio suave: currentTime só anda de tempos em tempos em alguns navegadores,
       então entre uma atualização e outra estimamos pelo relógio da página */
    var ultCT = -1, ultAgora = 0;
    function tempoAudio(agora) {
      var ct = a.currentTime;
      if (ct !== ultCT) { ultCT = ct; ultAgora = agora; return ct; }
      return ct + Math.min(0.25, (agora - ultAgora) / 1000) * (a.playbackRate || 1);
    }
    function boca(agora) {
      if (!a || !dados || a.paused || a.ended) return 1;
      var k = Math.floor(tempoAudio(agora) / dados.passo);
      var c = dados.quadros.charAt(k);
      return c ? +c : 1;
    }

    var proxPiscada = performance.now() + sorteiaIntervalo();
    var piscaIni = 0;                         /* 0 = não está piscando */
    var vivo = true, raf = 0;

    function quadro(agora) {
      if (!vivo) return;
      if (!el.isConnected && el.dataset.montado) { parar(); return; }
      if (el.isConnected) el.dataset.montado = "1";

      var q = boca(agora);
      if (!piscaIni && agora >= proxPiscada && (q === 1 || agora - proxPiscada > ESPERA_MAX)) piscaIni = agora;
      if (piscaIni) {
        var dt = agora - piscaIni, soma = 0, pq = 0;
        for (var j = 0; j < PISCA.length; j++) { soma += PISCA[j][1]; if (dt < soma) { pq = PISCA[j][0]; break; } }
        if (pq) q = pq;
        else { piscaIni = 0; proxPiscada = agora + sorteiaIntervalo(); }
      }
      mostra(q);
      raf = requestAnimationFrame(quadro);
    }
    function parar() { vivo = false; cancelAnimationFrame(raf); }
    raf = requestAnimationFrame(quadro);

    return { el: el, parar: parar };
  }

  window.AvatarNarrador = { criar: criar };
})();
