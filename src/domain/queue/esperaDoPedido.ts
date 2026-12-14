/**
 * pedido-de-fora-da-fila (DEC-289, Backend 64bad8e7): quem não está na fila escolhe quanto espera alguém
 * ceder o lugar. O servidor aceita 30, 60 ou 120 minutos (outro valor: 422) e devolve `expiresAt`.
 * Sem "entrar no fim" nem agendar: quem está fora já vê o fim da fila.
 */
export const ESPERAS_DO_PEDIDO = [
  { minutos: 30, rotulo: "30 minutos" },
  { minutos: 60, rotulo: "1 hora" },
  { minutos: 120, rotulo: "2 horas" },
] as const;

export type EsperaDoPedido = (typeof ESPERAS_DO_PEDIDO)[number]["minutos"];

/** "faltam 25 min", "falta 1 h 10 min", "falta 2 h", "expira em instantes"; null sem prazo ou com data inválida. */
export function tempoRestanteDoPedido(expiresAt: string | null | undefined, agoraMs: number): string | null {
  if (!expiresAt) return null;
  const fim = Date.parse(expiresAt);
  if (Number.isNaN(fim)) return null;
  const minutos = Math.ceil((fim - agoraMs) / 60000);
  if (minutos <= 1) return "expira em instantes";
  if (minutos < 60) return `faltam ${minutos} min`;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m === 0 ? `falta${h > 1 ? "m" : ""} ${h} h` : `falta${h > 1 ? "m" : ""} ${h} h ${m} min`;
}
