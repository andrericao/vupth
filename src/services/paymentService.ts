import { Platform } from 'react-native';

import { api } from './api';
import { MOTIVO_DA_CONTESTACAO_MAX, Pagamento, PagamentoPendente } from '@domain/pagamento/pendencia';
import type { Anexo } from './comprovante';

// Pagamento por Pix (Backend 2a2b0ec + adendos): o valor, o copia-e-cola e o
// "Já paguei" (claim). Quem confirma o "Recebi" e o profissional.
const auth = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

export const paymentService = {
  get(attendanceId: string, accessToken: string) {
    return api.get<Pagamento>(`/attendances/${attendanceId}/payment`, auth(accessToken));
  },
  claim(attendanceId: string, accessToken: string) {
    return api.post<Pagamento>(`/attendances/${attendanceId}/payment/claim`, undefined, auth(accessToken));
  },
  // confirmar-ou-contestar-recebi (F4, BAK-16): so o cliente do atendimento; 409 PAYMENT_INVALID_STATUS no resto.
  acknowledge(attendanceId: string, accessToken: string) {
    return api.post<Pagamento>(`/attendances/${attendanceId}/payment/acknowledge`, undefined, auth(accessToken));
  },
  contest(attendanceId: string, accessToken: string, reason?: string) {
    return api.post<Pagamento>(
      `/attendances/${attendanceId}/payment/contest`,
      reason?.trim() ? { reason: reason.trim().slice(0, 300) } : undefined,
      auth(accessToken),
    );
  },
  // contestar-nao-recebi (DEC-304, BAK-16): multipart com o motivo e o comprovante (foto ou arquivo), os dois opcionais.
  async contestarNaoRecebi(
    attendanceId: string,
    accessToken: string,
    dados: { motivo?: string; comprovante?: Anexo | null },
    plataforma: typeof Platform.OS = Platform.OS,
  ) {
    const corpo = new FormData();
    const motivo = dados.motivo?.trim();
    if (motivo) corpo.append('reason', motivo.slice(0, MOTIVO_DA_CONTESTACAO_MAX));
    const anexo = dados.comprovante;
    if (anexo) {
      if (plataforma === 'web') {
        const blob = await (await fetch(anexo.uri)).blob();
        corpo.append('file', blob, anexo.nome);
      } else {
        corpo.append('file', { uri: anexo.uri, name: anexo.nome, type: anexo.tipo } as never);
      }
    }
    return api.post<Pagamento>(`/attendances/${attendanceId}/payment/not-received-contest`, corpo, {
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'multipart/form-data' },
    });
  },
  pendentes(accessToken: string) {
    return api.get<{ count: number; total: number | string; items: PagamentoPendente[] }>(
      '/clients/me/pending-payments',
      auth(accessToken),
    );
  },
};
