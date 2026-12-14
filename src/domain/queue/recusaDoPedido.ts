// pedido-unico-de-troca (DEC-294, 7): alguem recusou o meu pedido de troca. O Backend avisa uma vez por pedido, pelo
// WebSocket (SWAP_OFFER_REFUSED, `swapId`) e pelo push (`swapOfferId`); com o app aberto chegam os dois. O aviso sai
// uma vez por pedido. O pedido segue aberto: qualquer um da fila com servico compativel ainda pode aceitar.

export const RECUSA_TITULO = 'Pedido recusado';
export const RECUSA_MENSAGEM = 'Seu pedido de troca foi recusado. Ele continua aberto: qualquer um da fila pode aceitar.';
export const RECUSA_BOTAO = 'Oferecer a qualquer um da fila';

type Botao = { text: string; onPress?: () => void };
type Alerta = (titulo: string, mensagem?: string, botoes?: Botao[]) => void;

const avisados = new Set<string>();

/** O id do pedido recusado, pelo `data` do push ou pela mensagem do WS. `null` se nao for a recusa. */
export function recusaDoPedido(data: unknown): string | null {
  const d = (data ?? {}) as { type?: unknown; swapId?: unknown; swapOfferId?: unknown };
  if (d.type !== 'SWAP_OFFER_REFUSED') return null;
  const id = typeof d.swapOfferId === 'string' && d.swapOfferId ? d.swapOfferId : d.swapId;
  return typeof id === 'string' && id ? id : null;
}

/** Mostra o aviso da recusa, uma vez por pedido. `true` se mostrou. */
export function avisarRecusaDoPedido(alert: Alerta, swapId: string): boolean {
  if (avisados.has(swapId)) return false;
  avisados.add(swapId);
  alert(RECUSA_TITULO, RECUSA_MENSAGEM, [{ text: RECUSA_BOTAO }]);
  return true;
}

/** So para os testes. */
export function esquecerRecusas(): void {
  avisados.clear();
}
