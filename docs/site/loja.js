// Store catalogue shown on the site, and the address of the payment Worker (InfinitePay). Prices here are only for
// display: the Worker charges and checks its own prices, never one sent by the browser. No secret ever comes here.
// Catálogo da loja mostrado no site e o endereço do Worker de pagamento (InfinitePay). Os preços daqui são só para
// mostrar: o Worker cobra e confere os próprios preços, nunca um mandado pelo navegador. Nenhum segredo vem para cá.
export const LOJA = {
  // Payment Worker address (https://nexus-loja.nexusmodeler.workers.dev). Empty = checkout not open yet.
  // Endereço do Worker de pagamento (https://nexus-loja.nexusmodeler.workers.dev). Vazio = pagamento ainda fechado.
  servidor: "",
  // Same Worker, used only with ?teste=1 in the address while the checkout is closed to everyone.
  // O mesmo Worker, usado só com ?teste=1 no endereço enquanto o pagamento está fechado para todos.
  teste: "https://nexus-loja.nexusmodeler.workers.dev",
  produtos: {
    // R$ 1 test purchase: unlocks nothing and is only reachable by its address, with ?teste=1.
    // Compra de teste de R$ 1: não libera nada e só se chega pelo endereço, com ?teste=1.
    "teste": { aparelho: "Teste da loja", pagina: "loja/", planos: { essentials: { nome: "Compra de teste", preco: "R$ 1,00" } } },
    "fw-a1": {
      aparelho: "Cube Baby",
      pagina: "inside/equipamentos/cube-baby/",
      planos: {
        essentials: { nome: "Nexus Cube Cortex Essentials", preco: "R$ 29,99" },
        pro: { nome: "Nexus Cube Cortex Pro", preco: "R$ 59,99" }
      }
    }
  }
};

// Plan order: a higher plan includes the lower ones ("completo" is the old single paid plan, read as Pro).
// Ordem dos planos: o plano mais alto inclui os de baixo ("completo" é o plano pago único antigo, lido como Pro).
export const NIVEL = { essentials: 1, pro: 2, completo: 2 };
