import { api } from './api';

// "Solicitar corte" (BUG5 C2, backend 2026-07-22): com a loja FECHADA para novos
// (gate C1 → POST /attendances dá 409 ESTABLISHMENT_NOT_OPEN), o cliente deixa um
// pedido sob aprovação (PENDING, validade 5min). O profissional aceita (nasce um
// Attendance SCHEDULED na cauda) ou recusa; timer server-side auto-nega. O cliente
// é avisado via WS/push: CUT_ACCEPTED / CUT_REFUSED / CUT_EXPIRED.

export interface CreateCutRequest {
  professionalId: string;
  establishmentId: string;
  serviceItemIds: string[];
  /** Dia e horario desejados (S26), ISO-8601 com fuso. Ausente = "assim que abrir"; no passado = 422. */
  desiredTime?: string;
  /** O cupom ativado escolhido para este corte (cupom-ativado-nao-computado, 24/10): um so, opcional; vale quando o profissional aceita. */
  coupon_campaign_id?: string;
}

export interface CutRequestResponse {
  id: string;
  status: string; // PENDING | ACCEPTED | REFUSED | EXPIRED
  professional_id: string;
  establishment_id: string;
  client_id: string;
  service_item_ids: string[];
  expires_at: string;
  created_at: string;
  resulting_attendance_id: string | null;
  /**
   * O horario pedido, ou null quando foi "assim que abrir". Em dia sem agenda
   * (DEC-302) pode vir AJUSTADO ate 10 min por causa de um pedido anterior:
   * e este que o app mostra.
   */
  desired_time?: string | null;
  /** O dia pedido nao estava liberado (DEC-302): o horario e estimado e pode variar ate 10 min. */
  agenda_requested?: boolean;
  /** O fuso da loja (DEC-519). Ausente = Backend anterior: vale São Paulo. */
  time_zone?: string | null;
}

export const cutRequestService = {
  // Erros: 409 CUT_REQUEST_NOT_ALLOWED (loja aberta agora — entrar via fila normal),
  // 422 SERVICE_ITEM_NOT_OF_PROFESSIONAL, 422 VALIDATION_ERROR com
  // fieldErrors.desiredTime (horario no passado), 404, 401.
  // DEC-302: 409 AGENDA_SLOT_REQUESTED = outro pedido segura o horario (cruza mais de 10 min).
  create(data: CreateCutRequest, accessToken: string) {
    return api.post<CutRequestResponse>('/attendances/cut-requests', data, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  },

  /** Os pedidos do cliente que esperam resposta ("aguardando", DEC-302). */
  listarMeus(accessToken: string) {
    return api.get<CutRequestResponse[]>('/attendances/cut-requests/mine', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  },

  /**
   * Desiste do pedido pendente, sem multa (DEC-302). Erros: 409
   * CUT_REQUEST_NOT_PENDING (ja respondido, vencido ou cancelado); 403.
   */
  cancelar(id: string, accessToken: string) {
    return api.patch<CutRequestResponse>(`/attendances/cut-requests/${id}/cancel`, undefined, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  },
};
