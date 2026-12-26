import { api } from './api';
import { AttendanceServiceLine } from './attendanceService';
import type { AgendaPublica } from '@domain/schedule/encaixe';

// Item ② (Agendar = INTENÇÃO). O cliente reserva um horário PRETENDIDO futuro
// (`desiredTime`) que NÃO entra na fila viva agora — nasce com status INTENTION,
// fora da fila, e é promovido a SCHEDULED quando o fim da fila cruza o horário
// (promoção automática = pendência do backend). Criar/editar/cancelar já prontos.

export interface CreateIntentionRequest {
  professionalId: string;
  serviceItemIds: string[];
  // Horário pretendido (ISO-8601). Deve estar no futuro, dentro do expediente e
  // não antes do fim projetado da fila (o backend valida).
  desiredTime: string;
  // Cupom ativado (Backend 5de02e0): um so por corte; 422 COUPON_NOT_ACTIVE se nao vale.
  coupon_campaign_id?: string;
  // DEC-313: quanto o cliente aceita comecar depois da hora (0 a 180; sem o campo, 30).
  tolerance_minutes?: number;
}

export interface UpdateIntentionRequest {
  desiredTime: string;
}

export interface IntentionResponse {
  id: string;
  establishmentId: string;
  establishmentName: string;
  professionalId: string;
  professionalName: string;
  clientId: string;
  clientName: string;
  services: AttendanceServiceLine[];
  status: string; // 'INTENTION' enquanto não promovido
  totalValue: number;
  estimatedMinutes: number;
  desiredTime: string; // o que o cliente pediu
  estimatedStartTime: string; // o que o sistema projeta (encaixe cronológico)
  // multa-do-agendamento (BAK-20, DEC-314): até quando cancelar é de graça e quanto custa cancelar agora
  // (0.00 sem multa ou isento). O app mostra como vem, sem calcular.
  toleranceUntil?: string | null;
  exitPenaltyValue?: number | string | null;
  /** O fuso da loja (DEC-519). Ausente = Backend anterior: vale São Paulo. */
  time_zone?: string | null;
}

// "Quadro" da barra de encaixe por profissional (visão de agenda, backend 2026-07-22):
// projectedQueueEnd = fim projetado da fila viva (piso do agendável de hoje);
// openingTime/closingTime = janela de expediente.
export interface AgendaFrame {
  professionalId: string;
  establishmentId: string;
  projectedQueueEnd: string;
  openingTime: string | null;
  closingTime: string | null;
}

export interface IntentionAgendaResponse {
  frames: AgendaFrame[];
  intentions: IntentionResponse[];
}

export const intentionsService = {
  // Erros possíveis (backend): 422 INTENTION_OUTSIDE_BUSINESS_HOURS,
  // 422 INTENTION_HORIZON_EXCEEDED (>30 dias), 422 INTENTION_BEFORE_QUEUE_END,
  // 400 (passado), 409 PROFESSIONAL_AGENDA_FULL.
  create(data: CreateIntentionRequest, accessToken: string) {
    return api.post<IntentionResponse>('/attendances/intentions', data, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  },

  // Reagenda a intenção (mesmo algoritmo do create). Só enquanto status = INTENTION.
  // Erros: 403 (não é o dono), 404, 400 (já promovido/cancelado) + os mesmos do create.
  update(intentionId: string, data: UpdateIntentionRequest, accessToken: string) {
    return api.patch<IntentionResponse>(
      `/attendances/intentions/${intentionId}`,
      data,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
  },

  // Cancela a intenção (INTENTION → CANCELLED). Erros: 403, 404, 400 (já promovido/cancelado).
  // multa-ao-cancelar-agendamento (BAK-20, DEC-211): `acknowledgedPenalty` = a multa que o aviso mostrou; sem ela
  // (ou menor), 409 EXIT_PENALTY_NOT_ACKNOWLEDGED com exitPenaltyValue e o agendamento continua.
  cancel(intentionId: string, accessToken: string, acknowledgedPenalty?: number) {
    return api.delete<void>(`/attendances/intentions/${intentionId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      ...(acknowledgedPenalty ? { params: { acknowledgedPenalty: acknowledgedPenalty.toFixed(2) } } : {}),
    });
  },

  // Barra de encaixe (Backend 03fafb9): a agenda PUBLICA do profissional, sem
  // token — o piso da fila de hoje e os horarios ja reservados, anonimos.
  getPublicAgenda(professionalId: string) {
    return api.get<AgendaPublica>(`/attendances/intentions/professional/${professionalId}`);
  },

  // "Meus agendamentos": intenções futuras do próprio cliente + um frame por
  // profissional distinto (moldura da barra de encaixe). Ordenadas por desiredTime.
  getClientAgenda(accessToken: string) {
    return api.get<IntentionAgendaResponse>('/attendances/intentions/client/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  },
};
