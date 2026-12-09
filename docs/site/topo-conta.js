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
    const afi = rotulo(novo("a"), "Afiliados", "Affiliates");
    afi.href = new URL("conta/afiliado/", base).href;
    menu.append(novo("b", "", nome), novo("small", "", u.email || ""), minha, afi, sair);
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

// Account tabs: on the account and admin pages, a bar under the header moves between the screens.
// "Creator kit" shows only for an active creator record and "Admin" only for the account the Firestore rules let read "contas".
// Abas da conta: nas páginas da conta e do admin, uma barra embaixo do cabeçalho leva de uma tela para outra.
// "Kit do criador" só aparece com registro de criador ativo e "Admin" só para a conta que as regras do Firestore deixam ler "contas".
const aqui = location.pathname.slice(base.pathname.length);
const topo = document.querySelector("header.topo");
if (topo && /^(conta|admin)\//.test(aqui)) {
  const ABAS = [
    ["conta/", "Minha conta", "My account"],
    ["conta/afiliado/", "Afiliados", "Affiliates"],
    ["conta/criador/", "Kit do criador", "Creator kit", "criador"],
    ["conta/estorno/", "Regras de estorno", "Refund rules"],
    ["admin/", "Admin", "Admin", "admin"],
  ];
  const nav = novo("nav", "conta-abas");
  nav.setAttribute("aria-label", "Conta");
  const miolo = novo("div", "contem");
  nav.append(miolo);
  // The current tab is the longest path that starts this page's path. / A aba atual é o caminho mais longo que começa o desta página.
  const atual = ABAS.map((a) => a[0]).filter((c) => aqui.startsWith(c)).sort((a, b) => b.length - a.length)[0];
  const links = {};
  for (const [caminho, pt, en, so] of ABAS) {
    const a = rotulo(novo("a"), pt, en);
    a.href = new URL(caminho, base).href;
    if (caminho === atual) a.setAttribute("aria-current", "page");
    // Gated tabs start hidden, except on their own page. / Abas restritas começam escondidas, menos na própria página.
    if (so && caminho !== atual) a.hidden = true;
    if (so) links[so] = a;
    miolo.append(a);
  }
  topo.after(nav);
  onAuthStateChanged(auth, async (u) => {
    if (!u) return;
    try {
      const fs = await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js");
      const db = fs.getFirestore(auth.app);
      fs.getDoc(fs.doc(db, "criadores", u.uid)).then((d) => { if (d.exists() && d.data().ativo) links.criador.hidden = false; }).catch(() => {});
      fs.getDocs(fs.query(fs.collection(db, "contas"), fs.limit(1))).then(() => { links.admin.hidden = false; }).catch(() => {});
    } catch (e) { /* offline / sem rede */ }
  });
}
