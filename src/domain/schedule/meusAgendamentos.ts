import type { IntentionResponse } from '@services/intentionsService';
import { CANCELLATION_PENALTY_VALUE, LATE_PENALTY_THRESHOLD_MINUTES } from '@domain/queue/types';
import { reais } from '@domain/pagamento/pendencia';

// ver-meus-agendamentos (CLI-30, André 01/12; DEC-306): os agendamentos do cliente com os filtros Hoje, 7 dias e
// 30 dias, e o Cancelar avisando a multa antes (DEC-211 e o contrato do BAK-20: R$ 3,00 com menos de 1 h; R$ 5,00 com 30 min ou menos, ou já passado).

export type FiltroDeAgendamentos = 'HOJE' | 'SEMANA' | 'MES';

export const FILTROS_DE_AGENDAMENTOS: { key: FiltroDeAgendamentos; rotulo: string; dias: number }[] = [
  { key: 'HOJE', rotulo: 'Hoje', dias: 1 },
  { key: 'SEMANA', rotulo: '7 dias', dias: 7 },
  { key: 'MES', rotulo: '30 dias', dias: 30 },
];

/** O padrão mostra todos os próximos (o horizonte do agendamento é de 30 dias). */
export const FILTRO_PADRAO: FiltroDeAgendamentos = 'MES';

/** Os agendamentos de hoje até o fim do período (dias contados com hoje). */
export function filtrarAgendamentos(
  agendamentos: IntentionResponse[],
  filtro: FiltroDeAgendamentos,
  agora: Date = new Date(),
): IntentionResponse[] {
  const dias = FILTROS_DE_AGENDAMENTOS.find((f) => f.key === filtro)?.dias ?? 30;
  const inicio = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime();
  const fim = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + dias).getTime();
  return agendamentos.filter((a) => {
    const t = Date.parse(a.desiredTime);
    return !Number.isNaN(t) && t >= inicio && t < fim;
  });
}

export const MULTA_PERTO_DO_HORARIO = 5;
const PERTO_DO_HORARIO_MIN = 30;

/** A multa de cancelar agora (0 = sem multa), pelo horário previsto do atendimento. */
export function multaDoCancelamento(agendamento: Pick<IntentionResponse, 'desiredTime' | 'estimatedStartTime'>, agora: Date = new Date()): number {
  const t = Date.parse(agendamento.estimatedStartTime || agendamento.desiredTime);
  if (Number.isNaN(t)) return 0;
  const faltam = (t - agora.getTime()) / 60_000;
  if (faltam <= PERTO_DO_HORARIO_MIN) return MULTA_PERTO_DO_HORARIO;
  if (faltam < LATE_PENALTY_THRESHOLD_MINUTES) return CANCELLATION_PENALTY_VALUE;
  return 0;
}

/** A pergunta do Cancelar, com a multa quando houver. */
export function perguntaDoCancelamento(profissional: string, multa: number): string {
  const base = `Cancelar o agendamento com ${profissional}?`;
  return multa > 0 ? `${base}\n\nFalta pouco para o horário: gera multa de ${reais(multa)} no próximo atendimento.` : base;
}

export function vazioDoFiltro(filtro: FiltroDeAgendamentos): string {
  if (filtro === 'HOJE') return 'Nenhum agendamento para hoje.';
  if (filtro === 'SEMANA') return 'Nenhum agendamento nos próximos 7 dias.';
  return 'Nenhum agendamento nos próximos 30 dias.';
}
