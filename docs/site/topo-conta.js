// Header account: avatar with a menu (My account, Sign out) when signed in, "Sign in" when not. Every page loads it.
// Conta no cabeçalho: avatar com menu (Minha conta, Sair) para quem entrou, "Entrar" para quem não. Toda página carrega.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";

// Same config, so this is the same app and session the account page uses.
// Mesma configuração, então é o mesmo app e a mesma sessão da página da conta.
const auth = getAuth(initializeApp(firebaseConfig));

// Affiliate link (?ref=CODE on any page): the code is kept in this browser for 30 days and filled in at checkout.
// Only the code is kept, nothing personal; if storage is blocked, the buyer can still type it.
// Link de afiliado (?ref=CODIGO em qualquer página): o código fica neste navegador por 30 dias e entra no pagamento.
// Só o código fica guardado, nada pessoal; se o armazenamento estiver bloqueado, a pessoa ainda pode digitar.
try {
  const ref = (new URLSearchParams(location.search).get("ref") || "").trim().toUpperCase();
  if (/^[A-Z0-9]{4,20}$/.test(ref)) localStorage.setItem("nexus_ref", JSON.stringify({ codigo: ref, em: Date.now() }));
} catch (e) { /* storage blocked / armazenamento bloqueado */ }
const base = new URL("./", import.meta.url);
const idioma = document.getElementById("trocar-idioma");

const novo = (tag, classe, texto) => {
  const n = document.createElement(tag);
  if (classe) n.className = classe;
  if (texto) n.textContent = texto;
  return n;
};
// Both languages go in and the page's own CSS shows the right one. / Vão os dois idiomas e o CSS da página mostra o certo.
const rotulo = (n, pt, en) => {
  const e = novo("span", "en", en);
  e.lang = "en";
  n.append(novo("span", "pt", pt), e);
  return n;
};

// The account page brings people back here. / A página da conta traz a pessoa de volta para cá.
function enderecoEntrar() {
  const u = new URL("conta/", base);
  if (location.pathname !== u.pathname) {
    const daqui = location.pathname.slice(base.pathname.length).replace(/index\.html$/, "");
    u.searchParams.set("volta", "../" + daqui + location.search);
  }
  return u.href;
}

if (idioma) {
  const caixa = novo("div", "topo-conta");
  idioma.before(caixa);

  onAuthStateChanged(auth, (u) => {
    document.querySelectorAll(".topo-acoes > .entrar-topo").forEach((n) => n.remove());
    caixa.replaceChildren();

    if (!u) {
      const entrar = rotulo(novo("a", "topo-entrar"), "Entrar", "Sign in");
      entrar.href = enderecoEntrar();
      caixa.append(entrar);
      return;
    }

    const nome = u.displayName || (u.email || "").split("@")[0] || "Nexus";
    const botao = novo("button", "topo-avatar");
    botao.type = "button";
    botao.setAttribute("aria-expanded", "false");
    botao.setAttribute("aria-controls", "topo-conta-menu");
    // Named by the person, which reads the same in both languages. / Leva o nome da pessoa, igual nos dois idiomas.
    botao.setAttribute("aria-label", nome);
    const inicial = () => botao.replaceChildren(nome.charAt(0).toUpperCase());
    inicial();
    if (u.photoURL) {
      const foto = new Image();
      foto.alt = "";
      foto.referrerPolicy = "no-referrer";
      foto.onload = () => botao.replaceChildren(foto);
      foto.src = u.photoURL;
    }

    const menu = novo("div", "topo-conta-menu");
    menu.id = "topo-conta-menu";
    menu.hidden = true;
    const minha = rotulo(novo("a"), "Minha conta", "My account");
    minha.href = new URL("conta/", base).href;
    const sair = rotulo(novo("button"), "Sair", "Sign out");
    sair.type = "button";
    sair.onclick = async () => {
      sair.disabled = true;
      try { await signOut(auth); } catch (e) { sair.disabled = false; }
    };
    menu.append(novo("b", "", nome), novo("small", "", u.email || ""), minha, sair);
    caixa.append(botao, menu);

    botao.onclick = () => {
      menu.hidden = !menu.hidden;
      botao.setAttribute("aria-expanded", String(!menu.hidden));
    };
  });

  // Click outside or Esc closes the menu. / Clique fora ou Esc fecha o menu.
  const fechar = () => {
    const m = caixa.querySelector(".topo-conta-menu");
    if (!m || m.hidden) return false;
    m.hidden = true;
    caixa.querySelector(".topo-avatar").setAttribute("aria-expanded", "false");
    return true;
  };
  document.addEventListener("click", (e) => { if (!caixa.contains(e.target)) fechar(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && fechar()) caixa.querySelector(".topo-avatar").focus(); });
}
