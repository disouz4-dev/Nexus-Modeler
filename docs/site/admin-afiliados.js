// Affiliates for the main account: approve or pause codes and mark released commissions as paid after the Pix.
// The Worker answers only to the main account and sends no money; Diego pays the Pix himself in his bank app.
// Afiliados para a conta principal: aprova ou pausa códigos e marca como pagas as comissões liberadas depois do Pix.
// O Worker só responde à conta principal e não manda dinheiro; o Diego paga o Pix ele mesmo no app do banco.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";
import { LOJA } from "./loja.js?v=20261203e";

const auth = getAuth(initializeApp(firebaseConfig));
const raiz = document.documentElement;
const em = () => raiz.getAttribute("data-lang") === "en";
const T = (pt, en) => (em() ? en : pt);
const $ = (s) => document.querySelector(s);
const servidor = (LOJA.servidor || LOJA.teste).replace(/\/$/, "");
const PLANOS = { essentials: "Essentials", pro: "Pro", gratis: "Core" };
const SITUACAO = { pedido: ["Pedido", "Request"], ativo: ["Ativo", "Active"], pausado: ["Pausado", "Paused"] };
const ESTADOS = { aguardando: ["aguardando", "waiting"], liberada: ["liberada", "released"], paga: ["paga", "paid"], estornada: ["estornada", "refunded"] };
let lista = null, extrato = null;

const mostrar = (v) => {
  $("[data-carregando]").hidden = true;
  document.querySelectorAll("[data-vista]").forEach((s) => { s.hidden = s.dataset.vista !== v; });
};
const reais = (c) => (c / 100).toLocaleString(em() ? "en" : "pt-BR", { style: "currency", currency: "BRL" });
const dia = (iso) => (iso ? new Date(iso).toLocaleDateString(em() ? "en-GB" : "pt-BR", { timeZone: "America/Sao_Paulo" }) : "");
const novo = (tag, classe, texto) => { const n = document.createElement(tag); if (classe) n.className = classe; if (texto !== undefined) n.textContent = texto; return n; };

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
  try {
    const r = await chamar("/afiliados");
    lista = r.afiliados; extrato = r.extrato;
    mostrar("painel");
    desenhar();
  } catch (e) {
    if (e.status === 403) { mostrar("negado"); return; }
    mostrar("painel");
    avisar(T("Não consegui ler os afiliados: ", "Couldn't read the affiliates: ") + e.message);
  }
}

// A button that asks once more before acting. / Botão que pede mais um toque antes de agir.
function botao(texto, confirmar, acao) {
  const b = novo("button", "", texto);
  b.type = "button";
  b.onclick = async () => {
    if (!b.dataset.confirmar) { b.dataset.confirmar = "1"; b.textContent = confirmar; return; }
    b.disabled = true;
    avisar("");
    try { await acao(); await carregar(); }
    catch (e) {
      avisar(e.message === "total mudou" ? T("O valor liberado mudou enquanto a página estava aberta. Confira o novo valor antes de marcar.", "The released amount changed while the page was open. Check the new amount before marking.")
        : T("Não deu certo: ", "It didn't work: ") + e.message);
      b.disabled = false;
    }
  };
  return b;
}

function desenhar() {
  // Today's statement (00:10 in Brasilia): who has commission past the 7-day refund window. / Extrato de hoje (00h10 de Brasília): quem tem comissão que passou dos 7 dias de estorno.
  const caixa = $("[data-extrato]");
  caixa.hidden = !extrato;
  if (extrato) caixa.querySelector("p").textContent = T("Extrato de ", "Statement of ") + dia(extrato.dia + "T12:00:00Z") + ": " + reais(extrato.liberadaCentavos)
    + T(" a pagar para ", " to pay to ") + extrato.afiliados + (extrato.afiliados === 1 ? T(" afiliado", " affiliate") : T(" afiliados", " affiliates")) + T(", só vendas que passaram dos 7 dias de estorno.", ", only sales past the 7-day refund window.");
  const soma = { liberada: 0, aguardando: 0, paga: 0 };
  let pedidos = 0;
  const ul = $("[data-lista]");
  ul.replaceChildren();
  // Requests first, then whoever has something to pay. / Pedidos primeiro, depois quem tem algo a pagar.
  const ordem = [...lista].sort((a, b) => (a.estado === "pedido" ? -1 : 0) - (b.estado === "pedido" ? -1 : 0) || b.total.liberada - a.total.liberada);
  for (const a of ordem) {
    if (a.estado === "pedido") pedidos++;
    for (const k in soma) soma[k] += a.total[k] || 0;
    const li = novo("li");
    const quem = novo("div", "admin-quem");
    quem.append(novo("b", "", a.nome + " · " + a.codigo), novo("span", "", a.email), novo("span", "", "Pix" + (a.pixTipo ? " (" + ({ cpf: "CPF", cnpj: "CNPJ", email: "e-mail", celular: T("celular", "mobile"), aleatoria: T("aleatória", "random") }[a.pixTipo] || a.pixTipo) + ")" : "") + ": " + a.pix));
    const datas = novo("div", "admin-datas");
    datas.append(novo("span", "", SITUACAO[a.estado][em() ? 1 : 0] + " · " + T("desde ", "since ") + dia(a.pedidoEm)));
    if (a.estado !== "pedido") datas.append(novo("span", "", T("A pagar ", "To pay ") + reais(a.total.liberada) + " · " + T("aguardando ", "waiting ") + reais(a.total.aguardando) + " · " + T("pago ", "paid ") + reais(a.total.paga)));
    const acao = novo("div", "admin-acao");
    if (a.estado === "pedido") {
      acao.append(botao(T("Aprovar", "Approve"), T("Confirmar aprovação", "Confirm approval"), () => chamar("/afiliados/decidir", { codigo: a.codigo, estado: "ativo" })));
      acao.append(botao(T("Recusar", "Refuse"), T("Confirmar recusa", "Confirm refusal"), () => chamar("/afiliados/decidir", { codigo: a.codigo, estado: "recusado" })));
    } else {
      if (a.total.liberada > 0) acao.append(botao(T("Marcar ", "Mark ") + reais(a.total.liberada) + T(" como pago", " as paid"), T("Já mandei o Pix de ", "I already sent the Pix of ") + reais(a.total.liberada), () => chamar("/afiliados/pago", { codigo: a.codigo, centavos: a.total.liberada })));
      acao.append(a.estado === "ativo"
        ? botao(T("Pausar", "Pause"), T("Confirmar pausa", "Confirm pause"), () => chamar("/afiliados/decidir", { codigo: a.codigo, estado: "pausado" }))
        : botao(T("Reativar", "Reactivate"), T("Confirmar", "Confirm"), () => chamar("/afiliados/decidir", { codigo: a.codigo, estado: "ativo" })));
    }
    li.append(quem, datas, acao);
    // Evaluation form sent with the request, open while it waits for a decision. / Ficha enviada com o pedido, aberta enquanto espera decisão.
    const fi = a.ficha || {};
    if (Object.keys(fi).length) {
      const det = novo("details", "admin-criador");
      det.open = a.estado === "pedido";
      det.append(novo("summary", "", T("Ficha de avaliação", "Evaluation form")));
      const dl = novo("dl", "admin-ficha");
      const campos = [["plataforma", "Onde divulga", "Where"], ["canal", "Canal", "Channel"], ["seguidores", "Seguidores", "Followers"], ["visualizacoes", "Visualizações médias", "Average views"],
        ["conteudo", "Conteúdo", "Content"], ["divulgacao", "Como vai divulgar", "How they will share"], ["outros", "Outros canais", "Other channels"]];
      for (const [k, pt, en] of campos) {
        if (!fi[k]) continue;
        const dd = novo("dd");
        // Only https links become clickable. / Só link https vira clicável.
        if (k === "canal" && /^https:\/\//.test(fi[k])) { const l = novo("a", "", fi[k]); l.href = fi[k]; l.target = "_blank"; l.rel = "noopener noreferrer"; dd.append(l); }
        else dd.textContent = fi[k];
        dl.append(novo("dt", "", T(pt, en)), dd);
      }
      det.append(dl);
      li.append(det);
    }
    if (a.vendas.length) {
      const det = novo("details", "admin-criador");
      det.append(novo("summary", "", a.vendas.length + T(" venda(s)", " sale(s)")));
      const tab = novo("table", "bal"), corpo = novo("tbody");
      for (const v of a.vendas) {
        const tr = novo("tr");
        const nomeFw = v.produto === "teste" ? T("Teste", "Test") : "Cortex " + (PLANOS[v.plano] || v.plano);
        [dia(v.pagoEm), nomeFw, reais(v.centavos), reais(v.comissaoCentavos), ESTADOS[v.estado][em() ? 1 : 0] + (v.conferir ? " · " + T("CONFERIR: ", "CHECK: ") + v.conferir : "")].forEach((t, i) => {
          const c = novo("td", i === 2 || i === 3 ? "bal-n" : "", t);
          if (i === 4 && v.conferir) c.className = "conta-erro";
          tr.append(c);
        });
        corpo.append(tr);
      }
      tab.append(corpo);
      const rola = novo("div", "bal-rola");
      rola.append(tab);
      det.append(rola);
      li.append(det);
    }
    ul.append(li);
  }
  if (!lista.length) ul.append(novo("li", "", T("Nenhum afiliado ainda.", "No affiliates yet.")));
  $('[data-n="pedidos"]').textContent = pedidos;
  for (const k in soma) $(`[data-n="${k}"]`).textContent = reais(soma[k]);
}

new MutationObserver(() => { if (lista) desenhar(); }).observe(raiz, { attributes: true, attributeFilter: ["data-lang"] });
onAuthStateChanged(auth, (u) => { if (!u) { mostrar("fora"); return; } carregar(); });
