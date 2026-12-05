// Nexus account (Firebase Auth, project "nexusmodeler"): sign in, sign up, password reset, account panel and the purchase page.
// Conta Nexus (Firebase Auth, projeto "nexusmodeler"): entrar, criar conta, senha esquecida, painel da conta e a página de compra.
// Purchases are never written from the browser; the payment Worker (InfinitePay) writes them.
// Compras nunca são gravadas pelo navegador; quem grava é o Worker de pagamento (InfinitePay).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, sendEmailVerification,
  sendPasswordResetEmail, signOut, useDeviceLanguage
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, collection, query, where, getDocs, doc, getDoc, setDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { LOJA, NIVEL } from "./loja.js?v=20261203e";
import { ligarTipo, lerPix } from "./pix.js?v=20261205a";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
useDeviceLanguage(auth);
const raiz = document.documentElement;
const ehCompra = !!document.querySelector('[data-vista="pronto"]');

// Friendly error text for the Firebase codes people actually hit.
// Texto de erro amigável para os códigos do Firebase que as pessoas encontram de verdade.
const ERROS = {
  "auth/invalid-email": ["E-mail inválido.", "Invalid email."],
  "auth/missing-password": ["Digite a senha.", "Type the password."],
  "auth/invalid-credential": ["E-mail ou senha não conferem.", "Email or password don't match."],
  "auth/wrong-password": ["E-mail ou senha não conferem.", "Email or password don't match."],
  "auth/user-not-found": ["E-mail ou senha não conferem.", "Email or password don't match."],
  "auth/email-already-in-use": ["Já existe conta com esse e-mail. Entre ou peça uma senha nova.", "There's already an account with that email. Sign in or reset the password."],
  "auth/weak-password": ["A senha precisa de 8 letras ou mais.", "The password needs 8 characters or more."],
  "auth/too-many-requests": ["Muitas tentativas. Espere alguns minutos.", "Too many attempts. Wait a few minutes."],
  "auth/network-request-failed": ["Sem conexão. Tente de novo.", "No connection. Try again."],
  "auth/popup-closed-by-user": ["A janela do Google foi fechada antes de terminar.", "The Google window was closed before finishing."],
  "auth/unauthorized-domain": ["O login com o Google está fora do ar neste momento. Tente de novo mais tarde ou entre com e-mail e senha.", "Google sign-in is down right now. Try again later or sign in with email and password."],
  "auth/operation-not-allowed": ["Esse jeito de entrar está fora do ar neste momento. Tente o outro.", "This sign-in method is down right now. Try the other one."],
  "auth/account-exists-with-different-credential": ["Esse e-mail já entra de outro jeito. Use o mesmo de antes.", "This email already signs in another way. Use the same one as before."]
};
const em = () => raiz.getAttribute("data-lang") === "en";
function textoErro(e) {
  const par = ERROS[e && e.code] || ["Não deu certo. Tente de novo.", "That didn't work. Try again."];
  return par[em() ? 1 : 0];
}

// Only same-site relative return paths, so a link can't bounce people elsewhere.
// Só caminhos de volta relativos do próprio site, para nenhum link mandar a pessoa para fora.
function destinoVolta() {
  const v = new URLSearchParams(location.search).get("volta");
  if (!v || !/^\.\.\/[a-z0-9\-\/]*(\?[a-z0-9=&\-]*)?$/i.test(v)) return null;
  return v;
}

function mostrar(vista) {
  document.querySelector("[data-carregando]").hidden = true;
  document.querySelectorAll("[data-vista]").forEach((s) => { s.hidden = s.getAttribute("data-vista") !== vista; });
  const alvo = document.querySelector(`[data-vista="${vista}"] h2`);
  if (alvo && document.activeElement && document.activeElement !== document.body) { alvo.setAttribute("tabindex", "-1"); alvo.focus({ preventScroll: true }); }
}

// Product names: the unit is named since 01/12 (cleared by the lawyer); the floor unit keeps a neutral name for now.
// Nomes dos produtos: o aparelho é citado pelo nome desde 01/12 (liberado pelo advogado); o de chão segue neutro por ora.
const PRODUTOS = {
  "fw-a1": ["Firmware da Cube Baby", "Cube Baby firmware"],
  "fw-a2": ["Firmware da pedaleira de chão", "Floor pedalboard firmware"]
};
const ESTADOS = { paga: ["Paga", "Paid"], concedida: ["Concedida", "Granted"], estornada: ["Estornada", "Refunded"], cancelada: ["Cancelada", "Cancelled"] };
const par = (t, k) => (t[k] || [k, k])[em() ? 1 : 0];
// "paga" and "concedida" both unlock the firmware.
// "paga" e "concedida" liberam a firmware.
const LIBERA = ["paga", "concedida"];
const T = (pt, en) => (em() ? en : pt);

// Account profile in "contas/{uid}" (same fields the editor writes); "origem" and "criadaEm" only on the first write.
// Perfil da conta em "contas/{uid}" (os mesmos campos que o editor grava); "origem" e "criadaEm" só na primeira gravação.
// Content creator record in "criadores/{uid}": while "ativo", unlocks every paid firmware ("todas") or the listed "produtos".
// Registro de criador em "criadores/{uid}": enquanto "ativo", libera todas as firmwares pagas ("todas") ou as de "produtos".
async function lerCriador(u) {
  try {
    const d = await getDoc(doc(db, "criadores", u.uid));
    const c = d.exists() ? d.data() : null;
    return c && c.ativo ? c : null;
  } catch (e) { return null; }
}
const criadorLibera = (c, p) => !!c && (c.todas || (Array.isArray(c.produtos) && c.produtos.includes(p)));

// Pix key form (creator box). / Formulário da chave Pix (caixa do criador).
function ligarPix(f, atual, tipo) {
  if (!f) return;
  ligarTipo(f, f.dataset.ligado ? "" : tipo, atual);
  if (f.dataset.ligado) return;
  f.dataset.ligado = "1";
  const okP = f.querySelector("[data-pix-ok]"), erro = f.querySelector("[data-pix-erro]");
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    okP.hidden = erro.hidden = true;
    let chave;
    try { chave = lerPix(f); } catch (e) { erro.textContent = e.message; erro.hidden = false; return; }
    f.querySelector("button").disabled = true;
    try {
      const r = await fetch((LOJA.servidor || LOJA.teste).replace(/\/$/, "") + "/pix", {
        method: "POST", headers: { Authorization: "Bearer " + (await auth.currentUser.getIdToken()), "Content-Type": "application/json" }, body: JSON.stringify(chave)
      });
      if (!r.ok) throw new Error(r.status);
      f.pix.value = chave.pix; okP.textContent = T("Chave Pix salva.", "Pix key saved."); okP.hidden = false;
    } catch (e) { erro.textContent = T("Não consegui salvar a chave. Tente de novo.", "Couldn't save the key. Try again."); erro.hidden = false; }
    f.querySelector("button").disabled = false;
  };
}

async function mostrarCriador(u) {
  const caixa = document.querySelector("[data-criador]");
  if (!caixa) return;
  const c = await lerCriador(u);
  caixa.hidden = !c;
  if (!c) return;
  const txt = c.todas
    ? T("Todas as firmwares pagas estão liberadas para você.", "Every paid firmware is unlocked for you.")
    : T("Liberadas para você: ", "Unlocked for you: ") + (c.produtos || []).map((p) => par(PRODUTOS, p)).join(", ") + ".";
  caixa.querySelector("[data-criador-texto]").textContent = txt;
  ligarPix(caixa.querySelector("[data-form-pix]"), c.pix || "", c.pixTipo || "");
}

async function registrarConta(u) {
  if (!u.email) return;
  try {
    const ref = doc(db, "contas", u.uid);
    const atual = await getDoc(ref);
    const dados = { email: u.email, ultimoAcesso: serverTimestamp() };
    if (u.displayName) dados.nome = u.displayName.slice(0, 120);
    if (!atual.exists()) { dados.origem = "site"; dados.criadaEm = serverTimestamp(); }
    await setDoc(ref, dados, { merge: true });
  } catch (e) { /* profile is best effort / o perfil é só registro */ }
}

// Purchases live in "compras/{uid}_{produto}"; the rules only let the owner read them and nobody write from the browser.
// As compras ficam em "compras/{uid}_{produto}"; as regras só deixam o dono ler e ninguém gravar pelo navegador.
async function listarCompras(u) {
  const lista = document.querySelector("[data-compras]");
  if (!lista) return;
  let docs = [];
  try {
    const r = await getDocs(query(collection(db, "compras"), where("uid", "==", u.uid)));
    docs = r.docs.map((d) => d.data());
  } catch (e) { docs = []; /* store not open yet / loja ainda não abriu */ }
  lista.replaceChildren();
  docs.forEach((c) => {
    const li = document.createElement("li");
    const info = document.createElement("div");
    const nome = document.createElement("b");
    // The plan after the unit (Essentials or Pro; the old single "completo" plan reads as Pro).
    // O plano depois do aparelho (Essentials ou Pro; o plano único antigo "completo" aparece como Pro).
    const planoNome = { essentials: "Essentials", pro: "Pro", completo: "Pro" }[c.plano] || "";
    nome.textContent = par(PRODUTOS, c.produto) + (planoNome ? " · " + planoNome : "");
    const quando = document.createElement("small");
    const data = c.criadaEm && c.criadaEm.toDate ? c.criadaEm.toDate() : null;
    quando.textContent = data ? data.toLocaleDateString(em() ? "en" : "pt-BR") : "";
    info.append(nome, quando);
    const est = document.createElement("span");
    est.className = "conta-estado";
    est.dataset.estado = c.estado || "";
    est.textContent = par(ESTADOS, c.estado || "");
    li.append(info, est);
    lista.append(li);
  });
  lista.hidden = docs.length === 0;
  document.querySelectorAll("[data-sem-compras]").forEach((p) => { p.toggleAttribute("data-vazio", docs.length === 0); p.style.display = docs.length ? "none" : ""; });
}

function erroNo(form, e) {
  const p = form.querySelector("[data-erro]");
  p.textContent = textoErro(e);
  p.hidden = false;
}

function ocupado(form, sim) {
  form.querySelectorAll("button, input").forEach((el) => { el.disabled = sim; });
}

// ----- Account page / Página da conta -----
function vistaPorHash() {
  const h = location.hash.replace("#", "");
  return ["entrar", "criar", "senha"].includes(h) ? h : "entrar";
}

function preencherPainel(u) {
  document.querySelectorAll("[data-nome]").forEach((el) => { el.textContent = u.displayName || u.email; });
  document.querySelectorAll("[data-email]").forEach((el) => { el.textContent = u.email || ""; });
  const av = document.querySelector("[data-avatar]");
  if (av) av.textContent = (u.displayName || u.email || "?").trim().charAt(0).toUpperCase();
  const ver = document.querySelector("[data-verificar]");
  if (ver) ver.hidden = !!u.emailVerified;
}

async function entrarGoogle() {
  const prov = new GoogleAuthProvider();
  prov.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(auth, prov);
  } catch (e) {
    // Popup blocked (common on phones): fall back to a full-page redirect.
    // Janela bloqueada (comum no celular): cai para o redirecionamento da página inteira.
    if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, prov);
      return;
    }
    if (e.code === "auth/cancelled-popup-request") return;
    // Google errors show under the Google button, since the email form may be closed.
    // Erros do Google aparecem embaixo do botão do Google, porque o formulário de e-mail pode estar fechado.
    const p = document.querySelector('[data-vista]:not([hidden]) [data-erro-google]');
    if (p) { p.textContent = textoErro(e); p.hidden = false; }
  }
}

function ligarConta() {
  document.querySelectorAll("[data-google]").forEach((b) => b.addEventListener("click", entrarGoogle));

  // The email and password fields stay closed until the "with email" button is clicked.
  // Os campos de e-mail e senha ficam fechados até clicar no botão "com e-mail".
  document.querySelectorAll("[data-abrir-email]").forEach((b) => b.addEventListener("click", () => {
    const vista = b.closest("[data-vista]");
    const form = vista.querySelector("[data-form-email]");
    b.hidden = true;
    vista.querySelector(".conta-ou").hidden = true;
    form.hidden = false;
    form.querySelector("input").focus();
  }));

  const fEntrar = document.querySelector('[data-form="entrar"]');
  fEntrar.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    fEntrar.querySelector("[data-erro]").hidden = true;
    ocupado(fEntrar, true);
    try { await signInWithEmailAndPassword(auth, fEntrar.email.value.trim(), fEntrar.senha.value); }
    catch (e) { erroNo(fEntrar, e); }
    finally { ocupado(fEntrar, false); }
  });

  const fCriar = document.querySelector('[data-form="criar"]');
  fCriar.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    fCriar.querySelector("[data-erro]").hidden = true;
    if (fCriar.senha.value.length < 8) { erroNo(fCriar, { code: "auth/weak-password" }); return; }
    ocupado(fCriar, true);
    try {
      const r = await createUserWithEmailAndPassword(auth, fCriar.email.value.trim(), fCriar.senha.value);
      const nome = fCriar.nome.value.trim();
      if (nome) { await updateProfile(r.user, { displayName: nome }); registrarConta(r.user); }
      await sendEmailVerification(r.user, { url: location.origin + location.pathname });
      preencherPainel(r.user);
    } catch (e) { erroNo(fCriar, e); }
    finally { ocupado(fCriar, false); }
  });

  const fSenha = document.querySelector('[data-form="senha"]');
  fSenha.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    fSenha.querySelector("[data-erro]").hidden = true;
    fSenha.querySelector("[data-ok]").hidden = true;
    ocupado(fSenha, true);
    try {
      await sendPasswordResetEmail(auth, fSenha.email.value.trim(), { url: location.origin + location.pathname + "#entrar" });
      fSenha.querySelector("[data-ok]").hidden = false;
    } catch (e) {
      // Don't reveal whether the email has an account.
      // Não revela se o e-mail tem conta.
      if (e.code === "auth/user-not-found") fSenha.querySelector("[data-ok]").hidden = false;
      else erroNo(fSenha, e);
    } finally { ocupado(fSenha, false); }
  });

  document.querySelector("[data-reenviar]").addEventListener("click", async (ev) => {
    const b = ev.currentTarget;
    b.disabled = true;
    try { await sendEmailVerification(auth.currentUser, { url: location.origin + location.pathname }); } catch (e) { b.disabled = false; }
  });
  document.querySelector("[data-sair]").addEventListener("click", () => signOut(auth));

  window.addEventListener("hashchange", () => { if (!auth.currentUser) mostrar(vistaPorHash()); });

  onAuthStateChanged(auth, (u) => {
    if (!u) { mostrar(vistaPorHash()); return; }
    const volta = destinoVolta();
    if (volta) { location.replace(volta); return; }
    preencherPainel(u);
    mostrar("painel");
    registrarConta(u).then(() => listarCompras(u));
    mostrarCriador(u);
  });
}

// ----- Purchase page / Página de compra -----
function ligarCompra() {
  // Neutral product keys only, and a known plan; Pro is the default.
  // Só chaves de produto neutras e um plano conhecido; a Pro é o padrão.
  const qs = new URLSearchParams(location.search);
  const produto = (qs.get("produto") || "").trim();
  const plano = (qs.get("plano") || "pro").trim();
  const item = LOJA.produtos[produto];
  const oferta = item && item.planos[plano];
  if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(produto) || !oferta || (produto === "teste" && qs.get("teste") !== "1")) { mostrar("sem-produto"); return; }
  document.querySelector("[data-produto]").textContent = item.aparelho;
  document.querySelector("[data-plano]").textContent = oferta.nome;
  // Price in cents from the display text ("R$ 29,99"); the Worker's own price is what is charged.
  // Preço em centavos a partir do texto ("R$ 29,99"); o que se cobra é o preço do próprio Worker.
  const cheio = Math.round(Number(oferta.preco.replace(/[^0-9,]/g, "").replace(",", ".")) * 100);
  const reais = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  let codigo = "";
  const precoAgora = (desconto) => {
    // Same rule as the Worker: never below R$ 1. / Mesma regra do Worker: nunca abaixo de R$ 1.
    const c = desconto ? Math.max(Math.min(cheio, 100), Math.round(cheio * (1 - desconto))) : cheio;
    document.querySelector("[data-preco]").textContent = desconto ? reais(c) + " (" + oferta.preco + " − " + Math.round(desconto * 100) + "%)" : oferta.preco;
    document.querySelector("[data-preco-botao]").textContent = reais(c);
  };
  precoAgora(0);
  const volta = "../comprar/?produto=" + produto + "&plano=" + plano + (qs.get("teste") === "1" ? "&teste=1" : "");
  document.querySelector("[data-ir-entrar]").href = "../conta/?volta=" + encodeURIComponent(volta) + "#entrar";
  // Signing out and going to the sign-in page, so a saved session never traps the buyer.
  // Sai da conta e vai para a entrada, para uma sessão salva nunca prender quem compra.
  document.querySelector("[data-trocar-conta]").onclick = async () => {
    await signOut(auth);
    location.href = "../conta/?volta=" + encodeURIComponent(volta) + "#entrar";
  };
  const fimPagamento = () => {
    document.querySelector("[data-pagar]").hidden = true;
    document.querySelector("[data-pago]").hidden = false;
  };
  // Back from InfinitePay: asks the Worker to check the payment too, in case InfinitePay's own notice never arrives.
  // Volta da InfinitePay: pede ao Worker para conferir o pagamento também, caso o aviso da própria InfinitePay não chegue.
  const conferirPagamento = async (u) => {
    const servidor = LOJA.servidor || (qs.get("teste") === "1" ? LOJA.teste : "");
    const corpo = { order_nsu: qs.get("order_nsu") || "", transaction_nsu: qs.get("transaction_nsu") || "", slug: qs.get("slug") || "" };
    if (!servidor || !corpo.order_nsu || !corpo.transaction_nsu || !corpo.slug) return;
    for (let i = 0; i < 6; i++) {
      try {
        const r = await fetch(servidor.replace(/\/$/, "") + "/conferir", {
          method: "POST",
          headers: { Authorization: "Bearer " + (await u.getIdToken()), "Content-Type": "application/json" },
          body: JSON.stringify(corpo)
        });
        if (r.ok && (await r.json()).pago) return;
      } catch (e) { /* tries again / tenta de novo */ }
      await new Promise((f) => setTimeout(f, 5000));
    }
  };
  // Affiliate code: filled from the link (?ref=, kept 30 days) and checked with the Worker before showing the discount.
  // Código de afiliado: vem do link (?ref=, guardado por 30 dias) e é conferido com o Worker antes de mostrar o desconto.
  let codigoLigado = false;
  const ligarCodigo = (servidor) => {
    if (codigoLigado) return;
    codigoLigado = true;
    const form = document.querySelector("[data-codigo-form]"), campo = document.querySelector("[data-codigo]"), msg = document.querySelector("[data-codigo-msg]");
    const dizer = (texto, ruim) => { msg.textContent = texto; msg.hidden = !texto; msg.classList.toggle("conta-erro", !!ruim); };
    const aplicar = async () => {
      const c = campo.value.trim().toUpperCase();
      campo.value = c;
      codigo = "";
      precoAgora(0);
      if (!c) { dizer(""); return; }
      if (!/^[A-Z0-9]{4,20}$/.test(c)) { dizer(em() ? "Codes have 4 to 20 letters and numbers." : "O código tem de 4 a 20 letras e números.", true); return; }
      try {
        const r = await fetch(servidor.replace(/\/$/, "") + "/codigo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ codigo: c }) });
        const j = await r.json();
        if (!r.ok || !j.valido) { dizer(em() ? "This code is not valid." : "Este código não vale.", true); return; }
        codigo = c;
        precoAgora(j.desconto);
        dizer(em() ? Math.round(j.desconto * 100) + "% off with " + c + "." : Math.round(j.desconto * 100) + "% de desconto com " + c + ".");
      } catch (e) { dizer(em() ? "Couldn't check the code. Try again." : "Não consegui conferir o código. Tente de novo.", true); }
    };
    form.onsubmit = (ev) => { ev.preventDefault(); aplicar(); };
    let salvo = "";
    try {
      const g = JSON.parse(localStorage.getItem("nexus_ref") || "null");
      if (g && Date.now() - g.em < 30 * 864e5) salvo = g.codigo;
    } catch (e) { /* storage blocked / armazenamento bloqueado */ }
    const doLink = (qs.get("ref") || "").trim();
    if (doLink || salvo) { campo.value = doLink || salvo; aplicar(); }
  };
  let conferido = false;
  onAuthStateChanged(auth, (u) => {
    if (!u) { mostrar("fora"); return; }
    registrarConta(u);
    document.querySelector("[data-email]").textContent = u.email || "";
    mostrar("pronto");
    if (qs.get("pago") === "1") { fimPagamento(); if (!conferido) { conferido = true; conferirPagamento(u); } return; }
    // A paid or granted purchase of this plan or a higher one wins; otherwise a creator record that covers it.
    // Compra paga ou concedida deste plano ou de um mais alto vem primeiro; senão, registro de criador que cubra o produto.
    Promise.all([
      getDoc(doc(db, "compras", u.uid + "_" + produto)).catch(() => null),
      lerCriador(u)
    ]).then(([d, c]) => {
      const dados = d && d.exists() ? d.data() : null;
      const valida = !!dados && LIBERA.includes(dados.estado);
      const nivelTem = valida ? (NIVEL[dados.plano] || NIVEL.pro) : 0;
      const paga = nivelTem >= NIVEL[plano];
      const criador = !paga && criadorLibera(c, produto);
      document.querySelector("[data-ja-tem]").hidden = !paga;
      document.querySelector("[data-ja-criador]").hidden = !criador;
      // Test mode lets an account that already has the firmware reach the payment; the normal address still stops here.
      // O modo de teste deixa quem já tem a firmware chegar ao pagamento; no endereço normal continua parando aqui.
      const testando = !LOJA.servidor && qs.get("teste") === "1";
      if ((paga || criador) && !testando) return;
      document.querySelectorAll("[data-subir]").forEach((e) => { e.hidden = !(valida && nivelTem < NIVEL[plano]); });
      const servidor = LOJA.servidor || (qs.get("teste") === "1" ? LOJA.teste : "");
      const aberto = !!servidor;
      document.querySelector("[data-em-breve]").hidden = aberto;
      document.querySelector("[data-pagar]").hidden = !aberto;
      if (!aberto) return;
      ligarCodigo(servidor);
      const botao = document.querySelector("[data-abrir-pagamento]");
      const erro = document.querySelector("[data-erro-pagamento]");
      botao.onclick = async () => {
        erro.hidden = true;
        botao.disabled = true;
        const rotulos = botao.innerHTML;
        botao.textContent = em() ? "Opening InfinitePay…" : "Abrindo a InfinitePay…";
        try {
          // The Worker checks who is signed in and creates the InfinitePay checkout for this plan; then we go there.
          // O Worker confere quem está logado e cria o pagamento da InfinitePay para este plano; depois vamos para lá.
          const r = await fetch(servidor.replace(/\/$/, "") + "/preferencia", {
            method: "POST",
            headers: { Authorization: "Bearer " + (await u.getIdToken()), "Content-Type": "application/json" },
            body: JSON.stringify({ produto, plano, ...(codigo ? { codigo } : {}) })
          });
          const j = await r.json();
          if (!r.ok || !j.url) throw new Error(j.erro || "pagamento");
          location.href = j.url;
        } catch (e) {
          erro.textContent = e.message === "ja tem"
            ? (em() ? "This account already owns this firmware." : "Esta conta já tem esta firmware.")
            : e.message === "codigo proprio"
            ? (em() ? "You can't use your own affiliate code." : "Você não pode usar o seu próprio código de afiliado.")
            : e.message === "codigo"
            ? (em() ? "This affiliate code is not valid anymore. Remove it to pay the full price." : "Este código de afiliado não vale mais. Apague o código para pagar o preço cheio.")
            : (em() ? "The payment didn't open. Try again in a moment." : "O pagamento não abriu. Tente de novo em instantes.");
          // In test mode the reason is shown. / No modo de teste o motivo aparece.
          if (qs.get("teste") === "1") erro.textContent += " (" + e.message + ")";
          erro.hidden = false;
          botao.innerHTML = rotulos;
          botao.disabled = false;
        }
      };
    });
  });
}

getRedirectResult(auth).catch(() => { /* handled by the state listener / o ouvinte de estado cuida */ });
if (ehCompra) ligarCompra(); else ligarConta();
