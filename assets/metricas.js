/* ═══════════════════════════════════════════════════════════════════════════════════════════════
   MÉTRICAS DO SITE — Umami Cloud (cloud.umami.is) · dez/2026
   Painel: https://cloud.umami.is (conta do Daniel; dá pra compartilhar o painel com a Elaine).

   O que o Umami conta sozinho: páginas vistas, visitantes, de onde vieram (Instagram, busca…),
   aparelho/navegador, país — SEM cookies e sem identificar ninguém (o IP não é guardado).
   O que este arquivo acrescenta: EVENTOS — cliques e marcos que não viram "página nova"
   (abrir o WhatsApp, enviar formulário, chegar ao fim do percurso, rolar a home até a Rádio…).

   🔒 REGRA DA CASA: contamos páginas e cliques — NUNCA o que as pessoas escrevem.
      Em window.metrica(nome, dados) só entram RÓTULOS FIXOS escritos por nós (nunca um valor digitado
      nos percursos ou nos formulários). Quem mexer aqui ou nos eventos das páginas: manter isso.

   Só liga no domínio de verdade e na página de cima. NÃO conta:
     · página embutida em iframe (as vitrines da home, ?capa=1) — senão uma visita à home viraria 4;
     · testes locais (localhost) e prévias da Vercel (*.vercel.app);
     · navegador marcado com ?metricas=off (o Daniel e a Elaine fazem isso UMA vez em cada navegador
       pra não contarem as próprias visitas; ?metricas=on desfaz). No iPhone o Safari pode esquecer a
       marca se o site ficar 7 dias sem ser aberto — aí é só repetir.
   ?metricas=debug → escreve cada evento no console e guarda em window.__metricas (vale na aba toda;
     funciona também em localhost, sem mandar nada) — é assim que os testes conferem os eventos.

   Eventos automáticos daqui (o resto vem das páginas, que chamam window.metrica):
     · "WhatsApp" / "Instagram" / "e-mail" / "link externo · <site>"  — clique em link pra fora;
     · "<página> · <botão>"  — clique em elemento com data-cta="…" (botões das hotpages);
     · data-metrica="nome"   — clique em qualquer elemento marcado assim;
     · data-metrica-vista="nome" — quando o elemento chega na metade de cima da tela (1× por visita).

   Incluir no <head> de cada página real (antes dos outros scripts):
       <script src="/assets/metricas.js?v=1"></script>
   ⚠️ Mudou este arquivo → suba o ?v= em TODAS as páginas (o vercel.json guarda .js por 7 dias, immutable):
       grep -rl "metricas.js?v=" --include=*.html .
   Página que explica isso ao público: /privacidade/
   ═══════════════════════════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var w = window, d = document;
  var ID = "bac4821f-3f5d-483e-91c4-8fb47d089765";
  var DOMINIOS = "www.elainenarcizo.com.br,elainenarcizo.com.br";
  var fila = [], LIMITE_FILA = 40;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }

  var embutida = true; try { embutida = w.self !== w.top; } catch (e) {}

  /* ?metricas=off|on|debug */
  var pedido = null; try { pedido = new URLSearchParams(location.search).get("metricas"); } catch (e) {}
  if (pedido === "off") lsSet("umami.disabled", "1");          /* a MESMA chave que o próprio Umami respeita */
  if (pedido === "on") lsSet("umami.disabled", null);
  var debug = false;
  try { if (pedido === "debug") sessionStorage.setItem("metricas.debug", "1"); debug = sessionStorage.getItem("metricas.debug") === "1"; } catch (e) {}

  var producao = /(^|\.)elainenarcizo\.com\.br$/.test(location.hostname);
  var desligada = !!lsGet("umami.disabled");
  var ativa = producao && !embutida && !desligada;

  function envia(nome, dados) { try { if (dados) w.umami.track(nome, dados); else w.umami.track(nome); } catch (e) {} }

  /* a função que as páginas chamam. Sempre existe (no-op fora do site de verdade): quem chama não precisa testar nada. */
  w.metrica = function (nome, dados) {
    nome = String(nome || "").slice(0, 50);                     /* o Umami aceita no máximo 50 caracteres */
    if (!nome) return;
    if (debug) { (w.__metricas = w.__metricas || []).push([nome, dados || null]); try { console.info("[métrica]", nome, dados || ""); } catch (e) {} }
    if (!ativa) return;
    if (w.umami && typeof w.umami.track === "function") envia(nome, dados);
    else if (fila.length < LIMITE_FILA) fila.push([nome, dados]);   /* clicou antes do Umami carregar: guarda e manda depois */
  };

  if (ativa) {
    var s = d.createElement("script");
    s.src = "https://cloud.umami.is/script.js";
    s.async = true;
    s.setAttribute("data-website-id", ID);
    s.setAttribute("data-domains", DOMINIOS);                   /* trava dupla: o próprio Umami também só conta aqui */
    s.onload = function () { var f = fila; fila = []; f.forEach(function (e) { envia(e[0], e[1]); }); };
    (d.head || d.documentElement).appendChild(s);
  }

  /* aviso na tela quando liga/desliga (só na página de cima) */
  if (!embutida && (pedido === "off" || pedido === "on")) {
    var avisar = function () {
      var a = d.createElement("div");
      a.setAttribute("role", "status");
      a.textContent = pedido === "off" ? "Pronto: as suas visitas neste navegador não entram mais nas métricas." : "Métricas religadas neste navegador.";
      a.style.cssText = "position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:2147483647;max-width:min(92vw,420px);padding:12px 18px;border-radius:12px;background:#0F0E0C;color:#fff;font:600 14px/1.45 system-ui,-apple-system,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.3);text-align:center";
      d.body.appendChild(a);
      setTimeout(function () { a.remove(); }, 5000);
    };
    if (d.body) avisar(); else d.addEventListener("DOMContentLoaded", avisar);
  }

  /* ---------- cliques (fase de captura: conta mesmo se a página parar a propagação) ---------- */
  var pagina = (location.pathname.split("/")[1] || "home").replace(/\.html$/, "");
  d.addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("a[href],[data-metrica],[data-cta]") : null;
    if (!el) return;
    var nome = el.getAttribute("data-metrica");
    if (nome) { w.metrica(nome); return; }
    var cta = el.getAttribute("data-cta");
    if (cta) { w.metrica(pagina + " · " + cta); return; }
    if (el.tagName !== "A") return;
    var url; try { url = new URL(el.getAttribute("href"), location.href); } catch (err) { return; }
    var host = url.hostname.replace(/^www\./, "");
    if (/(^|\.)wa\.me$|(^|\.)whatsapp\.com$/.test(host)) w.metrica("WhatsApp");
    else if (/(^|\.)instagram\.com$/.test(host)) w.metrica("Instagram");
    else if (url.protocol === "mailto:") w.metrica("e-mail");
    else if (/^https?:$/.test(url.protocol) && host && !/(^|\.)elainenarcizo\.com\.br$/.test(host) && host !== location.hostname)
      w.metrica("link externo · " + host);
  }, true);

  /* ---------- até onde a pessoa rolou: data-metrica-vista="nome" (1× por visita) ---------- */
  function observaVistas() {
    var alvos = d.querySelectorAll("[data-metrica-vista]");
    if (!alvos.length || !("IntersectionObserver" in w)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        w.metrica(en.target.getAttribute("data-metrica-vista"));
      });
    }, { rootMargin: "0px 0px -50% 0px" });                     /* conta quando o topo do bloco passa do meio da tela */
    for (var i = 0; i < alvos.length; i++) io.observe(alvos[i]);
  }
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", observaVistas); else observaVistas();
})();
