// Nexus Inside Editor download: any a[href="#baixar-editor"] opens the system choice; a click on a system starts the download.
// Download do Nexus Inside Editor: qualquer a[href="#baixar-editor"] abre a escolha do sistema; clicar num sistema já baixa.
// Where each installer will live: the latest public release of the Nexus Modeler repository.
// Onde cada instalador vai ficar: a última versão publicada do repositório público Nexus Modeler.
const BASE = "https://github.com/disouz4-dev/Nexus-Modeler/releases/latest/download/";
const ARQUIVOS = { mac: BASE + "Nexus-Inside-Editor-mac.dmg", windows: BASE + "Nexus-Inside-Editor-windows.exe", linux: BASE + "Nexus-Inside-Editor-linux.AppImage" };
// Turn on when the three installers are in the release. Off: the buttons stay active but say the file arrives at launch.
// Ligar quando os três instaladores estiverem na versão publicada. Desligado: os botões ficam ativos, mas avisam que o arquivo chega no lançamento.
const PRONTO = false;
const NOMES = { mac: ["macOS", "Mac", "Mac"], windows: ["Windows", "PC", "PC"], linux: ["Linux", "PC", "PC"] };
const ICONE = { mac: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M9 20h6M12 16v4"/>', windows: '<path d="M3 5.5 11 4.4V11H3zM13 4.1 21 3v8h-8zM3 13h8v6.6L3 18.5zM13 13h8v8l-8-1.1z"/>', linux: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="m7 9 3 3-3 3M12.5 15H17"/>' };
const ua = navigator.userAgent, celular = /Android|iPhone|iPad|Mobile/i.test(ua);
const meu = celular ? "" : /Mac/i.test(ua) ? "mac" : /Win/i.test(ua) ? "windows" : /Linux|X11/i.test(ua) ? "linux" : "";
const en = () => document.documentElement.dataset.lang === "en";
const d = document.createElement("dialog"); d.className = "jan"; d.setAttribute("aria-labelledby", "bx-t");
document.body.append(d);
let origem = null;
function abre(link) {
  const e = en() ? 1 : 0, algum = Object.values(ARQUIVOS).some(Boolean);
  const ordem = Object.keys(ARQUIVOS).sort((a, b) => (b === meu) - (a === meu));
  d.innerHTML = `<div class="jan-caixa bx"><button type="button" class="jan-x" aria-label="${e ? "Close" : "Fechar"}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    <p class="jan-tipo">Nexus Inside Editor</p><h2 id="bx-t" tabindex="-1">${e ? "Which system do you use?" : "Qual é o seu sistema?"}</h2>
    <p class="bx-sub">${algum ? (e ? "Click your system and the download starts." : "Clique no seu sistema e o download começa.") : (e ? "The editor is in development. The installers will be available here." : "O editor está em desenvolvimento. Os instaladores vão ficar disponíveis aqui.")}</p>
    <div class="bx-lista">${ordem.map((s) => { const u = ARQUIVOS[s], t = u ? "a" : "div"; return `<${t} class="bx-so${s === meu ? " bx-meu" : ""}" ${u ? `href="${u}" download rel="noopener"` : 'aria-disabled="true"'}><svg viewBox="0 0 24 24" aria-hidden="true">${ICONE[s]}</svg><span><b>${NOMES[s][0]}</b><small>${NOMES[s][1 + e]}</small></span><em>${u ? (e ? "Download" : "Baixar") : (e ? "Soon" : "Em breve")}</em></${t}>`; }).join("")}</div>
    <p class="jan-nota bx-aviso" role="status">${celular ? (e ? "The editor runs on a computer. Open this page there." : "O editor roda no computador. Abra esta página nele.") : ""}</p></div>`;
  origem = link; d.showModal(); document.documentElement.classList.add("jan-aberta"); d.querySelector("h2").focus();
}
document.addEventListener("click", (ev) => { const a = ev.target.closest('a[href="#baixar-editor"]'); if (a) { ev.preventDefault(); abre(a); } });
d.addEventListener("click", (ev) => {
  if (ev.target === d || ev.target.closest(".jan-x")) return d.close();
  // Before launch the click does not leave the page: it says the installer arrives here.
  // Antes do lançamento o clique não sai da página: avisa que o instalador chega aqui.
  const so = ev.target.closest("a.bx-so");
  if (so && !PRONTO) { ev.preventDefault(); d.querySelector(".bx-aviso").textContent = en() ? `The ${so.querySelector("b").textContent} installer arrives here at launch. This button will start the download.` : `O instalador para ${so.querySelector("b").textContent} chega aqui no lançamento. Este botão vai começar o download.`; return; }
  if (so) d.querySelector(".bx-aviso").textContent = en() ? "Download started. Check your browser's downloads." : "Download iniciado. Veja os downloads do navegador.";
});
d.addEventListener("close", () => { document.documentElement.classList.remove("jan-aberta"); origem?.focus({ preventScroll: true }); });
if (location.hash === "#baixar-editor") abre(null);
