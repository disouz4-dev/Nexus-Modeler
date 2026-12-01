// Administration panel: accounts, purchases, "bought / didn't buy" filter, grant and revoke.
// Painel de administração: contas, compras, filtro "comprou / não comprou", conceder e revogar.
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
  "fw-a1": ["Firmware da pedaleira compacta", "Compact pedalboard firmware"],
  "fw-a2": ["Firmware da pedaleira de chão", "Floor pedalboard firmware"]
};
const ESTADOS = { paga: ["Paga", "Paid"], concedida: ["Concedida", "Granted"], estornada: ["Estornada", "Refunded"], cancelada: ["Cancelada", "Cancelled"] };
const LIBERA = ["paga", "concedida"];
const par = (t, k) => (t[k] || [k, k])[em() ? 1 : 0];
const T = (pt, en) => (em() ? en : pt);

let contas = [];          // [{uid, email, nome, origem, criadaEm, ultimoAcesso}]
let compras = new Map();  // "uid_produto" -> data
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
  const [rc, rp] = await Promise.all([getDocs(collection(db, "contas")), getDocs(collection(db, "compras"))]);
  contas = rc.docs.map((d) => ({ uid: d.id, ...d.data() }));
  contas.sort((a, b) => ((b.ultimoAcesso && b.ultimoAcesso.toMillis()) || 0) - ((a.ultimoAcesso && a.ultimoAcesso.toMillis()) || 0));
  compras = new Map(rp.docs.map((d) => [d.id, d.data()]));
}

function desenhar() {
  const lista = document.querySelector("[data-lista]");
  lista.replaceChildren();
  let com = 0;
  const visiveis = [];
  contas.forEach((c) => {
    const compra = compras.get(c.uid + "_" + produto);
    const tem = !!compra && LIBERA.includes(compra.estado);
    if (tem) com++;
    if (situacao === "com" && !tem) return;
    if (situacao === "sem" && tem) return;
    if (busca && !((c.email || "") + " " + (c.nome || "")).toLowerCase().includes(busca)) return;
    visiveis.push([c, compra, tem]);
  });
  document.querySelector('[data-n="contas"]').textContent = contas.length;
  document.querySelector('[data-n="com"]').textContent = com;
  document.querySelector('[data-n="sem"]').textContent = contas.length - com;

  visiveis.forEach(([c, compra, tem]) => {
    const li = document.createElement("li");

    const quem = document.createElement("div");
    quem.className = "admin-quem";
    const b = document.createElement("b");
    b.textContent = c.nome || c.email || c.uid;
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
    const botao = document.createElement("button");
    botao.type = "button";
    botao.dataset.acao = tem ? "revogar" : "conceder";
    botao.textContent = tem ? T("Revogar", "Revoke") : T("Conceder", "Grant");
    // Two clicks: the first arms the button, the second does it.
    // Dois cliques: o primeiro arma o botão, o segundo executa.
    botao.addEventListener("click", async () => {
      if (!botao.hasAttribute("data-confirmar")) {
        botao.setAttribute("data-confirmar", "");
        botao.textContent = tem ? T("Confirmar revogação", "Confirm revoke") : T("Confirmar concessão", "Confirm grant");
        setTimeout(() => { if (botao.isConnected && !botao.disabled) { botao.removeAttribute("data-confirmar"); botao.textContent = tem ? T("Revogar", "Revoke") : T("Conceder", "Grant"); } }, 4000);
        return;
      }
      botao.disabled = true;
      erro("");
      try {
        if (tem) await revogar(c);
        else await conceder(c, compra);
        await carregar();
        desenhar();
      } catch (e) {
        erro(T("Não deu certo: ", "That didn't work: ") + (e.code || e.message));
        botao.disabled = false;
      }
    });
    acao.append(botao);

    li.append(quem, datas, acao);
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
