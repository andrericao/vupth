import { PedidoDeEncaixe } from '@services/encaixeService';
import { formatarReais } from '@utils/formatarReais';

// pedir-encaixe (CLI-25, DEC-143): sugestoes R$ 5, 10 e 15 e campo livre; minimo R$ 3, sem teto.
export const CHAVE_DO_ENCAIXE = 'encaixe';
export const VALOR_MINIMO_DO_ENCAIXE = 3;
export const SUGESTOES_DO_ENCAIXE = [5, 10, 15] as const;

/** "10", "10,5", "R$ 12,50" → 12.5; vazio ou invalido → null. */
export function lerValor(texto: string): number | null {
  const limpo = texto.replace(/[^\d,.]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  if (!limpo) return null;
  const v = Number(limpo);
  return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
}

/** O que falta para o valor valer, ou null quando ele vale. */
export function problemaDoValor(valor: number | null): string | null {
  if (valor == null) return 'Diga quanto você oferece.';
  if (valor < VALOR_MINIMO_DO_ENCAIXE) return `O mínimo é ${formatarReais(VALOR_MINIMO_DO_ENCAIXE)}.`;
  return null;
}

/** A mensagem de cada recusa do servidor. */
export function mensagemDoEncaixe(code?: string): string {
  switch (code) {
    case 'FIT_IN_ALREADY_OPEN':
      return 'Você já tem um pedido de encaixe aberto com este profissional. Acompanhe em Atendimentos.';
    case 'FIT_IN_ONLY_TODAY':
      return 'O encaixe vale só para a fila de hoje, num horário que ainda não passou.';
    case 'FIT_IN_CLOSED':
      return 'Este pedido já foi decidido ou venceu.';
    case 'FIT_IN_NOT_YOUR_TURN':
      return 'Agora é a vez do profissional responder.';
    case 'FIT_IN_DISABLED':
      return 'O encaixe não está disponível agora.';
  }
  return 'Não foi possível enviar o pedido. Tente de novo.';
}

/** Ainda negociando: aparece em Atendimentos. Os decididos somem (o aceito vira atendimento). */
export function pedidoAberto(p: Pick<PedidoDeEncaixe, 'status'>): boolean {
  return p.status === 'PENDING' || p.status === 'COUNTERED';
}

export interface CartaoDoEncaixe {
  rotulo: 'Aguardando' | 'Contraproposta';
  valor: string;
  /** A linha de baixo: o que acontece agora. */
  nota: string;
  /** O cliente decide (contraproposta): Aceitar, Contrapor e Desistir. Senao, so Cancelar pedido. */
  vezDoCliente: boolean;
}

/**
 * O card "Encaixe" em Atendimentos (mockup ③). `ofertaDoCliente` e o ultimo valor que o cliente propos, quando o
 * app o conhece (o servidor so manda o valor na mesa).
 */
export function cartaoDoEncaixe(p: PedidoDeEncaixe, ofertaDoCliente?: number | null): CartaoDoEncaixe {
  const valor = `${formatarReais(p.current_extra)} a mais`;
  if (p.status === 'COUNTERED') {
    return {
      rotulo: 'Contraproposta',
      valor: ofertaDoCliente != null ? `${valor} (você ofereceu ${formatarReais(ofertaDoCliente)})` : valor,
      nota: 'O profissional propôs outro valor.',
      vezDoCliente: true,
    };
  }
  return { rotulo: 'Aguardando', valor, nota: 'Esperando o profissional responder.', vezDoCliente: false };
}

/** "hoje, 16:00" no relogio do aparelho. */
export function horarioDoEncaixe(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'hoje';
  return `hoje, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
