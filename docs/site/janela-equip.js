// Gear window: opens over the page from a "#eq-…" link, keeping the site visible behind it; X, Esc, a click outside or Back closes it.
// Janela do equipamento: abre sobre a página por um link "#eq-…", com o site visível atrás; X, Esc, clique fora ou Voltar fecha.
import { EQUIPAMENTOS } from "./equipamentos-info.js?v=20261203h";
import { TEXTOS } from "./equipamentos-textos.js?v=20261203h";
const base = new URL(".", import.meta.url).href;
const slug = (n) => "eq-" + n.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const porSlug = new Map(Object.keys(EQUIPAMENTOS).map((n) => [slug(n), n]));
const en = () => document.documentElement.dataset.lang === "en";
const d = document.createElement("dialog");
d.className = "jan"; d.setAttribute("aria-labelledby", "jan-nome");
d.innerHTML = '<div class="jan-caixa"><button type="button" class="jan-x"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><div class="jan-foto"></div><div class="jan-texto"><p class="jan-tipo"></p><h2 id="jan-nome" tabindex="-1"></h2><p class="jan-desc"></p><h3 class="jan-t-uso"></h3><p class="jan-uso"></p><h3 class="jan-t-insp"></h3><p class="jan-insp"></p><p class="jan-nota"></p><div class="jan-setas"><button type="button" data-p="-1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><span></span><button type="button" data-p="1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div></div></div>';
document.body.append(d);
const $ = (s) => d.querySelector(s);
let lista = [], i = 0, origem = null, empilhou = false;

function mostra() {
  const n = lista[i], [arq, tipo, pt, ing] = EQUIPAMENTOS[n], e = en() ? 1 : 0;
  $(".jan-foto").replaceChildren(); $(".jan-foto").classList.toggle("vazia", !arq);
  if (arq) { const m = new Image(); m.alt = n; m.src = base + "img/catalogo/grande/" + arq + ".webp"; $(".jan-foto").append(m); }
  else { const s = document.createElement("span"); s.textContent = tipo[0] === "Dinâmica e afinação" && n !== "Ganymede Octave" || n === "Ping-pong" ? (e ? "Firmware feature" : "Recurso da firmware") : (e ? "3D model coming soon" : "Modelo 3D em breve"); $(".jan-foto").append(s); }
  $(".jan-tipo").textContent = tipo[e]; $("#jan-nome").textContent = n; $(".jan-desc").textContent = e ? ing : pt;
  const [uPt, uEn, iPt, iEn] = TEXTOS[n], ins = e ? iEn : iPt;
  $(".jan-t-uso").textContent = e ? "How to use it" : "Como usar"; $(".jan-uso").textContent = e ? uEn : uPt;
  $(".jan-t-insp").textContent = e ? "Inspiration" : "Inspiração"; $(".jan-insp").textContent = ins; $(".jan-t-insp").hidden = !ins;
  $(".jan-nota").textContent = (arq ? (e ? "3D model made by Nexus. On the pedal, the sound is adjusted with its own knobs. " : "Modelo 3D feito pela Nexus. Na pedaleira, o som é ajustado pelos knobs dela. ") : "") + (ins ? (e ? "Brands belong to their owners and appear only as a reference." : "As marcas são dos seus donos e aparecem só como referência.") : "");
  $(".jan-setas span").textContent = (i + 1) + (e ? " of " : " de ") + lista.length;
  $(".jan-x").setAttribute("aria-label", e ? "Close" : "Fechar");
  $('[data-p="-1"]').setAttribute("aria-label", e ? "Previous" : "Anterior"); $('[data-p="1"]').setAttribute("aria-label", e ? "Next" : "Próximo");
}
function abre(nome, link) {
  // The arrows walk the gear of the same firmware card. / As setas passam pelos equipamentos do mesmo cartão.
  const caixa = (link || document.querySelector('a[href="#' + slug(nome) + '"]'))?.closest(".fw-lista");
  lista = caixa ? [...new Set([...caixa.querySelectorAll('a[href^="#eq-"]')].map((a) => porSlug.get(a.hash.slice(1))))].filter(Boolean) : [nome];
  i = Math.max(0, lista.indexOf(nome)); origem = link || null; mostra();
  if (!d.open) { d.showModal(); document.documentElement.classList.add("jan-aberta"); $("#jan-nome").focus(); }
}
const passa = (k) => { i = (i + k + lista.length) % lista.length; mostra(); };
document.addEventListener("click", (ev) => {
  const a = ev.target.closest('a[href^="#eq-"]'), n = a && porSlug.get(a.hash.slice(1));
  if (!n || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
  ev.preventDefault(); history.pushState({ jan: 1 }, "", a.hash); empilhou = true; abre(n, a);
});
d.addEventListener("click", (ev) => {
  const p = ev.target.closest("[data-p]");
  if (p) passa(+p.dataset.p); else if (ev.target === d || ev.target.closest(".jan-x")) d.close();
});
d.addEventListener("keydown", (ev) => { if (ev.key === "ArrowRight") passa(1); if (ev.key === "ArrowLeft") passa(-1); });
d.addEventListener("close", () => {
  document.documentElement.classList.remove("jan-aberta");
  if (porSlug.has(location.hash.slice(1))) { if (empilhou) history.back(); else history.replaceState(null, "", location.pathname + location.search); }
  empilhou = false; origem?.focus({ preventScroll: true });
});
addEventListener("popstate", () => { const n = porSlug.get(location.hash.slice(1)); if (n) { empilhou = true; abre(n); } else if (d.open) d.close(); });
const inicial = porSlug.get(location.hash.slice(1)); if (inicial) abre(inicial);
