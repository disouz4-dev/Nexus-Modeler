// Pix key with its type (Diego, 05/12): CPF, CNPJ, email, mobile or random key. Checked here the same way the payment
// Worker checks it, so the person sees the mistake before sending.
// Chave Pix com o tipo (Diego, 05/12): CPF, CNPJ, e-mail, celular ou chave aleatória. Conferida aqui do mesmo jeito que o
// Worker de pagamento confere, para a pessoa ver o erro antes de mandar.
const em = () => document.documentElement.getAttribute("data-lang") === "en";
const T = (pt, en) => (em() ? en : pt);

const AJUDA = {
  cpf: ["000.000.000-00", "numeric"], cnpj: ["00.000.000/0000-00", "numeric"], email: ["nome@email.com", "email"],
  celular: ["(11) 91234-5678", "tel"], aleatoria: ["123e4567-e89b-12d3-a456-426614174000", "text"]
};

function digitoOk(n, pesos) {
  const r = pesos.reduce((s, p, i) => s + Number(n[i]) * p, 0) % 11;
  return (r < 2 ? 0 : 11 - r) === Number(n[pesos.length]);
}
export function normalizarPix(tipo, valor) {
  const v = String(valor || "").trim(), d = v.replace(/\D/g, "");
  if (tipo === "cpf" && d.length === 11 && !/^(\d)\1+$/.test(d) && digitoOk(d, [10, 9, 8, 7, 6, 5, 4, 3, 2]) && digitoOk(d, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2])) return d;
  if (tipo === "cnpj" && d.length === 14 && !/^(\d)\1+$/.test(d) && digitoOk(d, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) && digitoOk(d, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])) return d;
  if (tipo === "email" && v.length <= 77 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v)) return v.toLowerCase();
  if (tipo === "celular") { const n = d.length === 13 && d.startsWith("55") ? d.slice(2) : d; if (/^[1-9]{2}9\d{8}$/.test(n)) return "+55" + n; }
  if (tipo === "aleatoria" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) return v.toLowerCase();
  return "";
}

// Placeholder and keyboard follow the chosen type. / O exemplo e o teclado seguem o tipo escolhido.
export function ligarTipo(f, tipo, valor) {
  const sel = f.pixTipo, campo = f.pix;
  if (tipo) sel.value = tipo;
  if (valor && !campo.value) campo.value = valor;
  const ajustar = () => { const a = AJUDA[sel.value]; campo.placeholder = a ? a[0] : ""; campo.inputMode = a ? a[1] : "text"; campo.disabled = !sel.value; };
  if (!sel.dataset.ligado) { sel.dataset.ligado = "1"; sel.addEventListener("change", () => { campo.value = ""; ajustar(); campo.focus(); }); }
  ajustar();
}

// Returns {pixTipo, pix} or throws a message ready to show. / Devolve {pixTipo, pix} ou lança uma mensagem pronta para mostrar.
export function lerPix(f) {
  const pixTipo = f.pixTipo.value;
  if (!pixTipo) throw new Error(T("Escolha o tipo da chave Pix.", "Choose the Pix key type."));
  const pix = normalizarPix(pixTipo, f.pix.value);
  if (!pix) throw new Error({
    cpf: T("CPF inválido. Confira os 11 números.", "Invalid CPF. Check the 11 digits."),
    cnpj: T("CNPJ inválido. Confira os 14 números.", "Invalid CNPJ. Check the 14 digits."),
    email: T("E-mail inválido.", "Invalid email."),
    celular: T("Celular inválido. Use DDD e número, como (11) 91234-5678.", "Invalid mobile. Use area code and number, like (11) 91234-5678."),
    aleatoria: T("Chave aleatória inválida. Ela tem 32 letras e números com 4 hifens.", "Invalid random key. It has 32 letters and numbers with 4 hyphens.")
  }[pixTipo]);
  return { pixTipo, pix };
}
