// Support tiers: reveal on scroll, value count-up, pointer tilt and the headstock style switcher.
// Níveis de apoio: entrada ao rolar, contagem do valor, inclinação pelo mouse e a troca de estilo do headstock.
(function () {
  "use strict";
  var cartoes = document.querySelectorAll(".nivel");
  if (!cartoes.length) return;
  var calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  // Count a value up from zero, keeping the pt-BR thousands dot. / Conta o valor a partir de zero, mantendo o ponto de milhar.
  function contar(el) {
    var alvo = parseInt(el.getAttribute("data-valor").replace(/\./g, ""), 10);
    var t0 = null, dur = 900;
    function passo(t) {
      if (t0 === null) t0 = t;
      var p = Math.min((t - t0) / dur, 1);
      var v = Math.round(alvo * (1 - Math.pow(1 - p, 3)));
      el.textContent = v.toLocaleString("pt-BR");
      if (p < 1) requestAnimationFrame(passo);
    }
    requestAnimationFrame(passo);
  }

  // Stagger by position in the row, so each row enters left to right. / Atraso pela posição na linha: cada linha entra da esquerda para a direita.
  function atrasos() {
    var lista = document.querySelector(".niveis");
    var colunas = lista ? getComputedStyle(lista).gridTemplateColumns.split(" ").length : 1;
    cartoes.forEach(function (c, k) { c.style.setProperty("--atraso", ((k % colunas) * 90) + "ms"); });
  }
  atrasos();
  window.addEventListener("resize", atrasos);

  if (calmo || !("IntersectionObserver" in window)) {
    cartoes.forEach(function (c) { c.classList.add("visivel"); });
  } else {
    var obs = new IntersectionObserver(function (itens) {
      itens.forEach(function (it) {
        if (!it.isIntersecting) return;
        it.target.classList.add("visivel");
        var b = it.target.querySelector("[data-valor]");
        if (b) setTimeout(function () { contar(b); }, parseInt(it.target.style.getPropertyValue("--atraso"), 10) || 0);
        obs.unobserve(it.target);
      });
    }, { threshold: 0.2 });
    cartoes.forEach(function (c) { obs.observe(c); });
  }

  // Tilt the product toward the pointer. / Inclina o produto na direção do mouse.
  if (!calmo && mouse) {
    cartoes.forEach(function (c) {
      var palco = c.querySelector(".nivel-palco");
      c.addEventListener("pointermove", function (e) {
        var r = palco.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        palco.querySelectorAll("img").forEach(function (img) {
          img.style.setProperty("--ry", ((x - 0.5) * 10).toFixed(2) + "deg");
          img.style.setProperty("--rx", ((0.5 - y) * 6).toFixed(2) + "deg");
        });
      });
      c.addEventListener("pointerleave", function () {
        palco.querySelectorAll("img").forEach(function (img) { img.style.setProperty("--ry", "0deg"); img.style.setProperty("--rx", "0deg"); });
      });
    });
  }

  // Headstock styles: buttons pick one; without a click they cycle on their own. / Estilos de headstock: os botões escolhem; sem clique, trocam sozinhos.
  document.querySelectorAll(".nivel").forEach(function (c) {
    var palco = c.querySelector("[data-hs]");
    if (!palco) return;
    var botoes = c.querySelectorAll("[data-hs-botao]");
    var nomes = Array.prototype.map.call(botoes, function (b) { return b.getAttribute("data-hs-botao"); });
    var atual = 0, parado = false, escolhido = false;
    function mostra(k) {
      atual = k;
      palco.querySelectorAll("img").forEach(function (img) { img.classList.toggle("ativo", img.getAttribute("data-hs-img") === nomes[k]); });
      botoes.forEach(function (b, j) { b.classList.toggle("ativo", j === k); b.setAttribute("aria-pressed", j === k ? "true" : "false"); });
    }
    botoes.forEach(function (b, j) { b.addEventListener("click", function () { escolhido = true; mostra(j); }); });
    c.addEventListener("pointerenter", function () { parado = true; });
    c.addEventListener("pointerleave", function () { parado = false; });
    if (!calmo) setInterval(function () { if (!parado && !escolhido && !document.hidden) mostra((atual + 1) % nomes.length); }, 2800);
  });
})();
