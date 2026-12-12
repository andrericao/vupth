import type { ClientAttendance } from '@services/attendanceService';
import type { FaltasDoCliente, PendingPenaltiesResponse } from '@services/penaltyService';
import { reais } from '@domain/queue/multasPendentes';
import { STATUS_DESCONHECIDO } from '@domain/queue/types';

// perfil-em-menus (CLI-12, André 11/10): "onde o cliente consulta quantos avisos tem ou se tem multa pendente?"
// O Perfil ganha "Recentes": as faltas (o aviso de atraso e a saída que contam), as multas pendentes e as últimas
// atividades.

export const ATIVIDADES_NO_RESUMO = 5;

/** "1 de 3 faltas nos últimos 90 dias." (ou nenhuma). */
export function textoDasFaltas(f: FaltasDoCliente | null | undefined): string {
  if (!f) return 'Não foi possível ver as faltas agora.';
  if (f.absence_count <= 0) return 'Nenhuma falta nos últimos 90 dias.';
  return `${f.absence_count} de ${f.absence_limit} faltas nos últimos 90 dias.`;
}

/** O total das multas e quando é cobrado; null = nenhuma. */
export function textoDasMultas(m: PendingPenaltiesResponse | null | undefined): string | null {
  const total = Number(m?.total ?? 0);
  if (!m || !(total > 0) || m.penalties.length === 0) return null;
  return `${reais(total)} em multa, cobrada no próximo atendimento.`;
}

/** O resumo do item no Perfil: a multa, se houver; senão as faltas, se houver. */
export function resumoDosRecentes(f: FaltasDoCliente | null | undefined, m: PendingPenaltiesResponse | null | undefined): string | undefined {
  const total = Number(m?.total ?? 0);
  if (total > 0) return `${reais(total)} em multa`;
  if (f && f.absence_count > 0) return `${f.absence_count} de ${f.absence_limit} faltas`;
  return undefined;
}

const ROTULO: Record<string, string> = {
  FINISHED: 'Concluído',
  CANCELLED: 'Cancelado',
  REMOVED: 'Retirado pela loja',
  LATE: 'Atrasado',
  SCHEDULED: 'Na fila',
  IN_PROGRESS: 'Em atendimento',
  PAUSED: 'Pausado',
  INTENTION: 'Agendado',
};

export function rotuloDaAtividade(status: string): string {
  return ROTULO[status] ?? STATUS_DESCONHECIDO;
}

/** As últimas atividades, da mais nova para a mais antiga. */
export function atividadesRecentes(historico: ClientAttendance[], n = ATIVIDADES_NO_RESUMO): ClientAttendance[] {
  const quando = (a: ClientAttendance) => Date.parse(a.endTime ?? a.startTime ?? a.scheduledTime) || 0;
  return [...historico].sort((a, b) => quando(b) - quando(a)).slice(0, n);
}
