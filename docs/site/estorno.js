// Refund rules page: reads regras/estorno.json, the same file Nexus Inside Editor shows, so both always say the same thing.
// Página das regras de estorno: lê regras/estorno.json, o mesmo arquivo que o Nexus Inside Editor mostra, para os dois dizerem sempre o mesmo.
const raiz = document.documentElement;
const em = () => raiz.getAttribute("data-lang") === "en";
let regras = null;

function desenhar() {
  if (!regras) return;
  const l = em() ? "en" : "pt";
  document.querySelector("[data-resumo]").textContent = regras.resumo[l];
  const ol = document.querySelector("[data-regras]");
  ol.replaceChildren(...regras.regras.map((r) => { const li = document.createElement("li"); li.id = r.id; li.textContent = r[l]; return li; }));
  const [a, m, d] = regras.versao.split("-");
  document.querySelector("[data-versao]").textContent = (em() ? "Version of " : "Versão de ") + `${d}/${m}/${a}` + ".";
}

fetch(new URL("regras/estorno.json", import.meta.url), { cache: "no-cache" })
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then((j) => { regras = j; desenhar(); })
  .catch(() => {
    const p = document.querySelector("[data-erro]");
    p.textContent = em() ? "Couldn't load the rules. Try again in a moment." : "Não consegui carregar as regras. Tente de novo em instantes.";
    p.hidden = false;
  });
// Redraws in the other language. / Redesenha no outro idioma.
new MutationObserver(desenhar).observe(raiz, { attributes: true, attributeFilter: ["data-lang"] });
