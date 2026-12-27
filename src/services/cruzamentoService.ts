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

export interface ParQueCruza {
  /** O que começa antes. */
  first: AtendimentoQueCruza;
  second: AtendimentoQueCruza;
  /** O cliente já tocou em "Manter os dois". */
  kept: boolean;
  canRequestSwap: boolean;
  /**
   * O cliente ainda precisa escolher: o servidor avisou (ou vai avisar). `false` para quem marcou já sabendo que
   * cruzava. Pedido ao Backend em 27/12; sem o campo, o app só abre o aviso pelo push ou ao vivo.
   */
  needsChoice?: boolean | null;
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

  pares(accessToken: string) {
    return api.get<{ pairs: ParQueCruza[] }>('/attendances/client/me/overlaps', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  },

  /** "Manter os dois" (DEC-551). 204; repetir não dá erro; 409 OVERLAP_NOT_FOUND se já não cruzam. */
  manter(par: Pick<ParQueCruza, 'first' | 'second'>, accessToken: string) {
    return api.post<void>(
      '/attendances/client/me/overlaps/keep',
      { attendanceIds: [par.first.attendanceId, par.second.attendanceId] },
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
  },
};
