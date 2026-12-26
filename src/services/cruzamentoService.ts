import { api } from './api';
import type { AttendanceServiceLine } from './attendanceService';

// cliente-em-duas-lojas (BAK-16, DEC-599; contrato em backend.html, 26/12): dois atendimentos do cliente em lojas
// diferentes com horários que se cruzam. O servidor calcula; o app só mostra.

export interface AtendimentoQueCruza {
  attendanceId: string;
  establishmentId: string;
  establishmentName: string;
  professionalId: string;
  professionalName: string;
  services: AttendanceServiceLine[];
  status: string;
  expectedStart: string;
  expectedEnd: string;
  timeZone?: string | null;
}

export interface ConferenciaDeCruzamento {
  overlaps: AtendimentoQueCruza[];
  /** O começo e o fim previstos do atendimento que o cliente quer marcar. */
  expectedStart?: string | null;
  expectedEnd?: string | null;
}

/** Quanto o agendar espera por esta conferência: ela avisa, e nunca segura quem quer marcar. */
export const ESPERA_DA_CONFERENCIA_MS = 8000;

export const cruzamentoService = {
  /** Sem `startTime`, é a entrada na fila: o servidor calcula o horário previsto. */
  conferir(dados: { professionalId: string; serviceItemIds: string[]; startTime?: string }, accessToken: string) {
    return api.get<ConferenciaDeCruzamento>('/attendances/client/me/overlaps/check', {
      headers: { Authorization: `Bearer ${accessToken}` },
      // A lista vai separada por vírgula: o padrão do axios (serviceItemIds[]=) o servidor não lê.
      params: { ...dados, serviceItemIds: dados.serviceItemIds.join(',') },
      timeout: ESPERA_DA_CONFERENCIA_MS,
    });
  },
};
