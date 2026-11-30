// Door page and Nexus Inside page: language switch (same choice as the Modeler page) and old-link forwarding.
// Porta e página do Nexus Inside: troca de idioma (a mesma escolha da página do Modeler) e encaminhamento de links antigos.
(function () {
  "use strict";
  var raiz = document.documentElement;

  // Old links pointed at sections of the single page (…/#baixar). Send them to the Modeler area.
  // Links antigos apontavam para seções da página única (…/#baixar). Eles seguem para a área do Modeler.
  var antigas = ["inicio", "troca", "equipamentos", "tone3000", "estudio", "recursos", "baixar", "sistemas", "gratuito", "apoiar"];
  var ancora = location.hash.replace("#", "");
  if (raiz.hasAttribute("data-porta") && antigas.indexOf(ancora) !== -1) {
    location.replace("modeler/" + location.search + location.hash);
    return;
  }

  // Keep the Portuguese alt and aria-label so the page can switch back.
  // Guarda o alt e o aria-label em português para poder voltar.
  document.querySelectorAll("[data-alt-en]").forEach(function (el) { el.setAttribute("data-alt-pt", el.getAttribute("alt") || ""); });
  document.querySelectorAll("[data-aria-en]").forEach(function (el) { el.setAttribute("data-aria-pt", el.getAttribute("aria-label") || ""); });

  function aplicarIdioma(lingua) {
    raiz.setAttribute("data-lang", lingua);
    raiz.setAttribute("lang", lingua === "en" ? "en" : "pt-BR");
    document.querySelectorAll("[data-alt-en]").forEach(function (el) { el.setAttribute("alt", el.getAttribute("data-alt-" + lingua)); });
    document.querySelectorAll("[data-aria-en]").forEach(function (el) { el.setAttribute("aria-label", el.getAttribute("data-aria-" + lingua)); });
    var meta = document.querySelector('meta[name="description"]');
    if (meta && meta.hasAttribute("data-en")) {
      if (!meta.hasAttribute("data-pt")) meta.setAttribute("data-pt", meta.getAttribute("content"));
      meta.setAttribute("content", meta.getAttribute("data-" + lingua));
    }
  }

  // Same rule as site.js: ?lang=, then the saved choice, then the system language.
  // Mesma regra do site.js: ?lang=, depois a escolha salva, depois o idioma do sistema.
  function idiomaInicial() {
    var pedido = new URLSearchParams(location.search).get("lang");
    if (pedido === "en" || pedido === "pt") return pedido;
    try {
      var salvo = localStorage.getItem("nexus-idioma");
      if (salvo === "en" || salvo === "pt") return salvo;
    } catch (e) { /* storage blocked / armazenamento bloqueado */ }
    var sistema = (navigator.language || "pt").toLowerCase();
    return sistema.indexOf("pt") === 0 ? "pt" : "en";
  }

  var botao = document.getElementById("trocar-idioma");
  if (botao) {
    botao.addEventListener("click", function () {
      var nova = raiz.getAttribute("data-lang") === "en" ? "pt" : "en";
      aplicarIdioma(nova);
      try { localStorage.setItem("nexus-idioma", nova); } catch (e) { /* no storage / sem armazenamento */ }
    });
  }

  aplicarIdioma(idiomaInicial());

  // Copy buttons (Pix code): clipboard first, select-and-copy as fallback.
  // Botões de copiar (código Pix): área de transferência primeiro, selecionar e copiar como reserva.
  document.querySelectorAll("[data-copiar]").forEach(function (botao) {
    botao.addEventListener("click", function () {
      var texto = botao.getAttribute("data-copiar");
      var antes = botao.innerHTML;
      var feito = function () {
        botao.classList.add("copiado");
        botao.innerHTML = '<span class="pt">Copiado</span><span class="en" lang="en">Copied</span>';
        setTimeout(function () { botao.classList.remove("copiado"); botao.innerHTML = antes; }, 1600);
      };
      var reserva = function () {
        var campo = document.createElement("textarea");
        campo.value = texto; document.body.appendChild(campo); campo.select();
        try { document.execCommand("copy"); feito(); } catch (e) { /* nothing else to try / nada mais a tentar */ }
        document.body.removeChild(campo);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(feito, reserva);
      else reserva();
    });
  });

  // Door title enters word by word: wrap each word in a span with its index (--w).
  // O título da porta entra palavra por palavra: cada palavra vira um span com o seu número (--w).
  document.querySelectorAll("[data-palavras] > span").forEach(function (linha) {
    var palavras = linha.textContent.trim().split(/\s+/);
    linha.textContent = "";
    palavras.forEach(function (p, k) {
      var s = document.createElement("span");
      s.className = "p-palavra";
      s.style.setProperty("--w", k);
      s.textContent = p;
      linha.appendChild(s);
      if (k < palavras.length - 1) linha.appendChild(document.createTextNode(" "));
    });
  });

  // Cursor spotlight and a slight tilt of the product, only with a mouse and when motion is welcome.
  // Foco de luz no cursor e inclinação leve do produto, só com mouse e quando movimento é bem-vindo.
  var calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!calmo && mouse) {
    document.querySelectorAll(".p-bloco").forEach(function (bloco) {
      var cartao = bloco.querySelector(".p-cartao");
      var produto = bloco.querySelector(".p-produto");
      bloco.addEventListener("pointermove", function (e) {
        var r = cartao.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        cartao.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
        cartao.style.setProperty("--my", (y * 100).toFixed(1) + "%");
        if (produto) {
          produto.style.setProperty("--ry", ((x - 0.5) * 7).toFixed(2) + "deg");
          produto.style.setProperty("--rx", ((0.5 - y) * 4).toFixed(2) + "deg");
        }
      });
      bloco.addEventListener("pointerleave", function () {
        if (produto) { produto.style.setProperty("--ry", "0deg"); produto.style.setProperty("--rx", "0deg"); }
      });
    });
  }
})();
