// troca-um-modal-so (André, 08/11): ao aceitar a troca saiam dois avisos — o "Troca feita" do app e o do
// Backend (WS SWAP_OFFER_ACCEPTED e o push com o app aberto, texto sem acento). Fica um so, com o texto do app.
// Quem mostra primeiro marca a hora; os outros caminhos, dentro da janela, nao repetem.

export const TROCA_FEITA_TITULO = 'Troca feita';
export const TROCA_FEITA_MENSAGEM = 'Sua posição na fila foi atualizada.';
export const JANELA_DA_TROCA_MS = 2 * 60 * 1000;

let ultimaTroca: number | null = null;

type Alerta = (titulo: string, mensagem?: string) => void;

/** Quem aceitou, no proprio app: o aviso sai sempre e marca a hora. */
export function avisarTrocaAceitaAqui(alert: Alerta, agora: number = Date.now()): void {
  ultimaTroca = agora;
  alert(TROCA_FEITA_TITULO, TROCA_FEITA_MENSAGEM);
}

/** O aviso que chega do Backend (WS ou push): so sai se nenhum outro saiu ha pouco. */
export function avisarTrocaFeitaDoServidor(alert: Alerta, agora: number = Date.now()): boolean {
  if (ultimaTroca !== null && agora - ultimaTroca < JANELA_DA_TROCA_MS) return false;
  ultimaTroca = agora;
  alert(TROCA_FEITA_TITULO, TROCA_FEITA_MENSAGEM);
  return true;
}

/** So para os testes. */
export function esquecerTrocaFeita(): void {
  ultimaTroca = null;
}
