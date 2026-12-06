// Creator kit page: opens only for accounts with an active record in "criadores/{uid}" (same rule as the account page).
// Página do kit do criador: só abre para contas com registro ativo em "criadores/{uid}" (a mesma regra da página da conta).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = (s) => document.querySelector(s);

// Show exactly one of the four states. / Mostra só um dos quatro estados.
function estado(qual) {
  for (const k of ["espera", "entrar", "negado"]) $(`[data-kit-${k}]`).hidden = k !== qual;
  $("[data-kit]").hidden = qual !== "kit";
}

onAuthStateChanged(auth, async (u) => {
  if (!u) return estado("entrar");
  estado("espera");
  try {
    const d = await getDoc(doc(db, "criadores", u.uid));
    estado(d.exists() && d.data().ativo ? "kit" : "negado");
  } catch (e) { estado("negado"); }
});

// Copy a color code on click; falls back to selecting the text.
// Copia o código da cor no clique; se não der, seleciona o texto.
document.addEventListener("click", async (ev) => {
  const b = ev.target.closest("[data-copiar]");
  if (!b) return;
  const aviso = $("[data-copiado]");
  const en = document.documentElement.dataset.lang === "en";
  try {
    await navigator.clipboard.writeText(b.dataset.copiar);
    aviso.textContent = (en ? "Copied: " : "Copiado: ") + b.dataset.copiar;
  } catch (e) {
    const r = document.createRange(); r.selectNodeContents(b.querySelector("b"));
    getSelection().removeAllRanges(); getSelection().addRange(r);
    aviso.textContent = en ? "Press Ctrl+C to copy." : "Aperte Ctrl+C para copiar.";
  }
  aviso.hidden = false;
});
