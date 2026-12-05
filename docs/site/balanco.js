// Balance for the main account: sales, refunds, firmware and launcher downloads of one year, with a spreadsheet to download.
// The Worker answers only to the main account; nothing is stored in the browser.
// Balanço da conta principal: vendas, estornos e downloads de firmware e do launcher de um ano, com planilha para baixar.
// O Worker só responde à conta principal; nada fica guardado no navegador.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";
import { LOJA } from "./loja.js?v=20261203e";

const auth = getAuth(initializeApp(firebaseConfig));
const raiz = document.documentElement;
const em = () => raiz.getAttribute("data-lang") === "en";
const T = (pt, en) => (em() ? en : pt);
const $ = (s) => document.querySelector(s);
const FUSO = "America/Sao_Paulo";
const MEIOS = { pix: ["Pix", "Pix"], credit_card: ["Cartão", "Card"], "": ["Não gravado", "Not recorded"] };
const PLANOS = { gratis: "Core", essentials: "Essentials", pro: "Pro" };
let dados = null, pedido = 0;

const mostrar = (v) => {
  $("[data-carregando]").hidden = true;
  document.querySelectorAll("[data-vista]").forEach((s) => { s.hidden = s.dataset.vista !== v; });
};
const reais = (c) => (c / 100).toLocaleString(em() ? "en" : "pt-BR", { style: "currency", currency: "BRL" });
const quando = (iso) => (iso ? new Date(iso).toLocaleString(em() ? "en-GB" : "pt-BR", { timeZone: FUSO, dateStyle: "short", timeStyle: "short" }) : "");
// Year and month in Brasilia time, as in "2026-12". / Ano e mês no horário de Brasília, como em "2026-12".
const mesDe = (iso) => { const d = new Date(new Date(iso) - 3 * 3600e3); return d.toISOString().slice(0, 7); };
const nomeMes = (i) => new Date(Date.UTC(2026, i, 15)).toLocaleString(em() ? "en" : "pt-BR", { month: "long", timeZone: "UTC" });
const nomeProduto = (p, plano) => (p === "teste" ? T("Compra de teste", "Test purchase") : ((LOJA.produtos[p] || {}).planos || {})[plano]?.nome || (p === "fw-a1" ? "Nexus Cube Cortex" : p) + " " + (PLANOS[plano] || plano));
const meio = (m) => (MEIOS[m] || [m, m])[em() ? 1 : 0];

async function chamar(rota, corpo) {
  const r = await fetch((LOJA.servidor || LOJA.teste) + rota, {
    method: "POST", headers: { Authorization: "Bearer " + (await auth.currentUser.getIdToken()), "Content-Type": "application/json" }, body: JSON.stringify(corpo)
  });
  const j = await r.json();
  if (!r.ok) { const e = new Error(j.erro || r.status); e.status = r.status; throw e; }
  return j;
}

function avisar(msg) { const p = $("[data-erro]"); p.textContent = msg || ""; p.hidden = !msg; }

async function carregar() {
  avisar("");
  const ano = Number($("[data-ano]").value), esta = ++pedido;
  try {
    const d = await chamar("/balanco", { ano });
    if (esta !== pedido) return;
    dados = d;
    mostrar("painel");
    desenhar();
  } catch (e) {
    if (esta !== pedido) return;
    if (e.status === 403) { mostrar("negado"); return; }
    // Figures from another year must not stay on screen. / Números de outro ano não podem ficar na tela.
    dados = null;
    mostrar("painel");
    desenhar();
    avisar(T("Não consegui ler o balanço: ", "Couldn't read the balance: ") + e.message);
  }
}

function celula(tag, texto, classe) { const c = document.createElement(tag); c.textContent = texto; if (classe) c.className = classe; return c; }
function linha(corpo, textos, tag = "td") {
  const tr = document.createElement("tr");
  textos.forEach((t, i) => tr.append(celula(tag, t, i ? "bal-n" : "")));
  corpo.append(tr);
  return tr;
}
const corpoDe = (n) => { const b = $(`[data-tabela="${n}"] tbody`); b.replaceChildren(); return b; };

const launcher = (l) => l.reduce((s, d) => s + d.n, 0);
const SISTEMAS = { mac: "macOS", windows: "Windows", linux: "Linux" };

// Adds up the year: sales in the month they were paid, refunds in the month they were made.
// Soma o ano: vendas no mês em que foram pagas, estornos no mês em que foram feitos.
function somar() {
  const ano = String(dados.ano), comTeste = $("[data-com-teste]").checked;
  const noAno = (iso) => !!iso && mesDe(iso).startsWith(ano);
  const ped = dados.pedidos.filter((p) => comTeste || p.produto !== "teste");
  const vendas = ped.filter((p) => noAno(p.pagoEm)), est = ped.filter((p) => noAno(p.estornadoEm));
  const total = (l, f) => l.reduce((s, p) => s + f(p), 0);
  const preco = (p) => p.centavos || 0;
  const meses = Array.from({ length: 12 }, (_, i) => {
    const m = ano + "-" + String(i + 1).padStart(2, "0");
    const v = vendas.filter((p) => mesDe(p.pagoEm) === m), e = est.filter((p) => mesDe(p.estornadoEm) === m);
    return { i, n: v.length, bruto: total(v, preco), ne: e.length, est: total(e, preco), dl: dados.downloads.filter((d) => mesDe(d.em) === m).length, la: launcher(dados.launcher.filter((d) => mesDe(d.em) === m)) };
  });
  return { ano, vendas, est, meses, ped, bruto: total(vendas, preco), totalEst: total(est, preco) };
}

function desenhar() {
  const vazio = !dados;
  document.querySelectorAll("[data-baixar]").forEach((b) => { b.disabled = vazio; });
  $("[data-conteudo]").hidden = vazio;
  if (vazio) return;
  const s = somar();
  $('[data-n="vendas"]').textContent = s.vendas.length;
  $('[data-n="bruto"]').textContent = reais(s.bruto);
  $('[data-n="estornos"]').textContent = reais(s.totalEst);
  $('[data-n="estornosN"]').textContent = s.est.length + T(" estorno(s)", " refund(s)");
  $('[data-n="liquido"]').textContent = reais(s.bruto - s.totalEst);
  $('[data-n="downloads"]').textContent = dados.downloads.length;
  $('[data-n="launcher"]').textContent = launcher(dados.launcher);
  // Affiliate commissions marked paid this year, among the sales listed. / Comissões de afiliado marcadas como pagas neste ano, entre as vendas listadas.
  $('[data-n="comissoes"]').textContent = reais(s.ped.filter((p) => p.comissaoPagaEm && mesDe(p.comissaoPagaEm).startsWith(String(s.ano))).reduce((t, p) => t + (p.comissaoCentavos || 0), 0));
  $("[data-launcher-velho]").hidden = dados.launcherAtual;

  const cm = corpoDe("meses");
  s.meses.forEach((m) => linha(cm, [nomeMes(m.i), m.n, reais(m.bruto), m.ne, reais(m.est), reais(m.bruto - m.est), m.dl, m.la]));
  linha(cm, [T("Total do ano", "Year total"), s.vendas.length, reais(s.bruto), s.est.length, reais(s.totalEst), reais(s.bruto - s.totalEst), dados.downloads.length, launcher(dados.launcher)]).className = "bal-total";

  const grupo = (l, k, v) => { const m = new Map(); l.forEach((x) => { const a = m.get(k(x)) || [0, 0]; a[0]++; a[1] += v(x); m.set(k(x), a); }); return m; };
  const cp = corpoDe("produtos");
  grupo(s.vendas, (p) => nomeProduto(p.produto, p.plano), (p) => p.centavos || 0).forEach(([n, v], k) => linha(cp, [k, n, reais(v)]));
  grupo(s.vendas, (p) => meio(p.meio), (p) => p.centavos || 0).forEach(([n, v], k) => linha(cp, [T("Meio: ", "Method: ") + k, n, reais(v)]));
  if (!s.vendas.length) linha(cp, [T("Nenhuma venda neste ano", "No sales this year"), "", ""]);
  const cd = corpoDe("downloads");
  grupo(dados.downloads, (d) => nomeProduto(d.produto, d.plano) + " · " + d.versao, () => 0).forEach(([n], k) => linha(cd, [k, n]));
  Object.keys(SISTEMAS).forEach((so) => { const n = launcher(dados.launcher.filter((d) => d.so === so)); if (n) linha(cd, ["Launcher · " + SISTEMAS[so], n]); });
  if (!dados.downloads.length && !dados.launcher.length) linha(cd, [T("Nenhum download registrado neste ano", "No downloads recorded this year"), ""]);

  const ul = $("[data-pedidos]");
  ul.replaceChildren();
  [...s.ped].sort((a, b) => b.pagoEm.localeCompare(a.pagoEm)).forEach((p) => {
    const li = document.createElement("li");
    const quem = document.createElement("div"), det = document.createElement("div"), acao = document.createElement("div");
    quem.className = "admin-quem"; det.className = "admin-datas"; acao.className = "admin-acao";
    quem.append(celula("b", nomeProduto(p.produto, p.plano) + " · " + reais(p.centavos || 0)), celula("span", p.email));
    det.append(celula("span", T("Pago ", "Paid ") + quando(p.pagoEm) + " · " + meio(p.meio)));
    if (p.pagoCentavos !== null && p.pagoCentavos !== p.centavos) det.append(celula("span", T("Cobrado do comprador: ", "Charged to the buyer: ") + reais(p.pagoCentavos)));
    if (p.estornadoEm) det.append(celula("span", T("Estornado ", "Refunded ") + quando(p.estornadoEm)));
    if (p.conferir) { const e = celula("span", T("Conferir: ", "Check: ") + p.conferir, "conta-estado"); e.dataset.estado = "cancelada"; acao.append(e); }
    if (!p.estornadoEm) acao.append(botaoEstorno(p));
    li.append(quem, det, acao);
    ul.append(li);
  });
}

// Two clicks, so a refund is never recorded by accident. / Dois cliques, para um estorno nunca ser registrado sem querer.
function botaoEstorno(p) {
  const b = celula("button", T("Registrar estorno", "Record refund"));
  b.type = "button";
  b.dataset.acao = "revogar";
  b.onclick = async () => {
    if (!b.hasAttribute("data-confirmar")) {
      b.setAttribute("data-confirmar", "");
      b.textContent = T("Já estornei na InfinitePay: confirmar", "Already refunded at InfinitePay: confirm");
      setTimeout(() => { if (b.isConnected && !b.disabled) { b.removeAttribute("data-confirmar"); b.textContent = T("Registrar estorno", "Record refund"); } }, 6000);
      return;
    }
    b.disabled = true;
    try { await chamar("/estorno", { pedido: p.pedido }); await carregar(); } catch (e) { b.disabled = false; avisar(T("Não deu certo: ", "That didn't work: ") + e.message); }
  };
  return b;
}

// CSV for Excel in Portuguese: semicolon, comma decimals and BOM. Text never starts as a formula.
// CSV para o Excel em português: ponto e vírgula, vírgula decimal e BOM. Texto nunca começa como fórmula.
function baixar(nome, linhas) {
  const c = (v) => { let t = String(v ?? ""); if (/^[=+\-@\t\r]/.test(t) && !/^-?\d+,\d\d$/.test(t)) t = "'" + t; return /[";\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + linhas.map((l) => l.map(c).join(";")).join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const dec = (n) => (n === null ? "" : (n / 100).toFixed(2).replace(".", ","));

function planilha(tipo) {
  const s = somar();
  if (tipo === "meses") {
    baixar(`nexus-balanco-${s.ano}.csv`, [["Mês", "Vendas", "Vendido (R$)", "Estornos", "Estornado (R$)", "Vendido menos estornado (R$)", "Downloads de firmware", "Downloads do launcher"],
      ...s.meses.map((m) => [s.ano + "-" + String(m.i + 1).padStart(2, "0"), m.n, dec(m.bruto), m.ne, dec(m.est), dec(m.bruto - m.est), m.dl, m.la]),
      ["Total", s.vendas.length, dec(s.bruto), s.est.length, dec(s.totalEst), dec(s.bruto - s.totalEst), dados.downloads.length, launcher(dados.launcher)]]);
  } else {
    baixar(`nexus-vendas-${s.ano}.csv`, [["Pago em", "Produto", "Preço (R$)", "Cobrado do comprador (R$)", "Meio", "Parcelas", "E-mail da conta", "Pedido", "Transação InfinitePay", "Estornado em", "Conferir", "Código de afiliado", "Comissão (R$)", "Comissão paga em"],
      ...s.ped.map((p) => [quando(p.pagoEm), nomeProduto(p.produto, p.plano), dec(p.centavos), dec(p.pagoCentavos), meio(p.meio), p.parcelas ?? "", p.email, p.pedido, p.transacao, quando(p.estornadoEm), p.conferir,
        p.codigo || "", p.codigo ? dec(p.comissaoCentavos) : "", quando(p.comissaoPagaEm)])]);
  }
}

const agora = new Date(Date.now() - 3 * 3600e3).getUTCFullYear();
for (let a = Math.max(agora, 2026); a >= 2026; a--) $("[data-ano]").append(new Option(a, a));
$("[data-ano]").addEventListener("change", carregar);
$("[data-com-teste]").addEventListener("change", desenhar);
document.querySelectorAll("[data-baixar]").forEach((b) => b.addEventListener("click", () => planilha(b.dataset.baixar)));
new MutationObserver(() => desenhar()).observe(raiz, { attributes: true, attributeFilter: ["data-lang"] });
onAuthStateChanged(auth, (u) => { if (u) carregar(); else { dados = null; pedido++; desenhar(); mostrar("fora"); } });
