// Affiliate page: asks to join (name, code, Pix key) and shows the code, the link and the sales with their commission.
// Everything goes through the payment Worker; the buyer's email never reaches this page.
// Página do afiliado: pede para entrar (nome, código, chave Pix) e mostra o código, o link e as vendas com a comissão.
// Tudo passa pelo Worker de pagamento; o e-mail de quem comprou nunca chega a esta página.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";
import { LOJA } from "./loja.js?v=20261203e";
import { ligarTipo, lerPix } from "./pix.js?v=20261205a";

const auth = getAuth(initializeApp(firebaseConfig));
const raiz = document.documentElement;
const em = () => raiz.getAttribute("data-lang") === "en";
const T = (pt, en) => (em() ? en : pt);
const $ = (s) => document.querySelector(s);
const servidor = (LOJA.servidor || LOJA.teste).replace(/\/$/, "");
const PLANOS = { essentials: "Essentials", pro: "Pro", gratis: "Core" };
const ESTADOS = { aguardando: ["Aguardando até ", "Waiting until "], liberada: ["Liberada", "Released"], paga: ["Paga em ", "Paid on "], estornada: ["Estornada", "Refunded"] };
let dados = null;

const mostrar = (v) => {
  $("[data-carregando]").hidden = true;
  document.querySelectorAll("[data-vista]").forEach((s) => { s.hidden = s.dataset.vista !== v; });
};
const reais = (c) => (c / 100).toLocaleString(em() ? "en" : "pt-BR", { style: "currency", currency: "BRL" });
const dia = (iso) => (iso ? new Date(iso).toLocaleDateString(em() ? "en-GB" : "pt-BR", { timeZone: "America/Sao_Paulo" }) : "");
const nome = (p, plano) => (p === "teste" ? T("Compra de teste", "Test purchase") : (p === "fw-a1" ? "Nexus Cube Cortex " : p + " ") + (PLANOS[plano] || plano));

async function chamar(rota, corpo) {
  const r = await fetch(servidor + rota, {
    method: "POST", headers: { Authorization: "Bearer " + (await auth.currentUser.getIdToken()), "Content-Type": "application/json" }, body: JSON.stringify(corpo || {})
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.erro || r.status); e.status = r.status; throw e; }
  return j;
}

function avisar(msg) { const p = $("[data-erro]"); p.textContent = msg || ""; p.hidden = !msg; }

async function carregar() {
  avisar("");
  try {
    dados = (await chamar("/afiliado")).afiliado;
    desenhar();
  } catch (e) {
    mostrar("");
    avisar(T("Não consegui abrir a área de afiliados agora. Tente de novo em instantes.", "Couldn't open the affiliate area now. Try again in a moment."));
  }
}

function desenhar() {
  const trocar = $("[data-trocar]");
  trocar.hidden = true;
  if (!dados || dados.estado === "recusado") { mostrar("pedir"); return; }
  document.querySelectorAll("[data-cod]").forEach((e) => { e.textContent = dados.codigo; });
  // Rename box under the notice or above the panel, while no sale used the name. / Caixa de trocar o nome abaixo do aviso ou acima do painel, enquanto nenhuma venda usou o nome.
  trocar.hidden = !(dados.estado === "pedido" || !(dados.vendas || []).length);
  if (dados.estado === "pedido") { mostrar("aguardando"); trocar.hidden = false; $('[data-vista="aguardando"]').after(trocar); return; }
  $('[data-vista="painel"]').before(trocar);
  // A paused code still shows its sales below the notice. / Código pausado ainda mostra as vendas abaixo do aviso.
  mostrar("painel");
  const aviso = document.querySelector('[data-vista="pausado"]');
  aviso.hidden = dados.estado !== "pausado";
  aviso.parentNode.insertBefore(aviso, document.querySelector('[data-vista="painel"]'));
  const link = new URL("../../inside/equipamentos/cube-baby/?ref=" + dados.codigo, location.href).href;
  $("[data-link]").textContent = link;
  $("[data-copiar]").onclick = async () => {
    try { await navigator.clipboard.writeText(link); $("[data-copiar]").textContent = T("Copiado", "Copied"); }
    catch (e) { getSelection().selectAllChildren($("[data-link]")); }
  };
  // Daily statement: only commissions past the 7-day refund window are payable. / Extrato diário: só comissão que passou dos 7 dias de estorno fica a pagar.
  const ex = dados.extrato, caixa = $("[data-extrato]");
  caixa.hidden = !ex;
  if (ex) caixa.querySelector("p").textContent = T("Extrato de ", "Statement of ") + dia(ex.dia + "T12:00:00Z") + ": " + reais(ex.liberadaCentavos) + T(" a pagar", " to be paid")
    + (ex.novasCentavos ? T(" (", " (") + reais(ex.novasCentavos) + T(" liberado hoje)", " released today)") : "") + " · " + reais(ex.aguardandoCentavos) + T(" aguardando os 7 dias de estorno.", " waiting the 7-day refund window.");
  ligarPix($('[data-vista="painel"] [data-form-pix]'), dados.pix || "", dados.pixTipo || "");
  for (const k of ["aguardando", "liberada", "paga"]) $(`[data-n="${k}"]`).textContent = reais(dados.total[k] || 0);
  const corpo = $("[data-vendas] tbody");
  corpo.replaceChildren();
  for (const v of dados.vendas) {
    const tr = document.createElement("tr");
    const est = ESTADOS[v.estado][em() ? 1 : 0] + (v.estado === "aguardando" ? dia(v.liberaEm) : v.estado === "paga" ? dia(v.comissaoPagaEm) : "");
    [dia(v.pagoEm), nome(v.produto, v.plano), reais(v.centavos), reais(v.comissaoCentavos), est].forEach((t, i) => {
      const c = document.createElement("td");
      c.textContent = t;
      if (i === 2 || i === 3) c.className = "bal-n";
      tr.append(c);
    });
    corpo.append(tr);
  }
  $("[data-vendas]").hidden = !dados.vendas.length;
  $("[data-sem-vendas]").hidden = !!dados.vendas.length;
}

// Coupon name: only A-Z and 0-9, accents and spaces dropped, and a live "free or taken" check.
// Nome do cupom: só A-Z e 0-9, sem acento nem espaço, e conferência ao vivo de "livre ou ocupado".
const limpar = (v) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
document.querySelectorAll("[data-cupom]").forEach((campo) => {
  const status = campo.closest("form").querySelector("[data-cupom-status]");
  let espera, vez = 0;
  campo.addEventListener("input", () => {
    const c = limpar(campo.value);
    if (campo.value !== c) campo.value = c;
    clearTimeout(espera);
    status.className = "afi-cupom-status";
    if (c.length < 4) { status.textContent = c ? T("Mínimo de 4.", "At least 4.") : ""; return; }
    if (dados && c === dados.codigo) { status.textContent = T("É o seu cupom de agora.", "That's your current coupon."); return; }
    status.textContent = T("Conferindo…", "Checking…");
    const minha = ++vez;
    espera = setTimeout(async () => {
      try {
        const r = await (await fetch(servidor + "/codigo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ codigo: c }) })).json();
        if (minha !== vez) return;
        status.textContent = r.livre ? T("✓ " + c + " está livre.", "✓ " + c + " is free.") : T("✕ " + c + " já está em uso. Tente outro.", "✕ " + c + " is taken. Try another.");
        status.classList.add(r.livre ? "livre" : "ocupado");
      } catch (e) { if (minha === vez) status.textContent = ""; }
    }, 400);
  });
});

const erroCupom = (m) => m === "codigo em uso" ? T("Esse nome de cupom já é de outra pessoa. Escolha outro.", "That coupon name belongs to someone else. Pick another.")
  : m === "codigo reservado" ? T("Esse nome é reservado para a loja. Escolha outro.", "That name is reserved for the store. Pick another.")
  : m === "tem vendas" ? T("O cupom já tem venda, então o nome fica fixo.", "The coupon already has a sale, so its name is fixed.") : "";

$("[data-form-trocar]").onsubmit = async (ev) => {
  ev.preventDefault();
  const f = ev.target, erro = $("[data-erro-trocar]"), botao = f.querySelector("button"), codigo = limpar(f.codigo.value);
  erro.hidden = true;
  const ruim = (m) => { erro.textContent = m; erro.hidden = false; };
  if (!/^[A-Z0-9]{4,20}$/.test(codigo)) return ruim(T("O nome do cupom tem de 4 a 20 letras e números.", "The coupon name has 4 to 20 letters and numbers."));
  botao.disabled = true;
  try {
    await chamar("/afiliado/trocar", { codigo });
    f.reset(); f.querySelector("[data-cupom-status]").textContent = "";
    $("[data-trocar]").open = false;
    await carregar();
  } catch (e) { ruim(erroCupom(e.message) || T("Não consegui trocar o nome. Tente de novo.", "Couldn't rename it. Try again.")); }
  botao.disabled = false;
};

$("[data-form-pedir]").onsubmit = async (ev) => {
  ev.preventDefault();
  const f = ev.target, erro = $("[data-erro-pedir]"), botao = f.querySelector("button");
  const codigo = limpar(f.codigo.value), nome = f.nome.value.trim();
  f.codigo.value = codigo;
  erro.hidden = true;
  const ruim = (m) => { erro.textContent = m; erro.hidden = false; };
  if (!nome) return ruim(T("Preencha o seu nome.", "Fill in your name."));
  let chave;
  try { chave = lerPix(f); } catch (e) { return ruim(e.message); }
  if (!/^[A-Z0-9]{4,20}$/.test(codigo)) return ruim(T("O nome do cupom tem de 4 a 20 letras e números.", "The coupon name has 4 to 20 letters and numbers."));
  // Evaluation form, checked like the Worker checks it. / Ficha de avaliação, conferida do jeito que o Worker confere.
  const ficha = Object.fromEntries(["plataforma", "canal", "seguidores", "visualizacoes", "conteudo", "divulgacao", "outros"].map((k) => [k, f[k].value.trim()]));
  if (!ficha.plataforma) return ruim(T("Escolha onde você divulga.", "Choose where you share."));
  if (!/^https:\/\/\S+$/.test(ficha.canal)) return ruim(T("O link do canal começa com https://.", "The channel link starts with https://."));
  if (!/^[0-9.,kKmM ]{1,20}$/.test(ficha.seguidores) || !/^[0-9.,kKmM ]{1,20}$/.test(ficha.visualizacoes)) return ruim(T("Seguidores e visualizações só com números, como 12000 ou 12k.", "Followers and views in numbers only, like 12000 or 12k."));
  if (!ficha.conteudo || !ficha.divulgacao) return ruim(T("Conte sobre o seu conteúdo e como pretende divulgar.", "Tell us about your content and how you plan to share."));
  botao.disabled = true;
  try {
    await chamar("/afiliado/pedir", { codigo, nome, ...chave, ficha });
    await carregar();
  } catch (e) {
    ruim(erroCupom(e.message) ? erroCupom(e.message)
      : e.message === "pix" ? T("A chave Pix não confere com o tipo escolhido.", "The Pix key doesn't match the chosen type.")
      : e.message === "ja pediu" ? T("Esta conta já tem um pedido.", "This account already has a request.")
      : T("Não consegui mandar o pedido. Tente de novo.", "Couldn't send the request. Try again."));
  }
  botao.disabled = false;
};

// Pix key form (affiliate panel). / Formulário da chave Pix (painel do afiliado).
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
      const r = await fetch(servidor + "/pix", {
        method: "POST", headers: { Authorization: "Bearer " + (await auth.currentUser.getIdToken()), "Content-Type": "application/json" }, body: JSON.stringify(chave)
      });
      if (!r.ok) throw new Error(r.status);
      f.pix.value = chave.pix; okP.textContent = T("Chave Pix salva.", "Pix key saved."); okP.hidden = false;
    } catch (e) { erro.textContent = T("Não consegui salvar a chave. Tente de novo.", "Couldn't save the key. Try again."); erro.hidden = false; }
    f.querySelector("button").disabled = false;
  };
}

ligarTipo($("[data-form-pedir]"));

// Redraws in the other language. / Redesenha no outro idioma.
new MutationObserver(() => { if (dados) desenhar(); }).observe(raiz, { attributes: true, attributeFilter: ["data-lang"] });
onAuthStateChanged(auth, (u) => { if (!u) { mostrar("fora"); return; } carregar(); });
