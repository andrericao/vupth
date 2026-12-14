import { api } from './api';

// codigo-de-inicio (DEC-303, contrato BAK-2 de 10/12): o cliente diz um codigo
// curto ao profissional para o atendimento comecar.

export const codigoDeInicioService = {
  /** O codigo do atendimento (fila ou agendamento), sempre o mesmo: `{"code": "042"}`. 403 para outro usuario. */
  buscar(attendanceId: string, accessToken: string) {
    return api.get<{ code: string }>(`/attendances/${attendanceId}/start-code`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  },

  /**
   * Resposta ao inicio sem codigo (START_WITHOUT_CODE): `true` confirma (valem cupom
   * e premio), `false` contesta. 204. Uma vez so: de novo, 422 START_CONFIRMATION_NOT_PENDING.
   */
  responderInicio(attendanceId: string, confirmed: boolean, accessToken: string) {
    return api.post<void>(
      `/attendances/${attendanceId}/start-confirmation`,
      { confirmed },
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
  },
};
