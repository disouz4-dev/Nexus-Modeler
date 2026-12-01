// Store catalogue and Paddle settings. The client-side token and price ids are public by design (Paddle.js needs them
// in the browser); the secret API key and the webhook secret never come here, they live only in the payment Worker.
// Catálogo da loja e dados da Paddle. O token do navegador e os ids de preço são públicos por natureza (o Paddle.js
// precisa deles no navegador); a chave secreta e o segredo do aviso de pagamento nunca vêm para cá, ficam só no Worker.
export const LOJA = {
  // "sandbox" while testing, "production" once Paddle approves the account.
  // "sandbox" enquanto testa, "production" quando a Paddle aprovar a conta.
  ambiente: "sandbox",
  // Paddle client-side token (starts with "test_" in sandbox, "live_" in production). Empty = checkout not open yet.
  // Token do navegador da Paddle (começa com "test_" no sandbox e "live_" em produção). Vazio = pagamento ainda fechado.
  token: "",
  produtos: {
    "fw-a1": {
      aparelho: "Cube Baby",
      pagina: "inside/equipamentos/cube-baby/",
      planos: {
        essentials: { nome: "Nexus Inside Essentials", preco: "R$ 29", centavos: 2900, priceId: "" },
        pro: { nome: "Nexus Inside Pro", preco: "R$ 59", centavos: 5900, priceId: "" }
      }
    }
  }
};

// Plan order: a higher plan includes the lower ones ("completo" is the old single paid plan, read as Pro).
// Ordem dos planos: o plano mais alto inclui os de baixo ("completo" é o plano pago único antigo, lido como Pro).
export const NIVEL = { essentials: 1, pro: 2, completo: 2 };
