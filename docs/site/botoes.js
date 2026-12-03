// Cube Baby controls tutorial: a click on a gesture shows on the picture which footswitches to press, and how.
// Tutorial dos botões da Cube Baby: um clique num gesto mostra na imagem quais pés apertar, e como.
(() => {
  const itens = [...document.querySelectorAll(".bt-item")], fala = document.querySelector("[data-fala]");
  const limpar = () => document.querySelectorAll(".bt-pe, .bt-led, .bt-knob").forEach((e) => { e.className = e.className.split(" ")[0]; });
  itens.forEach((b) => b.addEventListener("click", () => {
    itens.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    limpar();
    if (b.dataset.knob) document.querySelector(`[data-k="${b.dataset.knob}"]`).classList.add("on");
    else {
      // Restarts the animation even when the same gesture is clicked again. / Recomeça a animação mesmo clicando no mesmo gesto.
      void fala.offsetWidth;
      [...b.dataset.pes].forEach((f) => document.querySelector(`[data-pe="${f}"]`).classList.add("on", "g-" + b.dataset.gesto));
      [...b.dataset.leds].forEach((f) => document.querySelector(`[data-led="${f}"]`).classList.add("on"));
    }
    const tecla = b.querySelector(".bt-tecla"), nome = b.querySelector("strong");
    fala.innerHTML = (tecla ? tecla.innerHTML + " · " : "") + nome.innerHTML;
  }));
})();
