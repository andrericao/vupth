// aviso-de-horario-ocupado (DEC-515, BAK-30): outra pessoa ficou com o horario que o cliente tinha pedido. O pedido se
// encerra sozinho no servidor e chega CUT_EXPIRED com `reason: "SLOT_TAKEN"`, pelo WebSocket e pelo push. Sem o
// `reason` (o prazo do pedido venceu), segue o aviso "Pedido expirou" de sempre.

export const OCUPADO_TITULO = 'Horário ocupado';
export const OCUPADO_MENSAGEM = 'O horário que você pediu acabou de ser ocupado. Escolha outro.';
export const OCUPADO_BOTAO = 'Escolher outro';
export const OCUPADO_FECHAR = 'Agora não';

export interface HorarioOcupado {
  cutRequestId: string;
  /** So o push garante os dois; sem eles, valem os do pedido guardado no aparelho. */
  establishmentId: string | null;
  professionalId: string | null;
}

const texto = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);

/** Pelo `data` do push ou pela mensagem do WS. `null` se nao for o horario ocupado. */
export function horarioOcupado(data: unknown): HorarioOcupado | null {
  const d = (data ?? {}) as Record<string, unknown>;
  if (d.type !== 'CUT_EXPIRED' || d.reason !== 'SLOT_TAKEN') return null;
  const cutRequestId = texto(d.cutRequestId);
  if (!cutRequestId) return null;
  return { cutRequestId, establishmentId: texto(d.establishmentId), professionalId: texto(d.professionalId) };
}
