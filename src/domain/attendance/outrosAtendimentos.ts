import type { ClientAttendance } from '@services/attendanceService';
import { atendimentoAtivo, estaAtivo } from '@domain/queue/reconciliar';
import { formatClockTime } from '@domain/queue/types';

// cliente-em-duas-lojas (DEC-599, mockup ②): o app guarda uma fila só. O atendimento da outra loja, quando deixa de ser
// agendamento e vira fila, sumia de Atendimentos até a primeira fila acabar. Aqui ele aparece, com o que o servidor já diz.

/** Os atendimentos vivos do cliente além do que a tela já mostra (a fila guardada ou, sem ela, a que vai ser guardada). */
export function outrosAtendimentos(historico: ClientAttendance[], idDaFila?: string | null): ClientAttendance[] {
  const mostrado = idDaFila ?? atendimentoAtivo(historico)?.id;
  return historico.filter((a) => estaAtivo(a.status) && a.id !== mostrado);
}

const ESTADOS: Record<string, string> = {
  SCHEDULED: 'Na fila',
  LATE: 'Você foi chamado',
  IN_PROGRESS: 'Em atendimento',
  PAUSED: 'Pausado',
};

export function estadoDoAtendimento(status: string): string {
  return ESTADOS[status] ?? '';
}

export function servicosDoAtendimento(a: Pick<ClientAttendance, 'services' | 'professionalName'>): string {
  return (a.services ?? []).map((s) => s.customName).join(', ') || a.professionalName;
}

/**
 * A linha do horário. Na fila, o começo previsto pelo servidor (`inicioPrevistoMs`, do wait-time); em atendimento, o
 * fim pelo tempo dos serviços. O `scheduledTime` não serve: na fila ele é a ordem, e não a previsão.
 */
export function horarioDoAtendimento(
  a: Pick<ClientAttendance, 'status' | 'startTime' | 'services'>,
  inicioPrevistoMs: number | null,
  agoraMs: number,
): string | null {
  if (a.status === 'SCHEDULED') {
    return inicioPrevistoMs == null ? 'Calculando...' : `Hoje às ${formatClockTime(new Date(inicioPrevistoMs))}`;
  }
  if (a.status !== 'IN_PROGRESS' || !a.startTime) return null;
  const minutos = (a.services ?? []).reduce((s, x) => s + (x.estimatedMinutes ?? 0), 0);
  const fim = Date.parse(a.startTime) + minutos * 60000;
  // Passou do tempo previsto: um horário que já foi não ajuda.
  return minutos > 0 && fim > agoraMs ? `Termina por volta de ${formatClockTime(new Date(fim))}` : null;
}
