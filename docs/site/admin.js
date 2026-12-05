// Administration panel: accounts, purchases, content creators, "bought / didn't buy" filter, grant and revoke.
// Painel de administração: contas, compras, criadores de conteúdo, filtro "comprou / não comprou", conceder e revogar.
// No account id or email is written here: whoever can read "contas" is the main account, because the Firestore rules say so.
// Nenhum id ou e-mail de conta fica escrito aqui: quem consegue ler "contas" é a conta principal, porque as regras do Firestore mandam.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, collection, getDocs, doc, setDoc, updateDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const raiz = document.documentElement;
const em = () => raiz.getAttribute("data-lang") === "en";

// Neutral product names (same as conta.js).
// Nomes neutros dos produtos (os mesmos do conta.js).
const PRODUTOS = {
  "fw-a1": ["Firmware da Cube Baby", "Cube Baby firmware"],
  "fw-a2": ["Firmware da pedaleira de chão", "Floor pedalboard firmware"]
};
const ESTADOS = { paga: ["Paga", "Paid"], concedida: ["Concedida", "Granted"], estornada: ["Estornada", "Refunded"], cancelada: ["Cancelada", "Cancelled"] };
const LIBERA = ["paga", "concedida"];
const par = (t, k) => (t[k] || [k, k])[em() ? 1 : 0];
const T = (pt, en) => (em() ? en : pt);

let contas = [];            // [{uid, email, nome, origem, criadaEm, ultimoAcesso}]
let compras = new Map();    // "uid_produto" -> data
let criadores = new Map();  // uid -> data (criadores/{uid})
let produto = "fw-a1";
let situacao = "todas";
let busca = "";
let ligado = false;

function mostrar(vista) {
  document.querySelector("[data-carregando]").hidden = true;
  document.querySelectorAll("[data-vista]").forEach((s) => { s.hidden = s.getAttribute("data-vista") !== vista; });
}

function data(ts) {
  const d = ts && ts.toDate ? ts.toDate() : null;
  return d ? d.toLocaleString(em() ? "en" : "pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";
}

function erro(msg) {
  const p = document.querySelector("[data-erro]");
  p.textContent = msg || "";
  p.hidden = !msg;
}

async function carregar() {
  const [rc, rp, rk] = await Promise.all([
    getDocs(collection(db, "contas")), getDocs(collection(db, "compras")), getDocs(collection(db, "criadores"))
  ]);
  contas = rc.docs.map((d) => ({ uid: d.id, ...d.data() }));
  contas.sort((a, b) => ((b.ultimoAcesso && b.ultimoAcesso.toMillis()) || 0) - ((a.ultimoAcesso && a.ultimoAcesso.toMillis()) || 0));
  compras = new Map(rp.docs.map((d) => [d.id, d.data()]));
  criadores = new Map(rk.docs.map((d) => [d.id, d.data()]));
}

// Active creator record, or null.
// Registro de criador ativo, ou null.
const criadorAtivo = (uid) => { const k = criadores.get(uid); return k && k.ativo ? k : null; };
const criadorLibera = (k, p) => !!k && (k.todas || (Array.isArray(k.produtos) && k.produtos.includes(p)));

// Two-click button: the first click arms it, the second runs the action.
// Botão de dois cliques: o primeiro arma, o segundo executa a ação.
function botaoConfirma(rotulo, rotuloConfirma, tipo, acao) {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.acao = tipo;
  b.textContent = rotulo;
  b.addEventListener("click", async () => {
    if (!b.hasAttribute("data-confirmar")) {
      b.setAttribute("data-confirmar", "");
      b.textContent = rotuloConfirma;
      setTimeout(() => { if (b.isConnected && !b.disabled) { b.removeAttribute("data-confirmar"); b.textContent = rotulo; } }, 4000);
      return;
    }
    b.disabled = true;
    erro("");
    try {
      await acao();
      await carregar();
      desenhar();
    } catch (e) {
      erro(T("Não deu certo: ", "That didn't work: ") + (e.code || e.message));
      b.disabled = false;
    }
  });
  return b;
}

// Content creator control: off, every firmware, or chosen ones; saved with a two-click confirm.
// Controle de criador de conteúdo: desligado, todas as firmwares ou as escolhidas; salva com confirmação de dois cliques.
function controleCriador(c) {
  const atual = criadorAtivo(c.uid);
  const modoAtual = !atual ? "nao" : atual.todas ? "todas" : "escolhidas";
  const escolhidasAtuais = new Set(atual && Array.isArray(atual.produtos) ? atual.produtos : []);

  const det = document.createElement("details");
  det.className = "admin-criador";
  const sum = document.createElement("summary");
  sum.textContent = T("Criador de conteúdo: ", "Content creator: ") +
    (modoAtual === "nao" ? T("desligado", "off") : modoAtual === "todas" ? T("todas as firmwares", "every firmware") :
      [...escolhidasAtuais].map((p) => par(PRODUTOS, p)).join(", ") || T("nenhuma firmware", "no firmware")) +
    // The creator's own Pix key, for paying them. / A chave Pix do próprio criador, para pagar a ele.
    ((criadores.get(c.uid) || {}).pix ? " · Pix" + (criadores.get(c.uid).pixTipo ? " (" + criadores.get(c.uid).pixTipo + ")" : "") + ": " + criadores.get(c.uid).pix : "");
  det.append(sum);

  const corpo = document.createElement("div");
  corpo.className = "admin-criador-corpo";
  const nome = "modo-" + c.uid;
  const modos = document.createElement("div");
  modos.className = "admin-modos";
  [["nao", T("Desligado", "Off")], ["todas", T("Todas as firmwares pagas", "Every paid firmware")], ["escolhidas", T("Só as escolhidas", "Only chosen ones")]].forEach(([v, r]) => {
    const l = document.createElement("label");
    const i = document.createElement("input");
    i.type = "radio"; i.name = nome; i.value = v; i.checked = v === modoAtual;
    l.append(i, document.createTextNode(" " + r));
    modos.append(l);
  });
  const caixas = document.createElement("div");
  caixas.className = "admin-caixas";
  Object.keys(PRODUTOS).forEach((p) => {
    const l = document.createElement("label");
    const i = document.createElement("input");
    i.type = "checkbox"; i.value = p; i.checked = escolhidasAtuais.has(p);
    l.append(i, document.createTextNode(" " + par(PRODUTOS, p) + " (" + p + ")"));
    caixas.append(l);
  });
  const nota = document.createElement("input");
  nota.type = "text"; nota.maxLength = 200; nota.className = "admin-nota";
  nota.placeholder = T("Nota (opcional, até 200 letras)", "Note (optional, up to 200 characters)");
  nota.value = (criadores.get(c.uid) || {}).nota || "";

  const modo = () => (modos.querySelector("input:checked") || {}).value || "nao";
  const atualizarCaixas = () => { caixas.hidden = modo() !== "escolhidas"; };
  modos.addEventListener("change", atualizarCaixas);
  atualizarCaixas();

  const salvar = botaoConfirma(T("Salvar", "Save"), T("Confirmar", "Confirm"), "conceder", async () => {
    const m = modo();
    const produtos = [...caixas.querySelectorAll("input:checked")].map((i) => i.value);
    if (m === "escolhidas" && produtos.length === 0) throw new Error(T("marque ao menos uma firmware", "tick at least one firmware"));
    const anterior = criadores.get(c.uid);
    const dados = {
      uid: c.uid, email: (c.email || "").toLowerCase(),
      ativo: m !== "nao", todas: m === "todas",
      produtos: m === "escolhidas" ? produtos : [],
      concedidaPor: auth.currentUser.email, atualizadaEm: serverTimestamp()
    };
    if (nota.value.trim()) dados.nota = nota.value.trim().slice(0, 200);
    if (!anterior || !anterior.criadaEm) dados.criadaEm = serverTimestamp();
    // Unmarking only turns "ativo" off; the record stays.
    // Desmarcar só desliga o "ativo"; o registro fica.
    await setDoc(doc(db, "criadores", c.uid), dados, { merge: true });
  });

  corpo.append(modos, caixas, nota, salvar);
  det.append(corpo);
  return det;
}

function desenhar() {
  const lista = document.querySelector("[data-lista]");
  lista.replaceChildren();
  let porCompra = 0, porCriador = 0;
  const visiveis = [];
  contas.forEach((c) => {
    const compra = compras.get(c.uid + "_" + produto);
    const temCompra = !!compra && LIBERA.includes(compra.estado);
    const criador = criadorAtivo(c.uid);
    const temCriador = !temCompra && criadorLibera(criador, produto);
    const tem = temCompra || temCriador;
    if (temCompra) porCompra++;
    if (temCriador) porCriador++;
    if (situacao === "com" && !tem) return;
    if (situacao === "sem" && tem) return;
    if (situacao === "criadores" && !criador) return;
    if (busca && !((c.email || "") + " " + (c.nome || "")).toLowerCase().includes(busca)) return;
    visiveis.push({ c, compra, temCompra, temCriador, criador });
  });
  const com = porCompra + porCriador;
  document.querySelector('[data-n="contas"]').textContent = contas.length;
  document.querySelector('[data-n="com"]').textContent = com;
  document.querySelector('[data-n="detalhe"]').textContent = porCompra + T(" por compra · ", " by purchase · ") + porCriador + T(" por criador", " by creator");
  document.querySelector('[data-n="sem"]').textContent = contas.length - com;

  visiveis.forEach(({ c, compra, temCompra, temCriador, criador }) => {
    const li = document.createElement("li");

    const quem = document.createElement("div");
    quem.className = "admin-quem";
    const b = document.createElement("b");
    b.textContent = c.nome || c.email || c.uid;
    if (criador) {
      const selo = document.createElement("span");
      selo.className = "admin-selo-criador";
      selo.textContent = T("Criador", "Creator");
      b.append(" ", selo);
    }
    const s = document.createElement("span");
    s.textContent = (c.email || "") + (c.origem ? " · " + c.origem : "");
    quem.append(b, s);

    const datas = document.createElement("div");
    datas.className = "admin-datas";
    const d1 = document.createElement("span");
    d1.textContent = T("Criada ", "Created ") + data(c.criadaEm);
    const d2 = document.createElement("span");
    d2.textContent = T("Último acesso ", "Last seen ") + data(c.ultimoAcesso);
    datas.append(d1, d2);

    const acao = document.createElement("div");
    acao.className = "admin-acao";
    if (compra) {
      const est = document.createElement("span");
      est.className = "conta-estado";
      est.dataset.estado = compra.estado || "";
      est.textContent = par(ESTADOS, compra.estado) + (compra.criadaEm ? " · " + data(compra.criadaEm).split(/[ ,]/)[0] : "");
      acao.append(est);
    }
    if (temCriador) {
      // Access that comes from the creator mark, not from a purchase.
      // Acesso que vem da marca de criador, não de compra.
      const est = document.createElement("span");
      est.className = "conta-estado";
      est.dataset.estado = "criador";
      est.textContent = T("Acesso de criador", "Creator access");
      acao.append(est);
    }
    acao.append(temCompra
      ? botaoConfirma(T("Revogar", "Revoke"), T("Confirmar revogação", "Confirm revoke"), "revogar", () => revogar(c))
      : botaoConfirma(T("Conceder", "Grant"), T("Confirmar concessão", "Confirm grant"), "conceder", () => conceder(c, compra)));

    li.append(quem, datas, acao, controleCriador(c));
    lista.append(li);
  });
  document.querySelector("[data-vazio]").hidden = visiveis.length > 0;
}

// Grant: "concedida" with who granted it; keeps any earlier payment fields and the first date.
// Conceder: "concedida" com quem concedeu; mantém os campos de um pagamento anterior e a primeira data.
async function conceder(c, anterior) {
  const dados = {
    uid: c.uid, email: (c.email || "").toLowerCase(), produto, plano: "completo",
    estado: "concedida", concedidaPor: auth.currentUser.email
  };
  if (!anterior || !anterior.criadaEm) dados.criadaEm = serverTimestamp();
  await setDoc(doc(db, "compras", c.uid + "_" + produto), dados, { merge: true });
}

// Revoke: state becomes "cancelada"; purchases are never deleted.
// Revogar: o estado vira "cancelada"; compra nunca é apagada.
async function revogar(c) {
  await updateDoc(doc(db, "compras", c.uid + "_" + produto), { estado: "cancelada" });
}

function ligarFiltros() {
  const sel = document.querySelector('[data-filtro="produto"]');
  const opcoes = () => {
    sel.replaceChildren(...Object.keys(PRODUTOS).map((k) => {
      const o = document.createElement("option");
      o.value = k;
      o.textContent = par(PRODUTOS, k) + " (" + k + ")";
      o.selected = k === produto;
      return o;
    }));
  };
  opcoes();
  sel.addEventListener("change", () => { produto = sel.value; desenhar(); });
  document.querySelectorAll("[data-situacao]").forEach((b) => b.addEventListener("click", () => {
    situacao = b.dataset.situacao;
    document.querySelectorAll("[data-situacao]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    desenhar();
  }));
  document.querySelector('[data-filtro="busca"]').addEventListener("input", (ev) => { busca = ev.target.value.trim().toLowerCase(); desenhar(); });
  // Redraw dates and labels when the language switches.
  // Redesenha datas e rótulos quando o idioma muda.
  new MutationObserver(() => { opcoes(); desenhar(); }).observe(raiz, { attributes: true, attributeFilter: ["data-lang"] });
}

onAuthStateChanged(auth, async (u) => {
  if (!u) { mostrar("fora"); return; }
  try {
    await carregar();
  } catch (e) {
    mostrar("negado");
    return;
  }
  if (!ligado) { ligarFiltros(); ligado = true; }
  mostrar("painel");
  desenhar();
});
